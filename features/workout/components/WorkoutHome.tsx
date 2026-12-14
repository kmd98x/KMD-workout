"use client";

import { usePreloadedQuery, useQuery, type Preloaded } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ActiveStrengthScreen } from "@/features/logging/components/ActiveStrengthScreen";
import { useActiveWorkout } from "@/features/logging/context/ActiveWorkoutContext";
import { startOfWeek } from "@/shared/lib/date";
import { useSheet } from "@/shared/ui/SheetHost";
import { FolderEditorSheet } from "../editors/FolderEditorSheet";
import { RoutineEditorSheet } from "../editors/RoutineEditorSheet";
import { childFolders } from "../lib/folders";
import { DragMoveProvider, NewRoutineOrRootDrop } from "./DragMove";
import { FolderRow } from "./FolderRow";
import { GreetingHeader } from "./GreetingHeader";
import { QuickStartButton } from "./QuickStartButton";
import { RoutineCard } from "./RoutineCard";
import { AppHeader } from "@/shared/ui/AppHeader";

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

  const folderIds = new Set(data.folders.map((f) => f._id));
  const ungrouped = data.routines.filter(
    (r) => !r.folderId || !folderIds.has(r.folderId)
  );

  return (
    <div className="pt-2">
      <AppHeader title="Training" />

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
          <DragMoveProvider folders={data.folders}>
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

            {data.folders.length > 0 && (
              <p className="-mt-2 mb-3.5 text-[12.5px] leading-snug text-muted-2">
                <span className="md:hidden">Houd een map of schema even vast en sleep hem naar een andere map.</span>
                <span className="hidden md:inline">Sleep een map of schema naar een andere map.</span>
              </p>
            )}

            <NewRoutineOrRootDrop onNew={() => push("routine-editor", <RoutineEditorSheet />)} />

            {childFolders(data.folders, undefined).map((f) => (
              <FolderRow key={f._id} folder={f} folders={data.folders} routines={data.routines} />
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
                  <div>
                    {ungrouped.map((r) => (
                      <RoutineCard key={r._id} routine={r} />
                    ))}
                  </div>
                </>
              )
            )}
          </DragMoveProvider>
        </div>
      </div>
    </div>
  );
}
