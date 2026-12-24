"use client";

import { useRef, useState } from "react";
import type { WardrobeModel } from "@/hooks/useWardrobe";
import type { Product } from "@/lib/repository/types";
import type { FitAdjustment } from "@/lib/tryon/placement";
import { FitLayers } from "./FitLayers";

interface FittingStageProps {
  model: WardrobeModel;
  product: Product;
  garmentSrc: string;
  adjust: FitAdjustment;
  onAdjust: (next: FitAdjustment) => void;
  compare: number;
  onCompare: (next: number) => void;
  render: string | null;
  loupe: boolean;
  shadow: boolean;
  busy: boolean;
}

const LOUPE_ZOOM = 2.4;
const LOUPE_SIZE = 184;
const HANDLE_REACH = 26;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Drag the divider to compare, drag anywhere else to move the piece, hover to magnify (high tier). */
export function FittingStage(props: FittingStageProps) {
  const { model, product, garmentSrc, adjust, onAdjust, compare, onCompare, render, loupe, shadow, busy } = props;
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "compare" | "move"; x: number; y: number; start: FitAdjustment } | null>(null);
  const [lens, setLens] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  const local = (e: React.PointerEvent) => {
    const box = stage.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top, w: box.width, h: box.height };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const p = local(e);
    const nearDivider = Math.abs(p.x - (compare / 100) * p.w) < HANDLE_REACH;
    if (render && !nearDivider) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode: nearDivider ? "compare" : "move", x: p.x, y: p.y, start: adjust };
    setLens(null);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = local(e);
    const d = drag.current;
    if (!d) {
      if (loupe && e.pointerType !== "touch") setLens(p);
      return;
    }
    if (d.mode === "compare") return onCompare(clamp((p.x / p.w) * 100, 0, 100));
    onAdjust({
      ...d.start,
      dx: clamp(d.start.dx + (p.x - d.x) / p.w, -0.6, 0.6),
      dy: clamp(d.start.dy + (p.y - d.y) / p.h, -0.6, 0.6),
    });
  };

  const end = () => {
    drag.current = null;
  };

  const layers = (
    <FitLayers
      person={model}
      product={product}
      garmentSrc={garmentSrc}
      adjust={adjust}
      compare={compare}
      render={render}
      shadow={shadow}
    />
  );

  return (
    <div
      ref={stage}
      data-testid="stage"
      data-mode={render ? "ai" : "preview"}
      aria-busy={busy}
      className={`relative touch-none overflow-hidden rounded-[2px] bg-line ${
        render ? "" : "cursor-grab active:cursor-grabbing"
      }`}
      // Largest box of this aspect that fits the parent, which must be a size container.
      style={{ aspectRatio: model.aspect, width: `min(100cqw, ${model.aspect * 100}cqh)` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onPointerLeave={() => setLens(null)}
    >
      {layers}

      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-paper shadow-[0_0_0_1px_rgb(0_0_0/0.25)]"
        style={{ left: `${compare}%` }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 grid h-11 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[2px] bg-paper text-ink shadow"
        style={{ left: `clamp(14px, ${compare}%, 100% - 14px)` }}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M5 2 1 7l4 5M9 2l4 5-4 5" />
        </svg>
      </span>

      <span className="pointer-events-none absolute top-3 left-3 rounded-[2px] bg-ink px-2 py-1 text-xs font-semibold text-paper">
        {render ? "AI render" : "Fit preview"}
      </span>

      {busy && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-ink/85 px-4 py-3 text-sm text-paper">
          Rendering this look with AI. This can take up to a minute.
        </div>
      )}

      {loupe && lens && (
        <div
          aria-hidden
          data-testid="loupe"
          className="pointer-events-none absolute overflow-hidden rounded-full border-2 border-paper shadow-xl"
          style={{ width: LOUPE_SIZE, height: LOUPE_SIZE, left: lens.x - LOUPE_SIZE / 2, top: lens.y - LOUPE_SIZE / 2 }}
        >
          <div
            className="absolute"
            style={{
              width: lens.w * LOUPE_ZOOM,
              height: lens.h * LOUPE_ZOOM,
              left: LOUPE_SIZE / 2 - lens.x * LOUPE_ZOOM,
              top: LOUPE_SIZE / 2 - lens.y * LOUPE_ZOOM,
            }}
          >
            {layers}
          </div>
        </div>
      )}
    </div>
  );
}
