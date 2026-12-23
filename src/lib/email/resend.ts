import { money } from "@/lib/formatting/money";
import { REPORT_LIMITS } from "@/lib/reports/config";

export interface ReportEmailData {
  to: string;
  reportUrl: string;
  baselineMonthly: number;
  optimizedMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  pricingChecked: string;
  idempotencyKey: string;
}

export interface EmailSendResult {
  ok: true;
  providerId: string | null;
}

export class EmailProviderError extends Error {
  readonly code: "timeout" | "http" | "network" | "invalid_input";
  constructor(code: EmailProviderError["code"], message: string) {
    super(message);
    this.name = "EmailProviderError";
    this.code = code;
  }
}

export interface EmailProvider {
  sendReportEmail(data: ReportEmailData): Promise<EmailSendResult>;
}

/**
 * Escapes HTML special characters to prevent HTML/XSS injection in transactional emails.
 */
export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Rejects CR/LF header injection in email addresses or subject strings.
 */
function assertNoHeaderInjection(value: string, field: string): void {
  if (/[\r\n]/.test(value)) {
    throw new EmailProviderError(
      "invalid_input",
      `Invalid control characters in ${field}.`,
    );
  }
}

export function renderReportEmail(data: ReportEmailData): {
  subject: string;
  html: string;
  text: string;
} {
  assertNoHeaderInjection(data.to, "recipient");
  assertNoHeaderInjection(data.reportUrl, "report URL");

  const current = money(data.baselineMonthly);
  const optimized = money(data.optimizedMonthly);
  const monthly = money(data.monthlySavings);
  const annual = money(data.annualSavings);
  const safeUrl = escapeHtml(data.reportUrl);
  const safeChecked = escapeHtml(data.pricingChecked);

  const subject = `Your Prefix cost report (${monthly}/mo est. savings)`;
  assertNoHeaderInjection(subject, "subject");

  const text = [
    "Prefix — Spend less on AI. See exactly how.",
    "",
    "Here is your saved LLM cost optimization report.",
    "",
    `Current monthly spend: ${current}`,
    `Optimized monthly spend: ${optimized}`,
    `Estimated monthly savings: ${monthly}`,
    `Estimated annual savings: ${annual}`,
    "",
    "View your report:",
    data.reportUrl,
    "",
    "Privacy note: Anyone with the link can view model names, generic task labels, request volumes, and estimated savings. Your email and optional company details are private and are not shown on the report page.",
    "",
    `Assumptions: USD list-price estimates checked ${data.pricingChecked}. Real invoices may include reasoning tokens, tool charges, retries, taxes, regional premiums, or negotiated discounts. The fictional 20% Meterline commitment discount is excluded from the headline savings above.`,
    "",
    "Prefix by Meterline (fictional company — assignment build).",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f8f9f5;color:#172c28;font-family:Arial,Helvetica,sans-serif;line-height:1.5;">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #d1dcd1;border-radius:8px;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px 12px;border-bottom:1px solid #dce3dc;">
          <span style="font-size:22px;font-weight:700;letter-spacing:-0.8px;color:#172c28;">prefix<span style="color:#087451;">.</span></span>
          <p style="margin:6px 0 0;font-size:12px;color:#5c6b65;">Spend less on AI. See exactly how.</p>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px;">
          <h1 style="margin:0 0 10px;font-size:22px;line-height:1.25;color:#172c28;">Your cost report is ready.</h1>
          <p style="margin:0 0 20px;font-size:14px;color:#5c6b65;">Here is the snapshot of your deterministic LLM optimization analysis.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #dce3dc;border-radius:6px;background:#f9faf7;margin-bottom:22px;">
            <tr>
              <td style="padding:14px 16px;border-bottom:1px solid #dce3dc;font-size:13px;color:#5c6b65;">Current monthly spend</td>
              <td style="padding:14px 16px;border-bottom:1px solid #dce3dc;font-size:14px;font-family:monospace;text-align:right;color:#172c28;">${escapeHtml(current)}</td>
            </tr>
            <tr>
              <td style="padding:14px 16px;border-bottom:1px solid #dce3dc;font-size:13px;color:#5c6b65;">Optimized monthly spend</td>
              <td style="padding:14px 16px;border-bottom:1px solid #dce3dc;font-size:14px;font-family:monospace;text-align:right;color:#172c28;">${escapeHtml(optimized)}</td>
            </tr>
            <tr>
              <td style="padding:14px 16px;border-bottom:1px solid #dce3dc;font-size:13px;color:#5c6b65;">Estimated monthly savings</td>
              <td style="padding:14px 16px;border-bottom:1px solid #dce3dc;font-size:16px;font-weight:700;font-family:monospace;text-align:right;color:#087451;">${escapeHtml(monthly)}</td>
            </tr>
            <tr>
              <td style="padding:14px 16px;font-size:13px;color:#5c6b65;">Estimated annual savings</td>
              <td style="padding:14px 16px;font-size:16px;font-weight:700;font-family:monospace;text-align:right;color:#087451;">${escapeHtml(annual)}</td>
            </tr>
          </table>
          <a href="${safeUrl}" style="display:inline-block;background:#087451;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:6px;">View my report</a>
          <p style="margin:18px 0 0;font-size:12px;color:#5c6b65;word-break:break-all;">Direct link:<br /><a href="${safeUrl}" style="color:#087451;">${safeUrl}</a></p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;background:#f4f7f3;border-top:1px solid #dce3dc;font-size:11px;color:#5c6b65;">
          <p style="margin:0 0 8px;">Anyone with the link can see model names, generic task labels, request volumes, and estimated savings. Your email and optional company details remain private.</p>
          <p style="margin:0 0 8px;">Estimates use published list prices checked ${safeChecked}. Actual invoices may include reasoning tokens, tools, retries, taxes, regional premiums, or negotiated discounts. The hypothetical 20% Meterline commitment discount is excluded from the headline figures.</p>
          <p style="margin:0;">Prefix by Meterline (fictional company).</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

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
