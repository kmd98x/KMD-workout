"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Sheet } from "@/shared/ui/Sheet";
import { ElapsedTimer } from "../components/ElapsedTimer";
import { clearWorkoutDraft } from "../lib/workoutDraft";

type ActiveWorkoutMeta = { title: string; startTs: number };

type ActiveWorkoutContextValue = {
  isActive: boolean;
  isMinimized: boolean;
  meta: ActiveWorkoutMeta | null;
  /** Starts a new active workout. If one is already running, this just
   * restores it instead — so re-tapping "Start routine" elsewhere never
   * silently discards in-progress sets. */
  start: (meta: ActiveWorkoutMeta, content: ReactNode) => void;
  minimize: () => void;
  restore: () => void;
  /** Fully ends the active workout (finished or discarded). */
  end: () => void;
};

const ActiveWorkoutContext = createContext<ActiveWorkoutContextValue | null>(null);

export function useActiveWorkout() {
  const ctx = useContext(ActiveWorkoutContext);
  if (!ctx) throw new Error("useActiveWorkout must be used within <ActiveWorkoutProvider>");
  return ctx;
}

/**
 * Mounted once in the root layout, alongside `SheetHost`. Keeps a running
 * workout's screen mounted (so its state and timer survive) while the user
 * navigates to other pages, by rendering it in its own overlay instead of
 * tying it to route content. Minimizing just hides that overlay and shows a
 * small bar above `BottomNav`; nothing here touches routing or history.
 */
export function ActiveWorkoutProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<ActiveWorkoutMeta | null>(null);
  const [content, setContent] = useState<ReactNode | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const isActive = meta !== null;

  const start = useCallback(
    (nextMeta: ActiveWorkoutMeta, nextContent: ReactNode) => {
      setMeta((current) => current ?? nextMeta);
      setContent((current) => current ?? nextContent);
      setIsMinimized(false);
    },
    []
  );

  const minimize = useCallback(() => setIsMinimized(true), []);
  const restore = useCallback(() => setIsMinimized(false), []);

  const end = useCallback(() => {
    clearWorkoutDraft();
    setMeta(null);
    setContent(null);
    setIsMinimized(false);
  }, []);

  // Lock the page behind the full-screen overlay, matching SheetHost's own
  // scroll lock — but only while maximized; minimized leaves the page
  // underneath fully interactive.
  useEffect(() => {
    if (!isActive || isMinimized) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [isActive, isMinimized]);

  const value = useMemo<ActiveWorkoutContextValue>(
    () => ({ isActive, isMinimized, meta, start, minimize, restore, end }),
    [isActive, isMinimized, meta, start, minimize, restore, end]
  );

  return (
    <ActiveWorkoutContext.Provider value={value}>
      {children}
      {isActive && (
        <Sheet open={!isMinimized} onClose={minimize} zIndex={35}>
          <div className="max-h-[92dvh] overflow-y-auto overscroll-contain md:max-h-[88dvh]">
            {content}
          </div>
        </Sheet>
      )}
      {isActive && isMinimized && meta && <MiniWorkoutBar meta={meta} onRestore={restore} />}
    </ActiveWorkoutContext.Provider>
  );
}

function MiniWorkoutBar({
  meta,
  onRestore,
}: {
  meta: ActiveWorkoutMeta;
  onRestore: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="Training bezig"
      style={{ bottom: "calc(env(safe-area-inset-bottom) + 116px)" }}
      className="fixed inset-x-0 z-31 mx-auto flex w-[calc(100%-1.75rem)] max-w-130 items-center gap-3 rounded-[6px] bg-[#2e1a23] py-2 pr-2 pl-4.5 shadow-[0_12px_30px_rgba(0,0,0,0.5)] md:bottom-24! md:max-w-180 lg:max-w-250 xl:max-w-280"
    >
      <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-beige" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[11.5px] font-bold tracking-[0.08em]">{meta.title}</span>
        <ElapsedTimer startTs={meta.startTs} plain className="text-[11px] text-muted" />
      </span>
      <button
        type="button"
        onClick={onRestore}
        aria-label={`${meta.title} openen`}
        className="h-10 shrink-0 rounded-[4px] bg-beige px-4 text-[11.5px] font-bold tracking-[0.1em] text-bg"
      >
        Openen
      </button>
    </div>
  );
}
