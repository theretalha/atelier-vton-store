"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useDeviceTier } from "@/context/DeviceTierContext";
import { useShop } from "@/context/StoreContext";
import { usePointerLight } from "@/hooks/usePointerLight";
import { lowStock, useSelection } from "@/hooks/useSelection";
import type { Product } from "@/lib/repository/types";
import { Price } from "./Price";
import { ProductImage } from "./ProductImage";
import { SizePicker } from "./SizePicker";
import { Swatches } from "./Swatches";

/** `wide` spreads the worn shot and the flat-lay side by side, lookbook style. */
export function ProductCard({ product, wide = false }: { product: Product; wide?: boolean }) {
  const { openStudio } = useShop();
  const { capabilities } = useDeviceTier();
  const light = usePointerLight();
  const pick = useSelection(product);
  const scarce = lowStock(product);

  const flat = (
    <div
      className="relative h-full"
      style={{ backgroundColor: `color-mix(in oklab, ${pick.hex} 22%, var(--paper-raised))` }}
    >
      <ProductImage
        key={pick.images.garmentFlatLay}
        src={pick.images.garmentFlatLay}
        alt={`${product.name} in ${pick.color}, laid flat`}
        fill
        sizes={wide ? "(min-width: 1024px) 30vw, 50vw" : "(min-width: 1024px) 30vw, (min-width: 480px) 50vw, 100vw"}
        className="object-contain p-[9%]"
      />
    </div>
  );
  const model = (
    <ProductImage
      key={pick.images.model}
      src={pick.images.model}
      alt={`${product.name} in ${pick.color}, worn on a mannequin`}
      fill
      sizes={wide ? "(min-width: 1024px) 30vw, 50vw" : "(min-width: 1024px) 30vw, (min-width: 480px) 50vw, 100vw"}
      className="object-cover object-[50%_30%]"
    />
  );

  return (
    <article {...light.handlers} data-testid="product-card" className="group flex h-full flex-col">
      <Link
        href={`/product/${product.slug}`}
        aria-label={`${product.name}, view details`}
        className={`relative block overflow-hidden rounded-[2px] ${light.active ? "tilt" : ""} ${
          wide ? "aspect-[8/5.4]" : "aspect-[4/5]"
        } lg:aspect-auto lg:h-[34rem]`}
      >
        {wide ? (
          <div className="grid h-full grid-cols-2">
            <div className="relative">{model}</div>
            {flat}
          </div>
        ) : (
          <>
            {flat}
            {capabilities.enableMotion && (
              <div className="absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
                {model}
              </div>
            )}
          </>
        )}
        {(pick.soldOut || scarce) && (
          <span className="absolute top-3 left-3 rounded-[2px] bg-ink px-2 py-1 text-xs font-semibold text-paper">
            {pick.soldOut ? "Sold out" : `Only ${scarce!.stock} left in ${scarce!.size}`}
          </span>
        )}
      </Link>

      <div className={`flex flex-1 flex-col pt-4 ${wide ? "gap-x-8 lg:flex-row lg:justify-between" : ""}`}>
        <div className="flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-2xl leading-tight">
              <Link href={`/product/${product.slug}`} tabIndex={-1}>
                {product.name}
              </Link>
            </h3>
            <Swatches colors={product.colors} value={pick.color} onChange={pick.setColor} name={`card-color-${product.id}`} />
          </div>
          <Price price={product.price} compareAt={product.compareAtPrice} className="mt-1" />
          {wide && <p className="mt-2 hidden max-w-[52ch] text-[0.9375rem] text-ink-muted lg:block">{product.description}</p>}
        </div>

        <div className={`mt-3 ${wide ? "lg:mt-0 lg:w-[21rem]" : ""}`}>
          <SizePicker
            sizes={product.sizes}
            value={pick.size}
            onChange={pick.setSize}
            name={`card-size-${product.id}`}
            error={pick.missingSize}
          />
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="try-on"
              onClick={() => openStudio(product.id, pick.color)}
              className="btn border-ink px-2 hover:bg-ink hover:text-paper"
            >
              <Sparkles size={16} aria-hidden />
              Try on me
            </button>
            <button
              type="button"
              data-testid="add-to-bag"
              disabled={pick.soldOut}
              onClick={pick.addToBag}
              className="btn bg-sage px-2 text-paper hover:bg-ink"
            >
              Add to bag
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
