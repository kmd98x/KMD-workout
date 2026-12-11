"use client";

/** Quiet text tabs for switching between views of one screen: plain words
 * on a hairline, the chosen one in full ink with a thin line under it. The
 * row scrolls sideways when the labels don't fit, so nothing is cut off.
 * Choices inside forms keep using Chip. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`flex overflow-x-auto border-b border-line/70 [scrollbar-width:none] md:justify-start md:gap-9 ${
        options.length > 4 ? "justify-between gap-3" : "gap-8"
      }`}
    >
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.id)}
            className={`-mb-px shrink-0 border-b-[1.5px] pt-1 pb-3 whitespace-nowrap transition-colors md:text-[14.5px] ${
              options.length > 4 ? "text-[13.5px]" : "text-[14.5px]"
            } ${
              active ? "border-ink font-medium text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
