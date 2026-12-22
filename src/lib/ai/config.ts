import {
  EXTRACTION_RESPONSE_JSON_SCHEMA,
  MAX_INTAKE_DESCRIPTION_LENGTH,
} from "@/features/intake/schema";
import { buildIntakeSystemPrompt } from "./prompt";

export interface VerifiedModelPricing {
  modelId: string;
  provider: "google-gemini";
  inputMicroUsdPer1M: bigint;
  outputMicroUsdPer1M: bigint;
  checkedDate: string;
  sourceUrl: string;
  notes: string;
}

/**
 * Verified official pricing registry for intake LLM models.
 * Live AI calls fail closed if the configured model is not present here,
 * ensuring worst-case daily spend reservations are always backed by verified rates.
 */
export const VERIFIED_INTAKE_MODEL_PRICING: Readonly<
  Record<string, VerifiedModelPricing>
> = {
  "gemini-3.5-flash-lite": {
    modelId: "gemini-3.5-flash-lite",
    provider: "google-gemini",
    inputMicroUsdPer1M: BigInt(300_000), // $0.30 / 1M input tokens
    outputMicroUsdPer1M: BigInt(2_500_000), // $2.50 / 1M output tokens (includes thinking tokens)
    checkedDate: "2026-12-22",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    notes:
      "Paid-tier standard rates. Replacement for deprecated gemini-2.5-flash. Thinking tokens billed at output rate; thinkingLevel='minimal' and maxOutputTokens caps total output+thinking.",
  },
};

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const ASSIGNMENT_HARD_DAILY_CAP_MICRO_USD = BigInt(5_000_000); // $5.00
export const DEFAULT_DAILY_BUDGET_USD = 4.5; // $0.50 safety margin below $5.00
export const MICRO_USD_PER_USD = BigInt(1_000_000);

export const INTAKE_LIMITS = {
  maxDescriptionChars: MAX_INTAKE_DESCRIPTION_LENGTH,
  maxRequestBodyBytes: 16_384, // 16 KB raw HTTP body bound (max 3k chars UTF-8 is <= 12 KB)
  maxProviderResponseBytes: 65_536, // 64 KB provider JSON response bound
  maxOutputTokens: 4_096, // Hard cap covering JSON output + thinking tokens
  providerTimeoutMs: 15_000, // 15s explicit provider timeout, zero retries
  redisTimeoutMs: 5_000, // 5s timeout for rate-limit / budget store
  rateLimitMaxRequests: 5, // 5 extraction requests...
  rateLimitWindowSeconds: 600, // ...per 10 minutes per IP
  inputBytesPerTokenNumerator: BigInt(5), // 1.25x UTF-8 bytes safety upper bound
  inputBytesPerTokenDenominator: BigInt(4),
  protocolOverheadTokens: BigInt(512),
  costSafetyMarginNumerator: BigInt(11), // +10% upward operational safety margin
  costSafetyMarginDenominator: BigInt(10),
  budgetKeyTtlSeconds: 172_800, // 48 hours
} as const;

export interface IntakeRuntimeConfig {
  enabled: boolean;
  geminiApiKey: string;
  geminiModel: string;
  pricing: VerifiedModelPricing | null;
  upstashRedisRestUrl: string;
  upstashRedisRestToken: string;
  rateLimitSecret: string;
  dailyBudgetMicroUsd: bigint;
  dailyBudgetUsd: number;
  trustedIpHeader: string | null;
  nodeEnv: string;
  isVercel: boolean;
}

export function parseDailyBudgetMicroUsd(raw: string | undefined):
  | {
      ok: true;
      microUsd: bigint;
      usd: number;
    }
  | {
      ok: false;
      reason: string;
    } {
  if (!raw || !raw.trim()) {
    const microUsd = BigInt(Math.round(DEFAULT_DAILY_BUDGET_USD * 1_000_000));
    return { ok: true, microUsd, usd: DEFAULT_DAILY_BUDGET_USD };
  }
  const parsed = Number(raw.trim());
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return {
      ok: false,
      reason: "AI_DAILY_BUDGET_USD must be a positive finite number.",
    };
  }
  // Round DOWN when converting configured USD cap to micro-USD so we never exceed the configured cap.
  const microUsd = BigInt(Math.floor(parsed * 1_000_000));
  if (microUsd <= BigInt(0)) {
    return {
      ok: false,
      reason: "AI_DAILY_BUDGET_USD must be greater than $0.000001.",
    };
  }
  if (microUsd > ASSIGNMENT_HARD_DAILY_CAP_MICRO_USD) {
    return {
      ok: false,
      reason: "AI_DAILY_BUDGET_USD cannot exceed the $5.00 daily hard limit.",
    };
  }
  return { ok: true, microUsd, usd: Number(microUsd) / 1_000_000 };
}

export function readIntakeConfig(
  env: Record<string, string | undefined> = process.env,
):
  | { ok: true; config: IntakeRuntimeConfig }
  | {
      ok: false;
      code: "AI_DISABLED" | "MISSING_CONFIGURATION";
      reason: string;
    } {
  const enabled = env.AI_INTAKE_ENABLED?.trim().toLowerCase() === "true";
  if (!enabled) {
    return {
      ok: false,
      code: "AI_DISABLED",
      reason: "AI extraction is currently disabled.",
    };
  }

  const budgetResult = parseDailyBudgetMicroUsd(env.AI_DAILY_BUDGET_USD);
  if (!budgetResult.ok) {
    return {
      ok: false,
      code: "MISSING_CONFIGURATION",
      reason: budgetResult.reason,
    };
  }

  const geminiApiKey = env.GEMINI_API_KEY?.trim() ?? "";
  const geminiModel = env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const pricing = VERIFIED_INTAKE_MODEL_PRICING[geminiModel] ?? null;
  const upstashRedisRestUrl = env.UPSTASH_REDIS_REST_URL?.trim() ?? "";
  const upstashRedisRestToken = env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? "";
  const rateLimitSecret = env.RATE_LIMIT_SECRET?.trim() ?? "";
  const trustedIpHeader = env.TRUSTED_IP_HEADER?.trim().toLowerCase() || null;

  if (!geminiApiKey) {
    return {
      ok: false,
      code: "MISSING_CONFIGURATION",
      reason: "AI extraction API key is not configured.",
    };
  }

  if (!pricing) {
    return {
      ok: false,
      code: "MISSING_CONFIGURATION",
      reason: `Configured model "${geminiModel}" has no verified pricing record; live AI calls are blocked.`,
    };
  }

  if (!upstashRedisRestUrl || !upstashRedisRestToken) {
    return {
      ok: false,
      code: "MISSING_CONFIGURATION",
      reason: "Shared Redis protection store is not configured.",
    };
  }

  try {
    const parsedUrl = new URL(upstashRedisRestUrl);
    if (
      parsedUrl.protocol !== "https:" &&
      parsedUrl.hostname !== "localhost" &&
      parsedUrl.hostname !== "127.0.0.1"
    ) {
      return {
        ok: false,
        code: "MISSING_CONFIGURATION",
        reason: "UPSTASH_REDIS_REST_URL must use HTTPS in production.",
      };
    }
  } catch {
    return {
      ok: false,
      code: "MISSING_CONFIGURATION",
      reason: "UPSTASH_REDIS_REST_URL is not a valid URL.",
    };
  }

  if (rateLimitSecret.length < 16) {
    return {
      ok: false,
      code: "MISSING_CONFIGURATION",
      reason: "RATE_LIMIT_SECRET must be at least 16 characters.",
    };
  }

  return {
    ok: true,
    config: {
      enabled,
      geminiApiKey,
      geminiModel,
      pricing,
      upstashRedisRestUrl,
      upstashRedisRestToken,
      rateLimitSecret,
      dailyBudgetMicroUsd: budgetResult.microUsd,
      dailyBudgetUsd: budgetResult.usd,
      trustedIpHeader,
      nodeEnv: env.NODE_ENV ?? "development",
      isVercel: env.VERCEL === "1",
    },
  };
}

export function getFixedPromptByteLengths() {
  const systemPromptBytes = Buffer.byteLength(
    buildIntakeSystemPrompt(),
    "utf8",
  );
  const jsonSchemaBytes = Buffer.byteLength(
    JSON.stringify(EXTRACTION_RESPONSE_JSON_SCHEMA),
    "utf8",
  );
  return { systemPromptBytes, jsonSchemaBytes };
}
