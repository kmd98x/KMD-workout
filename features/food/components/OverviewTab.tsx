"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Skeleton } from "@/shared/ui/Skeleton";
import { useSheet } from "@/shared/ui/SheetHost";
import { sumNutrients } from "../lib/food";
import { DayNav } from "./DayNav";
import { DayTotals } from "./DayTotals";
import { LimitsSheet } from "./LimitsSheet";

/** The day against the daily limits. What was eaten, and the table per
 * eetmoment, live in the Dagboek tab. */
export function OverviewTab({ day, onDayChange }: { day: string; onDayChange: (d: string) => void }) {
  const entries = useQuery(api.food.getDay, { date: day });
  const limits = useQuery(api.food.getLimits);
  const { push } = useSheet();

  return (
    <div className="md:max-w-140">
      <DayNav day={day} onChange={onDayChange} />

      {entries === undefined || limits === undefined ? (
        <Skeleton className="h-120 w-full rounded-card" />
      ) : (
        <DayTotals
          totals={sumNutrients(entries)}
          limits={limits}
          missing={entries.filter((e) => e.valuesMissing).length}
        />
      )}

      <div className="mt-8 flex items-center justify-between px-1">
        <span className="text-[11.5px] text-muted">
          {limits?.isDefault ? "Je gebruikt de standaardlimieten." : "Je gebruikt je eigen limieten."}
        </span>
        <button
          type="button"
          onClick={() => limits && push("food-limits", <LimitsSheet initial={limits} />)}
          className="py-1 text-[12px] text-blue"
        >
          Limieten aanpassen
        </button>
      </div>
    </div>
  );
}
