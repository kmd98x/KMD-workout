// Olympic lifts and kettlebell ballistics.
import { def, mus, feet, balanceX, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG, cross, dot, len } from "./lib.js";
import { holdLoad, hangWorld, clearOfLegs } from "./hold.js";
import { repDown, repUp, rep, keys, smooth, frameYX, frameXY, rotv, wave } from "../engine/core.js";
import { barbell, box, cyl, ell, dumbbell, plate, kettlebell, floorMat } from "../engine/equip.js";
import { slug } from "./legs.js";

/**
 * Generic barbell lift driven by parameters:
 *  y: pelvis height, lean: trunk lean, heel: heel lift (deg), hands: 0 hang → 1 front rack → 2 overhead,
 *  split: 0..1 split stance (jerk), grip: half grip width.
 */
function lift(B, p) {
  const tr = { pos: [0, p.y, 0], pitch: p.lean, lumbar: [-3, 0, 0], neck: [-p.lean * 0.5 + (p.neck || 0), 0, 0], scapL: [p.shrug || 0, 0], scapR: [p.shrug || 0, 0] };
  const target = p.hands <= 1 ? mix(0.09, 0.06, p.hands) : 0.05;
  balanceX(B, tr, (B) => (p.hands < 0.5 ? B.shoulder("L") : B.pt("thorax", [0.05, 0.25, 0])), target);
  if (p.split) {
    const k = p.split;
    B.stand("L", [mix(0.02, 0.38, k), p.air || 0, 0.13], toeDir("L", 8), [1, 0, 0.2], 0);
    B.stand("R", [mix(0.02, -0.45, k), p.air || 0, -0.13], toeDir("R", 6), [1, -0.4, -0.1], mix(0, 50, k), k > 0.05 ? "ball" : "flat");
  } else feet(B, { x: 0.02, w: mix(0.13, 0.17, p.wide || 0), out: mix(8, 20, p.wide || 0), y: p.air || 0, pitch: p.heel || 0, anchor: p.heel > 0 ? "ball" : "flat" });
  const w = p.grip ?? 0.26;
  // hand targets
  const shM = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const hangY = B.shoulder("L")[1] - Math.sqrt(ARM * ARM * 0.985 - Math.max(0, w - DIM.shW) ** 2);
  let hang = clearOfLegs(B, [shM[0] + 0.02, hangY + (p.pull || 0), 0], "L", 0.02);
  if (p.pull) hang[0] = Math.max(hang[0], B.pt("thorax", [0.16, 0, 0])[0]);
  const rack = B.pt("thorax", [0.14, 0.275, 0]);
  const over = add(shM, [-0.02, Math.sqrt(ARM * ARM * 0.975 - Math.max(0, w - DIM.shW) ** 2), 0]);
  let bar;
  if (p.hands <= 1) {
    // path out and up around the chest
    const u = p.hands;
    bar = lerp(hang, rack, u);
    bar[0] += Math.sin(Math.PI * u) * 0.06;
  } else bar = lerp(rack, over, p.hands - 1);
  if (p.overheadOnly) bar = lerp(hang, over, p.hands / 2), bar[0] += Math.sin(Math.PI * p.hands / 2) * 0.08;
  const poleFor = (sd) => {
    const h = p.hands;
    if (p.overheadOnly) return add(B.dir("thorax", [-0.5, mix(0.3, -1, h / 2), 0]), [0, 0, sg(sd) * 0.8]);
    if (h <= 1) return add(B.dir("thorax", [mix(-1, 1, h), mix(0.3, -0.1, h), 0]), [0, 0, sg(sd) * 0.4]);
    return add(B.dir("thorax", [mix(1, -0.3, h - 1), mix(-0.1, -1, h - 1), 0]), [0, 0, sg(sd) * 0.6]);
  };
  for (const sd of SIDES) B.arm(sd, add(bar, [0, 0, sg(sd) * w]), poleFor(sd));
  return [...barbell(bar), ...floorMat([0.0, 0, 0], 1.6, 1.4)];
}
/** Hip height that puts the hanging bar at height h for a given lean. */
function yFor(B, h, lean, w = 0.26) {
  B.trunk({ pos: [0, 0.6, 0], pitch: lean });
  const handY = B.shoulder("L")[1] - Math.sqrt(ARM * ARM * 0.985 - Math.max(0, w - DIM.shW) ** 2);
  return Math.min(STAND - 0.01, 0.6 + (h - handY));
}
function key(t, ks) { return keys(t, ks); }

function clean(B, t, o = {}) {
  const deep = o.power ? 0.7 : 0.52;
  const start = o.hang ? 0.62 : 0.225; // bar height at the start
  const w = 0.26;
  // phases
  const ph = (a, b) => smooth(a, b, t);
  const pull = key(t, [[0, 0], [0.08, 0], [0.3, 1]]); // bar from start to hip
  const ext = ph(0.28, 0.36) * (1 - ph(0.38, 0.44)); // triple extension
  const catchK = ph(0.36, 0.46); // hands to rack
  const squat = key(t, [[0, 0], [0.38, 0], [0.47, 1], [0.55, 1], [0.7, 0], [1, 0]]);
  const lower = ph(0.76, 0.86); // rack → hang
  const down = key(t, [[0, 0], [0.86, 0], [1, 1]]); // hang → start
  let y, lean, hands;
  if (t < 0.36) {
    const h = mix(start, 0.82, pull);
    lean = mix(o.hang ? 22 : 55, -4, pull) - ext * 8;
    y = yFor(B, h, lean, w);
    hands = 0;
  } else if (t < 0.76) {
    lean = mix(-6, 18, squat * (o.power ? 0.6 : 1));
    y = mix(STAND - 0.01, deep, squat);
    hands = catchK;
  } else {
    hands = 1 - lower;
    const h = mix(0.82, start, down);
    lean = mix(0, o.hang ? 22 : 55, down);
    y = t < 0.86 ? STAND - 0.01 : yFor(B, h, lean, w);
  }
  return lift(B, { y, lean, hands, heel: ext * 28, shrug: ext * 0.05, wide: Math.max(squat, catchK * (1 - lower)) * 0.8, grip: w, air: o.power ? 0 : 0 });
}
const CLEANS = [
  ["Clean", "Clean", {}],
  ["Power Clean", "Power clean", { power: true }],
  ["Hang Clean", "Hang clean", { hang: true }],
];
for (const [title, nl, o] of CLEANS) def({ id: slug(title), title, nl, group: "Olympisch", muscles: mus("glutes,quadriceps,hamstrings,traps|upper_back,shoulders_front,calves"), equipment: "Stang", cam: { az: 32, el: 6 }, dur: 3.6, pose: (t, B) => clean(B, t, o) });

function snatch(B, t, o = {}) {
  const deep = o.power ? 0.7 : 0.5;
  const start = o.hang ? 0.6 : 0.225;
  const w = 0.55;
  const ph = (a, b) => smooth(a, b, t);
  const pull = keys(t, [[0, 0], [0.08, 0], [0.3, 1]]);
  const ext = ph(0.28, 0.36) * (1 - ph(0.38, 0.44));
  const up = ph(0.34, 0.46);
  const squat = keys(t, [[0, 0], [0.38, 0], [0.47, 1], [0.55, 1], [0.7, 0], [1, 0]]);
  const lower = ph(0.76, 0.88);
  const down = keys(t, [[0, 0], [0.88, 0], [1, 1]]);
  let y, lean, hands;
  if (t < 0.36) { const h = mix(start, 0.72, pull); lean = mix(o.hang ? 24 : 58, -4, pull) - ext * 8; y = yFor(B, h, lean, w); hands = 0; }
  else if (t < 0.76) { lean = mix(-4, 20, squat * (o.power ? 0.6 : 1)); y = mix(STAND - 0.01, deep, squat); hands = 2 * up; }
  else { hands = 2 * (1 - lower); const h = mix(0.72, start, down); lean = mix(0, o.hang ? 24 : 58, down); y = t < 0.88 ? STAND - 0.01 : yFor(B, h, lean, w); }
  return lift(B, { y, lean, hands, overheadOnly: true, heel: ext * 28, shrug: ext * 0.05, wide: squat * 0.9, grip: w });
}
const SN = [["Snatch", "Snatch", {}], ["Power Snatch", "Power snatch", { power: true }], ["Hang Snatch", "Hang snatch", { hang: true }]];
for (const [title, nl, o] of SN) def({ id: slug(title), title, nl, group: "Olympisch", muscles: mus("glutes,quadriceps,hamstrings,shoulders_front,traps|upper_back,triceps,calves"), equipment: "Stang", cam: { az: 32, el: 6 }, dur: 3.6, pose: (t, B) => snatch(B, t, o) });

function jerkFromRack(B, t, split, press) {
  // t: 0..1 within the jerk: dip, drive, catch (split or power), recover, lower to rack
  const dip = keys(t, [[0, 0], [0.12, 1], [0.2, 0], [1, 0]]);
  const hands = keys(t, [[0, 1], [0.18, 1], [0.32, 2], [0.75, 2], [0.95, 1], [1, 1]]);
  const sp = split ? keys(t, [[0, 0], [0.22, 0], [0.32, 1], [0.5, 1], [0.66, 0], [1, 0]]) : 0;
  const heel = keys(t, [[0, 0], [0.16, 0], [0.21, 25], [0.26, 0], [1, 0]]);
  const y = STAND - 0.01 - dip * 0.13 - sp * 0.18;
  return lift(B, { y, lean: 2, hands: press ? keys(t, [[0, 1], [0.15, 1], [0.45, 2], [0.75, 2], [0.95, 1], [1, 1]]) : hands, split: sp, heel: split ? 0 : heel, grip: 0.27 });
}
def({ id: "split-jerk", title: "Split Jerk", nl: "Split jerk", group: "Olympisch", muscles: mus("shoulders_front,triceps,quadriceps|glutes,traps,abs"), equipment: "Stang", cam: { az: 25, el: 6 }, dur: 3, pose: (t, B) => jerkFromRack(B, t, true, false) });
def({
  id: "clean-and-jerk", title: "Clean and Jerk", nl: "Clean & jerk", group: "Olympisch", muscles: mus("glutes,quadriceps,shoulders_front|hamstrings,traps,triceps"), equipment: "Stang", cam: { az: 28, el: 6 }, dur: 6, aliases: ["Clean & Jerk"],
  pose(t, B) {
    if (t < 0.5) { const u = t / 0.5; return clean(B, Math.min(0.72, u * 0.72), {}); }
    if (t < 0.85) return jerkFromRack(B, (t - 0.5) / 0.35, true, false);
    const u = (t - 0.85) / 0.15;
    return clean(B, 0.76 + u * 0.24, {});
  },
});
def({
  id: "clean-and-press", title: "Clean and Press", nl: "Clean & press", group: "Olympisch", muscles: mus("glutes,quadriceps,shoulders_front|hamstrings,traps,triceps"), equipment: "Stang", cam: { az: 28, el: 6 }, dur: 5.6,
  pose(t, B) {
    if (t < 0.45) return clean(B, Math.min(0.72, (t / 0.45) * 0.72), { power: true });
    if (t < 0.85) return jerkFromRack(B, (t - 0.45) / 0.4, false, true);
    return clean(B, 0.76 + ((t - 0.85) / 0.15) * 0.24, { power: true });
  },
});
def({
  id: "clean-pull", title: "Clean Pull", nl: "Clean pull", group: "Olympisch", muscles: mus("glutes,hamstrings,traps|quadriceps,lower_back,calves"), equipment: "Stang", cam: { az: 32, el: 6 }, dur: 2.8,
  pose(t, B) {
    const pull = keys(t, [[0, 0], [0.08, 0], [0.38, 1], [0.48, 1], [1, 0]]);
    const ext = smooth(0.3, 0.4, t) * (1 - smooth(0.45, 0.55, t));
    const lean = mix(55, -4, pull) - ext * 6;
    const y = yFor(B, mix(0.225, 0.82, pull), lean);
    return lift(B, { y, lean, hands: 0, heel: ext * 30, shrug: ext * 0.06 });
  },
});
def({
  id: "deadlift-high-pull", title: "Deadlift High Pull", nl: "Deadlift high pull", group: "Olympisch", muscles: mus("traps,shoulders_side,glutes|hamstrings,upper_back,biceps"), equipment: "Stang", cam: { az: 32, el: 6 }, dur: 3,
  pose(t, B) {
    const pull = keys(t, [[0, 0], [0.08, 0], [0.34, 1], [1, 1]]);
    const hp = keys(t, [[0, 0], [0.3, 0], [0.45, 1], [0.55, 1], [0.7, 0], [1, 0]]);
    const back = keys(t, [[0, 0], [0.7, 0], [1, 1]]);
    const pp = Math.min(pull, 1 - back);
    const lean = mix(55, -2, pp);
    const y = yFor(B, mix(0.225, 0.82, pp), lean);
    const P = lift(B, { y, lean, hands: 0, heel: hp * 20, shrug: hp * 0.05, pull: hp * 0.5, grip: 0.18 });
    // high pull: elbows up and out
    const c = lerp(B.hand("L"), B.hand("R"), 0.5);
    for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.18]), add(B.dir("thorax", [mix(-1, -0.3, hp), mix(0.3, 1, hp), 0]), [0, 0, sg(sd) * 1]));
    return P;
  },
});
def({
  id: "jump-shrug", title: "Jump Shrug", nl: "Jump shrug", group: "Trapezius", muscles: mus("traps,calves|glutes,quadriceps"), equipment: "Stang", cam: { az: 32, el: 6 }, dur: 2,
  pose(t, B) {
    const dip = keys(t, [[0, 0], [0.15, 0], [0.32, 1], [0.42, 0], [1, 0]]);
    const air = smooth(0.4, 0.48, t) * (1 - smooth(0.56, 0.64, t));
    const lean = mix(4, 26, dip);
    const y = yFor(B, mix(0.75, 0.6, dip), lean) + air * 0.08;
    return lift(B, { y, lean, hands: 0, heel: air * 35 + smooth(0.36, 0.42, t) * 25 * (1 - air), shrug: smooth(0.38, 0.46, t) * (1 - smooth(0.6, 0.7, t)) * 0.07, air: air * 0.08 });
  },
});
def({
  id: "press-under", title: "Press Under", nl: "Press under", group: "Olympisch", muscles: mus("shoulders_front,triceps,quadriceps|traps,abs"), equipment: "Stang", cam: { az: 32, el: 6 }, dur: 3.2,
  pose(t, B) {
    const sq = keys(t, [[0, 0], [0.1, 0], [0.4, 1], [0.6, 1], [0.9, 0], [1, 0]]);
    const y = mix(STAND - 0.01, 0.52, sq);
    const lean = mix(2, 20, sq);
    // bar starts on the back, fixed in height while the body presses itself under
    const P = lift(B, { y, lean, hands: 2, overheadOnly: false, wide: sq, grip: 0.55 });
    return P;
  },
});

function dbSnatch(B, t, kb) {
  // single-arm: from between the feet to overhead in one pull
  const pull = keys(t, [[0, 0], [0.08, 0], [0.4, 1], [0.6, 1], [0.9, 0], [1, 0]]);
  const lean = mix(48, -2, pull);
  const y = mix(0.7, STAND - 0.01, pull) - smooth(0.36, 0.44, t) * (1 - smooth(0.5, 0.58, t)) * 0.1;
  const tr = { pos: [0, y, 0], pitch: lean, neck: [-lean * 0.5, 0, 0] };
  balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.55), 0.04);
  feet(B, { x: 0.02, w: 0.18, out: 15 });
  const sh = B.shoulder("L");
  const low = [B.shoulder("L")[0] + 0.04, 0.12, 0.04];
  const top = add(sh, [-0.02, ARM * 0.97, 0.03]);
  const h = keys(t, [[0, 0], [0.08, 0], [0.5, 1], [0.66, 1], [0.92, 0], [1, 0]]);
  const g = lerp(low, top, h);
  g[0] += Math.sin(Math.PI * h) * 0.12;
  B.arm("L", g, add(B.dir("thorax", [mix(-1, -0.3, h), mix(0.5, -1, h), 0]), [0, 0, 0.8]));
  B.arm("R", B.pt("pelvis", [0.1, -0.05, -0.2]), [-0.3, -1, -0.5]);
  return [...(kb ? kettlebell(g, mix(1, -1, h) > 0 ? [0, 1, 0] : [0.3, 1, 0], [1, 0, 0]) : dumbbell(g, [1, 0, 0]))];
}
def({ id: "dumbbell-snatch", title: "Dumbbell Snatch", nl: "Dumbbell snatch", group: "Olympisch", muscles: mus("glutes,shoulders_front,traps|hamstrings,quadriceps,triceps"), equipment: "Dumbbell", cam: { az: 32, el: 6 }, dur: 2.6, pose: (t, B) => dbSnatch(B, t, false) });
def({
  id: "kettlebell-snatch", title: "Kettlebell Snatch", nl: "Kettlebell snatch", group: "Olympisch", muscles: mus("glutes,shoulders_front,hamstrings|traps,abs,forearms"), equipment: "Kettlebell", cam: { az: 28, el: 6 }, dur: 2.4,
  pose(t, B) {
    const hg = keys(t, [[0, 0], [0.12, 1], [0.24, 1], [0.42, 0], [0.7, 0], [0.86, 1], [1, 0]]);
    const lean = mix(-2, 55, hg);
    const tr = { pos: [0, mix(STAND - 0.01, 0.76, hg), 0], pitch: lean, neck: [-lean * 0.5, 0, 0] };
    balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.55), 0.02);
    feet(B, { x: 0.02, w: 0.2, out: 16 });
    const sh = B.shoulder("L");
    const a = keys(t, [[0, 178], [0.1, 40], [0.22, -28], [0.34, 40], [0.48, 178], [0.62, 178], [0.74, 40], [0.86, -28], [1, 178]]);
    const d = [Math.sin(rad(a)), -Math.cos(rad(a)), 0.04];
    const g = add(sh, mul(norm(d), ARM * 0.96));
    B.arm("L", g, [-d[1], d[0], 0.8]);
    B.arm("R", B.pt("pelvis", [0.1, -0.05, -0.2]), [-0.3, -1, -0.5]);
    return kettlebell(g, a > 120 ? [-0.3, 1, 0] : mul(norm(d), -1), [0, 0, 1]);
  },
});
def({
  id: "kettlebell-clean", title: "Kettlebell Clean", nl: "Kettlebell clean", group: "Olympisch", muscles: mus("glutes,hamstrings|forearms,shoulders_front,traps"), equipment: "Kettlebell", cam: { az: 28, el: 6 }, dur: 2.4,
  pose(t, B) {
    const hg = keys(t, [[0, 0], [0.15, 1], [0.25, 1], [0.45, 0], [0.7, 0], [0.88, 1], [1, 0]]);
    const lean = mix(-2, 55, hg);
    const tr = { pos: [0, mix(STAND - 0.01, 0.76, hg), 0], pitch: lean, neck: [-lean * 0.5, 0, 0] };
    balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.55), 0.02);
    feet(B, { x: 0.02, w: 0.2, out: 16 });
    const rack = B.pt("thorax", [0.17, 0.26, 0.1]);
    const sh = B.shoulder("L");
    const a = keys(t, [[0, 30], [0.12, -15], [0.24, -28], [0.4, 30], [0.7, 30], [0.86, -28], [1, 30]]);
    const d = norm([Math.sin(rad(a)), -Math.cos(rad(a)), 0.04]);
    const swing = add(sh, mul(d, ARM * 0.96));
    const r = keys(t, [[0, 1], [0.08, 0], [0.38, 0], [0.5, 1], [0.66, 1], [0.76, 0], [0.9, 0], [1, 1]]);
    const g = lerp(swing, rack, r);
    B.arm("L", g, add(B.dir("thorax", [mix(-1, 0.4, r), mix(0.3, -1, r), 0]), [0, 0, 0.5]));
    B.arm("R", B.pt("pelvis", [0.1, -0.05, -0.2]), [-0.3, -1, -0.5]);
    return kettlebell(g, r > 0.5 ? [0.9, 0.4, 0] : mul(d, -1), [0, 0, 1]);
  },
});
def({
  id: "kettlebell-high-pull", title: "Kettlebell High Pull", nl: "Kettlebell high pull", group: "Olympisch", muscles: mus("traps,shoulders_side,glutes|hamstrings,upper_back"), equipment: "Kettlebell", cam: { az: 28, el: 6 }, dur: 2.4,
  pose(t, B) {
    const hg = keys(t, [[0, 0.6], [0.2, 1], [0.3, 1], [0.48, 0], [0.62, 0], [1, 0.6]]);
    const lean = mix(-2, 58, hg);
    const tr = { pos: [0, mix(STAND - 0.01, 0.76, hg), 0], pitch: lean, neck: [-lean * 0.5, 0, 0] };
    balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.55), 0.02);
    feet(B, { x: 0.02, w: 0.24, out: 18 });
    const hp = smooth(0.4, 0.55, t) * (1 - smooth(0.65, 0.85, t));
    const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
    const low = add(sh, [0.02, -ARM * 0.96, 0]);
    const lowC = clearOfLegs(B, low, "L", 0.04);
    const high = B.pt("thorax", [0.2, 0.25, 0]);
    const g = lerp(hg > 0.5 ? add(low, [-0.12 * hg, 0, 0]) : lowC, high, hp);
    for (const sd of SIDES) B.arm(sd, add(g, [0, 0, sg(sd) * 0.04]), add(B.dir("thorax", [mix(-1, -0.2, hp), mix(0.2, 1, hp), 0]), [0, 0, sg(sd) * 1]));
    return kettlebell(g, [0, 1, 0], [0, 0, 1]);
  },
});

def({
  id: "ball-slams", title: "Ball Slams", nl: "Ball slams", group: "Cardio", muscles: mus("lats,abs,shoulders_front|glutes,triceps"), equipment: "Medicijnbal", cam: { az: 30, el: 6 }, dur: 2.2, aliases: ["Medicine Ball Slam"],
  pose(t, B) {
    const up = keys(t, [[0, 0], [0.12, 0], [0.3, 1], [0.36, 1], [0.5, 0], [1, 0]]);
    const squat = keys(t, [[0, 0.7], [0.12, 0.2], [0.3, 0], [0.4, 0.2], [0.55, 1], [0.7, 1], [0.85, 0.8], [1, 0.7]]);
    const lean = mix(4, 45, squat);
    const tr = { pos: [0, mix(STAND - 0.01, 0.62, squat), 0], pitch: lean - up * 6, neck: [-lean * 0.5, 0, 0] };
    balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0.1, 0.25, 0]), 0.55), 0.04);
    feet(B, { x: 0.03, w: 0.18, out: 14, pitch: up * 18, anchor: up > 0.05 ? "ball" : "flat" });
    const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
    const over = add(sh, [0.05, ARM * 0.9, 0]);
    const floorBall = [0.55, 0.14, 0];
    let ball, held;
    if (t < 0.45) { ball = lerp(add(sh, [0.45, -0.45, 0]), over, up); if (t < 0.12) ball = lerp(floorBall, add(sh, [0.45, -0.45, 0]), smooth(0, 0.12, t)); held = true; }
    else if (t < 0.56) { ball = lerp(over, floorBall, smooth(0.45, 0.53, t)); held = t < 0.5; }
    else if (t < 0.85) { ball = add(floorBall, [0, Math.max(0, Math.sin(Math.PI * (t - 0.56) / 0.29)) * 0.12, 0]); held = t > 0.78; }
    else { ball = floorBall; held = true; }
    const handsAt = held ? ball : lerp(over, add(sh, [0.5, -0.4, 0]), smooth(0.48, 0.6, t));
    for (const sd of SIDES) B.arm(sd, add(handsAt, [-0.03, 0.02, sg(sd) * 0.13]), [-0.3, -1, sg(sd) * 0.8]);
    return [ell(ball, 0.14, "ball", undefined, 0)];
  },
});

def({
  id: "kettlebell-turkish-get-up", title: "Kettlebell Turkish Get Up", nl: "Turkish get-up (kettlebell)", group: "Hele lichaam", muscles: mus("shoulders_front,abs,glutes|obliques,quadriceps,triceps"), equipment: "Kettlebell", cam: { az: 40, el: 14 }, dur: 8,
  pose(t, B) {
    // keyframes: lying → elbow → hand → hips up → kneel → stand and back
    const u = t < 0.5 ? t * 2 : 2 - t * 2;
    const k = (ks) => keys(u, ks);
    const pitch = k([[0, -90], [0.15, -62], [0.28, -38], [0.42, -30], [0.58, 10], [0.75, 0], [1, 0]]);
    const pos = k([[0, [0, 0.115, 0]], [0.15, [0.04, 0.22, 0]], [0.28, [0.08, 0.34, 0]], [0.42, [0.1, 0.42, 0]], [0.58, [0.02, 0.5, 0]], [0.75, [0.05, 0.56, 0]], [1, [0.1, STAND - 0.01, 0]]]);
    const roll = k([[0, 0], [0.15, -10], [0.28, -15], [0.42, -10], [0.58, 0], [1, 0]]);
    B.trunk({ pos, pitch, roll, neck: [k([[0, 10], [0.4, 0], [0.6, -10], [1, -10]]), 0, 0] });
    // legs
    const kneel = k([[0, 0], [0.42, 0], [0.58, 1], [0.75, 1], [1, 0]]);
    if (u < 0.45) {
      B.stand("L", [0.55, 0, 0.12], toeDir("L", 8), [0.2, 1, 0.2]);
      B.legFK("R", norm([1, -0.05 + 0.4 * smooth(0.28, 0.42, u), -0.15]), 4, [0, -1, 0], null, 0);
      if (u > 0.3) B.stand("R", [mix(0.6, 0.2, smooth(0.3, 0.45, u)), 0, -0.18], toeDir("R", 8), [0.2, 1, -0.2]);
    } else if (u < 0.8) {
      B.stand("L", [0.45, 0, 0.12], toeDir("L", 8), [1, 0, 0.2]);
      const hip = B.hip("R");
      B.leg("R", [hip[0] - 0.4, 0.05, -0.12], [0.2, -1, 0], { f: [-1, 0, 0], u: [0, -1, 0] });
    } else {
      B.stand("L", [mix(0.45, 0.12, smooth(0.8, 1, u)), 0, 0.12], toeDir("L", 8), [1, 0, 0.2]);
      B.stand("R", [mix(-0.35, 0.08, smooth(0.8, 1, u)), 0, -0.12], toeDir("R", 8), [1, -0.4, -0.1], mix(50, 0, smooth(0.8, 1, u)), "ball");
    }
    // KB arm (L) straight up toward the ceiling throughout
    const sh = B.shoulder("L");
    const g = add(sh, [0.0, ARM * 0.96, 0.02]);
    B.arm("L", g, [-0.3, 0, 1]);
    // support arm (R)
    const supp = k([[0, 0], [0.15, 1], [0.5, 1], [0.58, 0], [1, 0]]);
    const shR = B.shoulder("R");
    if (supp > 0.01 && u < 0.58) B.arm("R", [shR[0] - 0.1, 0.035, -0.35], [0, 1, -1], [0, 1, 0]);
    else B.hang("R", 0.02, 0.06, 12);
    return [...kettlebell(g, [0.3, 1, 0], [0, 0, 1]), ...floorMat([0.1, 0, -0.05], 2.0, 0.9)];
  },
});
