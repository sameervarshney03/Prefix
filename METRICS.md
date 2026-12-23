# Metrics

No analytics SDK, tracking events, or dashboard are implemented yet. Everything below is the proposed measurement plan for Day 5 and post-launch.

## North Star metric

**Qualified consultation requests submitted from completed cost reports (per week).**

Prefix is an occasional decision tool, not a daily habit product. Teams audit their LLM bill when costs jump or before a pricing review, so daily active users (DAU) would reward repeat tinkering rather than real lead-generation value. A consultation request ties directly to Meterline's funnel (see [UNIT_ECONOMICS.md](UNIT_ECONOMICS.md)), while remaining honest that a request is still an intermediate step, not signed revenue.

"Qualified" means a valid completed report showing at least `$1,000/month` in estimated technical savings (matching the consultation CTA threshold in `src/lib/optimization/engine.ts`) with a work email attached.

## Three supporting input metrics

1. **Report completion rate:** `completed valid analyses / visitors who start entering a workload`. Measures whether users get past token-count friction and form validation.
2. **AI intake confirmation rate:** `confirmed review drafts loaded into calculator / total POST /api/intake 200 responses`. Measures whether Gemini's extracted drafts and provenance badges are actually useful enough to confirm rather than abandon.
3. **High-savings report-to-call conversion:** `consultation requests / completed reports >= $1,000/month savings`. Measures whether the report builds enough trust in the numbers to justify a call.

## Initial instrumentation plan

When server-side event logging is added, log minimal privacy-safe events (no raw plain-English descriptions, no API keys, no raw IPs):

- `intake_requested`, `intake_succeeded`, `intake_failed` (error code only)
- `intake_confirmed` (count of workloads, append vs. replace)
- `report_created` (savings band: `low`/`moderate`/`high`, workload count)
- `cta_submitted` (`consultation`, `save_report`, or `price_alert`)

Client-side funnel events can be deferred until a privacy-friendly tool (or simple Postgres event table) is added.

## Threshold to change direction

After the first **100 completed reports** (or 30 days post-launch, whichever comes first):

- If **high-savings report-to-call conversion is under `2%`** (fewer than 2 calls per 100 eligible reports, half the `4%` model assumption), stop pushing top-of-funnel acquisition and fix trust/clarity first — for example, adding side-by-side prompt quality previews or clearer invoice import.
- If **AI intake confirmation rate is under `40%`**, revisit the extraction prompt, token-estimation defaults, or make manual entry the primary path.
