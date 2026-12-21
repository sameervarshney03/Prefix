import type { Workload } from "@/features/workloads/schema";
import type { Provider } from "@/features/pricing/catalog";
import type { Tier } from "@/features/models/tiers";

export type StrategyKind =
  "baseline" | "keep-optimized" | "replace" | "replace-optimized" | "route";
export type Lever = "model" | "routing" | "batch" | "cache";
export interface OptimizationControls {
  cacheHitRatePercent: number;
  easyRequestPercent: number;
}
export interface ModelOption {
  provider: Provider;
  modelId: string;
  modelName: string;
  monthly: number;
  savings: number;
  tier: Tier;
  confidence: "low" | "medium";
  inputRate: number;
  outputRate: number;
  advantage: string;
  tradeOff: string;
  evidence: string;
  pricingSource: string;
}
export interface SegmentCalculation {
  provider: Provider;
  modelId: string;
  modelName: string;
  requests: number;
  inputTokens: number;
  outputTokens: number;
  inputRate: number;
  outputRate: number;
  standardInputCost: number;
  standardOutputCost: number;
  standardCost: number;
  batchRequests: number;
  batchCost: number;
  afterBatch: number;
  repeatedTokens: number;
  uniqueTokens: number;
  assumedCacheHitRatePercent: number;
  cacheHits: number;
  cacheWrites: number;
  cacheSpend: number;
  cacheSavings: number;
  afterCache: number;
  cacheBreakEvenHitRatePercent: number | null;
  cacheReason: string;
  batchReason: string;
  pricingSource: string;
}
export interface SavingsLedger {
  model: number;
  routing: number;
  batch: number;
  cache: number;
}
export interface WorkloadOptimizationResult {
  workloadId: string;
  workloadName: string;
  task: Workload["task"];
  qualityRequirement: Workload["quality"];
  originalProvider: Provider;
  originalModelId: string;
  originalModelName: string;
  baselineMonthly: number;
  baselinePerRequest: number;
  strategy: StrategyKind;
  recommendedProvider: Provider;
  recommendedModelId: string;
  recommendedModelName: string;
  routeModelId: string | null;
  routeModelName: string | null;
  routePercent: number;
  routingPreview: {
    provider: Provider;
    modelId: string;
    modelName: string;
    easyPercent: number;
    monthly: number;
    savings: number;
  } | null;
  afterModelOrRouting: number;
  afterBatch: number;
  optimizedMonthly: number;
  optimizedPerRequest: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercent: number;
  ledger: SavingsLedger;
  committedDiscountPercent: 20;
  committedAdditionalSavings: number;
  committedMonthly: number;
  qualityTier: Tier;
  qualityEvidence: string;
  qualityConfidence: "low" | "medium";
  recommendation: string;
  assumptions: string[];
  limitations: string[];
  segments: SegmentCalculation[];
  topModels: ModelOption[];
}
export interface OptimizationReport {
  pricingVersion: string;
  pricingChecked: string;
  workloadCount: number;
  baselineMonthly: number;
  optimizedMonthly: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercent: number;
  ledger: SavingsLedger;
  committedAdditionalSavings: number;
  committedMonthly: number;
  savingsBand: "high" | "moderate" | "low";
  workloads: WorkloadOptimizationResult[];
  assumptions: string[];
}
