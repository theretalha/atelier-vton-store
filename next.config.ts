import type { NextConfig } from "next";

/**
 * Hosts allowed through the image optimiser. Add your CDN here.
 * Kept explicit on purpose: a wildcard turns /_next/image into an open proxy.
 */
const imageHosts = ["placehold.co", "images.unsplash.com", "**.supabase.co", "**.public.blob.vercel-storage.com"];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // NEXT_PUBLIC_UNOPTIMIZED_IMAGES=1 serves files as-is (static hosting, air-gapped demos).
    unoptimized: process.env.NEXT_PUBLIC_UNOPTIMIZED_IMAGES === "1",
    // One quality per device tier, see TIER_CAPABILITIES in src/lib/device-tier.ts.
    qualities: [50, 75, 90],
    remotePatterns: imageHosts.map((hostname) => ({ protocol: "https" as const, hostname })),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
