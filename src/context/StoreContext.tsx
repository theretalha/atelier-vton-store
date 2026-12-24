"use client";

import { createContext, useContext, useMemo } from "react";
import { storeConfig } from "@/config/store.config";
import type { CartItem, Product } from "@/lib/repository/types";
import { createStore, useStore } from "@/lib/store";

type Panel = { type: "bag" } | { type: "studio"; productId?: string; color?: string } | null;

const cartStore = createStore<CartItem[]>([], {
  key: "atelier:bag",
  parse: (raw) => (Array.isArray(raw) ? (raw as CartItem[]).filter((i) => i?.productId && i.quantity > 0) : []),
});
const panelStore = createStore<Panel>(null);

export const lineKey = (i: Pick<CartItem, "productId" | "size" | "color">) => `${i.productId}|${i.size}|${i.color}`;

const actions = {
  add(product: Product, size: string, color: string) {
    const stock = product.sizes.find((s) => s.size === size)?.stock ?? 0;
    if (stock < 1) return;
    const swatch = product.colors.find((c) => c.name === color);
    const item: CartItem = {
      productId: product.id,
      slug: product.slug,
      sku: product.sku,
      name: product.name,
      color,
      size,
      price: product.price,
      quantity: 1,
      image: (swatch?.images ?? product.images).garmentFlatLay,
      maxQuantity: Math.min(stock, storeConfig.inventory.maxPerLine),
    };
    cartStore.set((items) => {
      // Stock is per size, shared by every colour of that size.
      const taken = items
        .filter((i) => i.productId === product.id && i.size === size)
        .reduce((n, i) => n + i.quantity, 0);
      if (taken >= item.maxQuantity) return items;
      const key = lineKey(item);
      return items.some((i) => lineKey(i) === key)
        ? items.map((i) => (lineKey(i) === key ? { ...item, quantity: i.quantity + 1 } : i))
        : [...items, item];
    });
    panelStore.set({ type: "bag" });
  },
  setQuantity(key: string, quantity: number) {
    cartStore.set((items) => {
      const line = items.find((i) => lineKey(i) === key);
      if (!line) return items;
      if (quantity < 1) return items.filter((i) => i !== line);
      const others = items
        .filter((i) => i !== line && i.productId === line.productId && i.size === line.size)
        .reduce((n, i) => n + i.quantity, 0);
      const capped = Math.max(1, Math.min(quantity, line.maxQuantity - others));
      return items.map((i) => (i === line ? { ...i, quantity: capped } : i));
    });
  },
  clear: () => cartStore.set([]),
  openBag: () => panelStore.set({ type: "bag" }),
  openStudio: (productId?: string, color?: string) => panelStore.set({ type: "studio", productId, color }),
  closePanel: () => panelStore.set(null),
};

type StoreValue = typeof actions & {
  products: Product[];
  items: CartItem[];
  count: number;
  subtotal: number;
  panel: Panel;
};

const StoreContext = createContext<StoreValue | null>(null);

/** Bag and drawer state. `products` comes from productRepo on the server, never from JSON directly. */
export function StoreProvider({ products, children }: { products: Product[]; children: React.ReactNode }) {
  const items = useStore(cartStore);
  const panel = useStore(panelStore);
  const value = useMemo<StoreValue>(
    () => ({
      ...actions,
      products,
      items,
      panel,
      count: items.reduce((n, i) => n + i.quantity, 0),
      subtotal: items.reduce((n, i) => n + i.quantity * i.price, 0),
    }),
    [products, items, panel],
  );
  return <StoreContext value={value}>{children}</StoreContext>;
}

export function useShop(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useShop must be used inside <StoreProvider>");
  return value;
}
