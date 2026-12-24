"use client";

import { Pause, Play } from "lucide-react";
import { useState } from "react";
import { storeConfig } from "@/config/store.config";
import { useDeviceTier } from "@/context/DeviceTierContext";

export function Marquee() {
  const { capabilities } = useDeviceTier();
  const [paused, setPaused] = useState(false);
  const moving = capabilities.enableMotion;
  const Icon = paused ? Play : Pause;

  const list = (hidden?: boolean) => (
    <ul aria-hidden={hidden} className="flex shrink-0">
      {storeConfig.copy.promises.map((line) => (
        <li key={line} className="flex items-center font-display text-xl whitespace-nowrap italic sm:text-2xl">
          <span className="px-6">{line}</span>
          <span aria-hidden className="not-italic opacity-50">
            {"//"}
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="relative flex items-center bg-gold text-ink">
      <div className={`flex-1 py-3 ${moving ? "overflow-hidden" : "scrollbar-none overflow-x-auto"}`} tabIndex={moving ? undefined : 0} role={moving ? undefined : "region"} aria-label={moving ? undefined : "Store promises"}>
        <div className="marquee-track" data-paused={paused}>
          {list()}
          {moving && list(true)}
        </div>
      </div>
      {moving && (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Play moving text" : "Pause moving text"}
          className="grid h-13 w-12 shrink-0 place-items-center bg-gold"
        >
          <Icon size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}
