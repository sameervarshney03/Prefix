import { REPORT_LIMITS } from "@/lib/reports/config";
import {
  assertNoHeaderInjection,
  escapeHtml,
  renderReportEmail,
} from "./template";
import {
  EmailProviderError,
  type EmailProvider,
  type EmailSendResult,
  type ReportEmailData,
} from "./types";

export {
  EmailProviderError,
  escapeHtml,
  renderReportEmail,
  type EmailProvider,
  type EmailSendResult,
  type ReportEmailData,
};

/**
 * Resend REST API adapter (zero SDK bloat, explicit timeout, Idempotency-Key, zero retries).
 */
export function createResendEmailProvider(options: {
  apiKey: string;
  from: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): EmailProvider {
  const timeoutMs = options.timeoutMs ?? REPORT_LIMITS.emailTimeoutMs;
  const fetchFn = options.fetchImpl ?? fetch;

  return {
    name: "resend",

    async sendReportEmail(data) {
      assertNoHeaderInjection(options.from, "from");
      const rendered = renderReportEmail(data);

      let response: Response;
      try {
        response = await fetchFn("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${options.apiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": data.idempotencyKey.slice(0, 256),
          },
          body: JSON.stringify({
            from: options.from,
            to: [data.to],
            subject: rendered.subject,
            html: rendered.html,
            text: rendered.text,
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (
          error instanceof Error &&
          (error.name === "TimeoutError" || error.name === "AbortError")
        ) {
          throw new EmailProviderError("timeout", "Email request timed out.");
        }
        throw new EmailProviderError(
          "network",
          "Could not reach email service.",
        );
      }

      if (!response.ok) {
        throw new EmailProviderError(
          "http",
          `Email provider returned HTTP ${response.status}.`,
        );
      }

      let providerId: string | null = null;
      try {
        const json = (await response.json()) as { id?: unknown };
        if (typeof json?.id === "string") providerId = json.id;
      } catch {
        // Non-critical if provider returned empty success JSON.
      }

      return { ok: true, providerId };
    },
  };
}
