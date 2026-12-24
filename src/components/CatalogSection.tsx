"use client";

import { Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { filterProducts } from "@/lib/repository/filter";
import type { Product, ProductCategory } from "@/lib/repository/types";
import { ProductCard } from "./ProductCard";

/** Wide/narrow rhythm of the unfiltered lookbook: 8+4, 4+8, 8+4. */
const isWide = (i: number) => i % 4 === 0 || i % 4 === 3;

export function CatalogSection({ products }: { products: Product[] }) {
  const [category, setCategory] = useState<ProductCategory | null>(null);
  const [search, setSearch] = useState("");
  const [size, setSize] = useState("");
  const deferredSearch = useDeferredValue(search);

  const categories = useMemo(() => [...new Set(products.map((p) => p.category))], [products]);
  const sizes = useMemo(() => {
    const all = [...new Set(products.flatMap((p) => p.sizes.map((s) => s.size)))];
    const order = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
    const rank = (s: string) => (order.includes(s) ? order.indexOf(s) : 100 + Number(s));
    return all.sort((a, b) => rank(a) - rank(b));
  }, [products]);

  const filtered = Boolean(category || deferredSearch.trim() || size);
  const visible = useMemo(
    () => filterProducts(products, { category: category ?? undefined, search: deferredSearch, size: size || undefined }),
    [products, category, deferredSearch, size],
  );

  const reset = () => {
    setCategory(null);
    setSearch("");
    setSize("");
  };

  return (
    <section
      id="collection"
      aria-labelledby="collection-title"
      className="mx-auto max-w-[90rem] scroll-mt-16 px-4 py-16 sm:px-8 sm:py-24"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
        <h2 id="collection-title" className="font-display text-5xl leading-none sm:text-7xl">
          The collection
        </h2>
        <div className="flex w-full gap-3 sm:w-auto">
          <label className="relative flex-1 sm:w-72">
            <span className="sr-only">Search the collection</span>
            <Search size={18} aria-hidden className="pointer-events-none absolute top-3.5 left-3 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search linen, zari, camel"
              className="field pl-10"
            />
          </label>
          <label className="w-32 shrink-0">
            <span className="sr-only">Filter by size in stock</span>
            <select value={size} onChange={(e) => setSize(e.target.value)} className="field">
              <option value="">Any size</option>
              {sizes.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2 border-b border-line pb-5">
        {[null, ...categories].map((c) => (
          <button
            key={c ?? "all"}
            type="button"
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
            className={`min-h-10 rounded-full border px-4 text-[0.9375rem] font-medium ${
              category === c ? "border-ink bg-ink text-paper" : "border-ink/35 hover:border-ink"
            }`}
          >
            {c ?? "Everything"}
          </button>
        ))}
        <p role="status" className="ml-auto text-[0.9375rem] text-ink-muted">
          {visible.length} {visible.length === 1 ? "piece" : "pieces"}
        </p>
      </div>

      {visible.length ? (
        <ul className="mt-10 grid gap-x-6 gap-y-14 min-[480px]:grid-cols-2 lg:grid-cols-12">
          {visible.map((p, i) => {
            const wide = !filtered && isWide(i);
            return (
              <li key={p.id} className={wide ? "min-[480px]:col-span-2 lg:col-span-8" : "lg:col-span-4"}>
                <ProductCard product={p} wide={wide} />
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="py-20 text-center">
          <p className="font-display text-3xl">Nothing matches that yet.</p>
          <p className="mt-2 text-ink-muted">Try another size or a broader word.</p>
          <button type="button" onClick={reset} className="btn mt-6 border-ink hover:bg-ink hover:text-paper">
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
