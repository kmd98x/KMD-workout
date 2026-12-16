"use client";

import { useMutation } from "convex/react";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "@/convex/_generated/api";
import { dateLong } from "@/features/stats/lib/measurements";
import { toDateInputValue } from "@/shared/lib/date";
import { Chip } from "@/shared/ui/Chip";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { POSES, dayToTs, type Photo, type Pose } from "../lib/photos";
import { useDecrypted, type PhotoVault } from "../lib/vault";

/** One photo, large. Change its date or pose, or delete it. */
export function PhotoSheet({ photo, photoKey, vault }: { photo: Photo; photoKey: string; vault: PhotoVault }) {
  const { pop } = useSheet();
  const update = useMutation(api.photos.update);
  const remove = useMutation(api.photos.remove);
  const src = useDecrypted(vault, photo.url, photo.iv);

  const startDay = toDateInputValue(new Date(photo.takenAt));
  const [day, setDay] = useState(startDay);
  const [pose, setPose] = useState<Pose | null>(photo.pose ?? null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed = day !== startDay || pose !== (photo.pose ?? null);

  const save = async () => {
    if (!day) return;
    setBusy(true);
    setError(null);
    try {
      await update({ key: photoKey, id: photo._id, takenAt: day !== startDay ? dayToTs(day) : undefined, pose });
      pop();
    } catch {
      setError("Opslaan lukte niet. Probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4">
      <SheetHeader title={dateLong(photo.takenAt)} onClose={pop} />
      <div className="pb-6 md:grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-6">
        <div className="mb-5 overflow-hidden rounded-[6px] bg-surface-2 md:mb-0">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- decrypted photo, in memory only
            <img src={src} alt={`Foto van ${dateLong(photo.takenAt)}`} className="mx-auto max-h-[68dvh] w-auto object-contain" />
          ) : (
            <div className="aspect-[3/4] w-full animate-pulse" />
          )}
        </div>

        <div className="space-y-5">
          <div>
            <label htmlFor="photo-edit-day" className="mb-1.5 block text-[12.5px] text-muted">
              Datum
            </label>
            <input
              id="photo-edit-day"
              type="date"
              value={day}
              max={toDateInputValue()}
              onChange={(e) => setDay(e.target.value)}
              className="h-12 w-full rounded-[6px] border border-transparent bg-surface-2 px-3.5 text-[15.5px] text-ink outline-none [color-scheme:dark] focus:border-beige/60"
            />
          </div>
          <div>
            <div className="mb-1.5 text-[12.5px] text-muted">Houding</div>
            <div className="flex flex-wrap gap-2">
              {POSES.map((p) => (
                <Chip key={p.id} active={pose === p.id} onClick={() => setPose(pose === p.id ? null : p.id)}>
                  {p.label}
                </Chip>
              ))}
            </div>
          </div>
          {error && <p className="text-[13.5px] text-danger">{error}</p>}
          {changed && (
            <button
              type="button"
              onClick={() => void save()}
              data-enter-save
              disabled={busy || !day}
              className="h-12 w-full rounded-[6px] bg-beige text-[15px] font-medium text-bg disabled:opacity-50"
            >
              {busy ? "Opslaan…" : "Opslaan"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="flex items-center gap-2 py-2 text-[14px] text-muted hover:text-danger"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.6} aria-hidden />
            Foto verwijderen
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        danger
        message="Deze foto verwijderen? Dit kan niet ongedaan worden gemaakt."
        confirmLabel="Verwijderen"
        onCancel={() => setConfirming(false)}
        onConfirm={async () => {
          setConfirming(false);
          try {
            await remove({ key: photoKey, id: photo._id });
            pop();
          } catch {
            setError("Verwijderen lukte niet. Probeer het opnieuw.");
          }
        }}
      />
    </div>
  );
}
