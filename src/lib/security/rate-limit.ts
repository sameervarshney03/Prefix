import { RedisUnavailableError, type RedisCommandClient } from "./redis";

export interface RateLimitDecision {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
}

export interface RateLimiterOptions {
  namespace: string;
  maxRequests: number;
  windowSeconds: number;
  redis: RedisCommandClient;
}

/**
 * Atomic fixed-window rate limiter script.
 * Guarantees increment, TTL initialization, and remaining TTL read happen atomically.
 */
export const FIXED_WINDOW_RATE_LIMIT_LUA = `
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local current = redis.call('INCR', key)
if current == 1 then
  redis.call('EXPIRE', key, window)
end
local ttl = redis.call('TTL', key)
if ttl < 0 then
  redis.call('EXPIRE', key, window)
  ttl = window
end
if current > limit then
  return {0, current, ttl}
end
return {1, current, ttl}
`.trim();

/**
 * Reusable rate-limiter factory shared between Day 4 intake and Day 5 lead capture.
 */
export function createRateLimiter(options: RateLimiterOptions) {
  const { namespace, maxRequests, windowSeconds, redis } = options;

  return {
    async check(clientKey: string): Promise<RateLimitDecision> {
      const key = `prefix:rl:v1:${namespace}:${clientKey}`;
      const raw = await redis.eval(
        FIXED_WINDOW_RATE_LIMIT_LUA,
        [key],
        [maxRequests, windowSeconds],
      );

      if (!Array.isArray(raw) || raw.length < 3) {
        throw new RedisUnavailableError(
          "Unexpected rate-limit store response.",
        );
      }

      const allowed = Number(raw[0]) === 1;
      const count = Number(raw[1]);
      const retryAfterSeconds = Math.max(1, Math.ceil(Number(raw[2])));

      if (!Number.isFinite(count) || !Number.isFinite(retryAfterSeconds)) {
        throw new RedisUnavailableError(
          "Non-finite rate-limit store response.",
        );
      }

      return {
        allowed,
        count,
        limit: maxRequests,
        retryAfterSeconds,
      };
    },
  };
}
