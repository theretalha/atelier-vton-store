/**
 * Mobile QA against a running server, on both ends of the tier range.
 *
 *   npm run build && npm start      (one terminal)
 *   npm run qa                      (another; QA_URL overrides http://localhost:3000)
 *
 * Exits 1 on any failed check. Screenshots land in .qa/.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const BASE = process.env.QA_URL ?? "http://localhost:3000";
const OUT = path.resolve(import.meta.dirname, "../.qa");
const RUNS = [
  { tier: "low", cpu: 4, photoWidth: 512 },
  { tier: "high", cpu: 1, photoWidth: 1024 },
];

await mkdir(OUT, { recursive: true });
// Phone-sized input, wider than every tier's cap.
const PHOTO = {
  name: "me.jpg",
  mimeType: "image/jpeg",
  buffer: await sharp(path.resolve(import.meta.dirname, "../public/models/model-bilal.webp")).resize(1600).jpeg().toBuffer(),
};
const browser = await chromium.launch();

async function run({ tier, cpu, photoWidth }) {
  const results = [];
  const check = (name, ok, detail = "") => results.push({ name, ok: Boolean(ok), detail });
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  // Capture the WhatsApp hand-off instead of leaving the site.
  await context.addInitScript(() => {
    window.__opened = [];
    window.open = (url) => (window.__opened.push(String(url)), null);
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const problems = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("response", (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  if (cpu > 1) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: cpu });

  const noOverflow = async (where) => {
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`${where}: no horizontal overflow at 375px`, extra <= 0, `${extra}px over`);
  };
  const shot = (name) => page.screenshot({ path: path.join(OUT, `${tier}-${name}.png`) });

  try {
    await page.goto(`${BASE}/?tier=${tier}`, { waitUntil: "networkidle" });
    check("tier override applied", (await page.locator("html").getAttribute("data-tier")) === tier);
    await page.waitForTimeout(tier === "low" ? 200 : 1500);
    await noOverflow("home");
    await shot("home");

    const heavy = await page.evaluate(() => ({
      canvas: document.querySelectorAll("canvas").length,
      blur: [...document.querySelectorAll("body *")].filter((el) => {
        const v = getComputedStyle(el).backdropFilter;
        return v && v !== "none";
      }).length,
    }));
    if (tier === "low") check("Lite has no canvas loop or backdrop blur", !heavy.canvas && !heavy.blur, JSON.stringify(heavy));
    else check("Ultra mounts the WebGL cloth", heavy.canvas === 1, JSON.stringify(heavy));

    // Catalogue
    const cards = page.getByTestId("product-card");
    check("catalogue shows 6 pieces", (await cards.count()) === 6);
    await page.getByRole("searchbox").fill("linen");
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="product-card"]').length === 1);
    check("search narrows to the linen shirt", (await cards.first().innerText()).includes("Indus Linen Shirt"));
    await page.getByRole("searchbox").fill("");
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="product-card"]').length === 6);
    await page.locator("#collection").scrollIntoViewIfNeeded();
    await shot("catalog");

    // Every picture on the page, once scrolled into view, must decode.
    for (const img of await page.locator("main img").all()) await img.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForLoadState("networkidle");
    const broken = await page.evaluate(() =>
      [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.currentSrc),
    );
    check("no broken images", broken.length === 0, broken.join(", "));

    // Try-on studio
    await cards.first().getByTestId("try-on").click();
    const studio = page.getByTestId("tryon-drawer");
    await studio.getByTestId("stage").waitFor();
    check("studio opens on the chosen piece", await studio.getByRole("heading", { name: "Margalla Overcoat" }).isVisible());
    await page.waitForTimeout(600);
    await shot("studio-preset");

    const widthStored = () =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const open = indexedDB.open("keyval-store");
            open.onsuccess = () => {
              const get = open.result.transaction("keyval").objectStore("keyval").get("atelier:wardrobe:avatar");
              get.onsuccess = () => resolve(get.result?.width ?? null);
            };
            open.onerror = () => resolve(null);
          }),
      );
    await studio.getByTestId("photo-input").setInputFiles(PHOTO);
    await studio.getByText("Photo saved to your wardrobe on this device.").waitFor();
    const stored = await widthStored();
    check(`photo saved to IndexedDB, capped at ${photoWidth}px`, stored === photoWidth, `${stored}px`);

    await studio.getByTestId("garment-rail").getByRole("button", { name: "Mehr Silk Anarkali" }).click();
    check("garment rail swaps the piece", await studio.getByRole("heading", { name: "Mehr Silk Anarkali" }).isVisible());
    await studio.getByTestId("compare").fill("50");
    await page.waitForTimeout(200);
    await studio.getByTestId("stage").scrollIntoViewIfNeeded();
    await shot("studio-compare");

    await studio.getByTestId("generate").click();
    const status = studio.getByTestId("ai-status");
    await page.waitForFunction(() => document.querySelector('[data-testid="ai-status"]')?.textContent.trim());
    check("AI button resolves to a render or the fit preview", /ready|adjust|preview/i.test(await status.innerText()));
    check("stage still shows the look", await studio.getByTestId("stage").isVisible());

    await page.keyboard.press("Escape");
    await studio.waitFor({ state: "hidden" });
    await page.reload({ waitUntil: "networkidle" });
    await cards.nth(2).getByTestId("try-on").click();
    await studio.getByRole("img", { name: "Your photo", exact: true }).waitFor();
    check("saved photo survives a reload", true);
    await page.keyboard.press("Escape");
    await studio.waitFor({ state: "hidden" });

    // Bag and WhatsApp
    await cards.nth(2).getByTestId("add-to-bag").click();
    check("size is required before adding", await cards.nth(2).getByRole("alert").isVisible());
    await cards.nth(2).getByText("M", { exact: true }).click();
    await cards.nth(2).getByTestId("add-to-bag").click();
    const bag = page.getByTestId("cart-drawer");
    await bag.getByTestId("bag-line").waitFor();
    const more = bag.getByRole("button", { name: "One more Indus Linen Shirt" });
    await more.click();
    check("quantity stops at stock (2)", await more.isDisabled());
    check("subtotal is 2 x 7,450", (await bag.getByTestId("subtotal").innerText()).includes("14,900"));

    await bag.getByTestId("whatsapp-order").click();
    check("empty form is blocked", (await page.evaluate(() => window.__opened.length)) === 0);
    await bag.getByLabel("Full name").fill("Ayesha Khan");
    await bag.getByLabel("City").fill("Lahore");
    await bag.getByLabel("Street address").fill("12-B Main Boulevard\nGulberg III");
    await page.waitForTimeout(400);
    await shot("bag");
    await bag.getByTestId("whatsapp-order").click();
    const [url] = await page.evaluate(() => window.__opened);
    const text = url ? new URL(url).searchParams.get("text") : "";
    check("opens a wa.me link", /^https:\/\/wa\.me\/\d{8,15}\?text=/.test(url ?? ""), url);
    for (const part of ["ATL-SH-007", "Size: M", "Colour: Sage", "2 x Rs. 7,450", "Total: Rs. 14,900", "Ayesha Khan", "Lahore", "Gulberg III"]) {
      check(`receipt has "${part}"`, text.includes(part));
    }
    await page.keyboard.press("Escape");
    await bag.waitFor({ state: "hidden" });

    // Tier switcher and product page
    await page.getByTestId("tier-switcher").getByText("Balanced", { exact: true }).click();
    check("footer switcher changes tier live", (await page.locator("html").getAttribute("data-tier")) === "mid");
    check("switcher clears ?tier=", !page.url().includes("tier="));
    await page.goto(`${BASE}/product/mehr-silk-anarkali?tier=${tier}`, { waitUntil: "networkidle" });
    const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent());
    check("product page has Product JSON-LD", ld["@type"] === "Product" && ld.offers.price === 32000);
    await noOverflow("product");
    await shot("product");
  } catch (error) {
    check("flow completed", false, error.message.split("\n")[0]);
    await shot("failure").catch(() => {});
  }
  check("zero console errors", problems.length === 0, [...new Set(problems)].join(" | "));
  await context.close();
  return { tier, cpu, results };
}

const runs = await Promise.all(RUNS.map(run));
await browser.close();

let failed = 0;
for (const { tier, cpu, results } of runs) {
  console.log(`\n?tier=${tier}${cpu > 1 ? ` (${cpu}x CPU slowdown)` : ""}`);
  for (const { name, ok, detail } of results) {
    if (!ok) failed++;
    console.log(`  ${ok ? "pass" : "FAIL"}  ${name}${!ok && detail ? `: ${detail}` : ""}`);
  }
}
console.log(`\n${failed ? `${failed} failed` : "All checks passed"}. Screenshots: ${OUT}`);
process.exit(failed ? 1 : 0);
