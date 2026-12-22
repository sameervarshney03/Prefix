import { z } from "zod";
import { models } from "@/features/pricing/catalog";
export const tasks = [
  "Chat",
  "Classification / Extraction",
  "Summarisation",
  "Code Generation",
  "RAG / Q&A",
  "Agentic / Multi-step",
] as const;
export const qualities = [
  "Must stay frontier",
  "Good enough is fine",
  "Cheapest that works",
] as const;
export type Task = (typeof tasks)[number];
export type Quality = (typeof qualities)[number];
const percentage = z.number().finite().min(0).max(100);
export const workloadSchema = z
  .object({
    id: z.string().min(1).max(100),
    name: z.string().trim().min(1, "Name is required").max(80),
    provider: z.string(),
    modelId: z.string(),
    requests: z.number().finite().int().min(0).max(1_000_000_000),
    inputTokens: z.number().finite().min(1).max(1_000_000),
    outputTokens: z.number().finite().min(0).max(128_000),
    task: z.enum(tasks),
    quality: z.enum(qualities),
    prefixPercent: percentage,
    batchPercent: percentage,
  })
  .superRefine((value, ctx) => {
    const model = models.find(
      (m) => m.id === value.modelId && m.provider === value.provider,
    );
    if (!model)
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: "Choose a supported provider and model",
      });
    else {
      if (model.outputLimit !== null && value.outputTokens > model.outputLimit)
        ctx.addIssue({
          code: "custom",
          path: ["outputTokens"],
          message: `Maximum output is ${model.outputLimit?.toLocaleString()} tokens`,
        });
      if (value.inputTokens + value.outputTokens > model.contextLimit)
        ctx.addIssue({
          code: "custom",
          path: ["inputTokens"],
          message: `Input + output must fit ${model.contextLimit.toLocaleString()} tokens`,
        });
    }
  });
export type Workload = z.infer<typeof workloadSchema>;
export const workloadsSchema = z
  .array(workloadSchema)
  .min(1)
  .max(20)
  .refine(
    (rows) => new Set(rows.map((r) => r.id)).size === rows.length,
    "Workload IDs must be unique",
  );
export const formSchema = z.object({ workloads: workloadsSchema });
export type WorkloadForm = z.infer<typeof formSchema>;
export function exampleWorkload(id = "initial"): Workload {
  return {
    id,
    name: "Customer support assistant",
    provider: "Anthropic",
    modelId: "claude-sonnet-5-5",
    requests: 40_000,
    inputTokens: 1500,
    outputTokens: 400,
    task: "Chat",
    quality: "Good enough is fine",
    prefixPercent: 40,
    batchPercent: 0,
  };
}
export function emptyWorkload(id: string): Workload {
  return {
    ...exampleWorkload(id),
    name: "New workload",
    requests: 0,
    inputTokens: 1000,
    outputTokens: 200,
    prefixPercent: 0,
  };
}
