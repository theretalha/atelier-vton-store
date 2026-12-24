import type { MetadataRoute } from "next";
import { storeConfig } from "@/config/store.config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: new URL("/sitemap.xml", storeConfig.siteUrl).toString(),
  };
}
