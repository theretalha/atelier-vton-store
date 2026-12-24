# Adding your own garment photos

Take a photo on your phone, drop it in a folder, run one command. You get a clean cut-out with no background, ready for the store and the try-on studio.

## One-time setup

You need Python 3.10 or newer.

```bash
pip install -r scripts/requirements.txt
```

## 1. Take the photo

- Lay the garment flat or hang it up, front facing you.
- Use a plain wall or sheet in a different colour from the garment.
- Shoot in daylight, straight on, with the whole garment in the picture.
- Let sleeves hang down and slightly out.

## 2. Name the file and drop it in `raw-garments/`

Use the product's slug, two underscores, then the colour:

```text
raw-garments/indus-linen-shirt__sage.jpg
raw-garments/indus-linen-shirt__indigo.jpg
```

JPG, PNG and WebP work. For iPhone HEIC photos, export as JPG first.

## 3. Run it

```bash
python scripts/prep-garments.py
```

The first run downloads the background-removal model (about 180 MB). After that it works offline.

Each photo becomes `public/products/<slug>/<colour>-flat.webp`. Add `--overwrite` to replace images that already exist.

## 4. Put it in the store

Open `raw-garments/manifest.json`. It lists each image path and the main colours found in the garment. Copy them into the product in `src/data/products.json`:

```json
{
  "name": "Sage",
  "hex": "#93a088",
  "images": {
    "model": "/products/indus-linen-shirt/sage-model.webp",
    "garmentFlatLay": "/products/indus-linen-shirt/sage-flat.webp",
    "detail": "/products/indus-linen-shirt/sage-detail.webp"
  }
}
```

`model` (worn) and `detail` (close-up) are normal photos. Save them as WebP in the same folder.

Optional: add `tryOn`, a copy of the flat image with the back of the collar erased, same size. The shopper's neck then shows through and the preview looks more natural. Without it, the studio uses the flat image.

## 5. Check the fit

Open the product in the try-on studio. If it sits too big or too high, change `overlay` in `products.json`:

- `widthRatio`: bigger number, wider garment.
- `topOffset`: smaller number, higher on the body.

## If a cut-out looks wrong

- Part of the garment is missing: retake it on a wall with more contrast.
- A hanger is still showing: crop it out of the photo first.
- "No garment found": the garment and background are too similar.

## About the demo photos

The photos that ship with the store are AI-generated; none of the people exist. Replace them with photos of your real stock before you sell, so shoppers see what they will receive.
