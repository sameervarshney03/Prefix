export interface ModelPrice {
  provider: string;
  id: string;
  name: string;
  input: number;
  output: number;
  unit: "USD per million tokens";
  source: string;
  specificationsSource: string;
  checked: string;
  contextLimit: number;
  outputLimit: number;
  restrictions: string;
  // Future price variants must carry their own eligibility rules.
  variants?: {
    kind: "cache-read" | "cache-write" | "batch" | "long-context";
    input: number;
    output: number;
    eligibility: string;
  }[];
}
export const catalogVersion = "2026-12-19.1";
export const models: readonly ModelPrice[] = [
  {
    provider: "Anthropic",
    id: "claude-sonnet-4-6",
    name: "Claude Sonnet 4.6",
    input: 3,
    output: 15,
    contextLimit: 1_000_000,
    outputLimit: 128_000,
    specificationsSource:
      "https://platform.claude.com/docs/en/models/sonnet-4-6/overview",
  },
  {
    provider: "Anthropic",
    id: "claude-haiku-4-5-20251001",
    name: "Claude Haiku 4.5",
    input: 1,
    output: 5,
    contextLimit: 200_000,
    outputLimit: 64_000,
    specificationsSource:
      "https://platform.claude.com/docs/en/models/haiku-4-5/overview",
  },
].map((model) => ({
  ...model,
  unit: "USD per million tokens",
  source: "https://platform.claude.com/docs/en/about-claude/pricing",
  checked: "2026-12-19",
  restrictions:
    "Active legacy model. Standard global Claude API text-token rates only. Excludes tools, taxes, residency premiums, caching, batch and negotiated discounts. Include billable thinking in output tokens.",
}));
export function getModel(id: string) {
  const model = models.find((model) => model.id === id);
  if (!model) throw new Error("Unsupported model");
  return model;
}
