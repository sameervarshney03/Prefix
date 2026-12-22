# Development log

## 2026-12-19 — Phase 1

I used Codex to build the foundation from an empty project directory. The implementation followed a review of all eight assignment pages. I kept this session limited to Phase 1: an original landing page, manual workload input, local persistence and independently testable baseline calculations.

The starter catalogue contains two Anthropic models checked against official pricing and specification pages. Both are labeled legacy; the current six-provider catalogue is next. I kept the dependency list limited to the features implemented so far.

## Verification

The final checks passed: 30 unit tests, six browser tests, lint, strict type checking, formatting and the production build. Browser checks covered desktop, tablet and 320px mobile layouts. The results and commands are in TESTS.md.

## Fixes during implementation

The workload toggle originally used the class name `collapse`, which conflicted with Tailwind's visibility utility. The browser tests caught the missing control, and changing the class to `workload-toggle` fixed it. A missing site icon caused a browser resource error; adding the icon resolved it. Screenshot review also caught missing spaces in mobile headings where line breaks were hidden.

Windows reserves port 3000 on this machine, so I configured the app to use port 4317. The Vitest config uses `.mts` for explicit ESM, and the PostCSS config uses a named export value to satisfy lint.

## 2026-12-20 — Phase 2

I replaced the starter catalogue with 18 dated model records across six providers. I kept standard baseline rates separate from cache, batch and long-context variants, with explicit unknown and unsupported states. The calculator now switches providers and models, shows source and limit details, and applies the long-context rate when a request crosses a verified threshold. Old saved rows pointing to removed models no longer block other valid rows.

I added six task placements per model and conservative eligibility helpers for later recommendations. The placements cite official model documentation but remain informed judgments; I have not measured common task benchmarks or claimed equivalent quality. I generated PRICING_SOURCES.md from the catalogue and wrote MODEL_TIERS.md with the reasoning and limitations.

The first browser run attached to an existing development server on port 4317, which served a stale page. I moved Playwright to a dedicated production port with no server reuse. The actual production build then passed the existing viewport and interaction checks after I narrowed one new test selector.

## 2026-12-21 — Phase 3

I built a deterministic optimizer that compares complete strategy costs rather than adding independent savings claims. It uses the existing pricing and task-eligibility data, computes cache cold writes and estimated hits, applies verified batch rates, and keeps the fictional Meterline commitment separate from technical savings. The report is serializable so a later backend can store it without reproducing the math.

I added an interactive results page with a savings waterfall, per-workload recommendations, model options, detailed calculations and a what-if simulator. The first customer conversation influenced the quality caveats and the rule that caching is suggested only when its net estimate is positive. I kept report-saving, alerts and consultation actions visibly unavailable until Phase 5 instead of simulating a successful submission.

Browser review caught zero-contribution chart bars that looked like tiny savings. I removed those bars and displayed $0.00 explicitly. I also invalidated an existing result when the source workload form changes, so the report cannot silently show stale figures.

## 2026-12-22 — Phase 4

I added plain-English workload intake (`Describe your workload` alongside `Enter manually`), an editable review experience with field-level provenance badges (`Explicit`, `Converted`, `Inferred`, `Missing`), and a server-only `POST /api/intake` endpoint using a provider-independent adapter with Google Gemini `gemini-3.5-flash-lite` (checked 2026-12-22 against official Gemini docs: replacement for deprecated `gemini-2.5-flash`, `$0.30/1M` input, `$2.50/1M` output including thinking tokens, `thinkingLevel: "minimal"`, native JSON Schema structured outputs).

I avoided adding new runtime npm dependencies by calling Gemini REST `v1beta` (with `x-goog-api-key` header, 15s timeout, 64 KB response bound, zero retries) and Upstash Redis REST directly with native `fetch`.

I implemented reusable atomic Lua fixed-window rate limiting (`5` req / `10` min per HMAC-hashed trusted-proxy IP) and an atomic micro-USD (`BigInt` upward rounding) daily spend reservation guard pinned to UTC midnight (default `$4.50/day`, hard capped at `$5.00/day`). Reservations aren't released on timeout or uncertain billing, and missing config or Redis outages fail closed without calling the provider.

Two catches I fixed during verification: `tsconfig.json` targets `ES2017` so I used `BigInt(...)` constructors instead of `...n` literals, and Zod skips object-level `superRefine` on `NaN` field failures so `convertReviewDraftsToWorkloads` explicitly checks provider/model validity to display all missing-field errors together. In Playwright, Next.js's `#__next-route-announcer__` also uses `role="alert"`, so I scoped alert assertions to their region landmarks.

Local verification passed 90 unit tests, 23 production browser tests, lint, strict type checking, formatting, and the production build. Live Gemini API and Upstash Redis verification were still pending credentials at the end of Day 4.

## 2026-12-23 — Live verification & polish fixes

I verified live Upstash Redis (`PING` -> `PONG`) and live Gemini `gemini-3.5-flash-lite` integration using `.env.local` (never committed). The first live browser test returned `502 PROVIDER_UNAVAILABLE` because Gemini rejected the full `EXTRACTION_RESPONSE_JSON_SCHEMA` with HTTP `400 INVALID_ARGUMENT` (`"too many states for serving"` from combined `maxLength`/`minItems`/`maxItems`/`minimum`/`maximum` bounds).

I removed those state-exploding keywords from the provider-facing JSON Schema while keeping all strict bounds in Zod (`rawExtractionResponseSchema`), and I added safe dev-only diagnostic logging (`NODE_ENV !== "production"`) with secret scrubbing. I also fixed two live UX issues: deduplicating redundant LLM model warnings alongside canonical catalog warnings (`deduplicateWarnings`), and reconciling inconsistent `Explicit` badges against `assumptions` text (`reconcileProvenanceWithAssumptions`) plus a tighter prompt rule. I audited `src/features/pricing/catalog.ts`: `GPT-4o` is intentionally unsupported because the verified `2026-12-20` OpenAI catalog lists only `gpt-6.3-astra`, `gpt-6.2-sol`, and `gpt-6-luna`.
