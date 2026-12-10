"use client";

/** Calm tab bar for switching between views of one screen: one quiet track,
 * the chosen view lifted out of it. Choices inside forms keep using Chip. */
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
    <div role="tablist" aria-label={label} className="flex rounded-full bg-surface p-1 md:inline-flex">
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.id)}
            className={`min-w-0 flex-1 truncate rounded-full px-1 py-2 text-[12.5px] font-semibold transition-colors md:flex-none md:px-4.5 md:text-[13.5px] ${
              active ? "bg-surface-2 text-ink shadow-[0_1px_2px_rgba(0,0,0,0.4)]" : "text-muted hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
