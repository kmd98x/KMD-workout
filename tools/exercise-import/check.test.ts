/**
 * Checks for the exercise catalog import. Run:
 *   node tools/exercise-import/run-tests.mjs
 * (bundles this file with esbuild and runs it with node's test runner).
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { CATALOG, catalogEntry } from "../../features/exercises/library/catalog";
import { EXDATA } from "../../features/exercises/library/exData";
import { exInfo } from "../../features/exercises/library/exInfo";
import { LIB_ITEMS, NO_FILTERS, passes, search, type Filters } from "../../features/exercises/library/browse";
import { CARDIO, LIBRARY } from "../../features/exercises/library/library";
import { estimateRatings, suitability } from "../../features/exercises/library/goals";
import { kindOf, prescription, routineDefaults } from "../../features/exercises/library/prescription";
import { equipGroup } from "../../features/exercises/library/equipGroup";

const builtin = [...Object.values(LIBRARY).flat(), ...CARDIO];
const f = (p: Partial<Filters>): Filters => ({ ...NO_FILTERS, ...p });

test("every built-in exercise is still there, under its own name", () => {
  const names = new Set(LIB_ITEMS.map((i) => i.name));
  for (const b of builtin) assert.ok(names.has(b), b);
  assert.equal(LIB_ITEMS.filter((i) => i.builtin).length, builtin.length);
});

test("built-in muscle data is unchanged (exInfo still reads exData first)", () => {
  for (const [name, d] of Object.entries(EXDATA)) {
    const info = exInfo(name)!;
    assert.deepEqual(info.p, d[0] ? d[0].split(",") : [], name);
    assert.deepEqual(info.s, d[1] ? d[1].split(",") : [], name);
    assert.equal(info.t, d[4], name);
  }
});

test("a user's own exercise keeps the muscle the user chose", () => {
  const info = exInfo("Bird Dog", { "Bird Dog": { primaryMuscle: "glutes" } })!;
  assert.deepEqual(info.p, ["glutes"]);
});

test("no exercise appears twice", () => {
  const counts = new Map<string, number>();
  for (const i of LIB_ITEMS) counts.set(i.name.toLowerCase(), (counts.get(i.name.toLowerCase()) ?? 0) + 1);
  const dup = [...counts].filter(([, n]) => n > 1);
  assert.deepEqual(dup, []);
  assert.equal(new Set(CATALOG.map((x) => x.i)).size, CATALOG.length);
});

test("totals: 111 built-in + 621 new = 732", () => {
  assert.equal(builtin.length, 111);
  assert.equal(CATALOG.filter((x) => !x.x).length, 621);
  assert.equal(LIB_ITEMS.length, 732);
});

test("duplicates are merged, distinct variants are not", () => {
  assert.equal(catalogEntry("Bench Press")?.i, "barbell_bench_press");
  assert.ok(catalogEntry("Bench Press")!.a.includes("Flat Barbell Bench Press"));
  assert.equal(catalogEntry("Romanian Deadlift")?.i, "romanian_deadlift");
  assert.equal(catalogEntry("Lat Pulldown")?.i, "lat_pulldown");
  for (const n of ["Incline Dumbbell Press", "Decline Dumbbell Press", "Smith Machine Bench Press", "Close-Grip Dumbbell Bench Press"]) {
    assert.ok(catalogEntry(n), n);
  }
  // Uncertain: kept apart, marked for review.
  assert.equal(catalogEntry("High-Bar Back Squat")?.rv, "Squat");
});

test("search finds aliases, muscles and equipment", () => {
  const names = (q: string) => search(LIB_ITEMS.filter((i) => passes(i, f({ specialist: true }))), q).map((i) => i.name);
  assert.ok(names("rdl").includes("Romanian Deadlift"));
  assert.ok(names("military press").includes("Standing Barbell Overhead Press"));
  assert.ok(names("gluteus medius").length > 5);
  assert.ok(names("kabel").some((n) => n.includes("Cable")));
  assert.equal(names("Hip Thrust")[0], "Hip Thrust");
  assert.ok(names("rdl").includes("Dumbbell Romanian Deadlift"));
  assert.equal(names("rdl")[0], "Romanian Deadlift");
  assert.ok(names("pushup").includes("Push-up"));
  assert.ok(names("push up").includes("Push-up"));
  assert.ok(names("db row").length > 0);
});

test("every movement and emphasis has a Dutch label", async () => {
  const { MOVE_NL } = await import("../../features/exercises/library/labels");
  const { EMPHASIS_NL } = await import("../../features/exercises/library/emphasis");
  for (const x of CATALOG) {
    assert.ok(MOVE_NL[x.m], x.m);
    assert.ok(EMPHASIS_NL[x.em], x.em);
  }
});

test("filters combine", () => {
  const cable = LIB_ITEMS.filter((i) => passes(i, f({ equipment: ["cable"] })));
  assert.ok(cable.length > 50 && cable.every((i) => i.cat!.e.includes("cable")));
  const gluteStrength = LIB_ITEMS.filter((i) => passes(i, f({ group: ["Glutes"], goal: ["strength"] })));
  assert.ok(gluteStrength.length > 0 && gluteStrength.every((i) => i.group === "Glutes"));
  const oneSide = LIB_ITEMS.filter((i) => passes(i, f({ side: ["u"] })));
  assert.ok(oneSide.every((i) => i.cat?.u === "u"));
  const medius = LIB_ITEMS.filter((i) => passes(i, f({ muscle: ["Gluteus medius"], primaryOnly: true })));
  assert.ok(medius.length > 0 && medius.every((i) => i.cat!.pm.includes("Gluteus medius")));
  // Specialist exercises only when asked for.
  assert.ok(!LIB_ITEMS.some((i) => i.specialist && passes(i, NO_FILTERS)));
  assert.ok(LIB_ITEMS.some((i) => i.specialist && passes(i, f({ specialist: true }))));
});

test("Bench Press: the worked example", () => {
  const s = suitability("Bench Press");
  assert.equal(s.status, "reviewed");
  assert.deepEqual(s.ratings, { hypertrophy: 5, strength: 5, endurance: 4, power: 3, stability: 2, mobility: 1 });
  assert.ok(s.notes.power);
  // The estimate rules give the same for its data.
  assert.deepEqual(estimateRatings(catalogEntry("Bench Press")!), s.ratings);
  const h = prescription("Bench Press", "hypertrophy");
  assert.deepEqual([h.sets, h.reps, h.rest, h.rir, h.load], ["3–4", "6–15", "90–180 s", "1–3", "Matig tot zwaar"]);
  const st = prescription("Bench Press", "strength");
  assert.deepEqual([st.sets, st.reps, st.rest], ["3–5", "1–5", "180–300 s"]);
  const e = prescription("Bench Press", "endurance");
  assert.deepEqual([e.sets, e.reps, e.rest], ["2–4", "15–30+", "30–90 s"]);
});

test("parameters follow the kind of exercise", () => {
  const plank = prescription("Plank", "stability");
  assert.ok(plank.hold && !plank.reps, "plank gets a hold time");
  const mob = CATALOG.find((x) => x.t === "mobility")!;
  const m = prescription(mob.n, "mobility");
  assert.equal(m.rir, undefined);
  assert.equal(m.rpe, undefined);
  assert.equal(kindOf(catalogEntry("Bench Press")!), "heavy");
  assert.equal(prescription("Bulgarian Split Squat", "hypertrophy").perSide, true);
});

test("unknown exercises are not rated", () => {
  assert.equal(suitability("My own weird exercise").status, "unknown");
  assert.equal(suitability("Running").ratings, null);
  assert.equal(prescription("My own weird exercise", "strength").general, true);
});

test("specialist exercises are marked for review", () => {
  const sp = CATALOG.filter((x) => x.sp);
  assert.equal(sp.length, 64);
  for (const x of sp) assert.equal(suitability(x.n).status, "needs_review");
});

test("routine starting values", () => {
  assert.deepEqual(
    (({ sets, reps }) => ({ sets, reps }))(routineDefaults("Bench Press", "hypertrophy")),
    { sets: 3, reps: "10" },
  );
  assert.deepEqual(
    (({ sets, reps }) => ({ sets, reps }))(routineDefaults("Bench Press", "strength")),
    { sets: 3, reps: "3" },
  );
  assert.equal(routineDefaults("Plank", "endurance").reps, null);
});

test("ratings are always 1–5 and deterministic", () => {
  for (const x of CATALOG) {
    const a = estimateRatings(x);
    const b = estimateRatings(x);
    assert.deepEqual(a, b);
    for (const v of Object.values(a)) assert.ok(v >= 1 && v <= 5);
  }
});

test("equipment categories for the muscle map", () => {
  assert.equal(equipGroup("Bench Press"), "barbell");
  assert.equal(equipGroup("Tricep Pushdown"), "cable");
  assert.equal(equipGroup("Leg Press"), "machine");
  assert.equal(equipGroup("Pull-up"), "bodyweight");
  assert.equal(equipGroup("Goblet Squat"), "dumbbell");
  // Only a few exercises are left without a clear category.
  const other = LIB_ITEMS.filter((i) => !i.specialist && i.group !== "Cardio" && equipGroup(i.name) === "other");
  assert.ok(other.length < 40, `${other.length} in Overig`);
});
