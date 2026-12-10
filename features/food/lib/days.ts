import { formatDate, parseDateInputValue, toDateInputValue } from "@/shared/lib/date";

/** Diary days are local calendar dates as "YYYY-MM-DD" (see schema.ts). */
export function todayDayKey(): string {
  return toDateInputValue(new Date());
}

export function addDays(day: string, n: number): string {
  const d = new Date(parseDateInputValue(day));
  d.setDate(d.getDate() + n);
  return toDateInputValue(d);
}

/** Monday of the week containing `day`. */
export function mondayOf(day: string): string {
  const d = new Date(parseDateInputValue(day));
  return addDays(day, -((d.getDay() + 6) % 7));
}

/** "Vandaag", "Gisteren" or "wo 12 jul". */
export function formatDay(day: string): string {
  return formatDate(parseDateInputValue(day));
}

const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const WEEKDAYS = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];

/** "woensdag 12 jul 2026" */
export function formatLongDay(day: string): string {
  const d = new Date(parseDateInputValue(day));
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "12/7" */
export function formatDayMonth(day: string): string {
  const d = new Date(parseDateInputValue(day));
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** Best guess at the meal for "now", so Add food opens on the right one. */
export function momentForNow(): "breakfast" | "lunch" | "snack" | "dinner" {
  const h = new Date().getHours() + new Date().getMinutes() / 60;
  if (h < 10.5) return "breakfast";
  if (h < 14) return "lunch";
  if (h < 17) return "snack";
  return "dinner";
}
