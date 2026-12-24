---
name: virtual-tryon-engine
description: Work on the virtual try-on studio - photo upload and storage, canvas resizing, garment placement, the Hugging Face VTON API route, and the fit preview fallback.
---

# Try-on engine

Flow: photo -> `preparePhoto` (resize, strip EXIF, find shoulders) -> IndexedDB -> `FitLayers` preview at once -> optional AI render through `/api/tryon`.

## Photos

- Resize on an offscreen canvas to `capabilities.tryOnMaxWidth`: 512 low, 768 mid, 1024 high.
- Save through `src/lib/tryon/wardrobe.ts` only (key `atelier:wardrobe:avatar`). It tolerates blocked storage.
- Photos stay on the device. The one exception is a tap on "Generate AI try-on", after `GET /api/tryon` says AI is available. Keep that order.

## Fit preview

- `placeGarment()` is the single formula. Units are shoulder widths, so it works on any photo.
- A product's `overlay` sets `widthRatio` (garment width / shoulder width) and `topOffset` (shoulder line to garment top, negative is above). Without one, category defaults apply.
- `detectAnchors()` returns null on busy backgrounds; `DEFAULT_ANCHORS` then applies and the shopper is told to drag.
- Every drag action needs a slider twin in `FitControls`.

## AI route

- Off unless `HF_TOKEN` or `HF_VTON_SPACE` is set.
- 15s default timeout (`tryOn.timeoutMs`, or `TRYON_TIMEOUT_MS`). The free Space usually takes 20-60s, so raise it when your host allows.
- `runTryOn()` never throws. New failure kinds go in `TryOnFallbackReason` plus a message in `useAiTryOn.ts`.
- Another Space: set `HF_VTON_SPACE`, `tryOn.endpoint`, `tryOn.supportedCategories`, and match the argument order in `vton-client.ts`.
- IDM-VTON is CC BY-NC-SA. A selling store needs a commercially licensed model.
