"use client";

import { MessageCircle, Minus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatPrice, usesPlaceholderWhatsApp } from "@/config/store.config";
import { lineKey, useShop } from "@/context/StoreContext";
import type { CartItem } from "@/lib/repository/types";
import { orderReceipt, whatsappUrl } from "@/lib/whatsapp";
import { Drawer } from "./Drawer";
import { ProductImage } from "./ProductImage";

export function CartDrawer() {
  const { panel, items, count, subtotal, closePanel, clear } = useShop();
  const [sentUrl, setSentUrl] = useState<string | null>(null);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const field = (name: string) => String(data.get(name) ?? "");
    const url = whatsappUrl(
      orderReceipt(items, { name: field("name"), city: field("city"), address: field("address") }),
    );
    setSentUrl(url);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const close = () => {
    setSentUrl(null);
    closePanel();
  };

  return (
    <Drawer open={panel?.type === "bag"} onClose={close} title="Your bag" testId="cart-drawer">
      {items.length === 0 ? (
        <div className="grid flex-1 place-content-center gap-4 p-8 text-center">
          <p className="font-display text-3xl">Your bag is empty.</p>
          <button type="button" onClick={close} className="btn bg-sage text-paper hover:bg-ink">
            Browse the collection
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto overscroll-contain">
          <ul className="divide-y divide-line px-5">
            {items.map((item) => (
              <BagLine key={lineKey(item)} item={item} />
            ))}
          </ul>

          <div className="border-t border-line bg-paper px-5 py-5">
            <p className="flex items-baseline justify-between text-lg">
              <span>
                Subtotal <span className="text-[0.9375rem] text-ink-muted">({count} {count === 1 ? "item" : "items"})</span>
              </span>
              <span data-testid="subtotal" className="font-semibold tabular-nums">
                {formatPrice(subtotal)}
              </span>
            </p>
            <p className="mt-1 text-sm text-ink-muted">Delivery is confirmed on WhatsApp. Pay when it arrives.</p>

            <form onSubmit={submit} className="mt-5 grid gap-4">
              <Field id="name" label="Full name" error="Enter the name for the parcel.">
                <input id="name" name="name" autoComplete="name" required className="field" />
              </Field>
              <Field id="city" label="City" error="Enter your city.">
                <input id="city" name="city" autoComplete="address-level2" required className="field" />
              </Field>
              <Field id="address" label="Street address" error="Enter the house, street and area.">
                <textarea id="address" name="address" autoComplete="street-address" required rows={2} className="field" />
              </Field>
              <button type="submit" data-testid="whatsapp-order" className="btn min-h-12 bg-sage text-paper hover:bg-ink">
                <MessageCircle size={18} aria-hidden />
                Order via WhatsApp
              </button>
              {process.env.NODE_ENV === "development" && usesPlaceholderWhatsApp && (
                <p className="text-sm text-alert">
                  Dev note: set whatsapp.number in store.config.ts. Orders are going to a placeholder.
                </p>
              )}
            </form>

            <div role="status">
              {sentUrl && (
                <div className="mt-4 border-t border-line pt-4 text-[0.9375rem]">
                  <p>Your order is ready in WhatsApp. Press send there to confirm it.</p>
                  <div className="mt-2 flex gap-5">
                    <a
                      href={sentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="whatsapp-link"
                      className="py-2 font-semibold underline underline-offset-4"
                    >
                      Open WhatsApp again
                    </a>
                    <button type="button" onClick={clear} className="py-2 underline underline-offset-4">
                      Empty bag
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[0.9375rem] font-medium">
        {label}
      </label>
      {children}
      <p className="field-error mt-1 text-sm font-medium text-alert">Error: {error}</p>
    </div>
  );
}

function BagLine({ item }: { item: CartItem }) {
  const { items, setQuantity } = useShop();
  const key = lineKey(item);
  const taken = items
    .filter((i) => i.productId === item.productId && i.size === item.size)
    .reduce((n, i) => n + i.quantity, 0);
  const atLimit = taken >= item.maxQuantity;
  const step = "grid size-11 place-items-center disabled:opacity-35";

  return (
    <li className="flex gap-4 py-4" data-testid="bag-line">
      <div className="relative h-28 w-22 shrink-0 rounded-[2px] bg-sage-soft">
        <ProductImage src={item.image} alt="" fill sizes="88px" className="object-contain p-2" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3">
          <h2 className="font-semibold">{item.name}</h2>
          <p className="shrink-0 tabular-nums">{formatPrice(item.price * item.quantity)}</p>
        </div>
        <p className="text-[0.9375rem] text-ink-muted">
          Size {item.size}, {item.color}
        </p>
        <div className="mt-1 flex items-center justify-between">
          <div className="flex items-center rounded-[2px] border border-ink/35">
            <button
              type="button"
              className={step}
              onClick={() => setQuantity(key, item.quantity - 1)}
              disabled={item.quantity <= 1}
              aria-label={`One less ${item.name}`}
            >
              <Minus size={16} aria-hidden />
            </button>
            <span className="min-w-6 text-center tabular-nums" aria-live="polite">
              {item.quantity}
            </span>
            <button
              type="button"
              className={step}
              onClick={() => setQuantity(key, item.quantity + 1)}
              disabled={atLimit}
              aria-label={`One more ${item.name}`}
            >
              <Plus size={16} aria-hidden />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setQuantity(key, 0)}
            aria-label={`Remove ${item.name}`}
            className="grid size-11 place-items-center text-ink-muted hover:text-alert"
          >
            <Trash2 size={18} strokeWidth={1.6} aria-hidden />
          </button>
        </div>
        {atLimit && <p className="mt-1 text-sm text-alert">That is all we have in {item.size}.</p>}
      </div>
    </li>
  );
}
