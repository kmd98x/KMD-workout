/** Monday 00:00 of the week containing `d`. */
export function startOfWeek(d: Date = new Date()): Date {
  const day = (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  out.setDate(out.getDate() - day);
  return out;
}

/** The 1st of the month containing `d`, at local midnight. */
export function startOfMonth(d: Date = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

/** `d`'s month shifted by `n` (negative goes back) — `Date`'s own
 * month-rollover handles year boundaries. */
export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

/** How many days are in the month containing `d`. */
export function daysInMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

/** Calendar-day key, stable across timezones for same-day comparisons. */
export function todayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function greeting(hour: number = new Date().getHours()): string {
  if (hour < 6) return "Nog wakker?";
  if (hour < 12) return "Goedemorgen";
  if (hour < 18) return "Goedemiddag";
  return "Goedenavond";
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** "2026-07-13" for an `<input type="date">` value, in local time. */
export function toDateInputValue(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parses an `<input type="date">` value ("YYYY-MM-DD") into a local-midnight timestamp. */
export function parseDateInputValue(value: string): number {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
}

/** "12:34" or "1:02:34" for durations at or past an hour. */
/** A duration in words, the way Martina reads it: "45 min", "1 uur 15 min",
 * "2 uur"; under a minute "< 1 min". */
export function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h === 0) return m === 0 ? "< 1 min" : `${m} min`;
  return m === 0 ? `${h} uur` : `${h} uur ${m} min`;
}

/** Seconds of a timed set: "30 sec", "1 min 30 sec", "2 min". */
export function formatSec(value: string | number | undefined): string {
  const raw = typeof value === "number" ? value : Number(String(value ?? "").replace(",", "."));
  const n = Math.max(0, Math.round(Number.isFinite(raw) ? raw : 0));
  if (n < 60) return `${n} sec`;
  const m = Math.floor(n / 60);
  const s = n % 60;
  return s ? `${m} min ${s} sec` : `${m} min`;
}

const DAY_NAMES = ["zo", "ma", "di", "wo", "do", "vr", "za"];
const MONTH_NAMES = [
  "jan", "feb", "mrt", "apr", "mei", "jun",
  "jul", "aug", "sep", "okt", "nov", "dec",
];

/** "Vandaag", "Gisteren", or "wo 12 jul". */
export function formatDate(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const yesterday = new Date(now.getTime() - 86400000);
  if (todayKey(d) === todayKey(now)) return "Vandaag";
  if (todayKey(d) === todayKey(yesterday)) return "Gisteren";
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
}

/** "12 jul" — compact, non-relative date for chart axis ticks. */
export function formatShortDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}`;
}

/** "wo 12 jul 2026, 9:04". */
export function formatFullDate(ts: number): string {
  const d = new Date(ts);
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}, ${d.getHours()}:${pad(d.getMinutes())}`;
}

/** "di 15 dec 2026", without the time. */
export function formatLongDate(ts: number): string {
  const d = new Date(ts);
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

/** When a training started and ended, "18:05–19:17" (only "18:05" without a
 * duration). Empty for a session logged without a time (exactly midnight). */
export function formatTimeRange(startTs: number, durationSec?: number): string {
  const s = new Date(startTs);
  if (s.getHours() === 0 && s.getMinutes() === 0) return "";
  const clock = (d: Date) => `${d.getHours()}:${pad(d.getMinutes())}`;
  if (!durationSec || durationSec < 60) return clock(s);
  return `${clock(s)}–${clock(new Date(startTs + durationSec * 1000))}`;
}

/** "12 jul – 18 jul" for the Statistics tab's week nav (Monday–Sunday). */
export function formatWeekRange(weekStartTs: number): string {
  const start = new Date(weekStartTs);
  const end = new Date(weekStartTs + 6 * 86400000);
  return `${start.getDate()} ${MONTH_NAMES[start.getMonth()]} – ${end.getDate()} ${MONTH_NAMES[end.getMonth()]}`;
}

const MONTH_NAMES_FULL = [
  "Januari", "Februari", "Maart", "April", "Mei", "Juni",
  "Juli", "Augustus", "September", "Oktober", "November", "December",
];

/** "Juli 2026" for the Workout home screen's month overview header. */
export function formatMonthTitle(monthStartTs: number): string {
  const d = new Date(monthStartTs);
  return `${MONTH_NAMES_FULL[d.getMonth()]} ${d.getFullYear()}`;
}
