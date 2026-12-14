"use client";

import { useMutation } from "convex/react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { folderAndDescendants } from "../lib/folders";

/**
 * Drag a folder or a schema onto another folder to move it there (or onto
 * "Niet in een map" to take it out of its folder).
 * - Mouse: press and move a little.
 * - Touch: hold for a moment, then drag (a quick swipe still scrolls).
 * Drop targets are elements with `data-drop` = a folder id or "root".
 */

export type DragItem =
  | { kind: "folder"; folder: Doc<"folders"> }
  | { kind: "routine"; routine: Doc<"routines"> };
export type DropTarget = Id<"folders"> | "root";

type HandleProps = {
  onPointerDown: (e: React.PointerEvent) => void;
  onTouchStart: (e: React.TouchEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
};

type Ctx = {
  dragging: DragItem | null;
  over: DropTarget | null;
  /** Spread on the element you grab. */
  handle: (item: DragItem) => HandleProps;
  canDrop: (target: DropTarget) => boolean;
};

const DragCtx = createContext<Ctx | null>(null);

const NO_HANDLE: HandleProps = { onPointerDown: () => {}, onTouchStart: () => {}, onContextMenu: () => {} };

/** Outside a DragMoveProvider nothing can be dragged. */
export function useDragMove(): Ctx {
  return (
    useContext(DragCtx) ?? { dragging: null, over: null, handle: () => NO_HANDLE, canDrop: () => false }
  );
}

const HOLD_MS = 380;
const MOUSE_SLOP = 6;
const TOUCH_SLOP = 10;
const EXPAND_MS = 700;

const nameOf = (item: DragItem) => (item.kind === "folder" ? item.folder.name : item.routine.name);

function allowed(item: DragItem, target: DropTarget, folders: Doc<"folders">[]): boolean {
  const ids = new Set(folders.map((f) => f._id));
  if (item.kind === "folder") {
    const f = item.folder;
    const inFolder = !!f.parentId && ids.has(f.parentId);
    if (target === "root") return inFolder;
    if (f.parentId === target) return false;
    return !folderAndDescendants(folders, f._id).has(target);
  }
  const r = item.routine;
  const inFolder = !!r.folderId && ids.has(r.folderId);
  if (target === "root") return inFolder;
  return r.folderId !== target;
}

export function DragMoveProvider({ folders, children }: { folders: Doc<"folders">[]; children: ReactNode }) {
  const updateFolder = useMutation(api.workout.updateFolder);
  const updateRoutine = useMutation(api.workout.updateRoutine);
  const [dragging, setDragging] = useState<DragItem | null>(null);
  const [over, setOver] = useState<DropTarget | null>(null);
  const [pt, setPt] = useState<{ x: number; y: number; touch: boolean } | null>(null);

  const foldersRef = useRef(folders);
  useEffect(() => {
    foldersRef.current = folders;
  }, [folders]);

  // The gesture in progress (not state: it changes on every move).
  const g = useRef<{
    item: DragItem;
    touch: boolean;
    x0: number;
    y0: number;
    x: number;
    y: number;
    started: boolean;
    over: DropTarget | null;
    hold?: ReturnType<typeof setTimeout>;
    expand?: ReturnType<typeof setTimeout>;
    raf?: number;
    cleanup: (() => void)[];
  } | null>(null);

  const canDrop = useCallback(
    (target: DropTarget) => (dragging ? allowed(dragging, target, folders) : false),
    [dragging, folders],
  );

  const end = useCallback(
    (drop: boolean) => {
      const s = g.current;
      if (!s) return;
      g.current = null;
      clearTimeout(s.hold);
      clearTimeout(s.expand);
      if (s.raf) cancelAnimationFrame(s.raf);
      s.cleanup.forEach((fn) => fn());
      setDragging(null);
      setOver(null);
      setPt(null);
      if (!s.started) return;
      // The release after a drag must not also open the schema or fold the folder.
      const swallow = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 400);

      const t = s.over;
      if (!drop || !t || !allowed(s.item, t, foldersRef.current)) return;
      const item = s.item;
      if (item.kind === "folder") {
        void updateFolder({ id: item.folder._id, parentId: t === "root" ? null : t });
      } else {
        const r = item.routine;
        void updateRoutine({
          id: r._id,
          name: r.name,
          exercises: r.exercises,
          folderId: t === "root" ? undefined : t,
        });
      }
      // Open the folder it went into, so you see it land.
      const target = t === "root" ? null : foldersRef.current.find((f) => f._id === t);
      if (target?.collapsed) void updateFolder({ id: target._id, collapsed: false });
    },
    [updateFolder, updateRoutine],
  );

  const track = useCallback(
    (x: number, y: number) => {
      const s = g.current;
      if (!s) return;
      s.x = x;
      s.y = y;
      setPt({ x, y, touch: s.touch });
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]");
      const raw = el?.dataset.drop as DropTarget | undefined;
      const t = raw && allowed(s.item, raw, foldersRef.current) ? raw : null;
      if (t !== s.over) {
        s.over = t;
        setOver(t);
        // Hovering over a closed folder opens it after a moment, so you can
        // reach the folders inside it.
        clearTimeout(s.expand);
        const f = t && t !== "root" ? foldersRef.current.find((x) => x._id === t) : null;
        if (f?.collapsed) s.expand = setTimeout(() => void updateFolder({ id: f._id, collapsed: false }), EXPAND_MS);
      }
    },
    [updateFolder],
  );

  const begin = useCallback(() => {
    const s = g.current;
    if (!s) return;
    s.started = true;
    setDragging(s.item);
    if (s.touch) navigator.vibrate?.(12);
    track(s.x, s.y);
    // Scroll the page when you drag near the top or bottom.
    const step = () => {
      const cur = g.current;
      if (!cur) return;
      const h = window.innerHeight;
      if (cur.y < 90) window.scrollBy(0, -Math.ceil((90 - cur.y) / 6));
      else if (cur.y > h - 150) window.scrollBy(0, Math.ceil((cur.y - (h - 150)) / 6));
      cur.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  }, [track]);

  const listen = <K extends keyof WindowEventMap>(
    type: K,
    fn: (e: WindowEventMap[K]) => void,
    opts?: AddEventListenerOptions,
  ) => {
    window.addEventListener(type, fn, opts);
    g.current?.cleanup.push(() => window.removeEventListener(type, fn, opts));
  };

  const handle = (item: DragItem): HandleProps => ({
    onPointerDown: (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || g.current) return;
      g.current = { item, touch: false, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, started: false, over: null, cleanup: [] };
      listen("pointermove", (ev) => {
        const s = g.current;
        if (!s) return;
        if (!s.started) {
          if (Math.hypot(ev.clientX - s.x0, ev.clientY - s.y0) < MOUSE_SLOP) return;
          s.x = ev.clientX;
          s.y = ev.clientY;
          begin();
        }
        ev.preventDefault();
        track(ev.clientX, ev.clientY);
      });
      listen("pointerup", () => end(true));
      listen("keydown", (ev) => {
        if (ev.key === "Escape") end(false);
      });
    },
    onTouchStart: (e) => {
      if (e.touches.length !== 1 || g.current) return;
      const t0 = e.touches[0];
      g.current = { item, touch: true, x0: t0.clientX, y0: t0.clientY, x: t0.clientX, y: t0.clientY, started: false, over: null, cleanup: [] };
      g.current.hold = setTimeout(begin, HOLD_MS);
      listen(
        "touchmove",
        (ev) => {
          const s = g.current;
          const t = ev.touches[0];
          if (!s || !t) return;
          if (!s.started) {
            // Moved before the hold finished: that's a scroll, not a drag.
            if (Math.hypot(t.clientX - s.x0, t.clientY - s.y0) > TOUCH_SLOP) end(false);
            return;
          }
          ev.preventDefault();
          track(t.clientX, t.clientY);
        },
        { passive: false },
      );
      listen(
        "touchend",
        (ev) => {
          if (g.current?.started) ev.preventDefault();
          end(true);
        },
        { passive: false },
      );
      listen("touchcancel", () => end(false));
    },
    onContextMenu: (e) => {
      // Long-press on a phone must not open the browser's menu.
      if (g.current) e.preventDefault();
    },
  });

  useEffect(() => () => end(false), [end]);

  return (
    <DragCtx.Provider value={{ dragging, over, handle, canDrop }}>
      {children}
      {dragging && pt && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 flex max-w-60 items-center gap-2 rounded-[6px] bg-float px-3.5 py-2.5 text-[14px] font-medium text-ink shadow-[0_12px_30px_rgba(0,0,0,0.55)]"
          style={{
            left: pt.touch ? pt.x - 24 : pt.x + 14,
            top: pt.touch ? pt.y - 64 : pt.y + 12,
          }}
        >
          {dragging.kind === "folder" && <span className="text-blue">▸</span>}
          <span className="truncate">{nameOf(dragging)}</span>
        </div>
      )}
      <span className="sr-only" aria-live="polite">
        {dragging ? `${nameOf(dragging)} wordt versleept` : ""}
      </span>
    </DragCtx.Provider>
  );
}

/** "+ Nieuw schema", which turns into "drop here to take it out of its
 * folder" while you drag something that sits in a folder. Same place and
 * size, so nothing moves when a drag starts. */
export function NewRoutineOrRootDrop({ onNew }: { onNew: () => void }) {
  const { dragging, over, canDrop } = useDragMove();
  const base = "mb-3 w-full rounded-card py-5 text-center text-[14.5px] transition-colors";
  if (dragging && canDrop("root")) {
    return (
      <div data-drop="root" className={`${base} ${over === "root" ? "bg-blue-dim text-ink" : "bg-surface text-muted"}`}>
        Hier loslaten: niet in een map
      </div>
    );
  }
  return (
    <button type="button" onClick={onNew} className={`${base} bg-surface text-muted hover:text-ink`}>
      + Nieuw schema
    </button>
  );
}

