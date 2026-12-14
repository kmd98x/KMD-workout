"use client";

import { Check } from "lucide-react";
import type { Id } from "@/convex/_generated/dataModel";
import { dateShort } from "@/features/stats/lib/measurements";
import { SheetHeader } from "@/shared/ui/SheetHeader";
import { useSheet } from "@/shared/ui/SheetHost";
import { poseLabel, type Photo } from "../lib/photos";
import type { PhotoVault } from "../lib/vault";
import { Thumb } from "./PhotoGallery";

/** Choose which photo goes on one side of "Voor en na". */
export function PickPhotoSheet({
  title,
  photos,
  vault,
  selected,
  onPick,
}: {
  title: string;
  photos: Photo[];
  vault: PhotoVault;
  selected: Id<"progressPhotos"> | null;
  onPick: (id: Id<"progressPhotos">) => void;
}) {
  const { pop } = useSheet();
  return (
    <div className="p-4">
      <SheetHeader title={title} onClose={pop} />
      <div className="grid grid-cols-3 gap-2.5 pb-6 md:grid-cols-4">
        {photos.map((p) => {
          const active = p._id === selected;
          return (
            <button
              key={p._id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                onPick(p._id);
                pop();
              }}
              className="relative text-left"
            >
              <Thumb photo={p} vault={vault} className={active ? "opacity-60" : ""} />
              {active && (
                <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-beige text-bg">
                  <Check className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden />
                </span>
              )}
              <div className="mt-1.5 truncate px-0.5 text-[12px] text-muted tabular-nums">{dateShort(p.takenAt)}</div>
              {p.pose && <div className="truncate px-0.5 text-[11.5px] text-muted-2">{poseLabel(p.pose)}</div>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
