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
