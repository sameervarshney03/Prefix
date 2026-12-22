import { INTAKE_LIMITS } from "@/lib/ai/config";

export interface RedisCommandClient {
  eval(
    script: string,
    keys: string[],
    args: Array<string | number>,
  ): Promise<unknown>;
  incrBy?(key: string, amount: number): Promise<number>;
}

export class RedisUnavailableError extends Error {
  constructor(message = "Protection storage is temporarily unavailable.") {
    super(message);
    this.name = "RedisUnavailableError";
  }
}

/**
 * Minimal Upstash Redis REST client using native fetch.
 * Zero extra SDK dependencies, explicit timeout, and no automatic retries.
 */
export function createUpstashRedisClient(options: {
  url: string;
  token: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): RedisCommandClient {
  const baseUrl = options.url.replace(/\/+$/, "");
  const timeoutMs = options.timeoutMs ?? INTAKE_LIMITS.redisTimeoutMs;
  const fetchFn = options.fetchImpl ?? fetch;

  return {
    async eval(script, keys, args) {
      let response: Response;
      try {
        response = await fetchFn(baseUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${options.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify([
            "EVAL",
            script,
            keys.length,
            ...keys,
            ...args.map((arg) => String(arg)),
          ]),
          cache: "no-store",
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new RedisUnavailableError(
          "Could not reach Redis protection store.",
        );
      }

      if (!response.ok) {
        throw new RedisUnavailableError(
          `Redis protection store returned HTTP ${response.status}.`,
        );
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new RedisUnavailableError("Redis returned malformed JSON.");
      }

      if (
        typeof payload !== "object" ||
        payload === null ||
        ("error" in payload && (payload as { error?: unknown }).error)
      ) {
        throw new RedisUnavailableError("Redis command failed.");
      }

      if (!("result" in payload)) {
        throw new RedisUnavailableError("Redis response missing result field.");
      }

      return (payload as { result: unknown }).result;
    },
  };
}
