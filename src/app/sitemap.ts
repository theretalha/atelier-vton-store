import type { MetadataRoute } from "next";
import { storeConfig } from "@/config/store.config";
import { productRepo } from "@/lib/repository";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await productRepo.list();
  return [
    { url: storeConfig.siteUrl, priority: 1 },
    ...products.map((p) => ({ url: new URL(`/product/${p.slug}`, storeConfig.siteUrl).toString(), priority: 0.8 })),
  ];
}
