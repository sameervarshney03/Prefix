export type Provider =
  "OpenAI" | "Anthropic" | "Google Gemini" | "Mistral AI" | "DeepSeek" | "Groq";
export type Rate =
  | { status: "paid"; amount: number }
  | { status: "free" | "unsupported" | "unknown" };
export const paid = (amount: number): Rate => ({ status: "paid", amount });
export const unknown: Rate = { status: "unknown" };
export const unsupported: Rate = { status: "unsupported" };

export interface ModelPrice {
  provider: Provider;
  id: string;
  name: string;
  family: string;
  input: number;
  output: number;
  unit: "USD per million tokens";
  source: string;
  specificationsSource: string;
  checked: string;
  contextLimit: number;
  outputLimit: number | null;
  restrictions: string;
  cache: {
    read: Rate;
    write: Rate;
    storage: Rate;
    extendedWrite?: Rate;
    extendedDuration?: string;
    longRead?: Rate;
    longWrite?: Rate;
    longExtendedWrite?: Rate;
    minimumTokens: number | null;
    duration: string;
    eligibility: string;
  };
  batch: {
    input: Rate;
    output: Rate;
    availability: "available" | "unsupported" | "unknown";
    eligibility: string;
  };
  longContext: {
    inputThreshold: number;
    input: number;
    output: number;
    rule: string;
  } | null;
}

export const catalogVersion = "2026-12-20.1";
export const providers: readonly Provider[] = [
  "OpenAI",
  "Anthropic",
  "Google Gemini",
  "Mistral AI",
  "DeepSeek",
  "Groq",
];
const checked = "2026-12-20";
const unit = "USD per million tokens" as const;
const noCache = {
  read: unknown,
  write: unknown,
  storage: unknown,
  minimumTokens: null,
  duration: "Unknown",
  eligibility: "No verified cache terms for this model.",
};
const noBatch = {
  input: unknown,
  output: unknown,
  availability: "unknown" as const,
  eligibility: "No verified batch price for this model.",
};
const sources: Record<Provider, string> = {
  OpenAI: "https://developers.openai.com/api/docs/pricing",
  Anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  "Google Gemini": "https://aistudio.google.com/docs/pricing",
  "Mistral AI": "https://docs.mistral.ai/inference/pricing",
  DeepSeek: "https://api-docs.deepseek.com/quick_start/pricing/",
  Groq: "https://console.groq.com/docs/models",
};
function model(
  provider: Provider,
  id: string,
  name: string,
  family: string,
  input: number,
  output: number,
  contextLimit: number,
  outputLimit: number | null,
  specificationsSource: string,
  restrictions: string,
  extras: Partial<Pick<ModelPrice, "cache" | "batch" | "longContext">> = {},
): ModelPrice {
  return {
    provider,
    id,
    name,
    family,
    input,
    output,
    contextLimit,
    outputLimit,
    specificationsSource,
    restrictions,
    source: sources[provider],
    checked,
    unit,
    cache: noCache,
    batch: noBatch,
    longContext: null,
    ...extras,
  };
}
const openai = (
  id: string,
  name: string,
  input: number,
  output: number,
  read: number,
) =>
  model(
    "OpenAI",
    id,
    name,
    "GPT-6",
    input,
    output,
    1_050_000,
    128_000,
    "https://developers.openai.com/api/docs/models/compare",
    "Standard text rate up to 272,000 input tokens. Above that threshold, long rates apply to all input and output tokens. Billable reasoning counts as output. Tools and regional premiums excluded.",
    {
      cache: {
        read: paid(read),
        write: paid(input * 1.25),
        extendedWrite: paid(input * 2.5),
        extendedDuration: "12 hours",
        longRead: paid(read * 2),
        longWrite: paid(input * 2.5),
        longExtendedWrite: paid(input * 5),
        storage: unknown,
        minimumTokens: 1024,
        duration: "30 minutes",
        eligibility:
          "Cache-hit reads only, after 1,024 visible input tokens; no assumed hit rate. See https://developers.openai.com/api/docs/guides/prompt-caching.",
      },
      batch: {
        input: paid(input / 2),
        output: paid(output / 2),
        availability: "available",
        eligibility: "Batch API only; short-context rate shown.",
      },
      longContext: {
        inputThreshold: 272_000,
        input: input * 2,
        output: output * 1.5,
        rule: "All request tokens use the long rate when input exceeds 272,000 tokens.",
      },
    },
  );
const anthropic = (
  id: string,
  name: string,
  family: string,
  input: number,
  output: number,
  read: number,
  write: number,
  longContext: ModelPrice["longContext"] = null,
) =>
  model(
    "Anthropic",
    id,
    name,
    family,
    input,
    output,
    1_000_000,
    128_000,
    "https://platform.claude.com/docs/en/models/overview",
    "Global Claude API text rates. Billable thinking counts as output. Tools, residency and negotiated rates excluded.",
    {
      cache: {
        read: paid(read),
        write: paid(write),
        extendedWrite: paid(input * 2),
        extendedDuration: "1 hour",
        ...(longContext
          ? {
              longRead: paid(longContext.input * 0.1),
              longWrite: paid(longContext.input * 1.25),
              longExtendedWrite: paid(longContext.input * 2),
            }
          : {}),
        storage: unsupported,
        minimumTokens: 512,
        duration: "5 minutes",
        eligibility:
          "Explicit cache; minimum 512 tokens. See https://platform.claude.com/docs/en/build-with-claude/prompt-caching.",
      },
      batch: {
        input: paid(input / 2),
        output: paid(output / 2),
        availability: "available",
        eligibility: "Message Batches API only.",
      },
      longContext,
    },
  );
const google = (
  id: string,
  name: string,
  input: number,
  output: number,
  read: number,
) =>
  model(
    "Google Gemini",
    id,
    name,
    "Gemini 4",
    input,
    output,
    1_048_576,
    65_536,
    `https://aistudio.google.com/docs/models/${id}`,
    "Paid-tier text rate. Implicit caching is opportunistic. Long-decode mode and free-tier limits are outside this baseline.",
    {
      cache: {
        read: paid(read),
        write: unsupported,
        storage: unsupported,
        minimumTokens: null,
        duration: "Provider-managed",
        eligibility: "Implicit cache hits only; no guaranteed hit rate.",
      },
      batch: {
        input: paid(input / 2),
        output: paid(output / 2),
        availability: "available",
        eligibility: "Paid-tier asynchronous Batch API only.",
      },
    },
  );
const mistral = (
  id: string,
  name: string,
  family: string,
  input: number,
  output: number,
  contextLimit: number,
  read: Rate,
) =>
  model(
    "Mistral AI",
    id,
    name,
    family,
    input,
    output,
    contextLimit,
    null,
    `https://docs.mistral.ai/models/${id}`,
    "La Plateforme text rate. Maximum output limit was not verified; excluded from alternative recommendations until verified.",
    {
      cache: {
        ...noCache,
        read,
        eligibility:
          read.status === "paid"
            ? "Published cached-input rate; cache hit is not guaranteed."
            : "Cached-input price not published for this model.",
      },
    },
  );
const deepseek = (
  id: string,
  name: string,
  input: number,
  output: number,
  read: number,
) =>
  model(
    "DeepSeek",
    id,
    name,
    "DeepSeek V4.1",
    input,
    output,
    1_000_000,
    384_000,
    sources.DeepSeek,
    "Conservative peak-hour rate. Lower off-peak rates depend on UTC time and Chinese holiday calendar. No off-peak savings in baseline.",
    {
      cache: {
        ...noCache,
        read: paid(read),
        eligibility:
          "Automatic context-cache hits only; no guaranteed hit rate.",
      },
    },
  );
const groq = (id: string, name: string, input: number, output: number) =>
  model(
    "Groq",
    id,
    name,
    "GPT-OSS",
    input,
    output,
    131_072,
    65_536,
    sources.Groq,
    "GroqCloud pay-as-you-go production text rate. Enterprise contact-sales models and negotiated pricing excluded.",
  );

export const models: readonly ModelPrice[] = [
  openai("gpt-6.3-astra", "GPT-6.3 Astra", 8, 40, 0.4),
  openai("gpt-6.2-sol", "GPT-6.2 Sol", 2, 10, 0.1),
  openai("gpt-6-luna", "GPT-6 Luna", 0.1, 0.5, 0.01),
  anthropic(
    "claude-fable-5-2",
    "Claude Fable 5.2",
    "Claude Fable",
    8,
    40,
    0.2,
    10,
  ),
  anthropic("claude-opus-5-5", "Claude Opus 5.5", "Claude Opus", 4, 20, 0.2, 5),
  anthropic(
    "claude-sonnet-5-5",
    "Claude Sonnet 5.5",
    "Claude Sonnet",
    2,
    10,
    0.1,
    2.5,
  ),
  anthropic(
    "claude-haiku-5-5",
    "Claude Haiku 5.5",
    "Claude Haiku",
    0.1,
    0.5,
    0.01,
    0.125,
    {
      inputThreshold: 100_000,
      input: 0.5,
      output: 2.5,
      rule: "All tokens use long rates when prompt input exceeds 100,000 tokens.",
    },
  ),
  google("gemini-4-carbon", "Gemini 4 Carbon", 4, 20, 0.2),
  google("gemini-4-neon", "Gemini 4 Neon", 3, 15, 0.15),
  google("gemini-4-hydrogen", "Gemini 4 Hydrogen", 1.5, 7.5, 0.075),
  mistral(
    "mistral-large-4-0",
    "Mistral Large 4",
    "Mistral Large",
    0.7,
    2.1,
    1_000_000,
    paid(0.07),
  ),
  mistral(
    "mistral-small-4-0-26-03",
    "Mistral Small 4",
    "Mistral Small",
    0.15,
    0.6,
    256_000,
    unknown,
  ),
  mistral(
    "ministral-3-8b-25-12",
    "Ministral 3 8B",
    "Ministral",
    0.15,
    0.15,
    256_000,
    unknown,
  ),
  mistral(
    "ministral-3-3b-25-12",
    "Ministral 3 3B",
    "Ministral",
    0.1,
    0.1,
    256_000,
    unknown,
  ),
  deepseek("deepseek-v4-pro", "DeepSeek V4 Pro", 1.32, 3.96, 0.044),
  deepseek("deepseek-flash", "DeepSeek V4.1 Flash", 0.3, 1.2, 0.006),
  groq("openai/gpt-oss-120b", "GPT-OSS 120B on Groq", 0.33, 0.71),
  groq("openai/gpt-oss-20b", "GPT-OSS 20B on Groq", 0.17, 0.36),
];
export function getModel(id: string): ModelPrice {
  const item = models.find((model) => model.id === id);
  if (!item) throw new Error(`Unsupported model: ${id}`);
  return item;
}
export function getProviderModels(provider: Provider): ModelPrice[] {
  return models.filter((model) => model.provider === provider);
}
export function resolvePricing(model: ModelPrice, inputTokens: number) {
  if (!Number.isFinite(inputTokens) || inputTokens < 0)
    throw new Error("Invalid input token count");
  const long = Boolean(
    model.longContext && inputTokens > model.longContext.inputThreshold,
  );
  return {
    input: long ? model.longContext!.input : model.input,
    output: long ? model.longContext!.output : model.output,
    longContext: long,
  };
}
export function validateCatalog(catalog: readonly ModelPrice[] = models): void {
  const ids = new Set<string>();
  for (const item of catalog) {
    if (!item.id || ids.has(item.id))
      throw new Error(`Duplicate or missing model ID: ${item.id}`);
    ids.add(item.id);
    if (
      !providers.includes(item.provider) ||
      !item.source.startsWith("https://") ||
      !item.specificationsSource.startsWith("https://") ||
      !/^\d{4}-\d{2}-\d{2}$/.test(item.checked)
    )
      throw new Error(`Invalid source metadata: ${item.id}`);
    if (
      ![item.input, item.output].every((n) => Number.isFinite(n) && n >= 0) ||
      item.contextLimit <= 0 ||
      (item.outputLimit !== null && item.outputLimit <= 0)
    )
      throw new Error(`Invalid price or limits: ${item.id}`);
    for (const rate of [
      item.cache.read,
      item.cache.write,
      item.cache.extendedWrite,
      item.cache.longRead,
      item.cache.longWrite,
      item.cache.longExtendedWrite,
      item.cache.storage,
      item.batch.input,
      item.batch.output,
    ]) {
      if (
        rate?.status === "paid" &&
        (!Number.isFinite(rate.amount) || rate.amount < 0)
      )
        throw new Error(`Invalid variant price: ${item.id}`);
    }
    if (
      item.longContext &&
      (item.longContext.inputThreshold <= 0 ||
        item.longContext.inputThreshold >= item.contextLimit ||
        item.longContext.input < 0 ||
        item.longContext.output < 0)
    )
      throw new Error(`Invalid long-context price: ${item.id}`);
    if (
      item.batch.availability === "available" &&
      (item.batch.input.status !== "paid" ||
        item.batch.output.status !== "paid")
    )
      throw new Error(`Missing batch prices: ${item.id}`);
  }
}
validateCatalog();
