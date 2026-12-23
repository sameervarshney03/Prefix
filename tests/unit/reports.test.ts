import { describe, expect, it, vi } from "vitest";
import {
  buildPublicReportSnapshot,
  generatePublicReportId,
  serializePublicReport,
} from "@/features/reports/public";
import { createReportRequestSchema } from "@/features/reports/schema";
import { exampleWorkload } from "@/features/workloads/schema";
import { optimizeReport } from "@/lib/optimization/engine";
import {
  EmailProviderError,
  escapeHtml,
  renderReportEmail,
  type EmailProvider,
} from "@/lib/email/resend";
import {
  ReportsDatabaseError,
  createSupabaseReportsRepository,
  type CreateReportWithLeadInput,
  type ReportsRepository,
  type StoredPublicReportRow,
} from "@/lib/reports/repository";
import { readReportsWriteConfig } from "@/lib/reports/config";
import {
  createAndDeliverReport,
  loadPublicReport,
} from "@/lib/reports/report-service";
import {
  RedisUnavailableError,
  type RedisCommandClient,
} from "@/lib/security/redis";
import { POST as postReport } from "@/app/api/reports/route";
import { GET as getReport } from "@/app/api/reports/[publicId]/route";

const TEST_ENV = {
  SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SECRET_KEY: "sb_secret_test_only_never_real",
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "test-redis-token",
  RATE_LIMIT_SECRET: "a-very-long-test-hmac-secret-123456",
  RESEND_API_KEY: "re_test_key_never_real",
  EMAIL_FROM: "Prefix <reports@example.com>",
  APP_URL: "https://prefix.example.com",
  TRUSTED_IP_HEADER: "x-test-ip",
  NODE_ENV: "test",
};

function createMockRedis(): RedisCommandClient {
  const counts = new Map<string, number>();
  return {
    async eval(_script, keys, args) {
      const key = keys[0];
      const limit = Number(args[0]);
      const windowSec = Number(args[1]);
      const next = (counts.get(key) ?? 0) + 1;
      counts.set(key, next);
      return next > limit ? [0, next, windowSec] : [1, next, windowSec];
    },
  };
}

function createInMemoryRepo(): ReportsRepository & {
  reports: Map<string, StoredPublicReportRow>;
  leads: Array<CreateReportWithLeadInput["lead"]>;
  idempotencyMap: Map<
    string,
    {
      publicId: string;
      status:
        "pending" | "sent" | "failed" | "skipped_unconfigured" | "rate_limited";
      createdAt: string;
    }
  >;
} {
  const reports = new Map<string, StoredPublicReportRow>();
  const leads: Array<CreateReportWithLeadInput["lead"]> = [];
  const idempotencyMap = new Map<
    string,
    {
      publicId: string;
      status:
        "pending" | "sent" | "failed" | "skipped_unconfigured" | "rate_limited";
      createdAt: string;
    }
  >();

  return {
    reports,
    leads,
    idempotencyMap,
    async createReportWithLead(input) {
      const existing = idempotencyMap.get(input.idempotencyKey);
      if (existing) {
        return {
          reportPublicId: existing.publicId,
          emailStatus: existing.status,
          createdAt: existing.createdAt,
          isDuplicate: true,
        };
      }
      const createdAt = "2026-12-23T10:00:00.000Z";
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
      leads.push(input.lead);
      idempotencyMap.set(input.idempotencyKey, {
        publicId: input.publicId,
        status: "pending",
        createdAt,
      });
      return {
        reportPublicId: input.publicId,
        emailStatus: "pending",
        createdAt,
        isDuplicate: false,
      };
    },
    async updateEmailDelivery({ idempotencyKey, emailStatus }) {
      const existing = idempotencyMap.get(idempotencyKey);
      if (existing) existing.status = emailStatus;
    },
    async getPublicReportById(publicId) {
      return reports.get(publicId) ?? null;
    },
  };
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    idempotencyKey: "12345678-1234-4234-8234-1234567890ab",
    email: "Lead@Company.com",
    company: "Secret Acme Corp",
    role: "VP Engineering",
    monthlySpendBand: "$1,000–$4,999",
    intent: "save_report",
    consentReportDelivery: true,
    consentConsultationContact: false,
    consentPriceDropUpdates: false,
    workloads: [
      {
        ...exampleWorkload("wl-1"),
        name: "Private Internal Customer Bot — Bank X",
      },
    ],
    controls: {},
    ...overrides,
  };
}

describe("report validation and financial integrity", () => {
  it("normalizes email and rejects invalid email, missing email, and excessive lengths", () => {
    const ok = createReportRequestSchema.safeParse(validPayload());
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.email).toBe("lead@company.com");

    expect(
      createReportRequestSchema.safeParse(
        validPayload({ email: "not-an-email" }),
      ).success,
    ).toBe(false);
    expect(
      createReportRequestSchema.safeParse(validPayload({ email: "" })).success,
    ).toBe(false);
    expect(
      createReportRequestSchema.safeParse(
        validPayload({ company: "x".repeat(121) }),
      ).success,
    ).toBe(false);
    expect(
      createReportRequestSchema.safeParse(
        validPayload({ role: "x".repeat(121) }),
      ).success,
    ).toBe(false);
  });

  it("rejects client-supplied manipulated totals, unknown models, and invalid controls", () => {
    expect(
      createReportRequestSchema.safeParse(
        validPayload({ monthlySavings: 999999 }),
      ).success,
    ).toBe(false);
    expect(
      createReportRequestSchema.safeParse(
        validPayload({
          workloads: [{ ...exampleWorkload("w1"), modelId: "gpt-4o" }],
        }),
      ).success,
    ).toBe(false);
    expect(
      createReportRequestSchema.safeParse(
        validPayload({
          controls: {
            "wl-1": { cacheHitRatePercent: 150, easyRequestPercent: 20 },
          },
        }),
      ).success,
    ).toBe(false);
  });

  it("recalculates report server-side matching deterministic engine and reconciles totals", async () => {
    const repo = createInMemoryRepo();
    const redis = createMockRedis();
    const emailSpy = vi.fn(async () => ({
      ok: true as const,
      providerId: "em_1",
    }));
    const emailProvider: EmailProvider = { sendReportEmail: emailSpy };

    const res = await createAndDeliverReport(
      validPayload(),
      new Headers({ "x-test-ip": "203.0.113.5" }),
      { env: TEST_ENV, redis, repository: repo, emailProvider },
    );

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    if (!res.body.ok) return;

    const stored = repo.reports.get(res.body.data.publicId)!;
    const expected = optimizeReport(validPayload().workloads);
    expect(stored.report_snapshot.baselineMonthly).toBeCloseTo(
      expected.baselineMonthly,
      8,
    );
    expect(stored.report_snapshot.optimizedMonthly).toBeCloseTo(
      expected.optimizedMonthly,
      8,
    );
    expect(stored.report_snapshot.annualSavings).toBeCloseTo(
      expected.monthlySavings * 12,
      8,
    );
    expect(emailSpy).toHaveBeenCalledTimes(1);
    expect(res.body.data.emailStatus).toBe("sent");
    expect(res.body.data.reportUrl).toBe(
      `https://prefix.example.com/report/${res.body.data.publicId}`,
    );
  });
});

describe("public report privacy allowlist and immutability", () => {
  it("excludes email, company, role, free-text workload names, and internal IDs from public view", () => {
    const publicId = generatePublicReportId();
    expect(publicId).toMatch(/^[A-Za-z0-9_-]{20,40}$/);

    const wl = {
      ...exampleWorkload("internal-secret-id"),
      name: "Confidential Client X Support",
    };
    const report = optimizeReport([wl]);
    const snapshot = buildPublicReportSnapshot([wl], report);

    const view = serializePublicReport({
      public_id: publicId,
      schema_version: 1,
      created_at: "2026-12-23T12:00:00.000Z",
      report_snapshot: {
        ...snapshot,
        email: "hidden@company.com",
        company: "Secret Co",
        leadId: "lead-uuid-999",
      } as unknown as Record<string, unknown>,
    });

    expect(view).not.toBeNull();
    const serialized = JSON.stringify(view);
    expect(serialized).not.toContain("Confidential Client X");
    expect(serialized).not.toContain("internal-secret-id");
    expect(serialized).not.toContain("hidden@company.com");
    expect(serialized).not.toContain("Secret Co");
    expect(serialized).not.toContain("lead-uuid-999");
    expect(view?.workloads[0].label).toBe("Workload 1 · Chat");
  });

  it("reads immutable snapshot without recalculating and handles revoked/missing/invalid/unsupported", async () => {
    const repo = createInMemoryRepo();
    const id = generatePublicReportId();
    const wl = exampleWorkload("w1");
    const snap = buildPublicReportSnapshot([wl], optimizeReport([wl]));

    repo.reports.set(id, {
      public_id: id,
      schema_version: 1,
      created_at: "2026-12-20T00:00:00.000Z",
      revoked_at: null,
      report_snapshot: { ...snap, baselineMonthly: 1234.56 },
    });

    const ok = await loadPublicReport(id, { repository: repo });
    expect(ok.status).toBe("ok");
    if (ok.status === "ok") {
      // Exact persisted value returned rather than recomputed
      expect(ok.report.baselineMonthly).toBe(1234.56);
    }

    expect((await loadPublicReport("bad", { repository: repo })).status).toBe(
      "invalid_id",
    );
    expect(
      (await loadPublicReport(generatePublicReportId(), { repository: repo }))
        .status,
    ).toBe("not_found");

    repo.reports.get(id)!.revoked_at = "2026-12-23T01:00:00.000Z";
    expect((await loadPublicReport(id, { repository: repo })).status).toBe(
      "revoked",
    );

    repo.reports.get(id)!.revoked_at = null;
    repo.reports.get(id)!.schema_version = 99;
    expect((await loadPublicReport(id, { repository: repo })).status).toBe(
      "unsupported_version",
    );
  });
});

describe("email delivery, escaping, idempotency, and abuse protection", () => {
  it("escapes HTML and rejects header injection", () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
    const rendered = renderReportEmail({
      to: "user@example.com",
      reportUrl: 'https://prefix.example.com/report/abc"><script>',
      baselineMonthly: 280,
      optimizedMonthly: 31.16,
      monthlySavings: 248.84,
      annualSavings: 2986.08,
      pricingChecked: "2026-12-20",
      idempotencyKey: "k1",
    });
    expect(rendered.html).not.toContain("<script>");
    expect(rendered.text).toContain("$248.84");

    expect(() =>
      renderReportEmail({
        to: "bad\r\nBcc:evil@example.com",
        reportUrl: "https://prefix.example.com/report/abc",
        baselineMonthly: 10,
        optimizedMonthly: 10,
        monthlySavings: 0,
        annualSavings: 0,
        pricingChecked: "2026-12-20",
        idempotencyKey: "k2",
      }),
    ).toThrow(EmailProviderError);
  });

  it("preserves saved report when email fails or credentials are missing", async () => {
    const repo = createInMemoryRepo();
    const redis = createMockRedis();
    const failingEmail: EmailProvider = {
      async sendReportEmail() {
        throw new EmailProviderError("timeout", "timed out");
      },
    };

    const resFail = await createAndDeliverReport(
      validPayload(),
      new Headers({ "x-test-ip": "203.0.113.1" }),
      { env: TEST_ENV, redis, repository: repo, emailProvider: failingEmail },
    );
    expect(resFail.status).toBe(201);
    expect(resFail.body.ok).toBe(true);
    if (resFail.body.ok) {
      expect(resFail.body.data.emailStatus).toBe("failed");
      expect(resFail.body.data.emailMessage).toContain("email delivery failed");
      expect(repo.reports.has(resFail.body.data.publicId)).toBe(true);
    }

    const resNoCreds = await createAndDeliverReport(
      validPayload({ idempotencyKey: "22345678-1234-4234-8234-1234567890ab" }),
      new Headers({ "x-test-ip": "203.0.113.2" }),
      { env: TEST_ENV, redis, repository: repo, emailProvider: null },
    );
    expect(resNoCreds.status).toBe(201);
    if (resNoCreds.body.ok) {
      expect(resNoCreds.body.data.emailStatus).toBe("skipped_unconfigured");
    }
  });

  it("suppresses duplicate reports and duplicate emails on idempotent replay", async () => {
    const repo = createInMemoryRepo();
    const redis = createMockRedis();
    const sendSpy = vi.fn(async () => ({
      ok: true as const,
      providerId: "em_1",
    }));
    const emailProvider: EmailProvider = { sendReportEmail: sendSpy };
    const payload = validPayload();
    const headers = new Headers({ "x-test-ip": "203.0.113.9" });

    const first = await createAndDeliverReport(payload, headers, {
      env: TEST_ENV,
      redis,
      repository: repo,
      emailProvider,
    });
    const second = await createAndDeliverReport(payload, headers, {
      env: TEST_ENV,
      redis,
      repository: repo,
      emailProvider,
    });

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(repo.reports.size).toBe(1);
    expect(sendSpy).toHaveBeenCalledTimes(1);
    if (first.body.ok && second.body.ok) {
      expect(second.body.data.publicId).toBe(first.body.data.publicId);
      expect(second.body.data.isDuplicate).toBe(true);
    }
  });

  it("rate limits per IP and fails safely on Redis or database outage", async () => {
    const repo = createInMemoryRepo();
    const redis = createMockRedis();
    const headers = new Headers({ "x-test-ip": "203.0.113.42" });

    for (let i = 0; i < 5; i += 1) {
      const r = await createAndDeliverReport(
        validPayload({ idempotencyKey: `key-number-${i}-12345678` }),
        headers,
        { env: TEST_ENV, redis, repository: repo, emailProvider: null },
      );
      expect(r.status).toBe(201);
    }
    const blocked = await createAndDeliverReport(
      validPayload({ idempotencyKey: "key-number-6-12345678" }),
      headers,
      { env: TEST_ENV, redis, repository: repo, emailProvider: null },
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers?.["Retry-After"]).toBe("600");

    const brokenRedis: RedisCommandClient = {
      async eval() {
        throw new RedisUnavailableError("down");
      },
    };
    const r503 = await createAndDeliverReport(validPayload(), headers, {
      env: TEST_ENV,
      redis: brokenRedis,
      repository: repo,
      emailProvider: null,
    });
    expect(r503.status).toBe(503);

    const brokenRepo: ReportsRepository = {
      ...repo,
      async createReportWithLead() {
        throw new ReportsDatabaseError("db down");
      },
    };
    const r502 = await createAndDeliverReport(validPayload(), headers, {
      env: TEST_ENV,
      redis: createMockRedis(),
      repository: brokenRepo,
      emailProvider: null,
    });
    expect(r502.status).toBe(502);
  });
});

describe("report API route handlers", () => {
  it("rejects non-JSON, empty body, and oversized payload on POST /api/reports", async () => {
    const r415 = await postReport(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "nope",
      }),
    );
    expect(r415.status).toBe(415);

    const rEmpty = await postReport(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: " ",
      }),
    );
    expect(rEmpty.status).toBe(400);

    const r413 = await postReport(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pad: "a".repeat(40_000) }),
      }),
    );
    expect(r413.status).toBe(413);
  });

  it("rejects malformed publicId on GET /api/reports/[publicId]", async () => {
    const res = await getReport(new Request("http://localhost/api/reports/x"), {
      params: Promise.resolve({ publicId: "x" }),
    });
    expect(res.status).toBe(400);
  });

  it("distinguishes missing config, auth, permissions (42501), network, and invalid snapshot errors safely", async () => {
    const validId = generatePublicReportId();

    const missing = await loadPublicReport(validId, { env: {} });
    expect(missing.status).toBe("missing_config");

    const repo403 = createSupabaseReportsRepository({
      url: "https://example.supabase.co",
      secretKey: "sb_secret_test_only_never_real",
      fetchImpl: (async () =>
        new Response(
          JSON.stringify({
            code: "42501",
            hint: "GRANT SELECT ON public.reports TO service_role;",
            message:
              "permission denied for table reports with sb_secret_test_only_never_real",
          }),
          { status: 403, headers: { "Content-Type": "application/json" } },
        )) as unknown as typeof fetch,
    });
    const perm = await loadPublicReport(validId, { repository: repo403 });
    expect(perm.status).toBe("permissions_error");
    await expect(repo403.getPublicReportById(validId)).rejects.toMatchObject({
      kind: "permissions",
      httpStatus: 403,
      pgCode: "42501",
      message: "permission denied for table reports with [REDACTED]",
    });

    const repo401 = createSupabaseReportsRepository({
      url: "https://example.supabase.co",
      secretKey: "sb_secret_test_only_never_real",
      fetchImpl: (async () =>
        new Response(JSON.stringify({ message: "Invalid API key" }), {
          status: 401,
        })) as unknown as typeof fetch,
    });
    expect(
      (await loadPublicReport(validId, { repository: repo401 })).status,
    ).toBe("auth_error");

    const repoNet = createSupabaseReportsRepository({
      url: "https://example.supabase.co",
      secretKey: "sb_secret_test_only_never_real",
      fetchImpl: (async () => {
        throw new TypeError("fetch failed");
      }) as unknown as typeof fetch,
    });
    expect(
      (await loadPublicReport(validId, { repository: repoNet })).status,
    ).toBe("network_error");

    const memRepo = createInMemoryRepo();
    memRepo.reports.set(validId, {
      public_id: validId,
      schema_version: 1,
      created_at: "2026-12-23T10:00:00.000Z",
      revoked_at: null,
      report_snapshot: { bad: true },
    });
    expect(
      (await loadPublicReport(validId, { repository: memRepo })).status,
    ).toBe("invalid_snapshot");
  });

  it("validates UPSTASH_REDIS_REST_URL as HTTPS and enforces consent/intent consistency", async () => {
    expect(
      readReportsWriteConfig({
        ...TEST_ENV,
        UPSTASH_REDIS_REST_URL: "http://example.upstash.io",
      }).ok,
    ).toBe(false);
    expect(
      readReportsWriteConfig({
        ...TEST_ENV,
        UPSTASH_REDIS_REST_URL: "not-a-url",
      }).ok,
    ).toBe(false);
    expect(
      readReportsWriteConfig({
        ...TEST_ENV,
        UPSTASH_REDIS_REST_URL: "http://localhost:8079",
      }).ok,
    ).toBe(true);
    expect(readReportsWriteConfig(TEST_ENV).ok).toBe(true);

    // Crafted request with intent="consultation" but consentConsultationContact=false
    // must downgrade intent to "save_report" and keep consent false.
    const repo = createInMemoryRepo();
    const redis = createMockRedis();
    const highWorkload = {
      ...exampleWorkload("wl-high"),
      provider: "OpenAI",
      modelId: "gpt-6.3-astra",
      requests: 500_000,
      inputTokens: 2_000,
      outputTokens: 500,
      quality: "Good enough is fine",
    };

    const unconsented = await createAndDeliverReport(
      validPayload({
        idempotencyKey: "consent-check-1-12345678",
        intent: "consultation",
        consentConsultationContact: false,
        consentPriceDropUpdates: false,
        workloads: [highWorkload],
      }),
      new Headers({ "x-test-ip": "203.0.113.70" }),
      { env: TEST_ENV, redis, repository: repo, emailProvider: null },
    );
    expect(unconsented.status).toBe(201);
    expect(repo.leads[0].intent).toBe("save_report");
    expect(repo.leads[0].consentConsultationContact).toBe(false);
    expect(repo.leads[0].consentPriceDropUpdates).toBe(false);

    // Explicit opt-in in high savings band records consultation intent and consent.
    const consented = await createAndDeliverReport(
      validPayload({
        idempotencyKey: "consent-check-2-12345678",
        intent: "consultation",
        consentConsultationContact: true,
        consentPriceDropUpdates: true, // wrong band -> forced false server-side
        workloads: [highWorkload],
      }),
      new Headers({ "x-test-ip": "203.0.113.71" }),
      { env: TEST_ENV, redis, repository: repo, emailProvider: null },
    );
    expect(consented.status).toBe(201);
    expect(repo.leads[1].intent).toBe("consultation");
    expect(repo.leads[1].consentConsultationContact).toBe(true);
    expect(repo.leads[1].consentPriceDropUpdates).toBe(false);
  });
});
