import type { Metadata, Viewport } from "next";
import { Drawers } from "@/components/Drawers";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { storeConfig, themeVariables } from "@/config/store.config";
import { DeviceTierProvider } from "@/context/DeviceTierContext";
import { StoreProvider } from "@/context/StoreContext";
import { tierBootScript } from "@/lib/device-tier";
import { productRepo } from "@/lib/repository";
import { body, headline } from "./fonts";
import "./globals.css";

const { brand, siteUrl, theme, locale } = storeConfig;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${brand.plainName}: ${brand.tagline}`, template: `%s | ${brand.plainName}` },
  description: brand.description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: brand.plainName, title: brand.tagline, description: brand.description },
};

export const viewport: Viewport = { themeColor: theme.ink };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const products = await productRepo.list();
  return (
    <html
      lang={locale}
      className={`${headline.variable} ${body.variable} antialiased`}
      style={themeVariables}
      // The boot script below sets data-tier before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: tierBootScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <DeviceTierProvider>
          <StoreProvider products={products}>
            <a
              href="#main"
              className="btn sr-only bg-gold text-ink focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50"
            >
              Skip to content
            </a>
            <Header />
            <main id="main" className="flex-1">
              {children}
            </main>
            <Footer />
            <Drawers />
          </StoreProvider>
        </DeviceTierProvider>
      </body>
    </html>
  );
}
