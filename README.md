# Prefix

Prefix helps developers, engineering leads, and founders understand where their LLM API budget goes and compare cheaper, technically eligible setups before changing production traffic. It combines a verified 18-model pricing catalog, deterministic optimization math, optional plain-English workload extraction, and saveable shareable reports. Meterline is a fictional company for the Credex Round 1 assignment.

- **Live Application:** https://prefix-iota.vercel.app/
- **Demo Video:** https://youtu.be/xpSXjb2rwLg
- **GitHub Repository:** https://github.com/sameervarshney03/Prefix

## What problem it solves

LLM bills are hard to audit across providers because token rates, long-context thresholds, prompt caching, and batch discounts behave differently on every model. Spreadsheets quickly get stale or double-count overlapping optimizations. Prefix calculates one reproducible baseline and compares complete strategy costs so you can see where savings actually come from.

## What works today (through Day 6)

- Manual multi-line workload builder (up to 20 workloads) with React Hook Form, Zod validation, and `localStorage` draft recovery.
- Optional plain-English workload intake (`POST /api/intake`) powered by Google Gemini `gemini-3.5-flash-lite` with an editable review screen, `Explicit` / `Converted` / `Inferred` / `Missing` badges, and manual fallback.
- Verified snapshot of 18 models across six providers (OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, Groq) with long-context pricing rules and task-specific quality tiers.
- Deterministic optimization engine comparing baseline, model replacement, routing, batch, and prompt caching in one ordered savings ledger (preventing double-counting).
- Interactive results dashboard with savings waterfall, top eligible options, per-workload calculations, and a what-if simulator.
- Lead capture & immutable report persistence (`POST /api/reports`) backed by Supabase PostgreSQL (`supabase/migrations/202612230001_prefix_reports.sql` and `202612230002_grant_service_role_select.sql`) with Row Level Security, transactional RPC writes, idempotency keys, and server-side recalculation.
- Transactional report emails via a configurable provider interface (`EMAIL_PROVIDER=resend` default, or `EMAIL_PROVIDER=smtp` via Nodemailer) using shared HTML + plain-text templates, HTML escaping, persistent idempotency, and graceful fallback when email fails or isn't configured.
- Public redacted report URLs (`/report/[publicId]`, `GET /api/reports/[publicId]`) with `noindex` headers and dynamic `1200×630` Open Graph / Twitter preview images (`opengraph-image.tsx`).
- Abuse protection via Upstash Redis Lua scripts: intake rate limit (`5/10m/IP`) + daily micro-USD LLM spend cap (default `$4.50/day`, max `$5.00/day`), plus report rate limit (`5/10m/IP`), recipient email cooldown (`1/10m`), and daily email cap (`100/day`).

Deployed at `https://prefix-iota.vercel.app/` (verified working in Chrome Incognito with a mobile Lighthouse audit on 24 December 2026; read-only HTTP checks confirmed `/` `200`, invalid report `404`, and OG PNG `200`). Still pending or not built: custom-domain email authentication (SPF/DKIM/DMARC), broader customer research, and automatic future price-drop alert emails.

**Email & SMTP limitations:** In local testing, Resend delivered to my own account email (`onboarding@resend.dev`) and Nodemailer Gmail SMTP delivered to an external recipient, **though the Gmail SMTP message landed in spam**. SMTP also has no native server-side idempotency (duplicate sends are blocked by the database `idempotency_key` and Redis cooldowns), a socket drop after `DATA` leaves delivery status uncertain, and Nodemailer requires the Node.js runtime.

## Demo and verification

### Demo Video

[Watch the complete Prefix product walkthrough on YouTube](https://youtu.be/xpSXjb2rwLg)

The walkthrough demonstrates workload configuration, AI-assisted input, deterministic cost calculations, model comparison, optimization strategies, scenario simulation, report generation and sharing.

### Mobile Lighthouse Performance

| Metric         |   Score |
| -------------- | ------: |
| Performance    |  99/100 |
| Accessibility  |  93/100 |
| Best Practices | 100/100 |
| SEO            | 100/100 |

These are genuine results from a Chrome Incognito mobile Lighthouse audit against the production Vercel deployment (`https://prefix-iota.vercel.app/`) on 24 December 2026, confirmed by me. Scores represent a single observed audit and may vary between runs.

![Mobile Lighthouse audit on production](docs/screenshots/lighthouse-mobile.png)

### Screenshots

Refreshed local production captures using example workloads (no emails, credentials, or private report IDs):

![Homepage on desktop](docs/screenshots/desktop.png)

![Workload calculator with example data](docs/screenshots/calculator-desktop.png)

![Savings results dashboard on desktop](docs/screenshots/phase3-results-desktop.png)

![Public shared report page](docs/screenshots/public-report-desktop.png)

![Homepage on tablet](docs/screenshots/tablet.png)

![Homepage on mobile](docs/screenshots/mobile.png)

![Savings results dashboard on mobile](docs/screenshots/phase3-results-mobile.png)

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

### Running without external credentials

No `.env.local` file, database, email account, or API key is needed for the manual calculator, pricing catalog, optimization engine, or results dashboard. When optional backend services aren't configured, `POST /api/intake` and `POST /api/reports` return honest `503` responses without breaking local calculations or builds.

### Environment variables (server-only)

Copy `.env.example` to `.env.local` (already git-ignored). Never put secrets in `NEXT_PUBLIC_` variables.

| Variable                   | Service    | Purpose                                                                                                    |
| -------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------- |
| `AI_INTAKE_ENABLED`        | AI intake  | Feature flag (`true`/`false`). Defaults to `false`; fails closed.                                          |
| `GEMINI_API_KEY`           | AI intake  | Server-only Google AI Studio API key (`x-goog-api-key` header).                                            |
| `GEMINI_MODEL`             | AI intake  | Must exist in `VERIFIED_INTAKE_MODEL_PRICING` (`src/lib/ai/config.ts`). Default: `gemini-3.5-flash-lite`.  |
| `UPSTASH_REDIS_REST_URL`   | Security   | HTTPS Upstash Redis REST URL for shared rate limits and LLM spend cap.                                     |
| `UPSTASH_REDIS_REST_TOKEN` | Security   | Upstash Redis REST bearer token.                                                                           |
| `RATE_LIMIT_SECRET`        | Security   | Random secret (≥16 chars) for HMAC-SHA256 hashing of client IPs and recipient emails.                      |
| `AI_DAILY_BUDGET_USD`      | AI intake  | Hard daily LLM cap in USD (`> 0` and `<= 5.00`). Default: `4.50`.                                          |
| `TRUSTED_IP_HEADER`        | Security   | Explicit proxy IP header outside Vercel (Vercel uses `x-vercel-forwarded-for`).                            |
| `SUPABASE_URL`             | Reports DB | HTTPS Supabase project URL (`https://<project-ref>.supabase.co`).                                          |
| `SUPABASE_SECRET_KEY`      | Reports DB | Modern server-only Supabase secret key (`sb_secret_...`). Bypasses RLS — server only.                      |
| `EMAIL_PROVIDER`           | Email      | Active adapter: `resend` (default, backward-compatible) or `smtp`. Never auto-falls back across providers. |
| `RESEND_API_KEY`           | Email      | Resend API key (used when `EMAIL_PROVIDER=resend`).                                                        |
| `SMTP_HOST`                | Email      | SMTP relay hostname (used when `EMAIL_PROVIDER=smtp`; Node.js runtime).                                    |
| `SMTP_PORT`                | Email      | SMTP port (`1–65535`; typically `587` STARTTLS or `465` implicit TLS).                                     |
| `SMTP_SECURE`              | Email      | `true` for implicit TLS (`465`), `false` for STARTTLS (`587`). Defaults to `port === 465`.                 |
| `SMTP_USER`                | Email      | SMTP authentication username.                                                                              |
| `SMTP_PASS`                | Email      | SMTP authentication password / app password (server-only).                                                 |
| `EMAIL_FROM`               | Email      | Sender reused by both Resend and SMTP (`onboarding@resend.dev` only sends to your Resend account email).   |
| `APP_URL`                  | Origins    | Trusted canonical origin for report links, canonical tags, and OG images (`https://` in production).       |

Generate `RATE_LIMIT_SECRET` locally:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

The app-level `$5/day` cap only guards requests sent through this app's `POST /api/intake` route. It does not restrict usage of the same Gemini API key outside Prefix, so use a dedicated key and configure Google Cloud billing alerts.

### Local database migration (Supabase)

Run `supabase/migrations/202612230001_prefix_reports.sql` followed by `supabase/migrations/202612230002_grant_service_role_select.sql` in the Supabase SQL Editor (or via `supabase db push` when linked). They create `public.reports`, `public.leads`, and `public.report_leads` with RLS enabled, revoke all `anon`/`authenticated` permissions, install the atomic `create_report_with_lead` and `update_report_email_delivery` RPC functions granted only to `service_role`, and grant `service_role` `SELECT` on `public.reports`.

## Testing

```sh
npm run lint
npm run typecheck
npm run format:check
npm run test
npm run build
npm run test:e2e
```

Install Playwright Chromium first with `npx playwright install chromium`. On Windows with Chrome already installed, run `$env:PLAYWRIGHT_CHANNEL = 'chrome'; npm run test:e2e`. All automated tests mock Gemini, Redis, Supabase, and Resend so running the suite spends zero credits and sends zero emails. See [TESTS.md](TESTS.md) for the full inventory.

## Deployment checklist (Vercel)

1. Create a Supabase project and run `supabase/migrations/202612230001_prefix_reports.sql` followed by `supabase/migrations/202612230002_grant_service_role_select.sql`.
2. Verify RLS is enabled on `reports`, `leads`, and `report_leads`, `anon`/`authenticated` have no access, and `service_role` has `SELECT` on `public.reports`.
3. Configure an email adapter: `EMAIL_PROVIDER=resend` (default; verify a sending domain or use `onboarding@resend.dev` only for testing to your own Resend account email) or `EMAIL_PROVIDER=smtp` (set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`).
4. Import this GitHub repo into Vercel (Next.js preset, root directory unchanged, npm lockfile).
5. Add all required server-only environment variables in Vercel project settings, setting `APP_URL=https://prefix-iota.vercel.app` (or your custom domain).
6. Redeploy after saving env vars.
7. Open the deployed site in incognito, create a test report, verify email delivery (if configured), inspect `/report/<id>` and `/report/<id>/opengraph-image`, and check mobile Lighthouse scores (`>=85` perf, `>=90` a11y/BP).

## Decisions

1. **Deterministic math instead of LLM calculations.** Only plain-English extraction calls an LLM. Every dollar total, long-context switch, cache break-even, and model ranking runs in pure TypeScript, and `POST /api/reports` recalculates everything server-side rather than trusting client totals. The downside is that extraction doesn't answer open-ended "what if" questions in chat, but every number is testable and reproducible.
2. **Editable review screen before calculation.** Extracted drafts stop at a review panel with provenance badges instead of jumping straight to savings. It adds one extra click, yet it prevents guessed token counts or ambiguous models like `"GPT models"` from turning into misleading cost claims.
3. **Conservative catalog rules over broad guessing.** Unknown cache or batch terms stay `unknown` rather than becoming `$0`, Mistral alternatives stay excluded until output limits are verified, and legacy models like `GPT-4o` are rejected until priced from official sources. That narrows recommendations, but avoids fake savings.
4. **Compact Gemini JSON Schema with strict Zod checks on the server.** Gemini rejected the heavily bounded JSON Schema with HTTP `400` (`"too many states for serving"`). Dropping `maxLength`, `minItems`/`maxItems`, and `minimum`/`maximum` from the provider schema while keeping all bounds in Zod solved the error and kept validation in one place. The trade-off is that out-of-range values trigger a `502` on the server instead of failing during decoding.
5. **Direct REST adapters + strict public allowlists.** Calling Supabase PostgREST, Resend, Upstash Redis, and Gemini directly with `fetch` avoids heavy SDK dependencies and hidden retries. Public reports use an explicit field allowlist that strips emails, companies, roles, and free-text workload names. The trade-off is more explicit error handling code to maintain, which stays small and easy to audit.

## Documentation

[Architecture](ARCHITECTURE.md) · [Tests](TESTS.md) · [Prompts](PROMPTS.md) · [Pricing sources](PRICING_SOURCES.md) · [Model tiers](MODEL_TIERS.md) · [Build log](BUILD_LOG.md) · [Devlog](DEVLOG.md) · [Retrospective](RETRO.md) · [Project context](PROJECT_CONTEXT.md) · [GTM](GTM.md) · [Unit economics](UNIT_ECONOMICS.md) · [Metrics](METRICS.md) · [Landing copy](LANDING_COPY.md) · [Customer conversations](CUSTOMER_CONVERSATIONS.md)
