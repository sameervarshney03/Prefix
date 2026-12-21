# Architecture

## Implemented through Phase 3

```mermaid
flowchart LR
  Page[Next.js server page] --> UI[Client workload form]
  UI --> Schema[Zod workload validation]
  Schema --> Engine[Pure baseline cost engine]
  Catalog[Versioned official pricing snapshot] --> Schema
  Catalog --> Engine
  Catalog --> Tiers[Task-specific quality placements]
  Tiers --> Eligibility[Technical and quality eligibility helpers]
  Eligibility --> Optimizer[Deterministic strategy comparison]
  Engine --> Optimizer
  Optimizer --> Results[Interactive results and simulator]
  Engine --> Summary[Monthly and annual presentation]
  Schema --> Store[Versioned localStorage]
  Store --> UI
```

`src/features/workloads` owns domain validation and defaults. `src/features/pricing` owns provider records and provenance. `src/lib/calculations` contains no React or browser imports. `src/lib/storage` decodes untrusted persisted data. Components own presentation; no global store is needed. A maximum of 20 workloads bounds client work. Requests are integer counts up to one billion; average tokens may be fractional. These are product limits, not provider quotas.

The Phase 2 catalogue has 18 current models across OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek and Groq. Each record carries standard rates, rate statuses for cache/batch, context limits, source links, a check date and provider restrictions. `resolvePricing` applies OpenAI and Claude Haiku long-context thresholds to all request tokens when input crosses the model threshold. Cache, batch and off-peak rates remain informational and never enter the baseline. `scripts/generate-pricing-sources.mjs` renders PRICING_SOURCES.md from catalogue data.

`src/features/models/tiers.ts` stores six task placements per model, with source, confidence and an explicit judgment note. Its helpers check task minimum capability, quality requirement, context and known output compatibility, then sort eligible alternatives by monthly cost. The Phase 3 results dashboard displays recommendations based on these helpers. Models with an unverified output limit are excluded from alternatives, while manual baseline estimates remain possible.

React Hook Form owns in-progress values, including transient invalid values. Zod rejects non-finite numbers, invalid percentages, unknown provider/model pairs, excessive output and combined context overflow. Invalid drafts show field errors and suppress aggregate totals. Only valid drafts are persisted. A hydration gate prevents overwriting saved data with server defaults. Corrupt drafts fall back safely; saved rows referencing discontinued models are removed while other valid rows remain. Storage access failures leave a functioning session.

The design uses warm off-white, charcoal and emerald tokens, native controls, system typography, tabular money, visible focus and responsive grids. Motion is restricted to the interactive preview; reduced-motion preferences are respected. Recharts, shadcn, Supabase, Resend and Redis are deferred until needed.

## Phase 3 optimization flow

`src/lib/optimization/engine.ts` is a pure TypeScript module. It validates each structured workload, reads the Phase 2 price catalogue and task eligibility data, then enumerates complete scenarios: unchanged baseline, current model with eligible pricing levers, eligible replacement with and without levers, and an eligible easy-request routing split. It chooses the cheapest complete monthly cost. Equal costs favor baseline, then the simpler strategy, with model ID as a deterministic final tie-breaker. The output is a plain serializable report; React only renders and changes its inputs.

For each traffic segment I calculate standard input and output costs using that model's applicable long-context rates. I then price only user-marked batch-eligible requests, followed by cache reads and writes on the selected model. A cache hit rate is an explicit 60% starting assumption, not a measured fact. The first projected request in each segment is a cold write; subsequent misses also pay the write price. A cache suggestion is used only if the resulting net cost is lower. Claude's [batch documentation](https://platform.claude.com/docs/en/build-with-claude/batch-processing) confirms batch and cache discounts can stack, so the estimator applies both to the Claude batch segment at their combined rates. Cache calculations remain excluded for other providers where the current catalogue lacks terms needed for a reliable net estimate. Long-context batch requests are excluded where only short-context batch rates are recorded.

The ledger is derived from one selected scenario: baseline minus post-model-or-routing cost, then the additional batch reduction, then the additional net cache reduction. Full replacement and partial routing are separate candidates, never additive savings on the same requests. Thus `baseline − (model + routing + batch + cache contributions) = optimized`. Annual technical savings are monthly savings × 12. A hypothetical 20% Meterline commitment applies only to the **remaining optimized expenditure** and is displayed separately. It does not affect the primary headline or the $50/$1,000 experience thresholds.

As a controlled arithmetic example, suppose a synthetic baseline is $1,000/month, a replacement costs $600, batch reduces that to $500, and caching reduces it to $450. The marginal ledger is $400 model + $100 batch + $50 cache = $550/month, or $6,600/year. The separate assumed commitment would save $90 on the remaining $450 and produce a $360 committed scenario. The unit suite checks this example and real catalogue workloads.

Routing's starting easy-request shares are illustrative, not measured: 70% extraction, 50% summarisation, 40% chat, 30% RAG, 20% code and 15% agentic. Structured extraction is easier to split into simple cases than multi-step agent work. The simulator lets users change each share, cache hit rate, repeated prefix, batch eligibility and quality requirement. It calls the same engine as the initial report. Results are invalidated when the original form changes until Analyze is run again.

With one task type and one quality requirement per workload, a full eligible model replacement will often cost less than sending only part of the same traffic to that model. I still calculate and display the best routing split as a separate comparison, since keeping difficult requests on the original model may matter after a real quality evaluation. I do not force routing into the headline merely to show a nonzero routing bar.

With W workloads and M catalogue models, eligibility scans and candidate sorting are O(W × M log M); each candidate costs constant time for up to two traffic segments. W is capped at 20 and M is currently 18. The calculator makes no provider API calls. Savings exclude actual discounts already on the user's invoice, routing operations, retries, tools, taxes, premiums and quality evaluation costs. A multi-agent pipeline run may involve several API requests; users should enter provider usage counts, not assume one run equals one request. Model tiers remain informed judgments and every recommended switch requires representative-prompt evaluation.

## Planned end-to-end flow

Plain-English input -> server rate limit and atomic budget reservation -> bounded structured LLM output -> Zod validation -> editable review with inferred-field markers -> deterministic optimization -> private database report -> redacted public URL and dynamic OG image -> transactional email. The deterministic optimization stage is implemented; the intake and later backend stages are future work.

Only intake may use an LLM. Planned timeout, input/token bounds, per-IP shared rate limits and atomic daily spend reservations must fail closed at $5/day. Provider usage reconciliation must include concurrent requests, failures and retries; an in-process counter is insufficient. Manual entry remains available after timeout or cap exhaustion.

The implemented optimizer produces an ordered cost ledger instead of summing independent baseline-relative claims. Model eligibility and task-specific quality evidence precede any candidate model switch. Provider-specific compatibility and mutually exclusive replacement/routing are encoded in scenario evaluation. Real-task quality validation and measured cache hit rates remain open work.

At 10,000 reports/day: stateless endpoints, indexed Postgres report IDs, shared Redis budgets, idempotent writes/email jobs, cached immutable price versions and public report rendering, explicit retention and observability. Measure demand before adding infrastructure. No scaling or latency results have been measured.
