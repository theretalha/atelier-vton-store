import { useEffect, useRef, useState } from "react";
import type { Product, TryOnFallbackReason, TryOnResult } from "@/lib/repository/types";
import { flattenGarment } from "@/lib/tryon/image";
import type { WardrobeModel } from "./useWardrobe";

const MESSAGES: Record<TryOnFallbackReason, string> = {
  not_configured: "Live AI is switched off in this store, so here is your fit preview. Drag the piece to adjust it.",
  unsupported_category: "Live AI doesn't cover this kind of piece yet. Your fit preview is ready to adjust.",
  timeout: "The AI studio is busy right now. Your fit preview is ready to adjust.",
  rate_limited: "That's a lot of looks at once. Wait a minute for the next AI render; your fit preview still works.",
  invalid_input: "The AI studio couldn't read this photo. Your fit preview is ready to adjust.",
  upstream_error: "The AI studio is unavailable right now. Your fit preview is ready to adjust.",
};

const CLIENT_TIMEOUT_MS = 65_000;

/** Requests AI renders and remembers them for the session. Every failure resolves to the fit preview. */
export function useAiTryOn() {
  const [renders, setRenders] = useState<Record<string, string>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [message, setMessage] = useState<{ key: string; text: string } | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const generate = async (key: string, model: WardrobeModel, product: Product, garmentSrc: string, maxWidth: number) => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const timer = setTimeout(() => abort.abort("timeout"), CLIENT_TIMEOUT_MS);
    setPendingKey(key);
    setMessage(null);

    const request = async (): Promise<TryOnResult> => {
      // Ask first, so a photo never leaves the device when there is no AI to send it to.
      const status = await fetch("/api/tryon", { signal: abort.signal }).then((r) => r.json());
      if (!status.available) return { mode: "fallback", reason: "not_configured" };
      if (!status.categories.includes(product.tryOnCategory)) return { mode: "fallback", reason: "unsupported_category" };

      const [person, garment] = await Promise.all([
        fetch(model.src).then((r) => r.blob()),
        flattenGarment(garmentSrc, maxWidth),
      ]);
      const body = new FormData();
      body.set("person", person, "person");
      body.set("garment", garment, "garment.jpg");
      body.set("productId", product.id);
      return (await fetch("/api/tryon", { method: "POST", body, signal: abort.signal })).json();
    };

    let result: TryOnResult;
    try {
      result = await request();
    } catch {
      result = { mode: "fallback", reason: abort.signal.reason === "timeout" ? "timeout" : "upstream_error" };
    } finally {
      clearTimeout(timer);
    }
    if (controller.current !== abort) return; // superseded by a newer request

    setPendingKey(null);
    if (result.mode === "ai") {
      const { image } = result;
      setRenders((r) => ({ ...r, [key]: image }));
      setMessage({ key, text: "Your AI render is ready." });
    } else {
      setMessage({ key, text: MESSAGES[result.reason] ?? MESSAGES.upstream_error });
    }
  };

  const discard = (key: string) => {
    setMessage(null);
    setRenders((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== key)));
  };

  return { renders, pendingKey, message, generate, discard };
}
