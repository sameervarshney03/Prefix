# Prefix

Spend less on AI. See exactly how.

I’m building Prefix, a transparent LLM API cost calculator for developers, engineering leads and founders. In Phase 2, I added an 18-model catalogue across six providers, task-specific quality tiers and eligibility checks. The calculator uses these prices for local workload drafts and deterministic baseline costs. Meterline is a fictional company.

## Why Prefix?

The name Prefix comes from prompt prefix caching, a technique that can reduce LLM inference costs by reusing previously processed prompt content. It reflects the product's broader goal of identifying unnecessary AI expenditure through smarter model selection, caching, batching and routing.

The name is short, developer-friendly and technically relevant to the audience we're building for.

## Quick start

Node.js 22.16+ and npm. No API keys, accounts or environment variables are needed for the current calculator.

```sh
npm ci
npm run dev
```

Open http://localhost:4317. For production: `npm run build` then `npm run start`.

Checks: `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`. Install the browser with `npx playwright install chromium` first. CI installs its own browser.

Deployment plan: import this repository into Vercel, select Next.js, leave the root directory unchanged and use the npm lockfile. No environment variables are required. Verify the deployed site and Lighthouse in Phase 6.

## Status and screenshots

I haven't deployed the app or recorded the demo yet. Deployment is planned for Phase 5 and the demo for Phase 6.

Local production screenshots (real browser captures; not deployment evidence):

![Desktop](docs/screenshots/desktop.png)

![Tablet](docs/screenshots/tablet.png)

![Mobile](docs/screenshots/mobile.png)

## Decisions

1. Next.js App Router renders static content on the server; only the calculator and preview need client state. This limits JavaScript while leaving room for server endpoints.
2. A pure TypeScript engine is independent of React. The same validated calculations can later run in report endpoints and unit tests.
3. I keep one typed, dated catalogue for six providers. The UI reads rates and restrictions from it; `npm run docs:pricing` regenerates PRICING_SOURCES.md from the same records. Unknown cache or batch terms do not become fake savings.
4. React Hook Form owns editable drafts; Zod validates at the form, calculation and storage boundaries. Invalid drafts never silently become financial totals.
5. Local storage enables a useful no-account first release. It is device-specific and not a durable backend; reports, consent and public redaction belong in Phase 5.
6. Quality tiers are tentative, task-specific judgments with source links. Context, output limit and minimum capability checks gate later alternatives. Phase 3 will add recommendations and test quality on real workloads.

## Documentation

[Architecture](ARCHITECTURE.md), [handoff and compliance](PROJECT_CONTEXT.md), [tests](TESTS.md), [price sources](PRICING_SOURCES.md), [model tiers](MODEL_TIERS.md), [build log](BUILD_LOG.md), [AI disclosure](RETRO.md).

No paid services, remote calls or runtime LLM usage are implemented. Do not enter sensitive workload names on shared devices. Valid drafts are stored locally; Reset replaces the draft with a blank workload.
