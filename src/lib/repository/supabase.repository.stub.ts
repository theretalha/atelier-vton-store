/**
 * Supabase adapter template. Nothing imports this file until you do.
 *
 * 1. npm i @supabase/supabase-js
 * 2. Run the SQL below in the Supabase SQL editor, then import src/data/products.json.
 * 3. Set SUPABASE_URL and SUPABASE_ANON_KEY (server-side only, no NEXT_PUBLIC_ prefix).
 * 4. Uncomment the class, then change the one line in ./index.ts.
 *
 *   create table products (
 *     id text primary key,
 *     slug text unique not null,
 *     sku text unique not null,
 *     name text not null,
 *     category text not null,
 *     price numeric not null check (price >= 0),
 *     compare_at_price numeric,
 *     description text not null,
 *     fabric text not null,
 *     fit_note text not null,
 *     colors jsonb not null,
 *     sizes jsonb not null,
 *     images jsonb not null,
 *     try_on_category text not null,
 *     overlay jsonb,
 *     featured_order text not null
 *   );
 *   alter table products enable row level security;
 *   create policy "public read" on products for select using (true);
 */

// import { cacheLife, cacheTag } from "next/cache";
// import { createClient } from "@supabase/supabase-js";
// import { filterProducts } from "./filter";
// import type { Product, ProductFilter, ProductRepository } from "./types";
//
// type Row = Record<string, unknown>;
//
// const toProduct = (r: Row) =>
//   ({
//     ...r,
//     price: Number(r.price),
//     compareAtPrice: r.compare_at_price === null ? null : Number(r.compare_at_price),
//     fitNote: r.fit_note,
//     tryOnCategory: r.try_on_category,
//     overlay: r.overlay ?? undefined,
//     featuredOrder: r.featured_order,
//   }) as unknown as Product;
//
// // cacheComponents is on, so uncached fetches would block prerendering. Refresh after
// // a stock change with revalidateTag("products", "max").
// async function fetchAll(): Promise<Product[]> {
//   "use cache";
//   cacheLife("minutes");
//   cacheTag("products");
//   const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
//   const { data, error } = await db.from("products").select("*");
//   if (error) throw error;
//   return data.map(toProduct);
// }
//
// export class SupabaseProductRepository implements ProductRepository {
//   async list(filter?: ProductFilter) {
//     return filterProducts(await fetchAll(), filter);
//   }
//   async getById(id: string) {
//     return (await fetchAll()).find((p) => p.id === id) ?? null;
//   }
//   async getBySlug(slug: string) {
//     return (await fetchAll()).find((p) => p.slug === slug) ?? null;
//   }
//   async getRelated(id: string, limit = 3) {
//     const all = await fetchAll();
//     const source = all.find((p) => p.id === id);
//     return all.filter((p) => p.id !== id && p.category === source?.category).slice(0, limit);
//   }
//   async getStock(id: string, size: string) {
//     return (await this.getById(id))?.sizes.find((s) => s.size === size)?.stock ?? 0;
//   }
// }

export {};
