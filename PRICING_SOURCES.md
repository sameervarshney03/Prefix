# Pricing sources

I checked this catalogue on 2026-12-20. Version: `2026-12-20.1`. Rates are USD per 1M text tokens. This is a snapshot, so I will recheck prices before submission or a real purchasing decision.

## OpenAI

- GPT-6.3 Astra (`gpt-6.3-astra`): input $8 / output $40 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
  - Family: GPT-6. Context: 1,050,000; maximum output: 128,000. [Specifications](https://developers.openai.com/api/docs/models/compare).
  - Cache read: $0.4; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Provider-managed. Cache-hit reads only; no assumed hit rate.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Long context: input $16 / output $60 per 1M tokens above 272,000 input tokens. All request tokens use the long rate when input exceeds 272,000 tokens.
  - Restrictions: Standard text rate up to 272,000 input tokens. Above that threshold, long rates apply to all input and output tokens. Billable reasoning counts as output. Tools and regional premiums excluded.
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2 / output $10 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
  - Family: GPT-6. Context: 1,050,000; maximum output: 128,000. [Specifications](https://developers.openai.com/api/docs/models/compare).
  - Cache read: $0.1; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Provider-managed. Cache-hit reads only; no assumed hit rate.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Long context: input $4 / output $15 per 1M tokens above 272,000 input tokens. All request tokens use the long rate when input exceeds 272,000 tokens.
  - Restrictions: Standard text rate up to 272,000 input tokens. Above that threshold, long rates apply to all input and output tokens. Billable reasoning counts as output. Tools and regional premiums excluded.
- GPT-6 Luna (`gpt-6-luna`): input $0.1 / output $0.5 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-20
  - Family: GPT-6. Context: 1,050,000; maximum output: 128,000. [Specifications](https://developers.openai.com/api/docs/models/compare).
  - Cache read: $0.01; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Provider-managed. Cache-hit reads only; no assumed hit rate.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Long context: input $0.2 / output $0.75 per 1M tokens above 272,000 input tokens. All request tokens use the long rate when input exceeds 272,000 tokens.
  - Restrictions: Standard text rate up to 272,000 input tokens. Above that threshold, long rates apply to all input and output tokens. Billable reasoning counts as output. Tools and regional premiums excluded.

## Anthropic

- Claude Fable 5.2 (`claude-fable-5-2`): input $8 / output $40 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-20
  - Family: Claude Fable. Context: 1,000,000; maximum output: 128,000. [Specifications](https://platform.claude.com/docs/en/models/overview).
  - Cache read: $0.8; cache write: $10; cache storage: unsupported per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: 5 minutes. Explicit cache. Minimum cacheable length varies by model and request mode; verify before using savings.
  - Batch input: $4; batch output: $20 per 1M tokens; availability: available. Message Batches API only.
  - Restrictions: Global Claude API text rates. Billable thinking counts as output. Tools, residency and negotiated rates excluded.
- Claude Opus 5.5 (`claude-opus-5-5`): input $4 / output $20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-20
  - Family: Claude Opus. Context: 1,000,000; maximum output: 128,000. [Specifications](https://platform.claude.com/docs/en/models/overview).
  - Cache read: $0.4; cache write: $5; cache storage: unsupported per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: 5 minutes. Explicit cache. Minimum cacheable length varies by model and request mode; verify before using savings.
  - Batch input: $2; batch output: $10 per 1M tokens; availability: available. Message Batches API only.
  - Restrictions: Global Claude API text rates. Billable thinking counts as output. Tools, residency and negotiated rates excluded.
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2 / output $10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-20
  - Family: Claude Sonnet. Context: 1,000,000; maximum output: 128,000. [Specifications](https://platform.claude.com/docs/en/models/overview).
  - Cache read: $0.2; cache write: $2.5; cache storage: unsupported per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: 5 minutes. Explicit cache. Minimum cacheable length varies by model and request mode; verify before using savings.
  - Batch input: $1; batch output: $5 per 1M tokens; availability: available. Message Batches API only.
  - Restrictions: Global Claude API text rates. Billable thinking counts as output. Tools, residency and negotiated rates excluded.
- Claude Haiku 5.5 (`claude-haiku-5-5`): input $0.1 / output $0.5 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-20
  - Family: Claude Haiku. Context: 1,000,000; maximum output: 128,000. [Specifications](https://platform.claude.com/docs/en/models/overview).
  - Cache read: $0.01; cache write: $0.125; cache storage: unsupported per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: 5 minutes. Explicit cache. Minimum cacheable length varies by model and request mode; verify before using savings.
  - Batch input: $0.05; batch output: $0.25 per 1M tokens; availability: available. Message Batches API only.
  - Long context: input $0.5 / output $2.5 per 1M tokens above 100,000 input tokens. All tokens use long rates when prompt input exceeds 100,000 tokens.
  - Restrictions: Global Claude API text rates. Billable thinking counts as output. Tools, residency and negotiated rates excluded.

## Google Gemini

- Gemini 4 Carbon (`gemini-4-carbon`): input $4 / output $20 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-20
  - Family: Gemini 4. Context: 1,048,576; maximum output: 65,536. [Specifications](https://aistudio.google.com/docs/models/gemini-4-carbon).
  - Cache read: $0.2; cache write: unsupported; cache storage: unsupported per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Provider-managed. Implicit cache hits only; no guaranteed hit rate.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: Paid-tier text rate. Implicit caching is opportunistic. Long-decode mode and free-tier limits are outside this baseline.
- Gemini 4 Neon (`gemini-4-neon`): input $3 / output $15 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-20
  - Family: Gemini 4. Context: 1,048,576; maximum output: 65,536. [Specifications](https://aistudio.google.com/docs/models/gemini-4-neon).
  - Cache read: $0.15; cache write: unsupported; cache storage: unsupported per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Provider-managed. Implicit cache hits only; no guaranteed hit rate.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: Paid-tier text rate. Implicit caching is opportunistic. Long-decode mode and free-tier limits are outside this baseline.
- Gemini 4 Hydrogen (`gemini-4-hydrogen`): input $1.5 / output $7.5 per 1M tokens — https://aistudio.google.com/docs/pricing — checked 2026-12-20
  - Family: Gemini 4. Context: 1,048,576; maximum output: 65,536. [Specifications](https://aistudio.google.com/docs/models/gemini-4-hydrogen).
  - Cache read: $0.075; cache write: unsupported; cache storage: unsupported per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Provider-managed. Implicit cache hits only; no guaranteed hit rate.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: Paid-tier text rate. Implicit caching is opportunistic. Long-decode mode and free-tier limits are outside this baseline.

## Mistral AI

- Mistral Large 4 (`mistral-large-4-0`): input $0.7 / output $2.1 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-20
  - Family: Mistral Large. Context: 1,000,000; maximum output: unknown. [Specifications](https://docs.mistral.ai/models/mistral-large-4-0).
  - Cache read: $0.07; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Unknown. Published cached-input rate; cache hit is not guaranteed.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: La Plateforme text rate. Maximum output limit was not verified; excluded from alternative recommendations until verified.
- Mistral Small 4 (`mistral-small-4-0-26-03`): input $0.15 / output $0.6 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-20
  - Family: Mistral Small. Context: 256,000; maximum output: unknown. [Specifications](https://docs.mistral.ai/models/mistral-small-4-0-26-03).
  - Cache read: unknown; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Unknown. Cached-input price not published for this model.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: La Plateforme text rate. Maximum output limit was not verified; excluded from alternative recommendations until verified.
- Ministral 3 8B (`ministral-3-8b-25-12`): input $0.15 / output $0.15 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-20
  - Family: Ministral. Context: 256,000; maximum output: unknown. [Specifications](https://docs.mistral.ai/models/ministral-3-8b-25-12).
  - Cache read: unknown; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Unknown. Cached-input price not published for this model.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: La Plateforme text rate. Maximum output limit was not verified; excluded from alternative recommendations until verified.
- Ministral 3 3B (`ministral-3-3b-25-12`): input $0.1 / output $0.1 per 1M tokens — https://docs.mistral.ai/inference/pricing — checked 2026-12-20
  - Family: Ministral. Context: 256,000; maximum output: unknown. [Specifications](https://docs.mistral.ai/models/ministral-3-3b-25-12).
  - Cache read: unknown; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Unknown. Cached-input price not published for this model.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: La Plateforme text rate. Maximum output limit was not verified; excluded from alternative recommendations until verified.

## DeepSeek

- DeepSeek V4 Pro (`deepseek-v4-pro`): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-20
  - Family: DeepSeek V4.1. Context: 1,000,000; maximum output: 384,000. [Specifications](https://api-docs.deepseek.com/quick_start/pricing/).
  - Cache read: $0.044; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Unknown. Automatic context-cache hits only; no guaranteed hit rate.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: Conservative peak-hour rate. Lower off-peak rates depend on UTC time and Chinese holiday calendar. No off-peak savings in baseline.
- DeepSeek V4.1 Flash (`deepseek-flash`): input $0.3 / output $1.2 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing/ — checked 2026-12-20
  - Family: DeepSeek V4.1. Context: 1,000,000; maximum output: 384,000. [Specifications](https://api-docs.deepseek.com/quick_start/pricing/).
  - Cache read: $0.006; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Unknown. Automatic context-cache hits only; no guaranteed hit rate.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: Conservative peak-hour rate. Lower off-peak rates depend on UTC time and Chinese holiday calendar. No off-peak savings in baseline.

## Groq

- GPT-OSS 120B on Groq (`openai/gpt-oss-120b`): input $0.33 / output $0.71 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-20
  - Family: GPT-OSS. Context: 131,072; maximum output: 65,536. [Specifications](https://console.groq.com/docs/models).
  - Cache read: unknown; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Unknown. No verified cache terms for this model.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: GroqCloud pay-as-you-go production text rate. Enterprise contact-sales models and negotiated pricing excluded.
- GPT-OSS 20B on Groq (`openai/gpt-oss-20b`): input $0.17 / output $0.36 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-20
  - Family: GPT-OSS. Context: 131,072; maximum output: 65,536. [Specifications](https://console.groq.com/docs/models).
  - Cache read: unknown; cache write: unknown; cache storage: unknown per 1M tokens where applicable. Minimum cacheable tokens: unknown. Duration: Unknown. No verified cache terms for this model.
  - Batch input: unknown; batch output: unknown per 1M tokens; availability: unknown. No verified batch price for this model.
  - Restrictions: GroqCloud pay-as-you-go production text rate. Enterprise contact-sales models and negotiated pricing excluded.

## How I use these rates

The baseline uses paid synchronous input and output prices, with long-context rules when applicable. It does not assume cache hits, batch eligibility, off-peak timing, free quotas, or negotiated discounts. Unknown and unsupported are separate states, not $0. Pricing and technical limits come from the TypeScript catalogue; this document is generated from that same file.

DeepSeek publishes lower off-peak rates, but the baseline uses its peak rate because a monthly workload does not specify request timing. Mistral output limits were not verified; those models are available for a manual baseline but excluded from alternative eligibility until I can confirm the limit. Groq has only two current pay-as-you-go general models in this snapshot. Google’s implicit cache discounts are not guaranteed. Minimum cache length is left unknown where model-specific rules were not verified.
