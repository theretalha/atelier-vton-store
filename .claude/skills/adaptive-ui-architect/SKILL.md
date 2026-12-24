---
name: adaptive-ui-architect
description: Build or change visual components so they adapt to the low, mid and high device tiers. Use when adding animation, blur, WebGL, parallax, tilt, zoom or any new storefront section.
---

# Adaptive UI

Read the tier from `useDeviceTier()`: `{ tier, capabilities, ready }`. Gate on `capabilities`, which already folds in `prefers-reduced-motion`.

| | low (Lite) | mid (Balanced) | high (Ultra) |
| --- | --- | --- | --- |
| Entrance | Shown at once | Framer Motion stagger | Same as mid |
| Hover | Colour only | Image crossfade | Tilt and spotlight |
| Backdrop | Flat colour | `backdrop-filter` | Same as mid |
| Extra | None | None | WebGL cloth, zoom loupe |

## Steps

1. Build the `low` version first. It must be complete: same content, same actions.
2. Entrances: wrap in `<Reveal index={n}>`. It loads Framer Motion only when motion is allowed.
3. Pointer light and tilt: spread `usePointerLight().handlers`, add `.tilt` or `.spotlight` when `.active`.
4. Heavy modules: `dynamic(() => import(...), { ssr: false })`, rendered only after checking `ready && capabilities.enableWebGL`.
5. CSS-only differences: `html[data-tier="low"]`, set before first paint.

## Rules

- Never import `framer-motion` outside a lazily loaded file.
- Loops pause off-screen and in hidden tabs, and cap at 30fps. Copy `FabricGrain.tsx`.
- Animate `transform` and `opacity` only.
- Anything that moves for over 5 seconds needs a pause button (see `Marquee.tsx`).
- Server HTML uses the low tier. Don't branch markup on tier before `ready`.

Check with `?tier=low`, `?tier=mid`, `?tier=high`.
