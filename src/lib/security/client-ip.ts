import { createHmac } from "node:crypto";

/**
 * Extracts a client IP ONLY from a trusted deployment-platform header.
 * Never blindly trusts arbitrary client-spoofable forwarding headers.
 *
 * Proxy trust assumptions:
 * - On Vercel (`VERCEL === "1"`), `x-vercel-forwarded-for` is injected by the edge.
 * - On other hosts, set `TRUSTED_IP_HEADER` explicitly (e.g. `cf-connecting-ip`).
 * - If no trusted header is present, requests share a single `"untrusted-client"` bucket
 *   so missing headers fail safely rather than letting attackers mint new IP buckets.
 */
export function resolveClientIp(
  headers: Headers,
  options: {
    trustedIpHeader?: string | null;
    isVercel?: boolean;
  } = {},
): string {
  const configured = options.trustedIpHeader?.trim().toLowerCase();
  const candidates: string[] = [];

  if (configured) {
    candidates.push(configured);
  } else if (options.isVercel) {
    candidates.push("x-vercel-forwarded-for");
  }

  for (const headerName of candidates) {
    const raw = headers.get(headerName);
    if (!raw) continue;
    const firstHop = raw.split(",")[0]?.trim();
    if (firstHop && firstHop.length <= 64) {
      return firstHop;
    }
  }

  return "untrusted-client";
}

/**
 * Produces a server-side keyed HMAC identifier so raw IP addresses are never stored in Redis.
 */
export function hashClientIdentifier(ip: string, secret: string): string {
  return createHmac("sha256", secret).update(ip).digest("hex").slice(0, 32);
}
