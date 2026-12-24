---
name: visual-asset-pipeline
description: Turn raw garment photos into background-free WebP flat-lays with extracted colours, or rebuild the generated demo photography.
---

# Garment images

## Real photos from a store owner

```bash
pip install -r scripts/requirements.txt
python scripts/prep-garments.py
```

1. Put photos in `raw-garments/`, named `<product-slug>__<colour>.jpg`.
2. The script removes the background (`rembg`), trims, and writes `public/products/<slug>/<colour>-flat.webp`.
3. Copy the path and hex from `raw-garments/manifest.json` into `products.json`.
4. Open the studio and adjust the product's `overlay` until it sits on the shoulders.

Existing files are skipped; pass `--overwrite` to replace them. Owner-facing guide: `README_ASSETS.md`.

## Demo photography

`scripts/generate-catalog-photos.mjs` makes photoreal shots with Z-Image Turbo (Apache-2.0); every person is synthetic. `scripts/build-catalog-assets.py` cuts them out, makes the colourways and writes the store files.

## Rules

- Flat-lays: transparent, front-facing, tightly trimmed, longest side 1200px or less.
- Model and detail shots: portrait, 2:3 or 4:5.
- WebP only. Look at every cut-out before shipping; pale garments on pale walls lose edges.
- Don't put real people's photos in the repo without a signed release.
