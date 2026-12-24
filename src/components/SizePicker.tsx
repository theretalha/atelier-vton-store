import type { SizeStock } from "@/lib/repository/types";

interface SizePickerProps {
  sizes: SizeStock[];
  value: string | null;
  onChange: (size: string) => void;
  /** Radio group name, unique on the page. */
  name: string;
  error?: boolean;
}

export function SizePicker({ sizes, value, onChange, name, error }: SizePickerProps) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="sr-only">Size</legend>
      <div className="flex flex-wrap gap-1.5">
        {sizes.map(({ size, stock }) => (
          <label
            key={size}
            className={`relative grid h-10 min-w-10 place-items-center rounded-[2px] border px-2 text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold-deep ${
              stock < 1
                ? "cursor-not-allowed border-line text-ink-muted line-through"
                : "cursor-pointer border-ink/45 hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-paper"
            } ${error && stock > 0 ? "border-alert" : ""}`}
          >
            <input
              type="radio"
              name={name}
              value={size}
              checked={value === size}
              disabled={stock < 1}
              onChange={() => onChange(size)}
              className="sr-only"
            />
            {size}
            {stock < 1 && <span className="sr-only"> sold out</span>}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm font-medium text-alert">
          Choose a size first.
        </p>
      )}
    </fieldset>
  );
}
