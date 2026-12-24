export type DeviceTier = "low" | "mid" | "high";
export type TierPreference = "auto" | DeviceTier;

export interface TierCapabilities {
  /** WebGL / canvas render loops. */
  enableWebGL: boolean;
  /** backdrop-filter and large blurs. */
  enableBlur: boolean;
  /** Framer Motion and parallax. Always false under prefers-reduced-motion. */
  enableMotion: boolean;
  /** Longest useful photo width for the try-on canvas, in px. */
  tryOnMaxWidth: 512 | 768 | 1024;
  /** next/image quality. Must be listed in next.config.ts `images.qualities`. */
  imageQuality: 50 | 75 | 90;
}

export const TIER_CAPABILITIES: Record<DeviceTier, TierCapabilities> = {
  low: { enableWebGL: false, enableBlur: false, enableMotion: false, tryOnMaxWidth: 512, imageQuality: 50 },
  mid: { enableWebGL: false, enableBlur: true, enableMotion: true, tryOnMaxWidth: 768, imageQuality: 75 },
  high: { enableWebGL: true, enableBlur: true, enableMotion: true, tryOnMaxWidth: 1024, imageQuality: 90 },
};

export const TIER_STORAGE_KEY = "atelier:tier";

export const isTier = (v: unknown): v is DeviceTier => v === "low" || v === "mid" || v === "high";

/**
 * Runs inline in <head>, before first paint, so CSS can key off <html data-tier> without a flash.
 * It covers every signal except the WebGL probe, which is too slow to block paint with, and
 * leaves its answer on window.__tier for `detectBaseTier`. Keep it ES5 and tiny.
 */
export const tierBootScript = `(function(){var d=document.documentElement,t,a;try{t=new URLSearchParams(location.search).get("tier")}catch(e){}
if(!/^(low|mid|high)$/.test(t||"")){try{t=JSON.parse(localStorage.getItem("${TIER_STORAGE_KEY}"))}catch(e){t=null}}
var n=navigator,c=n.hardwareConcurrency||4,m=n.deviceMemory||(c>=8?8:4),s=n.connection||{};
a=s.saveData||/2g/.test(s.effectiveType||"")||c<=2||m<=2?"low":c>=8&&m>=8?"high":"mid";
if(a==="high"&&matchMedia("(prefers-reduced-motion: reduce)").matches)a="mid";
window.__tier=a;d.dataset.tier=/^(low|mid|high)$/.test(t||"")?t:a})()`;

declare global {
  interface Window {
    __tier?: DeviceTier;
  }
}

export const readBaseTier = (): DeviceTier => (isTier(window.__tier) ? window.__tier : "mid");

/** Software or missing GPUs make blurs and shaders crawl whatever the CPU says. */
export function probeWebGL(): "none" | "software" | "hardware" {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const gl = canvas.getContext("webgl");
    if (!gl) return "none";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(renderer) ? "software" : "hardware";
  } catch {
    return "none";
  }
}
