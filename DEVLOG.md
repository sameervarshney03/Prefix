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

## 2026-12-23 — Phase 5

I implemented server-side report persistence, lead capture, transactional email delivery, redacted public reports, and dynamic Open Graph images without adding new runtime npm dependencies:

- Wrote `supabase/migrations/202612230001_prefix_reports.sql` with `reports`, `leads`, and `report_leads`, RLS enabled and all `anon`/`authenticated` privileges revoked, plus atomic `create_report_with_lead` and `update_report_email_delivery` RPC functions granted only to `service_role`.
- Built server-only REST adapters for Supabase PostgREST (`sb_secret_` key) and Resend (`Idempotency-Key`, HTML escaping, CR/LF header guard, plain-text fallback, 10s timeout, zero retries).
- Added `POST /api/reports` (strict Zod schema rejecting client-supplied totals, server recalculation via `optimizeReport()`, 32 KB body cap, idempotency replay guard, email failure preservation) and `GET /api/reports/[publicId]` returning strictly allowlisted `PublicReportView` snapshots with generic labels (`"Workload 1 · Chat"`) instead of free-text workload names.
- Built `/report/[publicId]` (read-only view, copy/share buttons, `noindex`, revoked/unsupported/not-found/error states) and `opengraph-image.tsx` (`1200×630` `ImageResponse` with zero external font downloads and honest low/zero-savings display).
- Replaced the disabled CTA placeholder in `ResultsDashboard` with an inline `SaveReportPanel` keeping full optimization results visible before asking for an email, and split report/consultation/price-drop consent clearly.
- Reused `createRateLimiter()` with dedicated `reports`, `report-email`, and `report-email-daily` namespaces.
- Updated `tests/e2e/results.spec.ts` to write runtime screenshots to `test-results/` instead of overwriting tracked `docs/screenshots/` files, and updated its two old `"coming soon"` disabled CTA assertions.

### Day 5 live debugging fixes

Two real runtime issues appeared during local testing with real Supabase and Resend:

1. **PostgreSQL `42501 permission denied for table reports`:** Creating a report and sending the Resend email both succeeded because `create_report_with_lead` runs as `SECURITY DEFINER`, but opening `/report/[publicId]` failed because `202612230001_prefix_reports.sql` revoked privileges from `public` without explicitly granting `SELECT` on `public.reports` to `service_role`. Added non-destructive `supabase/migrations/202612230002_grant_service_role_select.sql` (`grant select on table public.reports to service_role;`) keeping RLS enabled and `anon`/`authenticated` completely denied. Also added typed `ReportsDatabaseError` diagnostics (`auth`, `permissions`, `network`, `http`, `invalid_response`) with secret scrubbing.
2. **OG image HTTP 500 & Next.js smooth-scroll warning:** `next/og` `ImageResponse` crashed at runtime (even though `next build` and mocks passed!) for two reasons: the `prefix.` wordmark `<div>` had two children (`"prefix"` + `<span>.</span>`) without `display: "flex"`, and the Unicode glyph `≋` triggered a failed runtime font fetch (`400`). I extracted `renderReportOgImage()` into `src/lib/reports/og-image.tsx`, set explicit `display: "flex"` and `flexDirection` on every container, replaced `≋` with an inline SVG brand mark matching `src/app/icon.svg`, and added `data-scroll-behavior="smooth"` to `<html>` in `src/app/layout.tsx`. Added 4 unmocked `ImageResponse` tests in `tests/unit/og-image.test.ts` and verified the live endpoint returned a valid `1200×630` PNG (`44,828` bytes).

### Alternative SMTP email adapter

I added Nodemailer SMTP support alongside Resend behind a shared `EmailProvider` interface (`src/lib/email/types.ts`) and extracted `renderReportEmail()` into `src/lib/email/template.ts`. `EMAIL_PROVIDER` defaults to `resend` for backward compatibility and accepts `smtp` with TLS (`>= 1.2`), bounded timeouts, `pool: false`, and zero automatic retries or cross-provider fallback. Because SMTP has no native idempotency and drops after `DATA` can be ambiguous, persistent DB `idempotency_key` blocks duplicates and `uncertain` timeouts return an honest message while preserving the saved report link.

Live local check: Resend delivered a test email to my own Resend account address, and Nodemailer Gmail SMTP delivered to an external recipient — **however, the Gmail SMTP email landed in spam**. Moving to a verified custom sending domain with proper SPF/DKIM/DMARC alignment and testing production email deliverability remain open items for Day 6 / post-launch.

### UI polish, deployment & pre-submission fixes

- Removed the hero reassurance row (`Free to use · No login required · Your data stays local`) in `95381f2` and adjusted caption spacing, keeping privacy disclosures inside AI intake and report saving.
- Added a **Download image** button on `/report/[publicId]` (`74b5763`, `src/lib/reports/download-image.ts`) that reuses `/report/[publicId]/opengraph-image` to download `prefix-savings-report.png` (`1200×630`). Verified via real Playwright download against a local production server (`42,303` bytes, valid PNG signature, no overflow at `1440×900` or `360×800`).
- Read-only HTTP checks confirmed the Vercel deployment at `https://prefix-iota.vercel.app/` serves `/` (`200`), `/report/invalid-short-id` (`404`), and `/report/invalid-short-id/opengraph-image` (`200 image/png`). Production `POST` flows, live email delivery, and mobile Lighthouse scores remain pending manual verification.
- Fixed three items from the pre-submission audit: defaulted optional consultation and price-drop consent checkboxes to `false` with server-side intent/consent consistency, validated `UPSTASH_REDIS_REST_URL` as HTTPS in `readReportsWriteConfig()`, and added default homepage `openGraph`/`twitter` metadata plus a static `1200×630` card (`src/app/opengraph-image.tsx`) without overriding report-specific previews.
- Refreshed `docs/screenshots/` from the current production build using example workloads (no emails, credentials, or private report IDs).

## 2026-12-24 — Day 6 verification & submission prep

I checked the deployed app at `https://prefix-iota.vercel.app/` in Chrome Incognito and confirmed it works manually. I also ran one mobile Lighthouse audit in Chrome Incognito against the production Vercel deployment:

- Performance: `99/100`
- Accessibility: `93/100`
- Best Practices: `100/100`
- SEO: `100/100`

Those scores reflect a single run and can vary across runs. Manual production verification is kept separate from the automated suite (`119` Vitest unit tests + `31` Playwright browser tests = `150` total, all mocking external services).

I recorded and uploaded the walkthrough video to YouTube (`https://youtu.be/xpSXjb2rwLg`), saved the Chrome Incognito Lighthouse screenshot to `docs/screenshots/lighthouse-mobile.png`, updated `CUSTOMER_CONVERSATIONS.md` with anonymous outreach notes and research limitations (keeping outreach separate from the single completed interview with M.P.), and updated `README.md`, `BUILD_LOG.md`, `RETRO.md`, `TESTS.md`, and `PROJECT_CONTEXT.md`. Known limitations remain unchanged: the local Gmail SMTP test email landed in spam (production inbox deliverability with a verified custom domain is untested), quality tiers are unbenchmarked judgments, automatic price-drop alert emails aren't built, and `CUSTOMER_CONVERSATIONS.md` has 1 completed interview rather than 3.
