# Retrospective

## A bug from Phase 1

My workload cards initially had an invisible expand/collapse button. The browser tests could edit and duplicate workloads but timed out when they tried to collapse one. The cause was a CSS naming collision: the custom class `collapse` also matched Tailwind's visibility utility. Renaming it to `workload-toggle` restored the control, and the interaction tests passed.

This investigation happened during the Codex-assisted implementation. The test failure, fix and rerun are recorded in DEVLOG.md and TESTS.md.

## Decisions across the build

I've kept the first phase focused on baseline costs. The six-provider catalogue, quality tiers and optimization logic come next. I'll assess decisions I changed once there is more of the build to compare.

## Intake prompt evolution

I haven't implemented plain-English intake yet. Phase 4 will introduce the prompt, structured output, inferred-field review and manual fallback. There are no prompt experiments to report yet.

## How I used AI

I used OpenAI Codex for requirements analysis, official-source research, architecture, UI implementation, calculation logic, tests and documentation. The generated code was checked with lint, TypeScript, unit tests, a production build and browser tests. Browser testing caught the hidden workload toggle in the generated implementation; screenshot review caught mobile heading spacing.

Cost calculations use deterministic TypeScript, not an LLM. The app makes no runtime AI calls in Phase 1. AI assistance with building the project is separate from the intake feature planned for Phase 4.

## Self-rating

I'll assess the full project after the six-day build.
