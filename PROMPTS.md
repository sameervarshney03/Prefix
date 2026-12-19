# Intake prompts

I haven't added an intake prompt or runtime LLM call yet. Phase 1 uses manual entry and deterministic calculations.

The manual workload schema is in `src/features/workloads/schema.ts`. The extraction schema planned for Phase 4 will also need inferred-field provenance and review status.

When I build intake, I'll record the full prompts, schema, model version, input and output limits, timeout behavior and evaluation cases here. I'll preserve actual failed inputs and prompt revisions and add tests for invalid model output.
