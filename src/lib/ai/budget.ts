import {
  ASSIGNMENT_HARD_DAILY_CAP_MICRO_USD,
  INTAKE_LIMITS,
  getFixedPromptByteLengths,
  type VerifiedModelPricing,
} from "./config";
import { wrapUntrustedUserDescription } from "./prompt";
import {
  RedisUnavailableError,
  type RedisCommandClient,
} from "@/lib/security/redis";

/**
 * Atomic budget reservation Lua script.
 * Checks `current + amount <= limit` and increments inside one indivisible Redis execution.
 * Reservations are intentionally NEVER released on timeout or uncertain provider billing.
 */
export const RESERVE_DAILY_BUDGET_LUA = `
local key = KEYS[1]
local amount = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local ttl = tonumber(ARGV[3])
local current = tonumber(redis.call('GET', key) or '0')
if not current then
  return {-1, 0}
end
if current + amount > limit then
  return {0, current}
end
local updated = redis.call('INCRBY', key, amount)
if redis.call('TTL', key) < 0 then
  redis.call('EXPIRE', key, ttl)
end
return {1, updated}
`.trim();

function ceilDivBigInt(numerator: bigint, denominator: bigint): bigint {
  if (numerator <= BigInt(0)) return BigInt(0);
  return (numerator + denominator - BigInt(1)) / denominator;
}

export interface WorstCaseCostBreakdown {
  systemPromptBytes: number;
  jsonSchemaBytes: number;
  userPayloadBytes: number;
  totalInputBytes: number;
  upperBoundInputTokens: bigint;
  maxOutputTokens: bigint;
  inputCostMicroUsd: bigint;
  outputCostMicroUsd: bigint;
  rawTotalMicroUsd: bigint;
  reservedMicroUsd: bigint;
}

/**
 * Computes a conservative upper-bound reservation in integer micro-USD using BigInt
 * upward rounding so floating-point errors can never under-reserve.
 */
export function estimateWorstCaseReservation(
  userDescription: string,
  pricing: VerifiedModelPricing,
  options: {
    maxOutputTokens?: number;
    systemPromptBytes?: number;
    jsonSchemaBytes?: number;
  } = {},
): WorstCaseCostBreakdown {
  const fixed = getFixedPromptByteLengths();
  const systemPromptBytes =
    options.systemPromptBytes ?? fixed.systemPromptBytes;
  const jsonSchemaBytes = options.jsonSchemaBytes ?? fixed.jsonSchemaBytes;
  const wrappedUser = wrapUntrustedUserDescription(userDescription);
  const userPayloadBytes = Buffer.byteLength(wrappedUser, "utf8");
  const totalInputBytes =
    systemPromptBytes + jsonSchemaBytes + userPayloadBytes;

  const upperBoundInputTokens =
    ceilDivBigInt(
      BigInt(totalInputBytes) * INTAKE_LIMITS.inputBytesPerTokenNumerator,
      INTAKE_LIMITS.inputBytesPerTokenDenominator,
    ) + INTAKE_LIMITS.protocolOverheadTokens;

  const maxOutputTokens = BigInt(
    options.maxOutputTokens ?? INTAKE_LIMITS.maxOutputTokens,
  );

  const inputCostMicroUsd = ceilDivBigInt(
    upperBoundInputTokens * pricing.inputMicroUsdPer1M,
    BigInt(1_000_000),
  );
  const outputCostMicroUsd = ceilDivBigInt(
    maxOutputTokens * pricing.outputMicroUsdPer1M,
    BigInt(1_000_000),
  );
  const rawTotalMicroUsd = inputCostMicroUsd + outputCostMicroUsd;
  const reservedMicroUsd = ceilDivBigInt(
    rawTotalMicroUsd * INTAKE_LIMITS.costSafetyMarginNumerator,
    INTAKE_LIMITS.costSafetyMarginDenominator,
  );

  return {
    systemPromptBytes,
    jsonSchemaBytes,
    userPayloadBytes,
    totalInputBytes,
    upperBoundInputTokens,
    maxOutputTokens,
    inputCostMicroUsd,
    outputCostMicroUsd,
    rawTotalMicroUsd,
    reservedMicroUsd,
  };
}

/**
 * Daily reset boundary is UTC midnight (`YYYY-MM-DD`).
 * Computed once per request before reservation so requests crossing midnight
 * remain pinned to the day key on which they were reserved.
 */
export function getUtcDayKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getBudgetRedisKey(utcDay: string): string {
  return `prefix:ai:budget:v1:${utcDay}`;
}

export interface BudgetReservationResult {
  allowed: boolean;
  utcDay: string;
  reservedMicroUsd: bigint;
  spentMicroUsd: bigint;
  limitMicroUsd: bigint;
}

export function createDailyBudgetGuard(options: {
  redis: RedisCommandClient;
  limitMicroUsd: bigint;
  now?: () => Date;
}) {
  if (
    options.limitMicroUsd <= BigInt(0) ||
    options.limitMicroUsd > ASSIGNMENT_HARD_DAILY_CAP_MICRO_USD
  ) {
    throw new Error(
      "Daily budget limit must be positive and at most $5.00 (5,000,000 micro-USD).",
    );
  }

  const nowFn = options.now ?? (() => new Date());

  return {
    async reserve(amountMicroUsd: bigint): Promise<BudgetReservationResult> {
      if (amountMicroUsd <= BigInt(0)) {
        throw new Error("Reservation amount must be positive.");
      }

      const utcDay = getUtcDayKey(nowFn());
      const key = getBudgetRedisKey(utcDay);

      const raw = await options.redis.eval(
        RESERVE_DAILY_BUDGET_LUA,
        [key],
        [
          amountMicroUsd.toString(),
          options.limitMicroUsd.toString(),
          INTAKE_LIMITS.budgetKeyTtlSeconds,
        ],
      );

      if (!Array.isArray(raw) || raw.length < 2) {
        throw new RedisUnavailableError("Unexpected budget store response.");
      }

      const status = Number(raw[0]);
      if (status < 0) {
        throw new RedisUnavailableError("Budget store value is corrupted.");
      }

      const spentMicroUsd = BigInt(String(raw[1]));
      return {
        allowed: status === 1,
        utcDay,
        reservedMicroUsd: amountMicroUsd,
        spentMicroUsd,
        limitMicroUsd: options.limitMicroUsd,
      };
    },
  };
}
