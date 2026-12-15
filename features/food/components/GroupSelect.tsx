"use client";

import { ChevronDown } from "lucide-react";
import { FOOD_GROUP_KEYS, FOOD_GROUPS, type FoodGroupKey } from "../lib/food";

/** Category as one dropdown (instead of a wall of buttons), for the
 * "Eten bewerken" and "Zelf invullen" sheets. */
export function GroupSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: FoodGroupKey | null;
  onChange: (g: FoodGroupKey) => void;
}) {
  return (
    <div className="relative mb-3">
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value as FoodGroupKey)}
        className={`w-full appearance-none rounded-[6px] border border-transparent bg-surface py-3 pr-10 pl-3.5 text-base outline-none focus:border-blue ${
          value ? "text-ink" : "text-muted-2"
        }`}
      >
        <option value="" disabled>
          Kies een categorie…
        </option>
        {FOOD_GROUP_KEYS.map((g) => (
          <option key={g} value={g}>
            {FOOD_GROUPS[g].label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-muted"
        strokeWidth={1.8}
      />
    </div>
  );
}
