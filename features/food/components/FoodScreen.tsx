"use client";

import { useState } from "react";
import { todayDayKey } from "../lib/days";
import { DiaryTab } from "./DiaryTab";
import { GroupsTab } from "./GroupsTab";
import { OverviewTab } from "./OverviewTab";
import { ProductsTab } from "./ProductsTab";

type Tab = "diary" | "overview" | "groups" | "products";
const TABS: { id: Tab; label: string }[] = [
  { id: "diary", label: "Dagboek" },
  { id: "overview", label: "Overzicht" },
  { id: "groups", label: "Diëtist" },
  { id: "products", label: "Producten" },
];

/** The Food section — the old Laravel food tracker, merged in. One selected
 * day is shared by the Diary, Overview and Groups tabs so switching tabs
 * never loses your place. */
export function FoodScreen() {
  const [tab, setTab] = useState<Tab>("diary");
  const [day, setDay] = useState(todayDayKey);

  return (
    <div className="pt-2">
      <div className="pt-6.5 pb-4.5 text-[26px] font-extrabold tracking-tight">Voeding</div>

      {/* Same look as Chip, but four tabs share one row on a phone. */}
      <div className="mb-5 flex gap-1.5 md:gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-w-0 flex-1 truncate rounded-full border px-1 py-2.25 text-[12.5px] font-semibold transition-colors md:flex-none md:px-3.75 md:text-[13.5px] ${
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
      {tab === "products" && <ProductsTab />}
    </div>
  );
}
