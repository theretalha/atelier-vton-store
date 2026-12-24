import { connection } from "next/server";
import { storeConfig } from "@/config/store.config";
import { productRepo, type TryOnFallbackReason, type TryOnResult } from "@/lib/repository";
import { isConfigured, runTryOn } from "@/lib/tryon/vton-client";

export const maxDuration = 60;

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 6;

/** Per-instance throttle that protects the free GPU quota. Use a shared store if you scale out. */
const hits = new Map<string, number[]>();
function throttled(ip: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return true;
  hits.set(ip, [...recent, now]);
  return false;
}

const isImage = (v: FormDataEntryValue | null): v is File =>
  v instanceof File && v.size > 0 && v.size <= MAX_IMAGE_BYTES && /^image\/(jpeg|png|webp)$/.test(v.type);

// Fallbacks are a normal outcome, not an HTTP error: the client always gets something to show.
const reply = (result: TryOnResult, status = 200) =>
  Response.json(result, { status, headers: { "Cache-Control": "no-store" } });
const fallback = (reason: TryOnFallbackReason, status = 200) => reply({ mode: "fallback", reason }, status);

/** Lets the studio skip uploading a photo when live AI is switched off. */
export async function GET() {
  await connection(); // read env at request time, not at build
  return Response.json({ available: isConfigured, categories: storeConfig.tryOn.supportedCategories });
}

export async function POST(request: Request) {
  if (!isConfigured) return fallback("not_configured");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES * 2 + 10_000) {
    return fallback("invalid_input", 413);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fallback("invalid_input", 400);
  }

  const person = form.get("person");
  const garment = form.get("garment");
  const product = await productRepo.getById(String(form.get("productId") ?? ""));
  if (!isImage(person) || !isImage(garment) || !product) return fallback("invalid_input", 400);
  if (!storeConfig.tryOn.supportedCategories.includes(product.tryOnCategory)) return fallback("unsupported_category");

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (throttled(ip)) return fallback("rate_limited");

  return reply(await runTryOn({ person, garment, description: `${product.name}, ${product.fabric}` }));
}
