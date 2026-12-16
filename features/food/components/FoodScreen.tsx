"use client";

import { Search, Sparkles } from "lucide-react";
import { useState } from "react";
import { Segmented } from "@/shared/ui/Segmented";
import { useSheet } from "@/shared/ui/SheetHost";
import { todayDayKey } from "../lib/days";
import { saturdayOf } from "../lib/weekend";
import { ClaudeConnectSheet } from "./ClaudeConnectSheet";
import { DiarySearchSheet } from "./DiarySearchSheet";
import { DiaryTab } from "./DiaryTab";
import { GroupsTab } from "./GroupsTab";
import { OverviewTab } from "./OverviewTab";
import { ProductsTab } from "./ProductsTab";
import { RecipesTab } from "./RecipesTab";
import { WeekendTab } from "./WeekendTab";
import { AppHeader } from "@/shared/ui/AppHeader";

type Tab = "diary" | "weekend" | "overview" | "groups" | "recipes" | "products";
const TABS: { id: Tab; label: string }[] = [
  { id: "diary", label: "Dagboek" },
  { id: "weekend", label: "Weekend" },
  { id: "overview", label: "Overzicht" },
  { id: "groups", label: "Diëtist" },
  { id: "recipes", label: "Recepten" },
  { id: "products", label: "Producten" },
];

/** The Food section. One selected day is shared by the Diary, Overview and
 * Groups tabs so switching tabs never loses your place; the Weekend tab
 * (the estimated, unweighed days) keeps its own weekend. */
export function FoodScreen() {
  const [tab, setTab] = useState<Tab>("diary");
  const [day, setDay] = useState(todayDayKey);
  const [saturday, setSaturday] = useState(() => saturdayOf(todayDayKey()));
  const { push } = useSheet();

  function openSearch() {
    push(
      "food-search",
      <DiarySearchSheet
        onOpenDay={(d, weekend) => {
          if (weekend) {
            setSaturday(saturdayOf(d));
            setTab("weekend");
          } else {
            setDay(d);
            setTab("diary");
          }
        }}
      />
    );
  }

  return (
    <div>
      <AppHeader title="Voeding">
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
      </AppHeader>

      <div className="mb-9">
        <Segmented label="Voeding" options={TABS} value={tab} onChange={setTab} />
      </div>

      {tab === "diary" && <DiaryTab day={day} onDayChange={setDay} />}
      {tab === "weekend" && <WeekendTab saturday={saturday} onSaturdayChange={setSaturday} />}
      {tab === "overview" && <OverviewTab day={day} onDayChange={setDay} />}
      {tab === "groups" && <GroupsTab day={day} onDayChange={setDay} />}
      {tab === "recipes" && <RecipesTab day={day} />}
      {tab === "products" && <ProductsTab />}
    </div>
  );
}
