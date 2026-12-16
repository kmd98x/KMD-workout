/**
 * Weekend estimates: on Saturday and Sunday the user doesn't weigh her food;
 * Claude estimates those days through the connector. Those diary entries
 * carry `isWeekendEstimate` and live in the Weekend tab, apart from the
 * weighed days. Pure date helpers on "YYYY-MM-DD" day keys (no time zones,
 * no wall clock), shared by the Convex functions and the client.
 */

function utc(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** 0 = Sunday … 6 = Saturday. */
export function weekdayOf(day: string): number {
  return utc(day).getUTCDay();
}

export function isWeekendDay(day: string): boolean {
  const w = weekdayOf(day);
  return w === 0 || w === 6;
}

export function shiftDay(day: string, n: number): string {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** The Saturday of the weekend `day` belongs to: itself on a Saturday, the
 * day before on a Sunday, and on a weekday the Saturday of the weekend that
 * just passed. */
export function saturdayOf(day: string): string {
  return shiftDay(day, -((weekdayOf(day) + 1) % 7));
}

/** Both days of the weekend that starts on `saturday`. */
export function weekendDays(saturday: string): [string, string] {
  return [saturday, shiftDay(saturday, 1)];
}
