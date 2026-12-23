import { parseEmailProviderName } from "@/lib/email/provider";
import type { EmailProviderName } from "@/lib/email/types";

export const REPORT_LIMITS = {
  maxRequestBodyBytes: 32_768, // 32 KB max HTTP body
  dbTimeoutMs: 8_000, // 8s timeout on Supabase PostgREST
  emailTimeoutMs: 10_000, // 10s timeout on Resend
  smtpConnectionTimeoutMs: 8_000, // 8s TCP/TLS connect timeout
  smtpGreetingTimeoutMs: 8_000, // 8s SMTP greeting timeout
  smtpSocketTimeoutMs: 10_000, // 10s socket inactivity timeout
  ipRateLimitMax: 5, // 5 report submissions...
  ipRateLimitWindowSeconds: 600, // ...per 10 minutes per hashed IP
  emailCooldownMax: 1, // 1 email per recipient...
  emailCooldownWindowSeconds: 600, // ...per 10 minutes per hashed email
  emailDailyCapMax: 100, // 100 total report emails per UTC day
  emailDailyWindowSeconds: 86_400,
} as const;

export interface ReportsRuntimeConfig {
  supabaseUrl: string;
  supabaseSecretKey: string;
  upstashRedisRestUrl: string;
  upstashRedisRestToken: string;
  rateLimitSecret: string;
  emailProvider: EmailProviderName | "invalid";
  resendApiKey: string;
  smtpHost: string;
  smtpPort: number | null;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  emailFrom: string;
  appUrl: string;
  trustedIpHeader: string | null;
  nodeEnv: string;
  isVercel: boolean;
}

function parseSmtpPort(raw: string | undefined): number | null {
  if (!raw || !raw.trim()) return null;
  const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65_535) return null;
  return parsed;
}

function parseSmtpSecure(
  raw: string | undefined,
  port: number | null,
): boolean {
  const normalized = raw?.trim().toLowerCase() ?? "";
  if (normalized === "true") return true;
  if (normalized === "false") return false;
  return port === 465;
}

/**
 * Resolves the canonical public origin from configured APP_URL.
 * Never reads untrusted Host / X-Forwarded-Host headers.
 */
export function resolveAppOrigin(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const raw = env.APP_URL?.trim();
  const isProd = env.NODE_ENV === "production";

  if (!raw) {
    if (isProd) return null;
    return "http://localhost:4317";
  }

  try {
    const parsed = new URL(raw);
    if (
      isProd &&
      parsed.protocol !== "https:" &&
      parsed.hostname !== "localhost" &&
      parsed.hostname !== "127.0.0.1"
    ) {
      return null;
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function readSupabaseConfig(
  env: Record<string, string | undefined> = process.env,
):
  | { ok: true; supabaseUrl: string; supabaseSecretKey: string }
  | { ok: false; reason: string } {
  const supabaseUrl = env.SUPABASE_URL?.trim() ?? "";
  const supabaseSecretKey = env.SUPABASE_SECRET_KEY?.trim() ?? "";

  if (!supabaseUrl || !supabaseSecretKey) {
    return {
      ok: false,
      reason: "Supabase persistence is not configured.",
    };
  }

  try {
    const parsed = new URL(supabaseUrl);
    if (
      parsed.protocol !== "https:" &&
      parsed.hostname !== "localhost" &&
      parsed.hostname !== "127.0.0.1"
    ) {
      return { ok: false, reason: "SUPABASE_URL must use HTTPS." };
    }
  } catch {
    return { ok: false, reason: "SUPABASE_URL is not a valid URL." };
  }

  return {
    ok: true,
    supabaseUrl: supabaseUrl.replace(/\/+$/, ""),
    supabaseSecretKey,
  };
}

export function readReportsWriteConfig(
  env: Record<string, string | undefined> = process.env,
): { ok: true; config: ReportsRuntimeConfig } | { ok: false; reason: string } {
  const db = readSupabaseConfig(env);
  if (!db.ok) return db;

  const upstashRedisRestUrl = env.UPSTASH_REDIS_REST_URL?.trim() ?? "";
  const upstashRedisRestToken = env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? "";
  const rateLimitSecret = env.RATE_LIMIT_SECRET?.trim() ?? "";
  const appUrl = resolveAppOrigin(env);

  if (!upstashRedisRestUrl || !upstashRedisRestToken) {
    return {
      ok: false,
      reason: "Shared Redis protection store is not configured.",
    };
  }

  try {
    const parsedRedisUrl = new URL(upstashRedisRestUrl);
    if (
      parsedRedisUrl.protocol !== "https:" &&
      parsedRedisUrl.hostname !== "localhost" &&
      parsedRedisUrl.hostname !== "127.0.0.1"
    ) {
      return {
        ok: false,
        reason: "UPSTASH_REDIS_REST_URL must use HTTPS in production.",
      };
    }
  } catch {
    return {
      ok: false,
      reason: "UPSTASH_REDIS_REST_URL is not a valid URL.",
    };
  }

  if (rateLimitSecret.length < 16) {
    return {
      ok: false,
      reason: "RATE_LIMIT_SECRET must be at least 16 characters.",
    };
  }

  if (!appUrl) {
    return {
      ok: false,
      reason: "APP_URL must be configured with an HTTPS origin in production.",
    };
  }

  const smtpPort = parseSmtpPort(env.SMTP_PORT);
  return {
    ok: true,
    config: {
      supabaseUrl: db.supabaseUrl,
      supabaseSecretKey: db.supabaseSecretKey,
      upstashRedisRestUrl,
      upstashRedisRestToken,
      rateLimitSecret,
      emailProvider: parseEmailProviderName(env.EMAIL_PROVIDER),
      resendApiKey: env.RESEND_API_KEY?.trim() ?? "",
      smtpHost: env.SMTP_HOST?.trim() ?? "",
      smtpPort,
      smtpSecure: parseSmtpSecure(env.SMTP_SECURE, smtpPort),
      smtpUser: env.SMTP_USER?.trim() ?? "",
      smtpPass: env.SMTP_PASS ?? "",
      emailFrom: env.EMAIL_FROM?.trim() ?? "",
      appUrl,
      trustedIpHeader: env.TRUSTED_IP_HEADER?.trim().toLowerCase() || null,
      nodeEnv: env.NODE_ENV ?? "development",
      isVercel: env.VERCEL === "1",
    },
  };
}
