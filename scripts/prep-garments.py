#!/usr/bin/env python3
"""Turn raw phone photos into store-ready garment assets.

    python scripts/prep-garments.py

Reads raw-garments/, removes each background, trims to the garment, and writes
public/products/<slug>/<colour>-flat.webp. Also writes raw-garments/manifest.json with each
garment's dominant colours and a products.json `colors` entry to paste. See README_ASSETS.md.

File naming: <product-slug>__<colour>.jpg   e.g. indus-linen-shirt__sage.jpg
Without "__colour" the colour is called "default".
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from pathlib import Path

from PIL import Image, ImageOps, ImageStat

ROOT = Path(__file__).resolve().parent.parent
EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def dominant_colors(garment: Image.Image, count: int = 3) -> list[str]:
    """Most common colours of the opaque pixels, ignoring soft edges, most frequent first."""
    small = garment.copy()
    small.thumbnail((200, 200))
    raw = small.convert("RGBA").tobytes()
    pixels = [tuple(raw[i : i + 3]) for i in range(0, len(raw), 4) if raw[i + 3] > 200]
    if not pixels:
        return []
    strip = Image.new("RGB", (len(pixels), 1))
    strip.putdata(pixels)
    indexed = strip.quantize(colors=8, method=Image.Quantize.MEDIANCUT)
    palette = indexed.getpalette() or []
    ranked = Counter(indexed.tobytes()).most_common(count)
    return ["#{:02x}{:02x}{:02x}".format(*palette[i * 3 : i * 3 + 3]) for i, _ in ranked]


def prepare(source: Path, session, max_side: int) -> Image.Image:
    from rembg import remove

    with Image.open(source) as raw:
        photo = ImageOps.exif_transpose(raw).convert("RGBA")  # phones store rotation in EXIF
    photo.thumbnail((2000, 2000), Image.Resampling.LANCZOS)
    # rembg always finds "something", even in an empty frame, so rule that out first.
    if ImageStat.Stat(photo.convert("L")).stddev[0] < 3:
        raise ValueError("photo looks blank")
    cut = remove(photo, session=session, post_process_mask=True)

    # Trim on solid pixels only; faint halo pixels would throw off the try-on placement.
    alpha = cut.getchannel("A")
    box = alpha.point(lambda a: 255 if a > 24 else 0).getbbox()
    solid = sum(alpha.histogram()[200:]) / (cut.width * cut.height)
    if box is None or solid < 0.02:
        raise ValueError("no garment found, try a plainer background")
    cut = cut.crop(box)
    cut.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    return cut


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--input", type=Path, default=ROOT / "raw-garments")
    parser.add_argument("--output", type=Path, default=ROOT / "public" / "products")
    parser.add_argument("--max-side", type=int, default=1200, help="longest side in px (default 1200)")
    parser.add_argument("--quality", type=int, default=88, help="WebP quality (default 88)")
    parser.add_argument("--model", default="isnet-general-use", help="rembg model name")
    parser.add_argument("--overwrite", action="store_true", help="replace files that already exist")
    args = parser.parse_args()

    if not args.input.is_dir():
        print(f"No folder at {args.input}. Create it and add photos.", file=sys.stderr)
        return 1
    sources = sorted(p for p in args.input.iterdir() if p.suffix.lower() in EXTENSIONS)
    if not sources:
        print(f"No photos in {args.input} ({', '.join(sorted(EXTENSIONS))}).", file=sys.stderr)
        return 1

    try:
        from rembg import new_session
    except ImportError:
        print("rembg is missing. Run: pip install -r scripts/requirements.txt", file=sys.stderr)
        return 1
    session = new_session(args.model)  # downloads the model once, then reuses it

    manifest, failures = [], 0
    for source in sources:
        name, _, colour = source.stem.partition("__")
        slug, colour_slug = slugify(name), slugify(colour) or "default"
        target = args.output / slug / f"{colour_slug}-flat.webp"
        if target.exists() and not args.overwrite:
            print(f"skip  {source.name}: {target.name} exists (use --overwrite)")
            continue
        try:
            garment = prepare(source, session, args.max_side)
        except Exception as error:  # one bad photo must not stop the batch
            failures += 1
            print(f"FAIL  {source.name}: {error}", file=sys.stderr)
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        garment.save(target, "WEBP", quality=args.quality, method=6)

        colors = dominant_colors(garment)
        manifest.append(
            {
                "source": source.name,
                "slug": slug,
                "garmentFlatLay": f"/products/{slug}/{target.name}",
                "width": garment.width,
                "height": garment.height,
                "dominantColors": colors,
                "colorEntry": {
                    "name": colour_slug.replace("-", " ").title(),
                    "hex": colors[0] if colors else "#808080",
                },
            }
        )
        print(f"ok    {source.name} -> {slug}/{target.name}  {' '.join(colors)}")

    if manifest:
        path = args.input / "manifest.json"
        path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        print(f"\n{len(manifest)} done. Colours and paths: {path}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
