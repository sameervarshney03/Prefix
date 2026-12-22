# Automated tests and verification

## Unit tests

Run `npm run test`. `tests/unit/foundation.test.ts` currently contains 30 test cases:

- Input cost, output cost, monthly total, annual total and multiple workload aggregation.
- Zero output, zero requests, fractional averages/sub-cent precision.
- Saved optimization preferences do not change baseline costs.
- Invalid request counts: negative, NaN, infinity, excessive and fractional counts.
- Invalid percentages: negative, over 100 and NaN on both percentage fields; inclusive endpoints.
- Unknown provider/model pair, combined context overflow, model output limit and duplicate IDs.
- Valid storage round trip; missing, malformed, null, wrong-version and empty storage recovery; invalid stored numbers.

These are Phase 1 foundation tests. The Phase 3 optimization tests below now cover double-counting. The two LLM-output validation tests belong to Phase 4.

## Browser tests

Run `npx playwright install chromium` then `npm run build` and `npm run test:e2e`. The suite starts a production server on port 4317. On machines with Chrome already installed, PowerShell can use `$env:PLAYWRIGHT_CHANNEL = 'chrome'` before the test command.

`tests/e2e/calculator.spec.ts`: three viewport cases (320×800, 768×1024, 1440×1000) exercise example loading, calculated totals, editing, reload persistence, duplicate/remove, percentage synchronization, validation, reset/add/collapse, anchor navigation, horizontal overflow and console/page errors. Two further cases verify corrupt-storage recovery and blocked-storage operation. A sixth covers keyboard focus, model selection, slider arrows, token help, FAQ expansion and internal/source links.

## Verified local results — 2026-12-19

- `npm run test`: 30 passed.
- `npm run typecheck`: passed.
- `npm run lint`: passed, zero warnings after configuration cleanup.
- `npm run build`: passed, statically prerendered landing route.
- Browser suite: 6 passed using installed Google Chrome against the production build on port 4317. Desktop 1440×1000, tablet 768×1024 and mobile 320×800 passed; no horizontal overflow, page errors, hydration errors or console errors observed. Keyboard focus, model changes, slider arrows, help, FAQ and internal anchor targets passed. Screenshots were visually inspected; mobile heading whitespace was corrected and recaptured.
- Lighthouse: not measured; no deployed URL exists.
- Remote GitHub Actions: configured, not run (no remote push).

## Environment findings

Windows reserves ports 2998–3097, including Next.js default port 3000 (`netsh interface ipv4 show excludedportrange protocol=tcp`). Use `npm run dev` locally. This was the cause of EACCES when the initial test server started. No OS reservation was changed.

## Phase 2 verification — 2026-12-20

I added `tests/unit/catalog.test.ts` for model IDs, provider mapping, negative and missing prices, cache/batch status, long-context thresholds, source completeness, per-task placements, quality filtering, technical compatibility, cross-provider aggregation and saved legacy models. The original foundation tests now use current Claude prices. The browser suite includes provider switching, visible rate details and obsolete draft recovery, alongside desktop (1440px), tablet (768px) and mobile (320px) flows.

Local results: `npm run test` passed 40 tests; `npm run typecheck`, `npm run build` and `npm run lint` passed without errors or lint warnings. The first browser invocation bound to a stale development server on port 4317; Playwright now uses dedicated port 4327 and does not reuse a server. The production browser suite passed all eight cases at desktop, tablet and mobile widths. No Lighthouse or deployment measurement is claimed.

## Phase 3 verification — 2026-12-21

I added `tests/unit/optimization.test.ts` for complete-strategy selection, a synthetic $1,000→$600→$500→$450 reconciliation, model quality and context restrictions, cold cache writes, cache break-even math, unsupported prices, batch-only and cache-plus-batch cases, replacement/routing exclusivity, multi-workload aggregation, decimal precision, zero spend, CTA boundaries and repeated deterministic calculations. The real-catalogue tests include a matrix of quality, prefix and batch settings. `tests/e2e/results.spec.ts` covers the analyze flow at 1920×1080, 1440×900, 1024×768, 768×1024, 390×844 and 360×800, plus synchronized simulator values, multiple workloads, editing and threshold messages.

The Day 3 local result is 62 unit tests and 17 production browser tests passed. Lint, strict type checking and production build passed. Results screenshots were captured for visual review; no horizontal overflow, page errors or console errors were observed in the six new viewport cases. Formatting passed. GitHub Actions status should be checked against the run for the pushed commit.

## Phase 4 verification — 2026-12-22

Added unit and browser coverage for plain-English intake, validation, abuse protection, and daily spend capping (all LLM and Redis interactions are **mocked** in automated tests; no paid API calls are made):

- `tests/unit/intake-validation.test.ts` (14 unit tests): valid single/multiple workloads, explicit/normalized/inferred provenance, shorthand parsing (`40k`, `~2M`, `1.5 million`), deterministic daily/weekly/yearly conversion, ambiguous volume units, missing required fields blocking confirmation, hallucinated model IDs, unsupported providers, mismatched provider/model pairs, empty array, invalid enums, invalid percentages, negative/nonfinite/excessive values, extra unexpected keys, JSON Schema/Zod key parity, catalog coverage in system prompt, and delimiter escaping.
- `tests/unit/intake-security.test.ts` (14 unit tests): fail-closed config validation, rejection of budgets > `$5.00/day` and unverified models, integer micro-USD upward rounding, exact budget boundary, 5-way concurrent atomic reservations, UTC midnight rollover, trusted proxy IP extraction and HMAC hashing, reusable rate limiter (`lead-capture` namespace), 5 req/10 min intake rate limit with `Retry-After`, daily budget exhaustion user message, Redis failure fail-closed, timeout without reservation release or retry, invalid JSON, empty extraction, oversized description rejected before Redis/provider, API key non-leakage, and `POST /api/intake` route handler status codes (`415`, `400`, `413`, `503`).
- `tests/e2e/intake.spec.ts` (6 Playwright browser tests): manual mode works with AI disabled; mocked extraction enters editable review with Inferred/Missing badges, prevents duplicate submissions, blocks confirmation until missing model is fixed, and avoids persisting raw prompt text; extraction failure preserves existing manual workloads; append vs. replace protects existing workloads; 360×800 and 390×844 mobile intake/review have no horizontal overflow.

Commands:

- Unit tests: `npm run test`
- Browser tests (Windows with installed Chrome): `$env:PLAYWRIGHT_CHANNEL = 'chrome'; npm run test:e2e`
- Type check, lint, format, build: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`

Local results (2026-12-22):

- **Unit tests (mocked for AI/Redis):** 90 passed across 5 test files (62 existing + 28 new Day 4 tests).
- **Browser tests (production build, mocked `/api/intake` except disabled-state check):** 23 passed (17 existing + 6 new Day 4 intake tests).
- **Live integration tests (real Upstash Redis / real Gemini API):** Not yet run (requires external credentials).
