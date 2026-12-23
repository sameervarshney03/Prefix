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

**Hours worked:** 4 hours
**Shipped today:** I built the Supabase PostgreSQL schema with Row Level Security, atomic RPC writes, and a follow-up migration restoring `service_role` read access. I added server-authoritative report creation (`POST /api/reports`), strict privacy allowlisting for public report links (`/report/[publicId]`), and configurable transactional email via Resend or Nodemailer SMTP using shared templates. On the UI side, I added inline lead capture with unchecked optional consents, a **Download image** action reusing the `1200×630` Open Graph PNG endpoint, a default homepage social card, and HTTPS validation for Redis report config, then cleaned up the hero section and refreshed screenshots. I deployed to `https://prefix-iota.vercel.app/` (verified `/` `200`, invalid report `404`, and OG PNG `200`), reconciled the docs, and passed `119` unit tests plus `31` Playwright tests.
**Learned:** I learned the difference between calling a `SECURITY DEFINER` RPC and issuing a direct table `SELECT` in PostgreSQL once privileges are revoked from `public`. I also saw why server-side recalculation and an explicit public allowlist matter: never trusting client totals keeps reports accurate, and replacing free-text workload names with generic labels prevents leaking private details through shared URLs. Wiring Resend and Nodemailer taught me how to handle email failures and uncertain SMTP delivery without losing saved reports, and debugging `next/og` showed how strict Satori is about explicit `display: "flex"` containers and runtime font fetches.
**Stuck on:** Two real runtime bugs slipped past builds and mocked tests. First, reading saved reports returned PostgreSQL `42501` (`permission denied for table reports`) even though report inserts worked via the `SECURITY DEFINER` RPC; adding `202612230002_grant_service_role_select.sql` to grant `SELECT` only to `service_role` fixed it without weakening RLS. Second, the OG image endpoint returned HTTP `500` because a multi-child `<div>` lacked `display: "flex"` and the `≋` glyph triggered a failed `400` font fetch; explicit flex styles and an inline SVG brand mark fixed it. On email testing, Nodemailer Gmail SMTP delivered externally, but the message landed in spam; production inbox deliverability still needs testing.
**Tomorrow:** I'll commit and push the latest changes, verify live `POST` extraction, report saving, email delivery, and social previews in incognito on `https://prefix-iota.vercel.app/`, run mobile Lighthouse checks, record the demo video, and finish the remaining customer conversations and Day 6 notes.

## Day 6 — 2026-12-24

**Hours worked:**
**Shipped today:**
**Learned:**
**Stuck on:**
**Tomorrow:**
