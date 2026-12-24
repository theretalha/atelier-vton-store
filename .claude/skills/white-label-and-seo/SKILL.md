---
name: white-label-and-seo
description: Rebrand the storefront for a new client, change currency, colours or WhatsApp settings, and maintain JSON-LD, metadata and the WhatsApp order receipt.
---

# Rebrand and SEO

## Rebrand

Edit `src/config/store.config.ts`:

1. `brand` and `copy`: name, plain name, tagline, description, hero text, promises.
2. `currencyCode`: `PKR`, `USD` or `AED`. Prices in `products.json` are not converted; update them.
3. `whatsapp.number`: digits only with country code, or `NEXT_PUBLIC_WHATSAPP_NUMBER`. The default is a placeholder.
4. `theme`: ten colour tokens. Keep 4.5:1 contrast for `ink` on `paper`, `paper` on `sage`, `ink` on `gold`, `goldDeep` and `alert` on `paper`.
5. `NEXT_PUBLIC_SITE_URL`: the live domain, used by canonical links and JSON-LD.

Also swap `src/app/icon.svg` and, for new typefaces, `src/app/fonts.ts`.

## JSON-LD

- Builders are in `src/lib/seo.ts`, rendered with `<JsonLd>`, which escapes `<`.
- `Product` goes on product pages, `OnlineStore` plus `ItemList` on the home page.
- Only state what the page shows. No invented ratings or reviews.

## WhatsApp receipt

- `orderReceipt()` in `src/lib/whatsapp.ts` is the only formatter: SKU, size, colour, quantity, line totals, total, address.
- Customer text goes through `plain()` so it can't break the formatting.
- Changing the format means updating the receipt checks in `scripts/qa-check.mjs`.
