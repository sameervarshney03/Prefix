# Prefix — project handoff

## Product and scope

Prefix: “Spend less on AI. See exactly how.” Free transparent LLM cost optimizer for fictional Meterline. User development window: 19–24 Dec 2026. **Phases 1–3 implemented.**

## Stack and structure

Next.js App Router / React / strict TypeScript / Tailwind / Lucide / Motion / React Hook Form / Zod. Vitest, Playwright, ESLint, Prettier, npm lockfile and GitHub Actions. Static landing page with client calculator and preview. `features/workloads` validates; `features/pricing` stores sourced snapshot; `lib/calculations` is pure; `lib/storage` handles versioned drafts.

## Completed

Landing sections and anchor navigation; 18 priced models across six providers; multi-line manual forms with all required fields; add/remove/duplicate/collapse/reset/example; percentage controls; local persistence and corrupt/obsolete-storage recovery; baseline input/output/monthly/annual math including long-context rates; task-specific quality tiers and eligibility helpers; deterministic complete-strategy optimization; results waterfall, model options and what-if simulator; tests and CI config; pricing and tier documentation.

## Decisions and limitations

No runtime AI, backend, email, shared reports, deployed URL, measured Lighthouse or analytics. The Phase 3 analysis models technical savings but does not make provider API calls or execute model switches. Prices are checked snapshots; unknown cache/batch terms do not enter savings. Quality tiers and hit/routing assumptions need real-task evaluation. The 20% Meterline commitment is hypothetical and shown separately. System fonts avoid font downloads. No secrets or paid services.

## Run

`npm ci`; `npm run dev` (Windows reserves port 3000). Checks: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`, `npm run format:check`. Browser install: `npx playwright install chromium`. Day 3 local verification: 62 unit cases and 17 production browser tests passed; lint, strict typecheck and production build passed. Phase 3 results screenshots are under docs/screenshots. Details: TESTS.md.

## Assignment compliance checklist

- [x] Manual multi-line input and persisted valid state.
- [x] Deterministic baseline engine and initial automated tests.
- [x] Root file names and CI workflow created.
- [x] Six current providers, each flagship/mid/small where available; official price provenance. DeepSeek and Groq currently have two applicable models each.
- [x] Sourced per-task quality tiers, with judgment and confidence disclosed.
- [x] Model, cache, batch, routing and optional committed-capacity scenarios; ordered ledger and no-double-counting tests.
- [x] Results: top three eligible options, lever chart, monthly optimized spend, annual savings and simulator.
- [x] Threshold-based consultation/report/alert messaging, with actions honestly disabled until backend integration.
- [ ] AI extraction, schema validation, inferred markers, user review, failure/manual fallback; at least two LLM validation tests.
- [ ] IP limits, maximum input, hard $5/day spend cap with concurrent-safe storage.
- [ ] Backend lead/report storage, optional company/role/spend, transactional email.
- [ ] Unique public redacted URLs, dynamic OG image and Twitter/X tags.
- [ ] Live deployed URL; mobile Lighthouse >=85 performance, >=90 accessibility/best practices.
- [ ] Public repo, green remote CI, README 3+ screenshots and demo link.
- [ ] Six honest daily build entries; commits on five distinct calendar days; no backdating.
- [ ] RETRO five answers of 150–400 words each; my own reflection.
- [ ] GTM and UNIT_ECONOMICS 300–700 words each; METRICS 200–500.
- [ ] Three real customer conversations, 150–300 words each with required details and 3+ quotes.

## Exact next phase

Phase 4: build bounded plain-English intake through a server endpoint, validate structured output, mark inferred fields for review and preserve a clear manual fallback. Add at least two LLM-output validation tests. Keep the existing deterministic optimizer independent of the LLM. My Day 3 hours and personal learning are recorded in BUILD_LOG.md.
