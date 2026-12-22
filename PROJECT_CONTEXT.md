# Prefix — project handoff

## Product and scope

Prefix: “Spend less on AI. See exactly how.” Free transparent LLM cost optimizer for fictional Meterline. User development window: 19–24 Dec 2026. **Phases 1–4 implemented (live AI awaiting external credentials).**

## Stack and structure

Next.js App Router / React / strict TypeScript / Tailwind / Lucide / Motion / React Hook Form / Zod. Vitest, Playwright, ESLint, Prettier, npm lockfile and GitHub Actions. Static landing page with client calculator and preview. `features/workloads` validates; `features/pricing` stores sourced snapshot; `lib/calculations` is pure; `lib/storage` handles versioned drafts.

## Completed

Landing sections and anchor navigation; 18 priced models across six providers; multi-line manual forms with all required fields; add/remove/duplicate/collapse/reset/example; percentage controls; local persistence and corrupt/obsolete-storage recovery; baseline input/output/monthly/annual math including long-context rates; task-specific quality tiers and eligibility helpers; deterministic complete-strategy optimization; results waterfall, model options and what-if simulator; tests and CI config; pricing and tier documentation.

## Decisions and limitations

Live AI intake (`POST /api/intake`) is implemented but disabled by default (`AI_INTAKE_ENABLED=false`) pending external Gemini/Upstash credentials; no backend database, email, shared reports, deployed URL, measured Lighthouse or analytics exist yet. The Phase 3 analysis models technical savings but does not make provider API calls or execute model switches. Prices are checked snapshots; unknown cache/batch terms do not enter savings. Quality tiers and hit/routing assumptions need real-task evaluation. The 20% Meterline commitment is hypothetical and shown separately. System fonts avoid font downloads. No secrets or paid services are active.

## Run

`npm ci`; `npm run dev` (Windows reserves port 3000). Checks: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`, `npm run format:check`. Browser install: `npx playwright install chromium`. Day 4 local verification: 90 unit cases (28 new Day 4 mocked tests) and 23 production browser tests (6 new Day 4 intake tests) passed; lint, strict typecheck and production build passed. Live Gemini/Redis tests await credentials. Details: TESTS.md.

## Assignment compliance checklist

- [x] Manual multi-line input and persisted valid state.
- [x] Deterministic baseline engine and initial automated tests.
- [x] Root file names and CI workflow created.
- [x] Six current providers, each flagship/mid/small where available; official price provenance. DeepSeek and Groq currently have two applicable models each.
- [x] Sourced per-task quality tiers, with judgment and confidence disclosed.
- [x] Model, cache, batch, routing and optional committed-capacity scenarios; ordered ledger and no-double-counting tests.
- [x] Results: top three eligible options, lever chart, monthly optimized spend, annual savings and simulator.
- [x] Threshold-based consultation/report/alert messaging, with actions honestly disabled until backend integration.
- [x] AI extraction, schema validation, inferred markers, user review, failure/manual fallback; 28 Day 4 unit tests and 6 browser tests (mocked provider/Redis; live credentials not yet configured).
- [x] IP limits, maximum input, hard $5/day spend cap with concurrent-safe atomic Redis Lua storage design (mocked unit tests; real Upstash integration test pending credentials).
- [ ] Backend lead/report storage, optional company/role/spend, transactional email.
- [ ] Unique public redacted URLs, dynamic OG image and Twitter/X tags.
- [ ] Live deployed URL; mobile Lighthouse >=85 performance, >=90 accessibility/best practices.
- [ ] Public repo, green remote CI, README 3+ screenshots and demo link.
- [ ] Six honest daily build entries; commits on five distinct calendar days; no backdating.
- [ ] RETRO five answers of 150–400 words each; my own reflection.
- [ ] GTM and UNIT_ECONOMICS 300–700 words each; METRICS 200–500.
- [ ] Three real customer conversations, 150–300 words each with required details and 3+ quotes.

## Exact next phase

Phase 5: configure external Gemini API + Upstash Redis + `RATE_LIMIT_SECRET` credentials (optional for manual mode, required for live AI intake), build backend lead/report storage (reusing `createRateLimiter` in `src/lib/security/rate-limit.ts`), transactional email, unique redacted public report URLs with dynamic OG image / Twitter tags, and deploy. Verify live AI extraction and real Redis concurrency after configuring credentials.
