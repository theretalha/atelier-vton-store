import { storeConfig } from "@/config/store.config";
import type { Product } from "./repository/types";

const { brand, currency, siteUrl } = storeConfig;
const abs = (path: string) => new URL(path, siteUrl).toString();

export function productJsonLd(p: Product) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    description: p.description,
    category: p.category,
    material: p.fabric,
    color: p.colors.map((c) => c.name).join(", "),
    image: [p.images.model, p.images.garmentFlatLay, p.images.detail].map(abs),
    brand: { "@type": "Brand", name: brand.plainName },
    offers: {
      "@type": "Offer",
      url: abs(`/product/${p.slug}`),
      priceCurrency: currency.code,
      price: p.price,
      itemCondition: "https://schema.org/NewCondition",
      availability: `https://schema.org/${p.sizes.some((s) => s.stock > 0) ? "InStock" : "OutOfStock"}`,
    },
  };
}

export function storeJsonLd(products: Product[]) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "OnlineStore", name: brand.plainName, url: siteUrl, description: brand.description },
      {
        "@type": "ItemList",
        itemListElement: products.map((p, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: p.name,
          url: abs(`/product/${p.slug}`),
        })),
      },
    ],
  };
}
