#!/usr/bin/env python3
"""Turn raw-photos/ into the demo store's images: cut-outs, colourways and close-ups.

    python scripts/build-catalog-assets.py [slug ...]

Colourways are recoloured from one shot in CIELAB. Only cloth close to the garment's base colour
moves, so skin, buttons, cords and embroidery keep theirs.
"""

from __future__ import annotations

import sys
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw-photos"
PRODUCTS = ROOT / "public" / "products"
MODELS = ROOT / "public" / "models"


@dataclass
class Item:
    base: str
    """Colour slug of the shot as photographed."""
    others: dict[str, str]
    """Other colour slugs and their target hex."""
    cloth: str = "upper"
    """Which cloth to recolour on the worn shot: upper, lower or full."""
    spread: float = 26.0
    """How far from the base colour (LAB units) still counts as this garment."""
    neck: list[tuple[float, float]] = field(default_factory=list)
    """Polygon of the visible neck opening on the trimmed flat-lay, as fractions of its size."""


ITEMS = {
    "margalla-overcoat": Item("camel", {"charcoal": "#3a3a3d", "olive": "#5b5d45"}, "upper", 34),
    "noor-zari-kurta": Item("ivory", {"bottle": "#234238", "maroon": "#5d2029"}, "full", 17),
    "indus-linen-shirt": Item("sage", {"chalk": "#e4dfd3", "indigo": "#34435e"}, "upper", 34),
    "saddar-boxy-hoodie": Item("graphite", {"clay": "#a4613f", "oat": "#d8cbb2"}, "upper", 30),
    "mehr-silk-anarkali": Item("emerald", {"rosewood": "#7f3541", "midnight": "#262c48"}, "full", 38),
    "kharadar-cargo-trouser": Item("moss", {"sand": "#b9a27c", "ink": "#2d2e33"}, "lower", 32),
}
PRESETS = ["model-aisha", "model-bilal", "model-zara"]


# --- colour ------------------------------------------------------------------

M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
WHITE = np.array([0.95047, 1.0, 1.08883])


def to_lab(rgb: np.ndarray) -> np.ndarray:
    c = rgb.astype(np.float32) / 255
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    xyz = c @ M.T / WHITE
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def to_rgb(lab: np.ndarray) -> np.ndarray:
    y = (lab[..., 0] + 16) / 116
    f = np.stack([y + lab[..., 1] / 500, y, y - lab[..., 2] / 200], -1)
    xyz = np.where(f > 0.2069, f**3, (f - 16 / 116) / 7.787) * WHITE
    c = np.clip(xyz @ np.linalg.inv(M).T, 0, 1)
    c = np.where(c > 0.0031308, 1.055 * c ** (1 / 2.4) - 0.055, 12.92 * c)
    return (np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)


def recolor(image: Image.Image, cloth: np.ndarray, target_hex: str, spread: float) -> Image.Image:
    """`cloth` is a 0..1 mask of where the garment may be."""
    rgba = np.asarray(image.convert("RGBA"))
    lab = to_lab(rgba[..., :3])
    solid = cloth > 0.6
    base = np.median(lab[solid], axis=0)

    # Shadows and highlights shift lightness far more than hue, so weigh lightness lightly.
    d = np.sqrt((0.3 * (lab[..., 0] - base[0])) ** 2 + (lab[..., 1] - base[1]) ** 2 + (lab[..., 2] - base[2]) ** 2)
    weight = np.clip((spread - d) / (spread * 0.35), 0, 1) * cloth
    weight = np.asarray(Image.fromarray((weight * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))) / 255

    target = to_lab(np.array([[int(target_hex[i : i + 2], 16) for i in (1, 3, 5)]], np.uint8))[0]
    # Dark cloth shows less contrast than light cloth, and the reverse.
    contrast = float(np.clip((target[0] + 25) / (base[0] + 25), 0.5, 1.35))
    out = lab.copy()
    out[..., 0] = np.clip(target[0] + (lab[..., 0] - base[0]) * contrast, 0, 100)
    out[..., 1:] = target[1:] + (lab[..., 1:] - base[1:]) * 0.45
    mixed = lab + (out - lab) * weight[..., None]
    return Image.fromarray(np.dstack([to_rgb(mixed), rgba[..., 3]]), "RGBA")


# --- cut-outs ------------------------------------------------------------------


def cut_out(photo: Image.Image, session) -> Image.Image:
    return remove(photo.convert("RGB"), session=session, post_process_mask=False).convert("RGBA")


def trim(image: Image.Image) -> Image.Image:
    box = image.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
    return image.crop(box) if box else image


def open_neck(flat: Image.Image, polygon: list[tuple[float, float]]) -> Image.Image:
    """Clears the lining seen through the neck opening, with a soft edge."""
    hole = Image.new("L", flat.size, 255)
    ImageDraw.Draw(hole).polygon([(x * flat.width, y * flat.height) for x, y in polygon], fill=0)
    alpha = np.asarray(flat.getchannel("A"), np.float32) * np.asarray(hole.filter(ImageFilter.GaussianBlur(1.2))) / 255
    out = flat.copy()
    out.putalpha(Image.fromarray(alpha.astype(np.uint8)))
    return out


def cloth_mask(photo: Image.Image, kind: str, session) -> np.ndarray:
    """u2net_cloth_seg stacks three masks vertically: upper body, lower body, full body."""
    stacked = remove(photo.convert("RGB"), session=session, only_mask=True).convert("L")
    w, h = photo.size
    parts = [np.asarray(stacked.crop((0, h * i, w, h * (i + 1))), np.float32) / 255 for i in range(stacked.height // h)]
    if kind == "full" or len(parts) < 3:
        return np.max(parts, axis=0)
    return parts[0 if kind == "upper" else 1]


def save(image: Image.Image, path: Path, quality: int, max_side: int = 1280) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image = image.copy()
    image.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    image.save(path, "WEBP", quality=quality, method=6)


def main() -> None:
    wanted = set(sys.argv[1:])
    cutter = new_session("isnet-general-use")
    segmenter = new_session("u2net_cloth_seg")

    for slug, item in ITEMS.items():
        if wanted and slug not in wanted:
            continue
        out = PRODUCTS / slug

        shots: dict[str, tuple[Image.Image, np.ndarray, int]] = {}
        if (path := RAW / f"{slug}__flat.png").exists():
            flat = trim(cut_out(Image.open(path), cutter))
            shots["flat"] = (flat, np.asarray(flat.getchannel("A"), np.float32) / 255, 88)
        if (path := RAW / f"{slug}__model.png").exists():
            photo = Image.open(path).convert("RGB")
            shots["model"] = (photo, cloth_mask(photo, item.cloth, segmenter), 84)
        if (path := RAW / f"{slug}__detail.png").exists():
            photo = Image.open(path).convert("RGB")
            shots["detail"] = (photo, np.ones((photo.height, photo.width), np.float32), 82)

        for kind, (image, mask, quality) in shots.items():
            painted = {item.base: image}
            painted |= {colour: recolor(image, mask, hex_, item.spread) for colour, hex_ in item.others.items()}
            for colour, shot in painted.items():
                save(shot if kind == "flat" else shot.convert("RGB"), out / f"{colour}-{kind}.webp", quality)
                if kind == "flat" and item.neck:
                    save(open_neck(shot, item.neck), out / f"{colour}-tryon.webp", quality)
        print(slug, ", ".join(shots) or "no photos yet")

    for name in PRESETS:
        path = RAW / f"{name}.png"
        if not path.exists() or (wanted and name not in wanted):
            continue
        photo = Image.open(path).convert("RGB")
        save(photo, MODELS / f"{name}.webp", 84)
        save(cut_out(photo, cutter), MODELS / f"{name}-cutout.webp", 88)
        print(name)


if __name__ == "__main__":
    main()
