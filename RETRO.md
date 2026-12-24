# Retrospective

This draft covers Days 1–5 using real work from the repo, with my self-rating included below.

## 1. Hardest bug encountered

The hardest bug was on Day 4 when clicking **Extract workload** returned `502 PROVIDER_UNAVAILABLE` in 2.9 seconds right after I configured `.env.local`. At first I couldn't tell if Redis, the Gemini API key, the model ID, or the payload was broken. I isolated the pieces one by one: a non-destructive Upstash Redis `PING` returned HTTP `200 PONG`, and a minimal structured-output request to `gemini-3.5-flash-lite` returned HTTP `200`. That narrowed the fault to the full request payload.

When I sent the exact `EXTRACTION_RESPONSE_JSON_SCHEMA`, Gemini returned HTTP `400 INVALID_ARGUMENT` saying the schema produced a constraint with too many states for serving. Combining `maxLength`, `minItems`/`maxItems`, and `minimum`/`maximum` across 27 fields blew past Gemini's grammar-compiler limit. Worse, `provider.ts` mapped every non-401/403 status to `unavailable`, hiding the real `400`. Removing those length, count, and numeric bounds from the provider-facing JSON Schema while keeping all strict bounds in Zod fixed it, and adding dev-only diagnostics stops future HTTP errors from being masked.

_(Earlier on Day 1, a Tailwind class collision hid the workload expand/collapse button because `collapse` matched Tailwind's utility; renaming it to `workload-toggle` fixed that too.)_

_(On Day 5, two more live runtime bugs appeared after builds and mocked tests passed: first, PostgreSQL `42501 permission denied for table reports` because `revoke all ... from public` removed direct `SELECT` access for `service_role` while `SECURITY DEFINER` inserts kept working, fixed with `202612230002_grant_service_role_select.sql`; second, `next/og` `ImageResponse` crashed at runtime with HTTP `500` because the `prefix.` `<div>` had two children without `display: "flex"` and `≋` triggered a failed `400` font fetch, fixed by using the inline SVG logo mark with explicit `display: "flex"` and 5 unmocked `ImageResponse` unit tests.)_

## 2. A decision I reversed

I originally tried to push every validation constraint (`maxLength`, `minItems`/`maxItems`, `minimum`, and `maximum`) straight into the JSON Schema sent to Gemini. My reasoning was that catching invalid outputs during decoding would be cleaner and safer than relying on server checks alone.

Live testing changed my mind. Gemini rejected the heavily bounded schema with HTTP `400`, so strict decoding actually broke extraction instead of protecting it. I reversed that approach and split responsibilities: Gemini gets a compact structural schema (field names, types, `required`, `additionalProperties: false`, and enums), while Zod (`rawExtractionResponseSchema`) remains the single strict gate on the server. The trade-off is that Gemini can occasionally produce an out-of-range value that triggers a `502`, yet the endpoint works reliably and every business limit lives in one TypeScript file.

A smaller Day 3 reversal followed the same pattern: browser screenshots showed zero-value waterfall steps looked like tiny savings bars, so I dropped those bars and printed `$0.00` explicitly.

## 3. Intake prompt evolution and a real breaking input

The first prompt passed all mocked tests, and I didn't hit a syntax crash from weird wording. Two real issues did show up once I moved from mocks to live `gemini-3.5-flash-lite` calls:

- **Schema compatibility error (not an input-specific prompt break):** The first live request failed because `EXTRACTION_RESPONSE_JSON_SCHEMA` had too many constraint states, not because of confusing user text. Simplifying the provider schema solved that separately from the prompt wording.
- **Live output mismatches on a real two-workload prompt:** Testing `"We run a support chatbot using GPT models, around 40k requests per month with long system prompts. We also have a nightly classification job processing 200k tickets per month."` exposed two issues in the output contract. First, both Gemini and the server emitted warnings about unresolved models, leaving duplicate messages in the review UI. Second, Gemini could write `"Assumed..."` or `"Inferred..."` inside `assumptions` while still tagging a field `explicit`. I tightened the prompt's provenance-consistency rule in `src/lib/ai/prompt.ts` and added deterministic `deduplicateWarnings()` and `reconcileProvenanceWithAssumptions()` helpers in `src/features/intake/schema.ts`.

## 4. How I used AI coding tools

I used OpenAI Codex in Days 1–3 and Google Antigravity / Gemini in Days 4–5 to help plan structure, check official docs, write TypeScript/React code, draft tests, and update docs. I ran `eslint`, `tsc --noEmit`, Prettier, Vitest, Playwright against the production build, and manual localhost browser checks on every change.

The app's cost math and eligibility checks stay completely deterministic in TypeScript; using AI to help build the project is separate from the runtime intake endpoint. Two real catches stood out during verification. First, the generated Playwright test `manual mode works when AI intake is disabled` only passed when `.env.local` didn't exist; once live keys were configured, it hit the real `/api/intake` route instead of mocking `503 AI_DISABLED`. Mocking that route fixed it so running E2E locally doesn't spend real API credits. Second, the first `BigInt` budget implementation used `0n`-style literals, which failed `tsc --noEmit` under the repo's `ES2017` target until I switched them to `BigInt(...)` calls.

## 5. Self-rating (1–10)

- **Discipline (8/10):** I kept a daily build log and shipped incremental commits across six distinct days (`Dec 19–24`), breaking the work into reviewable milestones rather than rushing everything into one push. Even with the demo video and production audit finished, I ran out of time inside the window to close two more full customer interviews.
- **Code quality (8/10):** Keeping deterministic pricing math out of React, enforcing strict Zod checks server-side, and maintaining `119` Vitest unit tests plus `31` Playwright tests gave me confidence to refactor without breaking baseline calculations. One weakness is relying on mocked tests for most backend routes; I should add real container-backed database and Redis integration tests earlier next time.
- **Design sense (7/10):** The responsive layouts, warm neutral palette, clear savings waterfall, and editable AI review screen look calm and readable on desktop and mobile. Still, several details took screenshot reviews to catch, like the hidden `collapse` toggle, tiny zero-value bars, and Satori breaking the OG image, so my first pass at visual edge cases can improve.
- **Problem-solving (7/10):** I isolated the root causes behind the Gemini `400` schema-state rejection, Supabase `42501` `SELECT` error, and `ImageResponse` runtime `500` instead of patching around them. Earlier error diagnostics and checking runtime behavior sooner would have saved debugging time.
- **Product thinking (8/10):** Showing full results before asking for email, defaulting optional consents to unchecked, refusing to guess ambiguous models, and disclosing caveats match how an engineer evaluates a cost tool. My main gap is validation: one completed interview isn't enough (additional outreach went unanswered within the deadline), model quality tiers remain unbenchmarked, and the local Gmail SMTP test email landed in spam.
