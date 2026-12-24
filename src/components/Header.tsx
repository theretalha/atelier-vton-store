"use client";

import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { storeConfig } from "@/config/store.config";
import { useShop } from "@/context/StoreContext";

export function Header() {
  const { count, openBag, openStudio } = useShop();
  return (
    <header className="on-ink sticky top-0 z-30 border-b border-white/10 bg-ink text-paper">
      <div className="mx-auto flex h-16 max-w-[90rem] items-center gap-2 px-4 sm:gap-6 sm:px-8">
        <Link href="/" className="mr-auto py-2 text-[0.9375rem] font-semibold tracking-wide whitespace-nowrap sm:text-base">
          {storeConfig.brand.name}
        </Link>
        <Link href="/#collection" className="hidden py-2 text-[0.9375rem] hover:text-gold sm:block">
          Collection
        </Link>
        <button type="button" onClick={() => openStudio()} className="px-2 py-2 text-[0.9375rem] hover:text-gold">
          My wardrobe
        </button>
        <button
          type="button"
          onClick={openBag}
          data-testid="open-bag"
          aria-label={`Open bag, ${count} ${count === 1 ? "item" : "items"}`}
          className="flex min-h-11 items-center gap-2 px-2 hover:text-gold"
        >
          <ShoppingBag size={20} strokeWidth={1.6} aria-hidden />
          <span className="min-w-4 text-[0.9375rem] tabular-nums">{count}</span>
        </button>
      </div>
    </header>
  );
}
