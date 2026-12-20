import { writeFileSync } from "node:fs";
import {
  models,
  providers,
  catalogVersion,
} from "../src/features/pricing/catalog.ts";

const rate = (value) =>
  value.status === "paid" ? `$${value.amount}` : value.status;
const lines = [
  "# Pricing sources",
  "",
  `I checked this catalogue on 2026-12-20. Version: \`${catalogVersion}\`. Rates are USD per 1M text tokens. This is a snapshot, so I will recheck prices before submission or a real purchasing decision.`,
  "",
];
for (const provider of providers) {
  lines.push(`## ${provider}`, "");
  for (const model of models.filter((item) => item.provider === provider)) {
    lines.push(
      `- ${model.name} (\`${model.id}\`): input $${model.input} / output $${model.output} per 1M tokens — ${model.source} — checked ${model.checked}`,
    );
    lines.push(
      `  - Family: ${model.family}. Context: ${model.contextLimit.toLocaleString("en-US")}; maximum output: ${model.outputLimit === null ? "unknown" : model.outputLimit.toLocaleString("en-US")}. [Specifications](${model.specificationsSource}).`,
    );
    lines.push(
      `  - Cache read: ${rate(model.cache.read)}; cache write: ${rate(model.cache.write)}; cache storage: ${rate(model.cache.storage)} per 1M tokens where applicable. Minimum cacheable tokens: ${model.cache.minimumTokens ?? "unknown"}. Duration: ${model.cache.duration}. ${model.cache.eligibility}`,
    );
    if (model.cache.extendedWrite)
      lines.push(
        `  - Extended cache write: ${rate(model.cache.extendedWrite)} per 1M tokens; duration: ${model.cache.extendedDuration}.`,
      );
    if (model.cache.longRead)
      lines.push(
        `  - Long-context cache rates: read ${rate(model.cache.longRead)}, ${model.cache.duration} write ${rate(model.cache.longWrite)}, ${model.cache.extendedDuration} write ${rate(model.cache.longExtendedWrite)} per 1M tokens when the long-context threshold is crossed.`,
      );
    lines.push(
      `  - Batch input: ${rate(model.batch.input)}; batch output: ${rate(model.batch.output)} per 1M tokens; availability: ${model.batch.availability}. ${model.batch.eligibility}`,
    );
    if (model.longContext)
      lines.push(
        `  - Long context: input $${model.longContext.input} / output $${model.longContext.output} per 1M tokens above ${model.longContext.inputThreshold.toLocaleString("en-US")} input tokens. ${model.longContext.rule}`,
      );
    lines.push(`  - Restrictions: ${model.restrictions}`);
  }
  lines.push("");
}
lines.push(
  "## How I use these rates",
  "",
  "The baseline uses paid synchronous input and output prices, with long-context rules when applicable. It does not assume cache hits, batch eligibility, off-peak timing, free quotas, or negotiated discounts. Unknown and unsupported are separate states, not $0. Pricing and technical limits come from the TypeScript catalogue; this document is generated from that same file.",
  "",
  "DeepSeek publishes lower off-peak rates, but the baseline uses its peak rate because a monthly workload does not specify request timing. Mistral output limits were not verified; those models are available for a manual baseline but excluded from alternative eligibility until I can confirm the limit. Groq has only two current pay-as-you-go general models in this snapshot. Google’s implicit cache discounts are not guaranteed. Google has announced a Gemini 4 caching price change for 2027-01-12, so these cache terms must be refreshed then. Minimum cache length is left unknown where model-specific rules were not verified.",
  "",
);
writeFileSync(
  new URL("../PRICING_SOURCES.md", import.meta.url),
  lines.join("\n"),
);
