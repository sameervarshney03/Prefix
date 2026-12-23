import type {
  EmailDeliveryStatus,
  LeadIntent,
  PublicReportView,
  SpendBand,
} from "@/features/reports/types";
import type { SanitizedWorkloadSnapshot } from "@/features/reports/public";
import { REPORT_LIMITS } from "./config";

export interface CreateReportWithLeadInput {
  idempotencyKey: string;
  publicId: string;
  schemaVersion: number;
  pricingVersion: string;
  pricingChecked: string;
  savingsBand: "low" | "moderate" | "high";
  baselineMonthly: number;
  optimizedMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  workloadsSnapshot: SanitizedWorkloadSnapshot[];
  reportSnapshot: Omit<PublicReportView, "publicId" | "createdAt">;
  lead: {
    email: string;
    company: string | null;
    role: string | null;
    monthlySpendBand: SpendBand | null;
    intent: LeadIntent;
    consentReportDelivery: boolean;
    consentConsultationContact: boolean;
    consentPriceDropUpdates: boolean;
  };
}

export interface CreateReportWithLeadResult {
  reportPublicId: string;
  emailStatus: EmailDeliveryStatus;
  createdAt: string;
  isDuplicate: boolean;
}

export interface StoredPublicReportRow {
  public_id: string;
  schema_version: number;
  created_at: string;
  revoked_at: string | null;
  report_snapshot: Record<string, unknown>;
}

export type ReportsDatabaseErrorKind =
  "auth" | "permissions" | "network" | "http" | "invalid_response";

export class ReportsDatabaseError extends Error {
  readonly kind: ReportsDatabaseErrorKind;
  readonly httpStatus?: number;
  readonly pgCode?: string;

  constructor(
    message = "Report database operation failed.",
    options: {
      kind?: ReportsDatabaseErrorKind;
      httpStatus?: number;
      pgCode?: string;
    } = {},
  ) {
    super(message);
    this.name = "ReportsDatabaseError";
    this.kind = options.kind ?? "http";
    this.httpStatus = options.httpStatus;
    this.pgCode = options.pgCode;
  }
}

async function parsePostgrestError(
  response: Response,
  secretKey: string,
  contextLabel: string,
): Promise<ReportsDatabaseError> {
  let pgCode: string | undefined;
  let detail = `${contextLabel} failed with HTTP ${response.status}.`;
  try {
    const raw = await response.text();
    const parsed = JSON.parse(raw) as { code?: unknown; message?: unknown };
    if (typeof parsed?.code === "string") {
      pgCode = parsed.code.slice(0, 32);
    }
    if (typeof parsed?.message === "string") {
      const scrubbed =
        secretKey && secretKey.length > 4
          ? parsed.message.replaceAll(secretKey, "[REDACTED]")
          : parsed.message;
      detail = scrubbed.slice(0, 200);
    }
  } catch {
    // Keep generic HTTP message if error body is unreadable.
  }

  let kind: ReportsDatabaseErrorKind = "http";
  if (response.status === 401) kind = "auth";
  else if (response.status === 403 || pgCode === "42501") kind = "permissions";

  return new ReportsDatabaseError(detail, {
    kind,
    httpStatus: response.status,
    pgCode,
  });
}

export interface ReportsRepository {
  createReportWithLead(
    input: CreateReportWithLeadInput,
  ): Promise<CreateReportWithLeadResult>;
  updateEmailDelivery(params: {
    idempotencyKey: string;
    emailStatus: EmailDeliveryStatus;
    providerId?: string | null;
    lastError?: string | null;
  }): Promise<void>;
  getPublicReportById(publicId: string): Promise<StoredPublicReportRow | null>;
}

/**
 * Server-only Supabase PostgreSQL repository over PostgREST REST API.
 * Uses the modern server-only `sb_secret_` key (never exposed to clients).
 * Explicit timeout, zero automatic retries, narrowly scoped RPC + column projection.
 */
export function createSupabaseReportsRepository(options: {
  url: string;
  secretKey: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): ReportsRepository {
  const baseUrl = options.url.replace(/\/+$/, "");
  const timeoutMs = options.timeoutMs ?? REPORT_LIMITS.dbTimeoutMs;
  const fetchFn = options.fetchImpl ?? fetch;

  const authHeaders = {
    apikey: options.secretKey,
    Authorization: `Bearer ${options.secretKey}`,
    "Content-Type": "application/json",
  };

  return {
    async createReportWithLead(input) {
      let response: Response;
      try {
        response = await fetchFn(
          `${baseUrl}/rest/v1/rpc/create_report_with_lead`,
          {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify({
              p_idempotency_key: input.idempotencyKey,
              p_public_id: input.publicId,
              p_schema_version: input.schemaVersion,
              p_pricing_version: input.pricingVersion,
              p_pricing_checked: input.pricingChecked,
              p_savings_band: input.savingsBand,
              p_baseline_monthly: input.baselineMonthly,
              p_optimized_monthly: input.optimizedMonthly,
              p_monthly_savings: input.monthlySavings,
              p_annual_savings: input.annualSavings,
              p_workloads_snapshot: input.workloadsSnapshot,
              p_report_snapshot: input.reportSnapshot,
              p_email: input.lead.email,
              p_company: input.lead.company,
              p_role: input.lead.role,
              p_monthly_spend_band: input.lead.monthlySpendBand,
              p_intent: input.lead.intent,
              p_consent_report_delivery: input.lead.consentReportDelivery,
              p_consent_consultation_contact:
                input.lead.consentConsultationContact,
              p_consent_price_drop_updates: input.lead.consentPriceDropUpdates,
            }),
            cache: "no-store",
            signal: AbortSignal.timeout(timeoutMs),
          },
        );
      } catch {
        throw new ReportsDatabaseError("Could not reach report database.", {
          kind: "network",
        });
      }

      if (!response.ok) {
        throw await parsePostgrestError(
          response,
          options.secretKey,
          "Database RPC",
        );
      }

      let rows: unknown;
      try {
        rows = await response.json();
      } catch {
        throw new ReportsDatabaseError("Database returned malformed JSON.", {
          kind: "invalid_response",
        });
      }

      const row = Array.isArray(rows) ? rows[0] : rows;
      if (
        !row ||
        typeof row !== "object" ||
        typeof (row as { report_public_id?: unknown }).report_public_id !==
          "string"
      ) {
        throw new ReportsDatabaseError("Database returned unexpected payload.");
      }

      const typed = row as {
        report_public_id: string;
        email_status: EmailDeliveryStatus;
        created_at: string;
        is_duplicate: boolean;
      };

      return {
        reportPublicId: typed.report_public_id,
        emailStatus: typed.email_status,
        createdAt: String(typed.created_at),
        isDuplicate: Boolean(typed.is_duplicate),
      };
    },

    async updateEmailDelivery({
      idempotencyKey,
      emailStatus,
      providerId = null,
      lastError = null,
    }) {
      try {
        const response = await fetchFn(
          `${baseUrl}/rest/v1/rpc/update_report_email_delivery`,
          {
            method: "POST",
            headers: authHeaders,
            body: JSON.stringify({
              p_idempotency_key: idempotencyKey,
              p_email_status: emailStatus,
              p_provider_id: providerId,
              p_last_error: lastError ? lastError.slice(0, 160) : null,
            }),
            cache: "no-store",
            signal: AbortSignal.timeout(timeoutMs),
          },
        );
        if (!response.ok) {
          throw await parsePostgrestError(
            response,
            options.secretKey,
            "Delivery update",
          );
        }
      } catch (error) {
        if (error instanceof ReportsDatabaseError) throw error;
        throw new ReportsDatabaseError("Could not update delivery status.", {
          kind: "network",
        });
      }
    },

    async getPublicReportById(publicId) {
      const query = new URLSearchParams({
        select:
          "public_id,schema_version,created_at,revoked_at,report_snapshot",
        public_id: `eq.${publicId}`,
        limit: "1",
      });

      let response: Response;
      try {
        response = await fetchFn(`${baseUrl}/rest/v1/reports?${query}`, {
          method: "GET",
          headers: authHeaders,
          cache: "no-store",
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new ReportsDatabaseError("Could not query report database.", {
          kind: "network",
        });
      }

      if (!response.ok) {
        throw await parsePostgrestError(
          response,
          options.secretKey,
          "Report lookup",
        );
      }

      let rows: unknown;
      try {
        rows = await response.json();
      } catch {
        throw new ReportsDatabaseError("Database returned malformed JSON.", {
          kind: "invalid_response",
        });
      }

      if (!Array.isArray(rows) || rows.length === 0) return null;
      return rows[0] as StoredPublicReportRow;
    },
  };
}
