"use client";

import Link from "next/link";
import { storeConfig } from "@/config/store.config";
import { useDeviceTier } from "@/context/DeviceTierContext";
import { useShop } from "@/context/StoreContext";
import type { DeviceTier, TierPreference } from "@/lib/device-tier";

const MODES: { value: TierPreference; label: string; hint?: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "low", label: "Lite", hint: "Low-End" },
  { value: "mid", label: "Balanced" },
  { value: "high", label: "Ultra", hint: "High-End" },
];

const TIER_NAME: Record<DeviceTier, string> = { low: "Lite", mid: "Balanced", high: "Ultra" };

export function Footer() {
  const { tier, preference, detectedTier, ready, setManualTier, capabilities } = useDeviceTier();
  const { openStudio } = useShop();

  const facts = [
    ["Animation", capabilities.enableMotion ? "On" : "Off"],
    ["Blur", capabilities.enableBlur ? "On" : "Off"],
    ["WebGL cloth and zoom", capabilities.enableWebGL ? "On" : "Off"],
    ["Try-on photo", `${capabilities.tryOnMaxWidth}px`],
  ];

  return (
    <footer className="on-ink bg-ink text-paper">
      <div className="mx-auto grid max-w-[90rem] gap-12 px-4 py-14 sm:px-8 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <p className="font-display text-4xl leading-tight sm:text-5xl">{storeConfig.brand.name}</p>
          <p className="mt-3 max-w-[44ch] text-paper/75">{storeConfig.brand.description}</p>
          <nav aria-label="Footer" className="mt-6 flex flex-wrap gap-x-6">
            <Link href="/#collection" className="py-2 hover:text-gold">
              Collection
            </Link>
            <button type="button" onClick={() => openStudio()} className="py-2 hover:text-gold">
              My wardrobe
            </button>
          </nav>
        </div>

        <section aria-labelledby="perf-title" className="border-t border-paper/20 pt-6 lg:border-t-0 lg:pt-0">
          <h2 id="perf-title" className="text-lg font-semibold">
            Performance mode
          </h2>
          <p className="mt-1 max-w-[52ch] text-[0.9375rem] text-pretty text-paper/75">
            The store adapts to each shopper&apos;s phone. Switch modes to see what they see.
          </p>
          <fieldset className="mt-5" data-testid="tier-switcher">
            <legend className="sr-only">Performance mode</legend>
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[2px] border border-paper/25 bg-paper/25 sm:grid-cols-4">
              {MODES.map(({ value, label, hint }) => (
                <label
                  key={value}
                  className="flex min-h-14 cursor-pointer flex-col justify-center bg-ink px-4 py-2 has-checked:bg-gold has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:-outline-offset-4 has-focus-visible:outline-current"
                >
                  <input
                    type="radio"
                    name="tier"
                    value={value}
                    checked={preference === value}
                    onChange={() => setManualTier(value)}
                    className="sr-only"
                  />
                  <span className="font-semibold">{label}</span>
                  <span className="text-sm opacity-85">
                    {value === "auto" ? (ready ? `Detected ${TIER_NAME[detectedTier]}` : "Detecting") : (hint ?? "Most phones")}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <dl aria-live="polite" data-active-tier={tier} className="mt-5 grid grid-cols-2 gap-x-8 text-[0.9375rem]">
            {facts.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-3 border-b border-paper/15 py-2">
                <dt className="text-paper/75">{term}</dt>
                <dd className="font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <p className="border-t border-paper/15 px-4 py-5 text-center text-sm text-paper/70 sm:px-8">
        {storeConfig.brand.whiteLabelBadge}
      </p>
    </footer>
  );
}
