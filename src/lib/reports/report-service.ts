import {
  buildPublicReportSnapshot,
  buildPublicReportUrl,
  buildSanitizedWorkloadSnapshots,
  generatePublicReportId,
  serializePublicReport,
} from "@/features/reports/public";
import {
  createReportRequestSchema,
  publicIdSchema,
} from "@/features/reports/schema";
import {
  REPORT_SCHEMA_VERSION,
  type CreateReportApiResponse,
  type EmailDeliveryStatus,
  type PublicReportLookupResult,
  type ReportErrorCode,
} from "@/features/reports/types";
import { optimizeReport } from "@/lib/optimization/engine";
import {
  hashClientIdentifier,
  resolveClientIp,
} from "@/lib/security/client-ip";
import { createRateLimiter } from "@/lib/security/rate-limit";
import {
  RedisUnavailableError,
  createUpstashRedisClient,
  type RedisCommandClient,
} from "@/lib/security/redis";
import { resolveEmailProvider } from "@/lib/email/provider";
import { EmailProviderError, type EmailProvider } from "@/lib/email/types";
import {
  REPORT_LIMITS,
  readReportsWriteConfig,
  readSupabaseConfig,
  type ReportsRuntimeConfig,
} from "./config";
import {
  ReportsDatabaseError,
  createSupabaseReportsRepository,
  type ReportsRepository,
} from "./repository";

export interface ReportServiceResult {
  status: number;
  body: CreateReportApiResponse;
  headers?: Record<string, string>;
}

export interface CreateReportDeps {
  env?: Record<string, string | undefined>;
  configOverride?: ReportsRuntimeConfig;
  redis?: RedisCommandClient;
  repository?: ReportsRepository;
  emailProvider?: EmailProvider | null;
  makePublicId?: () => string;
}

function logDev(
  nodeEnv: string,
  stage: string,
  details: Record<string, unknown>,
) {
  if (nodeEnv === "production") return;
  console.error("[prefix:reports]", JSON.stringify({ stage, ...details }));
}

function fail(
  status: number,
  code: ReportErrorCode,
  message: string,
  retryAfterSeconds?: number,
): ReportServiceResult {
  return {
    status,
    body: {
      ok: false,
      error: {
        code,
        message,
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      },
    },
    ...(retryAfterSeconds !== undefined
      ? { headers: { "Retry-After": String(retryAfterSeconds) } }
      : {}),
  };
}

function emailMessageForStatus(
  status: EmailDeliveryStatus,
  lastError?: string | null,
): string {
  switch (status) {
    case "sent":
      return "Your report was saved and emailed to you.";
    case "skipped_unconfigured":
      return "Your report was saved, but email delivery is not configured on this server. Copy the link below to keep it.";
    case "rate_limited":
      return "Your report was saved, but email delivery was skipped because an email was sent recently. Copy the link below.";
    case "failed":
      if (lastError === "uncertain") {
        return "Your report was saved, but email delivery could not be confirmed after connecting. Check your inbox or copy the link below — no automatic retry was sent.";
      }
      return "Your report was saved, but email delivery failed. Copy the link below — you don't need to recreate your report.";
    default:
      return "Your report was saved. Copy the link below.";
  }
}

export async function createAndDeliverReport(
  rawBody: unknown,
  headers: Headers,
  deps: CreateReportDeps = {},
): Promise<ReportServiceResult> {
  // 1. Validate runtime config (fail closed without exposing secrets).
  let config: ReportsRuntimeConfig;
  if (deps.configOverride) {
    config = deps.configOverride;
  } else {
    const cfg = readReportsWriteConfig(deps.env);
    if (!cfg.ok) {
      return fail(
        503,
        "SERVICE_UNAVAILABLE",
        "Saving reports is not configured right now. You can keep using the calculator locally.",
      );
    }
    config = cfg.config;
  }

  // 2. Strictly validate request payload (rejects unknown keys such as client-supplied totals).
  const parsed = createReportRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ||
      "Check your email and workload details before saving.";
    return fail(400, "INVALID_REQUEST", message);
  }
  const input = parsed.data;

  // 3. Apply per-IP abuse protection via shared Upstash Redis limiter (separate namespace).
  const redis =
    deps.redis ??
    createUpstashRedisClient({
      url: config.upstashRedisRestUrl,
      token: config.upstashRedisRestToken,
    });

  const ip = resolveClientIp(headers, {
    trustedIpHeader: config.trustedIpHeader,
    isVercel: config.isVercel,
  });
  const ipHash = hashClientIdentifier(ip, config.rateLimitSecret);
  const ipLimiter = createRateLimiter({
    namespace: "reports",
    maxRequests: REPORT_LIMITS.ipRateLimitMax,
    windowSeconds: REPORT_LIMITS.ipRateLimitWindowSeconds,
    redis,
  });

  try {
    const limit = await ipLimiter.check(ipHash);
    if (!limit.allowed) {
      return fail(
        429,
        "RATE_LIMIT_EXCEEDED",
        `Too many report requests. Try again in ${limit.retryAfterSeconds} seconds.`,
        limit.retryAfterSeconds,
      );
    }
  } catch (error) {
    if (error instanceof RedisUnavailableError) {
      logDev(config.nodeEnv, "redis_ip_limit_error", { reason: error.message });
      return fail(
        503,
        "PROTECTION_UNAVAILABLE",
        "Report saving is temporarily unavailable. Your analysis is still visible above.",
      );
    }
    return fail(
      500,
      "INTERNAL_ERROR",
      "Could not process your request right now.",
    );
  }

  // 4. Authoritative server-side recalculation using canonical deterministic engine.
  let computed;
  try {
    computed = optimizeReport(input.workloads, input.controls);
  } catch {
    return fail(
      400,
      "INVALID_REQUEST",
      "Workload values or optimization assumptions are invalid.",
    );
  }

  const publicId = (deps.makePublicId ?? generatePublicReportId)();
  const workloadsSnapshot = buildSanitizedWorkloadSnapshots(input.workloads);
  const reportSnapshot = buildPublicReportSnapshot(input.workloads, computed);

  // Enforce server-side intent and optional consent consistency against server-computed band.
  const effectiveConsultationConsent =
    computed.savingsBand === "high" && input.consentConsultationContact;
  const effectivePriceDropConsent =
    computed.savingsBand === "low" && input.consentPriceDropUpdates;
  const effectiveIntent =
    input.intent === "consultation" && effectiveConsultationConsent
      ? "consultation"
      : input.intent === "price_drop" && effectivePriceDropConsent
        ? "price_drop"
        : "save_report";

  // 5. Persist report + private lead atomically (idempotency-key locked).
  const repository =
    deps.repository ??
    createSupabaseReportsRepository({
      url: config.supabaseUrl,
      secretKey: config.supabaseSecretKey,
    });

  let saved;
  try {
    saved = await repository.createReportWithLead({
      idempotencyKey: input.idempotencyKey,
      publicId,
      schemaVersion: REPORT_SCHEMA_VERSION,
      pricingVersion: computed.pricingVersion,
      pricingChecked: computed.pricingChecked,
      savingsBand: computed.savingsBand,
      baselineMonthly: computed.baselineMonthly,
      optimizedMonthly: computed.optimizedMonthly,
      monthlySavings: computed.monthlySavings,
      annualSavings: computed.annualSavings,
      workloadsSnapshot,
      reportSnapshot,
      lead: {
        email: input.email,
        company: input.company,
        role: input.role,
        monthlySpendBand: input.monthlySpendBand,
        intent: effectiveIntent,
        consentReportDelivery: input.consentReportDelivery,
        consentConsultationContact: effectiveConsultationConsent,
        consentPriceDropUpdates: effectivePriceDropConsent,
      },
    });
  } catch (error) {
    if (error instanceof ReportsDatabaseError) {
      logDev(config.nodeEnv, "db_persist_error", { reason: error.message });
      return fail(
        502,
        "DATABASE_ERROR",
        "Could not save your report right now. Your results remain visible on this page.",
      );
    }
    return fail(500, "INTERNAL_ERROR", "Could not save your report right now.");
  }

  const reportPath = `/report/${encodeURIComponent(saved.reportPublicId)}`;
  const reportUrl = buildPublicReportUrl(config.appUrl, saved.reportPublicId);

  // If duplicate idempotent replay already sent or handled email, do not re-send.
  if (saved.isDuplicate && saved.emailStatus !== "pending") {
    return {
      status: 200,
      body: {
        ok: true,
        data: {
          publicId: saved.reportPublicId,
          reportPath,
          reportUrl,
          createdAt: saved.createdAt,
          savingsBand: computed.savingsBand,
          emailStatus: saved.emailStatus,
          emailMessage: emailMessageForStatus(saved.emailStatus),
          isDuplicate: true,
        },
      },
    };
  }

  // 6. Attempt transactional email delivery via the single configured adapter.
  // Never switches providers automatically after a failed send.
  const emailProvider =
    deps.emailProvider !== undefined
      ? deps.emailProvider
      : resolveEmailProvider(config);

  if (deps.emailProvider === undefined && config.emailProvider === "invalid") {
    logDev(config.nodeEnv, "email_provider_invalid", {
      note: "EMAIL_PROVIDER must be 'resend' or 'smtp'.",
    });
  }

  let emailStatus: EmailDeliveryStatus = "pending";
  let providerId: string | null = null;
  let lastError: string | null = null;

  if (!input.consentReportDelivery || !emailProvider) {
    emailStatus = "skipped_unconfigured";
  } else {
    // Email bombing protection: per-recipient cooldown + aggregate daily email cap.
    const emailHash = hashClientIdentifier(input.email, config.rateLimitSecret);
    const recipientLimiter = createRateLimiter({
      namespace: "report-email",
      maxRequests: REPORT_LIMITS.emailCooldownMax,
      windowSeconds: REPORT_LIMITS.emailCooldownWindowSeconds,
      redis,
    });
    const dailyEmailLimiter = createRateLimiter({
      namespace: "report-email-daily",
      maxRequests: REPORT_LIMITS.emailDailyCapMax,
      windowSeconds: REPORT_LIMITS.emailDailyWindowSeconds,
      redis,
    });
    const utcDay = new Date().toISOString().slice(0, 10);

    try {
      const [recipientCheck, dailyCheck] = await Promise.all([
        recipientLimiter.check(emailHash),
        dailyEmailLimiter.check(utcDay),
      ]);
      if (!recipientCheck.allowed || !dailyCheck.allowed) {
        emailStatus = "rate_limited";
      } else {
        const sent = await emailProvider.sendReportEmail({
          to: input.email,
          reportUrl,
          baselineMonthly: computed.baselineMonthly,
          optimizedMonthly: computed.optimizedMonthly,
          monthlySavings: computed.monthlySavings,
          annualSavings: computed.annualSavings,
          pricingChecked: computed.pricingChecked,
          idempotencyKey: `report-email/${saved.reportPublicId}`,
        });
        emailStatus = "sent";
        providerId = sent.providerId;
      }
    } catch (error) {
      emailStatus = "failed";
      if (error instanceof EmailProviderError) {
        lastError = error.code;
        logDev(config.nodeEnv, "email_send_failed", {
          code: error.code,
          reason: error.message,
        });
      } else if (error instanceof RedisUnavailableError) {
        lastError = "rate_limit_unavailable";
        logDev(config.nodeEnv, "email_limit_unavailable", {
          reason: error.message,
        });
      } else {
        lastError = "unexpected_error";
      }
    }
  }

  try {
    await repository.updateEmailDelivery({
      idempotencyKey: input.idempotencyKey,
      emailStatus,
      providerId,
      lastError,
    });
  } catch {
    // Report is already persisted; log quietly in dev and still return the valid report link.
    logDev(config.nodeEnv, "delivery_status_update_failed", { emailStatus });
  }

  return {
    status: saved.isDuplicate ? 200 : 201,
    body: {
      ok: true,
      data: {
        publicId: saved.reportPublicId,
        reportPath,
        reportUrl,
        createdAt: saved.createdAt,
        savingsBand: computed.savingsBand,
        emailStatus,
        emailMessage: emailMessageForStatus(emailStatus, lastError),
        isDuplicate: saved.isDuplicate,
      },
    },
  };
}

export async function loadPublicReport(
  rawPublicId: string,
  deps: {
    env?: Record<string, string | undefined>;
    repository?: ReportsRepository;
  } = {},
): Promise<PublicReportLookupResult> {
  const nodeEnv = deps.env?.NODE_ENV ?? process.env.NODE_ENV ?? "development";
  const idParsed = publicIdSchema.safeParse(rawPublicId);
  if (!idParsed.success) {
    return { status: "invalid_id" };
  }

  let repository = deps.repository;
  if (!repository) {
    const db = readSupabaseConfig(deps.env);
    if (!db.ok) {
      logDev(nodeEnv, "report_lookup_missing_config", { reason: db.reason });
      return { status: "missing_config" };
    }
    repository = createSupabaseReportsRepository({
      url: db.supabaseUrl,
      secretKey: db.supabaseSecretKey,
    });
  }

  try {
    const row = await repository.getPublicReportById(idParsed.data);
    if (!row) return { status: "not_found" };
    if (row.revoked_at) return { status: "revoked" };
    if (row.schema_version !== REPORT_SCHEMA_VERSION) {
      logDev(nodeEnv, "report_lookup_unsupported_version", {
        schemaVersion: row.schema_version,
      });
      return { status: "unsupported_version" };
    }
    const serialized = serializePublicReport(row);
    if (!serialized) {
      logDev(nodeEnv, "report_lookup_invalid_snapshot", {
        schemaVersion: row.schema_version,
      });
      return { status: "invalid_snapshot" };
    }
    return { status: "ok", report: serialized };
  } catch (error) {
    if (error instanceof ReportsDatabaseError) {
      logDev(nodeEnv, "report_lookup_db_error", {
        kind: error.kind,
        httpStatus: error.httpStatus,
        pgCode: error.pgCode,
        reason: error.message,
      });
      if (error.kind === "auth") return { status: "auth_error" };
      if (error.kind === "permissions") return { status: "permissions_error" };
      if (error.kind === "network") return { status: "network_error" };
      if (error.kind === "invalid_response")
        return { status: "invalid_snapshot" };
    } else {
      logDev(nodeEnv, "report_lookup_unexpected_error", {
        errorName: error instanceof Error ? error.name : "unknown",
      });
    }
    return { status: "error" };
  }
}
