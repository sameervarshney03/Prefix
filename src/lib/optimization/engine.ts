import {
  catalogVersion,
  getModel,
  models,
  resolvePricing,
  type ModelPrice,
  type Rate,
} from "@/features/pricing/catalog";
import {
  eligibleAlternatives,
  eligibleForQuality,
  placements,
} from "@/features/models/tiers";
import {
  workloadSchema,
  workloadsSchema,
  type Workload,
} from "@/features/workloads/schema";
import { calculateCost } from "@/lib/calculations/cost";
import type {
  Lever,
  ModelOption,
  OptimizationControls,
  OptimizationReport,
  SavingsLedger,
  SegmentCalculation,
  StrategyKind,
  WorkloadOptimizationResult,
} from "./types";

export type {
  OptimizationControls,
  OptimizationReport,
  WorkloadOptimizationResult,
} from "./types";
export const defaultCacheHitRatePercent = 60;
export const defaultEasyRequestPercent: Record<Workload["task"], number> = {
  Chat: 40,
  "Classification / Extraction": 70,
  Summarisation: 50,
  "Code Generation": 20,
  "RAG / Q&A": 30,
  "Agentic / Multi-step": 15,
};
export function defaultControls(workload: Workload): OptimizationControls {
  return {
    cacheHitRatePercent: defaultCacheHitRatePercent,
    easyRequestPercent: defaultEasyRequestPercent[workload.task],
  };
}
function paidAmount(rate: Rate): number | null {
  return rate.status === "paid"
    ? rate.amount
    : rate.status === "free"
      ? 0
      : null;
}
function validatePercent(value: number, name: string) {
  if (!Number.isFinite(value) || value < 0 || value > 100)
    throw new Error(`Invalid ${name}`);
}
export function cacheBreakEvenHitRatePercent(
  requests: number,
  baseRate: number,
  writeRate: number,
  readRate: number,
): number | null {
  if (requests <= 1 || writeRate <= readRate) return null;
  return (
    (100 * requests * (writeRate - baseRate)) /
    ((requests - 1) * (writeRate - readRate))
  );
}
export function reconcileStrategy(
  baseline: number,
  afterModel: number,
  afterBatch: number,
  afterCache: number,
  firstLever: "model" | "routing" | "none",
) {
  for (const value of [baseline, afterModel, afterBatch, afterCache]) {
    if (!Number.isFinite(value) || value < 0)
      throw new Error("Invalid strategy cost");
  }
  const ledger: SavingsLedger = {
    model: firstLever === "model" ? baseline - afterModel : 0,
    routing: firstLever === "routing" ? baseline - afterModel : 0,
    batch: afterModel - afterBatch,
    cache: afterBatch - afterCache,
  };
  const monthlySavings = baseline - afterCache;
  return {
    ledger,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    committedAdditionalSavings: afterCache * 0.2,
    committedMonthly: afterCache * 0.8,
  };
}
function batchRates(model: ModelPrice, longContext: boolean) {
  if (model.batch.availability !== "available") return null;
  if (longContext) return null; // Long batch rates are not represented by the catalogue's short batch fields.
  const input = paidAmount(model.batch.input);
  const output = paidAmount(model.batch.output);
  return input === null || output === null ? null : { input, output };
}
function cacheRates(model: ModelPrice, longContext: boolean) {
  // OpenAI has verified token rates but a separate storage status remains unknown in this snapshot.
  // Gemini has implicit hits but no verified cache-write/minimum terms. Only explicit Claude caching
  // has all terms needed for this conservative estimate.
  if (
    model.provider !== "Anthropic" ||
    model.cache.storage.status !== "unsupported" ||
    model.cache.minimumTokens === null
  )
    return null;
  const read = paidAmount(
    longContext
      ? (model.cache.longRead ?? { status: "unknown" })
      : model.cache.read,
  );
  const write = paidAmount(
    longContext
      ? (model.cache.longWrite ?? { status: "unknown" })
      : model.cache.write,
  );
  return read === null || write === null
    ? null
    : { read, write, minimum: model.cache.minimumTokens };
}
interface CacheLane {
  savings: number;
  hits: number;
  writes: number;
  spend: number;
}
function cacheLane(
  requests: number,
  repeatedTokens: number,
  inputRate: number,
  readRate: number,
  writeRate: number,
  hitRate: number,
): CacheLane {
  if (requests <= 0) return { savings: 0, hits: 0, writes: 0, spend: 0 };
  const cold = Math.min(1, requests);
  const hits = (requests - cold) * hitRate;
  const writes = requests - hits;
  const without = (requests * repeatedTokens * inputRate) / 1_000_000;
  const withCache =
    (repeatedTokens * (hits * readRate + writes * writeRate)) / 1_000_000;
  return { savings: without - withCache, hits, writes, spend: withCache };
}
export function calculateSegment(
  workload: Workload,
  model: ModelPrice,
  requests: number,
  controls: OptimizationControls,
): SegmentCalculation {
  validatePercent(controls.cacheHitRatePercent, "cache hit rate");
  if (!Number.isFinite(requests) || requests < 0)
    throw new Error("Invalid segment request count");
  const prices = resolvePricing(model, workload.inputTokens);
  const standardInputCost =
    (requests * workload.inputTokens * prices.input) / 1_000_000;
  const standardOutputCost =
    (requests * workload.outputTokens * prices.output) / 1_000_000;
  const standardCost = standardInputCost + standardOutputCost;
  const batch = batchRates(model, prices.longContext);
  const batchPerRequest = batch
    ? (workload.inputTokens * batch.input +
        workload.outputTokens * batch.output) /
      1_000_000
    : null;
  const standardPerRequest = requests > 0 ? standardCost / requests : 0;
  const batchRequests =
    batchPerRequest !== null && batchPerRequest < standardPerRequest
      ? (requests * workload.batchPercent) / 100
      : 0;
  const batchCost = batchRequests * (batchPerRequest ?? 0);
  const afterBatch =
    standardCost - batchRequests * standardPerRequest + batchCost;
  const repeatedTokens = (workload.inputTokens * workload.prefixPercent) / 100;
  const uniqueTokens = workload.inputTokens - repeatedTokens;
  const cache = cacheRates(model, prices.longContext);
  let cacheReason =
    "No verified cache estimate is available for this model and pricing mode.";
  if (repeatedTokens === 0)
    cacheReason = "No repeated input prefix was supplied.";
  else if (cache && repeatedTokens < cache.minimum)
    cacheReason = `Repeated prefix is below the ${cache.minimum}-token cache minimum.`;
  else if (cache && controls.cacheHitRatePercent === 0)
    cacheReason = "Assumed cache hit rate is zero.";
  const cacheEligible =
    cache !== null &&
    repeatedTokens >= cache.minimum &&
    controls.cacheHitRatePercent > 0;
  let cacheHits = 0,
    cacheWrites = 0,
    cacheSavings = 0,
    cacheSpend = 0;
  if (cacheEligible && cache) {
    const sync = cacheLane(
      requests - batchRequests,
      repeatedTokens,
      prices.input,
      cache.read,
      cache.write,
      controls.cacheHitRatePercent / 100,
    );
    // Claude documents batch + cache stacking. Batch processing is best effort, so the
    // same user-controlled hit assumption is explicit in the report, never guaranteed.
    const batchFactor =
      batch && prices.input > 0 ? batch.input / prices.input : 0;
    const asyncLane =
      batchRequests > 0
        ? cacheLane(
            batchRequests,
            repeatedTokens,
            batch!.input,
            cache.read * batchFactor,
            cache.write * batchFactor,
            controls.cacheHitRatePercent / 100,
          )
        : { savings: 0, hits: 0, writes: 0, spend: 0 };
    if (sync.savings > 0) {
      cacheSavings += sync.savings;
      cacheHits += sync.hits;
      cacheWrites += sync.writes;
      cacheSpend += sync.spend;
    }
    if (asyncLane.savings > 0) {
      cacheSavings += asyncLane.savings;
      cacheHits += asyncLane.hits;
      cacheWrites += asyncLane.writes;
      cacheSpend += asyncLane.spend;
    }
    cacheReason =
      cacheSavings > 0
        ? "Estimated cache reads outweigh cold writes and refreshes at the assumed hit rate."
        : "Cache writes and misses cost at least as much as uncached input under this assumption.";
  }
  const afterCache = afterBatch - cacheSavings;
  const batchReason =
    workload.batchPercent === 0
      ? "No requests marked batch-eligible."
      : !batch
        ? "Verified batch rates for this pricing tier are unavailable."
        : batchRequests === 0
          ? "Batch pricing does not reduce this segment's cost."
          : "Only the user-marked batch-eligible requests use delayed batch pricing.";
  return {
    provider: model.provider,
    modelId: model.id,
    modelName: model.name,
    requests,
    inputTokens: workload.inputTokens,
    outputTokens: workload.outputTokens,
    inputRate: prices.input,
    outputRate: prices.output,
    standardInputCost,
    standardOutputCost,
    standardCost,
    batchRequests,
    batchCost,
    afterBatch,
    repeatedTokens,
    uniqueTokens,
    assumedCacheHitRatePercent: controls.cacheHitRatePercent,
    cacheHits,
    cacheWrites,
    cacheSpend,
    cacheSavings,
    afterCache,
    cacheBreakEvenHitRatePercent:
      cache && repeatedTokens >= cache.minimum
        ? cacheBreakEvenHitRatePercent(
            requests,
            prices.input,
            cache.write,
            cache.read,
          )
        : null,
    cacheReason,
    batchReason,
    pricingSource: model.source,
  };
}
type Candidate = {
  kind: StrategyKind;
  original: ModelPrice;
  replacement: ModelPrice | null;
  routed: ModelPrice | null;
  routePercent: number;
  segments: SegmentCalculation[];
  afterModel: number;
  afterBatch: number;
  final: number;
  rank: number;
};
function candidate(
  kind: StrategyKind,
  original: ModelPrice,
  replacement: ModelPrice | null,
  routed: ModelPrice | null,
  routePercent: number,
  segments: SegmentCalculation[],
  rank: number,
): Candidate {
  return {
    kind,
    original,
    replacement,
    routed,
    routePercent,
    segments,
    afterModel: segments.reduce((sum, part) => sum + part.standardCost, 0),
    afterBatch: segments.reduce((sum, part) => sum + part.afterBatch, 0),
    final: segments.reduce((sum, part) => sum + part.afterCache, 0),
    rank,
  };
}
function standardSegment(
  workload: Workload,
  model: ModelPrice,
  requests: number,
  controls: OptimizationControls,
): SegmentCalculation {
  return calculateSegment(
    { ...workload, batchPercent: 0, prefixPercent: 0 },
    model,
    requests,
    controls,
  );
}
function modelOption(
  workload: Workload,
  model: ModelPrice,
  monthly: number,
  savings: number,
): ModelOption {
  const placement = placements[model.id][workload.task];
  const rates = resolvePricing(model, workload.inputTokens);
  return {
    provider: model.provider,
    modelId: model.id,
    modelName: model.name,
    monthly,
    savings,
    tier: placement.tier,
    confidence: placement.confidence,
    inputRate: rates.input,
    outputRate: rates.output,
    advantage:
      savings > 0
        ? "Lower estimated list-price cost for this workload."
        : "Keeps this task within the selected quality and technical limits.",
    tradeOff: `${placement.judgment} ${model.restrictions}`,
    evidence: placement.evidence,
    pricingSource: model.source,
  };
}
export function optimizeWorkload(
  raw: Workload,
  override?: Partial<OptimizationControls>,
): WorkloadOptimizationResult {
  const workload = workloadSchema.parse(raw);
  const controls = { ...defaultControls(workload), ...override };
  validatePercent(controls.cacheHitRatePercent, "cache hit rate");
  validatePercent(controls.easyRequestPercent, "easy request percentage");
  const original = getModel(workload.modelId);
  const currentMeetsQuality = eligibleForQuality(
    original,
    workload.task,
    workload.quality,
  );
  const baselineMonthly = calculateCost(workload).monthly;
  const alternatives = eligibleAlternatives(workload);
  const topModels = alternatives
    .slice(0, 3)
    .map((item) =>
      modelOption(workload, item.model, item.monthly, item.savings),
    );
  const baseline = candidate(
    "baseline",
    original,
    null,
    null,
    0,
    [standardSegment(workload, original, workload.requests, controls)],
    0,
  );
  const candidates: Candidate[] = [
    baseline,
    candidate(
      "keep-optimized",
      original,
      null,
      null,
      0,
      [calculateSegment(workload, original, workload.requests, controls)],
      1,
    ),
  ];
  for (const item of alternatives) {
    if (item.model.id === original.id) continue;
    candidates.push(
      candidate(
        "replace",
        original,
        item.model,
        null,
        0,
        [standardSegment(workload, item.model, workload.requests, controls)],
        2,
      ),
    );
    candidates.push(
      candidate(
        "replace-optimized",
        original,
        item.model,
        null,
        0,
        [calculateSegment(workload, item.model, workload.requests, controls)],
        3,
      ),
    );
    if (
      controls.easyRequestPercent > 0 &&
      eligibleForQuality(original, workload.task, workload.quality) &&
      item.monthly < baselineMonthly
    ) {
      const easy = (workload.requests * controls.easyRequestPercent) / 100;
      candidates.push(
        candidate(
          "route",
          original,
          null,
          item.model,
          controls.easyRequestPercent,
          [
            calculateSegment(
              workload,
              original,
              workload.requests - easy,
              controls,
            ),
            calculateSegment(workload, item.model, easy, controls),
          ],
          4,
        ),
      );
    }
  }
  candidates.sort(
    (a, b) =>
      a.final - b.final ||
      a.rank - b.rank ||
      (a.replacement?.id ?? a.routed?.id ?? "").localeCompare(
        b.replacement?.id ?? b.routed?.id ?? "",
      ),
  );
  const selected = candidates[0];
  const bestRouting = candidates.find(
    (item) => item.kind === "route" && item.routed,
  );
  const financial = reconcileStrategy(
    baselineMonthly,
    selected.afterModel,
    selected.afterBatch,
    selected.final,
    selected.replacement ? "model" : selected.routed ? "routing" : "none",
  );
  const ledger = financial.ledger;
  const optimizedMonthly = selected.final;
  const monthlySavings = financial.monthlySavings;
  const recommended = selected.replacement ?? original;
  const placement = placements[recommended.id][workload.task];
  const routeName = selected.routed?.name ?? null;
  const recommendation =
    selected.kind === "baseline"
      ? currentMeetsQuality
        ? "This setup is already the lowest-cost eligible scenario under the stated assumptions; I would keep it and revisit prices or quality evidence later."
        : "No cheaper model meets the selected quality tier. The current model remains as the cost baseline, but its assessed tier is below your requirement; review quality before treating this setup as acceptable."
      : selected.kind === "route"
        ? `Simulate sending ${selected.routePercent}% of easier requests to ${routeName}, while keeping the rest on ${original.name}. Validate output quality before routing real traffic.`
        : selected.replacement
          ? `Consider ${recommended.name} for this ${workload.task.toLowerCase()} workload after checking representative outputs. The estimate uses its own rates and eligible pricing levers.`
          : currentMeetsQuality
            ? "The current model stays; eligible pricing levers may reduce its estimated cost without changing model quality."
            : "Pricing levers may reduce cost, but the current model is below your selected quality tier. This is not a quality-safe recommendation.";
  const limitations = [
    "List-price estimate, not a measured invoice or guaranteed saving. Retries, tools, taxes, regional premiums and operational routing costs are excluded.",
    "Quality tiers are informed judgments based on public model documentation. Check real prompts and acceptance criteria before switching.",
  ];
  if (
    selected.segments.some((part) => part.cacheReason.includes("unavailable"))
  )
    limitations.push(
      "Some providers publish incomplete cache terms, so their cache savings are excluded.",
    );
  if (!currentMeetsQuality && !selected.replacement)
    limitations.push(
      "The current model is below the selected quality tier; keeping it is a cost baseline, not a quality recommendation.",
    );
  if (selected.routed)
    limitations.push(
      "Routing assumes the user-selected easy-request share can be identified reliably; gateway costs are not included.",
    );
  const assumptions = [
    `${workload.requests.toLocaleString("en-US")} API requests/month at ${workload.inputTokens} input and ${workload.outputTokens} output tokens each. A multi-agent pipeline run may contain multiple API requests.`,
    `Cache hit rate: ${controls.cacheHitRatePercent}% estimated; first request in each traffic segment is a cold write.`,
    `Easy-request share: ${controls.easyRequestPercent}% illustrative for ${workload.task}.`,
    `Batch-eligible share: ${workload.batchPercent}% supplied by the user; delayed processing may not suit interactive requests.`,
    "The fictional Meterline commitment scenario applies a separate 20% discount after technical optimization.",
  ];
  return {
    workloadId: workload.id,
    workloadName: workload.name,
    task: workload.task,
    qualityRequirement: workload.quality,
    originalProvider: original.provider,
    originalModelId: original.id,
    originalModelName: original.name,
    baselineMonthly,
    baselinePerRequest: workload.requests
      ? baselineMonthly / workload.requests
      : 0,
    strategy: selected.kind,
    recommendedProvider: recommended.provider,
    recommendedModelId: recommended.id,
    recommendedModelName: recommended.name,
    routeModelId: selected.routed?.id ?? null,
    routeModelName: routeName,
    routePercent: selected.routePercent,
    routingPreview: bestRouting?.routed
      ? {
          provider: bestRouting.routed.provider,
          modelId: bestRouting.routed.id,
          modelName: bestRouting.routed.name,
          easyPercent: bestRouting.routePercent,
          monthly: bestRouting.final,
          savings: baselineMonthly - bestRouting.final,
        }
      : null,
    afterModelOrRouting: selected.afterModel,
    afterBatch: selected.afterBatch,
    optimizedMonthly,
    optimizedPerRequest: workload.requests
      ? optimizedMonthly / workload.requests
      : 0,
    monthlySavings,
    annualSavings: financial.annualSavings,
    savingsPercent:
      baselineMonthly > 0 ? (100 * monthlySavings) / baselineMonthly : 0,
    ledger,
    committedDiscountPercent: 20,
    committedAdditionalSavings: financial.committedAdditionalSavings,
    committedMonthly: financial.committedMonthly,
    qualityTier: placement.tier,
    qualityEvidence: placement.evidence,
    qualityConfidence: placement.confidence,
    recommendation,
    assumptions,
    limitations,
    segments: selected.segments,
    topModels,
  };
}
export function savingsBand(
  monthlyTechnicalSavings: number,
): OptimizationReport["savingsBand"] {
  return monthlyTechnicalSavings > 1000
    ? "high"
    : monthlyTechnicalSavings >= 50
      ? "moderate"
      : "low";
}
export function optimizeReport(
  raw: Workload[],
  overrides: Record<string, Partial<OptimizationControls>> = {},
): OptimizationReport {
  const workloads = workloadsSchema.parse(raw);
  const results = workloads.map((workload) =>
    optimizeWorkload(workload, overrides[workload.id]),
  );
  const baselineMonthly = results.reduce(
    (sum, row) => sum + row.baselineMonthly,
    0,
  );
  const optimizedMonthly = results.reduce(
    (sum, row) => sum + row.optimizedMonthly,
    0,
  );
  const monthlySavings = baselineMonthly - optimizedMonthly;
  const ledger = (Object.keys(results[0].ledger) as Lever[]).reduce(
    (sum, key) => ({
      ...sum,
      [key]: results.reduce((amount, row) => amount + row.ledger[key], 0),
    }),
    {} as SavingsLedger,
  );
  return {
    pricingVersion: catalogVersion,
    pricingChecked: models[0].checked,
    workloadCount: results.length,
    baselineMonthly,
    optimizedMonthly,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    savingsPercent:
      baselineMonthly > 0 ? (100 * monthlySavings) / baselineMonthly : 0,
    ledger,
    committedAdditionalSavings: optimizedMonthly * 0.2,
    committedMonthly: optimizedMonthly * 0.8,
    savingsBand: savingsBand(monthlySavings),
    workloads: results,
    assumptions: [
      "All values are USD list-price estimates, not actual bills.",
      "The 20% Meterline committed-capacity scenario is hypothetical and excluded from the main savings figures.",
      "No live routing, caching, batch submissions or provider API calls occur in this calculator.",
    ],
  };
}
