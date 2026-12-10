"use client";

import { useQuery } from "convex/react";
import { Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { Skeleton } from "@/shared/ui/Skeleton";
import { useSheet } from "@/shared/ui/SheetHost";
import { ImportSheet } from "./ImportSheet";
import { ProductEditorSheet } from "./ProductEditorSheet";
import type { Doc } from "@/convex/_generated/dataModel";
import { formatAmount } from "../lib/food";

const PAGE = 100;

export function ProductsTab() {
  const products = useQuery(api.food.listProducts);
  const { push } = useSheet();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  const q = query.trim().toLowerCase();
  const matches = useMemo(
    () => (products ?? []).filter((p) => !q || p.nameLower.includes(q)),
    [products, q]
  );

  const importCard = (
    <button
      type="button"
      onClick={() => push("food-import", <ImportSheet />)}
      className="mb-4 flex w-full items-center gap-3 rounded-card border border-line bg-surface p-4 text-left"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-dim text-blue">
        <Upload className="h-5 w-5" strokeWidth={2} />
      </span>
      <span className="min-w-0">
        <span className="block text-[14.5px] font-bold">Importeren uit de oude Food Tracker</span>
        <span className="block text-[12.5px] leading-snug text-muted-2">
          Haal je producten, dagboek en limieten op uit de database-export (.sql of .sql.gz).
        </span>
      </span>
    </button>
  );

  return (
    <div>
      <div className="mb-3 flex gap-2">
        <input
          type="search"
          placeholder={products ? `Zoek in ${products.length} producten…` : "Zoek een product…"}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShown(PAGE);
          }}
          className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
        />
        <button
          type="button"
          onClick={() => push("food-product-new", <ProductEditorSheet initialName={query.trim()} />)}
          className="shrink-0 rounded-xl bg-blue px-4 text-[14px] font-bold text-white"
        >
          + Nieuw
        </button>
      </div>

      {products !== undefined && products.length > 0 && (
        <p className="mb-2 ml-1 text-[12.5px] text-muted">Alle waarden per 100 g</p>
      )}

      {products?.length === 0 && importCard}

      {products === undefined ? (
        Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="mb-2 h-15 w-full rounded-xl" />)
      ) : matches.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-2">
          {products.length === 0 ? "Nog geen producten." : "Geen producten gevonden."}
        </p>
      ) : (
        <div className="md:grid md:grid-cols-2 md:gap-x-3">
          {matches.slice(0, shown).map((p) => (
            <ProductCard
              key={p._id}
              product={p}
              onClick={() => push("food-product-edit", <ProductEditorSheet existing={p} />)}
            />
          ))}
        </div>
      )}
      {matches.length > shown && (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE)}
          className="mt-2 w-full rounded-xl bg-surface py-3 text-[14px] font-bold text-blue"
        >
          Meer tonen (nog {matches.length - shown})
        </button>
      )}

      {products !== undefined && products.length > 0 && <div className="mt-6">{importCard}</div>}
    </div>
  );
}

const VALUES = [
  ["protein", "eiwit"],
  ["carbs", "koolh."],
  ["sugar", "suiker"],
  ["fat", "vet"],
  ["saturatedFat", "verz. vet"],
] as const;

/** A product with all its nutrition values per 100 g at a glance. */
function ProductCard({ product, onClick }: { product: Doc<"foodProducts">; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-2 block w-full rounded-card bg-surface px-4 py-3 text-left"
    >
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{product.name}</span>
        <span className="shrink-0 text-[15px] font-bold tabular-nums">
          {formatAmount(product.kcal)}
          <span className="text-[12px] font-semibold text-muted"> kcal</span>
        </span>
      </div>
      <div className="mt-2 grid grid-cols-5 gap-1 rounded-xl bg-surface-2 px-1 py-2 text-center">
        {VALUES.map(([k, label]) => (
          <div key={k} className="min-w-0">
            <div className="text-[14px] font-bold tabular-nums">{formatAmount(product[k], 1)}</div>
            <div className="truncate text-[10.5px] text-muted">{label}</div>
          </div>
        ))}
      </div>
    </button>
  );
}
