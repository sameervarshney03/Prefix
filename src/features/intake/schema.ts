import { z } from "zod";
import { models, providers, type Provider } from "@/features/pricing/catalog";
import {
  tasks,
  qualities,
  workloadsSchema,
  type Workload,
} from "@/features/workloads/schema";
import type {
  DraftFieldProvenance,
  FieldProvenance,
  ModelMatchStatus,
  ReviewWorkloadDraft,
  VolumeUnit,
} from "./types";

export const EXTRACTION_VERSION = "2026-12-22.1";
export const MAX_INTAKE_DESCRIPTION_LENGTH = 3_000;
export const MAX_WORKLOADS = 20;
export const MAX_REQUESTS_PER_MONTH = 1_000_000_000;
export const MAX_INPUT_TOKENS = 1_000_000;
export const MAX_OUTPUT_TOKENS = 128_000;

export const DAYS_PER_MONTH = 30;
export const WEEKS_PER_MONTH = 52 / 12;
export const MONTHS_PER_YEAR = 12;

export const volumeUnits = [
  "per_day",
  "per_week",
  "per_month",
  "per_year",
  "unknown",
] as const;

export const llmProvenanceValues = ["explicit", "inferred", "missing"] as const;
export const modelMatchStatuses = [
  "matched",
  "ambiguous",
  "unsupported",
  "missing",
] as const;

const finiteNonNegative = z.number().finite().min(0);

const extractedWorkloadSchema = z.strictObject({
  name: z.string().trim().min(1).max(80).nullable(),
  nameProvenance: z.enum(llmProvenanceValues),
  providerMention: z.string().trim().max(80).nullable(),
  provider: z.string().trim().max(80).nullable(),
  providerProvenance: z.enum(llmProvenanceValues),
  modelMention: z.string().trim().max(120).nullable(),
  modelId: z.string().trim().max(120).nullable(),
  modelStatus: z.enum(modelMatchStatuses),
  modelProvenance: z.enum(llmProvenanceValues),
  requestsRaw: z.string().trim().max(60).nullable(),
  requestsValue: finiteNonNegative.max(MAX_REQUESTS_PER_MONTH).nullable(),
  requestsUnit: z.enum(volumeUnits),
  requestsProvenance: z.enum(llmProvenanceValues),
  inputTokens: finiteNonNegative.max(MAX_INPUT_TOKENS).nullable(),
  inputTokensProvenance: z.enum(llmProvenanceValues),
  outputTokens: finiteNonNegative.max(MAX_OUTPUT_TOKENS).nullable(),
  outputTokensProvenance: z.enum(llmProvenanceValues),
  task: z.enum(tasks).nullable(),
  taskProvenance: z.enum(llmProvenanceValues),
  quality: z.enum(qualities).nullable(),
  qualityProvenance: z.enum(llmProvenanceValues),
  prefixPercent: z.number().finite().min(0).max(100).nullable(),
  prefixPercentProvenance: z.enum(llmProvenanceValues),
  batchPercent: z.number().finite().min(0).max(100).nullable(),
  batchPercentProvenance: z.enum(llmProvenanceValues),
  assumptions: z.array(z.string().trim().min(1).max(240)).max(8),
  warnings: z.array(z.string().trim().min(1).max(240)).max(8),
});

export const rawExtractionResponseSchema = z.strictObject({
  workloads: z.array(extractedWorkloadSchema).min(1).max(MAX_WORKLOADS),
  overallAssumptions: z.array(z.string().trim().min(1).max(240)).max(10),
  overallWarnings: z.array(z.string().trim().min(1).max(240)).max(10),
});

export type RawExtractedWorkload = z.infer<typeof extractedWorkloadSchema>;
export type RawExtractionResponse = z.infer<typeof rawExtractionResponseSchema>;

export const intakeRequestSchema = z.strictObject({
  description: z
    .string()
    .trim()
    .min(10, "Describe your workload in at least 10 characters.")
    .max(
      MAX_INTAKE_DESCRIPTION_LENGTH,
      `Description must be ${MAX_INTAKE_DESCRIPTION_LENGTH.toLocaleString("en-US")} characters or fewer.`,
    ),
});

/**
 * Compact JSON Schema sent to Gemini `responseJsonSchema`.
 * Mirrors `rawExtractionResponseSchema` key-for-key with `additionalProperties: false`.
 *
 * Length, array-size, and numeric range bounds (`maxLength`, `minItems`/`maxItems`,
 * `minimum`/`maximum`) are intentionally omitted here because Gemini's constrained-decoding
 * grammar rejects deeply bounded schemas with HTTP 400 ("too many states for serving").
 * ALL strict bounds remain authoritatively enforced server-side by `rawExtractionResponseSchema`.
 */
export const EXTRACTION_RESPONSE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["workloads", "overallAssumptions", "overallWarnings"],
  properties: {
    workloads: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "name",
          "nameProvenance",
          "providerMention",
          "provider",
          "providerProvenance",
          "modelMention",
          "modelId",
          "modelStatus",
          "modelProvenance",
          "requestsRaw",
          "requestsValue",
          "requestsUnit",
          "requestsProvenance",
          "inputTokens",
          "inputTokensProvenance",
          "outputTokens",
          "outputTokensProvenance",
          "task",
          "taskProvenance",
          "quality",
          "qualityProvenance",
          "prefixPercent",
          "prefixPercentProvenance",
          "batchPercent",
          "batchPercentProvenance",
          "assumptions",
          "warnings",
        ],
        properties: {
          name: { type: ["string", "null"] },
          nameProvenance: { type: "string", enum: [...llmProvenanceValues] },
          providerMention: { type: ["string", "null"] },
          provider: { type: ["string", "null"] },
          providerProvenance: {
            type: "string",
            enum: [...llmProvenanceValues],
          },
          modelMention: { type: ["string", "null"] },
          modelId: { type: ["string", "null"] },
          modelStatus: { type: "string", enum: [...modelMatchStatuses] },
          modelProvenance: { type: "string", enum: [...llmProvenanceValues] },
          requestsRaw: { type: ["string", "null"] },
          requestsValue: { type: ["number", "null"] },
          requestsUnit: { type: "string", enum: [...volumeUnits] },
          requestsProvenance: {
            type: "string",
            enum: [...llmProvenanceValues],
          },
          inputTokens: { type: ["number", "null"] },
          inputTokensProvenance: {
            type: "string",
            enum: [...llmProvenanceValues],
          },
          outputTokens: { type: ["number", "null"] },
          outputTokensProvenance: {
            type: "string",
            enum: [...llmProvenanceValues],
          },
          task: { type: ["string", "null"], enum: [...tasks, null] },
          taskProvenance: { type: "string", enum: [...llmProvenanceValues] },
          quality: { type: ["string", "null"], enum: [...qualities, null] },
          qualityProvenance: { type: "string", enum: [...llmProvenanceValues] },
          prefixPercent: { type: ["number", "null"] },
          prefixPercentProvenance: {
            type: "string",
            enum: [...llmProvenanceValues],
          },
          batchPercent: { type: ["number", "null"] },
          batchPercentProvenance: {
            type: "string",
            enum: [...llmProvenanceValues],
          },
          assumptions: {
            type: "array",
            items: { type: "string" },
          },
          warnings: {
            type: "array",
            items: { type: "string" },
          },
        },
      },
    },
    overallAssumptions: {
      type: "array",
      items: { type: "string" },
    },
    overallWarnings: {
      type: "array",
      items: { type: "string" },
    },
  },
} as const;

export function parseNumericShorthand(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/,/g, "");
  const match = cleaned.match(
    /(?:~|about|approx\.?|around)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|m|mil|million|b|bil|billion)?\b/,
  );
  if (!match) return null;
  const base = Number(match[1]);
  if (!Number.isFinite(base) || base < 0) return null;
  const suffix = match[2];
  let multiplier = 1;
  if (suffix === "k" || suffix === "thousand") multiplier = 1_000;
  else if (suffix === "m" || suffix === "mil" || suffix === "million")
    multiplier = 1_000_000;
  else if (suffix === "b" || suffix === "bil" || suffix === "billion")
    multiplier = 1_000_000_000;
  const result = base * multiplier;
  return Number.isFinite(result) ? result : null;
}

export function normalizeMonthlyRequests(
  value: number | null,
  raw: string | null,
  unit: VolumeUnit,
  provenance: (typeof llmProvenanceValues)[number],
): {
  requests: number | null;
  provenance: FieldProvenance;
  assumption?: string;
  warning?: string;
} {
  const parsedFromRaw = raw ? parseNumericShorthand(raw) : null;
  let baseValue = value;
  let usedNormalized = false;

  if (parsedFromRaw !== null) {
    if (value === null || Math.abs(parsedFromRaw - value) > 0.5) {
      baseValue = parsedFromRaw;
      usedNormalized = true;
    } else if (raw && /[kmb]|thousand|million|billion/i.test(raw)) {
      usedNormalized = true;
    }
  }

  if (baseValue === null || !Number.isFinite(baseValue) || baseValue < 0) {
    return {
      requests: null,
      provenance: "missing",
      warning: "Monthly request volume could not be determined.",
    };
  }

  if (unit === "unknown") {
    return {
      requests: null,
      provenance: "missing",
      warning:
        "Volume time unit (daily, weekly, or monthly) is ambiguous. Enter monthly requests.",
    };
  }

  let monthly = baseValue;
  let assumption: string | undefined;
  if (unit === "per_day") {
    monthly = Math.round(baseValue * DAYS_PER_MONTH);
    usedNormalized = true;
    assumption = `Converted ${baseValue.toLocaleString("en-US")}/day to monthly using ${DAYS_PER_MONTH} days/month.`;
  } else if (unit === "per_week") {
    monthly = Math.round(baseValue * WEEKS_PER_MONTH);
    usedNormalized = true;
    assumption = `Converted ${baseValue.toLocaleString("en-US")}/week to monthly using 52/12 weeks/month.`;
  } else if (unit === "per_year") {
    monthly = Math.round(baseValue / MONTHS_PER_YEAR);
    usedNormalized = true;
    assumption = `Converted ${baseValue.toLocaleString("en-US")}/year to monthly using ${MONTHS_PER_YEAR} months/year.`;
  } else {
    monthly = Math.round(baseValue);
  }

  if (
    !Number.isFinite(monthly) ||
    monthly < 0 ||
    monthly > MAX_REQUESTS_PER_MONTH
  ) {
    return {
      requests: null,
      provenance: "missing",
      warning: `Normalized monthly volume exceeds the supported limit (${MAX_REQUESTS_PER_MONTH.toLocaleString("en-US")}).`,
    };
  }

  const finalProvenance: FieldProvenance =
    provenance === "inferred"
      ? "inferred"
      : usedNormalized
        ? "normalized"
        : provenance === "missing"
          ? "missing"
          : "explicit";

  return { requests: monthly, provenance: finalProvenance, assumption };
}

function resolveCatalogProviderAndModel(raw: RawExtractedWorkload): {
  provider: Provider | "";
  modelId: string;
  modelStatus: ModelMatchStatus;
  providerProvenance: FieldProvenance;
  modelProvenance: FieldProvenance;
  warning?: string;
} {
  const knownProvider =
    raw.provider && providers.includes(raw.provider as Provider)
      ? (raw.provider as Provider)
      : "";

  const matchedModel = raw.modelId
    ? models.find((m) => m.id === raw.modelId)
    : undefined;

  // Never silently accept an unknown model ID or mismatched provider/model pair.
  if (raw.modelId && !matchedModel) {
    return {
      provider: knownProvider,
      modelId: "",
      modelStatus: "unsupported",
      providerProvenance: knownProvider ? raw.providerProvenance : "missing",
      modelProvenance: "missing",
      warning: `Model "${raw.modelMention || raw.modelId}" is not in Prefix's verified catalog. Select a supported model.`,
    };
  }

  if (
    matchedModel &&
    knownProvider &&
    matchedModel.provider !== knownProvider
  ) {
    return {
      provider: knownProvider,
      modelId: "",
      modelStatus: "ambiguous",
      providerProvenance: raw.providerProvenance,
      modelProvenance: "missing",
      warning: `Model "${matchedModel.name}" does not belong to ${knownProvider}. Confirm both provider and model.`,
    };
  }

  if (matchedModel) {
    return {
      provider: matchedModel.provider,
      modelId: matchedModel.id,
      modelStatus: raw.modelStatus === "ambiguous" ? "ambiguous" : "matched",
      providerProvenance:
        raw.providerProvenance === "missing"
          ? "normalized"
          : raw.providerProvenance,
      modelProvenance: raw.modelProvenance,
    };
  }

  if (raw.provider && !knownProvider) {
    return {
      provider: "",
      modelId: "",
      modelStatus: "unsupported",
      providerProvenance: "missing",
      modelProvenance: "missing",
      warning: `Provider "${raw.providerMention || raw.provider}" is not currently supported. Choose one of the 6 catalog providers.`,
    };
  }

  if (raw.modelStatus === "ambiguous") {
    return {
      provider: knownProvider,
      modelId: "",
      modelStatus: "ambiguous",
      providerProvenance: knownProvider ? raw.providerProvenance : "missing",
      modelProvenance: "missing",
      warning: raw.modelMention
        ? `Model reference "${raw.modelMention}" is ambiguous. Choose a specific model.`
        : "Model selection is ambiguous. Choose a specific model.",
    };
  }

  if (raw.modelStatus === "unsupported") {
    return {
      provider: knownProvider,
      modelId: "",
      modelStatus: "unsupported",
      providerProvenance: knownProvider ? raw.providerProvenance : "missing",
      modelProvenance: "missing",
      warning: raw.modelMention
        ? `Model "${raw.modelMention}" is not in Prefix's verified catalog. Choose a supported model.`
        : "Mentioned model is not in Prefix's verified catalog.",
    };
  }

  return {
    provider: knownProvider,
    modelId: "",
    modelStatus: "missing",
    providerProvenance: knownProvider ? raw.providerProvenance : "missing",
    modelProvenance: "missing",
    warning: "Model was not specified. Choose a model before analyzing.",
  };
}

function normalizeProvenance(
  value: unknown,
  rawProv: (typeof llmProvenanceValues)[number],
): FieldProvenance {
  if (value === null || value === undefined || value === "") return "missing";
  return rawProv === "missing" ? "inferred" : rawProv;
}

const ASSUMPTION_CUE_PATTERN =
  /\b(assum(?:ed|es|ing)?|infer(?:red|s|ring)?|estimat(?:ed|es|ing)?|default(?:ed|s|ing)?|approximat(?:ed|e|ely)?|typical(?:ly)?|rough(?:ly)?)\b/i;

const PROVENANCE_FIELD_PATTERNS: ReadonlyArray<
  [keyof DraftFieldProvenance, RegExp]
> = [
  ["name", /\b(workload\s+)?name\b|\blabel\b|\btitle\b/i],
  ["provider", /\bprovider\b/i],
  ["modelId", /\bmodel(\s+id|\s+version|\s+selection)?\b/i],
  ["requests", /\b(requests?|volume|traffic|monthly\s+count)\b/i],
  ["inputTokens", /\b(input\s+tokens?|prompt\s+tokens?|tokens?)\b/i],
  [
    "outputTokens",
    /\b(output\s+tokens?|response\s+tokens?|completion\s+tokens?|tokens?)\b/i,
  ],
  ["task", /\btask(\s+type|\s+category)?\b/i],
  ["quality", /\bquality(\s+tier|\s+requirement)?\b/i],
  [
    "prefixPercent",
    /\b(prefix|repeated\s+prefix|system\s+prompt\s+share|cacheable)\b/i,
  ],
  ["batchPercent", /\b(batch|batch-eligible|nightly|async|delay-tolerant)\b/i],
];

/**
 * Prevents contradictory UI badges (e.g. an assumption saying "Assumed 100% batch"
 * next to an "Explicit" badge). Only promotes `explicit` -> `inferred`; never overrides
 * `missing` or `normalized`.
 */
function reconcileProvenanceWithAssumptions(
  provenance: DraftFieldProvenance,
  assumptions: string[],
): DraftFieldProvenance {
  const next = { ...provenance };
  for (const note of assumptions) {
    if (!ASSUMPTION_CUE_PATTERN.test(note)) continue;
    for (const [field, pattern] of PROVENANCE_FIELD_PATTERNS) {
      if (next[field] === "explicit" && pattern.test(note)) {
        next[field] = "inferred";
      }
    }
  }
  return next;
}

const REDUNDANT_MODEL_WARNING_PATTERN =
  /\b(model|modelid|catalog|catalogue|unsupported|not\s+supported|not\s+in\s+(?:the\s+)?(?:prefix|verified|supported)|not\s+specified|unspecified|ambiguous|unknown\s+model|version\s+was\s+not\s+specified)\b/i;

/**
 * Removes redundant LLM-generated model/provider warnings when the server emits
 * an authoritative canonical warning for the same unresolved state, and deduplicates
 * remaining warnings case-insensitively.
 */
function deduplicateWarnings(
  llmWarnings: string[],
  canonicalWarnings: string[],
  modelStatus: ModelMatchStatus,
): string[] {
  const shouldDropRedundantModelWarnings =
    modelStatus === "unsupported" ||
    modelStatus === "ambiguous" ||
    modelStatus === "missing";

  const combined: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (msg: string) => {
    const cleaned = msg.trim();
    if (!cleaned) return;
    const key = cleaned.toLowerCase().replace(/\s+/g, " ");
    if (seen.has(key)) return;
    seen.add(key);
    combined.push(cleaned);
  };

  for (const warning of canonicalWarnings) {
    pushUnique(warning);
  }
  for (const warning of llmWarnings) {
    if (
      shouldDropRedundantModelWarnings &&
      REDUNDANT_MODEL_WARNING_PATTERN.test(warning) &&
      canonicalWarnings.length > 0
    ) {
      continue;
    }
    pushUnique(warning);
  }

  return combined;
}

export function normalizeExtractionResponse(
  rawInput: unknown,
  makeId: (index: number) => string = (index) => `draft-${index + 1}`,
): {
  workloads: ReviewWorkloadDraft[];
  assumptions: string[];
  warnings: string[];
} {
  const parsed = rawExtractionResponseSchema.parse(rawInput);

  const workloads: ReviewWorkloadDraft[] = parsed.workloads.map(
    (item, index) => {
      const assumptions = [...item.assumptions];
      const canonicalWarnings: string[] = [];
      const llmWarnings = [...item.warnings];

      const volume = normalizeMonthlyRequests(
        item.requestsValue,
        item.requestsRaw,
        item.requestsUnit,
        item.requestsProvenance,
      );
      if (volume.assumption) assumptions.push(volume.assumption);
      if (volume.warning) canonicalWarnings.push(volume.warning);

      const resolvedModel = resolveCatalogProviderAndModel(item);
      if (resolvedModel.warning) canonicalWarnings.push(resolvedModel.warning);

      let inputTokens = item.inputTokens;
      let inputTokensProvenance = normalizeProvenance(
        inputTokens,
        item.inputTokensProvenance,
      );
      if (inputTokens !== null && inputTokens < 1) {
        inputTokens = null;
        inputTokensProvenance = "missing";
        canonicalWarnings.push("Input tokens must be at least 1 per request.");
      }

      const outputTokens = item.outputTokens;
      const outputTokensProvenance = normalizeProvenance(
        outputTokens,
        item.outputTokensProvenance,
      );

      if (
        resolvedModel.modelId &&
        inputTokens !== null &&
        outputTokens !== null
      ) {
        const catalogModel = models.find((m) => m.id === resolvedModel.modelId);
        if (catalogModel) {
          if (
            catalogModel.outputLimit !== null &&
            outputTokens > catalogModel.outputLimit
          ) {
            canonicalWarnings.push(
              `Estimated output tokens (${outputTokens.toLocaleString("en-US")}) exceed ${catalogModel.name}'s output limit (${catalogModel.outputLimit.toLocaleString("en-US")}).`,
            );
          }
          if (inputTokens + outputTokens > catalogModel.contextLimit) {
            canonicalWarnings.push(
              `Combined input + output tokens exceed ${catalogModel.name}'s context limit (${catalogModel.contextLimit.toLocaleString("en-US")}).`,
            );
          }
        }
      }

      const name = item.name?.trim() || "";
      const task = item.task ?? "";
      const quality = item.quality ?? "";
      const prefixPercent = item.prefixPercent;
      const batchPercent = item.batchPercent;

      const baseProvenance: DraftFieldProvenance = {
        name: normalizeProvenance(name, item.nameProvenance),
        provider: resolvedModel.providerProvenance,
        modelId: resolvedModel.modelProvenance,
        requests: volume.provenance,
        inputTokens: inputTokensProvenance,
        outputTokens: outputTokensProvenance,
        task: normalizeProvenance(task, item.taskProvenance),
        quality: normalizeProvenance(quality, item.qualityProvenance),
        prefixPercent: normalizeProvenance(
          prefixPercent,
          item.prefixPercentProvenance,
        ),
        batchPercent: normalizeProvenance(
          batchPercent,
          item.batchPercentProvenance,
        ),
      };

      const provenance = reconcileProvenanceWithAssumptions(
        baseProvenance,
        item.assumptions,
      );

      const warnings = deduplicateWarnings(
        llmWarnings,
        canonicalWarnings,
        resolvedModel.modelStatus,
      );

      return {
        id: makeId(index),
        name,
        provider: resolvedModel.provider,
        modelId: resolvedModel.modelId,
        modelMention: item.modelMention,
        modelStatus: resolvedModel.modelStatus,
        requests: volume.requests,
        inputTokens,
        outputTokens,
        task,
        quality,
        prefixPercent,
        batchPercent,
        provenance,
        assumptions: Array.from(new Set(assumptions)),
        warnings,
      };
    },
  );

  return {
    workloads,
    assumptions: Array.from(new Set(parsed.overallAssumptions)),
    warnings: Array.from(new Set(parsed.overallWarnings)),
  };
}

/**
 * Validates that an editable review draft satisfies the canonical `workloadsSchema`
 * before loading it into the calculator for cost calculations.
 */
export function convertReviewDraftsToWorkloads(drafts: ReviewWorkloadDraft[]):
  | { ok: true; workloads: Workload[] }
  | {
      ok: false;
      fieldErrors: Record<number, Record<string, string>>;
      message: string;
    } {
  const candidates = drafts.map((d) => ({
    id: d.id,
    name: d.name,
    provider: d.provider,
    modelId: d.modelId,
    requests: d.requests ?? Number.NaN,
    inputTokens: d.inputTokens ?? Number.NaN,
    outputTokens: d.outputTokens ?? Number.NaN,
    task: d.task,
    quality: d.quality,
    prefixPercent: d.prefixPercent ?? 0,
    batchPercent: d.batchPercent ?? 0,
  }));

  const parsed = workloadsSchema.safeParse(candidates);
  if (parsed.success) {
    return { ok: true, workloads: parsed.data };
  }

  const fieldErrors: Record<number, Record<string, string>> = {};
  for (const issue of parsed.error.issues) {
    const idx = typeof issue.path[0] === "number" ? issue.path[0] : 0;
    const key = typeof issue.path[1] === "string" ? issue.path[1] : "_row";
    if (!fieldErrors[idx]) fieldErrors[idx] = {};
    if (!fieldErrors[idx][key]) {
      fieldErrors[idx][key] = issue.message;
    }
  }

  // Zod skips object-level superRefine when primitive field checks fail (e.g. NaN tokens),
  // so explicitly report missing/invalid provider+model selections alongside numeric errors.
  drafts.forEach((draft, idx) => {
    const validPair = models.some(
      (m) => m.id === draft.modelId && m.provider === draft.provider,
    );
    if (!validPair) {
      if (!fieldErrors[idx]) fieldErrors[idx] = {};
      if (!fieldErrors[idx].modelId) {
        fieldErrors[idx].modelId = "Choose a supported provider and model";
      }
    }
  });

  return {
    ok: false,
    fieldErrors,
    message:
      "Complete the highlighted required fields before loading workloads into the calculator.",
  };
}
