import { describe, expect, it } from "vitest";
import { calculateCost, aggregateCosts } from "@/lib/calculations/cost";
import { exampleWorkload, workloadSchema } from "@/features/workloads/schema";
import { decodeStored, encodeStored } from "@/lib/storage/workloads";
const base = exampleWorkload();
describe("baseline cost engine", () => {
  it("calculates monthly input", () =>
    expect(calculateCost(base).input).toBe(120));
  it("calculates monthly output", () =>
    expect(calculateCost(base).output).toBe(160));
  it("calculates total monthly", () =>
    expect(calculateCost(base).monthly).toBe(280));
  it("annualizes monthly cost", () =>
    expect(calculateCost(base).annual).toBe(3360));
  it("aggregates independent workloads", () =>
    expect(
      aggregateCosts([
        base,
        { ...base, id: "second", modelId: "claude-haiku-5-5" },
      ]).monthly,
    ).toBe(294));
  it("allows zero output tokens", () =>
    expect(calculateCost({ ...base, outputTokens: 0 }).monthly).toBe(120));
  it("preserves fractional token averages and sub-cent precision", () =>
    expect(
      calculateCost({
        ...base,
        requests: 3,
        inputTokens: 1.5,
        outputTokens: 0.2,
      }).monthly,
    ).toBeCloseTo(0.000015, 12));
  it("allows zero requests", () =>
    expect(calculateCost({ ...base, requests: 0 }).monthly).toBe(0));
  it("does not apply unimplemented optimization levers", () =>
    expect(
      calculateCost({ ...base, prefixPercent: 100, batchPercent: 100 }),
    ).toEqual(calculateCost(base)));
});
describe("input boundaries", () => {
  it.each([-1, NaN, Infinity, 1e10, 1.1])(
    "rejects invalid request count %s",
    (requests) => expect(() => calculateCost({ ...base, requests })).toThrow(),
  );
  it.each([-1, 101, NaN])("rejects invalid percentages %s", (value) => {
    expect(
      workloadSchema.safeParse({ ...base, prefixPercent: value }).success,
    ).toBe(false);
    expect(
      workloadSchema.safeParse({ ...base, batchPercent: value }).success,
    ).toBe(false);
  });
  it("accepts inclusive percentage bounds", () =>
    expect(
      workloadSchema.safeParse({ ...base, prefixPercent: 0, batchPercent: 100 })
        .success,
    ).toBe(true));
  it("rejects unsupported model and provider pairs", () =>
    expect(() => calculateCost({ ...base, provider: "Other" })).toThrow());
  it("enforces combined context limit", () =>
    expect(() =>
      calculateCost({ ...base, inputTokens: 999999, outputTokens: 2 }),
    ).toThrow());
  it("enforces model-specific output limit", () =>
    expect(() =>
      calculateCost({
        ...base,
        modelId: "openai/gpt-oss-20b",
        provider: "Groq",
        outputTokens: 65537,
      }),
    ).toThrow());
  it("rejects duplicate workload IDs", () =>
    expect(() => aggregateCosts([base, base])).toThrow());
});
describe("versioned storage", () => {
  it("round trips a valid draft", () =>
    expect(decodeStored(encodeStored([base]))).toEqual([base]));
  it.each([
    null,
    "{broken",
    "null",
    "{}",
    '{"version":2,"workloads":[]}',
    '{"version":1,"workloads":[]}',
  ])("recovers safely from %s", (raw) => expect(decodeStored(raw)).toBeNull());
  it("rejects invalid stored numbers", () =>
    expect(
      decodeStored(
        JSON.stringify({ version: 1, workloads: [{ ...base, requests: -1 }] }),
      ),
    ).toBeNull());
});
