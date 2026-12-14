import type { Doc, Id } from "@/convex/_generated/dataModel";

export type Pose = "front" | "side" | "back";

export const POSES: { id: Pose; label: string }[] = [
  { id: "front", label: "Voorkant" },
  { id: "side", label: "Zijkant" },
  { id: "back", label: "Achterkant" },
];

export const poseLabel = (p?: Pose) => POSES.find((x) => x.id === p)?.label ?? null;

/** As `api.photos.list` returns it; the files are encrypted. */
export type Photo = {
  _id: Id<"progressPhotos">;
  takenAt: number;
  pose?: Pose;
  url: string | null;
  iv: string;
  thumbUrl: string | null;
  thumbIv: string;
};

/** Length of the PIN on the keypad. */
export const PIN_LENGTH = 4;

const DAY = 86_400_000;

/** Weight measured closest to `ts`, if one is within a week of it. */
export function weightNear(entries: Doc<"measurements">[] | undefined, ts: number): number | null {
  if (!entries) return null;
  let best: { diff: number; value: number } | null = null;
  for (const e of entries) {
    if (typeof e.weight !== "number") continue;
    const diff = Math.abs(e.ts - ts);
    if (diff <= 7 * DAY && (!best || diff < best.diff)) best = { diff, value: e.weight };
  }
  return best?.value ?? null;
}

/** "84 dagen", "1 dag", "zelfde dag"; from 8 weeks on also in weeks. */
export function timeBetween(a: number, b: number): string {
  const days = Math.round(Math.abs(b - a) / DAY);
  if (days === 0) return "Zelfde dag";
  if (days === 1) return "1 dag ertussen";
  if (days < 56) return `${days} dagen ertussen`;
  return `${Math.round(days / 7)} weken ertussen`;
}

/** Noon on the chosen day, so a time zone never moves it to another date. */
export function dayToTs(value: string): number {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d, 12).getTime();
}
