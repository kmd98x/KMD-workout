"use client";

import { useQuery } from "convex/react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { FULL_HEIGHT_SHEET, STICKY_SEARCH } from "@/shared/ui/Sheet";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import type { Nutrients } from "../lib/food";
import { NutritionTable } from "./NutritionTable";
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
    <div className={`px-4 pb-4 ${FULL_HEIGHT_SHEET}`}>
      <div className={STICKY_SEARCH}>
        <SheetHeader title="Kies een product" onClose={pop} closeIcon="back" />
        <input
          autoFocus
          type="search"
          enterKeyHint="search"
          placeholder="Zoek een product…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
        />
      </div>

      <button
        type="button"
        onClick={() => setCreating(true)}
        className="mt-1 mb-6 w-full rounded-xl border border-dashed border-line py-3 text-[14px] text-muted hover:text-ink"
      >
        + Nieuw product{query.trim() ? ` "${query.trim()}"` : ""}
      </button>

      {!q && recent && recent.length > 0 && (
        <ProductTable title="Recent gegeten" products={recent} onPick={pick} keyPrefix="r-" />
      )}

      {products === undefined ? (
        <p className="py-6 text-center text-sm text-muted-2">Laden…</p>
      ) : matches.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-2">
          {products.length === 0 ? "Nog geen producten. Maak hierboven je eerste aan." : "Niets gevonden."}
        </p>
      ) : (
        <ProductTable
          title={!q && recent && recent.length > 0 ? "Alle producten" : undefined}
          products={matches.slice(0, SHOW_MAX)}
          onPick={pick}
          footer={
            matches.length > SHOW_MAX
              ? `Nog ${matches.length - SHOW_MAX} producten. Typ verder om te zoeken.`
              : undefined
          }
        />
      )}
    </div>
  );
}

/** Products with all six values per 100 g, in the same table as the diary. */
function ProductTable({
  title,
  products,
  onPick,
  keyPrefix = "",
  footer,
}: {
  title?: string;
  products: PickedProduct[];
  onPick: (p: PickedProduct) => void;
  keyPrefix?: string;
  footer?: string;
}) {
  return (
    <section className="mb-6">
      {title && <h3 className="mb-2.5 px-1 text-[15px] font-medium">{title}</h3>}
      <div className="rounded-card bg-surface px-4.5 md:px-6 pt-5 pb-1">
        <NutritionTable
          firstLabel="Per 100 g"
          rows={products.map((p) => ({ key: `${keyPrefix}${p._id}`, title: p.name, values: p, onOpen: () => onPick(p) }))}
        />
        {footer && <p className="border-t border-line/70 py-3 text-center text-[12.5px] text-muted-2">{footer}</p>}
      </div>
    </section>
  );
}
