---
doc: NOTES
purpose: "Observations that are not yet durable architecture or current state: open defects, deferred concerns, investigation notes, deliberate non-fixes, gotchas"
authority: reference
hosts_rules: []
mirrors_rules: []
last_reviewed: "2026-09-25"
---

# NOTES — kllasikWardrobe-1

> Each note has an ID (`N-###`, never reused), a date, a status (`open` · `deferred` · `deliberate non-fix` · `resolved`), and enough context to understand it later. Read before raising anything as new.

<!-- ### N-001 — <title>
**Date:** · **Status:** · **Context:** · **Decision / trigger to revisit:**
-->

### N-001 — `npm run lint` fails under Next.js 16.3.0
**Date:** 2026-12-03 · **Status:** open · **Context:** `package.json` defines `"lint": "next lint"`, which fails in Next.js 16.3.0 with `Invalid project directory provided, no such directory: ...\lint` because `next lint` was removed/changed in Next.js 16. · **Decision / trigger to revisit:** Left `package.json` untouched as pre-existing outside Scheduled Discounts scope; migrate `"lint"` script to ESLint CLI when Master authorizes tooling maintenance.
