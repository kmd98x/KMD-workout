"use client";

import { useMutation } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { toDateInputValue } from "@/shared/lib/date";
import { Chip } from "@/shared/ui/Chip";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { POSES, dayToTs, shrinkPhoto, type Pose } from "../lib/photos";

/** A new photo: check it, pick the date and pose, save. The photo is made
 * smaller on the phone first, so uploading is quick. */
export function AddPhotoSheet({ file, photoKey }: { file: File; photoKey: string }) {
  const { pop } = useSheet();
  const generateUploadUrl = useMutation(api.photos.generateUploadUrl);
  const add = useMutation(api.photos.add);

  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [day, setDay] = useState(() => {
    const ts = file.lastModified && file.lastModified <= Date.now() ? file.lastModified : Date.now();
    return toDateInputValue(new Date(ts));
  });
  const [pose, setPose] = useState<Pose | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    shrinkPhoto(file).then(
      (blob) => {
        if (cancelled) return;
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        setPreview({ blob, url });
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    };
  }, [file]);

  const save = async () => {
    if (!preview || !day) return;
    setBusy(true);
    setError(null);
    try {
      const uploadUrl = await generateUploadUrl({ key: photoKey });
      const res = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": preview.blob.type },
        body: preview.blob,
      });
      if (!res.ok) throw new Error("upload failed");
      const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
      await add({ key: photoKey, storageId, takenAt: dayToTs(day), pose: pose ?? undefined });
      pop();
    } catch {
      setError("Opslaan lukte niet. Controleer je verbinding en probeer het opnieuw.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4">
      <SheetHeader title="Nieuwe foto" onClose={pop} />
      <div className="pb-6 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-6">
        <div className="mx-auto mb-5 aspect-[3/4] w-full max-w-80 overflow-hidden rounded-[6px] bg-surface-2 md:mb-0">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen photo
            <img src={preview.url} alt="Gekozen foto" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center px-6 text-center text-[13.5px] text-muted">
              {failed ? "Deze foto kan niet worden geopend. Kies een andere." : "Foto laden…"}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div>
            <label htmlFor="photo-day" className="mb-1.5 block text-[12.5px] text-muted">
              Datum
            </label>
            <input
              id="photo-day"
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
            <p className="mt-2 text-[12.5px] leading-snug text-muted-2">
              Zo zet je bij vergelijken foto&apos;s van dezelfde kant naast elkaar.
            </p>
          </div>
          {error && <p className="text-[13.5px] text-danger">{error}</p>}
          <button
            type="button"
            onClick={() => void save()}
            disabled={busy || !preview || !day}
            className="h-12 w-full rounded-[6px] bg-beige text-[15px] font-medium text-bg disabled:opacity-50"
          >
            {busy ? "Opslaan…" : "Opslaan"}
          </button>
        </div>
      </div>
    </div>
  );
}
