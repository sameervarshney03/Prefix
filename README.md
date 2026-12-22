# Prefix

Prefix helps developers, engineering leads, and founders understand where their LLM API budget goes and compare cheaper, technically eligible setups before changing production traffic. It combines a verified 18-model pricing catalog, deterministic optimization math, and optional plain-English workload extraction. Meterline is a fictional company for the Credex Round 1 assignment.

## What problem it solves

LLM bills are hard to audit across providers because token rates, long-context thresholds, prompt caching, and batch discounts behave differently on every model. Spreadsheets quickly get stale or double-count overlapping optimizations. Prefix calculates one reproducible baseline and compares complete strategy costs so you can see where savings actually come from.

## What works today (through Day 4)

- Manual multi-line workload builder (up to 20 workloads) with React Hook Form, Zod validation, and `localStorage` draft recovery.
- Optional plain-English workload intake (`POST /api/intake`) powered by Google Gemini `gemini-3.5-flash-lite` with an editable review screen, `Explicit` / `Converted` / `Inferred` / `Missing` badges, and manual fallback.
- Verified snapshot of 18 models across six providers (OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, Groq) with long-context pricing rules and task-specific quality tiers.
- Deterministic optimization engine comparing baseline, model replacement, routing, batch, and prompt caching in one ordered savings ledger (preventing double-counting).
- Interactive results dashboard with savings waterfall, top eligible options, per-workload calculations, and a what-if simulator.
- Server-side abuse protection: `16 KB` body limit, `3,000`-char input limit, `5` requests / `10` min IP rate limit (HMAC-hashed keys in Upstash Redis), and atomic micro-USD daily spend cap (default `$4.50/day`, hard max `$5.00/day`).

Not built yet (Days 5–6): lead/report database storage, transactional email, redacted public report URLs, dynamic Open Graph images, deployment, demo video, and measured Lighthouse scores.

## Screenshots and links

- **Live deployment URL:** Not deployed yet (planned for Day 5 on Vercel).
- **Demo video:** Not recorded yet (planned for Day 6).

Local production browser captures (not deployment evidence):

![Desktop](docs/screenshots/desktop.png)

![Tablet](docs/screenshots/tablet.png)

![Mobile](docs/screenshots/mobile.png)

![Phase 3 results on desktop](docs/screenshots/phase3-results-desktop.png)

![Phase 3 results on mobile](docs/screenshots/phase3-results-mobile.png)

## Local setup

Requires Node.js 22.16+ and npm. Windows reserves port 3000 on my machine, so dev and start scripts use port `4317`.

```sh
npm ci
npm run dev
```

Open http://localhost:4317. For a production build locally:

```sh
npm run build
npm run start
```

### Running without AI credentials

No `.env.local` file, database, or API key is needed for the manual calculator, pricing catalog, optimization engine, or results dashboard. When `AI_INTAKE_ENABLED` is unset or `false`, `POST /api/intake` returns `503 AI_DISABLED` and manual entry works normally.

### Environment variables (for optional live AI intake)

Copy `.env.example` to `.env.local` (already git-ignored). Never put secrets in `NEXT_PUBLIC_` variables.

| Variable                   | Required for AI | Purpose                                                                                                                       |
| -------------------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `AI_INTAKE_ENABLED`        | Yes (`true`)    | Feature flag. Defaults to `false`; fails closed when disabled.                                                                |
| `GEMINI_API_KEY`           | Yes             | Server-only Google AI Studio API key sent via `x-goog-api-key` header.                                                        |
| `GEMINI_MODEL`             | Optional        | Must exist in `VERIFIED_INTAKE_MODEL_PRICING` (`src/lib/ai/config.ts`). Default: `gemini-3.5-flash-lite`.                     |
| `UPSTASH_REDIS_REST_URL`   | Yes             | HTTPS Upstash Redis REST URL for shared rate limits and daily budget reservations.                                            |
| `UPSTASH_REDIS_REST_TOKEN` | Yes             | Upstash Redis REST bearer token.                                                                                              |
| `RATE_LIMIT_SECRET`        | Yes (≥16 chars) | Secret for HMAC-SHA256 hashing of client IPs so raw IPs aren't stored in Redis.                                               |
| `AI_DAILY_BUDGET_USD`      | Optional        | Daily cap in USD (`> 0` and `<= 5.00`). Default: `4.50` (`$0.50` margin below `$5.00`).                                       |
| `TRUSTED_IP_HEADER`        | Optional        | Explicit proxy IP header outside Vercel (e.g. `cf-connecting-ip`). On Vercel, `x-vercel-forwarded-for` is used automatically. |

Generate `RATE_LIMIT_SECRET` locally:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

The app-level `$5/day` cap only guards requests sent through this app's `POST /api/intake` route. It does not restrict usage of the same Gemini API key outside Prefix, so configure a dedicated key and Google Cloud billing alerts too.

## Testing

```sh
npm run lint
npm run typecheck
npm run format:check
npm run test
npm run build
npm run test:e2e
```

Install Playwright Chromium first with `npx playwright install chromium`. On Windows with Chrome already installed, you can run `$env:PLAYWRIGHT_CHANNEL = 'chrome'; npm run test:e2e`. All automated tests mock Gemini and Redis so running the suite spends zero API credits. See [TESTS.md](TESTS.md) for the full inventory.

## Deployment

Planned Vercel deployment: import the repo, select Next.js, leave the root directory unchanged, and use the npm lockfile. Manual mode deploys with zero environment variables. To enable live AI intake in production, add the server-only variables above in Vercel project settings and keep `AI_DAILY_BUDGET_USD` at or below `5.00`.

## Decisions

1. **Deterministic math instead of LLM calculations.** Only plain-English extraction calls an LLM. Every dollar total, long-context switch, cache break-even, and model ranking runs in pure TypeScript. The downside is that extraction doesn't answer open-ended "what if" questions in chat, but every number is testable, reproducible, and free of hallucinated math.
2. **Editable review screen before calculation.** Extracted drafts stop at a review panel with provenance badges (`Explicit`, `Converted`, `Inferred`, `Missing`) instead of jumping straight to savings. It adds one extra click, yet it prevents guessed token counts or ambiguous models like `"GPT models"` from silently turning into misleading cost claims.
3. **Conservative catalog rules over broad guessing.** Unknown cache or batch terms stay `unknown` rather than becoming `$0`, Mistral alternatives stay excluded until output limits are verified, and legacy models like `GPT-4o` are rejected until priced from official sources. That narrows the list of recommendations, but avoids fake savings.
4. **Compact Gemini JSON Schema with strict Zod checks on the server.** Gemini rejected the heavily bounded JSON Schema with HTTP `400` (`"too many states for serving"`). Dropping `maxLength`, `minItems`/`maxItems`, and `minimum`/`maximum` from the provider schema while keeping all bounds in Zod solved the error and centralized validation in TypeScript. The trade-off is that Gemini can occasionally emit an out-of-range value that our server rejects with a `502` instead of preventing during decoding.
5. **Fail-closed Redis protections with zero retries.** Using Upstash Redis Lua scripts for both rate limiting and micro-USD budget reservations keeps concurrent serverless instances safe, and skipping retries keeps cost bounded. The downside is that a Redis hiccup or missing config turns AI extraction off entirely, which is acceptable because the manual form stays available.

## Documentation

[Architecture](ARCHITECTURE.md) · [Tests](TESTS.md) · [Prompts](PROMPTS.md) · [Pricing sources](PRICING_SOURCES.md) · [Model tiers](MODEL_TIERS.md) · [Build log](BUILD_LOG.md) · [Devlog](DEVLOG.md) · [Retrospective](RETRO.md) · [Project context](PROJECT_CONTEXT.md) · [GTM](GTM.md) · [Unit economics](UNIT_ECONOMICS.md) · [Metrics](METRICS.md) · [Landing copy](LANDING_COPY.md) · [Customer conversations](CUSTOMER_CONVERSATIONS.md)
