import { formatPrice } from "@/config/store.config";

export function Price({ price, compareAt, className = "" }: { price: number; compareAt: number | null; className?: string }) {
  const onSale = compareAt !== null && compareAt > price;
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 tabular-nums ${className}`}>
      <span className="font-semibold">
        {onSale && <span className="sr-only">Now </span>}
        {formatPrice(price)}
      </span>
      {onSale && (
        <s className="text-[0.9em] text-ink-muted">
          <span className="sr-only">Was </span>
          {formatPrice(compareAt)}
        </s>
      )}
    </p>
  );
}
