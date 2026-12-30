"use client";

import { useQuery } from "convex/react";
import { Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import { Skeleton } from "@/shared/ui/Skeleton";
import { useSheet } from "@/shared/ui/SheetHost";
import { NutritionTable } from "./NutritionTable";
import { ImportSheet } from "./ImportSheet";
import { ProductEditorSheet } from "./ProductEditorSheet";
import { searchByName } from "../lib/search";

const PAGE = 100;

export function ProductsTab() {
  const products = useQuery(api.food.listProducts);
  const { push } = useSheet();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  const q = query.trim().toLowerCase();
  const matches = useMemo(
    () => searchByName(products ?? [], (p) => p.name, q),
    [products, q]
  );

  const importCard = (
    <button
      type="button"
      onClick={() => push("food-import", <ImportSheet />)}
      className="mb-4 flex w-full items-center gap-3 rounded-card border border-transparent bg-surface p-4 text-left"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-dim text-blue">
        <Upload className="h-5 w-5" strokeWidth={2} />
      </span>
      <span className="min-w-0">
        <span className="block text-[14.5px] font-semibold">Importeren uit de oude Food Tracker</span>
        <span className="block text-[12.5px] leading-snug text-muted-2">
          Haal je producten, dagboek en limieten op uit de database-export (.sql of .sql.gz).
        </span>
      </span>
    </button>
  );

  return (
    <div>
      <div className="mb-5 flex gap-2">
        <input
          type="search"
          placeholder={products ? `Zoek in ${products.length} producten…` : "Zoek een product…"}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShown(PAGE);
          }}
          className="min-w-0 flex-1 rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
        />
        <button
          type="button"
          onClick={() => push("food-product-new", <ProductEditorSheet initialName={query.trim()} />)}
          className="shrink-0 rounded-[6px] bg-beige px-4 text-[14px] font-medium text-bg"
        >
          + Nieuw
        </button>
      </div>

      {products?.length === 0 && importCard}

      {products === undefined ? (
        <Skeleton className="h-96 w-full rounded-card" />
      ) : matches.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-2">
          {products.length === 0 ? "Nog geen producten." : "Geen producten gevonden."}
        </p>
      ) : (
        <div className="rounded-card bg-surface px-4.5 md:px-6 pt-5">
          <NutritionTable
            firstLabel="Per 100 g"
            rows={matches.slice(0, shown).map((p) => ({
              key: p._id,
              title: p.name,
              values: p,
              onOpen: () => push("food-product-edit", <ProductEditorSheet existing={p} />),
            }))}
          />
          {matches.length > shown ? (
            <button
              type="button"
              onClick={() => setShown((n) => n + PAGE)}
              className="w-full border-t border-line/70 py-3.5 text-[14px] font-medium text-blue"
            >
              Meer tonen (nog {matches.length - shown})
            </button>
          ) : (
            <div className="pb-1.5" />
          )}
        </div>
      )}
      {products !== undefined && products.length > 0 && <div className="mt-10">{importCard}</div>}
    </div>
  );
}
