# Automated tests and verification

Current permanent suite: **119 Vitest unit tests** across 9 files and **31 Playwright browser tests** across 4 files (**150 automated tests total**). Deleted temporary diagnostic scripts used while debugging the live Gemini HTTP 400 error aren't counted here.

## Assignment minimum check

- At least 8 automated tests: **Met** (150 permanent tests).
- At least 5 cost engine tests: **Met** (9 baseline tests in `foundation.test.ts` + 22 optimization tests in `optimization.test.ts`).
- At least 1 test proving savings aren't double-counted: **Met** (`keeps replacement and routing mutually exclusive`, `reconciles the controlled hand-calculated $1,000 example`, `uses replacement-model cache rates and does not double-charge cached tokens`, `stacks only documented Claude batch and cache rates on the same traffic`, `rejects invalid assumptions and never returns excess cost across real configurations`).
- At least 2 LLM output validation tests: **Met** (16 tests in `tests/unit/intake-validation.test.ts`).

## Commands

```sh
npm run test                                              # 119 Vitest unit tests (mocked AI/Redis/DB/email)
npx playwright install chromium                           # one-time browser install
npm run build && npm run test:e2e                         # 31 Playwright E2E tests against production build
```

On Windows with Chrome already installed:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'chrome'; npm run test:e2e
```

Playwright uses dedicated port `4327` (`reuseExistingServer: false`) so it never attaches to an old dev server on port `4317`.

## Unit test inventory (Vitest — 119 tests)

### `tests/unit/foundation.test.ts` (30 tests)

- `baseline cost engine`:
  - `calculates monthly input`
  - `calculates monthly output`
  - `calculates total monthly`
  - `annualizes monthly cost`
  - `aggregates independent workloads`
  - `allows zero output tokens`
  - `preserves fractional token averages and sub-cent precision`
  - `allows zero requests`
  - `does not apply unimplemented optimization levers`
- `input boundaries`:
  - `rejects invalid request count %s` (`-1`, `NaN`, `Infinity`, `1e10`, `1.1` — 5 cases)
  - `rejects invalid percentages %s` (`-1`, `101`, `NaN` — 3 cases, checks both fields)
  - `accepts inclusive percentage bounds`
  - `rejects unsupported model and provider pairs`
  - `enforces combined context limit`
  - `enforces model-specific output limit`
  - `rejects duplicate workload IDs`
- `versioned storage`:
  - `round trips a valid draft`
  - `recovers safely from %s` (`null`, `"{broken"`, `"null"`, `"{}"`, `'{"version":2,"workloads":[]}'`, `'{"version":1,"workloads":[]}'` — 6 cases)
  - `rejects invalid stored numbers`

### `tests/unit/catalog.test.ts` (10 tests)

- `verified catalogue`:
  - `has 18 unique models across six providers`
  - `maps provider models and rejects unknown IDs`
  - `rejects invalid base and variant prices and missing source metadata`
  - `keeps unknown, unsupported and paid distinct`
  - `applies strict long-context thresholds and all-token rates`
  - `documents every model and price used by the app`
- `task-specific eligibility`:
  - `has evidence and a judgment for every model and task`
  - `changes tier by task and respects quality levels`
  - `excludes context and output incompatible alternatives`
  - `aggregates different provider baselines and recovers old model references`

### `tests/unit/optimization.test.ts` (22 tests)

- `complete strategy evaluation`:
  - `reconciles the controlled hand-calculated $1,000 example`
  - `finds a cheaper eligible model and preserves the current model if already cheapest`
  - `respects frontier quality and technical context limits`
  - `labels an unchanged current model that falls below the requested tier`
  - `does not recommend models with unverified output limits`
  - `keeps replacement and routing mutually exclusive`
  - `handles zero and full routing without negative totals`
  - `exposes a routing comparison without adding it to replacement savings`
  - `is deterministic and serializable`
- `batch and prompt-cache pricing`:
  - `honors zero and full batch eligibility on actual Claude rates`
  - `does not invent batch savings when rates are unavailable`
  - `rejects an insufficient repeated prefix and zero repeated input`
  - `charges one cold cache write and only recommends positive net savings`
  - `calculates break-even hit rate from the actual write and read prices`
  - `uses replacement-model cache rates and does not double-charge cached tokens`
  - `stacks only documented Claude batch and cache rates on the same traffic`
  - `excludes cache savings where critical terms are unknown`
  - `does not apply short-context batch rates to long-context requests`
- `report totals and product thresholds`:
  - `aggregates multiple workloads and reconciles the annual projection`
  - `handles a zero baseline and fractional token averages`
  - `uses technical savings for strict CTA boundaries`
  - `rejects invalid assumptions and never returns excess cost across real configurations`

### `tests/unit/intake-validation.test.ts` (16 tests)

- `intake extraction schema and normalization`:
  - `normalizes a valid single workload with explicit and inferred fields`
  - `normalizes multiple workloads and converts daily/weekly/yearly volumes deterministically`
  - `parses numeric shorthand accurately including k, M, and B`
  - `overrides LLM arithmetic mismatch with deterministic parsing of raw shorthand`
  - `flags ambiguous volume units as missing rather than guessing`
  - `preserves missing required information and blocks confirmation until completed`
  - `clears hallucinated/unknown model IDs instead of silently accepting them`
  - `clears unsupported providers and warns clearly`
  - `clears mismatched provider and model pairs`
  - `rejects empty workloads array`
  - `rejects invalid task or quality enum values`
  - `rejects invalid percentages, negative tokens, nonfinite and excessive numeric values`
  - `rejects unexpected extra properties (strict schema)`
  - `keeps JSON Schema keys aligned with Zod schema and prompt aligned with catalog` (also checks Gemini state-explosion keywords stay omitted)
  - `deduplicates redundant unsupported/ambiguous model warnings while keeping distinct warnings` (covers `gpt-4o`)
  - `reconciles inconsistent Explicit badges to Inferred when assumptions mark fields assumed/estimated`

### `tests/unit/intake-security.test.ts` (15 tests)

- `configuration and budget math`:
  - `fails closed when AI_INTAKE_ENABLED is false or missing`
  - `rejects missing credentials, unverified models, and budgets over $5/day`
  - `computes conservative integer micro-USD reservations with upward rounding`
  - `enforces exact budget boundary, concurrency safety, and UTC day rollover`
- `rate limiting and IP privacy`:
  - `resolves only trusted proxy headers and hashes IPs with HMAC`
  - `reusable rate limiter enforces threshold and returns retryAfterSeconds`
- `intake service orchestration and failure safety`:
  - `enforces 5 requests per 10 minutes per IP without calling provider on 6th`
  - `returns friendly daily limit message and skips provider when exhausted`
  - `fails closed with no provider call when Redis is unavailable`
  - `keeps budget reservation on timeout and never retries automatically`
  - `handles invalid JSON, empty extraction, and prompt-injection payloads safely`
  - `never leaks API key into error responses or URL query string`
  - `captures sanitized HTTP 400 provider diagnostic without leaking API key or exposing raw error to client`
- `POST /api/intake route handler`:
  - `rejects non-JSON content type, empty body, invalid JSON, and oversized body`
  - `fails closed with 503 when AI is disabled by default`

### `tests/unit/reports.test.ts` (13 tests)

- `report validation and financial integrity`:
  - `normalizes email and rejects invalid email, missing email, and excessive lengths`
  - `rejects client-supplied manipulated totals, unknown models, and invalid controls`
  - `recalculates report server-side matching deterministic engine and reconciles totals`
- `public report privacy allowlist and immutability`:
  - `excludes email, company, role, free-text workload names, and internal IDs from public view`
  - `reads immutable snapshot without recalculating and handles revoked/missing/invalid/unsupported`
- `email delivery, escaping, idempotency, and abuse protection`:
  - `escapes HTML and rejects header injection`
  - `preserves saved report when email fails or credentials are missing`
  - `suppresses duplicate reports and duplicate emails on idempotent replay`
  - `rate limits per IP and fails safely on Redis or database outage`
- `report API route handlers`:
  - `rejects non-JSON, empty body, and oversized payload on POST /api/reports`
  - `rejects malformed publicId on GET /api/reports/[publicId]`
  - `distinguishes missing config, auth, permissions (42501), network, and invalid snapshot errors safely`
- `validates UPSTASH_REDIS_REST_URL as HTTPS and enforces consent/intent consistency`

### `tests/unit/og-image.test.ts` (5 tests — real `next/og` `ImageResponse`, unmocked)

- `renders a valid 1200x630 PNG for normal savings`
- `renders a valid 1200x630 PNG for zero savings`
- `renders a valid 1200x630 PNG for large savings figures`
- `renders a valid 1200x630 PNG fallback for missing/unavailable reports`
- `renders a valid 1200x630 PNG for the homepage default social card`

### `tests/unit/email-providers.test.ts` (6 tests — mocked Nodemailer/Resend)

- `defaults to Resend when EMAIL_PROVIDER is unset and supports explicit smtp`
- `returns null when SMTP configuration is incomplete and never falls back to Resend`
- `sends shared HTML + text template, sets idempotency header, and closes transport`
- `classifies recipient rejection, auth error, connection timeout, and uncertain DATA timeout`
- `keeps Resend REST adapter working with shared template and Idempotency-Key`
- `preserves saved report on uncertain SMTP failure and prevents duplicate send on replay`

### `tests/unit/download-image.test.ts` (2 tests — mocked `fetch`/DOM)

- `downloads PNG with prefix-savings-report.png filename and revokes object URL`
- `returns friendly error on HTTP failure, wrong content type, empty blob, or network error`

## Browser test inventory (Playwright — 31 tests)

### `tests/e2e/calculator.spec.ts` (8 tests)

- `mobile: layout, navigation, calculator and persistence` (`320×800`)
- `tablet: layout, navigation, calculator and persistence` (`768×1024`)
- `desktop: layout, navigation, calculator and persistence` (`1440×1000`)
- `corrupted storage is recovered with a visible message`
- `blocked storage keeps calculator functional`
- `keyboard controls, model changes, help and source navigation`
- `provider switch resets model and shows verified rate details`
- `saved legacy model does not break calculator`

### `tests/e2e/results.spec.ts` (9 tests)

- `wide: savings analysis stays within viewport` (`1920×1080`)
- `desktop: savings analysis stays within viewport` (`1440×900`)
- `small desktop: savings analysis stays within viewport` (`1024×768`)
- `tablet: savings analysis stays within viewport` (`768×1024`)
- `mobile: savings analysis stays within viewport` (`390×844`)
- `small mobile: savings analysis stays within viewport` (`360×800`)
- `simulator updates metrics, waterfall and recommendations together`
- `multiple workloads and threshold messaging are honest`
- `large savings shows separate fictional commitment scenario`

### `tests/e2e/intake.spec.ts` (6 tests)

- `manual mode works when AI intake is disabled` (mocks `503 AI_DISABLED` so tests never spend real credits even when `.env.local` is configured)
- `mocked extraction enters editable review, flags inferred/missing fields, and requires confirmation` (edits both workloads, confirms load, runs `Analyze savings`, verifies 2 recommendations and no raw prompt text in `localStorage`)
- `extraction failure preserves existing manual workloads`
- `append vs replace protects existing manual workloads on confirm`
- `mobile: intake and review stay within viewport` (`360×800`)
- `iphone: intake and review stay within viewport` (`390×844`)

### `tests/e2e/reports.spec.ts` (8 tests)

- `results are visible before email ask, save form validates, prevents double submit, and shows copy link`
- `email failure after persistence still returns saved report link`
- `save report form fits mobile viewport without horizontal overflow` (`360×800`)
- `malformed public report link returns 404 page safely`
- `hero removes reassurance row and keeps layout clean across desktop and mobile` (`1440×900` and `360×800`)
- `opengraph-image endpoint returns valid 1200x630 PNG response`
- `homepage sets default OG/Twitter metadata and serves valid 1200x630 PNG`
- `optional consultation consent defaults unchecked and sends explicit choice`

## Mocked vs. real integration checks

- **Automated unit and E2E suites:** All Gemini, Redis, Supabase, Resend, and SMTP calls are **mocked**. No live emails are sent and no live credits are spent during tests.
- **Manual live email checks (2026-12-23, local `.env.local`):** Resend delivered a test email to my own Resend account email (`onboarding@resend.dev`). Nodemailer Gmail SMTP delivered an email to an external recipient, **though it landed in spam**; custom-domain deliverability and production email testing remain pending.
- **Note on Day 3 screenshots:** `tests/e2e/results.spec.ts` now writes test captures to `test-results/phase3-results-{desktop,mobile}.png` instead of overwriting tracked files under `docs/screenshots/`.
- **Manual live verification (2026-12-23, local `.env.local`):**
  - Upstash Redis `PING` returned HTTP `200` (`PONG`).
  - Live `processIntakeRequest()` with real Upstash Redis + real Gemini `gemini-3.5-flash-lite` returned HTTP `200` in **9.16 seconds** (single observed run, not a benchmark), extracting 2 workloads with `"GPT models"` left unresolved (`missing`).
  - Live browser check confirmed extraction and review worked end-to-end.
  - After running `supabase/migrations/202612230002_grant_service_role_select.sql`, read-only production-server checks against an existing saved report returned: `GET /api/reports/[publicId]` HTTP `200` (no `email` or `company` keys), `GET /report/[publicId]` HTTP `200` with `og:image` and `twitter:image` meta tags, and `GET /report/[publicId]/opengraph-image` HTTP `200` (`image/png`, `44,828` bytes, valid PNG signature, `1200×630`). Preview saved to `test-results/og-preview.png` and visually inspected.
  - Real Playwright download check against an existing saved report on the local production server confirmed clicking **Download image** downloaded `prefix-savings-report.png` (`42,303` bytes, valid PNG signature, `1200×630`, `"Savings image downloaded."` status with zero alerts) and that both desktop (`1440×900`) and mobile (`360×800`) public report layouts have no horizontal overflow.
  - Earlier read-only checks on `2026-12-23` had not covered deployed `POST` flows or concurrent Redis load.
- **Manual production verification (2026-12-24, `https://prefix-iota.vercel.app/`):**
  - Confirmed manually by me in Chrome Incognito that the production application works.
  - Ran a single mobile Lighthouse audit in Chrome Incognito on the production Vercel deployment (`2026-12-24`): **Performance `99/100`**, **Accessibility `93/100`**, **Best Practices `100/100`**, **SEO `100/100`**. Screenshot saved at `docs/screenshots/lighthouse-mobile.png`. These are observed results from one run and may vary across runs.
  - Recorded and uploaded the product walkthrough video: https://youtu.be/xpSXjb2rwLg.
  - Manual checks are separate from the automated Vitest (`119`) and Playwright (`31`) suites above.

## Environment notes

Windows reserves ports `2998–3097`, including Next.js default port `3000`. Use `npm run dev` (port `4317`). On GitHub Actions (`.github/workflows/ci.yml`), the latest pushed commit `2825420` passed workflow run `51516065977` (`completed` / `success`). The final documentation pass and Lighthouse screenshot in the current working tree are being prepared for push.
