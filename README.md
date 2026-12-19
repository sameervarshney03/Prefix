# Prefix

Spend less on AI. See exactly how.

I’m building Prefix, a transparent LLM API cost calculator for developers, engineering leads and founders. In Phase 1, I built local workload drafts and deterministic baseline costs for the Meterline assignment; Meterline is a fictional company.

## Quick start

Node.js 22.16+ and npm. No API keys, accounts or environment variables are needed in Phase 1.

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
3. A small official-price snapshot is more defensible than an unverified broad catalogue. Two active legacy Anthropic models are included; full current coverage comes next.
4. React Hook Form owns editable drafts; Zod validates at the form, calculation and storage boundaries. Invalid drafts never silently become financial totals.
5. Local storage enables a useful no-account first release. It is device-specific and not a durable backend; reports, consent and public redaction belong in Phase 5.

## Documentation

[Architecture](ARCHITECTURE.md), [handoff and compliance](PROJECT_CONTEXT.md), [tests](TESTS.md), [price sources](PRICING_SOURCES.md), [build log](BUILD_LOG.md), [AI disclosure](RETRO.md).

No paid services, remote calls or runtime LLM usage are implemented. Do not enter sensitive workload names on shared devices. Valid drafts are stored locally; Reset replaces the draft with a blank workload.
