# Prefix

Spend less on AI. See exactly how.

I’m building Prefix, a transparent LLM API cost optimizer for developers, engineering leads and founders. It now compares complete model, cache, batch and routing strategies across 18 priced models, then explains the estimated savings in an interactive report. Meterline is a fictional company.

## Why Prefix?

The name Prefix comes from prompt prefix caching, a technique that can reduce LLM inference costs by reusing previously processed prompt content. It reflects the product's broader goal of identifying unnecessary AI expenditure through smarter model selection, caching, batching and routing.

The name is short, developer-friendly and technically relevant to the audience we're building for.

## Quick start

Node.js 22.16+ and npm. No API keys, accounts or environment variables are needed for the manual calculator and deterministic optimization dashboard.

```sh
npm ci
npm run dev
```

Open http://localhost:4317. For production: `npm run build` then `npm run start`.

### Optional: enabling plain-English AI intake

Copy `.env.example` to `.env.local` and leave `AI_INTAKE_ENABLED=false` to run safely without external services. To enable live extraction through `POST /api/intake`, configure all of the following server-only variables:

- `AI_INTAKE_ENABLED=true`
- `GEMINI_API_KEY` — dedicated Google Gemini API key (with provider-side budget alerts)
- `GEMINI_MODEL=gemini-3.5-flash-lite` — verified model ID in `src/lib/ai/config.ts`
- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` — shared Redis store for atomic rate limiting and daily spend reservations
- `RATE_LIMIT_SECRET` — random secret (≥16 chars) for HMAC-SHA256 IP hashing
- `AI_DAILY_BUDGET_USD=4.50` — hard daily cap in USD (cannot exceed `5.00`)
- `TRUSTED_IP_HEADER` — optional outside Vercel (Vercel uses `x-vercel-forwarded-for` automatically)

Live AI fails closed whenever any required variable or Redis is missing/unavailable. Manual entry remains fully functional in every failure state. Never put secrets in `NEXT_PUBLIC_` variables.

Checks: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`. Install the browser with `npx playwright install chromium` first. CI installs its own browser.

Deployment plan: import this repository into Vercel, select Next.js, leave the root directory unchanged and use the npm lockfile. Manual mode requires no environment variables; live AI intake requires the variables above. Verify the deployed site and Lighthouse in Phase 6.

## Status and screenshots

I haven't deployed the app or recorded the demo yet. Deployment is planned for Phase 5 and the demo for Phase 6.

Local production screenshots (real browser captures; not deployment evidence):

![Desktop](docs/screenshots/desktop.png)

![Tablet](docs/screenshots/tablet.png)

![Mobile](docs/screenshots/mobile.png)

![Phase 3 results on desktop](docs/screenshots/phase3-results-desktop.png)

![Phase 3 results on mobile](docs/screenshots/phase3-results-mobile.png)

## How the analysis works

I compare the current setup, pricing levers on the current model, eligible replacements, pricing levers on those replacements, and a split that routes easier requests to another eligible model. For each complete strategy, I calculate its cost and choose the cheapest; ties favor the simpler setup. The savings chart then shows the marginal effect of model switching **or** routing, batch, and caching in that order. I never add savings independently calculated against the original bill.

Cache-hit rate and easy-request share are adjustable assumptions. Cache savings are shown only when verified terms and expected hits cover cold-write costs. The main headline excludes the separate, hypothetical 20% Meterline commitment discount. All figures are list-price estimates, not invoices or guaranteed savings. See [Architecture](ARCHITECTURE.md) and [Tests](TESTS.md) for the formulas and checks.

## Decisions

1. Next.js App Router renders static content on the server; only the calculator and preview need client state. This limits JavaScript while leaving room for server endpoints.
2. A pure TypeScript engine is independent of React. The same validated calculations can later run in report endpoints and unit tests.
3. I keep one typed, dated catalogue for six providers. The UI reads rates and restrictions from it; `npm run docs:pricing` regenerates PRICING_SOURCES.md from the same records. Unknown cache or batch terms do not become fake savings.
4. React Hook Form owns editable drafts; Zod validates at the form, calculation and storage boundaries. Invalid drafts never silently become financial totals.
5. Local storage enables a useful no-account first release. It is device-specific and not a durable backend; reports, consent and public redaction belong in Phase 5.
6. Quality tiers are tentative, task-specific judgments with source links. Context, output limit and minimum capability checks gate the modeled alternatives; real workload evaluation is still needed before switching production traffic.
7. The optimizer enumerates feasible complete strategies, then builds one ordered savings ledger. This prevents model switching, routing, batch and caching from claiming the same dollars twice. The results page stays client-side and serializable for the planned report backend.

## Documentation

[Architecture](ARCHITECTURE.md), [handoff and compliance](PROJECT_CONTEXT.md), [tests](TESTS.md), [price sources](PRICING_SOURCES.md), [model tiers](MODEL_TIERS.md), [build log](BUILD_LOG.md), [AI disclosure](RETRO.md).

No paid services, remote calls or runtime LLM usage are implemented. Do not enter sensitive workload names on shared devices. Valid drafts are stored locally; Reset replaces the draft with a blank workload.
