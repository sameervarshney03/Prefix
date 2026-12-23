export type EmailProviderName = "resend" | "smtp";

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

export type EmailErrorCode =
  | "timeout"
  | "auth"
  | "rejected"
  | "http"
  | "network"
  | "uncertain"
  | "invalid_input";

export class EmailProviderError extends Error {
  readonly code: EmailErrorCode;

  constructor(code: EmailErrorCode, message: string) {
    super(message);
    this.name = "EmailProviderError";
    this.code = code;
  }
}

export interface EmailProvider {
  readonly name?: EmailProviderName;
  sendReportEmail(data: ReportEmailData): Promise<EmailSendResult>;
}
