/**
 * A rough equipment category per exercise (Stang, Dumbbells, Kabel, …), for
 * lists that would otherwise be too long to scan, such as all exercises for
 * one muscle on the muscle map.
 */
import { catalogEntry } from "./catalog";

export const EQUIP_GROUPS = [
  { id: "barbell", label: "Stang" },
  { id: "dumbbell", label: "Dumbbells" },
  { id: "kettlebell", label: "Kettlebell" },
  { id: "cable", label: "Kabel" },
  { id: "machine", label: "Machine" },
  { id: "bodyweight", label: "Lichaamsgewicht" },
  { id: "band", label: "Elastiek" },
  { id: "other", label: "Overig" },
] as const;

export type EquipGroup = (typeof EQUIP_GROUPS)[number]["id"];

/** Catalog equipment → category. The first rule that matches wins, so a
 * dumbbell exercise on a bench is a dumbbell exercise. */
const RULES: [EquipGroup, string[]][] = [
  ["cable", ["cable"]],
  ["machine", ["machine", "smith_machine"]],
  ["barbell", ["barbell", "ez_bar", "trap_bar", "landmine_attachment"]],
  ["dumbbell", ["dumbbell"]],
  ["kettlebell", ["kettlebell"]],
  ["band", ["resistance_band", "finger_resistance_band"]],
  [
    "bodyweight",
    [
      "bodyweight",
      "pull_up_bar",
      "parallel_bars",
      "gymnastic_rings",
      "suspension_trainer",
      "wall",
      "captains_chair",
      "low_bar",
      "step_or_box",
      "sliders",
      "bench_or_support",
      "back_extension_bench",
      "stability_ball",
      "ab_wheel",
      "towel",
      "anchor_or_partner",
    ],
  ],
];

/** Built-in exercises that have no catalog entry (they were kept apart from
 * the import), by what their demonstration shows. */
const BUILTIN: Record<string, EquipGroup> = {
  "Shoulder Press": "barbell",
  "Handstand Push-up": "bodyweight",
  "Preacher Curl": "barbell",
  "Tricep Pushdown": "cable",
  "Bench Dips": "bodyweight",
  "Machine Pulldown": "machine",
  "Dumbbell Row": "dumbbell",
  "Chest Supported Row": "machine",
  "Back Extension": "bodyweight",
  Squat: "barbell",
  "Leg Press": "machine",
  "Goblet Squat": "dumbbell",
  "Heel Taps": "bodyweight",
  "Mountain Climbers": "bodyweight",
  "Wrist Curl": "dumbbell",
  "Neck Flexion": "bodyweight",
  "Neck Extension": "bodyweight",
  "Neck Lateral Flexion": "bodyweight",
  Clean: "barbell",
  "Clean & Jerk": "barbell",
  Snatch: "barbell",
  "Hang Clean": "barbell",
  "Hang Snatch": "barbell",
  "Overhead Squat": "barbell",
};

export function equipGroup(name: string): EquipGroup {
  if (BUILTIN[name]) return BUILTIN[name];
  const c = catalogEntry(name);
  if (!c) return "other";
  for (const [group, keys] of RULES) if (c.e.some((e) => keys.includes(e))) return group;
  return "other";
}
