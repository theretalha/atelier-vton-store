"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import {
  type DeviceTier,
  type TierCapabilities,
  type TierPreference,
  TIER_CAPABILITIES,
  TIER_STORAGE_KEY,
  isTier,
  probeWebGL,
  readBaseTier,
} from "@/lib/device-tier";
import { createStore, useStore } from "@/lib/store";

interface DeviceTierValue {
  /** Tier in effect right now. */
  tier: DeviceTier;
  /** What was asked for: "auto", or a forced tier from the footer or ?tier=. */
  preference: TierPreference;
  /** What detection alone would pick, for display next to "Auto". */
  detectedTier: DeviceTier;
  /** False on the server and during hydration. */
  ready: boolean;
  setManualTier: (tier: TierPreference) => void;
  capabilities: TierCapabilities;
}

const DeviceTierContext = createContext<DeviceTierValue | null>(null);

const savedPreference = createStore<TierPreference>("auto", {
  key: TIER_STORAGE_KEY,
  parse: (raw) => (isTier(raw) ? raw : "auto"),
});
/** null on the server; "low" is the SSR baseline because it is the cheapest correct render. */
const detected = createStore<DeviceTier | null>(null);
/** ?tier= wins until someone uses the switcher. Not persisted, so shared demo links stay one-off. */
const urlOverride = createStore<DeviceTier | null>(null);

if (typeof window !== "undefined") {
  const param = new URLSearchParams(window.location.search).get("tier");
  if (isTier(param)) urlOverride.set(param);
  detected.set(readBaseTier());
}

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

export function DeviceTierProvider({ children }: { children: React.ReactNode }) {
  const saved = useStore(savedPreference);
  const auto = useStore(detected);
  const forced = useStore(urlOverride);
  const reducedMotion = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );

  const preference: TierPreference = forced ?? saved;
  const detectedTier = auto ?? "low";
  const tier = preference === "auto" ? detectedTier : preference;

  // The GPU probe runs after first paint, and only when its answer can change the tier.
  useEffect(() => {
    if (preference !== "auto") return;
    const id = window.setTimeout(() => {
      const base = readBaseTier();
      const gpu = base === "low" ? "hardware" : probeWebGL();
      const next: DeviceTier = gpu === "hardware" ? base : gpu === "software" ? "low" : "mid";
      if (next !== detected.get()) detected.set(next);
    }, 200);
    return () => window.clearTimeout(id);
  }, [preference]);

  useEffect(() => {
    if (auto) document.documentElement.dataset.tier = tier;
  }, [tier, auto]);

  const setManualTier = useCallback((next: TierPreference) => {
    savedPreference.set(next);
    urlOverride.set(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has("tier")) {
      url.searchParams.delete("tier");
      window.history.replaceState(window.history.state, "", url);
    }
  }, []);

  const value = useMemo<DeviceTierValue>(() => {
    const caps = TIER_CAPABILITIES[tier];
    return {
      tier,
      preference,
      detectedTier,
      ready: auto !== null,
      setManualTier,
      capabilities: reducedMotion ? { ...caps, enableMotion: false } : caps,
    };
  }, [tier, preference, detectedTier, auto, setManualTier, reducedMotion]);

  return <DeviceTierContext value={value}>{children}</DeviceTierContext>;
}

export function useDeviceTier(): DeviceTierValue {
  const value = useContext(DeviceTierContext);
  if (!value) throw new Error("useDeviceTier must be used inside <DeviceTierProvider>");
  return value;
}
