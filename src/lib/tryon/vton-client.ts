import "server-only";
import { Client } from "@gradio/client";
import { storeConfig } from "@/config/store.config";
import type { TryOnFallbackReason, TryOnResult } from "@/lib/repository/types";

const { tryOn } = storeConfig;
const token = process.env.HF_TOKEN || undefined;
const space = process.env.HF_VTON_SPACE || (token ? tryOn.defaultSpace : undefined);
const timeoutMs = Number(process.env.TRYON_TIMEOUT_MS) || tryOn.timeoutMs;

export const isConfigured = Boolean(space);

class TimeoutError extends Error {}

const fallback = (reason: TryOnFallbackReason): TryOnResult => ({ mode: "fallback", reason });

/** Runs one try-on against the configured Gradio Space. Never throws. */
export async function runTryOn(input: { person: Blob; garment: Blob; description: string }): Promise<TryOnResult> {
  if (!space) return fallback("not_configured");

  const started = Date.now();
  let client: Client | undefined;
  let expired = false;
  let timer: NodeJS.Timeout | undefined;

  const work = async (): Promise<TryOnResult> => {
    client = await Client.connect(space, token ? { token: token as `hf_${string}` } : {});
    if (expired) {
      client.close();
      throw new TimeoutError();
    }
    // IDM-VTON signature: person (ImageEditor), garment, description, auto-mask, auto-crop, steps, seed.
    const { data } = await client.predict<[{ url?: string }]>(tryOn.endpoint, [
      { background: input.person, layers: [], composite: null },
      input.garment,
      input.description,
      true,
      false,
      30,
      42,
    ]);
    const url = data?.[0]?.url;
    if (!url) throw new Error("The Space returned no image");

    // Inline the picture: Space file URLs expire and would need CORS.
    const { protocol, hostname } = new URL(url);
    // Never hand the token to a host other than Hugging Face, whatever URL the Space returns.
    const trusted = protocol === "https:" && /(^|\.)(hf\.space|huggingface\.co)$/.test(hostname);
    const res = await fetch(url, token && trusted ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) throw new Error(`Result download failed (${res.status})`);
    const base64 = Buffer.from(await res.arrayBuffer()).toString("base64");
    return { mode: "ai", image: `data:${type};base64,${base64}`, durationMs: Date.now() - started };
  };

  try {
    return await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          expired = true;
          reject(new TimeoutError());
        }, timeoutMs);
      }),
    ]);
  } catch (error) {
    if (error instanceof TimeoutError) return fallback("timeout");
    console.warn("[tryon] falling back to fit preview:", error instanceof Error ? error.message : error);
    return fallback("upstream_error");
  } finally {
    clearTimeout(timer);
    client?.close();
  }
}
