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

**Hours worked:** 4 hours
**Shipped today:** I added plain-English workload intake (`Describe your workload` / `Enter manually`), editable review with `Explicit` / `Converted` / `Inferred` / `Missing` provenance badges, a server-only `POST /api/intake` route using a Gemini `gemini-3.5-flash-lite` REST adapter (disabled by default when unconfigured), a strict Zod schema with deterministic shorthand/unit normalization, reusable Upstash Redis Lua rate limiting (5 req / 10 min per HMAC-hashed IP), and an atomic micro-USD daily spend reservation guard (default `$4.50/day`, hard capped at `$5.00/day`). I also updated `.env.example`, the docs, and the automated suite. After fixing a Gemini HTTP `400` schema rejection, adding dev-only diagnostics, deduplicating model warnings, and reconciling assumption/provenance badges, I verified live extraction locally against real Upstash Redis and Gemini.
**Learned:** I learned why keeping LLM extraction separate from deterministic math and catalog checks matters: Gemini can parse messy English, but TypeScript should handle shorthand (`40k`), calendar conversions, and budget enforcement using integer micro-USD instead of floats. I also learned how atomic Redis Lua scripts stop race conditions across concurrent requests, why a provider's structured-output grammar can reject heavily bounded JSON Schemas even when the JSON itself is valid, and why rate-limiting keys should use HMAC-hashed trusted proxy headers instead of raw IPs.
**Stuck on:** The first live browser extraction failed with `502 PROVIDER_UNAVAILABLE` even though Upstash Redis `PING` and a small Gemini request both returned `200`. Checking the full schema showed Gemini was actually returning `400 INVALID_ARGUMENT` because combining `maxLength`, `minItems`/`maxItems`, and `minimum`/`maximum` across 27 fields created too many grammar states, and `provider.ts` was hiding non-401/403 statuses behind `unavailable`. Simplifying the Gemini schema while keeping Zod strict on the server fixed it. I also caught that one Playwright disabled-mode test hit live `/api/intake` once `.env.local` was added, plus duplicate model warnings and occasional `Explicit` badges next to assumption text.
**Tomorrow:** I'll build Day 5's backend lead/report storage, redacted public report URLs, dynamic OG images, email delivery, and Vercel deployment.

## Day 5 — 2026-12-23

**Hours worked:**
**Shipped today:** I built the Supabase PostgreSQL migration (`supabase/migrations/202612230001_prefix_reports.sql`) with RLS and atomic RPC writes, server-only Supabase PostgREST and Resend REST adapters, `POST /api/reports` with server recalculation and idempotency, `GET /api/reports/[publicId]` with a strict privacy allowlist (stripping emails, companies, roles, and free-text workload names), the read-only `/report/[publicId]` page, dynamic `1200×630` Open Graph images, and the inline `SaveReportPanel` inside `ResultsDashboard`. I reused the Redis rate limiter across `reports`, `report-email`, and `report-email-daily` namespaces, added 11 unit tests and 4 Playwright tests, and stopped `results.spec.ts` from overwriting tracked Day 3 screenshots.
**Learned:**
**Stuck on:**
**Tomorrow:** I'll verify custom-domain external email delivery, deploy to Vercel, check mobile Lighthouse scores, record the demo video, and finish the remaining assignment docs.
