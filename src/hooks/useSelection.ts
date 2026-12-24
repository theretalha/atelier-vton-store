import { useState } from "react";
import { storeConfig } from "@/config/store.config";
import { useShop } from "@/context/StoreContext";
import type { Product } from "@/lib/repository/types";

/** Colour, size and add-to-bag state shared by the card, the product page and the studio. */
export function useSelection(product: Product, initialColor?: string) {
  const { add } = useShop();
  const [color, setColor] = useState(initialColor ?? product.colors[0].name);
  const [size, setSizeValue] = useState<string | null>(null);
  const [missingSize, setMissingSize] = useState(false);

  // The studio swaps products in place, so start over when the piece changes.
  const source = `${product.id}|${initialColor ?? ""}`;
  const [lastSource, setLastSource] = useState(source);
  if (source !== lastSource) {
    setLastSource(source);
    setColor(initialColor ?? product.colors[0].name);
    setSizeValue(null);
    setMissingSize(false);
  }

  const swatch = product.colors.find((c) => c.name === color) ?? product.colors[0];
  const soldOut = product.sizes.every((s) => s.stock < 1);

  return {
    color: swatch.name,
    setColor,
    images: swatch.images ?? product.images,
    hex: swatch.hex,
    size,
    setSize(next: string) {
      setSizeValue(next);
      setMissingSize(false);
    },
    missingSize,
    soldOut,
    addToBag() {
      if (!size) return setMissingSize(true);
      add(product, size, swatch.name);
    },
  };
}

/** The scarcest size still on sale, if it is under the low-stock threshold. */
export function lowStock(product: Product) {
  const [scarcest] = product.sizes.filter((s) => s.stock > 0).sort((a, b) => a.stock - b.stock);
  return scarcest && scarcest.stock <= storeConfig.inventory.lowStockThreshold ? scarcest : null;
}
