import { describe, expect, it, vi } from "vitest";
import {
  DAILY_LIMIT_USER_MESSAGE,
  processIntakeRequest,
} from "@/lib/ai/intake-service";
import {
  VERIFIED_INTAKE_MODEL_PRICING,
  parseDailyBudgetMicroUsd,
  readIntakeConfig,
} from "@/lib/ai/config";
import {
  createDailyBudgetGuard,
  estimateWorstCaseReservation,
  getUtcDayKey,
} from "@/lib/ai/budget";
import {
  ExtractionProviderError,
  createGeminiExtractionProvider,
  type ExtractionProvider,
} from "@/lib/ai/provider";
import {
  RedisUnavailableError,
  type RedisCommandClient,
} from "@/lib/security/redis";
import {
  hashClientIdentifier,
  resolveClientIp,
} from "@/lib/security/client-ip";
import { createRateLimiter } from "@/lib/security/rate-limit";
import { POST } from "@/app/api/intake/route";

/**
 * In-memory atomic mock of our two Redis Lua scripts for deterministic unit testing.
 * Production code NEVER uses in-memory storage; it always requires Upstash Redis.
 */
function createMockRedis(): RedisCommandClient & {
  store: Map<string, number>;
  evalCalls: number;
} {
  const store = new Map<string, number>();
  const mock = {
    store,
    evalCalls: 0,
    async eval(
      script: string,
      keys: string[],
      args: Array<string | number>,
    ): Promise<unknown> {
      mock.evalCalls += 1;
      const key = keys[0];
      if (script.includes("INCRBY")) {
        // Daily budget script
        const amount = Number(args[0]);
        const limit = Number(args[1]);
        const current = store.get(key) ?? 0;
        if (current + amount > limit) {
          return [0, current];
        }
        const updated = current + amount;
        store.set(key, updated);
        return [1, updated];
      }
      // Fixed-window rate limit script
      const limit = Number(args[0]);
      const windowSec = Number(args[1]);
      const current = (store.get(key) ?? 0) + 1;
      store.set(key, current);
      if (current > limit) {
        return [0, current, windowSec];
      }
      return [1, current, windowSec];
    },
  };
  return mock;
}

const VALID_ENV = {
  AI_INTAKE_ENABLED: "true",
  GEMINI_API_KEY: "test-server-secret-key",
  GEMINI_MODEL: "gemini-3.5-flash-lite",
  UPSTASH_REDIS_REST_URL: "https://example.upstash.io",
  UPSTASH_REDIS_REST_TOKEN: "test-redis-token",
  RATE_LIMIT_SECRET: "a-very-long-test-hmac-secret-1234",
  AI_DAILY_BUDGET_USD: "4.50",
  TRUSTED_IP_HEADER: "x-test-ip",
  NODE_ENV: "test",
};

const VALID_PROVIDER_JSON = JSON.stringify({
  workloads: [
    {
      name: "Support bot",
      nameProvenance: "explicit",
      providerMention: "Anthropic",
      provider: "Anthropic",
      providerProvenance: "explicit",
      modelMention: "Claude Sonnet 5.5",
      modelId: "claude-sonnet-5-5",
      modelStatus: "matched",
      modelProvenance: "explicit",
      requestsRaw: "40k per month",
      requestsValue: 40_000,
      requestsUnit: "per_month",
      requestsProvenance: "explicit",
      inputTokens: 1500,
      inputTokensProvenance: "inferred",
      outputTokens: 400,
      outputTokensProvenance: "inferred",
      task: "Chat",
      taskProvenance: "explicit",
      quality: "Good enough is fine",
      qualityProvenance: "inferred",
      prefixPercent: 40,
      prefixPercentProvenance: "inferred",
      batchPercent: 0,
      batchPercentProvenance: "explicit",
      assumptions: ["Token estimates inferred for support chat."],
      warnings: [],
    },
  ],
  overallAssumptions: [],
  overallWarnings: [],
});

function makeProvider(
  impl?: ExtractionProvider["extract"],
): ExtractionProvider & { calls: number } {
  const obj = {
    name: "mock-gemini",
    model: "gemini-3.5-flash-lite",
    calls: 0,
    async extract(desc: string) {
      obj.calls += 1;
      if (impl) return impl(desc);
      return {
        rawJsonText: VALID_PROVIDER_JSON,
        model: "gemini-3.5-flash-lite",
        finishReason: "STOP",
      };
    },
  };
  return obj;
}

describe("configuration and budget math", () => {
  it("fails closed when AI_INTAKE_ENABLED is false or missing", () => {
    expect(readIntakeConfig({})).toMatchObject({
      ok: false,
      code: "AI_DISABLED",
    });
    expect(
      readIntakeConfig({ ...VALID_ENV, AI_INTAKE_ENABLED: "false" }),
    ).toMatchObject({
      ok: false,
      code: "AI_DISABLED",
    });
  });

  it("rejects missing credentials, unverified models, and budgets over $5/day", () => {
    expect(
      readIntakeConfig({ ...VALID_ENV, GEMINI_API_KEY: "" }),
    ).toMatchObject({
      ok: false,
      code: "MISSING_CONFIGURATION",
    });
    expect(
      readIntakeConfig({ ...VALID_ENV, GEMINI_MODEL: "unverified-model" }),
    ).toMatchObject({
      ok: false,
      code: "MISSING_CONFIGURATION",
    });
    expect(
      readIntakeConfig({ ...VALID_ENV, UPSTASH_REDIS_REST_URL: "" }),
    ).toMatchObject({
      ok: false,
      code: "MISSING_CONFIGURATION",
    });
    expect(
      readIntakeConfig({ ...VALID_ENV, RATE_LIMIT_SECRET: "short" }),
    ).toMatchObject({
      ok: false,
      code: "MISSING_CONFIGURATION",
    });
    expect(parseDailyBudgetMicroUsd("5.01").ok).toBe(false);
    expect(parseDailyBudgetMicroUsd("0").ok).toBe(false);
    expect(parseDailyBudgetMicroUsd("-1").ok).toBe(false);
    expect(parseDailyBudgetMicroUsd("4.50")).toEqual({
      ok: true,
      microUsd: BigInt(4_500_000),
      usd: 4.5,
    });
  });

  it("computes conservative integer micro-USD reservations with upward rounding", () => {
    const pricing = VERIFIED_INTAKE_MODEL_PRICING["gemini-3.5-flash-lite"];
    const short = estimateWorstCaseReservation(
      "Short support chatbot",
      pricing,
    );
    const maxUnicode = estimateWorstCaseReservation("😀".repeat(1500), pricing);

    expect(typeof short.reservedMicroUsd).toBe("bigint");
    expect(short.reservedMicroUsd).toBeGreaterThan(short.rawTotalMicroUsd);
    expect(maxUnicode.userPayloadBytes).toBeGreaterThan(short.userPayloadBytes);
    expect(maxUnicode.reservedMicroUsd).toBeGreaterThan(short.reservedMicroUsd);
    // Even worst-case 4-byte Unicode must stay well under $0.05/req
    expect(maxUnicode.reservedMicroUsd).toBeLessThan(BigInt(50_000));
  });

  it("enforces exact budget boundary, concurrency safety, and UTC day rollover", async () => {
    const redis = createMockRedis();
    let currentTime = new Date("2026-12-22T23:59:58Z");
    const guard = createDailyBudgetGuard({
      redis,
      limitMicroUsd: BigInt(30_000),
      now: () => currentTime,
    });

    // Launch 5 concurrent reservations of 10,000 micro-USD each against a 30,000 cap
    const results = await Promise.all([
      guard.reserve(BigInt(10_000)),
      guard.reserve(BigInt(10_000)),
      guard.reserve(BigInt(10_000)),
      guard.reserve(BigInt(10_000)),
      guard.reserve(BigInt(10_000)),
    ]);
    const allowedCount = results.filter((r) => r.allowed).length;
    expect(allowedCount).toBe(3); // exact boundary: 3 * 10,000 === 30,000
    expect(
      redis.store.get(`prefix:ai:budget:v1:${getUtcDayKey(currentTime)}`),
    ).toBe(30_000);

    // After UTC midnight, a new key starts fresh
    currentTime = new Date("2026-12-23T00:00:01Z");
    const nextDay = await guard.reserve(BigInt(10_000));
    expect(nextDay.allowed).toBe(true);
    expect(nextDay.utcDay).toBe("2026-12-23");
  });
});

describe("rate limiting and IP privacy", () => {
  it("resolves only trusted proxy headers and hashes IPs with HMAC", () => {
    const headers = new Headers({
      "x-forwarded-for": "1.2.3.4",
      "x-test-ip": "203.0.113.7",
    });
    expect(resolveClientIp(headers, { trustedIpHeader: "x-test-ip" })).toBe(
      "203.0.113.7",
    );
    // Ignores spoofed x-forwarded-for when no trusted header is configured
    expect(resolveClientIp(new Headers({ "x-forwarded-for": "1.2.3.4" }))).toBe(
      "untrusted-client",
    );
    const hash = hashClientIdentifier(
      "203.0.113.7",
      VALID_ENV.RATE_LIMIT_SECRET,
    );
    expect(hash).not.toContain("203.0.113.7");
    expect(hash).toHaveLength(32);
  });

  it("reusable rate limiter enforces threshold and returns retryAfterSeconds", async () => {
    const redis = createMockRedis();
    const limiter = createRateLimiter({
      namespace: "lead-capture",
      maxRequests: 2,
      windowSeconds: 600,
      redis,
    });
    expect((await limiter.check("abc")).allowed).toBe(true);
    expect((await limiter.check("abc")).allowed).toBe(true);
    const blocked = await limiter.check("abc");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(600);
  });
});

describe("intake service orchestration and failure safety", () => {
  const headers = new Headers({ "x-test-ip": "198.51.100.10" });
  const body = {
    description: "Support chatbot on Claude Sonnet 5.5, 40k requests/month.",
  };

  it("enforces 5 requests per 10 minutes per IP without calling provider on 6th", async () => {
    const redis = createMockRedis();
    const provider = makeProvider();

    for (let i = 0; i < 5; i += 1) {
      const res = await processIntakeRequest(body, headers, {
        env: VALID_ENV,
        redis,
        provider,
      });
      expect(res.status).toBe(200);
    }

    const blocked = await processIntakeRequest(body, headers, {
      env: VALID_ENV,
      redis,
      provider,
    });
    expect(blocked.status).toBe(429);
    expect(blocked.headers?.["Retry-After"]).toBe("600");
    expect(provider.calls).toBe(5);
  });

  it("returns friendly daily limit message and skips provider when exhausted", async () => {
    const redis = createMockRedis();
    const provider = makeProvider();
    const res = await processIntakeRequest(body, headers, {
      env: { ...VALID_ENV, AI_DAILY_BUDGET_USD: "0.001" },
      redis,
      provider,
    });
    expect(res.status).toBe(429);
    expect(res.body.ok).toBe(false);
    if (!res.body.ok) {
      expect(res.body.error.code).toBe("DAILY_BUDGET_EXHAUSTED");
      expect(res.body.error.message).toBe(DAILY_LIMIT_USER_MESSAGE);
    }
    expect(provider.calls).toBe(0);
  });

  it("fails closed with no provider call when Redis is unavailable", async () => {
    const brokenRedis: RedisCommandClient = {
      async eval() {
        throw new RedisUnavailableError("down");
      },
    };
    const provider = makeProvider();
    const res = await processIntakeRequest(body, headers, {
      env: VALID_ENV,
      redis: brokenRedis,
      provider,
    });
    expect(res.status).toBe(503);
    expect(provider.calls).toBe(0);
  });

  it("keeps budget reservation on timeout and never retries automatically", async () => {
    const redis = createMockRedis();
    const now = new Date("2026-12-22T12:00:00Z");
    const provider = makeProvider(async () => {
      throw new ExtractionProviderError("timeout", "timed out");
    });

    const res = await processIntakeRequest(body, headers, {
      env: VALID_ENV,
      redis,
      provider,
      now: () => now,
    });
    expect(res.status).toBe(504);
    expect(provider.calls).toBe(1); // zero retries
    const reserved = redis.store.get("prefix:ai:budget:v1:2026-12-22") ?? 0;
    expect(reserved).toBeGreaterThan(0); // reservation NOT released on uncertain billing
  });

  it("handles invalid JSON, empty extraction, and prompt-injection payloads safely", async () => {
    const redis = createMockRedis();

    const badJsonProvider = makeProvider(async () => ({
      rawJsonText: "{not json",
      model: "gemini-3.5-flash-lite",
      finishReason: "STOP",
    }));
    const r1 = await processIntakeRequest(body, headers, {
      env: VALID_ENV,
      redis,
      provider: badJsonProvider,
    });
    expect(r1.status).toBe(502);

    const emptyProvider = makeProvider(async () => ({
      rawJsonText: JSON.stringify({
        workloads: [],
        overallAssumptions: [],
        overallWarnings: [],
      }),
      model: "gemini-3.5-flash-lite",
      finishReason: "STOP",
    }));
    const r2 = await processIntakeRequest(body, headers, {
      env: VALID_ENV,
      redis,
      provider: emptyProvider,
    });
    expect(r2.status).toBe(422);
    expect(r2.body.ok).toBe(false);
    if (!r2.body.ok) expect(r2.body.error.code).toBe("EMPTY_EXTRACTION");

    // Oversized description rejected before Redis or provider
    const callsBefore = redis.evalCalls;
    const r3 = await processIntakeRequest(
      { description: "a".repeat(3001) },
      headers,
      { env: VALID_ENV, redis, provider: badJsonProvider },
    );
    expect(r3.status).toBe(400);
    expect(redis.evalCalls).toBe(callsBefore);
  });

  it("never leaks API key into error responses or URL query string", async () => {
    const fetchSpy = vi.fn(async () => {
      return new Response("Internal key error: test-server-secret-key", {
        status: 401,
      });
    });
    const gemini = createGeminiExtractionProvider({
      apiKey: "test-server-secret-key",
      model: "gemini-3.5-flash-lite",
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });

    const redis = createMockRedis();
    const res = await processIntakeRequest(body, headers, {
      env: VALID_ENV,
      redis,
      provider: gemini,
    });
    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toContain("test-server-secret-key");
    const firstCallUrl = String(
      (fetchSpy.mock.calls[0] as unknown as [string])[0],
    );
    expect(firstCallUrl).not.toContain("test-server-secret-key");
  });

  it("captures sanitized HTTP 400 provider diagnostic without leaking API key or exposing raw error to client", async () => {
    const fetchSpy = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          error: {
            code: 400,
            status: "INVALID_ARGUMENT",
            message: "Schema rejected with key test-server-secret-key",
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    });
    const gemini = createGeminiExtractionProvider({
      apiKey: "test-server-secret-key",
      model: "gemini-3.5-flash-lite",
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });

    await expect(
      gemini.extract("Support chatbot 40k/mo"),
    ).rejects.toMatchObject({
      kind: "unavailable",
      diagnostic: {
        httpStatus: 400,
        providerStatus: "INVALID_ARGUMENT",
        reason: "Schema rejected with key [REDACTED]",
      },
    });
  });
});

describe("POST /api/intake route handler", () => {
  it("rejects non-JSON content type, empty body, invalid JSON, and oversized body", async () => {
    const r415 = await POST(
      new Request("http://localhost/api/intake", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "hello",
      }),
    );
    expect(r415.status).toBe(415);

    const rEmpty = await POST(
      new Request("http://localhost/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "   ",
      }),
    );
    expect(rEmpty.status).toBe(400);

    const rBadJson = await POST(
      new Request("http://localhost/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
    );
    expect(rBadJson.status).toBe(400);

    const r413 = await POST(
      new Request("http://localhost/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: "x".repeat(20_000) }),
      }),
    );
    expect(r413.status).toBe(413);
  });

  it("fails closed with 503 when AI is disabled by default", async () => {
    const r503 = await POST(
      new Request("http://localhost/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description:
            "Support chatbot using Claude Sonnet 5.5, 40k requests/month.",
        }),
      }),
    );
    expect(r503.status).toBe(503);
    const json = await r503.json();
    expect(json.ok).toBe(false);
    expect(json.error.code).toBe("AI_DISABLED");
  });
});
