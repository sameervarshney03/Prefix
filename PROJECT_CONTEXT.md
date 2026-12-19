# Prefix — project handoff

## Product and scope

Prefix: “Spend less on AI. See exactly how.” Free transparent LLM cost optimizer for fictional Meterline. User development window: 19–24 Dec 2026. **Only Phase 1 implemented.**

## Stack and structure

Next.js App Router / React / strict TypeScript / Tailwind / Lucide / Motion / React Hook Form / Zod. Vitest, Playwright, ESLint, Prettier, npm lockfile and GitHub Actions. Static landing page with client calculator and preview. `features/workloads` validates; `features/pricing` stores sourced snapshot; `lib/calculations` is pure; `lib/storage` handles versioned drafts.

## Completed

Landing sections and anchor navigation; two verified Anthropic legacy models; multi-line manual forms with all required fields; add/remove/duplicate/collapse/reset/example; percentage controls; local persistence and corrupt-storage recovery; baseline input/output/monthly/annual math; validation; tests and CI config; all required root documentation files scaffolded.

## Decisions and limitations

No runtime AI, backend, recommendations, model tiers, email, shared reports, deployed URL, measured Lighthouse or analytics. Optimization preferences are saved but do not change baseline spend. Prices are checked snapshots. System fonts avoid font downloads. Source-aware data structure anticipates cache/batch/context variants without implementing them. No secrets or paid services. Git history records the local work; no remote push has been made.

## Run

`npm ci`; `npm run dev` (Windows reserves port 3000). Checks: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`. Browser install: `npx playwright install chromium`. Verification: 30 unit cases and 6 browser tests passed; lint, strict typecheck and production build passed. Three screenshots saved under docs/screenshots. Details: TESTS.md.

## Assignment compliance checklist

- [x] Manual multi-line input and persisted valid state (Phase 1 starter catalogue).
- [x] Deterministic baseline engine and initial automated tests.
- [x] Root file names and CI workflow created.
- [ ] Six current providers, each flagship/mid/small where available; official price provenance.
- [ ] Evidence-backed per-task quality tiers.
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

Phase 2 only: research current official pricing/status for all six providers; add model coverage and versioned rules with eligibility constraints; verify cache/batch/context exceptions; create sourced per-task quality tiers and document judgments; test catalogue consistency, thresholds and provider constraints. Do not build recommendations until Phase 3. I'll record my actual hours and reflections and make meaningful commits during the development window.
