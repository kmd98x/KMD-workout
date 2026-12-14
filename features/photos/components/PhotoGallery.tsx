"use client";

import { useQuery } from "convex/react";
import { ArrowLeftRight, Camera, ImageIcon, LockKeyhole } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { dateShort, fmt } from "@/features/stats/lib/measurements";
import { useSheet } from "@/shared/ui/SheetHost";
import { poseLabel, timeBetween, weightNear, type Photo } from "../lib/photos";
import { AddPhotoSheet } from "./AddPhotoSheet";
import { PhotoSheet } from "./PhotoSheet";
import { PickPhotoSheet } from "./PickPhotoSheet";

/** Oldest and newest photo, preferably of the same pose as the newest. */
function defaultPair(photos: Photo[]): [Photo, Photo] | null {
  if (photos.length < 2) return null;
  const newest = photos[0];
  const samePose = photos.filter((p) => p.pose === newest.pose);
  const pool = samePose.length >= 2 ? samePose : photos;
  return [pool[pool.length - 1], newest];
}

export function PhotoGallery({
  photoKey,
  onLock,
  onExpired,
  onChangePin,
  onPicking,
}: {
  photoKey: string;
  onLock: () => void;
  onExpired: () => void;
  onChangePin: () => void;
  onPicking: () => void;
}) {
  const photos = useQuery(api.photos.list, { key: photoKey });
  const measurements = useQuery(api.measurements.list);
  const { push } = useSheet();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pair, setPair] = useState<[Id<"progressPhotos"> | null, Id<"progressPhotos"> | null]>([null, null]);

  // The key ran out (or was removed elsewhere): show the lock again.
  useEffect(() => {
    if (photos === null) onExpired();
  }, [photos, onExpired]);

  const [before, after] = useMemo((): [Photo | null, Photo | null] => {
    if (!photos) return [null, null];
    const fallback = defaultPair(photos);
    const find = (id: Id<"progressPhotos"> | null, i: 0 | 1) =>
      photos.find((p) => p._id === id) ?? fallback?.[i] ?? null;
    return [find(pair[0], 0), find(pair[1], 1)];
  }, [photos, pair]);

  if (!photos) {
    return <div className="h-110 animate-pulse rounded-card bg-surface" />;
  }

  const pickFile = () => {
    onPicking();
    fileRef.current?.click();
  };

  const choose = (slot: 0 | 1) =>
    push(
      "photo-pick",
      <PickPhotoSheet
        title={slot === 0 ? "Kies de foto van vóór" : "Kies de foto van ná"}
        photos={photos}
        selected={(slot === 0 ? before : after)?._id ?? null}
        onPick={(id) => setPair((cur) => (slot === 0 ? [id, cur[1] ?? after?._id ?? null] : [cur[0] ?? before?._id ?? null, id]))}
      />,
    );

  const wBefore = before ? weightNear(measurements, before.takenAt) : null;
  const wAfter = after ? weightNear(measurements, after.takenAt) : null;
  const ordered = before && after && before.takenAt > after.takenAt;

  return (
    <div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) push("photo-add", <AddPhotoSheet file={file} photoKey={photoKey} />);
        }}
      />

      <div className="mb-8 flex items-end justify-between gap-3">
        <div>
          <div className="text-[24px] font-medium tracking-tight">Voortgangsfoto&apos;s</div>
          <p className="mt-1 text-[13.5px] text-muted">
            {photos.length === 0
              ? "Alleen zichtbaar met je pincode."
              : `${photos.length} ${photos.length === 1 ? "foto" : "foto's"} · alleen zichtbaar met je pincode`}
          </p>
        </div>
        <button
          type="button"
          onClick={onLock}
          className="flex shrink-0 items-center gap-2 rounded-[6px] bg-surface px-3.5 py-2.5 text-[13.5px] text-muted hover:text-ink"
        >
          <LockKeyhole className="h-4 w-4" strokeWidth={1.7} aria-hidden />
          Vergrendel
        </button>
      </div>

      {photos.length === 0 ? (
        <div className="rounded-card bg-surface px-6 py-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-champagne-dim text-champagne">
            <Camera className="h-6 w-6" strokeWidth={1.6} aria-hidden />
          </div>
          <div className="text-[18px] font-medium">Je eerste foto</div>
          <p className="mx-auto mt-2 max-w-90 text-[14px] leading-snug text-muted">
            Maak elke paar weken een foto op dezelfde plek, in hetzelfde licht en in dezelfde houding. Dan zie je het
            verschil het best.
          </p>
          <button
            type="button"
            onClick={pickFile}
            className="mt-6 h-12 rounded-[6px] bg-beige px-6 text-[15px] font-medium text-bg"
          >
            Foto toevoegen
          </button>
        </div>
      ) : (
        <>
          {before && after && (
            <section aria-label="Voor en na" className="mb-12">
              <div className="mb-4 flex items-baseline justify-between px-1">
                <h2 className="text-[19px] font-medium tracking-tight">Voor en na</h2>
                <span className="text-[13px] text-muted">Tik op een foto om te wisselen</span>
              </div>
              <div className="rounded-card bg-surface p-3.5 md:p-5">
                <div className="grid grid-cols-2 gap-3 md:mx-auto md:max-w-150 md:gap-5">
                  <CompareSlot photo={before} weight={wBefore} onClick={() => choose(0)} />
                  <CompareSlot photo={after} weight={wAfter} onClick={() => choose(1)} />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-line/70 pt-4 md:mx-auto md:max-w-150 text-[13.5px] text-muted tabular-nums">
                  <ArrowLeftRight className="h-4 w-4 text-champagne" strokeWidth={1.7} aria-hidden />
                  <span className="text-ink">{timeBetween(before.takenAt, after.takenAt)}</span>
                  {wBefore !== null && wAfter !== null && (
                    <span>{signedKg(ordered ? wBefore - wAfter : wAfter - wBefore)}</span>
                  )}
                </div>
              </div>
            </section>
          )}

          <section aria-label="Alle foto's">
            <div className="mb-4 flex items-center justify-between px-1">
              <h2 className="text-[19px] font-medium tracking-tight">Alle foto&apos;s</h2>
              <button
                type="button"
                onClick={pickFile}
                className="rounded-[6px] bg-beige px-4 py-2.5 text-[14px] font-medium text-bg"
              >
                + Foto
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5 md:grid-cols-4 md:gap-4 lg:grid-cols-5">
              {photos.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => push("photo-view", <PhotoSheet photo={p} photoKey={photoKey} />)}
                  className="group text-left"
                >
                  <Thumb photo={p} />
                  <div className="mt-1.5 truncate px-0.5 text-[12px] text-muted tabular-nums">
                    {dateShort(p.takenAt)}
                  </div>
                  {p.pose && <div className="truncate px-0.5 text-[11.5px] text-muted-2">{poseLabel(p.pose)}</div>}
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      <div className="mt-12 text-center">
        <button type="button" onClick={onChangePin} className="py-1 text-[13.5px] text-muted hover:text-ink">
          Pincode wijzigen
        </button>
      </div>
    </div>
  );
}

const signedKg = (n: number) =>
  Math.round(n * 10) === 0 ? "gewicht gelijk" : `${n > 0 ? "+" : "−"}${fmt(Math.abs(n))} kg`;

export function Thumb({ photo, className = "" }: { photo: Photo; className?: string }) {
  return (
    <div className={`aspect-[3/4] overflow-hidden rounded-[6px] bg-surface-2 ${className}`}>
      {photo.url ? (
        // eslint-disable-next-line @next/next/no-img-element -- private, signed storage URL
        <img src={photo.url} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-muted-2">
          <ImageIcon className="h-6 w-6" strokeWidth={1.5} aria-hidden />
        </div>
      )}
    </div>
  );
}

function CompareSlot({ photo, weight, onClick }: { photo: Photo; weight: number | null; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-w-0 text-left" aria-label={`Andere foto kiezen, nu ${dateShort(photo.takenAt)}`}>
      <Thumb photo={photo} />
      <div className="mt-2.5 px-0.5">
        <div className="text-[14.5px] font-medium tabular-nums">{dateShort(photo.takenAt)}</div>
        <div className="mt-0.5 truncate text-[12.5px] text-muted tabular-nums">
          {[poseLabel(photo.pose), weight !== null ? `${fmt(weight)} kg` : null].filter(Boolean).join(" · ") || " "}
        </div>
      </div>
    </button>
  );
}
