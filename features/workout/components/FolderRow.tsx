"use client";

import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { useSheet } from "@/shared/ui/SheetHost";
import { FolderEditorSheet } from "../editors/FolderEditorSheet";
import { childFolders, folderAndDescendants } from "../lib/folders";
import { useDragMove } from "./DragMove";
import { RoutineCard } from "./RoutineCard";

/** A folder with its schemas and, inside it, its own folders (folders in
 * folders, e.g. "2026" with "Januari", "Februari" …). */
export function FolderRow({
  folder,
  folders,
  routines,
  depth = 0,
}: {
  folder: Doc<"folders">;
  /** All folders of the user (to find the ones inside this one). */
  folders: Doc<"folders">[];
  /** All schemas of the user. */
  routines: Doc<"routines">[];
  depth?: number;
}) {
  const { push } = useSheet();
  const updateFolder = useMutation(api.workout.updateFolder);
  const open = !folder.collapsed;
  const inside = childFolders(folders, folder._id);
  const own = routines.filter((r) => r.folderId === folder._id);
  const all = folderAndDescendants(folders, folder._id);
  const total = routines.filter((r) => r.folderId && all.has(r.folderId)).length;
  const { dragging, over, handle } = useDragMove();
  const lifted = dragging?.kind === "folder" && dragging.folder._id === folder._id;
  const target = over === folder._id;

  return (
    <div
      data-drop={folder._id}
      className={`mb-3 overflow-hidden rounded-[6px] border border-transparent transition-colors ${
        target ? "bg-blue-dim" : ""
      } ${lifted ? "opacity-40" : ""}`}
    >
      <div
        {...handle({ kind: "folder", folder })}
        className={`flex cursor-pointer items-center gap-2.5 px-3.5 py-3 transition-colors select-none [-webkit-touch-callout:none] ${
          target ? "bg-blue-dim" : "bg-surface-2"
        }`}
        onClick={() => updateFolder({ id: folder._id, collapsed: open })}
      >
        <span
          className={`inline-block w-2.5 text-[11px] text-muted-2 transition-transform ${open ? "rotate-90" : ""}`}
        >
          ▸
        </span>
        <span className="text-blue">
          <FolderIcon />
        </span>
        <span className="min-w-0 flex-1 truncate text-[15.5px] font-semibold">
          {folder.name}
        </span>
        <span
          className="rounded-full bg-bg px-2.5 py-0.5 text-[12.5px] font-semibold text-muted-2"
          aria-label={`${total} ${total === 1 ? "schema" : "schema's"}`}
        >
          {total}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            push("folder-editor", <FolderEditorSheet existing={folder} />);
          }}
          className="px-1 text-lg leading-none text-muted-2"
          aria-label="Map-opties"
        >
          ⋮
        </button>
      </div>
      {open && (
        <div className="p-3">
          {inside.map((f) => (
            <FolderRow key={f._id} folder={f} folders={folders} routines={routines} depth={depth + 1} />
          ))}
          {own.length === 0 && inside.length === 0 ? (
            <div className="px-1 py-0.5 text-[13px] leading-snug text-muted-2">
              Lege map. Maak een schema en kies als map &ldquo;
              {folder.name}&rdquo;, of zet er een map in.
            </div>
          ) : (
            own.length > 0 && (
              <div>
                {own.map((r) => (
                  <RoutineCard key={r._id} routine={r} />
                ))}
              </div>
            )
          )}
          {depth < 4 && (
            <button
              type="button"
              onClick={() => push("folder-editor", <FolderEditorSheet defaultParentId={folder._id} />)}
              className="mt-1 px-1 py-2 text-[13px] text-muted hover:text-ink"
            >
              + Map in &ldquo;{folder.name}&rdquo;
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function FolderIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4.5 w-4.5"
    >
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}
