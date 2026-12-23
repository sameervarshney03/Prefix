# Architecture

This doc separates what is implemented today (through Day 5, deployed at `https://prefix-iota.vercel.app/`) from future scaling ideas.

## Current system architecture (Days 1–5)

```mermaid
flowchart LR
  User[User] --> Mode{Input mode}
  Mode -->|"Manual"| Form[React Hook Form + WorkloadRow]
  Mode -->|"Plain English"| IntakeUI[IntakePanel]
  IntakeUI -->|"POST /api/intake (<=16KB)"| Route[Next.js Route Handler]
  Route --> Cfg[Fail-closed env & model pricing check]
  Cfg --> RL[Upstash Redis Lua rate limiter]
  RL --> Budget[Upstash Redis Lua budget reserve]
  Budget --> Gemini[Gemini 3.5 Flash-Lite REST]
  Gemini --> Norm[Strict Zod + deterministic normalizer]
  Norm --> Review[IntakeReview with provenance badges]
  Review -->|"Explicit confirm"| Form
  Form --> Schema[Zod workloadsSchema]
  Schema --> Store[Versioned localStorage]
  Schema --> Engine[Pure baseline + optimizer engine]
  Catalog[Pricing catalog + tiers] --> Schema
  Catalog --> Engine
  Engine --> Dashboard[ResultsDashboard + simulator]
```

## Two workload flows

**Manual flow:** Users edit rows in `WorkloadRow` managed by React Hook Form. Zod (`src/features/workloads/schema.ts`) validates every change against `src/features/pricing/catalog.ts`. Valid drafts persist in `localStorage` under `prefix.workloads.v1`. Invalid drafts show field errors, suppress totals, and never overwrite saved valid data.

**Plain-English intake flow:** Users type up to 3,000 characters in `IntakePanel` and click **Extract workload**. `POST /api/intake` validates content type, enforces a streaming `16,384`-byte body cap, checks config, checks Redis rate limits, reserves worst-case cost in micro-USD, calls Gemini once, validates and normalizes the JSON, and returns draft workloads. The browser shows `IntakeReview` without calculating costs or saving the raw text. Only after the user fills missing fields and clicks **Confirm & load into calculator** do workloads enter the manual form (append or replace).

## Stack and responsibilities

- **Next.js 16.5.3 App Router + React 19 + strict TypeScript:** Statically prerenders the landing page (`○ /`) and default social card (`○ /opengraph-image`), and runs API routes and public report pages dynamically on Node.js (`ƒ /api/intake`, `ƒ /api/reports`, `ƒ /api/reports/[publicId]`, `ƒ /report/[publicId]`, `ƒ /report/[publicId]/opengraph-image`). Keeps React out of pricing and math modules so the same engine runs identically in both the browser and the server.
- **Tailwind CSS v4 + Lucide + Motion:** Simple utility styling with CSS custom properties for Prefix's warm off-white, charcoal, and emerald palette. Motion is limited to the hero preview and honors `prefers-reduced-motion`.
- **React Hook Form + Zod v4:** RHF holds transient invalid draft inputs smoothly; Zod guards every trust boundary (form, `localStorage`, API request, LLM output, and optimizer input).
- **Native `fetch` + Node `crypto`:** Calling Gemini REST `v1beta` and Upstash Redis REST directly avoids heavy SDK dependencies and hidden automatic retries.
- **Testing:** Vitest for pure unit/security/route tests, Playwright (Chrome/Chromium) against the production build for browser flows, ESLint and Prettier for quality gates.

**Client responsibilities:** draft state, `localStorage` persistence, manual editing, review editing, deterministic local cost/optimization display, and what-if simulation.

**Server responsibilities:** loading secrets, enforcing body/input bounds, hashing trusted client IPs, atomic Redis rate limiting and daily spend reservations, calling Gemini with structured output, strict Zod validation, deterministic shorthand/unit conversion, warning deduplication, and provenance reconciliation.

## Pricing catalog and cost pipeline

`src/features/pricing/catalog.ts` holds 18 dated model snapshots (`2026-12-20.1`) across six providers. Standard input/output rates stay separate from `cache`, `batch`, and `longContext` fields. Unknown and unsupported terms are explicit states rather than `$0`. `scripts/generate-pricing-sources.mjs` generates `PRICING_SOURCES.md` from the same file.

`src/features/models/tiers.ts` stores task-specific placements (`Frontier`, `Standard`, `Economy`) and minimum capability flags for all six task categories. `resolvePricing()` switches all tokens to long-context rates when input exceeds a model's verified threshold (OpenAI `> 272,000`, Claude Haiku 5.5 `> 100,000`). Mistral models remain available for manual baseline calculations but are excluded from recommendations until maximum output limits are verified.

`src/lib/optimization/engine.ts` enumerates complete scenarios (baseline, current model with levers, eligible replacement with and without levers, and easy-request routing split) and picks the cheapest total monthly cost. Ties favor simpler setups. It builds one ordered ledger so savings never double-count:

`baseline - (model + routing + batch + cache) = optimized`

Model replacement and routing are mutually exclusive candidates. Batch applies only to user-marked batch-eligible requests where verified batch rates exist (excluding long-context requests where only short-context batch rates are recorded). Prompt caching applies only to Claude models where full read/write/TTL terms are verified, charges a cold write on the first projected request plus misses, and stays `$0` unless net savings are positive. The hypothetical 20% Meterline commitment applies only to the remaining optimized spend and is shown separately.

## Gemini structured output and validation

`buildIntakeSystemPrompt()` (`src/lib/ai/prompt.ts`) builds instructions dynamically from `catalog.ts` and `workloads/schema.ts` so there is no second model list. User input is wrapped in `<user_workload_description>` tags with literal closing tags escaped.

`src/features/intake/schema.ts` splits extraction validation from final `workloadsSchema` validation so incomplete drafts can be reviewed safely:

- `EXTRACTION_RESPONSE_JSON_SCHEMA` (sent to Gemini) keeps object shape, `required`, `additionalProperties: false`, and enums, but omits `minLength`/`maxLength`, `minItems`/`maxItems`, and `minimum`/`maximum` because Gemini returned HTTP `400 INVALID_ARGUMENT` (`"too many states for serving"`) on the bounded schema.
- `rawExtractionResponseSchema` (Zod on the server) enforces every strict range, length, array limit, finite-number check, and unknown-key rejection.
- TypeScript handles shorthand parsing (`40k`, `~2M`) and calendar conversions (`daily × 30`, `weekly × 52/12`, `yearly / 12`).
- `resolveCatalogProviderAndModel()` clears hallucinated IDs, unsupported providers, mismatched pairs, and unsupported legacy models like `GPT-4o`.
- `deduplicateWarnings()` drops redundant LLM model warnings when a canonical server warning exists.
- `reconcileProvenanceWithAssumptions()` coerces `explicit` badges to `inferred` if an assumption note marks the field as assumed, estimated, or inferred.

## Rate limiting and daily spend cap

- **Rate limiting (`src/lib/security/rate-limit.ts`):** Reusable atomic fixed-window Lua script on Upstash Redis (`prefix:rl:v1:<namespace>:<hmacKey>`). Intake uses `5` requests per `10` minutes per IP (`intake`) and returns HTTP `429` with `Retry-After`. Report creation and email delivery reuse the same helper under separate namespaces: `reports` (`5/10m/IP`), `report-email` (`1/10m/recipient`), and `report-email-daily` (`100/UTC day`).
- **IP privacy (`src/lib/security/client-ip.ts`):** Reads only `x-vercel-forwarded-for` on Vercel or an explicit `TRUSTED_IP_HEADER` elsewhere. Missing headers collapse into `"untrusted-client"` instead of trusting spoofable `x-forwarded-for`. Raw IPs are hashed with `HMAC-SHA256(RATE_LIMIT_SECRET, ip)` (truncated to 32 hex chars).
- **Atomic daily budget (`src/lib/ai/budget.ts`):** Calculates a conservative worst-case reservation in integer micro-USD using `BigInt` upward rounding over `systemPromptBytes + jsonSchemaBytes + userPayloadBytes` (`× 5/4 + 512` overhead tokens) plus `maxOutputTokens = 4,096` (covers response and thinking tokens) and a `+10%` margin. For `gemini-3.5-flash-lite` (`$0.30/1M` input, `$2.50/1M` output, checked `2026-12-22`), reservations are around `$0.014–$0.018` per request.
- **UTC boundary and failure safety:** Keys use `prefix:ai:budget:v1:<YYYY-MM-DD>` (48h TTL) computed once before reserving, so cross-midnight calls stay pinned to their reservation day. Reservations are never released on timeout (`15s`), network errors, invalid JSON, or HTTP `5xx`. `AI_DAILY_BUDGET_USD` cannot exceed `5.00` (default `4.50`).

## Failure handling, privacy, and secrets

- Missing config, `AI_INTAKE_ENABLED=false`, unverified model IDs, Redis errors, exhausted budget, and provider failures all **fail closed** and leave the manual calculator working.
- Existing manual workloads are never overwritten on extraction failure.
- Dev-only structured diagnostics (`NODE_ENV !== "production"`) record stage, HTTP status, Google error status, and Zod paths with API keys scrubbed; raw user text is never logged.
- Only confirmed, validated workloads persist in `localStorage`. Secrets live exclusively in server-side env vars and `.env.local` (git-ignored).

## Current limitations

- App-level `$5/day` cap protects only this app's `POST /api/intake` route; it cannot stop someone from spending the same Gemini key outside Prefix.
- Model pricing and quality tiers are checked snapshots, not live feeds or benchmark runs across a unified test set.
- Output limits for Mistral models and cache write/storage terms for several non-Claude providers remain unverified.
- No analytics SDK, automatic price-drop alert scheduler, or live traffic data exists yet.
- During local testing, the Nodemailer Gmail SMTP message landed in spam. Production inbox deliverability has not been verified yet; testing with a verified custom sending domain (SPF/DKIM/DMARC) remains pending.
- Public report API responses cache briefly (`s-maxage=300`), so revoking a report can take up to five minutes to propagate through edge caches.
- Optimizer time complexity is `O(W × M log M)` where `W <= 20` and `M = 18` — instantaneous in both browser and server routes.

## Persistence, email, and public report flow (Day 5)

```mermaid
flowchart LR
  Dashboard[ResultsDashboard] -->|"Full results visible first"| Panel[SaveReportPanel]
  Panel -->|"POST /api/reports (<=32KB)"| Route[Reports Route Handler]
  Route --> RL[Redis Lua IP limit 5/10m]
  RL --> Engine[Server optimizeReport recalculation]
  Engine --> RPC["Supabase RPC: create_report_with_lead"]
  RPC --> DB[(reports + leads + report_leads + RLS)]
  RPC --> EmailLimit[Redis recipient cooldown + daily cap]
  EmailLimit --> EmailAdapter["EmailProvider interface (EMAIL_PROVIDER)"]
  EmailAdapter -->|"resend (default)"| Resend[Resend REST + Idempotency-Key]
  EmailAdapter -->|"smtp"| SMTP[Nodemailer SMTP TLS >= 1.2]
  Resend --> Status[Update email_status]
  SMTP --> Status
  Share["GET /report/:publicId"] --> Allowlist[Explicit PublicReportView allowlist]
  Allowlist --> Page[Read-only report page + Download PNG + noindex]
  Allowlist --> OG["1200x630 ImageResponse OG"]
```

- **Database schema (`supabase/migrations/202612230001_prefix_reports.sql` + `202612230002_grant_service_role_select.sql`):** Three tables: `public.reports` (immutable sanitized snapshots keyed by random `public_id`), `public.leads` (private email, optional company/role/spend band, explicit intent and consent flags), and `public.report_leads` (join table holding `idempotency_key` and email delivery state). RLS is enabled on all three with all permissions revoked from `public`, `anon`, and `authenticated`. `service_role` gets execute on the two RPCs and explicit `SELECT` on `public.reports` (no direct table grants on `leads` or `report_leads`).
- **Config validation (`src/lib/reports/config.ts`):** Requires HTTPS URLs for `SUPABASE_URL`, `UPSTASH_REDIS_REST_URL`, and `APP_URL` in production (allowing `localhost`/`127.0.0.1` for local tests), plus `RATE_LIMIT_SECRET` ≥ 16 chars.
- **Transactional writes and explicit consent:** `public.create_report_with_lead(...)` uses `pg_advisory_xact_lock(hashtextextended(p_idempotency_key, 0))` so concurrent retries cannot create duplicate reports or leads. Optional consultation and price-drop checkboxes default to `false` in `SaveReportPanel`; `createAndDeliverReport()` enforces consistency between server-computed `savingsBand`, `intent`, and explicit consent flags.
- **Server-authoritative math:** `createReportRequestSchema` uses `z.strictObject` (rejecting client-supplied savings/totals) and `createAndDeliverReport()` recalculates the entire optimization report with `optimizeReport()`.
- **Public privacy boundary (`src/features/reports/public.ts`):** `buildPublicReportSnapshot()` and `serializePublicReport()` explicitly allowlist fields and replace user-entered workload names with generic labels (`"Workload 1 · Chat"`). Emails, companies, roles, lead UUIDs, internal report UUIDs, delivery metadata, idempotency keys, and raw descriptions are never persisted in `report_snapshot` or returned by `/api/reports/[publicId]`, `/report/[publicId]`, or `opengraph-image.tsx`. The **Download image** button (`src/lib/reports/download-image.ts`) fetches `/report/[publicId]/opengraph-image` directly and downloads `prefix-savings-report.png`.
- **Social metadata:** The homepage serves a static `1200×630` card via `src/app/opengraph-image.tsx` alongside default `openGraph`/`twitter` metadata in `src/app/layout.tsx` (without overriding `images`), while `/report/[publicId]/page.tsx` explicitly overrides metadata with the report's dynamic card.
- **Email delivery lifecycle (`src/lib/email/`):** Provider-independent `EmailProvider` interface (`types.ts`) with shared `renderReportEmail()` HTML + plain-text template (`template.ts`). `resolveEmailProvider()` (`provider.ts`) selects `resend` (default REST adapter in `resend.ts`, `Idempotency-Key: report-email/<publicId>`, 10s timeout) or `smtp` (Nodemailer adapter in `smtp.ts`, Node.js runtime, TLS `>= 1.2` via implicit TLS or `requireTLS`, bounded 8s connect/greeting + 10s socket timeouts, `pool: false`, zero retries). Providers never auto-fallback on failure. Report links always use configured `APP_URL`, never untrusted `Host` headers. Persistent DB `idempotency_key` prevents duplicate sends across retries; SMTP timeouts after `DATA` are flagged honestly as `uncertain` without retrying automatically. If email fails, times out, hits cooldown, or isn't configured, the persisted report is preserved and returned with its usable link.
- **Abuse protection:** Reuses `createRateLimiter()` with separate namespaces: `reports` (`5` req / `10` min / hashed IP), `report-email` (`1` email / `10` min / hashed email), and `report-email-daily` (`100` emails / UTC day).

## Planned architecture (10,000 reports/day)

**Not yet implemented:**

- **Production verification & deliverability:** Run live incognito checks on `https://prefix-iota.vercel.app/` (extraction, report persistence, email delivery, social previews, mobile Lighthouse) and configure a custom sending domain with SPF/DKIM/DMARC.
- **At 10,000 reports/day:** Stateless route handlers behind CDN caching for immutable report pages and versioned pricing snapshots; indexed Postgres lookups and idempotent report/email writes; background queue for email retries; shared Upstash Redis sized for peak rate-limit and budget traffic; structured telemetry (real token usage vs. conservative reservations) and alert thresholds; explicit data retention policies. Measure actual traffic before adding queues or read replicas.
