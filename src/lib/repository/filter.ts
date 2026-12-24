import type { Product, ProductFilter } from "./types";

/**
 * Pure and shared: the JSON adapter uses it on the server, and the catalogue uses it in the
 * browser for instant filtering over products it was already given.
 */
export function filterProducts(products: Product[], filter: ProductFilter = {}): Product[] {
  const terms = filter.search?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];

  const matches = products.filter((p) => {
    if (filter.category && p.category !== filter.category) return false;
    if (filter.size && !p.sizes.some((s) => s.size === filter.size && s.stock > 0)) return false;
    if (filter.inStockOnly && !p.sizes.some((s) => s.stock > 0)) return false;
    if (terms.length) {
      const haystack = [p.name, p.category, p.sku, p.fabric, p.description, ...p.colors.map((c) => c.name)]
        .join(" ")
        .toLowerCase();
      if (!terms.every((t) => haystack.includes(t))) return false;
    }
    return true;
  });

  matches.sort((a, b) => a.featuredOrder.localeCompare(b.featuredOrder));
  return filter.limit ? matches.slice(0, filter.limit) : matches;
}
