/**
 * Generates the photoreal demo photography with Z-Image Turbo (Apache-2.0) on its public
 * Hugging Face Space. Every person is synthetic. Resumable: files that exist are skipped, so
 * re-run it when the free GPU quota resets, or set HF_TOKEN for a larger one.
 *
 *   node scripts/generate-catalog-photos.mjs [name ...]
 *
 * Output goes to raw-photos/ and is turned into store assets by scripts/build-catalog-assets.py.
 */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { Client } from "@gradio/client";

const OUT = path.resolve(import.meta.dirname, "../raw-photos");

const GARMENT = (what) =>
  `Professional e-commerce ghost mannequin product photograph of ${what}. The garment is hollow and floats as if worn by nobody: empty neck opening showing the inside of the back collar, empty sleeves. No mannequin, no dress form, no person, no hanger, no props. Perfectly front-facing and symmetrical, whole garment in frame with a margin on every side, hanging naturally with real fabric weight and creases. Plain pure white background, soft even studio light, sharp focus, high resolution, true-to-life fabric texture.`;
const WORN = (who, what, wall) =>
  `Editorial fashion lookbook photograph, full body from head to shoes. ${who} standing relaxed and facing the camera, wearing ${what}. Plain ${wall} studio wall and floor, soft window light from the left, 85mm lens, natural skin texture, realistic fabric, muted colour grading, high-end menswear and womenswear campaign, photorealistic.`;
const PERSON = (who) =>
  `Full body studio photograph, head to shoes with space above and below. ${who} standing straight and facing the camera, neutral relaxed expression, arms hanging straight down and slightly away from the body, feet shoulder-width apart. Wearing a plain fitted white crew-neck t-shirt, slim plain charcoal trousers and simple white trainers. Plain seamless light warm grey studio background, soft even light, natural skin texture, 50mm lens, photorealistic, perfectly centred.`;

const DETAIL = (what) =>
  `Extreme close-up product photograph of ${what}, filling the whole frame. Raking soft daylight, shallow depth of field, crisp visible weave and stitching, true-to-life colour, photorealistic macro.`;

const GARMENTS = {
  "margalla-overcoat": "a long double-breasted camel wool overcoat with wide peak lapels, six dark horn buttons and two flap pockets, long sleeves hanging straight down, buttoned",
  "noor-zari-kurta": "a knee-length ivory raw silk men's kurta with a mandarin collar, buttoned placket with fine antique gold zari embroidery, gold embroidered cuffs, long sleeves hanging straight down",
  "indus-linen-shirt": "a sage green washed linen short-sleeve camp-collar shirt with one chest pocket and pale corozo buttons, buttoned up",
  "saddar-boxy-hoodie": "a boxy heavyweight graphite grey cotton fleece pullover hoodie with kangaroo pocket, cream rope drawcords and ribbed cuffs and hem, long sleeves hanging straight down, no logo",
  "mehr-silk-anarkali": "a full-length emerald green silk anarkali dress with fitted bodice, three-quarter sleeves, full flared skirt of many panels, gold gota embroidery on the neckline, waistband and hem border",
  "kharadar-cargo-trouser": "wide-leg moss green cotton twill cargo trousers with a buttoned waistband and one large flap cargo pocket on each thigh, legs hanging straight, front view",
};

const JOBS = {
  ...Object.fromEntries(Object.entries(GARMENTS).map(([slug, what]) => [`${slug}__flat`, GARMENT(what)])),
  "margalla-overcoat__model": WORN("A 35-year-old Pakistani man with short dark hair and a trimmed beard", "a long double-breasted camel wool overcoat with raglan sleeves, wide notch lapels, six dark horn buttons and slanted welt pockets, over a white crew-neck t-shirt, charcoal trousers and brown leather shoes", "warm stone grey"),
  "noor-zari-kurta__model": WORN("A 32-year-old Pakistani man with neat dark hair and a short beard", "a knee-length plain ivory silk kurta with a narrow gold zari trim on the mandarin collar, placket edges and cuffs, small gold buttons, side slits, ivory shalwar trousers and tan leather khussa shoes", "muted sage green"),
  "indus-linen-shirt__model": WORN("A 28-year-old Pakistani man with wavy dark hair", "a sage green washed linen short-sleeve button-up shirt with a point collar, pale buttons and one chest pocket, top button open, worn untucked, with stone linen trousers and leather sandals", "warm cream"),
  "saddar-boxy-hoodie__model": WORN("A 27-year-old Pakistani woman with long dark hair", "a boxy heather grey marl fleece pullover hoodie with thick cream rope drawcords and a kangaroo pocket, no logo, wide olive cargo trousers and white trainers", "cool concrete grey"),
  "mehr-silk-anarkali__model": WORN("A 30-year-old Pakistani woman with dark hair in a low bun and small gold earrings", "a plain emerald green silk anarkali dress, wide round neckline edged in narrow gold gota trim, fitted bodice, long sleeves with gold trim cuffs, flared ankle-length skirt with a gold gota border at the hem", "dusty terracotta pink"),
  "kharadar-cargo-trouser__model": WORN("A 29-year-old Pakistani man with a short fade haircut", "a plain cream t-shirt tucked into high-waisted wide-leg forest green cotton twill cargo trousers with a large flap pocket on each thigh, and chunky white trainers", "pale olive grey"),
  "margalla-overcoat__detail": DETAIL("a camel brushed wool overcoat lapel edge with one dark horn button and its buttonhole"),
  "noor-zari-kurta__detail": DETAIL("an ivory silk kurta placket edged with narrow antique gold zari trim and two small gold buttons"),
  "indus-linen-shirt__detail": DETAIL("a sage green washed linen shirt placket with a pale corozo button and a chest pocket corner"),
  "saddar-boxy-hoodie__detail": DETAIL("a heather grey marl fleece hoodie neckline with a thick cream rope drawcord and metal eyelet"),
  "mehr-silk-anarkali__detail": DETAIL("the hem border of an emerald green silk dress with a woven gold gota trim"),
  "kharadar-cargo-trouser__detail": DETAIL("a forest green cotton twill cargo pocket flap with double stitching"),
  "model-aisha": PERSON("A 29-year-old Pakistani woman of average build with dark hair tied back"),
  "model-bilal": PERSON("A 31-year-old Pakistani man of average build with short dark hair and a trimmed beard"),
  "model-zara": PERSON("A 38-year-old plus-size South Asian woman with shoulder-length dark hair tucked behind her shoulders"),
};

await mkdir(OUT, { recursive: true });
const wanted = process.argv.slice(2);
const queue = Object.entries(JOBS).filter(
  ([name]) => (wanted.length ? wanted.includes(name) : true) && !existsSync(path.join(OUT, `${name}.png`)),
);
if (!queue.length) console.log("Nothing to generate.");

const seed = Number(process.env.SEED) || 11;
let failed = 0;
let waits = 0;
async function worker() {
  const client = await Client.connect("Tongyi-MAI/Z-Image-Turbo", process.env.HF_TOKEN ? { token: process.env.HF_TOKEN } : {});
  for (let job = queue.shift(); job; job = queue.shift()) {
    const [name, prompt] = job;
    try {
      const { data } = await client.predict("/generate", [prompt, name.endsWith("__detail") ? "896x1152 ( 7:9 )" : "1024x1536 ( 2:3 )", seed, 8, 3, false, []]);
      const res = await fetch(data[0].at(-1).image.url);
      if (!res.ok) throw new Error(`download failed (${res.status})`);
      await writeFile(path.join(OUT, `${name}.png`), Buffer.from(await res.arrayBuffer()));
      console.log("ok   ", name);
    } catch (error) {
      const message = error?.message ?? JSON.stringify(error);
      // The Space says when quota is back. Honour short waits, stop on long ones.
      const [, h, m, sec] = message.match(/Try again in (\d+):(\d+):(\d+)/)?.map(Number) ?? [];
      const wait = h * 3600 + m * 60 + sec;
      if (wait <= 300 && waits++ < 60) {
        queue.unshift(job);
        await setTimeout((wait + 30) * 1000);
        continue;
      }
      failed++;
      console.error("FAIL ", name, "-", message);
      if (/quota/i.test(message)) queue.length = 0;
    }
  }
  try {
    client.close();
  } catch {}
}
// One at a time: each call reserves 60s of GPU quota up front and hands back what it did not use.
await worker();
process.exit(failed ? 1 : 0);
