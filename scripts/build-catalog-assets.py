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
from scipy import ndimage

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
    """Which cloth to recolour on the worn shot: upper, lower, coat (worn open over a top) or full."""
    spread: float = 26.0
    """How far from the base colour (LAB units) still counts as this garment."""
    neck: list[tuple[float, float]] = field(default_factory=list)
    """Polygon of the visible neck opening on the trimmed flat-lay, as fractions of its size."""
    trim: list[tuple[float, float, float, float]] = field(default_factory=list)
    """Boxes on the flat-lay that hold embroidery. When set, everything outside them is plain cloth."""
    worn_trim: list[tuple[float, float, float, float]] = field(default_factory=list)
    """The same boxes for the worn shot."""
    detail_crop: tuple[float, float, float, float] = (0, 0, 1, 1)
    """Part of the close-up to keep, as left, top, right, bottom fractions."""
    match_flat: bool = False
    """Tint the worn shot and close-up to the flat-lay's shade."""
    by_hue: bool = False
    """Tell cloth from trim by hue. Suits strongly coloured cloth with gold work."""


ITEMS = {
    "margalla-overcoat": Item(
        "camel", {"charcoal": "#3a3a3d", "olive": "#5b5d45"}, "coat", 34,
        [(0.42, -0.02), (0.40, 0.022), (0.409, 0.128), (0.45, 0.215), (0.488, 0.29), (0.526, 0.215), (0.576, 0.128), (0.593, 0.017), (0.58, -0.02)],
    ),
    "noor-zari-kurta": Item(
        "ivory", {"bottle": "#234238", "maroon": "#5d2029"}, "full", 17,
        [(0.43, -0.02), (0.416, 0.018), (0.472, 0.043), (0.474, 0.071), (0.505, 0.079), (0.538, 0.071), (0.538, 0.046), (0.602, 0.031), (0.613, 0.018), (0.60, -0.02)],
        trim=[(0.36, 0, 0.66, 0.10), (0.43, 0.04, 0.59, 0.41), (0, 0.55, 0.22, 0.65), (0.78, 0.55, 1, 0.65)],
        worn_trim=[(0.45, 0.172, 0.573, 0.214), (0.486, 0.2, 0.537, 0.39), (0.28, 0.5, 0.37, 0.53), (0.652, 0.5, 0.735, 0.53)],
        detail_crop=(0.12, 0.24, 0.88, 1),
    ),
    "indus-linen-shirt": Item(
        "sage", {"chalk": "#e4dfd3", "indigo": "#34435e"}, "upper", 34,
        [(0.41, -0.02), (0.415, 0.05), (0.45, 0.10), (0.485, 0.125), (0.515, 0.165), (0.535, 0.13), (0.575, 0.10), (0.615, 0.05), (0.62, -0.02)],
    ),
    "saddar-boxy-hoodie": Item(
        "marl", {"clay": "#a4613f", "oat": "#d8cbb2"}, "upper", 30,
        [(0.40, -0.02), (0.33, 0.03), (0.37, 0.07), (0.41, 0.11), (0.46, 0.135), (0.50, 0.155), (0.55, 0.125), (0.60, 0.095), (0.64, 0.05), (0.66, 0.03), (0.60, -0.02)],
    ),
    "mehr-silk-anarkali": Item(
        "emerald", {"rosewood": "#7f3541", "midnight": "#262c48"}, "full", 38,
        [(0.33, -0.02), (0.35, 0.03), (0.40, 0.055), (0.47, 0.068), (0.53, 0.068), (0.60, 0.055), (0.65, 0.03), (0.67, -0.02)],
        by_hue=True,
        match_flat=True,
    ),
    "kharadar-cargo-trouser": Item(
        "moss", {"sand": "#b9a27c", "ink": "#2d2e33"}, "lower", 32,
        [(0.23, -0.02), (0.24, 0.004), (0.36, 0.02), (0.50, 0.026), (0.66, 0.02), (0.77, 0.004), (0.78, -0.02)],
        match_flat=True,
    ),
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


def hex_lab(code: str) -> np.ndarray:
    return to_lab(np.array([[int(code[i : i + 2], 16) for i in (1, 3, 5)]], np.uint8))[0]


def shade(lab: np.ndarray, cloth: np.ndarray) -> np.ndarray:
    """The garment's own colour. Folds drag the median down, so read lightness from lit cloth."""
    solid = lab[cloth > 0.6]
    return np.array([np.percentile(solid[:, 0], 65), *np.median(solid[:, 1:], axis=0)])


def recolor(image: Image.Image, cloth: np.ndarray, target: np.ndarray, item: Item, trim: list) -> Image.Image:
    """`cloth` is a 0..1 mask of where the garment may be."""
    rgba = np.asarray(image.convert("RGBA"))
    lab = to_lab(rgba[..., :3])
    solid = cloth > 0.6
    base = shade(lab, cloth)

    # Shadows and highlights shift lightness far more than hue, so weigh lightness lightly.
    d = np.sqrt((0.3 * (lab[..., 0] - base[0])) ** 2 + (lab[..., 1] - base[1]) ** 2 + (lab[..., 2] - base[2]) ** 2)
    weight = np.clip((item.spread - d) / (item.spread * 0.35), 0, 1)
    if item.by_hue:
        turn = np.degrees(np.arctan2(lab[..., 2], lab[..., 1]) - np.arctan2(base[2], base[1]))
        turn = np.abs((turn + 180) % 360 - 180)
        shadow = np.clip((16 - lab[..., 0]) / 6, 0, 1) * np.clip((9 - np.hypot(lab[..., 1], lab[..., 2])) / 3, 0, 1)
        weight = np.maximum(np.clip((58 - turn) / 14, 0, 1), shadow)
    if trim:
        h, w = cloth.shape
        plain = np.ones_like(cloth, bool)
        for x0, y0, x1, y1 in trim:
            plain[int(y0 * h) : int(y1 * h), int(x0 * w) : int(x1 * w)] = False
        weight = np.where(plain, 1, weight)
    weight = weight * cloth
    weight = np.asarray(Image.fromarray((weight * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))) / 255

    # Dark cloth shows less contrast than light cloth, and the reverse.
    contrast = float(np.clip((target[0] + 25) / (base[0] + 25), 0.5, 1.0))
    # Leave headroom, or the lit side of pale cloth blows out to flat white.
    lift = float(np.percentile(lab[solid][:, 0], 97) - base[0])
    contrast = min(contrast, max(97 - float(target[0]), 3) / max(lift, 1))
    out = lab.copy()
    out[..., 0] = np.clip(target[0] + (lab[..., 0] - base[0]) * contrast, 0, 100)
    out[..., 1:] = target[1:] + (lab[..., 1:] - base[1:]) * 0.25
    mixed = lab + (out - lab) * weight[..., None]
    return Image.fromarray(np.dstack([to_rgb(mixed), rgba[..., 3]]), "RGBA")


# --- cut-outs ------------------------------------------------------------------


def cut_out(photo: Image.Image, session) -> Image.Image:
    cut = remove(photo.convert("RGB"), session=session, post_process_mask=False).convert("RGBA")
    # White labels and buttons get mistaken for background. Fill small enclosed holes only:
    # the gap between a sleeve and the body is larger, and must stay open.
    alpha = np.asarray(cut.getchannel("A")).copy()
    holes, count = ndimage.label(alpha < 128)
    border = set(np.unique(np.concatenate([holes[0], holes[-1], holes[:, 0], holes[:, -1]])))
    sizes = np.bincount(holes.ravel())
    for i in range(1, count + 1):
        if i not in border and sizes[i] < alpha.size * 0.002:
            alpha[ndimage.binary_dilation(holes == i, iterations=3)] = 255
    # Pull the edge in slightly so no studio backdrop shows as a halo.
    alpha = np.clip((alpha.astype(np.float32) - 96) / 150, 0, 1) * 255
    out = photo.convert("RGBA")
    out.putalpha(Image.fromarray(alpha.astype(np.uint8)))
    return out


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


def refine(mask: np.ndarray, photo: Image.Image, radius: int = 7, eps: float = 2e-4) -> np.ndarray:
    """Guided filter: snaps the segmenter's coarse, stair-stepped edge to the edge in the photo."""
    guide = np.asarray(photo.convert("L"), np.float64) / 255
    blur = lambda a: ndimage.uniform_filter(a, 2 * radius + 1)  # noqa: E731
    mean_g, mean_m = blur(guide), blur(mask)
    slope = (blur(guide * mask) - mean_g * mean_m) / (blur(guide * guide) - mean_g**2 + eps)
    soft = blur(slope) * guide + blur(mean_m - slope * mean_g)
    return np.clip((soft - 0.3) / 0.45, 0, 1).astype(np.float32)


def cloth_mask(photo: Image.Image, kind: str, session) -> np.ndarray:
    """u2net_cloth_seg stacks three masks vertically: upper body, lower body, full body."""
    stacked = remove(photo.convert("RGB"), session=session, only_mask=True).convert("L")
    w, h = photo.size
    parts = [np.asarray(stacked.crop((0, h * i, w, h * (i + 1))), np.float32) / 255 for i in range(stacked.height // h)]
    mask = np.max(parts, axis=0) if kind == "full" or len(parts) < 3 else parts[("upper", "lower", "coat").index(kind)]
    return refine(ndimage.binary_closing(mask > 0.5, iterations=2).astype(np.float64), photo)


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
            x0, y0, x1, y1 = item.detail_crop
            photo = photo.crop((round(x0 * photo.width), round(y0 * photo.height), round(x1 * photo.width), round(y1 * photo.height)))
            shots["detail"] = (photo, np.ones((photo.height, photo.width), np.float32), 82)

        for kind, (image, mask, quality) in shots.items():
            trim_boxes = {"flat": item.trim, "model": item.worn_trim}.get(kind, [])
            paint = lambda target: recolor(image, mask, target, item, trim_boxes)  # noqa: B023, E731
            painted = {item.base: image}
            if item.match_flat and kind != "flat" and "flat" in shots:
                flat, flat_mask, _ = shots["flat"]
                painted[item.base] = paint(shade(to_lab(np.asarray(flat.convert("RGB"))), flat_mask))
            painted |= {colour: paint(hex_lab(code)) for colour, code in item.others.items()}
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
