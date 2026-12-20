import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  models,
  providers,
  getModel,
  getProviderModels,
  resolvePricing,
  validateCatalog,
  paid,
  unknown,
  unsupported,
} from "@/features/pricing/catalog";
import {
  placements,
  eligibleForQuality,
  eligibleForTask,
  eligibleAlternatives,
  contextCompatible,
  outputCompatible,
} from "@/features/models/tiers";
import { exampleWorkload } from "@/features/workloads/schema";
import { calculateCost, aggregateCosts } from "@/lib/calculations/cost";
import { decodeStored } from "@/lib/storage/workloads";

describe("verified catalogue", () => {
  it("has 18 unique models across six providers", () => {
    expect(models).toHaveLength(18);
    expect(new Set(models.map((m) => m.id)).size).toBe(models.length);
    expect(new Set(models.map((m) => m.provider))).toEqual(new Set(providers));
    expect(() => validateCatalog()).not.toThrow();
  });
  it("maps provider models and rejects unknown IDs", () => {
    expect(getProviderModels("Groq").map((m) => m.id)).toEqual([
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
    ]);
    expect(() => getModel("retired-model")).toThrow("Unsupported model");
  });
  it("rejects invalid base and variant prices and missing source metadata", () => {
    expect(() => validateCatalog([{ ...models[0], input: -1 }])).toThrow();
    expect(() =>
      validateCatalog([
        { ...models[0], cache: { ...models[0].cache, read: paid(-0.1) } },
      ]),
    ).toThrow();
    expect(() => validateCatalog([{ ...models[0], source: "" }])).toThrow();
    expect(() =>
      validateCatalog([
        {
          ...models[0],
          batch: {
            ...models[0].batch,
            input: unknown,
            availability: "available",
          },
        },
      ]),
    ).toThrow();
    expect(() => validateCatalog([models[0], models[0]])).toThrow();
  });
  it("keeps unknown, unsupported and paid distinct", () => {
    expect(unknown).toEqual({ status: "unknown" });
    expect(unsupported).toEqual({ status: "unsupported" });
    expect(getModel("gemini-4-carbon").cache.write.status).toBe("unsupported");
    expect(getModel("mistral-small-4-0-26-03").cache.read.status).toBe(
      "unknown",
    );
    expect(getModel("claude-sonnet-5-5").batch.input).toEqual(paid(1));
    expect(getModel("claude-fable-5-2").cache.read).toEqual(paid(0.2));
    expect(getModel("gpt-6.2-sol").cache.longRead).toEqual(paid(0.2));
    expect(getModel("gpt-6-luna").batch.input).toEqual(paid(0.05));
    expect(getModel("gemini-4-hydrogen").batch.output).toEqual(paid(3.75));
    expect(getModel("deepseek-flash").batch.availability).toBe("unknown");
  });
  it("applies strict long-context thresholds and all-token rates", () => {
    const openai = getModel("gpt-6.2-sol");
    expect(resolvePricing(openai, 272_000)).toEqual({
      input: 2,
      output: 10,
      longContext: false,
    });
    expect(resolvePricing(openai, 272_001)).toEqual({
      input: 4,
      output: 15,
      longContext: true,
    });
    const haiku = getModel("claude-haiku-5-5");
    expect(resolvePricing(haiku, 100_000).input).toBe(0.1);
    expect(resolvePricing(haiku, 100_001).input).toBe(0.5);
    const row = {
      ...exampleWorkload(),
      provider: "OpenAI",
      modelId: openai.id,
      requests: 2,
      inputTokens: 272_001,
      outputTokens: 100,
    };
    expect(calculateCost(row).monthly).toBeCloseTo(
      (2 * (272_001 * 4 + 100 * 15)) / 1_000_000,
    );
  });
  it("documents every model and price used by the app", () => {
    const doc = readFileSync(
      new URL("../../PRICING_SOURCES.md", import.meta.url),
      "utf8",
    );
    for (const model of models) {
      expect(doc).toContain(
        `\`${model.id}\`): input $${model.input} / output $${model.output}`,
      );
      expect(doc).toContain(model.source);
      expect(doc).toContain(`checked ${model.checked}`);
    }
  });
});

describe("task-specific eligibility", () => {
  it("has evidence and a judgment for every model and task", () => {
    for (const model of models)
      for (const placement of Object.values(placements[model.id])) {
        expect(placement.evidence).toMatch(/^https:\/\//);
        expect(placement.justification.length).toBeGreaterThan(30);
        expect(placement.judgment).toContain("Informed judgment");
      }
  });
  it("changes tier by task and respects quality levels", () => {
    const sol = getModel("gpt-6.2-sol");
    expect(placements[sol.id].Chat.tier).toBe("Standard");
    expect(placements[sol.id]["Code Generation"].tier).toBe("Frontier");
    expect(eligibleForQuality(sol, "Chat", "Must stay frontier")).toBe(false);
    expect(eligibleForQuality(sol, "Chat", "Good enough is fine")).toBe(true);
    expect(
      eligibleForQuality(getModel("gpt-6-luna"), "Chat", "Cheapest that works"),
    ).toBe(true);
    expect(
      eligibleForTask(getModel("gpt-6-luna"), "Agentic / Multi-step"),
    ).toBe(false);
  });
  it("excludes context and output incompatible alternatives", () => {
    const row = {
      ...exampleWorkload(),
      quality: "Cheapest that works" as const,
      inputTokens: 200_000,
      outputTokens: 100,
    };
    const alternatives = eligibleAlternatives(row);
    expect(alternatives.some((item) => item.model.provider === "Groq")).toBe(
      false,
    );
    expect(
      alternatives.some((item) => item.model.provider === "Mistral AI"),
    ).toBe(false);
    expect(
      contextCompatible(getModel("openai/gpt-oss-20b"), 200_000, 100),
    ).toBe(false);
    expect(outputCompatible(getModel("mistral-large-4-0"), 100)).toBe(false);
    expect(alternatives.map((item) => item.monthly)).toEqual(
      [...alternatives.map((item) => item.monthly)].sort((a, b) => a - b),
    );
  });
  it("aggregates different provider baselines and recovers old model references", () => {
    const base = exampleWorkload();
    const groq = {
      ...base,
      id: "groq",
      provider: "Groq",
      modelId: "openai/gpt-oss-20b",
    };
    expect(aggregateCosts([base, groq]).monthly).toBeCloseTo(
      calculateCost(base).monthly + calculateCost(groq).monthly,
    );
    expect(
      decodeStored(
        JSON.stringify({
          version: 1,
          workloads: [
            { ...base, id: "old", modelId: "claude-sonnet-4-6" },
            base,
          ],
        }),
      ),
    ).toEqual([base]);
  });
});
