"use client";

import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { AlertDialog } from "@/shared/ui/AlertDialog";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { FULL_HEIGHT_SHEET } from "@/shared/ui/Sheet";

export function FolderEditorSheet({
  existing,
}: {
  existing?: { _id: Id<"folders">; name: string } | null;
}) {
  const { pop } = useSheet();
  const createFolder = useMutation(api.workout.createFolder);
  const updateFolder = useMutation(api.workout.updateFolder);
  const deleteFolder = useMutation(api.workout.deleteFolder);

  const [name, setName] = useState(existing?.name ?? "");
  const [alert, setAlert] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function save() {
    if (!name.trim()) {
      setAlert("Geef je map een naam.");
      return;
    }
    if (existing) {
      await updateFolder({ id: existing._id, name });
    } else {
      await createFolder({ name });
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

      <button
        type="button"
        onClick={save}
        className="w-full rounded-[6px] bg-beige py-4 text-[15px] font-medium text-bg"
      >
        Map opslaan
      </button>

      {existing && (
        <button
          type="button"
          onClick={() => setConfirmingDelete(true)}
          className="mx-auto mt-4.5 block text-[15px] font-medium text-danger"
        >
          Map verwijderen
        </button>
      )}

      <ConfirmDialog
        open={confirmingDelete}
        danger
        message={`"${existing?.name}" verwijderen? De schema's erin blijven bestaan, ze staan dan alleen niet meer in een map.`}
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
