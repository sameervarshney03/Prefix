# Model tiers

I use this matrix as a starting hypothesis, not a promise that a cheaper model will pass a real evaluation. I checked the linked documentation on 2026-12-20. I have not run a common benchmark suite across all 18 models, so most placements are **informed judgments** with low confidence. I do not compare provider benchmark claims measured under different settings as if they were equivalent.

## Method

**Frontier** means I would initially consider the model for demanding quality requirements. **Standard** means broadly capable but still subject to application testing. **Economy** means a less proven option appropriate only when task samples show enough quality. These are task-specific labels, not price bands.

For chat, I would test instruction following. For extraction, label accuracy and structured output. For summarisation, faithfulness and coverage. For code, functional tests and repair tasks, ideally with a consistent LiveCodeBench or SWE-bench setup. For RAG, grounded answer correctness with the same retrieved passages. For agentic work, multi-step completion, tool accuracy and recovery, ideally with a consistent BFCL setup. Benchmark versions, prompts, tools, context lengths and scoring differ; I have not mixed their scores into one ranking.

Each cell below inherits the row's evidence link and note. The machine-readable `placements` data records a link, justification, confidence, judgment and minimum capability for every model-task pair. The model pages provide capability context, not cross-provider proof.

| Model                | Chat | Extraction | Summary | Code | RAG | Agentic | Evidence and judgment                                                                                                                                          |
| -------------------- | ---- | ---------- | ------- | ---- | --- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GPT-6.3 Astra        | F    | F          | F       | F    | F   | F       | [OpenAI comparison](https://developers.openai.com/api/docs/models/compare); medium confidence, high-capability general positioning.                            |
| GPT-6.2 Sol          | S    | S          | S       | F    | S   | F       | [OpenAI comparison](https://developers.openai.com/api/docs/models/compare); low confidence, reasoning emphasis informs code and multi-step placement.          |
| GPT-6 Luna           | E    | S          | E       | E    | E   | E*      | [OpenAI comparison](https://developers.openai.com/api/docs/models/compare); low confidence, extraction is narrower; agentic minimum unproven.                  |
| Claude Fable 5.2     | F    | F          | F       | F    | F   | F       | [Claude overview](https://platform.claude.com/docs/en/models/overview); medium confidence, top-end general positioning.                                        |
| Claude Opus 5.5      | F    | F          | F       | F    | F   | F       | [Claude overview](https://platform.claude.com/docs/en/models/overview); medium confidence, high-capability general positioning.                                |
| Claude Sonnet 5.5    | S    | S          | S       | F    | S   | F       | [Claude overview](https://platform.claude.com/docs/en/models/overview); low confidence, code and agent emphasis.                                               |
| Claude Haiku 5.5     | E    | S          | E       | E    | E   | E*      | [Claude overview](https://platform.claude.com/docs/en/models/overview); low confidence, compact model; agentic minimum unproven.                               |
| Gemini 4 Carbon      | F    | F          | F       | F    | F   | F       | [Carbon model](https://aistudio.google.com/docs/models/gemini-4-carbon); medium confidence, flagship general positioning.                                      |
| Gemini 4 Neon        | S    | S          | S       | F    | S   | S       | [Neon model](https://aistudio.google.com/docs/models/gemini-4-neon); low confidence, coding emphasis.                                                          |
| Gemini 4 Hydrogen    | E    | S          | E       | E    | E   | E*      | [Hydrogen model](https://aistudio.google.com/docs/models/gemini-4-hydrogen); low confidence, efficiency focus; agentic minimum unproven.                       |
| Mistral Large 4      | S    | S          | S       | S    | S   | S       | [Mistral Large](https://docs.mistral.ai/models/mistral-large-4-0); low confidence, cross-provider frontier status unverified.                                  |
| Mistral Small 4      | E    | S          | E       | S    | E   | E*      | [Mistral Small](https://docs.mistral.ai/models/mistral-small-4-0-26-03); low confidence, coding capability described; agentic minimum unproven.                |
| Ministral 3 8B       | E    | E          | E       | E    | E   | E*      | [Ministral 8B](https://docs.mistral.ai/models/ministral-3-8b-25-12); low confidence, compact model; agentic minimum unproven.                                  |
| Ministral 3 3B       | E    | E          | E       | E*   | E   | E*      | [Ministral 3B](https://docs.mistral.ai/models/ministral-3-3b-25-12); low confidence, coding and agentic minimum unproven.                                      |
| DeepSeek V4 Pro      | S    | S          | S       | F    | S   | F       | [DeepSeek model list](https://api-docs.deepseek.com/quick_start/pricing/); low confidence, weak evidence: code and agent placements need direct testing.       |
| DeepSeek V4.1 Flash  | E    | S          | E       | S    | E   | E*      | [DeepSeek model list](https://api-docs.deepseek.com/quick_start/pricing/); low confidence, weak evidence: code needs direct testing; agentic minimum unproven. |
| GPT-OSS 120B on Groq | S    | S          | S       | S    | S   | S       | [Groq model list](https://console.groq.com/docs/models); low confidence, hosted capability needs task evaluation.                                              |
| GPT-OSS 20B on Groq  | E    | S          | E       | E    | E   | E*      | [Groq model list](https://console.groq.com/docs/models); low confidence, compact hosted model; agentic minimum unproven.                                       |

F = Frontier, S = Standard, E = Economy. An asterisk means minimum capability is **unproven**, so that pair is excluded even for “Cheapest that works.” This is a conservative product rule, not a claim that the model cannot do the task. Mistral alternatives are excluded until I verify their maximum output limits.

## Catalog coverage and exclusions

All six required providers are represented with official pricing checked on `2026-12-20`:

- **OpenAI (3 models):** flagship (`gpt-6.3-astra`), mid (`gpt-6.2-sol`), small (`gpt-6-luna`).
- **Anthropic (4 models):** flagship (`claude-fable-5-2`, `claude-opus-5-5`), mid (`claude-sonnet-5-5`), small (`claude-haiku-5-5`).
- **Google Gemini (3 models):** flagship (`gemini-4-carbon`), mid (`gemini-4-neon`), small (`gemini-4-hydrogen`).
- **Mistral AI (4 models):** `mistral-large-4-0`, `mistral-small-4-0-26-03`, `ministral-3-8b-25-12`, `ministral-3-3b-25-12` (available for manual baselines; excluded from optimization recommendations because maximum output limits weren't verified).
- **DeepSeek (2 models):** `deepseek-v4-pro` and `deepseek-flash` (only two current applicable pay-as-you-go text models verified in this snapshot).
- **Groq (2 models):** `openai/gpt-oss-120b` and `openai/gpt-oss-20b` (only two current production pay-as-you-go models verified; enterprise contact-sales models excluded).

### Why `GPT-4o` is marked unsupported

During live intake testing, `GPT-4o` was flagged as unsupported and cleared for manual selection. That's intentional: the verified `2026-12-20` OpenAI catalog in `src/features/pricing/catalog.ts` contains only `gpt-6.3-astra`, `gpt-6.2-sol`, and `gpt-6-luna`. Prefix refuses to invent unverified prices or silently substitute another model, so any mention of `GPT-4o` stays unresolved until verified official pricing is added.

## Eligibility

“Must stay frontier” allows only Frontier models for the selected task. “Good enough is fine” allows Frontier and Standard. “Cheapest that works” includes every tier that passes the minimum capability flag, context window and known output limit. I sort eligible alternatives by monthly cost; Phase 2 does not apply recommendations. In Phase 3, a switch with zero or negative savings should not be shown as a saving; the baseline remains available.

I would retest these tentative tiers with the user's prompts, quality rubric and pass threshold. Model revisions and independent benchmark results may change them. I have not fabricated scores or used model size or price as direct quality measures.
