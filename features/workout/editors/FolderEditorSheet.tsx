"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { AlertDialog } from "@/shared/ui/AlertDialog";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";
import { folderAndDescendants, foldersInOrder } from "../lib/folders";

/** New folder, or an existing one to rename, move into another folder
 * ("In map") or delete. */
export function FolderEditorSheet({
  existing,
  defaultParentId,
}: {
  existing?: { _id: Id<"folders">; name: string; parentId?: Id<"folders"> } | null;
  /** For a new folder: the folder it goes in (from "+ Map in …"). */
  defaultParentId?: Id<"folders">;
}) {
  const { pop } = useSheet();
  const data = useQuery(api.workout.listFoldersAndRoutines);
  const createFolder = useMutation(api.workout.createFolder);
  const updateFolder = useMutation(api.workout.updateFolder);
  const deleteFolder = useMutation(api.workout.deleteFolder);

  const [name, setName] = useState(existing?.name ?? "");
  const [parentId, setParentId] = useState<Id<"folders"> | "">(existing?.parentId ?? defaultParentId ?? "");
  // A folder can't go inside itself or inside one of its own folders.
  const blocked = existing && data ? folderAndDescendants(data.folders, existing._id) : new Set<Id<"folders">>();
  const choices = data ? foldersInOrder(data.folders).filter((c) => !blocked.has(c.id)) : [];
  const parentName = data?.folders.find((f) => f._id === existing?.parentId)?.name;
  const [alert, setAlert] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function save() {
    if (!name.trim()) {
      setAlert("Geef je map een naam.");
      return;
    }
    if (existing) {
      await updateFolder({ id: existing._id, name, parentId: parentId || null });
    } else {
      await createFolder({ name, parentId: parentId || undefined });
    }
    pop();
  }

  return (
    <div className={`p-4 ${FULL_HEIGHT_SHEET}`}>
      <SheetHeader title={existing ? "Map" : "Nieuwe map"} onClose={pop} />

      <div className="mb-4">
        <label className="mb-1.5 block text-[12.5px] font-medium text-muted">
          Naam van de map
        </label>
        <input
          autoFocus
          placeholder="bijv. Push Pull Legs"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-[6px] border border-transparent bg-surface px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
        />
      </div>

      {choices.length > 0 && (
        <div className="mb-4">
          <label htmlFor="folder-parent" className="mb-1.5 block text-[12.5px] font-medium text-muted">
            In map
          </label>
          <select
            id="folder-parent"
            value={parentId}
            onChange={(e) => setParentId(e.target.value as Id<"folders"> | "")}
            className="w-full appearance-none rounded-[6px] border border-transparent bg-surface bg-[length:16px] bg-[right_14px_center] bg-no-repeat px-3.5 py-3 text-base text-ink outline-none focus:border-blue"
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23bcafad' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>\")",
            }}
          >
            <option value="">Geen, bovenaan</option>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.path}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[12.5px] text-muted-2">Zet een map in een andere map, bijvoorbeeld &ldquo;Push&rdquo; in &ldquo;2026&rdquo;.</p>
        </div>
      )}

      <button
        type="button"
        onClick={save}
        data-enter-save
        className="w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg"
      >
        Map opslaan
      </button>

      {existing && (
        <button
          type="button"
          onClick={() => setConfirmingDelete(true)}
          className="mx-auto mt-4.5 block text-[15px] font-medium text-muted hover:text-ink"
        >
          Map verwijderen
        </button>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        danger
        message={
          parentName
            ? `"${existing?.name}" verwijderen? De schema's en mappen erin blijven bestaan en komen in "${parentName}".`
            : `"${existing?.name}" verwijderen? De schema's en mappen erin blijven bestaan, ze staan dan alleen niet meer in deze map.`
        }
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={async () => {
          setConfirmingDelete(false);
          if (existing) await deleteFolder({ id: existing._id });
          pop();
        }}
      />
      <AlertDialog
        open={alert !== null}
        message={alert ?? ""}
        onClose={() => setAlert(null)}
      />
    </div>
  );
}
