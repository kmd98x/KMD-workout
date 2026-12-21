/**
 * Exercises done "met hulpgewicht": the kg you log is the help (a machine
 * or band taking weight off), so less kg means stronger.
 *
 * Assisted chin-ups, pull-ups and dips are that by default (Martina:
 * "bij assisted chin up pull up wou ik dat je dat als hulpgewicht doet"),
 * going by the name, e.g. "Assisted Pull-Up" or "Band-Assisted Pull-Up".
 * The switch on the exercise page still wins: turned on for another
 * exercise, or turned off for one of these.
 *
 * No `@/` imports: the Convex functions use this file too.
 */
export function assistedByDefault(name: string): boolean {
  return /assist|hulp/i.test(name) && /chin|pull|dip|optrek/i.test(name);
}

export type AssistedCheck = { has(name: string): boolean };

/** Which exercises are assisted, from the saved switches plus the default. */
export function assistedCheck(prefs: { name: string; assisted: boolean }[]): AssistedCheck {
  const saved = new Map(prefs.map((p) => [p.name, p.assisted]));
  return { has: (name) => saved.get(name) ?? assistedByDefault(name) };
}
