import { DEFAULT_ANCHORS, type BodyAnchors, detectAnchors } from "./placement";

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;

function createCanvas(width: number, height: number): AnyCanvas {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  return Object.assign(document.createElement("canvas"), { width, height });
}

const context = (canvas: AnyCanvas, options?: CanvasRenderingContext2DSettings) => {
  const ctx = canvas.getContext("2d", options) as CanvasRenderingContext2D | null;
  if (!ctx) throw new Error("Canvas is unavailable");
  return ctx;
};

const toJpeg = (canvas: AnyCanvas, quality: number): Promise<Blob> =>
  "convertToBlob" in canvas
    ? canvas.convertToBlob({ type: "image/jpeg", quality })
    : new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Encoding failed"))), "image/jpeg", quality),
      );

export interface PreparedPhoto {
  blob: Blob;
  width: number;
  height: number;
  anchors: BodyAnchors;
  autoFitted: boolean;
}

/** Shrinks an uploaded photo to the tier's width, strips EXIF, and locates the shoulders. */
export async function preparePhoto(file: Blob, maxWidth: number): Promise<PreparedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    // Cap height too, so a tall panorama cannot blow past the tier's memory budget.
    const scale = Math.min(1, maxWidth / bitmap.width, (maxWidth * 2) / bitmap.height);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = createCanvas(width, height);
    context(canvas).drawImage(bitmap, 0, 0, width, height);

    const tw = 96;
    const th = Math.max(1, Math.round((height / width) * tw));
    const thumb = context(createCanvas(tw, th), { willReadFrequently: true });
    thumb.drawImage(canvas, 0, 0, tw, th);
    const found = detectAnchors(thumb.getImageData(0, 0, tw, th));

    return {
      blob: await toJpeg(canvas, maxWidth <= 512 ? 0.8 : 0.88),
      width,
      height,
      anchors: found ?? DEFAULT_ANCHORS,
      autoFitted: found !== null,
    };
  } finally {
    bitmap.close();
  }
}

/** VTON models expect an opaque garment on white, not a transparent cut-out. */
export async function flattenGarment(src: string, maxWidth: number): Promise<Blob> {
  const res = await fetch(src);
  if (!res.ok) throw new Error("Garment image unavailable");
  const bitmap = await createImageBitmap(await res.blob());
  try {
    const pad = 0.06;
    const width = Math.min(maxWidth, 768);
    const height = Math.round((width * 4) / 3);
    const canvas = createCanvas(width, height);
    const ctx = context(canvas);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    const scale = Math.min((width * (1 - pad * 2)) / bitmap.width, (height * (1 - pad * 2)) / bitmap.height);
    const [w, h] = [bitmap.width * scale, bitmap.height * scale];
    ctx.drawImage(bitmap, (width - w) / 2, (height - h) / 2, w, h);
    return await toJpeg(canvas, 0.9);
  } finally {
    bitmap.close();
  }
}
