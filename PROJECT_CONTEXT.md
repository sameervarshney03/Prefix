# Prefix — project handoff

## Product and scope

Prefix: “Spend less on AI. See exactly how.” Free transparent LLM cost optimizer for fictional Meterline. User development window: 19–24 Dec 2026. **Phases 1 and 2 implemented.**

## Stack and structure

Next.js App Router / React / strict TypeScript / Tailwind / Lucide / Motion / React Hook Form / Zod. Vitest, Playwright, ESLint, Prettier, npm lockfile and GitHub Actions. Static landing page with client calculator and preview. `features/workloads` validates; `features/pricing` stores sourced snapshot; `lib/calculations` is pure; `lib/storage` handles versioned drafts.

## Completed

Landing sections and anchor navigation; 18 priced models across six providers; multi-line manual forms with all required fields; add/remove/duplicate/collapse/reset/example; percentage controls; local persistence and corrupt/obsolete-storage recovery; baseline input/output/monthly/annual math including long-context rates; task-specific quality tiers and eligibility helpers; tests and CI config; pricing and tier documentation.

## Decisions and limitations

No runtime AI, backend, recommendations, email, shared reports, deployed URL, measured Lighthouse or analytics. Optimization preferences are saved but do not change baseline spend. Prices are checked snapshots; unknown cache/batch terms do not enter calculations. Quality tiers are informed judgments and need real-task evaluation. System fonts avoid font downloads. No secrets or paid services. Git history records the local work.

## Run

`npm ci`; `npm run dev` (Windows reserves port 3000). Checks: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`. Browser install: `npx playwright install chromium`. Verification on 2026-12-20: 40 unit cases and 8 production browser tests passed; lint, strict typecheck and production build passed. Three Phase 1 screenshots remain under docs/screenshots. Details: TESTS.md.

## Assignment compliance checklist

- [x] Manual multi-line input and persisted valid state.
- [x] Deterministic baseline engine and initial automated tests.
- [x] Root file names and CI workflow created.
- [x] Six current providers, each flagship/mid/small where available; official price provenance. DeepSeek and Groq currently have two applicable models each.
- [x] Sourced per-task quality tiers, with judgment and confidence disclosed.
- [ ] All five levers, correct interaction order, no double-counting test.
- [ ] Results: top three options, lever chart, monthly optimized spend, annual savings.
- [ ] Above $1,000/month savings CTA; below $50/month honest price-drop signup.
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

Phase 3: build an ordered optimization ledger using the eligibility helpers; model switching comes before caching, batch, routing and the explicitly assumed committed-capacity discount. Prevent double-counting, show the top three options and explain every assumption. I will evaluate quality tiers on task samples before treating a switch as safe. I still need to record my Day 2 hours and personal learning in BUILD_LOG.md.
