/**
 * Finds the animation (public/exercise-anim/<id>.mp4) for an exercise name.
 *
 * Exact names come from animationData.ts (English titles, Dutch names and
 * known spellings). For a user's own exercise names ("Knee banded barbell
 * hip thrust", "Smith machine deficit reverse lunge") it falls back to a word
 * match that prefers the same equipment.
 */
import { ANIMATION_NAMES } from "./animationData";

/** Bump when the videos are rendered again, so phones don't keep showing old
 * posters (the service worker keeps images in its cache). "echt-1" = the
 * realistic 3D style on bordeaux of December 2026; "logo-1" = the same on
 * the darker logo background #1b0b15 (16 Dec 2026). */
export const ANIM_VERSION = "logo-1";

/** URL of an animation file: the looping video or its poster (first frame). */
export const animFile = (id: string, ext: "mp4" | "jpg") => `/exercise-anim/${id}.${ext}?v=${ANIM_VERSION}`;

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** Common spellings and shorthands → the words the animation names use. */
const SPELLING: [RegExp, string][] = [
  [/hipthrusts?/g, "hip thrust"],
  [/legcurl/g, "leg curl"],
  [/\bcalves\b|\bcalve\b/g, "calf"],
  [/bulgarain/g, "bulgarian"],
  [/\brdl\b/g, "romanian deadlift"],
  [/\bohp\b/g, "overhead press"],
  [/\bpull ?down\b/g, "pulldown"],
  [/\bpush ?down\b/g, "pushdown"],
  [/\bpull-up\b|\bpullup\b/g, "pull up"],
  [/\bchin-up\b|\bchinup\b/g, "chin up"],
  [/\bpush-up\b|\bpushup\b/g, "push up"],
  [/\bsit-up\b|\bsitup\b/g, "sit up"],
  [/\bstep-up\b/g, "step up"],
  [/\bstep-down\b/g, "step down"],
  [/\bt-bar\b/g, "t bar"],
  [/\bez-bar\b/g, "ez bar"],
  [/\bdb\b/g, "dumbbell"],
  [/\bbb\b/g, "barbell"],
  [/\bkb\b/g, "kettlebell"],
  [/\bstang\b/g, "barbell"],
  [/\bhalters?\b/g, "dumbbell"],
  [/\bkabel\b/g, "cable"],
  [/\belastiek\b/g, "band"],
];
/** Words that change how hard or how slow, not which movement. */
const NOISE = /\b(pause|paused|tempo|pulse|pulses|deficit|1 1\/4|1\.5|scoop|hinge|heavy|light|slow|explosive|knee banded|banded|with|met|de|het|op|the|and|en|a)\b/g;

const EQUIP: [string, RegExp][] = [
  ["smith", /\bsmith\b/],
  ["barbell", /\bbarbell\b/],
  ["dumbbell", /\bdumbbells?\b/],
  ["kettlebell", /\bkettlebells?\b/],
  ["cable", /\b(cable|rope)\b/],
  ["machine", /\bmachine\b/],
  ["band", /\bband\b/],
  ["suspension", /\b(suspension|trx)\b/],
];
const equipOf = (s: string) => EQUIP.find(([, re]) => re.test(s))?.[0] ?? null;
const EQUIP_WORDS = new Set(["smith", "barbell", "dumbbell", "kettlebell", "cable", "rope", "machine", "band", "suspension", "trx", "bodyweight", "weighted", "plate", "plates"]);
const words = (s: string) =>
  new Set(
    s
      .replace(/[()\-/,&.]/g, " ")
      .split(" ")
      .filter((w) => w && !EQUIP_WORDS.has(w))
      .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w)),
  );

const KEYS = Object.keys(ANIMATION_NAMES);
const cache = new Map<string, string | null>();

/** The animation id for an exercise name, or null when there is none. */
export function animationFor(name: string): string | null {
  const key = norm(name);
  if (cache.has(key)) return cache.get(key)!;
  let found: string | null = ANIMATION_NAMES[key] ?? null;
  if (!found) {
    let cleaned = key;
    for (const [re, to] of SPELLING) cleaned = cleaned.replace(re, to);
    cleaned = norm(cleaned.replace(NOISE, " "));
    found = ANIMATION_NAMES[cleaned] ?? null;
    if (!found) {
      const w = words(cleaned);
      const eq = equipOf(cleaned);
      let best = 0;
      for (const k of KEYS) {
        const kw = words(k);
        let common = 0;
        for (const x of kw) if (w.has(x)) common++;
        if (common === 0) continue;
        let score = (2 * common) / (kw.size + w.size);
        const keq = equipOf(k);
        if (eq && keq === eq) score += 0.15;
        else if (eq && keq && keq !== eq) score -= 0.2;
        else if (!eq && keq) score -= 0.05;
        if (score > best) {
          best = score;
          found = ANIMATION_NAMES[k];
        }
      }
      if (best < 0.62) found = null;
    }
  }
  cache.set(key, found);
  return found;
}
