"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useShop } from "@/context/StoreContext";

// Neither drawer costs anything until it is first opened.
const CartDrawer = dynamic(() => import("./CartDrawer").then((m) => m.CartDrawer), { ssr: false });
const TryOnDrawer = dynamic(() => import("./TryOnDrawer").then((m) => m.TryOnDrawer), { ssr: false });

export function Drawers() {
  const { panel } = useShop();
  const [used, setUsed] = useState({ bag: false, studio: false });
  if (panel && !used[panel.type]) setUsed({ ...used, [panel.type]: true });

  return (
    <>
      {used.bag && <CartDrawer />}
      {used.studio && <TryOnDrawer />}
    </>
  );
}
