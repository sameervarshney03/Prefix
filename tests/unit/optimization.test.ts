import { describe, expect, it } from "vitest";
import { getModel, paid, unknown } from "@/features/pricing/catalog";
import { exampleWorkload, type Workload } from "@/features/workloads/schema";
import { calculateCost } from "@/lib/calculations/cost";
import {
  cacheBreakEvenHitRatePercent,
  calculateSegment,
  defaultControls,
  optimizeReport,
  optimizeWorkload,
  reconcileStrategy,
  savingsBand,
} from "@/lib/optimization/engine";

const base = exampleWorkload();
const withChanges = (changes: Partial<Workload>): Workload => ({
  ...base,
  ...changes,
});
const totalLedger = (ledger: ReturnType<typeof optimizeWorkload>["ledger"]) =>
  ledger.model + ledger.routing + ledger.batch + ledger.cache;

describe("complete strategy evaluation", () => {
  it("reconciles the controlled hand-calculated $1,000 example", () => {
    const result = reconcileStrategy(1000, 600, 500, 450, "model");
    expect(result.ledger).toEqual({
      model: 400,
      routing: 0,
      batch: 100,
      cache: 50,
    });
    expect(result.monthlySavings).toBe(550);
    expect(result.annualSavings).toBe(6600);
    expect(result.committedAdditionalSavings).toBe(90);
    expect(result.committedMonthly).toBe(360);
  });
  it("finds a cheaper eligible model and preserves the current model if already cheapest", () => {
    const expensive = optimizeWorkload(
      withChanges({ quality: "Cheapest that works" }),
      { cacheHitRatePercent: 0, easyRequestPercent: 0 },
    );
    expect(expensive.recommendedModelId).not.toBe(base.modelId);
    expect(expensive.optimizedMonthly).toBeLessThan(expensive.baselineMonthly);
    const cheap = optimizeWorkload(
      withChanges({
        provider: "Anthropic",
        modelId: "claude-haiku-5-5",
        quality: "Cheapest that works",
        requests: 1,
        prefixPercent: 0,
        batchPercent: 0,
      }),
      { cacheHitRatePercent: 0, easyRequestPercent: 0 },
    );
    expect(cheap.strategy).toBe("baseline");
    expect(cheap.monthlySavings).toBe(0);
    expect(cheap.recommendation).toContain("keep it");
  });
  it("respects frontier quality and technical context limits", () => {
    const row = optimizeWorkload(
      withChanges({
        task: "Chat",
        quality: "Must stay frontier",
        prefixPercent: 0,
        batchPercent: 0,
        inputTokens: 200_000,
      }),
      { easyRequestPercent: 70 },
    );
    expect(row.topModels.every((option) => option.tier === "Frontier")).toBe(
      true,
    );
    expect(
      row.topModels.every((option) => option.modelId !== "openai/gpt-oss-20b"),
    ).toBe(true);
    expect(
      row.routeModelId === null ||
        row.topModels.some((option) => option.modelId === row.routeModelId),
    ).toBe(true);
  });
  it("labels an unchanged current model that falls below the requested tier", () => {
    const row = optimizeWorkload(
      withChanges({
        quality: "Must stay frontier",
        prefixPercent: 0,
        batchPercent: 0,
      }),
      { easyRequestPercent: 0 },
    );
    expect(row.strategy).toBe("baseline");
    expect(row.recommendation).toContain("below your requirement");
    expect(
      row.limitations.some((note) =>
        note.includes("not a quality recommendation"),
      ),
    ).toBe(true);
  });
  it("does not recommend models with unverified output limits", () => {
    const row = optimizeWorkload(
      withChanges({ quality: "Cheapest that works" }),
    );
    expect(
      row.topModels.every((option) => option.provider !== "Mistral AI"),
    ).toBe(true);
  });
  it("keeps replacement and routing mutually exclusive", () => {
    const row = optimizeWorkload(
      withChanges({
        quality: "Cheapest that works",
        batchPercent: 50,
        prefixPercent: 50,
      }),
    );
    expect(row.ledger.model === 0 || row.ledger.routing === 0).toBe(true);
    expect(totalLedger(row.ledger)).toBeCloseTo(row.monthlySavings, 8);
    expect(row.optimizedMonthly).toBeCloseTo(
      row.baselineMonthly - row.monthlySavings,
      8,
    );
  });
  it("handles zero and full routing without negative totals", () => {
    for (const easyRequestPercent of [0, 35, 100]) {
      const row = optimizeWorkload(
        withChanges({
          quality: "Cheapest that works",
          prefixPercent: 0,
          batchPercent: 0,
        }),
        { easyRequestPercent },
      );
      if (easyRequestPercent === 0) expect(row.routeModelId).toBeNull();
      if (easyRequestPercent === 0) expect(row.routingPreview).toBeNull();
      if (easyRequestPercent > 0)
        expect(row.routingPreview?.easyPercent).toBe(easyRequestPercent);
      expect(row.optimizedMonthly).toBeGreaterThanOrEqual(0);
      expect(row.optimizedMonthly).toBeLessThanOrEqual(row.baselineMonthly);
    }
  });
  it("exposes a routing comparison without adding it to replacement savings", () => {
    const row = optimizeWorkload(
      withChanges({
        quality: "Good enough is fine",
        prefixPercent: 0,
        batchPercent: 0,
      }),
      { easyRequestPercent: 40 },
    );
    expect(row.routingPreview?.monthly).toBeGreaterThan(row.optimizedMonthly);
    expect(row.routingPreview?.savings).toBeGreaterThan(0);
    expect(row.ledger.routing).toBe(0);
  });
  it("is deterministic and serializable", () => {
    const first = optimizeReport([base]);
    expect(optimizeReport([base])).toEqual(first);
    expect(JSON.parse(JSON.stringify(first))).toEqual(first);
  });
});

describe("batch and prompt-cache pricing", () => {
  it("honors zero and full batch eligibility on actual Claude rates", () => {
    const model = getModel("claude-sonnet-5-5");
    const row = withChanges({
      requests: 10,
      inputTokens: 1000,
      outputTokens: 100,
      prefixPercent: 0,
    });
    const zero = calculateSegment(
      { ...row, batchPercent: 0 },
      model,
      10,
      defaultControls(row),
    );
    const full = calculateSegment(
      { ...row, batchPercent: 100 },
      model,
      10,
      defaultControls(row),
    );
    expect(zero.batchRequests).toBe(0);
    expect(full.batchRequests).toBe(10);
    expect(full.afterBatch).toBeCloseTo(zero.standardCost / 2);
  });
  it("does not invent batch savings when rates are unavailable", () => {
    const model = getModel("deepseek-flash");
    const row = withChanges({
      provider: "DeepSeek",
      modelId: model.id,
      batchPercent: 100,
      prefixPercent: 0,
    });
    const result = calculateSegment(
      row,
      model,
      row.requests,
      defaultControls(row),
    );
    expect(result.batchRequests).toBe(0);
    expect(result.afterBatch).toBe(result.standardCost);
  });
  it("rejects an insufficient repeated prefix and zero repeated input", () => {
    const model = getModel("claude-sonnet-5-5");
    const tooShort = calculateSegment(
      withChanges({ inputTokens: 1000, prefixPercent: 50 }),
      model,
      100,
      defaultControls(base),
    );
    expect(tooShort.cacheSavings).toBe(0);
    expect(tooShort.cacheReason).toContain("512-token");
    const zero = calculateSegment(
      withChanges({ prefixPercent: 0 }),
      model,
      100,
      defaultControls(base),
    );
    expect(zero.cacheSavings).toBe(0);
  });
  it("charges one cold cache write and only recommends positive net savings", () => {
    const model = getModel("claude-sonnet-5-5");
    const row = withChanges({
      requests: 10,
      inputTokens: 1000,
      outputTokens: 0,
      prefixPercent: 100,
      batchPercent: 0,
    });
    const result = calculateSegment(row, model, 10, {
      cacheHitRatePercent: 100,
      easyRequestPercent: 0,
    });
    expect(result.cacheWrites).toBe(1);
    expect(result.cacheHits).toBe(9);
    expect(result.standardCost).toBeCloseTo(0.02);
    expect(result.cacheSpend).toBeCloseTo(0.0034);
    expect(result.cacheSavings).toBeCloseTo(0.0166);
    const negative = calculateSegment(row, model, 1, {
      cacheHitRatePercent: 100,
      easyRequestPercent: 0,
    });
    expect(negative.cacheSavings).toBe(0);
    expect(negative.cacheReason).toContain("cost at least as much");
  });
  it("calculates break-even hit rate from the actual write and read prices", () => {
    expect(cacheBreakEvenHitRatePercent(10, 2, 2.5, 0.1)).toBeCloseTo(
      23.1481481481,
    );
    expect(cacheBreakEvenHitRatePercent(1, 2, 2.5, 0.1)).toBeNull();
  });
  it("uses replacement-model cache rates and does not double-charge cached tokens", () => {
    const row = optimizeWorkload(
      withChanges({
        quality: "Cheapest that works",
        prefixPercent: 100,
        batchPercent: 0,
      }),
      { cacheHitRatePercent: 100, easyRequestPercent: 0 },
    );
    expect(row.recommendedModelId).toBe("claude-haiku-5-5");
    expect(row.ledger.cache).toBeGreaterThan(0);
    expect(row.segments[0].modelId).toBe(row.recommendedModelId);
    expect(row.segments[0].afterCache).toBeCloseTo(
      row.segments[0].afterBatch - row.segments[0].cacheSavings,
    );
  });
  it("stacks only documented Claude batch and cache rates on the same traffic", () => {
    const model = getModel("claude-sonnet-5-5");
    const row = withChanges({
      requests: 10,
      inputTokens: 1000,
      outputTokens: 0,
      prefixPercent: 100,
      batchPercent: 100,
    });
    const result = calculateSegment(row, model, 10, {
      cacheHitRatePercent: 100,
      easyRequestPercent: 0,
    });
    expect(result.batchRequests).toBe(10);
    expect(result.afterBatch).toBeCloseTo(0.01);
    expect(result.afterCache).toBeCloseTo(0.0017);
    expect(
      result.standardCost -
        (result.standardCost - result.afterBatch) -
        result.cacheSavings,
    ).toBeCloseTo(result.afterCache);
  });
  it("excludes cache savings where critical terms are unknown", () => {
    const openai = getModel("gpt-6.2-sol");
    const row = withChanges({
      provider: "OpenAI",
      modelId: openai.id,
      prefixPercent: 100,
    });
    const result = calculateSegment(
      row,
      openai,
      row.requests,
      defaultControls(row),
    );
    expect(result.cacheSavings).toBe(0);
    expect(result.cacheReason).toContain("No verified cache estimate");
    const fake = {
      ...openai,
      cache: { ...openai.cache, read: unknown, write: paid(-1) },
    };
    expect(
      calculateSegment(row, fake, row.requests, defaultControls(row))
        .cacheSavings,
    ).toBe(0);
  });
  it("does not apply short-context batch rates to long-context requests", () => {
    const model = getModel("claude-haiku-5-5");
    const row = withChanges({
      provider: "Anthropic",
      modelId: model.id,
      inputTokens: 100_001,
      outputTokens: 0,
      batchPercent: 100,
      prefixPercent: 0,
    });
    const result = calculateSegment(
      row,
      model,
      row.requests,
      defaultControls(row),
    );
    expect(result.batchRequests).toBe(0);
    expect(result.standardCost).toBeCloseTo(calculateCost(row).monthly);
  });
});

describe("report totals and product thresholds", () => {
  it("aggregates multiple workloads and reconciles the annual projection", () => {
    const second = withChanges({
      id: "second",
      provider: "OpenAI",
      modelId: "gpt-6.2-sol",
      quality: "Good enough is fine",
    });
    const report = optimizeReport([base, second]);
    expect(report.baselineMonthly).toBeCloseTo(
      calculateCost(base).monthly + calculateCost(second).monthly,
    );
    expect(report.optimizedMonthly).toBeCloseTo(
      report.workloads.reduce((sum, row) => sum + row.optimizedMonthly, 0),
    );
    expect(report.annualSavings).toBeCloseTo(report.monthlySavings * 12);
    expect(totalLedger(report.ledger)).toBeCloseTo(report.monthlySavings, 8);
    expect(report.committedAdditionalSavings).toBeCloseTo(
      report.optimizedMonthly * 0.2,
    );
  });
  it("handles a zero baseline and fractional token averages", () => {
    const zero = optimizeReport([withChanges({ requests: 0 })]);
    expect(zero.monthlySavings).toBe(0);
    expect(zero.savingsPercent).toBe(0);
    expect(zero.committedMonthly).toBe(0);
    const decimal = optimizeReport([
      withChanges({
        requests: 3,
        inputTokens: 1000.5,
        outputTokens: 1.25,
        quality: "Cheapest that works",
      }),
    ]);
    expect(decimal.optimizedMonthly).toBeGreaterThanOrEqual(0);
    expect(decimal.monthlySavings).toBeCloseTo(
      decimal.baselineMonthly - decimal.optimizedMonthly,
      12,
    );
  });
  it("uses technical savings for strict CTA boundaries", () => {
    expect(savingsBand(49.999)).toBe("low");
    expect(savingsBand(50)).toBe("moderate");
    expect(savingsBand(1000)).toBe("moderate");
    expect(savingsBand(1000.001)).toBe("high");
  });
  it("rejects invalid assumptions and never returns excess cost across real configurations", () => {
    expect(() =>
      optimizeWorkload(base, { cacheHitRatePercent: NaN }),
    ).toThrow();
    expect(() => optimizeWorkload(base, { easyRequestPercent: 101 })).toThrow();
    for (const quality of [
      "Must stay frontier",
      "Good enough is fine",
      "Cheapest that works",
    ] as const)
      for (const prefixPercent of [0, 25, 100])
        for (const batchPercent of [0, 50, 100]) {
          const row = optimizeWorkload(
            withChanges({
              quality,
              prefixPercent,
              batchPercent,
              requests: 1234,
            }),
            { cacheHitRatePercent: 60, easyRequestPercent: 35 },
          );
          expect(row.optimizedMonthly).toBeGreaterThanOrEqual(0);
          expect(row.optimizedMonthly).toBeLessThanOrEqual(row.baselineMonthly);
          expect(totalLedger(row.ledger)).toBeCloseTo(row.monthlySavings, 8);
        }
  });
});
