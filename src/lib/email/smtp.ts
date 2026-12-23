import nodemailer from "nodemailer";
import { REPORT_LIMITS } from "@/lib/reports/config";
import { assertNoHeaderInjection, renderReportEmail } from "./template";
import { EmailProviderError, type EmailProvider } from "./types";

export interface SmtpTransportLike {
  sendMail(options: {
    from: string;
    to: string;
    subject: string;
    text: string;
    html: string;
    headers?: Record<string, string>;
  }): Promise<{
    messageId?: string;
    accepted?: Array<string | { address: string }>;
    rejected?: Array<string | { address: string }>;
  }>;
  close?(): void;
}

export interface SmtpProviderOptions {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  connectionTimeoutMs?: number;
  greetingTimeoutMs?: number;
  socketTimeoutMs?: number;
  createTransport?: () => SmtpTransportLike;
}

function classifySmtpError(error: unknown): EmailProviderError {
  if (error instanceof EmailProviderError) return error;

  const err = error as {
    code?: string;
    responseCode?: number;
    command?: string;
  };
  const code = typeof err?.code === "string" ? err.code.toUpperCase() : "";
  const responseCode =
    typeof err?.responseCode === "number" ? err.responseCode : 0;

  if (code === "EAUTH" || responseCode === 535 || responseCode === 534) {
    return new EmailProviderError("auth", "SMTP authentication failed.");
  }

  if (code === "ETIMEDOUT" || code === "ESOCKET") {
    // If socket dropped after DATA, the SMTP relay may have already accepted the message.
    const uncertain =
      typeof err?.command === "string" && err.command.toUpperCase() === "DATA";
    return new EmailProviderError(
      uncertain ? "uncertain" : "timeout",
      uncertain
        ? "SMTP delivery timed out after sending message data; delivery status is uncertain."
        : "SMTP connection timed out.",
    );
  }

  if (responseCode >= 500 && responseCode < 600) {
    return new EmailProviderError(
      "rejected",
      `SMTP server rejected message (${responseCode}).`,
    );
  }

  if (responseCode >= 400 && responseCode < 500) {
    return new EmailProviderError(
      "rejected",
      `SMTP server temporarily rejected message (${responseCode}).`,
    );
  }

  if (
    code === "ECONNECTION" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "EHOSTUNREACH" ||
    code === "EAI_AGAIN"
  ) {
    return new EmailProviderError(
      "network",
      "Could not connect to SMTP server.",
    );
  }

  return new EmailProviderError("network", "SMTP delivery failed.");
}

/**
 * Server-only Nodemailer SMTP adapter.
 *
 * Uses TLS (`secure: true` for implicit TLS/465, or `requireTLS: true` for STARTTLS/587),
 * bounded connection/greeting/socket timeouts, no pooling, and zero automatic retries.
 * Note: SMTP itself does not guarantee idempotency across retries; callers must enforce
 * persistent application-level idempotency before invoking `sendReportEmail`.
 */
export function createSmtpEmailProvider(
  options: SmtpProviderOptions,
): EmailProvider {
  const connectionTimeoutMs =
    options.connectionTimeoutMs ?? REPORT_LIMITS.smtpConnectionTimeoutMs;
  const greetingTimeoutMs =
    options.greetingTimeoutMs ?? REPORT_LIMITS.smtpGreetingTimeoutMs;
  const socketTimeoutMs =
    options.socketTimeoutMs ?? REPORT_LIMITS.smtpSocketTimeoutMs;

  const makeTransport =
    options.createTransport ??
    (() =>
      nodemailer.createTransport({
        host: options.host,
        port: options.port,
        secure: options.secure,
        requireTLS: !options.secure,
        auth: {
          user: options.user,
          pass: options.pass,
        },
        pool: false,
        connectionTimeout: connectionTimeoutMs,
        greetingTimeout: greetingTimeoutMs,
        socketTimeout: socketTimeoutMs,
        tls: {
          minVersion: "TLSv1.2",
        },
      }));

  return {
    name: "smtp",

    async sendReportEmail(data) {
      assertNoHeaderInjection(options.from, "from");
      const rendered = renderReportEmail(data);
      const transport = makeTransport();

      try {
        const info = await transport.sendMail({
          from: options.from,
          to: data.to,
          subject: rendered.subject,
          text: rendered.text,
          html: rendered.html,
          headers: {
            "X-Idempotency-Key": data.idempotencyKey.slice(0, 256),
          },
        });

        const acceptedCount = Array.isArray(info.accepted)
          ? info.accepted.length
          : 0;
        const rejectedCount = Array.isArray(info.rejected)
          ? info.rejected.length
          : 0;

        if (rejectedCount > 0 || acceptedCount === 0) {
          throw new EmailProviderError(
            "rejected",
            "SMTP server rejected the recipient address.",
          );
        }

        const providerId =
          typeof info.messageId === "string" && info.messageId.trim()
            ? info.messageId.trim().slice(0, 128)
            : null;

        return { ok: true, providerId };
      } catch (error) {
        throw classifySmtpError(error);
      } finally {
        transport.close?.();
      }
    },
  };
}
