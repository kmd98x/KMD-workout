"use client";

import { Search, Sparkles } from "lucide-react";
import { useState } from "react";
import { useSheet } from "@/shared/ui/SheetHost";
import { todayDayKey } from "../lib/days";
import { ClaudeConnectSheet } from "./ClaudeConnectSheet";
import { DiarySearchSheet } from "./DiarySearchSheet";
import { DiaryTab } from "./DiaryTab";
import { GroupsTab } from "./GroupsTab";
import { OverviewTab } from "./OverviewTab";
import { ProductsTab } from "./ProductsTab";
import { RecipesTab } from "./RecipesTab";

type Tab = "diary" | "overview" | "groups" | "recipes" | "products";
const TABS: { id: Tab; label: string }[] = [
  { id: "diary", label: "Dagboek" },
  { id: "overview", label: "Overzicht" },
  { id: "groups", label: "Diëtist" },
  { id: "recipes", label: "Recepten" },
  { id: "products", label: "Producten" },
];

/** The Food section. One selected day is shared by the Diary, Overview and
 * Groups tabs so switching tabs never loses your place. */
export function FoodScreen() {
  const [tab, setTab] = useState<Tab>("diary");
  const [day, setDay] = useState(todayDayKey);
  const { push } = useSheet();

  function openSearch() {
    push(
      "food-search",
      <DiarySearchSheet
        onOpenDay={(d) => {
          setDay(d);
          setTab("diary");
        }}
      />
    );
  }

  return (
    <div className="pt-2">
      <div className="flex items-center justify-between pt-6.5 pb-4">
        <h1 className="text-[26px] font-extrabold tracking-tight">Voeding</h1>
        <div className="flex gap-2">
        <button
          type="button"
          onClick={() => push("claude-connect", <ClaudeConnectSheet />)}
          aria-label="Koppelen met Claude"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-2 text-blue"
        >
          <Sparkles className="h-5 w-5" strokeWidth={2.1} />
        </button>
        <button
          type="button"
          onClick={openSearch}
          aria-label="Zoeken in je dagboek"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-2 text-blue"
        >
          <Search className="h-5 w-5" strokeWidth={2.2} />
        </button>
        </div>
      </div>

      {/* Same look as Chip, but five tabs share one row on a phone. */}
      <div className="mb-5 flex gap-1.5 md:gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-w-0 flex-1 truncate rounded-full border px-0.5 py-2.25 text-[12px] font-semibold transition-colors md:flex-none md:px-3.75 md:text-[13.5px] ${
              tab === t.id
                ? "border-blue bg-blue text-white"
                : "border-line bg-surface text-muted hover:border-muted-2"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "diary" && <DiaryTab day={day} onDayChange={setDay} />}
      {tab === "overview" && <OverviewTab day={day} onDayChange={setDay} />}
      {tab === "groups" && <GroupsTab day={day} onDayChange={setDay} />}
      {tab === "recipes" && <RecipesTab day={day} />}
      {tab === "products" && <ProductsTab />}
    </div>
  );
}
