import { getModel, resolvePricing } from "@/features/pricing/catalog";
import {
  workloadSchema,
  workloadsSchema,
  type Workload,
} from "@/features/workloads/schema";
export function calculateCost(raw: Workload) {
  const workload = workloadSchema.parse(raw);
  const model = getModel(workload.modelId);
  const rates = resolvePricing(model, workload.inputTokens);
  const input =
    (workload.requests * workload.inputTokens * rates.input) / 1_000_000;
  const output =
    (workload.requests * workload.outputTokens * rates.output) / 1_000_000;
  return {
    input,
    output,
    monthly: input + output,
    annual: (input + output) * 12,
  };
}
export function aggregateCosts(raw: Workload[]) {
  return workloadsSchema
    .parse(raw)
    .map(calculateCost)
    .reduce(
      (sum, cost) => ({
        input: sum.input + cost.input,
        output: sum.output + cost.output,
        monthly: sum.monthly + cost.monthly,
        annual: sum.annual + cost.annual,
      }),
      { input: 0, output: 0, monthly: 0, annual: 0 },
    );
}
