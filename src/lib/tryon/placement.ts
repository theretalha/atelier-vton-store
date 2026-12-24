import type { GarmentOverlay, Product, TryOnCategory } from "@/lib/repository/types";

/** Where the body is in a photo, as fractions of the image's width (x, shoulderW) and height (y). */
export interface BodyAnchors {
  cx: number;
  shoulderY: number;
  shoulderW: number;
}

/** The shopper's manual correction on top of the automatic fit. */
export interface FitAdjustment {
  dx: number;
  dy: number;
  scale: number;
  rotate: number;
}

export const NO_ADJUSTMENT: FitAdjustment = { dx: 0, dy: 0, scale: 1, rotate: 0 };

/** A typical phone portrait, used when detection is not confident. */
export const DEFAULT_ANCHORS: BodyAnchors = { cx: 0.5, shoulderY: 0.28, shoulderW: 0.36 };

const defaultOverlay: Record<TryOnCategory, GarmentOverlay> = {
  upper_body: { widthRatio: 1.7, topOffset: -0.21 },
  dresses: { widthRatio: 1.9, topOffset: -0.18 },
  lower_body: { widthRatio: 1.15, topOffset: 1.12 },
};

/** Garment box as percentages of the photo, ready for CSS. `aspect` is photo width / height. */
export function placeGarment(
  product: Pick<Product, "overlay" | "tryOnCategory">,
  anchors: BodyAnchors,
  aspect: number,
  adjust: FitAdjustment = NO_ADJUSTMENT,
): React.CSSProperties {
  const { widthRatio, topOffset } = product.overlay ?? defaultOverlay[product.tryOnCategory];
  const width = widthRatio * anchors.shoulderW;
  const left = anchors.cx - width / 2 + adjust.dx;
  const top = anchors.shoulderY + topOffset * anchors.shoulderW * aspect + adjust.dy;
  return {
    left: `${left * 100}%`,
    top: `${top * 100}%`,
    width: `${width * 100}%`,
    transform: `scale(${adjust.scale}) rotate(${adjust.rotate}deg)`,
    transformOrigin: "50% 12%",
  };
}

/**
 * Finds shoulders by silhouette: compares each row against the backdrop colour, then walks
 * head → neck → shoulders. Works on plain walls; returns null on busy scenes so the caller
 * can use DEFAULT_ANCHORS. Runs on a ~96px thumbnail, so it is cheap on every tier.
 */
export function detectAnchors({ data, width, height }: ImageData): BodyAnchors | null {
  const at = (x: number, y: number) => (y * width + x) * 4;
  const spans: { left: number; right: number; size: number }[] = [];

  for (let y = 0; y < height; y++) {
    // Backdrop per row and side, which tolerates vertical gradients and floor lines.
    const edge = (from: number) => {
      const c = [0, 0, 0];
      for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) c[k] += data[at(from + i, y) + k] / 3;
      return c;
    };
    const [l, r] = [edge(0), edge(width - 3)];
    let best = { left: 0, right: -1, size: 0 };
    let start = -1;
    let gap = 0;
    for (let x = 0; x <= width; x++) {
      const t = x / width;
      const on =
        x < width &&
        [0, 1, 2].reduce((s, k) => s + Math.abs(data[at(x, y) + k] - (l[k] * (1 - t) + r[k] * t)), 0) > 66;
      if (on) {
        if (start < 0) start = x;
        gap = 0;
      } else if (start >= 0 && (++gap > 1 || x === width)) {
        const right = x - gap;
        if (right - start + 1 > best.size) best = { left: start, right, size: right - start + 1 };
        start = -1;
      }
    }
    spans.push(best);
  }

  const minHead = width * 0.05;
  const head = spans.findIndex((s, y) => s.size > minHead && (spans[y + 2]?.size ?? 0) > minHead);
  if (head < 0 || head > height * 0.5) return null;

  // Head widens to a maximum, then the neck is the narrowest row before the span jumps out.
  let widest = head;
  let neck = -1;
  for (let y = head; y < height * 0.75; y++) {
    if (neck < 0 && spans[y].size > spans[widest].size) widest = y;
    if (spans[y].size < spans[widest].size * 0.85 && (neck < 0 || spans[y].size < spans[neck].size)) neck = y;
    if (neck > 0 && spans[y].size > spans[neck].size * 2.6) {
      const headHeight = y - head;
      // The span keeps growing for a few rows while the shoulder slopes; settle just below it.
      const settle = Math.min(height - 1, y + Math.round(headHeight * 0.16));
      const { left, right, size } = spans[settle];
      const shoulderW = size / width;
      const cx = (left + right + 1) / 2 / width;
      if (shoulderW < 0.14 || shoulderW > 0.85 || Math.abs(cx - 0.5) > 0.3) return null;
      if (size < spans[widest].size * 1.5) return null;
      return { cx, shoulderY: (y + 1) / height, shoulderW };
    }
  }

  // Long hair hides the neck. Shoulders are then the first sharp widening within two head-widths.
  const rise = Math.max(2, Math.round(height * 0.025));
  const face = spans[Math.min(height - 1, head + Math.round(height * 0.08))].size;
  const last = Math.min(height - 2 * rise, head + face * 2);
  let above = head + Math.round(height * 0.08);
  while (above < last && spans[above + rise].size < Math.max(spans[above].size, minHead) * 1.35) above++;
  if (above >= last) return null;
  const y = above + rise;
  const { left, right, size } = spans[Math.min(height - 1, y + rise)];
  const shoulderW = size / width;
  const cx = (left + right + 1) / 2 / width;
  if (shoulderW < 0.14 || shoulderW > 0.85 || Math.abs(cx - 0.5) > 0.3) return null;
  return { cx, shoulderY: y / height, shoulderW };
}
