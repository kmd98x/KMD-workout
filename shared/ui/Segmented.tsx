"use client";

/** Quiet text tabs for switching between views of one screen: plain words
 * on a hairline, the chosen one in full ink with a line under it. The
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
      className={`flex overflow-x-auto shadow-[inset_0_-1px_0_var(--color-line)] [scrollbar-width:none] md:justify-start md:gap-9 ${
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
            onClick={(e) => {
              // With many tabs the row scrolls on a phone: keep the chosen
              // one fully in view.
              e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
              onChange(o.id);
            }}
            className={`shrink-0 border-b-2 pt-1 pb-3 whitespace-nowrap transition-colors md:text-[14.5px] ${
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
