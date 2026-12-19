## Day 1 — 2026-12-19

**Hours worked:** 2
**Shipped today:** I built the Phase 1 foundation with Codex: the landing page, workload builder, local draft storage, baseline cost engine, starter pricing catalogue, tests and CI configuration. The app runs locally; I haven't deployed it yet.
**Learned:** I learned how localStorage keeps my form data after a page refresh. I also understood why we check inputs to prevent invalid calculations, and why keeping the cost calculation code separate from the UI makes it easier to test and reuse.
**Stuck on:** Browser tests exposed a Tailwind class-name collision that hid the workload toggle. Renaming the class fixed it. Windows also reserved port 3000, so the app now uses port 4317.
**Tomorrow:** I'll research current models across all six providers, document their pricing constraints and build evidence-backed quality tiers.
