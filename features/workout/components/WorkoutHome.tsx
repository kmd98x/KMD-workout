"use client";

import { LogOut } from "lucide-react";
import { useAuthActions } from "@convex-dev/auth/react";
import { usePreloadedQuery, useQuery, type Preloaded } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ActiveStrengthScreen } from "@/features/logging/components/ActiveStrengthScreen";
import { useActiveWorkout } from "@/features/logging/context/ActiveWorkoutContext";
import { startOfWeek } from "@/shared/lib/date";
import { useSheet } from "@/shared/ui/SheetHost";
import { FolderEditorSheet } from "../editors/FolderEditorSheet";
import { RoutineEditorSheet } from "../editors/RoutineEditorSheet";
import { FolderRow } from "./FolderRow";
import { GreetingHeader } from "./GreetingHeader";
import { QuickStartButton } from "./QuickStartButton";
import { RoutineCard } from "./RoutineCard";

export function WorkoutHome({
  preloaded,
}: {
  preloaded: Preloaded<typeof api.workout.listFoldersAndRoutines>;
}) {
  const data = usePreloadedQuery(preloaded);
  const weekSummary = useQuery(api.logging.getThisWeekSummary, {
    weekStartTs: startOfWeek().getTime(),
  });
  const { push } = useSheet();
  const { start } = useActiveWorkout();
  const { signOut } = useAuthActions();

  const folderIds = new Set(data.folders.map((f) => f._id));
  const ungrouped = data.routines.filter(
    (r) => !r.folderId || !folderIds.has(r.folderId)
  );

  return (
    <div className="pt-2">
      <div className="flex items-center justify-between pt-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- small static logo */}
        <img src="/kmd-logo.png" alt="KMD" width={46} height={40} className="h-auto w-11.5" />
        <button
          type="button"
          onClick={() => void signOut()}
          aria-label="Uitloggen"
          title="Uitloggen"
          className="-mr-2 flex h-10 w-10 items-center justify-center text-muted hover:text-ink"
        >
          <LogOut className="h-5 w-5" strokeWidth={1.8} />
        </button>
      </div>
      <h1 className="pt-5 pb-7 text-[30px] leading-tight font-medium tracking-[-0.03em]">Training</h1>

      <div className="lg:grid lg:grid-cols-[360px_1fr] lg:items-start lg:gap-6 xl:grid-cols-[380px_1fr]">
        <div>
          <GreetingHeader sessionsThisWeek={weekSummary?.count} />
          <div className="mt-5">
            <QuickStartButton
              onClick={() => {
                const startTs = Date.now();
                start(
                  { title: "Training", startTs },
                  <ActiveStrengthScreen initialExercises={[]} startTs={startTs} />
                );
              }}
            />
          </div>
        </div>

        <div>
          <div className="mt-14 mb-4 flex items-center justify-between lg:mt-0">
            <h2 className="text-[17px] font-medium tracking-tight text-ink">Schema&apos;s</h2>
            <button
              type="button"
              onClick={() => push("folder-editor", <FolderEditorSheet />)}
              className="px-1 py-0.5 text-[13.5px] text-blue"
            >
              + Nieuwe map
            </button>
          </div>

          <button
            type="button"
            onClick={() => push("routine-editor", <RoutineEditorSheet />)}
            className="mb-3 w-full rounded-card bg-surface py-5 text-center text-[14.5px] text-muted hover:text-ink"
          >
            + Nieuw schema
          </button>

          {data.folders.map((f) => (
            <FolderRow
              key={f._id}
              folder={f}
              routines={data.routines.filter((r) => r.folderId === f._id)}
            />
          ))}

          {data.routines.length === 0 && data.folders.length === 0 ? (
            <div className="pt-1.5 text-center text-[14px] text-muted-2">
              <span className="mb-1.5 block text-lg font-semibold text-muted">
                Nog geen schema&apos;s.
              </span>
              Maak een vaste training — geef hem een naam en start hem elke
              week met één tik. Zet ze in mappen als je wilt.
            </div>
          ) : (
            ungrouped.length > 0 && (
              <>
                {data.folders.length > 0 && (
                  <div className="mt-16 mb-4 text-[19px] font-medium tracking-tight text-ink">
                    Mijn schema&apos;s
                  </div>
                )}
                <div className="lg:grid lg:grid-cols-2 lg:gap-3">
                  {ungrouped.map((r) => (
                    <RoutineCard key={r._id} routine={r} />
                  ))}
                </div>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
