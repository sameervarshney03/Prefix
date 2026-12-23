import { describe, expect, it, vi } from "vitest";
import {
  parseEmailProviderName,
  resolveEmailProvider,
} from "@/lib/email/provider";
import { createResendEmailProvider } from "@/lib/email/resend";
import {
  createSmtpEmailProvider,
  type SmtpTransportLike,
} from "@/lib/email/smtp";
import { renderReportEmail } from "@/lib/email/template";
import { EmailProviderError } from "@/lib/email/types";
import { readReportsWriteConfig } from "@/lib/reports/config";
import { createAndDeliverReport } from "@/lib/reports/report-service";
import type {
  CreateReportWithLeadInput,
  ReportsRepository,
  StoredPublicReportRow,
} from "@/lib/reports/repository";
import type { RedisCommandClient } from "@/lib/security/redis";
import { exampleWorkload } from "@/features/workloads/schema";

const SAMPLE_EMAIL = {
  to: "user@example.com",
  reportUrl: "https://prefix.example.com/report/AbCdEfGhIjKlMnOpQrStUvWx",
  baselineMonthly: 280,
  optimizedMonthly: 31.16,
  monthlySavings: 248.84,
  annualSavings: 2986.08,
  pricingChecked: "2026-12-20",
  idempotencyKey: "report-email/AbCdEfGhIjKlMnOpQrStUvWx",
};

const BASE_ENV = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SECRET_KEY: "sb_secret_test_only_never_real",
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "test-redis-token",
  RATE_LIMIT_SECRET: "a-very-long-test-hmac-secret-123456",
  EMAIL_FROM: "Prefix <reports@example.com>",
  APP_URL: "https://prefix.example.com",
  TRUSTED_IP_HEADER: "x-test-ip",
  NODE_ENV: "test",
};

function makeRedis(): RedisCommandClient {
  const counts = new Map<string, number>();
  return {
    async eval(_script, keys, args) {
      const k = keys[0];
      const limit = Number(args[0]);
      const win = Number(args[1]);
      const next = (counts.get(k) ?? 0) + 1;
      counts.set(k, next);
      return next > limit ? [0, next, win] : [1, next, win];
    },
  };
}

function makeRepo(): ReportsRepository & {
  reports: Map<string, StoredPublicReportRow>;
  statuses: Map<string, string>;
} {
  const reports = new Map<string, StoredPublicReportRow>();
  const statuses = new Map<string, string>();
  const byKey = new Map<string, { publicId: string; createdAt: string }>();

  return {
    reports,
    statuses,
    async createReportWithLead(input: CreateReportWithLeadInput) {
      const existing = byKey.get(input.idempotencyKey);
      if (existing) {
        return {
          reportPublicId: existing.publicId,
          emailStatus:
            (statuses.get(input.idempotencyKey) as
              | "pending"
              | "sent"
              | "failed"
              | "skipped_unconfigured"
              | "rate_limited") ?? "pending",
          createdAt: existing.createdAt,
          isDuplicate: true,
        };
      }
      const createdAt = "2026-12-23T12:00:00.000Z";
      reports.set(input.publicId, {
        public_id: input.publicId,
        schema_version: input.schemaVersion,
        created_at: createdAt,
        revoked_at: null,
        report_snapshot: input.reportSnapshot as unknown as Record<
          string,
          unknown
        >,
      });
      byKey.set(input.idempotencyKey, { publicId: input.publicId, createdAt });
      statuses.set(input.idempotencyKey, "pending");
      return {
        reportPublicId: input.publicId,
        emailStatus: "pending",
        createdAt,
        isDuplicate: false,
      };
    },
    async updateEmailDelivery({ idempotencyKey, emailStatus }) {
      statuses.set(idempotencyKey, emailStatus);
    },
    async getPublicReportById(publicId) {
      return reports.get(publicId) ?? null;
    },
  };
}

describe("email provider selection", () => {
  it("defaults to Resend when EMAIL_PROVIDER is unset and supports explicit smtp", () => {
    expect(parseEmailProviderName(undefined)).toBe("resend");
    expect(parseEmailProviderName("")).toBe("resend");
    expect(parseEmailProviderName("RESEND")).toBe("resend");
    expect(parseEmailProviderName("smtp")).toBe("smtp");
    expect(parseEmailProviderName("mailgun")).toBe("invalid");

    const resendCfg = readReportsWriteConfig({
      ...BASE_ENV,
      RESEND_API_KEY: "re_test_only_never_real",
    });
    expect(resendCfg.ok).toBe(true);
    if (resendCfg.ok) {
      expect(resolveEmailProvider(resendCfg.config)?.name).toBe("resend");
    }

    const smtpCfg = readReportsWriteConfig({
      ...BASE_ENV,
      EMAIL_PROVIDER: "smtp",
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: "587",
      SMTP_SECURE: "false",
      SMTP_USER: "smtp-user",
      SMTP_PASS: "smtp-pass",
      RESEND_API_KEY: "re_should_not_be_picked",
    });
    expect(smtpCfg.ok).toBe(true);
    if (smtpCfg.ok) {
      expect(resolveEmailProvider(smtpCfg.config)?.name).toBe("smtp");
    }
  });

  it("returns null when SMTP configuration is incomplete and never falls back to Resend", () => {
    const cfg = readReportsWriteConfig({
      ...BASE_ENV,
      EMAIL_PROVIDER: "smtp",
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: "587",
      SMTP_USER: "",
      SMTP_PASS: "smtp-pass",
      RESEND_API_KEY: "re_must_not_fallback",
    });
    expect(cfg.ok).toBe(true);
    if (cfg.ok) {
      expect(resolveEmailProvider(cfg.config)).toBeNull();
    }

    const invalidCfg = readReportsWriteConfig({
      ...BASE_ENV,
      EMAIL_PROVIDER: "unknown",
      RESEND_API_KEY: "re_must_not_fallback",
    });
    expect(invalidCfg.ok).toBe(true);
    if (invalidCfg.ok) {
      expect(resolveEmailProvider(invalidCfg.config)).toBeNull();
    }
  });
});

describe("Nodemailer SMTP adapter (mocked transport)", () => {
  it("sends shared HTML + text template, sets idempotency header, and closes transport", async () => {
    const closeSpy = vi.fn();
    const sendMailSpy = vi.fn(async () => ({
      messageId: "<msg-123@example.com>",
      accepted: ["user@example.com"],
      rejected: [],
    }));
    const provider = createSmtpEmailProvider({
      host: "smtp.example.com",
      port: 587,
      secure: false,
      user: "smtp-user",
      pass: "smtp-pass",
      from: "Prefix <reports@example.com>",
      createTransport: (): SmtpTransportLike => ({
        sendMail: sendMailSpy,
        close: closeSpy,
      }),
    });

    const result = await provider.sendReportEmail(SAMPLE_EMAIL);
    expect(result).toEqual({ ok: true, providerId: "<msg-123@example.com>" });
    expect(closeSpy).toHaveBeenCalledTimes(1);

    const rendered = renderReportEmail(SAMPLE_EMAIL);
    expect(sendMailSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Prefix <reports@example.com>",
        to: "user@example.com",
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        headers: { "X-Idempotency-Key": SAMPLE_EMAIL.idempotencyKey },
      }),
    );
  });

  it("classifies recipient rejection, auth error, connection timeout, and uncertain DATA timeout", async () => {
    const make = (impl: SmtpTransportLike["sendMail"]) =>
      createSmtpEmailProvider({
        host: "smtp.example.com",
        port: 587,
        secure: false,
        user: "smtp-user",
        pass: "super-secret-smtp-pass",
        from: "Prefix <reports@example.com>",
        createTransport: () => ({ sendMail: impl, close: vi.fn() }),
      });

    // Rejected recipient list
    await expect(
      make(async () => ({
        accepted: [],
        rejected: ["user@example.com"],
      })).sendReportEmail(SAMPLE_EMAIL),
    ).rejects.toMatchObject({ code: "rejected" });

    // SMTP 535 / EAUTH authentication failure (does not leak password)
    await expect(
      make(async () => {
        throw Object.assign(new Error("Invalid login super-secret-smtp-pass"), {
          code: "EAUTH",
          responseCode: 535,
        });
      }).sendReportEmail(SAMPLE_EMAIL),
    ).rejects.toMatchObject({ code: "auth" });

    // Pre-DATA connection timeout
    await expect(
      make(async () => {
        throw Object.assign(new Error("timed out"), {
          code: "ETIMEDOUT",
          command: "CONN",
        });
      }).sendReportEmail(SAMPLE_EMAIL),
    ).rejects.toMatchObject({ code: "timeout" });

    // Uncertain timeout after DATA command
    await expect(
      make(async () => {
        throw Object.assign(new Error("socket closed"), {
          code: "ESOCKET",
          command: "DATA",
        });
      }).sendReportEmail(SAMPLE_EMAIL),
    ).rejects.toMatchObject({ code: "uncertain" });
  });
});

describe("Resend compatibility and report preservation", () => {
  it("keeps Resend REST adapter working with shared template and Idempotency-Key", async () => {
    const fetchSpy = vi.fn(async () => {
      return new Response(JSON.stringify({ id: "re_msg_1" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const resend = createResendEmailProvider({
      apiKey: "re_test_only_never_real",
      from: "Prefix <reports@example.com>",
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });

    const result = await resend.sendReportEmail(SAMPLE_EMAIL);
    expect(result).toEqual({ ok: true, providerId: "re_msg_1" });
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>)["Idempotency-Key"]).toBe(
      SAMPLE_EMAIL.idempotencyKey,
    );
  });

  it("preserves saved report on uncertain SMTP failure and prevents duplicate send on replay", async () => {
    const repo = makeRepo();
    const redis = makeRedis();
    const sendSpy = vi.fn(async () => {
      throw new EmailProviderError("uncertain", "uncertain after DATA");
    });

    const payload = {
      idempotencyKey: "smtp-idemp-key-12345678",
      email: "lead@example.com",
      intent: "save_report",
      consentReportDelivery: true,
      consentConsultationContact: false,
      consentPriceDropUpdates: false,
      workloads: [exampleWorkload("w1")],
      controls: {},
    };
    const headers = new Headers({ "x-test-ip": "203.0.113.50" });

    const first = await createAndDeliverReport(payload, headers, {
      env: { ...BASE_ENV, EMAIL_PROVIDER: "smtp" },
      redis,
      repository: repo,
      emailProvider: { name: "smtp", sendReportEmail: sendSpy },
    });
    expect(first.status).toBe(201);
    expect(first.body.ok).toBe(true);
    if (first.body.ok) {
      expect(first.body.data.emailStatus).toBe("failed");
      expect(first.body.data.emailMessage).toContain("could not be confirmed");
      expect(repo.reports.has(first.body.data.publicId)).toBe(true);
    }

    // Replaying same idempotencyKey must NOT trigger a second SMTP send
    const second = await createAndDeliverReport(payload, headers, {
      env: { ...BASE_ENV, EMAIL_PROVIDER: "smtp" },
      redis,
      repository: repo,
      emailProvider: { name: "smtp", sendReportEmail: sendSpy },
    });
    expect(second.status).toBe(200);
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(repo.reports.size).toBe(1);
  });
});
