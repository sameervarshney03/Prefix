import { models, type ModelPrice } from "@/features/pricing/catalog";
import { tasks, type Workload } from "@/features/workloads/schema";
import { calculateCost } from "@/lib/calculations/cost";

export type Task = (typeof tasks)[number];
export type Tier = "Frontier" | "Standard" | "Economy";
export type Placement = {
  tier: Tier;
  evidence: string;
  confidence: "low" | "medium";
  justification: string;
  judgment: string;
  minimumCapability: boolean;
};
type Profile = {
  tiers: readonly [Tier, Tier, Tier, Tier, Tier, Tier];
  evidence: string;
  confidence: Placement["confidence"];
  note: string;
  unsuitable?: readonly Task[];
};
const F = "Frontier",
  S = "Standard",
  E = "Economy";
const profiles: Record<string, Profile> = {
  "gpt-6.3-astra": {
    tiers: [F, F, F, F, F, F],
    evidence: "https://developers.openai.com/api/docs/models/compare",
    confidence: "medium",
    note: "High-capability general and reasoning model in the official comparison.",
  },
  "gpt-6.2-sol": {
    tiers: [S, S, S, F, S, F],
    evidence: "https://developers.openai.com/api/docs/models/compare",
    confidence: "low",
    note: "Reasoning-oriented model; code and multi-step work are emphasized.",
  },
  "gpt-6-luna": {
    tiers: [E, S, E, E, E, E],
    evidence: "https://developers.openai.com/api/docs/models/compare",
    confidence: "low",
    note: "Compact model; extraction is relatively structured, while complex work needs validation.",
    unsuitable: ["Agentic / Multi-step"],
  },
  "claude-fable-5-2": {
    tiers: [F, F, F, F, F, F],
    evidence: "https://platform.claude.com/docs/en/models/overview",
    confidence: "medium",
    note: "Top-end Claude model in the official model overview.",
  },
  "claude-opus-5-5": {
    tiers: [F, F, F, F, F, F],
    evidence: "https://platform.claude.com/docs/en/models/overview",
    confidence: "medium",
    note: "High-capability Claude model in the official model overview.",
  },
  "claude-sonnet-5-5": {
    tiers: [S, S, S, F, S, F],
    evidence: "https://platform.claude.com/docs/en/models/overview",
    confidence: "low",
    note: "Broad general model; code and agent workflows are explicitly highlighted by provider.",
  },
  "claude-haiku-5-5": {
    tiers: [E, S, E, E, E, E],
    evidence: "https://platform.claude.com/docs/en/models/overview",
    confidence: "low",
    note: "Fast compact model; structured extraction is a narrower task.",
    unsuitable: ["Agentic / Multi-step"],
  },
  "gemini-4-carbon": {
    tiers: [F, F, F, F, F, F],
    evidence: "https://aistudio.google.com/docs/models/gemini-4-carbon",
    confidence: "medium",
    note: "General flagship model with reasoning and multimodal capabilities.",
  },
  "gemini-4-neon": {
    tiers: [S, S, S, F, S, S],
    evidence: "https://aistudio.google.com/docs/models/gemini-4-neon",
    confidence: "low",
    note: "General model with explicit coding emphasis.",
  },
  "gemini-4-hydrogen": {
    tiers: [E, S, E, E, E, E],
    evidence: "https://aistudio.google.com/docs/models/gemini-4-hydrogen",
    confidence: "low",
    note: "Efficient model; no comparable task benchmark established here.",
    unsuitable: ["Agentic / Multi-step"],
  },
  "mistral-large-4-0": {
    tiers: [S, S, S, S, S, S],
    evidence: "https://docs.mistral.ai/models/mistral-large-4-0",
    confidence: "low",
    note: "General large model; cross-provider frontier status unverified.",
  },
  "mistral-small-4-0-26-03": {
    tiers: [E, S, E, S, E, E],
    evidence: "https://docs.mistral.ai/models/mistral-small-4-0-26-03",
    confidence: "low",
    note: "General small model with code capability described by provider.",
    unsuitable: ["Agentic / Multi-step"],
  },
  "ministral-3-8b-25-12": {
    tiers: [E, E, E, E, E, E],
    evidence: "https://docs.mistral.ai/models/ministral-3-8b-25-12",
    confidence: "low",
    note: "Compact model; complex tasks require workload-level evaluation.",
    unsuitable: ["Agentic / Multi-step"],
  },
  "ministral-3-3b-25-12": {
    tiers: [E, E, E, E, E, E],
    evidence: "https://docs.mistral.ai/models/ministral-3-3b-25-12",
    confidence: "low",
    note: "Compact model; complex tasks require workload-level evaluation.",
    unsuitable: ["Code Generation", "Agentic / Multi-step"],
  },
  "deepseek-v4-pro": {
    tiers: [S, S, S, F, S, F],
    evidence: "https://api-docs.deepseek.com/quick_start/pricing/",
    confidence: "low",
    note: "Pro variant; task performance is not established by the pricing page alone.",
  },
  "deepseek-flash": {
    tiers: [E, S, E, S, E, E],
    evidence: "https://api-docs.deepseek.com/quick_start/pricing/",
    confidence: "low",
    note: "Flash variant; lower confidence for complex multi-step work.",
    unsuitable: ["Agentic / Multi-step"],
  },
  "openai/gpt-oss-120b": {
    tiers: [S, S, S, S, S, S],
    evidence: "https://console.groq.com/docs/models",
    confidence: "low",
    note: "Hosted open-weight general model; task performance on Groq needs direct evaluation.",
  },
  "openai/gpt-oss-20b": {
    tiers: [E, S, E, E, E, E],
    evidence: "https://console.groq.com/docs/models",
    confidence: "low",
    note: "Smaller hosted open-weight model; complex work needs direct evaluation.",
    unsuitable: ["Agentic / Multi-step"],
  },
};
const criteria: Record<Task, string> = {
  Chat: "response quality and instruction following",
  "Classification / Extraction": "structured output and label accuracy",
  Summarisation: "faithfulness and coverage",
  "Code Generation": "functional code quality and repair ability",
  "RAG / Q&A": "grounded answers over retrieved context",
  "Agentic / Multi-step": "planning, tool use and recovery across steps",
};
export const placements: Record<
  string,
  Record<Task, Placement>
> = Object.fromEntries(
  models.map((model) => {
    const profile = profiles[model.id];
    if (!profile) throw new Error(`Missing quality profile: ${model.id}`);
    return [
      model.id,
      Object.fromEntries(
        tasks.map((task, index) => [
          task,
          {
            tier: profile.tiers[index],
            evidence: profile.evidence,
            confidence: profile.confidence,
            justification: `${profile.note} For ${task}, I assess ${criteria[task]}.`,
            judgment:
              "Informed judgment from official model positioning; no cross-provider benchmark score is claimed. Validate with real task samples before switching.",
            minimumCapability: !profile.unsuitable?.includes(task),
          },
        ]),
      ),
    ];
  }),
) as Record<string, Record<Task, Placement>>;

export function contextCompatible(
  model: ModelPrice,
  inputTokens: number,
  outputTokens: number,
): boolean {
  return (
    inputTokens >= 0 &&
    outputTokens >= 0 &&
    inputTokens + outputTokens <= model.contextLimit
  );
}
export function outputCompatible(
  model: ModelPrice,
  outputTokens: number,
): boolean {
  return (
    model.outputLimit !== null &&
    outputTokens >= 0 &&
    outputTokens <= model.outputLimit
  );
}
export function eligibleForTask(model: ModelPrice, task: Task): boolean {
  return placements[model.id]?.[task]?.minimumCapability === true;
}
export function eligibleForQuality(
  model: ModelPrice,
  task: Task,
  quality: Workload["quality"],
): boolean {
  const placement = placements[model.id]?.[task];
  if (!placement?.minimumCapability) return false;
  if (quality === "Must stay frontier") return placement.tier === F;
  if (quality === "Good enough is fine")
    return placement.tier === F || placement.tier === S;
  return true;
}
export function eligibleAlternatives(
  workload: Workload,
): { model: ModelPrice; monthly: number; savings: number }[] {
  const baseline = calculateCost(workload).monthly;
  return models
    .filter(
      (model) =>
        contextCompatible(model, workload.inputTokens, workload.outputTokens) &&
        outputCompatible(model, workload.outputTokens) &&
        eligibleForQuality(model, workload.task, workload.quality),
    )
    .map((model) => ({
      model,
      monthly: calculateCost({
        ...workload,
        provider: model.provider,
        modelId: model.id,
      }).monthly,
    }))
    .map((item) => ({ ...item, savings: baseline - item.monthly }))
    .sort(
      (a, b) => a.monthly - b.monthly || a.model.id.localeCompare(b.model.id),
    );
}
