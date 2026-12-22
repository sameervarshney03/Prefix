import type { Provider } from "@/features/pricing/catalog";
import type { Task, Quality } from "@/features/workloads/schema";

export type FieldProvenance =
  "explicit" | "normalized" | "inferred" | "missing";

export type VolumeUnit =
  "per_day" | "per_week" | "per_month" | "per_year" | "unknown";

export type ModelMatchStatus =
  "matched" | "ambiguous" | "unsupported" | "missing";

export type IntakeErrorCode =
  | "AI_DISABLED"
  | "MISSING_CONFIGURATION"
  | "INVALID_REQUEST"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "PAYLOAD_TOO_LARGE"
  | "RATE_LIMIT_EXCEEDED"
  | "DAILY_BUDGET_EXHAUSTED"
  | "PROTECTION_UNAVAILABLE"
  | "PROVIDER_AUTH_ERROR"
  | "PROVIDER_UNAVAILABLE"
  | "PROVIDER_TIMEOUT"
  | "INVALID_PROVIDER_RESPONSE"
  | "VALIDATION_FAILED"
  | "EMPTY_EXTRACTION"
  | "INTERNAL_ERROR";

export interface DraftFieldProvenance {
  name: FieldProvenance;
  provider: FieldProvenance;
  modelId: FieldProvenance;
  requests: FieldProvenance;
  inputTokens: FieldProvenance;
  outputTokens: FieldProvenance;
  task: FieldProvenance;
  quality: FieldProvenance;
  prefixPercent: FieldProvenance;
  batchPercent: FieldProvenance;
}

export interface ReviewWorkloadDraft {
  id: string;
  name: string;
  provider: Provider | "";
  modelId: string;
  modelMention: string | null;
  modelStatus: ModelMatchStatus;
  requests: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  task: Task | "";
  quality: Quality | "";
  prefixPercent: number | null;
  batchPercent: number | null;
  provenance: DraftFieldProvenance;
  assumptions: string[];
  warnings: string[];
}

export interface IntakeExtractionPayload {
  workloads: ReviewWorkloadDraft[];
  assumptions: string[];
  warnings: string[];
  meta: {
    extractionVersion: string;
    model: string;
    normalizedAt: string;
  };
}

export interface IntakeSuccessResponse {
  ok: true;
  data: IntakeExtractionPayload;
}

export interface IntakeErrorResponse {
  ok: false;
  error: {
    code: IntakeErrorCode;
    message: string;
    retryAfterSeconds?: number;
  };
}

export type IntakeApiResponse = IntakeSuccessResponse | IntakeErrorResponse;
