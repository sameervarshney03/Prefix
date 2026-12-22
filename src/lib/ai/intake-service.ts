import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import {
  EXTRACTION_VERSION,
  intakeRequestSchema,
  normalizeExtractionResponse,
} from "@/features/intake/schema";
import type {
  IntakeApiResponse,
  IntakeErrorCode,
} from "@/features/intake/types";
import {
  INTAKE_LIMITS,
  readIntakeConfig,
  type IntakeRuntimeConfig,
} from "./config";
import { createDailyBudgetGuard, estimateWorstCaseReservation } from "./budget";
import {
  ExtractionProviderError,
  createGeminiExtractionProvider,
  type ExtractionProvider,
} from "./provider";
import {
  RedisUnavailableError,
  createUpstashRedisClient,
  type RedisCommandClient,
} from "@/lib/security/redis";
import {
  hashClientIdentifier,
  resolveClientIp,
} from "@/lib/security/client-ip";
import { createRateLimiter } from "@/lib/security/rate-limit";

export const DAILY_LIMIT_USER_MESSAGE =
  "AI extraction has reached its daily limit. You can still enter your workload manually.";

export interface IntakeServiceResult {
  status: number;
  body: IntakeApiResponse;
  headers?: Record<string, string>;
}

export interface IntakeServiceDeps {
  env?: Record<string, string | undefined>;
  configOverride?: IntakeRuntimeConfig;
  redis?: RedisCommandClient;
  provider?: ExtractionProvider;
  now?: () => Date;
  makeId?: (index: number) => string;
}

/**
 * Safe development-only structured logger.
 * Never runs in production and never emits API keys, Redis tokens, or user descriptions.
 */
function logDevDiagnostic(
  nodeEnv: string,
  stage: string,
  details: Record<string, unknown>,
) {
  if (nodeEnv === "production") return;
  console.error("[prefix:intake]", JSON.stringify({ stage, ...details }));
}

function fail(
  status: number,
  code: IntakeErrorCode,
  message: string,
  retryAfterSeconds?: number,
): IntakeServiceResult {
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

export async function processIntakeRequest(
  rawBody: unknown,
  headers: Headers,
  deps: IntakeServiceDeps = {},
): Promise<IntakeServiceResult> {
  // 1. Validate runtime configuration and fail closed if disabled or incomplete.
  let config: IntakeRuntimeConfig;
  if (deps.configOverride) {
    if (!deps.configOverride.enabled || !deps.configOverride.pricing) {
      return fail(
        503,
        deps.configOverride.enabled ? "MISSING_CONFIGURATION" : "AI_DISABLED",
        "AI extraction is currently unavailable. Please enter your workload manually.",
      );
    }
    config = deps.configOverride;
  } else {
    const configResult = readIntakeConfig(deps.env);
    if (!configResult.ok) {
      return fail(
        503,
        configResult.code,
        configResult.code === "AI_DISABLED"
          ? "AI extraction is currently disabled. You can enter your workload manually."
          : "AI extraction is not configured right now. You can enter your workload manually.",
      );
    }
    config = configResult.config;
  }

  // 2. Validate request body shape and description length before touching Redis or provider.
  const requestParsed = intakeRequestSchema.safeParse(rawBody);
  if (!requestParsed.success) {
    const message =
      requestParsed.error.issues[0]?.message ||
      "Enter a valid workload description (10–3,000 characters).";
    return fail(400, "INVALID_REQUEST", message);
  }
  const { description } = requestParsed.data;

  // 3. Shared protection storage (Redis). Never fall back to in-memory counters in production.
  const redis =
    deps.redis ??
    createUpstashRedisClient({
      url: config.upstashRedisRestUrl,
      token: config.upstashRedisRestToken,
    });

  // 4. Per-IP keyed rate limiting (no raw IPs stored).
  const clientIp = resolveClientIp(headers, {
    trustedIpHeader: config.trustedIpHeader,
    isVercel: config.isVercel,
  });
  const hashedIp = hashClientIdentifier(clientIp, config.rateLimitSecret);
  const limiter = createRateLimiter({
    namespace: "intake",
    maxRequests: INTAKE_LIMITS.rateLimitMaxRequests,
    windowSeconds: INTAKE_LIMITS.rateLimitWindowSeconds,
    redis,
  });

  try {
    const limitResult = await limiter.check(hashedIp);
    if (!limitResult.allowed) {
      return fail(
        429,
        "RATE_LIMIT_EXCEEDED",
        `Too many extraction requests. Try again in ${limitResult.retryAfterSeconds} seconds, or enter your workload manually.`,
        limitResult.retryAfterSeconds,
      );
    }
  } catch (error) {
    if (error instanceof RedisUnavailableError) {
      logDevDiagnostic(config.nodeEnv, "redis_rate_limit_error", {
        reason: error.message,
      });
      return fail(
        503,
        "PROTECTION_UNAVAILABLE",
        "AI extraction is temporarily unavailable. You can still enter your workload manually.",
      );
    }
    logDevDiagnostic(config.nodeEnv, "rate_limit_unexpected_error", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return fail(
      500,
      "INTERNAL_ERROR",
      "Could not process your request right now. Please enter your workload manually.",
    );
  }

  // 5. Compute conservative worst-case reservation in integer micro-USD and reserve atomically.
  const reservation = estimateWorstCaseReservation(
    description,
    config.pricing!,
  );
  const budgetGuard = createDailyBudgetGuard({
    redis,
    limitMicroUsd: config.dailyBudgetMicroUsd,
    now: deps.now,
  });

  try {
    const budgetResult = await budgetGuard.reserve(
      reservation.reservedMicroUsd,
    );
    if (!budgetResult.allowed) {
      return fail(429, "DAILY_BUDGET_EXHAUSTED", DAILY_LIMIT_USER_MESSAGE);
    }
  } catch (error) {
    if (error instanceof RedisUnavailableError) {
      logDevDiagnostic(config.nodeEnv, "redis_budget_error", {
        reason: error.message,
      });
      return fail(
        503,
        "PROTECTION_UNAVAILABLE",
        "AI extraction is temporarily unavailable. You can still enter your workload manually.",
      );
    }
    logDevDiagnostic(config.nodeEnv, "budget_unexpected_error", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return fail(
      500,
      "INTERNAL_ERROR",
      "Could not verify daily extraction budget. Please enter your workload manually.",
    );
  }

  // 6. Call LLM provider once (zero automatic retries; reservation is kept on timeout/error).
  const provider =
    deps.provider ??
    createGeminiExtractionProvider({
      apiKey: config.geminiApiKey,
      model: config.geminiModel,
    });

  let providerResult;
  try {
    providerResult = await provider.extract(description);
  } catch (error) {
    if (error instanceof ExtractionProviderError) {
      if (error.kind === "timeout") {
        logDevDiagnostic(config.nodeEnv, "provider_timeout", {
          model: config.geminiModel,
          ...error.diagnostic,
        });
        return fail(
          504,
          "PROVIDER_TIMEOUT",
          "AI extraction took too long and timed out. Your existing workloads are unchanged. Please try again or enter manually.",
        );
      }
      if (error.kind === "auth") {
        logDevDiagnostic(config.nodeEnv, "provider_auth_error", {
          model: config.geminiModel,
          ...error.diagnostic,
        });
        return fail(
          503,
          "PROVIDER_AUTH_ERROR",
          "AI extraction is temporarily unavailable due to a configuration issue. You can still enter your workload manually.",
        );
      }
      if (
        error.kind === "invalid_response" ||
        error.kind === "response_too_large"
      ) {
        logDevDiagnostic(config.nodeEnv, `provider_${error.kind}`, {
          model: config.geminiModel,
          ...error.diagnostic,
        });
        return fail(
          502,
          "INVALID_PROVIDER_RESPONSE",
          "The AI service returned an unreadable response. Your existing workloads are unchanged. Try rephrasing or enter manually.",
        );
      }
      logDevDiagnostic(config.nodeEnv, "provider_unavailable", {
        model: config.geminiModel,
        ...error.diagnostic,
      });
      return fail(
        502,
        "PROVIDER_UNAVAILABLE",
        "The AI service is temporarily unavailable. You can still enter your workload manually.",
      );
    }
    logDevDiagnostic(config.nodeEnv, "provider_unexpected_error", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return fail(
      500,
      "INTERNAL_ERROR",
      "Something went wrong while extracting your workload. You can still enter it manually.",
    );
  }

  // 7. Parse provider JSON and strictly validate + deterministically normalize.
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(providerResult.rawJsonText);
  } catch {
    logDevDiagnostic(config.nodeEnv, "output_invalid_json", {
      model: providerResult.model,
      finishReason: providerResult.finishReason,
      outputLength: providerResult.rawJsonText.length,
    });
    return fail(
      502,
      "INVALID_PROVIDER_RESPONSE",
      "Could not read the structured output from the AI service. Please try again or enter manually.",
    );
  }

  if (
    typeof parsedJson === "object" &&
    parsedJson !== null &&
    Array.isArray((parsedJson as { workloads?: unknown }).workloads) &&
    (parsedJson as { workloads: unknown[] }).workloads.length === 0
  ) {
    logDevDiagnostic(config.nodeEnv, "empty_extraction", {
      model: providerResult.model,
    });
    return fail(
      422,
      "EMPTY_EXTRACTION",
      "No workloads were detected in that description. Mention at least one LLM task and volume, or enter manually.",
    );
  }

  try {
    const normalized = normalizeExtractionResponse(
      parsedJson,
      deps.makeId ?? (() => randomUUID()),
    );
    return {
      status: 200,
      body: {
        ok: true,
        data: {
          ...normalized,
          meta: {
            extractionVersion: EXTRACTION_VERSION,
            model: providerResult.model,
            normalizedAt: (deps.now ?? (() => new Date()))().toISOString(),
          },
        },
      },
    };
  } catch (error) {
    if (error instanceof ZodError) {
      logDevDiagnostic(config.nodeEnv, "schema_validation_failed", {
        model: providerResult.model,
        issues: error.issues.slice(0, 8).map((issue) => ({
          path: issue.path.join("."),
          code: issue.code,
        })),
      });
      return fail(
        502,
        "VALIDATION_FAILED",
        "The extracted workload did not match the required format. Please try again or enter manually.",
      );
    }
    logDevDiagnostic(config.nodeEnv, "normalization_unexpected_error", {
      errorName: error instanceof Error ? error.name : "unknown",
    });
    return fail(
      500,
      "INTERNAL_ERROR",
      "Could not validate the extracted workload. Please enter it manually.",
    );
  }
}
