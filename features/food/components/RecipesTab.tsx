"use client";

import { useQuery } from "convex/react";
import { Lightbulb } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Skeleton } from "@/shared/ui/Skeleton";
import { useSheet } from "@/shared/ui/SheetHost";
import { formatAmount } from "../lib/food";
import { formatDay } from "../lib/days";
import { divideNutrients, savedRecipeTotals } from "../lib/recipes";
import { RecipeAddSheet } from "./RecipeAddSheet";
import { RecipeEditorSheet } from "./RecipeEditorSheet";

export function RecipesTab({ day }: { day: string }) {
  const recipes = useQuery(api.food.listRecipes);
  const { push } = useSheet();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = useMemo(
    () => (recipes ?? []).filter((r) => !q || r.nameLower.includes(q)),
    [recipes, q]
  );

  return (
    <div>
      <div className="mb-3 flex gap-2">
        <label htmlFor="recipe-search" className="sr-only">
          Zoek een recept
        </label>
        <input
          id="recipe-search"
          type="search"
          placeholder={recipes?.length ? `Zoek in ${recipes.length} recepten…` : "Zoek een recept…"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
        />
        <button
          type="button"
          onClick={() => push("food-recipe-edit", <RecipeEditorSheet initialName={query.trim()} />)}
          className="shrink-0 rounded-xl bg-blue px-4 text-[14px] font-bold text-white"
        >
          + Nieuw
        </button>
      </div>

      {recipes === undefined ? (
        Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="mb-3 h-36 w-full rounded-card" />)
      ) : matches.length === 0 && recipes.length > 0 ? (
        <p className="py-8 text-center text-sm text-muted-2">Geen recepten gevonden.</p>
      ) : (
        <div className="md:grid md:grid-cols-2 md:gap-x-3">
          {matches.map((r) => (
            <RecipeCard
              key={r._id}
              recipe={r}
              onAdd={() => push("food-recipe-add", <RecipeAddSheet recipe={r} day={day} />)}
              onEdit={() => push("food-recipe-edit", <RecipeEditorSheet existing={r} />)}
            />
          ))}
        </div>
      )}

      <div className="mt-1 flex gap-3 rounded-card border border-dashed border-line p-4">
        <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-blue" strokeWidth={2} />
        <p className="text-[13px] leading-snug text-muted">
          <b className="text-ink">Sneller:</b> staat een maaltijd al in je dagboek? Tik daar op{" "}
          <span className="font-semibold text-blue">Bewaar als recept</span>, geef hem een naam en klaar.
        </p>
      </div>
    </div>
  );
}

function RecipeCard({ recipe, onAdd, onEdit }: { recipe: Doc<"recipes">; onAdd: () => void; onEdit: () => void }) {
  const per = divideNutrients(savedRecipeTotals(recipe), recipe.servings);
  return (
    <div className="mb-3 rounded-card bg-surface p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-bold leading-snug">{recipe.name}</div>
          <div className="mt-0.5 text-[12.5px] text-muted">
            {recipe.items.length} ingrediënten · {recipe.servings} {recipe.servings === 1 ? "portie" : "porties"}
            {recipe.lastUsedDate ? ` · laatst ${formatDay(recipe.lastUsedDate).toLowerCase()}` : ""}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-[20px] font-extrabold tabular-nums">{formatAmount(per.kcal)}</div>
          <div className="text-[11.5px] text-muted">kcal{recipe.servings > 1 ? " p.p." : ""}</div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5 text-[12px] tabular-nums">
        <span className="rounded-full bg-surface-2 px-2.5 py-1">Eiwit {formatAmount(per.protein)} g</span>
        <span className="rounded-full bg-surface-2 px-2.5 py-1">Koolh. {formatAmount(per.carbs)} g</span>
        <span className="rounded-full bg-surface-2 px-2.5 py-1">Vet {formatAmount(per.fat)} g</span>
      </div>
      <div className="mt-3.5 flex gap-2">
        <button type="button" onClick={onAdd} className="flex-1 rounded-xl bg-blue py-2.75 text-[14px] font-bold text-white">
          Toevoegen aan dagboek
        </button>
        <button type="button" onClick={onEdit} className="rounded-xl bg-surface-2 px-4 py-2.75 text-[14px] font-bold text-blue">
          Bewerken
        </button>
      </div>
    </div>
  );
}
