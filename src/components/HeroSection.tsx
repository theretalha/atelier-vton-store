"use client";

import { ArrowDown, Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { formatPrice, storeConfig } from "@/config/store.config";
import { useDeviceTier } from "@/context/DeviceTierContext";
import { useShop } from "@/context/StoreContext";
import { usePointerLight } from "@/hooks/usePointerLight";
import type { Product } from "@/lib/repository/types";
import { FitLayers } from "./FitLayers";
import { ProductImage } from "./ProductImage";
import { Reveal } from "./Reveal";

const FabricGrain = dynamic(() => import("./FabricGrain"), { ssr: false });

const { hero, presets } = storeConfig.tryOn;
const preset = presets.find((p) => p.id === hero.presetId) ?? presets[0];
const HERO_MODEL = { src: hero.src, aspect: preset.aspect, anchors: preset.anchors, alt: "Model facing the camera" };

/** The product is the pitch: the hero is a working fitting, on every tier. */
export function HeroSection({ products }: { products: Product[] }) {
  const { capabilities, ready } = useDeviceTier();
  const { openStudio } = useShop();
  const light = usePointerLight();
  const [selected, setSelected] = useState(products[0]);
  const [compare, setCompare] = useState(100);

  return (
    <section
      {...light.handlers}
      className="on-ink relative isolate overflow-hidden bg-ink text-paper"
      aria-labelledby="hero-title"
    >
      {ready && capabilities.enableWebGL && capabilities.enableMotion && (
        <FabricGrain className="absolute inset-0 -z-10 size-full" />
      )}
      {light.active && <div aria-hidden className="spotlight absolute inset-0 -z-10" />}

      <div className="mx-auto grid max-w-[90rem] gap-x-10 px-4 sm:px-8 lg:min-h-[min(50rem,calc(100dvh-7.5rem))] lg:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col justify-center pt-10 pb-6 lg:py-16">
          <Reveal>
            <h1
              id="hero-title"
              className="max-w-[11ch] font-display text-[clamp(3.1rem,8.2vw,8rem)] leading-[1.02] font-normal tracking-[-0.02em] text-balance"
            >
              {storeConfig.brand.tagline}
            </h1>
          </Reveal>
          <Reveal index={1}>
            <p className="mt-6 max-w-[42ch] text-lg leading-relaxed text-paper/80">
              {storeConfig.copy.heroBody}
            </p>
          </Reveal>
          <Reveal index={2} className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              data-testid="hero-try-on"
              onClick={() => openStudio(selected.id)}
              className="btn bg-gold text-ink hover:bg-paper"
            >
              <Sparkles size={18} aria-hidden />
              Try it on my photo
            </button>
            <a href="#collection" className="btn border-paper/40 hover:border-gold hover:text-gold">
              See the collection
              <ArrowDown size={18} aria-hidden />
            </a>
          </Reveal>
        </div>

        <Reveal index={3} className="flex flex-col items-center justify-end lg:pt-8">
          <div className="flex w-full max-w-[34rem] items-end justify-center gap-4 sm:gap-6">
            <fieldset className="grid shrink-0 gap-2 pb-6">
              <legend className="sr-only">Dress the model</legend>
              {products.map((p) => (
                <label
                  key={p.id}
                  className="relative grid size-13 cursor-pointer place-items-center rounded-[2px] bg-paper/10 has-checked:bg-paper/90 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold sm:size-16"
                >
                  <input
                    type="radio"
                    name="hero-garment"
                    className="sr-only"
                    checked={p.id === selected.id}
                    onChange={() => setSelected(p)}
                  />
                  <span className="sr-only">{p.name}</span>
                  <ProductImage
                    src={p.images.garmentFlatLay}
                    alt=""
                    fill
                    sizes="64px"
                    quality={75}
                    loading="eager"
                    className="object-contain p-1.5"
                  />
                </label>
              ))}
            </fieldset>

            <div className="min-w-0 flex-1">
              <div className={light.active ? "tilt" : undefined}>
                <div className="relative mx-auto aspect-[2/3] max-h-[41rem] w-full max-w-[27.4rem]">
                  <FitLayers
                    person={HERO_MODEL}
                    product={selected}
                    garmentSrc={selected.images.tryOn ?? selected.images.garmentFlatLay}
                    compare={compare}
                    eager
                  />
                  {compare < 100 && (
                    <div aria-hidden className="absolute inset-y-0 w-px bg-gold" style={{ left: `${compare}%` }} />
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="flex w-full max-w-[34rem] flex-wrap items-center gap-x-6 gap-y-1 border-t border-paper/20 py-4">
            <p aria-live="polite" className="min-w-0 flex-1 text-[0.9375rem]">
              <span className="block font-semibold">{selected.name}</span>
              <span className="text-paper/75">{formatPrice(selected.price)}</span>
            </p>
            <label className="flex flex-1 basis-40 items-center gap-3 text-sm">
              <span className="whitespace-nowrap">Compare</span>
              <input
                type="range"
                min={0}
                max={100}
                value={100 - compare}
                onChange={(e) => setCompare(100 - Number(e.target.value))}
                className="range"
                style={{ accentColor: "var(--gold)" }}
              />
            </label>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
