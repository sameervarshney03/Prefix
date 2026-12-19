# Development log

## 2026-12-19 — Phase 1

I used Codex to build the foundation from an empty project directory. The implementation followed a review of all eight assignment pages. I kept this session limited to Phase 1: an original landing page, manual workload input, local persistence and independently testable baseline calculations.

The starter catalogue contains two Anthropic models checked against official pricing and specification pages. Both are labeled legacy; the current six-provider catalogue is next. I kept the dependency list limited to the features implemented so far.

## Verification

The final checks passed: 30 unit tests, six browser tests, lint, strict type checking, formatting and the production build. Browser checks covered desktop, tablet and 320px mobile layouts. The results and commands are in TESTS.md.

## Fixes during implementation

The workload toggle originally used the class name `collapse`, which conflicted with Tailwind's visibility utility. The browser tests caught the missing control, and changing the class to `workload-toggle` fixed it. A missing site icon caused a browser resource error; adding the icon resolved it. Screenshot review also caught missing spaces in mobile headings where line breaks were hidden.

Windows reserves port 3000 on this machine, so I configured the app to use port 4317. The Vitest config uses `.mts` for explicit ESM, and the PostCSS config uses a named export value to satisfy lint.
