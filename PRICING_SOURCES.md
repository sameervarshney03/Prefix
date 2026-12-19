# Pricing sources

Snapshot `2026-12-19.1`. All rates are USD per 1M tokens, standard global first-party Claude API. These are two active legacy starter models, not the complete submission-week lineup.

## Anthropic

- Claude Sonnet 4.6 (`claude-sonnet-4-6`): input $3 / output $15 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Claude Haiku 4.5 (`claude-haiku-4-5-20251001`): input $1 / output $5 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19

## Context and model identity

- Sonnet: 1,000,000 combined context tokens; maximum output 128,000. https://platform.claude.com/docs/en/models/sonnet-4-6/overview — checked 2026-12-19.
- Haiku: 200,000 combined context tokens; maximum output 64,000. https://platform.claude.com/docs/en/models/haiku-4-5/overview — checked 2026-12-19.

No cache, batch, residency, tooling or negotiated rates are modeled yet. Billable thinking belongs in output tokens. Taxes are excluded. No provider API is called and account-specific availability is not verified. Prices are a checked snapshot, not a live feed. Refresh status, IDs, rates and restrictions before submission.

## Phase 2 research queue

OpenAI, Anthropic current flagship/mid/small, Google Gemini, Mistral, DeepSeek and hosted open-weight models via Groq or Together. Capture official price, availability, context, token accounting, cache write/read/TTL/minimum size, batch rules, long-context thresholds, regional premiums and incompatible combinations. Version every rate change. Do not infer missing tiers or prices.
