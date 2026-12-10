"use client";

import { useQuery } from "convex/react";
import { useMemo, useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { formatAmount, type Nutrients } from "../lib/food";
import { ProductEditorSheet } from "./ProductEditorSheet";

export type PickedProduct = { _id: Id<"foodProducts">; name: string } & Nutrients;

const SHOW_MAX = 150;

/** Search-as-you-type over the user's products, with recently eaten ones
 * first and a shortcut to create a missing product on the spot. */
export function ProductPickerSheet({ onPick }: { onPick: (p: PickedProduct) => void }) {
  const { pop } = useSheet();
  const products = useQuery(api.food.listProducts);
  const recent = useQuery(api.food.recentProducts);
  const [query, setQuery] = useState("");
  // Creating a missing product happens inside this same sheet (not a
  // nested push), so saving it can pick it and close in a single pop.
  const [creating, setCreating] = useState(false);

  const q = query.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!products) return [];
    if (!q) return products;
    const hits = products.filter((p) => p.nameLower.includes(q));
    // Names that start with the query first, then the rest, both A–Z.
    return [
      ...hits.filter((p) => p.nameLower.startsWith(q)),
      ...hits.filter((p) => !p.nameLower.startsWith(q)),
    ];
  }, [products, q]);

  function pick(p: PickedProduct) {
    onPick(p);
    pop();
  }

  if (creating) {
    return (
      <ProductEditorSheet
        initialName={query.trim()}
        onClose={() => setCreating(false)}
        onSaved={(p) => pick(p)}
      />
    );
  }

  return (
    <div className="p-4">
      <SheetHeader title="Kies een product" onClose={pop} closeIcon="back" />
      <input
        autoFocus
        type="search"
        placeholder="Zoek een product…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="mb-3 w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
      />

      <button
        type="button"
        onClick={() => setCreating(true)}
        className="mb-4 w-full rounded-xl border-[1.6px] border-dashed border-line py-3 text-[14px] font-bold text-blue"
      >
        + Nieuw product{query.trim() ? ` "${query.trim()}"` : ""}
      </button>

      {!q && recent && recent.length > 0 && (
        <>
          <SectionLabel>Recent gegeten</SectionLabel>
          {recent.map((p) => (
            <ProductRow key={`r-${p._id}`} product={p} onClick={() => pick(p)} />
          ))}
          <SectionLabel>Alle producten</SectionLabel>
        </>
      )}

      {products === undefined ? (
        <p className="py-6 text-center text-sm text-muted-2">Laden…</p>
      ) : matches.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-2">
          {products.length === 0 ? "Nog geen producten — maak hierboven je eerste aan." : "Niets gevonden."}
        </p>
      ) : (
        <>
          {matches.slice(0, SHOW_MAX).map((p) => (
            <ProductRow key={p._id} product={p} onClick={() => pick(p)} />
          ))}
          {matches.length > SHOW_MAX && (
            <p className="py-3 text-center text-[12.5px] text-muted-2">
              Nog {matches.length - SHOW_MAX} — typ verder om te zoeken.
            </p>
          )}
        </>
      )}
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="mt-1 mb-2 text-[12.5px] font-bold uppercase tracking-wide text-blue">
      {children}
    </div>
  );
}

export function ProductRow({ product, onClick }: { product: PickedProduct; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-2 flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 text-left"
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-semibold">{product.name}</div>
        <div className="truncate text-[12px] text-muted-2 tabular-nums">
          per 100 g · E {formatAmount(product.protein, 1)} · K {formatAmount(product.carbs, 1)} · V{" "}
          {formatAmount(product.fat, 1)}
        </div>
      </div>
      <div className="shrink-0 text-[13.5px] font-semibold tabular-nums text-muted">
        {formatAmount(product.kcal)} kcal
      </div>
    </button>
  );
}
