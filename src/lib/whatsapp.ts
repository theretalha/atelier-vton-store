import { formatPrice, storeConfig } from "@/config/store.config";
import type { CartItem } from "./repository/types";

export interface Customer {
  name: string;
  city: string;
  address: string;
}

/** WhatsApp treats * _ ~ ` as formatting; keep customer text literal and on one line. */
const plain = (s: string) => s.replace(/[*_~`]/g, "").replace(/\s+/g, " ").trim();

export function orderReceipt(items: CartItem[], customer: Customer): string {
  const { brand, whatsapp } = storeConfig;
  const total = items.reduce((n, i) => n + i.price * i.quantity, 0);
  const lines = items.map((i, n) =>
    [
      `${n + 1}. *${i.name}*`,
      `   SKU: ${i.sku} | Size: ${i.size} | Colour: ${i.color}`,
      `   ${i.quantity} x ${formatPrice(i.price)} = ${formatPrice(i.price * i.quantity)}`,
    ].join("\n"),
  );
  return [
    whatsapp.greeting,
    `*${brand.plainName} order*`,
    lines.join("\n\n"),
    `*Total: ${formatPrice(total)}*\n${whatsapp.paymentNote}`,
    `*Deliver to*\n${plain(customer.name)}\n${plain(customer.address)}\n${plain(customer.city)}`,
  ].join("\n\n");
}

export const whatsappUrl = (text: string) =>
  `https://wa.me/${storeConfig.whatsapp.number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
