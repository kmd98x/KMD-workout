"use client";

import { useMutation } from "convex/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { toDateInputValue } from "@/shared/lib/date";
import { Chip } from "@/shared/ui/Chip";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { HEAD_SPOT, fileToCanvas, renderPhoto, toJpeg, type BlurSpot } from "../lib/image";
import { POSES, dayToTs, type Pose } from "../lib/photos";
import type { PhotoVault } from "../lib/vault";

const MIN_R = 0.06;
const MAX_R = 0.28;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * A new photo: put the blur on your face (tap or drag), pick the date and
 * the pose, save. Blurring, shrinking and encrypting all happen on the
 * phone; only the encrypted result is uploaded.
 */
export function AddPhotoSheet({
  source,
  takenAt,
  photoKey,
  vault,
}: {
  source: HTMLCanvasElement | File;
  takenAt?: number;
  photoKey: string;
  vault: PhotoVault;
}) {
  const { pop } = useSheet();
  const generateUploadUrl = useMutation(api.photos.generateUploadUrl);
  const add = useMutation(api.photos.add);

  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(source instanceof File ? null : source);
  const [failed, setFailed] = useState(false);
  const [blurOn, setBlurOn] = useState(true);
  const [spot, setSpot] = useState<BlurSpot>(HEAD_SPOT);
  const [day, setDay] = useState(() => toDateInputValue(new Date(takenAt && takenAt <= Date.now() ? takenAt : Date.now())));
  const [pose, setPose] = useState<Pose | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const viewRef = useRef<HTMLCanvasElement>(null);

  // A chosen file: read it into a canvas first.
  useEffect(() => {
    if (!(source instanceof File)) return;
    let alive = true;
    fileToCanvas(source).then(
      (c) => alive && setCanvas(c),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [source]);

  // Live preview, with the blur exactly as it will be saved.
  useEffect(() => {
    const view = viewRef.current;
    if (!canvas || !view) return;
    const shown = renderPhoto(canvas, blurOn ? spot : null, 900);
    view.width = shown.width;
    view.height = shown.height;
    view.getContext("2d")?.drawImage(shown, 0, 0);
  }, [canvas, spot, blurOn]);

  const moveTo = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!blurOn) return;
    const box = e.currentTarget.getBoundingClientRect();
    setSpot((s) => ({
      ...s,
      x: clamp((e.clientX - box.left) / box.width, 0, 1),
      y: clamp((e.clientY - box.top) / box.height, 0, 1),
    }));
  };

  const upload = async (blob: Blob): Promise<{ storageId: Id<"_storage">; iv: string }> => {
    const { data, iv } = await vault.encrypt(blob);
    const url = await generateUploadUrl({ key: photoKey });
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": data.type }, body: data });
    if (!res.ok) throw new Error("upload failed");
    const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
    return { storageId, iv };
  };

  const save = async () => {
    if (!canvas || !day) return;
    setBusy(true);
    setError(null);
    try {
      const full = renderPhoto(canvas, blurOn ? spot : null, 1600);
      const thumb = renderPhoto(full, null, 480);
      const [a, b] = await Promise.all([upload(await toJpeg(full, 0.86)), upload(await toJpeg(thumb, 0.8))]);
      await add({
        key: photoKey,
        storageId: a.storageId,
        iv: a.iv,
        thumbStorageId: b.storageId,
        thumbIv: b.iv,
        takenAt: dayToTs(day),
        pose: pose ?? undefined,
      });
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
        <div className="mx-auto mb-5 w-full max-w-90 md:mb-0">
          <div className="overflow-hidden rounded-[6px] bg-surface-2">
            {canvas ? (
              <canvas
                ref={viewRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  moveTo(e);
                }}
                onPointerMove={(e) => {
                  if (e.buttons) moveTo(e);
                }}
                aria-label="Foto. Tik op je gezicht om daar te vervagen."
                className={`block h-auto w-full ${blurOn ? "cursor-crosshair touch-none" : ""}`}
              />
            ) : (
              <div className="flex aspect-[3/4] items-center justify-center px-6 text-center text-[13.5px] text-muted">
                {failed ? "Deze foto kan niet worden geopend. Kies een andere." : "Foto laden…"}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[12.5px] text-muted">Gezicht vervagen</span>
              <div className="flex gap-1.5">
                <Chip small active={blurOn} onClick={() => setBlurOn(true)}>
                  Aan
                </Chip>
                <Chip small active={!blurOn} onClick={() => setBlurOn(false)}>
                  Uit
                </Chip>
              </div>
            </div>
            {blurOn && (
              <>
                <p className="text-[12.5px] leading-snug text-muted-2">
                  Tik of sleep op de foto om de vervaging op je gezicht te zetten.
                </p>
                <label htmlFor="photo-blur-size" className="mt-3 mb-1 block text-[12.5px] text-muted">
                  Grootte
                </label>
                <input
                  id="photo-blur-size"
                  type="range"
                  min={MIN_R}
                  max={MAX_R}
                  step={0.005}
                  value={spot.r}
                  onChange={(e) => setSpot((s) => ({ ...s, r: Number(e.target.value) }))}
                  className="w-full accent-[var(--color-beige)]"
                />
              </>
            )}
          </div>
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
          </div>
          {error && <p className="text-[13.5px] text-danger">{error}</p>}
          <button
            type="button"
            onClick={() => void save()}
            data-enter-save
            disabled={busy || !canvas || !day}
            className="h-12 w-full rounded-[6px] bg-beige text-[15px] font-medium text-bg disabled:opacity-50"
          >
            {busy ? "Versleutelen en opslaan…" : "Opslaan"}
          </button>
          <p className="text-[12px] leading-snug text-muted-2">
            De foto wordt op je telefoon vervaagd en versleuteld. Alleen de versleutelde versie gaat naar de server.
          </p>
        </div>
      </div>
    </div>
  );
}
