## Day 1 — 2026-12-19

**Hours worked:** 2
**Shipped today:** I built the Phase 1 foundation with Codex: the landing page, workload builder, local draft storage, baseline cost engine, starter pricing catalogue, tests and CI configuration. The app runs locally; I haven't deployed it yet.
**Learned:** I learned how localStorage keeps my form data after a page refresh. I also understood why we check inputs to prevent invalid calculations, and why keeping the cost calculation code separate from the UI makes it easier to test and reuse.
**Stuck on:** Browser tests exposed a Tailwind class-name collision that hid the workload toggle. Renaming the class fixed it. Windows also reserved port 3000, so the app now uses port 4317.
**Tomorrow:** I'll research current models across all six providers, document their pricing constraints and build evidence-backed quality tiers.

## Day 2 — 2026-12-20

**Hours worked:** 1.30 hours
**Shipped today:** I added a dated 18-model catalogue for six providers, long-context pricing rules, task-specific quality tiers, eligibility helpers and calculator integration. I generated pricing notes from the catalogue and added unit and browser coverage for provider switching and old saved models.
**Learned:** I learned that comparing LLMs based on token prices alone can lead to misleading recommendations. Context window limits, long-context pricing, task-specific capabilities and provider restrictions all affect whether a cheaper model is actually suitable. I also understood why maintaining a centralized pricing catalogue and generating documentation from it helps prevent inconsistencies.
**Stuck on:** The browser suite initially attached to an old development server on the same port. I gave Playwright a dedicated production port and reran it against the current build.
**Tomorrow:** I'll start Phase 3's ordered savings calculations and test model choices on representative prompts.

## Day 3 — 2026-12-21

**Hours worked:** 5 hours
**Shipped today:** I built the deterministic optimization engine, ordered savings ledger, interactive results page and what-if controls. I added tests for caching, batch, routing, model eligibility, double-counting and responsive results.
**Learned:** I learned that calculating optimization savings independently can produce misleading results because multiple strategies may affect the same expenditure. Comparing complete scenarios and calculating marginal savings prevents double-counting. I also understood how cache write costs, cache hit rates and model eligibility influence actual savings. Customer feedback helped me recognize that preserving output quality is just as important as reducing expenditure.
**Stuck on:** Browser screenshot review showed that zero-value chart steps looked like tiny savings. I removed those bars and made the zero amounts explicit. I also made the report refresh when the workload form changes.
**Tomorrow:** I'll prepare Phase 4's plain-English intake, validation and manual fallback while keeping the cost engine deterministic.

## Day 4 — 2026-12-22

**Hours worked:** _[Fill in your actual hours]_
**Shipped today:** Added plain-English workload intake (`Describe your workload` / `Enter manually`), editable review with `Explicit` / `Converted` / `Inferred` / `Missing` provenance badges, server-only `POST /api/intake` route with a Gemini `gemini-3.5-flash-lite` REST adapter (disabled by default until credentials are added), strict Zod schema + deterministic shorthand/unit normalization, reusable Upstash Redis Lua rate limiting (5 req / 10 min per HMAC-hashed IP), atomic micro-USD daily spend reservation guard (default `$4.50/day`, hard capped at `$5.00/day`), `.env.example`, documentation (`PROMPTS.md`, `ARCHITECTURE.md`, `TESTS.md`, `README.md`, `DEVLOG.md`, `PROJECT_CONTEXT.md`), and mocked unit + Playwright tests (90 unit tests and 23 browser tests passing locally). Live Gemini and Upstash Redis integration await external credentials.
**Learned:** _[Fill in what you learned today]_
**Stuck on:** _[Fill in what blocked or surprised you today]_
**Tomorrow:** Configure external credentials to test live AI extraction, then build Day 5 backend lead/report storage, redacted public URLs, dynamic OG images, email delivery, and deployment.
