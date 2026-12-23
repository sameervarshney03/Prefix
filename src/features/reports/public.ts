import { randomBytes } from "node:crypto";
import type { Workload } from "@/features/workloads/schema";
import type { OptimizationReport } from "@/lib/optimization/types";
import {
  REPORT_SCHEMA_VERSION,
  type PublicReportView,
  type PublicWorkloadSummary,
} from "./types";

/**
 * Generates a non-sequential, URL-safe cryptographic public ID (144 bits of entropy).
 */
export function generatePublicReportId(): string {
  return randomBytes(18).toString("base64url");
}

export interface SanitizedWorkloadSnapshot {
  index: number;
  label: string;
  task: Workload["task"];
  quality: Workload["quality"];
  provider: string;
  modelId: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  prefixPercent: number;
  batchPercent: number;
}

/**
 * Removes user-entered free-text workload names and internal client IDs before persistence.
 */
export function buildSanitizedWorkloadSnapshots(
  workloads: Workload[],
): SanitizedWorkloadSnapshot[] {
  return workloads.map((row, idx) => ({
    index: idx + 1,
    label: `Workload ${idx + 1} · ${row.task}`,
    task: row.task,
    quality: row.quality,
    provider: row.provider,
    modelId: row.modelId,
    requests: row.requests,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    prefixPercent: row.prefixPercent,
    batchPercent: row.batchPercent,
  }));
}

/**
 * Builds the immutable, privacy-safe report snapshot stored in `public.reports.report_snapshot`.
 * Explicitly allowlists every field — no emails, company names, roles, free-text names,
 * internal IDs, or raw prompts can ever enter this snapshot.
 */
export function buildPublicReportSnapshot(
  workloads: Workload[],
  report: OptimizationReport,
): Omit<PublicReportView, "publicId" | "createdAt"> {
  const workloadSummaries: PublicWorkloadSummary[] = report.workloads.map(
    (result, idx) => {
      const source = workloads[idx];
      const genericLabel = `Workload ${idx + 1} · ${result.task}`;
      return {
        index: idx + 1,
        label: genericLabel,
        task: result.task,
        qualityRequirement: result.qualityRequirement,
        requests: source.requests,
        inputTokens: source.inputTokens,
        outputTokens: source.outputTokens,
        prefixPercent: source.prefixPercent,
        batchPercent: source.batchPercent,
        originalProvider: result.originalProvider,
        originalModelName: result.originalModelName,
        recommendedProvider: result.recommendedProvider,
        recommendedModelName: result.recommendedModelName,
        routeModelName: result.routeModelName,
        routePercent: result.routePercent,
        strategy: result.strategy,
        baselineMonthly: result.baselineMonthly,
        optimizedMonthly: result.optimizedMonthly,
        monthlySavings: result.monthlySavings,
        annualSavings: result.annualSavings,
        savingsPercent: result.savingsPercent,
        qualityTier: result.qualityTier,
        qualityConfidence: result.qualityConfidence,
        recommendation: result.recommendation,
        ledger: {
          model: result.ledger.model,
          routing: result.ledger.routing,
          batch: result.ledger.batch,
          cache: result.ledger.cache,
        },
        assumptions: [...result.assumptions],
        limitations: [...result.limitations],
      };
    },
  );

  return {
    schemaVersion: REPORT_SCHEMA_VERSION,
    pricingVersion: report.pricingVersion,
    pricingChecked: report.pricingChecked,
    savingsBand: report.savingsBand,
    workloadCount: report.workloadCount,
    baselineMonthly: report.baselineMonthly,
    optimizedMonthly: report.optimizedMonthly,
    monthlySavings: report.monthlySavings,
    annualSavings: report.annualSavings,
    savingsPercent: report.savingsPercent,
    ledger: {
      model: report.ledger.model,
      routing: report.ledger.routing,
      batch: report.ledger.batch,
      cache: report.ledger.cache,
    },
    committedDiscountPercent: 20,
    committedAdditionalSavings: report.committedAdditionalSavings,
    committedMonthly: report.committedMonthly,
    workloads: workloadSummaries,
    assumptions: [...report.assumptions],
  };
}

/**
 * Explicit allowlist serializer for reading a persisted report row back from the database.
 * Rejects unknown/legacy schema versions and drops any unexpected keys attached to the row.
 */
export function serializePublicReport(row: {
  public_id: string;
  schema_version: number;
  created_at: string;
  report_snapshot: Record<string, unknown>;
}): PublicReportView | null {
  if (row.schema_version !== REPORT_SCHEMA_VERSION) {
    return null;
  }
  const snap = row.report_snapshot;
  if (!snap || typeof snap !== "object" || !Array.isArray(snap.workloads)) {
    return null;
  }

  const ledger = (snap.ledger ?? {}) as Record<string, unknown>;
  const safeWorkloads: PublicWorkloadSummary[] = (
    snap.workloads as Array<Record<string, unknown>>
  ).map((w, idx) => {
    const wl = (w.ledger ?? {}) as Record<string, unknown>;
    return {
      index: Number(w.index ?? idx + 1),
      label: `Workload ${Number(w.index ?? idx + 1)} · ${String(w.task ?? "Chat")}`,
      task: w.task as PublicWorkloadSummary["task"],
      qualityRequirement:
        w.qualityRequirement as PublicWorkloadSummary["qualityRequirement"],
      requests: Number(w.requests ?? 0),
      inputTokens: Number(w.inputTokens ?? 0),
      outputTokens: Number(w.outputTokens ?? 0),
      prefixPercent: Number(w.prefixPercent ?? 0),
      batchPercent: Number(w.batchPercent ?? 0),
      originalProvider:
        w.originalProvider as PublicWorkloadSummary["originalProvider"],
      originalModelName: String(w.originalModelName ?? ""),
      recommendedProvider:
        w.recommendedProvider as PublicWorkloadSummary["recommendedProvider"],
      recommendedModelName: String(w.recommendedModelName ?? ""),
      routeModelName: w.routeModelName ? String(w.routeModelName) : null,
      routePercent: Number(w.routePercent ?? 0),
      strategy: w.strategy as PublicWorkloadSummary["strategy"],
      baselineMonthly: Number(w.baselineMonthly ?? 0),
      optimizedMonthly: Number(w.optimizedMonthly ?? 0),
      monthlySavings: Number(w.monthlySavings ?? 0),
      annualSavings: Number(w.annualSavings ?? 0),
      savingsPercent: Number(w.savingsPercent ?? 0),
      qualityTier: w.qualityTier as PublicWorkloadSummary["qualityTier"],
      qualityConfidence:
        (w.qualityConfidence as PublicWorkloadSummary["qualityConfidence"]) ??
        "low",
      recommendation: String(w.recommendation ?? ""),
      ledger: {
        model: Number(wl.model ?? 0),
        routing: Number(wl.routing ?? 0),
        batch: Number(wl.batch ?? 0),
        cache: Number(wl.cache ?? 0),
      },
      assumptions: Array.isArray(w.assumptions)
        ? w.assumptions.map((a) => String(a))
        : [],
      limitations: Array.isArray(w.limitations)
        ? w.limitations.map((l) => String(l))
        : [],
    };
  });

  return {
    publicId: String(row.public_id),
    schemaVersion: Number(row.schema_version),
    createdAt: String(row.created_at),
    pricingVersion: String(snap.pricingVersion ?? ""),
    pricingChecked: String(snap.pricingChecked ?? ""),
    savingsBand: snap.savingsBand as PublicReportView["savingsBand"],
    workloadCount: Number(snap.workloadCount ?? safeWorkloads.length),
    baselineMonthly: Number(snap.baselineMonthly ?? 0),
    optimizedMonthly: Number(snap.optimizedMonthly ?? 0),
    monthlySavings: Number(snap.monthlySavings ?? 0),
    annualSavings: Number(snap.annualSavings ?? 0),
    savingsPercent: Number(snap.savingsPercent ?? 0),
    ledger: {
      model: Number(ledger.model ?? 0),
      routing: Number(ledger.routing ?? 0),
      batch: Number(ledger.batch ?? 0),
      cache: Number(ledger.cache ?? 0),
    },
    committedDiscountPercent: 20,
    committedAdditionalSavings: Number(snap.committedAdditionalSavings ?? 0),
    committedMonthly: Number(snap.committedMonthly ?? 0),
    workloads: safeWorkloads,
    assumptions: Array.isArray(snap.assumptions)
      ? snap.assumptions.map((a) => String(a))
      : [],
  };
}

export function buildPublicReportUrl(
  appOrigin: string,
  publicId: string,
): string {
  const base = appOrigin.replace(/\/+$/, "");
  return `${base}/report/${encodeURIComponent(publicId)}`;
}
