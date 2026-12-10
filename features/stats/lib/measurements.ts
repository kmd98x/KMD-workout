import type { Doc } from "@/convex/_generated/dataModel";

export type MeasureKey =
  | "weight"
  | "bodyFat"
  | "muscleMass"
  | "water"
  | "bodyAge"
  | "bust"
  | "waist"
  | "hips"
  | "glutes"
  | "leftThigh"
  | "rightThigh"
  | "leftUpperArm"
  | "rightUpperArm";

/** `better`: which direction counts as progress, for the colour of a
 * change. "none" keeps it neutral (weight: up or down can both be good). */
export type MeasureDef = {
  key: MeasureKey;
  label: string;
  short?: string;
  unit: string;
  decimals: number;
  better: "up" | "down" | "none";
};

export const SCALE_FIELDS: MeasureDef[] = [
  { key: "weight", label: "Gewicht", unit: "kg", decimals: 1, better: "none" },
  { key: "bodyFat", label: "Lichaamsvet", short: "Vet %", unit: "%", decimals: 1, better: "down" },
  { key: "muscleMass", label: "Spiermassa", unit: "kg", decimals: 1, better: "up" },
  { key: "water", label: "Water", unit: "%", decimals: 1, better: "up" },
  { key: "bodyAge", label: "Lichaamsleeftijd", unit: "jaar", decimals: 0, better: "down" },
];

export const TAPE_FIELDS: MeasureDef[] = [
  { key: "bust", label: "Borst", unit: "cm", decimals: 1, better: "none" },
  { key: "waist", label: "Taille", unit: "cm", decimals: 1, better: "none" },
  { key: "hips", label: "Heupen", unit: "cm", decimals: 1, better: "none" },
  { key: "glutes", label: "Billen", unit: "cm", decimals: 1, better: "none" },
  { key: "leftThigh", label: "Bovenbeen links", unit: "cm", decimals: 1, better: "none" },
  { key: "rightThigh", label: "Bovenbeen rechts", unit: "cm", decimals: 1, better: "none" },
  { key: "leftUpperArm", label: "Bovenarm links", unit: "cm", decimals: 1, better: "none" },
  { key: "rightUpperArm", label: "Bovenarm rechts", unit: "cm", decimals: 1, better: "none" },
];

export const ALL_FIELDS = [...SCALE_FIELDS, ...TAPE_FIELDS];
export const fieldDef = (key: MeasureKey) => ALL_FIELDS.find((f) => f.key === key)!;

export function fmt(n: number, decimals = 1, fixed = false): string {
  return n.toLocaleString("nl-NL", { minimumFractionDigits: fixed ? decimals : 0, maximumFractionDigits: decimals });
}

/** "−2,3" / "+0,4" with a real minus sign. */
export function signed(n: number, decimals = 1): string {
  const r = Math.round(n * 10 ** decimals) / 10 ** decimals;
  if (r === 0) return "0";
  return `${r > 0 ? "+" : "−"}${fmt(Math.abs(r), decimals, true)}`;
}

export type FieldPoint = { ts: number; value: number; id: Doc<"measurements">["_id"] };

/** All values of one field, oldest first. */
export function series(entries: Doc<"measurements">[], key: MeasureKey): FieldPoint[] {
  return entries
    .filter((e) => typeof e[key] === "number")
    .map((e) => ({ ts: e.ts, value: e[key] as number, id: e._id }))
    .sort((a, b) => a.ts - b.ts);
}

/** Latest value of a field, the one before it, and the very first. */
export function latestOf(entries: Doc<"measurements">[], key: MeasureKey) {
  const s = series(entries, key);
  if (s.length === 0) return null;
  return { latest: s[s.length - 1], previous: s.length > 1 ? s[s.length - 2] : null, first: s[0], count: s.length };
}

const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const MONTHS_FULL = [
  "januari", "februari", "maart", "april", "mei", "juni",
  "juli", "augustus", "september", "oktober", "november", "december",
];
const WEEKDAYS = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];

/** "9 dec 2026" */
export const dateShort = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
/** "9 december 2026" */
export const dateLong = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`;
};
/** "woensdag 9 december 2026" */
export const dateWithDay = (ts: number) => `${WEEKDAYS[new Date(ts).getDay()]} ${dateLong(ts)}`;
/** "9 jul" */
export const dayMonth = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
