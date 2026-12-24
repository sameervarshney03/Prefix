# Prefix — project handoff

## Product and scope

Prefix: “Spend less on AI. See exactly how.” Free transparent LLM cost optimizer for fictional Meterline. User development window: 19–24 Dec 2026. **Days 1–6 completed and deployed at `https://prefix-iota.vercel.app/` (demo video uploaded; mobile Lighthouse screenshot added; 1 of 3 full customer interviews completed, with additional outreach documented separately).**

## Stack and structure

Next.js App Router / React / strict TypeScript / Tailwind / Lucide / Motion / React Hook Form / Zod. Vitest, Playwright, ESLint, Prettier, npm lockfile and GitHub Actions. Static landing page with client calculator and preview. `features/workloads` validates; `features/pricing` stores sourced snapshot; `lib/calculations` is pure; `lib/storage` handles versioned drafts.

## Completed

Landing sections and anchor navigation; 18 priced models across six providers; multi-line manual forms with all required fields; add/remove/duplicate/collapse/reset/example; percentage controls; local persistence and corrupt/obsolete-storage recovery; baseline input/output/monthly/annual math including long-context rates; task-specific quality tiers and eligibility helpers; deterministic complete-strategy optimization; results waterfall, model options and what-if simulator; tests and CI config; pricing and tier documentation.

## Decisions and limitations

Live AI intake (`POST /api/intake`), Supabase report persistence (`POST /api/reports`), saved report loading (`/report/[publicId]`), dynamic `1200×630` Open Graph images, downloadable report PNG (`prefix-savings-report.png`), Resend test email (own-account address), and Nodemailer Gmail SMTP external delivery (note: **landed in spam**) were verified locally via `.env.local`. On `2026-12-24`, I manually confirmed the production deployment at `https://prefix-iota.vercel.app/` working in Chrome Incognito, ran a single mobile Lighthouse audit (Performance `99/100`, Accessibility `93/100`, Best Practices `100/100`, SEO `100/100`; may vary across runs), and uploaded the demo video (`https://youtu.be/xpSXjb2rwLg`). Custom-domain email deliverability (SPF/DKIM/DMARC), automatic future price-drop alert emails, and 2 remaining customer conversations remain open. Prices are checked snapshots; `GPT-4o` stays unsupported until verified pricing is added. The 20% Meterline commitment is hypothetical and shown separately. No analytics SDK or live traffic exists yet.

## Run

`npm ci`; `npm run dev` (Windows reserves port 3000). Checks: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`, `npm run format:check`. Browser install: `npx playwright install chromium`. Latest local verification: **119 unit tests** (including 5 real unmocked `ImageResponse` tests, 6 SMTP/Resend adapter tests, and HTTPS/consent checks) and **31 production browser tests** passed; lint, strict typecheck, formatting, and production build passed. Details: TESTS.md.

## Assignment compliance checklist

- [x] Manual multi-line input and persisted valid state.
- [x] Deterministic baseline engine and initial automated tests.
- [x] Root file names and CI workflow created.
- [x] Six current providers, each flagship/mid/small where available; official price provenance. DeepSeek and Groq currently have two applicable models each.
- [x] Sourced per-task quality tiers, with judgment and confidence disclosed.
- [x] Model, cache, batch, routing and optional committed-capacity scenarios; ordered ledger and no-double-counting tests.
- [x] Results: top three eligible options, lever chart, monthly optimized spend, annual savings and simulator.
- [x] Threshold-based consultation/report/alert messaging (wired to inline `SaveReportPanel` on Day 5).
- [x] AI extraction, schema validation, inferred markers, user review, failure/manual fallback; live local Gemini + Redis verification passed, plus 31 Day 4 unit tests and 6 browser tests.
- [x] IP limits, maximum input, hard $5/day spend cap with concurrent-safe atomic Redis Lua storage (verified live locally against Upstash Redis; production `POST` check on Vercel still pending).
- [x] Backend lead/report storage, optional company/role/spend, transactional email (Supabase persistence, Resend own-account delivery, and Nodemailer Gmail SMTP external delivery verified locally; Gmail SMTP landed in spam — custom-domain auth and production email test still pending).
- [x] Unique public redacted URLs, dynamic OG image and Twitter/X tags (verified locally including `1200×630` PNG, plus live `404` and OG PNG `200` on `https://prefix-iota.vercel.app/`; full deployed report link preview check pending).
- [x] Live deployed URL (`https://prefix-iota.vercel.app/`, confirmed working in Chrome Incognito) and mobile Lighthouse audit (`99` perf, `93` a11y, `100` BP, `100` SEO on `2026-12-24`, single run).
- [x] Public repo, green remote CI (`51516065977` on `2825420`), README 8 screenshots (including `lighthouse-mobile.png`), and demo video (`https://youtu.be/xpSXjb2rwLg`).
- [x] Six honest daily build entries (`Dec 19–24`); commits on **6 distinct calendar days** (`Dec 19–24`).
- [x] RETRO five answers of 150–400 words each; my own reflection.
- [x] GTM and UNIT_ECONOMICS 300–700 words each; METRICS 200–500.
- [ ] Three real customer conversations, 150–300 words each with required details and 3+ quotes (1 completed interview with M.P.; 2 anonymous outreach notes and limitations recorded separately without counting them as interviews).

## Exact next phase

Development window complete. Remaining assignment gap: **1 of 3 completed customer interviews** (`CUSTOMER_CONVERSATIONS.md`). Future priorities if continued: additional developer interviews across spend tiers, real workload quality benchmarks, and verified custom-domain email deliverability.
