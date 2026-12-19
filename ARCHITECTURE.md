# Architecture

## Implemented in Phase 1

```mermaid
flowchart LR
  Page[Next.js server page] --> UI[Client workload form]
  UI --> Schema[Zod workload validation]
  Schema --> Engine[Pure baseline cost engine]
  Catalog[Versioned official pricing snapshot] --> Schema
  Catalog --> Engine
  Engine --> Summary[Monthly and annual presentation]
  Schema --> Store[Versioned localStorage]
  Store --> UI
```

`src/features/workloads` owns domain validation and defaults. `src/features/pricing` owns provider records and provenance. `src/lib/calculations` contains no React or browser imports. `src/lib/storage` decodes untrusted persisted data. Components own presentation; no global store is needed. A maximum of 20 workloads bounds client work. Requests are integer counts up to one billion; average tokens may be fractional. These are product limits, not provider quotas.

React Hook Form owns in-progress values, including transient invalid values. Zod rejects non-finite numbers, invalid percentages, unknown provider/model pairs, excessive output and combined context overflow. Invalid drafts show field errors and suppress aggregate totals. Only valid drafts are persisted. A hydration gate prevents overwriting saved data with server defaults. Corrupt or obsolete drafts fall back safely. Storage access failures leave a functioning session.

The design uses warm off-white, charcoal and emerald tokens, native controls, system typography, tabular money, visible focus and responsive grids. Motion is restricted to the interactive preview; reduced-motion preferences are respected. Recharts, shadcn, Supabase, Resend and Redis are deferred until needed.

## Planned end-to-end flow

Plain-English input -> server rate limit and atomic budget reservation -> bounded structured LLM output -> Zod validation -> editable review with inferred-field markers -> deterministic optimization -> private database report -> redacted public URL and dynamic OG image -> transactional email. All arrows in this paragraph are future work.

Only intake may use an LLM. Planned timeout, input/token bounds, per-IP shared rate limits and atomic daily spend reservations must fail closed at $5/day. Provider usage reconciliation must include concurrent requests, failures and retries; an in-process counter is insufficient. Manual entry remains available after timeout or cap exhaustion.

Optimization must produce an ordered cost ledger, not sum independent savings estimates. Model eligibility and task-specific quality evidence precede caching, batch, routing and the explicitly assumed 20% committed-capacity discount. Define provider compatibility and exclusivity before implementing any combination.

At 10,000 reports/day: stateless endpoints, indexed Postgres report IDs, shared Redis budgets, idempotent writes/email jobs, cached immutable price versions and public report rendering, explicit retention and observability. Measure demand before adding infrastructure. No scaling or latency results have been measured.
