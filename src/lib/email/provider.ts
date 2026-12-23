import type { ReportsRuntimeConfig } from "@/lib/reports/config";
import { createResendEmailProvider } from "./resend";
import { createSmtpEmailProvider } from "./smtp";
import type { EmailProvider, EmailProviderName } from "./types";

export function parseEmailProviderName(
  raw: string | undefined,
): EmailProviderName | "invalid" {
  const normalized = raw?.trim().toLowerCase() ?? "";
  if (!normalized || normalized === "resend") return "resend";
  if (normalized === "smtp") return "smtp";
  return "invalid";
}

/**
 * Selects the single configured email delivery adapter.
 * Defaults to Resend for backward compatibility when `EMAIL_PROVIDER` is unset.
 * Never falls back automatically between providers.
 */
export function resolveEmailProvider(
  config: Pick<
    ReportsRuntimeConfig,
    | "emailProvider"
    | "emailFrom"
    | "resendApiKey"
    | "smtpHost"
    | "smtpPort"
    | "smtpSecure"
    | "smtpUser"
    | "smtpPass"
  >,
): EmailProvider | null {
  if (!config.emailFrom) return null;

  if (config.emailProvider === "resend") {
    if (!config.resendApiKey) return null;
    return createResendEmailProvider({
      apiKey: config.resendApiKey,
      from: config.emailFrom,
    });
  }

  if (config.emailProvider === "smtp") {
    if (
      !config.smtpHost ||
      !config.smtpPort ||
      !config.smtpUser ||
      !config.smtpPass
    ) {
      return null;
    }
    return createSmtpEmailProvider({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpSecure,
      user: config.smtpUser,
      pass: config.smtpPass,
      from: config.emailFrom,
    });
  }

  return null;
}
