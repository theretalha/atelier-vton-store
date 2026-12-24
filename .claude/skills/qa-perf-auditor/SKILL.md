---
name: qa-perf-auditor
description: Verify the storefront on mobile with Playwright under the low tier (4x CPU slowdown) and the high tier. Use after any UI, try-on, bag or tier change and before shipping.
---

# Mobile QA

```bash
npm run build
npm start
```

In a second terminal:

```bash
npm run qa
```

Runs 375x812 at `?tier=low` with 4x CPU slowdown and `?tier=high`, side by side. Exit code 1 on failure, screenshots in `.qa/`.

## What it covers

Console errors, horizontal overflow, broken images, tier gating, search, photo upload and its stored width, garment switching, AI fallback, reload persistence, size and stock limits, the WhatsApp receipt, the footer switcher, product JSON-LD.

## Rules

- Test the production build. Dev mode timings mean nothing.
- Fix the cause, not the check. Never raise a timeout to hide a slow path on `low`.
- New user-facing flow: add a check on both tiers.
- Look at the screenshots. Passing checks don't prove the page looks right.
- If Chromium is missing: `npx playwright install chromium`.
