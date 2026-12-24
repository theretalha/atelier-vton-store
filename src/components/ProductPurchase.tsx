"use client";

import { Sparkles } from "lucide-react";
import { useShop } from "@/context/StoreContext";
import { lowStock, useSelection } from "@/hooks/useSelection";
import type { Product } from "@/lib/repository/types";
import { Price } from "./Price";
import { ProductImage } from "./ProductImage";
import { SizePicker } from "./SizePicker";
import { Swatches } from "./Swatches";

export function ProductPurchase({ product }: { product: Product }) {
  const { openStudio } = useShop();
  const pick = useSelection(product);
  const scarce = lowStock(product);

  return (
    <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:gap-14">
      <div className="grid grid-cols-2 gap-3">
        <div className="relative col-span-2 aspect-[4/5] overflow-hidden rounded-[2px] sm:aspect-[5/6]">
          <ProductImage
            src={pick.images.model}
            alt={`${product.name} in ${pick.color}, worn on a mannequin`}
            fill
            quality={75}
            loading="eager"
            fetchPriority="high"
            sizes="(min-width: 1024px) 55vw, 100vw"
            className="object-cover object-[50%_30%]"
          />
        </div>
        <div
          className="relative aspect-[4/5] rounded-[2px]"
          style={{ backgroundColor: `color-mix(in oklab, ${pick.hex} 22%, var(--paper-raised))` }}
        >
          <ProductImage
            src={pick.images.garmentFlatLay}
            alt={`${product.name} laid flat`}
            fill
            sizes="(min-width: 1024px) 28vw, 50vw"
            className="object-contain p-[9%]"
          />
        </div>
        <div className="relative aspect-[4/5] overflow-hidden rounded-[2px]">
          <ProductImage
            src={pick.images.detail}
            alt={`Close view of the ${product.name} fabric`}
            fill
            sizes="(min-width: 1024px) 28vw, 50vw"
            className="object-cover"
          />
        </div>
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <h1 className="font-display text-5xl leading-[1] sm:text-6xl">{product.name}</h1>
        <Price price={product.price} compareAt={product.compareAtPrice} className="mt-4 text-xl" />
        <p className="mt-5 max-w-[56ch] leading-relaxed">{product.description}</p>

        <div className="mt-7 flex items-center justify-between gap-4">
          <p>
            Colour: <span className="font-semibold">{pick.color}</span>
          </p>
          <Swatches colors={product.colors} value={pick.color} onChange={pick.setColor} name="pdp-color" />
        </div>
        <div className="mt-4">
          <SizePicker sizes={product.sizes} value={pick.size} onChange={pick.setSize} name="pdp-size" error={pick.missingSize} />
          {scarce && (
            <p className="mt-2 text-[0.9375rem] font-medium text-alert">
              Only {scarce.stock} left in {scarce.size}
            </p>
          )}
        </div>
        <div className="mt-6 grid gap-3">
          <button
            type="button"
            onClick={pick.addToBag}
            disabled={pick.soldOut}
            className="btn min-h-13 bg-sage text-paper hover:bg-ink"
          >
            {pick.soldOut ? "Sold out" : "Add to bag"}
          </button>
          <button
            type="button"
            onClick={() => openStudio(product.id, pick.color)}
            className="btn min-h-13 border-ink hover:bg-ink hover:text-paper"
          >
            <Sparkles size={18} aria-hidden />
            Try on me
          </button>
        </div>

        <dl className="mt-8 divide-y divide-line border-y border-line text-[0.9375rem]">
          {[
            ["Fabric", product.fabric],
            ["Fit", product.fitNote],
            ["SKU", product.sku],
          ].map(([term, value]) => (
            <div key={term} className="grid grid-cols-[5rem_1fr] gap-4 py-3">
              <dt className="text-ink-muted">{term}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
