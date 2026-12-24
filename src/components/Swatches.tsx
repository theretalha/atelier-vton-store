import type { ProductColor } from "@/lib/repository/types";

interface SwatchesProps {
  colors: ProductColor[];
  value: string;
  onChange: (name: string) => void;
  name: string;
}

export function Swatches({ colors, value, onChange, name }: SwatchesProps) {
  return (
    <fieldset>
      <legend className="sr-only">Colour</legend>
      <div className="flex">
        {colors.map((c) => (
          <label
            key={c.name}
            title={c.name}
            className="group/swatch grid size-8 cursor-pointer place-items-center rounded-full has-focus-visible:outline-2 has-focus-visible:outline-gold-deep"
          >
            <input
              type="radio"
              name={name}
              value={c.name}
              checked={value === c.name}
              onChange={() => onChange(c.name)}
              className="sr-only"
            />
            <span className="sr-only">{c.name}</span>
            <span
              aria-hidden
              className="size-5 rounded-full border border-ink/30 ring-ink ring-offset-2 ring-offset-paper-raised group-has-checked/swatch:ring-[1.5px]"
              style={{ backgroundColor: c.hex }}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
