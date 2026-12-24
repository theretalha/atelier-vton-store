"use client";

import type { Product } from "@/lib/repository/types";
import { type BodyAnchors, type FitAdjustment, placeGarment } from "@/lib/tryon/placement";

interface FitLayersProps {
  person: { src: string; aspect: number; anchors: BodyAnchors; alt: string };
  product: Product;
  garmentSrc: string;
  adjust?: FitAdjustment;
  /** 0 = bare photo, 100 = fully dressed. */
  compare?: number;
  /** A finished AI render replaces the overlay. */
  render?: string | null;
  shadow?: boolean;
  eager?: boolean;
}

/**
 * The fit preview: a photo, and a garment placed on it. Pure layout, no canvas, so it is
 * instant on every tier. The parent sets the aspect ratio and position: relative.
 */
export function FitLayers({ person, product, garmentSrc, adjust, compare = 100, render, shadow, eager }: FitLayersProps) {
  return (
    // Plain <img>: sources include blob: and data: URLs, and presets are already sized WebP.
    /* eslint-disable @next/next/no-img-element */
    <>
      <img
        src={person.src}
        alt={person.alt}
        draggable={false}
        fetchPriority={eager ? "high" : undefined}
        className="absolute inset-0 size-full select-none"
      />
      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - compare}% 0 0)` }}>
        {render ? (
          <img src={render} alt="" draggable={false} className="absolute inset-0 size-full select-none" />
        ) : (
          <img
            src={garmentSrc}
            alt={`${product.name} placed on the photo`}
            draggable={false}
            className="absolute max-w-none select-none"
            style={{
              ...placeGarment(product, person.anchors, person.aspect, adjust),
              filter: shadow ? "drop-shadow(0 6px 10px rgb(0 0 0 / .32))" : undefined,
            }}
          />
        )}
      </div>
    </>
    /* eslint-enable @next/next/no-img-element */
  );
}
