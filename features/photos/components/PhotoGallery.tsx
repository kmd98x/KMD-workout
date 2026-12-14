"use client";

import { useQuery } from "convex/react";
import { ArrowLeftRight, Camera, ImageIcon, KeyRound, LockKeyhole } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { dateShort, fmt } from "@/features/stats/lib/measurements";
import { useSheet } from "@/shared/ui/SheetHost";
import { poseLabel, timeBetween, weightNear, type Photo } from "../lib/photos";
import { PhotoVault, useDecrypted } from "../lib/vault";
import { AddPhotoSheet } from "./AddPhotoSheet";
import { CameraView } from "./CameraView";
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
  const data = useQuery(api.photos.list, { key: photoKey });
  const measurements = useQuery(api.measurements.list);
  const { push } = useSheet();
  const fileRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState(false);
  const [pair, setPair] = useState<[Id<"progressPhotos"> | null, Id<"progressPhotos"> | null]>([null, null]);

  const secret = data?.secret ?? null;
  const vault = useMemo(() => (secret ? new PhotoVault(secret) : null), [secret]);
  // Decrypted photos only live while this screen is open.
  useEffect(() => () => vault?.dispose(), [vault]);

  // The key ran out (or was removed elsewhere): show the lock again.
  useEffect(() => {
    if (data === null) onExpired();
  }, [data, onExpired]);

  const photos = data?.photos;
  const [before, after] = useMemo((): [Photo | null, Photo | null] => {
    if (!photos) return [null, null];
    const fallback = defaultPair(photos);
    const find = (id: Id<"progressPhotos"> | null, i: 0 | 1) =>
      photos.find((p) => p._id === id) ?? fallback?.[i] ?? null;
    return [find(pair[0], 0), find(pair[1], 1)];
  }, [photos, pair]);

  const newest = photos?.[0] ?? null;
  const ghostUrl = useDecrypted(camera ? vault : null, newest?.url ?? null, newest?.iv ?? "");

  if (!photos || !vault) {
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
        vault={vault}
        selected={(slot === 0 ? before : after)?._id ?? null}
        onPick={(id) =>
          setPair((cur) => (slot === 0 ? [id, cur[1] ?? after?._id ?? null] : [cur[0] ?? before?._id ?? null, id]))
        }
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
          if (!file) return;
          setCamera(false);
          push(
            "photo-add",
            <AddPhotoSheet source={file} takenAt={file.lastModified} photoKey={photoKey} vault={vault} />,
          );
        }}
      />
      {camera && (
        <CameraView
          ghostUrl={ghostUrl}
          onClose={() => setCamera(false)}
          onPickFile={pickFile}
          onCapture={(frame) => {
            setCamera(false);
            push("photo-add", <AddPhotoSheet source={frame} photoKey={photoKey} vault={vault} />);
          }}
        />
      )}

      <div className="mb-8">
        <div className="text-[24px] font-medium tracking-tight">Voortgangsfoto&apos;s</div>
        <p className="mt-1 text-[13.5px] text-muted">
          {photos.length === 0
            ? "Versleuteld, alleen te zien met je pincode."
            : `${photos.length} ${photos.length === 1 ? "foto" : "foto's"} · versleuteld, alleen te zien met je pincode`}
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onChangePin}
            className="flex items-center gap-2 rounded-[6px] bg-surface px-3.5 py-2.5 text-[13.5px] text-muted hover:text-ink"
          >
            <KeyRound className="h-4 w-4" strokeWidth={1.7} aria-hidden />
            Pincode wijzigen
          </button>
          <button
            type="button"
            onClick={onLock}
            className="flex items-center gap-2 rounded-[6px] bg-surface px-3.5 py-2.5 text-[13.5px] text-muted hover:text-ink"
          >
            <LockKeyhole className="h-4 w-4" strokeWidth={1.7} aria-hidden />
            Vergrendel
          </button>
        </div>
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
            onClick={() => setCamera(true)}
            className="mt-6 h-12 rounded-[6px] bg-beige px-6 text-[15px] font-medium text-bg"
          >
            Camera openen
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
                  <CompareSlot photo={before} vault={vault} weight={wBefore} onClick={() => choose(0)} />
                  <CompareSlot photo={after} vault={vault} weight={wAfter} onClick={() => choose(1)} />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-line/70 pt-4 text-[13.5px] text-muted tabular-nums md:mx-auto md:max-w-150">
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
                onClick={() => setCamera(true)}
                className="flex items-center gap-2 rounded-[6px] bg-beige px-4 py-2.5 text-[14px] font-medium text-bg"
              >
                <Camera className="h-4 w-4" strokeWidth={1.8} aria-hidden />
                Foto maken
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5 md:grid-cols-4 md:gap-4 lg:grid-cols-5">
              {photos.map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => push("photo-view", <PhotoSheet photo={p} photoKey={photoKey} vault={vault} />)}
                  className="text-left"
                >
                  <Thumb photo={p} vault={vault} />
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
    </div>
  );
}

const signedKg = (n: number) =>
  Math.round(n * 10) === 0 ? "gewicht gelijk" : `${n > 0 ? "+" : "−"}${fmt(Math.abs(n))} kg`;

/** A photo tile: the small encrypted version, decrypted in memory. Pass
 * `full` for the large one. */
export function Thumb({
  photo,
  vault,
  full,
  className = "",
}: {
  photo: Photo;
  vault: PhotoVault;
  full?: boolean;
  className?: string;
}) {
  const src = useDecrypted(vault, full ? photo.url : photo.thumbUrl, full ? photo.iv : photo.thumbIv);
  return (
    <div className={`aspect-[3/4] overflow-hidden rounded-[6px] bg-surface-2 ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- decrypted photo, in memory only
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-muted-2">
          <ImageIcon className="h-6 w-6 animate-pulse" strokeWidth={1.5} aria-hidden />
        </div>
      )}
    </div>
  );
}

function CompareSlot({
  photo,
  vault,
  weight,
  onClick,
}: {
  photo: Photo;
  vault: PhotoVault;
  weight: number | null;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-w-0 text-left"
      aria-label={`Andere foto kiezen, nu ${dateShort(photo.takenAt)}`}
    >
      <Thumb photo={photo} vault={vault} full />
      <div className="mt-2.5 px-0.5">
        <div className="text-[14.5px] font-medium tabular-nums">{dateShort(photo.takenAt)}</div>
        <div className="mt-0.5 truncate text-[12.5px] text-muted tabular-nums">
          {[poseLabel(photo.pose), weight !== null ? `${fmt(weight)} kg` : null].filter(Boolean).join(" · ") || " "}
        </div>
      </div>
    </button>
  );
}
