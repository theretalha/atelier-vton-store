---
name: json-repo-inventory
description: Add or edit products, sizes, stock and prices in products.json, change the ProductRepository, or migrate the catalogue to Supabase.
---

# Catalogue and stock

## Add a product

1. Append to `src/data/products.json` following `Product` in `src/lib/repository/types.ts`.
2. `id`, `slug` and `sku` must be unique. `featuredOrder` is a zero-padded string ("007").
3. `price` is a plain number in the configured currency. `compareAtPrice` is the old price or `null`.
4. The first entry in `colors` is the default. Give each colour its own `images`, or leave them out to reuse the product's.
5. `tryOnCategory`: `upper_body`, `lower_body` or `dresses`. Tune `overlay` in the studio if the garment sits wrong.
6. Images: use the visual-asset-pipeline skill.

## Stock

- Stock is per size and shared by all colours. `0` shows as sold out.
- Badges use `inventory.lowStockThreshold` in `store.config.ts`.
- `StoreContext` caps bag quantities at stock. The JSON file is not decremented by orders, so update it by hand after confirming on WhatsApp.

## Rules

- Never import `products.json` outside `src/lib/repository/`.
- New queries: add to the `ProductRepository` interface, then implement in every adapter.
- Filtering belongs in `filterProducts`, which the server and the catalogue share.

## Move to Supabase

Follow the numbered steps in `supabase.repository.stub.ts`. Only `index.ts` changes. Reads need `"use cache"` because `cacheComponents` is on.
