import localFont from "next/font/local";

// Self-hosted (OFL) so builds and demos work without reaching Google Fonts.
export const headline = localFont({
  src: [
    { path: "./fonts/bodoni-moda.woff2", style: "normal", weight: "400 900" },
    { path: "./fonts/bodoni-moda-italic.woff2", style: "italic", weight: "400 900" },
  ],
  variable: "--font-headline",
  display: "swap",
});

export const body = localFont({
  src: "./fonts/instrument-sans.woff2",
  weight: "400 700",
  variable: "--font-body",
  display: "swap",
});
