import type { SavingsLedger } from "@/lib/optimization/types";
import type { Task, Quality } from "@/features/workloads/schema";
import type { Provider } from "@/features/pricing/catalog";
import type { Tier } from "@/features/models/tiers";

export const REPORT_SCHEMA_VERSION = 1;

export const spendBands = [
  "Under $50",
  "$50–$249",
  "$250–$999",
  "$1,000–$4,999",
  "$5,000–$19,999",
  "$20,000+",
] as const;

export type SpendBand = (typeof spendBands)[number];

export const leadIntents = [
  "save_report",
  "consultation",
  "price_drop",
] as const;

export type LeadIntent = (typeof leadIntents)[number];

export type EmailDeliveryStatus =
  "pending" | "sent" | "failed" | "skipped_unconfigured" | "rate_limited";

export type ReportErrorCode =
  | "SERVICE_UNAVAILABLE"
  | "INVALID_REQUEST"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "PAYLOAD_TOO_LARGE"
  | "RATE_LIMIT_EXCEEDED"
  | "PROTECTION_UNAVAILABLE"
  | "DATABASE_ERROR"
  | "NOT_FOUND"
  | "REVOKED"
  | "UNSUPPORTED_VERSION"
  | "INTERNAL_ERROR";

/**
 * Sanitized workload entry persisted inside the immutable public report snapshot.
 * Explicitly excludes user-entered free-text workload names and raw prompts.
 */
export interface PublicWorkloadSummary {
  index: number;
  label: string;
  task: Task;
  qualityRequirement: Quality;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  prefixPercent: number;
  batchPercent: number;
  originalProvider: Provider;
  originalModelName: string;
  recommendedProvider: Provider;
  recommendedModelName: string;
  routeModelName: string | null;
  routePercent: number;
  strategy:
    "baseline" | "keep-optimized" | "replace" | "replace-optimized" | "route";
  baselineMonthly: number;
  optimizedMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercent: number;
  qualityTier: Tier;
  qualityConfidence: "low" | "medium";
  recommendation: string;
  ledger: SavingsLedger;
  assumptions: string[];
  limitations: string[];
}

/**
 * Strict allowlisted public report representation.
 * Safe for unauthenticated reads, RSC payloads, HTML metadata, JSON APIs, and OG images.
 */
export interface PublicReportView {
  publicId: string;
  schemaVersion: number;
  createdAt: string;
  pricingVersion: string;
  pricingChecked: string;
  savingsBand: "low" | "moderate" | "high";
  workloadCount: number;
  baselineMonthly: number;
  optimizedMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercent: number;
  ledger: SavingsLedger;
  committedDiscountPercent: 20;
  committedAdditionalSavings: number;
  committedMonthly: number;
  workloads: PublicWorkloadSummary[];
  assumptions: string[];
}

export interface CreateReportSuccessData {
  publicId: string;
  reportPath: string;
  reportUrl: string;
  createdAt: string;
  savingsBand: "low" | "moderate" | "high";
  emailStatus: EmailDeliveryStatus;
  emailMessage: string;
  isDuplicate: boolean;
}

export type CreateReportApiResponse =
  | { ok: true; data: CreateReportSuccessData }
  | {
      ok: false;
      error: {
        code: ReportErrorCode;
        message: string;
        retryAfterSeconds?: number;
      };
    };

export type PublicReportLookupResult =
  | { status: "ok"; report: PublicReportView }
  | { status: "invalid_id" }
  | { status: "not_found" }
  | { status: "revoked" }
  | { status: "unsupported_version" }
  | { status: "invalid_snapshot" }
  | { status: "missing_config" }
  | { status: "auth_error" }
  | { status: "permissions_error" }
  | { status: "network_error" }
  | { status: "error" };
