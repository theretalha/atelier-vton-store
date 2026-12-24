# Atelier VTON: rulebook

White-label Next.js (App Router) storefront with virtual try-on. TypeScript strict, Tailwind v4, no database.

@AGENTS.md

## Commands

| Task | Command |
| --- | --- |
| Dev server | `npm run dev` |
| Production build (type-checks too) | `npm run build` |
| Lint | `npm run lint` |
| Mobile QA, needs a running server | `npm run qa` (`QA_URL=` to point elsewhere) |

Before calling work done: lint, build, then `npm run qa` against `npm start`.

## The four rules

1. **Hardware-adaptive tiers (`low` | `mid` | `high`).** Heavy visuals and the try-on engine read `useDeviceTier()` and gate on `capabilities`, never on user agent or screen size. On `low`: no WebGL or canvas loops, no `backdrop-filter`, no Framer Motion download, photos capped at 512px. Table: `src/lib/device-tier.ts`.
2. **Repository pattern.** UI never imports `products.json`; ESLint blocks it. Server code imports `productRepo` from `@/lib/repository`; client components receive products as props or from `useShop()`. Swapping databases means editing `src/lib/repository/index.ts`.
3. **White-label config.** Brand, copy, currency, WhatsApp, stock thresholds and colours live in `src/config/store.config.ts`. No brand names or hex colours in components: use `bg-ink`, `text-gold` and friends.
4. **Zero-crash try-on.** Every AI failure becomes `{ mode: "fallback", reason }` with HTTP 200, and the shopper keeps the interactive fit preview. Label it honestly: "Fit preview" and "AI render" are different things.

## Map

- `src/config/store.config.ts` branding and settings
- `src/lib/repository/` types, JSON adapter, Supabase stub, shared `filterProducts`
- `src/lib/device-tier.ts`, `src/context/DeviceTierContext.tsx` tier engine
- `src/lib/tryon/` photo prep, body anchors, garment placement, IndexedDB, Hugging Face client (server-only)
- `src/app/api/tryon/route.ts` validation, throttle, AI call
- `src/components/TryOnDrawer.tsx`, `FittingStage.tsx`, `FitLayers.tsx` the studio

## Gotchas

- `cacheComponents` is on: no `runtime` or `dynamic` route exports; wrap uncached reads in `"use cache"` or `<Suspense>`.
- State that must survive a reload uses `createStore` in `src/lib/store.ts`, which is hydration-safe. Don't read `localStorage` during render.
- Drawers are native `<dialog>`. Don't add focus traps, `aria-modal` or body scroll locks.
- New `next/image` quality values must also go in `images.qualities` in `next.config.ts`.
- The default AI Space (IDM-VTON) is licensed CC BY-NC-SA: demos only, not commercial use.

## Skills

`.claude/skills/`: adaptive-ui-architect, virtual-tryon-engine, json-repo-inventory, visual-asset-pipeline, white-label-and-seo, qa-perf-auditor.
