/**
 * White-label control panel. Rebranding a store means editing this file only.
 * Secrets do not belong here: see .env.example for HF_TOKEN.
 */

export type CurrencyCode = "PKR" | "USD" | "AED";

const CURRENCIES: Record<CurrencyCode, { symbol: string; locale: string; decimals: number }> = {
  PKR: { symbol: "Rs.", locale: "en-PK", decimals: 0 },
  USD: { symbol: "$", locale: "en-US", decimals: 2 },
  AED: { symbol: "AED", locale: "en-AE", decimals: 0 },
};

/** Swap this one value to change currency. Prices live in products.json in this currency's units. */
const currencyCode: CurrencyCode = "PKR";

export const storeConfig = {
  brand: {
    name: "ATELIER // VTON",
    /** Used where punctuation reads badly: page titles, WhatsApp receipts, JSON-LD. */
    plainName: "Atelier VTON",
    tagline: "Try Every Piece Before It Ships",
    description:
      "Outerwear, shirting, eastern luxury and streetwear you can see on your own photo before you order. Cash on delivery through WhatsApp.",
    whiteLabelBadge: "White-label storefront by Atelier VTON",
  },

  copy: {
    heroBody:
      "Add one photo of yourself. Tap through the whole collection and see each piece on you, then order with cash on delivery.",
    promises: [
      "See it on your own photo",
      "Cash on delivery",
      "Order on WhatsApp",
      "Your wardrobe is saved on your device",
      "Stock shown for every size",
    ],
  },

  /** Absolute origin for canonical URLs, sitemap and JSON-LD. */
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  locale: "en",

  currency: { code: currencyCode, ...CURRENCIES[currencyCode] },

  whatsapp: {
    /** International format, digits only. PLACEHOLDER: replace before launch. */
    number: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "923000000000",
    greeting: "Assalam-o-Alaikum! I'd like to place this order:",
    paymentNote: "Payment: Cash on delivery",
  },

  inventory: {
    /** At or below this many units a size shows an "Only N left" badge. */
    lowStockThreshold: 3,
    maxPerLine: 10,
  },

  tryOn: {
    /**
     * Live AI is opt-in: it runs only when HF_TOKEN or HF_VTON_SPACE is set on the server.
     * LICENCE: the default Space (IDM-VTON) is CC BY-NC-SA, demo and evaluation use only.
     * Point HF_VTON_SPACE at a commercially licensed model before selling with it.
     */
    defaultSpace: "yisol/IDM-VTON",
    endpoint: "/tryon",
    timeoutMs: 15_000,
    /** Categories the Space handles; the rest go straight to the fit preview. */
    supportedCategories: ["upper_body"] as readonly string[],
    maxUploadBytes: 12 * 1024 * 1024,
    /**
     * Ready-made models for shoppers without a photo. `anchors` are fractions of the image:
     * shoulder centre x, shoulder line y, shoulder width. The current mannequins share one 800x1200 grid.
     */
    presets: [
      {
        id: "form-sand",
        label: "Sand",
        src: "/models/form-sand.webp",
        aspect: 800 / 1200,
        anchors: { cx: 0.5, shoulderY: 272 / 1200, shoulderW: 236 / 800 },
      },
      {
        id: "form-umber",
        label: "Umber",
        src: "/models/form-umber.webp",
        aspect: 800 / 1200,
        anchors: { cx: 0.5, shoulderY: 272 / 1200, shoulderW: 236 / 800 },
      },
      {
        id: "form-chestnut",
        label: "Chestnut",
        src: "/models/form-chestnut.webp",
        aspect: 800 / 1200,
        anchors: { cx: 0.5, shoulderY: 272 / 1200, shoulderW: 236 / 800 },
      },
    ],
    /** Which preset the hero dresses, and its transparent cut-out. */
    hero: { presetId: "form-sand", src: "/models/form-sand-cutout.webp" },
  },

  /** Semantic palette, injected as CSS variables. Components only ever use these names. */
  theme: {
    ink: "#1d1c1a", // deep charcoal: text, hero, dark surfaces
    inkSoft: "#2a2926", // raised surface on ink
    inkMuted: "#5f5b53", // secondary text on paper
    paper: "#f3efe7", // warm alabaster: page
    paperRaised: "#fbf9f4", // cards, drawers
    line: "#d8d1c3", // hairlines on paper
    sage: "#59664f", // primary action
    sageSoft: "#dbe0d3", // garment backdrop, selected states
    gold: "#c2a063", // accent on ink
    goldDeep: "#7d5f27", // accent text on paper
    alert: "#9c3324", // errors, low stock
  },
} as const;

export type StoreConfig = typeof storeConfig;

/** `ink` → `--ink`, `inkSoft` → `--ink-soft`; consumed by @theme in globals.css. */
export const themeVariables = Object.fromEntries(
  Object.entries(storeConfig.theme).map(([key, value]) => [
    `--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`,
    value,
  ]),
) as React.CSSProperties;

export const usesPlaceholderWhatsApp = storeConfig.whatsapp.number === "923000000000";

export function formatPrice(amount: number): string {
  const { symbol, locale, decimals } = storeConfig.currency;
  const value = amount.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return symbol === "$" ? `$${value}` : `${symbol} ${value}`;
}
