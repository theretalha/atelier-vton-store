"use client";

import { RotateCcw, Sparkles, Trash2, Upload, ZoomIn } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { storeConfig } from "@/config/store.config";
import { useDeviceTier } from "@/context/DeviceTierContext";
import { useShop } from "@/context/StoreContext";
import { useAiTryOn } from "@/hooks/useAiTryOn";
import { useSelection } from "@/hooks/useSelection";
import { useWardrobe, type WardrobeModel } from "@/hooks/useWardrobe";
import type { Product } from "@/lib/repository/types";
import { type FitAdjustment, NO_ADJUSTMENT } from "@/lib/tryon/placement";
import { Drawer } from "./Drawer";
import { FittingStage } from "./FittingStage";
import { Price } from "./Price";
import { ProductImage } from "./ProductImage";
import { SizePicker } from "./SizePicker";
import { Swatches } from "./Swatches";

export function TryOnDrawer() {
  const { panel, products, closePanel } = useShop();
  const { capabilities } = useDeviceTier();
  const wardrobe = useWardrobe(capabilities.tryOnMaxWidth);
  const ai = useAiTryOn();

  const request = panel?.type === "studio" ? panel : null;
  const [productId, setProductId] = useState(request?.productId ?? products[0].id);
  const [color, setColor] = useState(request?.color);

  // Opening the studio from another card swaps the piece; closing keeps the last one.
  const [lastRequest, setLastRequest] = useState(request);
  if (request && request !== lastRequest) {
    setLastRequest(request);
    if (request.productId) {
      setProductId(request.productId);
      setColor(request.color);
    }
  }

  const product = products.find((p) => p.id === productId) ?? products[0];

  return (
    <Drawer open={request !== null} onClose={closePanel} title="My wardrobe" width="68rem" testId="tryon-drawer">
      {wardrobe.model ? (
        <Studio
          product={product}
          initialColor={color}
          model={wardrobe.model}
          wardrobe={wardrobe}
          ai={ai}
          onPickProduct={(id) => {
            setProductId(id);
            setColor(undefined);
          }}
        />
      ) : (
        <p className="p-8 text-ink-muted">Opening your wardrobe</p>
      )}
    </Drawer>
  );
}

interface StudioProps {
  product: Product;
  initialColor?: string;
  model: WardrobeModel;
  wardrobe: ReturnType<typeof useWardrobe>;
  ai: ReturnType<typeof useAiTryOn>;
  onPickProduct: (id: string) => void;
}

function Studio({ product, initialColor, model, wardrobe, ai, onPickProduct }: StudioProps) {
  const { products } = useShop();
  const { tier, capabilities } = useDeviceTier();
  const pick = useSelection(product, initialColor);
  const [fits, setFits] = useState<Record<string, FitAdjustment>>({});
  const [compare, setCompare] = useState(100);
  const [loupe, setLoupe] = useState(false);

  // An adjustment belongs to one piece on one photo; anything new starts from the automatic fit.
  const fitKey = `${model.id}|${product.id}`;
  const adjust = fits[fitKey] ?? NO_ADJUSTMENT;
  const setAdjust = (value: FitAdjustment) => setFits((all) => ({ ...all, [fitKey]: value }));

  const lookKey = `${model.id}|${product.id}|${pick.color}`;
  const render = ai.renders[lookKey] ?? null;
  const busy = ai.pendingKey === lookKey;
  const canZoom = tier === "high";
  const status = ai.message?.key === lookKey ? ai.message.text : null;

  return (
    <div className="flex-1 overflow-y-auto overscroll-contain lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:overflow-hidden">
      <div className="flex flex-col bg-paper p-4 lg:min-h-0 lg:p-6">
        <div className="flex h-[min(58dvh,34rem)] items-center justify-center [container-type:size] lg:h-auto lg:min-h-0 lg:flex-1">
          <FittingStage
            model={model}
            product={product}
            garmentSrc={pick.images.tryOn ?? pick.images.garmentFlatLay}
            adjust={adjust}
            onAdjust={setAdjust}
            compare={compare}
            onCompare={setCompare}
            render={render}
            loupe={canZoom && loupe}
            shadow={capabilities.enableBlur}
            busy={busy}
          />
        </div>
        <div className="mx-auto mt-3 flex w-full max-w-md items-center gap-3">
          <label className="flex flex-1 items-center gap-3 text-[0.9375rem]">
            <span>Before</span>
            <input
              type="range"
              min={0}
              max={100}
              value={compare}
              onChange={(e) => setCompare(Number(e.target.value))}
              aria-label="Compare before and after"
              data-testid="compare"
              className="range"
            />
            <span aria-hidden>After</span>
          </label>
          {canZoom && (
            <button
              type="button"
              aria-pressed={loupe}
              onClick={() => setLoupe((v) => !v)}
              className="btn border-ink/40 px-3 aria-pressed:bg-ink aria-pressed:text-paper"
            >
              <ZoomIn size={18} aria-hidden />
              Zoom
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-6 border-line p-5 lg:overflow-y-auto lg:overscroll-contain lg:border-l">
        <section aria-label="Garments">
          <div className="scrollbar-none -mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 py-1" data-testid="garment-rail">
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.id === product.id}
                aria-label={p.name}
                onClick={() => p.id !== product.id && onPickProduct(p.id)}
                className="relative h-24 w-19 shrink-0 snap-start rounded-[2px] border border-line bg-sage-soft aria-pressed:border-2 aria-pressed:border-ink"
              >
                <ProductImage src={p.images.garmentFlatLay} alt="" fill sizes="76px" className="object-contain p-2" />
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl leading-tight">{product.name}</h2>
              <Price price={product.price} compareAt={product.compareAtPrice} />
            </div>
            <Swatches colors={product.colors} value={pick.color} onChange={pick.setColor} name="studio-color" />
          </div>
        </section>

        <div className="grid gap-2">
          {render ? (
            <button type="button" onClick={() => ai.discard(lookKey)} className="btn border-ink hover:bg-ink hover:text-paper">
              <RotateCcw size={18} aria-hidden />
              Back to fit preview
            </button>
          ) : (
            <button
              type="button"
              data-testid="generate"
              disabled={busy}
              onClick={() => ai.generate(lookKey, model, product, pick.images.garmentFlatLay, capabilities.tryOnMaxWidth)}
              className="btn min-h-12 bg-ink text-paper hover:bg-sage"
            >
              <Sparkles size={18} aria-hidden />
              {busy ? "Rendering" : "Generate AI try-on"}
            </button>
          )}
          <p role="status" data-testid="ai-status" className={status ? "text-[0.9375rem]" : "sr-only"}>
            {status}
          </p>
        </div>

        <div>
          <SizePicker sizes={product.sizes} value={pick.size} onChange={pick.setSize} name="studio-size" error={pick.missingSize} />
          <button
            type="button"
            onClick={pick.addToBag}
            disabled={pick.soldOut}
            data-testid="studio-add"
            className="btn mt-3 w-full bg-sage text-paper hover:bg-ink"
          >
            {pick.soldOut ? "Sold out" : "Add to bag"}
          </button>
        </div>

        {!render && <FitControls value={adjust} onChange={setAdjust} />}
        <PhotoPicker model={model} wardrobe={wardrobe} />
      </div>
    </div>
  );
}

const CONTROLS: { key: keyof FitAdjustment; label: string; min: number; max: number; step: number }[] = [
  { key: "scale", label: "Size", min: 0.5, max: 1.8, step: 0.01 },
  { key: "dx", label: "Left, right", min: -0.6, max: 0.6, step: 0.005 },
  { key: "dy", label: "Up, down", min: -0.6, max: 0.6, step: 0.005 },
  { key: "rotate", label: "Tilt", min: -25, max: 25, step: 0.5 },
];

/** The keyboard and screen-reader route to everything dragging does. */
function FitControls({ value, onChange }: { value: FitAdjustment; onChange: (next: FitAdjustment) => void }) {
  return (
    <details className="border-t border-line pt-4">
      <summary className="py-1 font-semibold">Adjust the fit</summary>
      <div className="mt-2 grid gap-1">
        {CONTROLS.map(({ key, label, min, max, step }) => (
          <label key={key} className="grid grid-cols-[6rem_1fr] items-center gap-3 text-[0.9375rem]">
            {label}
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={value[key]}
              onChange={(e) => onChange({ ...value, [key]: Number(e.target.value) })}
              className="range"
            />
          </label>
        ))}
        <button type="button" onClick={() => onChange(NO_ADJUSTMENT)} className="justify-self-start py-2 underline underline-offset-4">
          Reset fit
        </button>
      </div>
    </details>
  );
}

function PhotoPicker({ model, wardrobe }: { model: WardrobeModel; wardrobe: ReturnType<typeof useWardrobe> }) {
  const input = useRef<HTMLInputElement>(null);
  const { busy, notice, upload, choosePreset, forget } = wardrobe;
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (notice?.tone === "error") noticeRef.current?.scrollIntoView({ block: "nearest" });
  }, [notice]);

  return (
    <section aria-labelledby="photo-title" className="border-t border-line pt-4">
      <h2 id="photo-title" className="font-semibold">
        Your model
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {storeConfig.tryOn.presets.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={model.presetId === p.id}
            aria-label={`Use ${p.label} as the model`}
            onClick={() => choosePreset(p.id)}
            className="relative h-20 w-14 overflow-hidden rounded-[2px] border border-line aria-pressed:border-2 aria-pressed:border-ink"
          >
            <ProductImage src={p.src} alt="" fill sizes="56px" className="object-cover object-top" />
          </button>
        ))}
        {model.kind === "upload" && (
          <span
            role="img"
            aria-label="Your saved photo, in use"
            className="h-20 w-14 rounded-[2px] border-2 border-ink bg-cover bg-top"
            style={{ backgroundImage: `url(${model.src})` }}
          />
        )}
      </div>

      <input
        ref={input}
        id="wardrobe-photo"
        data-testid="photo-input"
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="btn border-ink hover:bg-ink hover:text-paper"
        >
          <Upload size={18} aria-hidden />
          {busy ? "Preparing photo" : model.kind === "upload" ? "Change photo" : "Use my photo"}
        </button>
        {model.kind === "upload" && (
          <button type="button" onClick={forget} className="btn px-3 text-alert hover:bg-alert hover:text-paper">
            <Trash2 size={18} aria-hidden />
            Delete photo
          </button>
        )}
      </div>
      <p
        ref={noticeRef}
        role="status"
        data-testid="photo-notice"
        className={notice ? `mt-3 text-[0.9375rem] ${notice.tone === "error" ? "font-medium text-alert" : ""}` : "sr-only"}
      >
        {notice?.text}
      </p>
      <p className="mt-3 text-sm text-ink-muted">
        Stand facing the camera against a plain wall. Your photo is saved on this device only, and is sent for rendering
        only when you tap Generate AI try-on.
      </p>
    </section>
  );
}
