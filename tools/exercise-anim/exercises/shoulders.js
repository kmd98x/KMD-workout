// Overhead presses, raises, shrugs, face pulls.
import { def, mus, feet, balanceX, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG, cross, dot, len } from "./lib.js";
import { holdLoad, hangWorld } from "./hold.js";
import { repDown, repUp, rep, keys, smooth, frameYX, frameXY, rotv, wave } from "../engine/core.js";
import { barbell, bench, adjBench, box, cyl, ell, dumbbell, smithRails, plate, cableTower, cable, dHandle, band, kettlebell, ropeHandle, straightHandle } from "../engine/equip.js";
import { slug } from "./legs.js";
import { lie } from "./chest.js";

const OHP = "shoulders_front,shoulders_side|triceps,traps,upper_back";
const standTall = (B, o = {}) => { B.trunk({ pos: [o.x ?? 0, STAND - 0.01, 0], pitch: o.lean ?? 0, lumbar: [o.lumbar ?? 0, 0, 0], neck: [o.neck ?? 0, 0, 0], scapL: o.scap || [0, 0], scapR: o.scap || [0, 0] }); feet(B, { x: 0.03, w: o.w ?? 0.13, out: 8 }); };
export function seat(B, o = {}) {
  B.trunk({ pos: [0, 0.6, 0], pitch: o.lean ?? -4, neck: [o.neck ?? 0, 0, 0], scapL: o.scap || [0, 0], scapR: o.scap || [0, 0] });
  for (const sd of SIDES) B.stand(sd, [0.42, 0, sg(sd) * 0.2], toeDir(sd, 12), [1, 0.3, sg(sd) * 0.3]);
  if (o.noBack) return [box([0.0, 0.5, 0], [0.42, 0.08, 0.38], "pad", undefined, 0.025, 1), cyl([0, 0, 0], [0, 0.46, 0], 0.035, 0.035, "frame"), box([0, 0.02, 0], [0.5, 0.04, 0.4], "machine")];
  return [box([0.0, 0.5, 0], [0.42, 0.08, 0.4], "pad", undefined, 0.025, 1), box(B.pt("thorax", [-0.15, 0.14, 0]), [0.08, 0.72, 0.34], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03, 1), cyl([-0.05, 0, 0], [-0.05, 0.46, 0], 0.035, 0.035, "frame"), cyl([-0.3, 0, 0], [-0.25, 0.9, 0], 0.03, 0.03, "frame"), box([-0.05, 0.02, 0], [0.7, 0.04, 0.45], "machine")];
}

function barPress(B, s, o = {}) {
  // s 0 = bar at the collarbones, 1 = locked out overhead
  const rack = B.pt("thorax", [0.14, 0.275, 0]);
  const shM = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const top = add(shM, [-0.02, Math.sqrt(ARM * ARM * 0.975 - (0.26 - DIM.shW) ** 2), 0]);
  const mid = [rack[0] + 0.02, mix(rack[1], top[1], 0.5), 0];
  const bar = s < 0.5 ? lerp(rack, mid, s / 0.5) : lerp(mid, top, (s - 0.5) / 0.5);
  for (const sd of SIDES) B.arm(sd, add(bar, [0, 0, sg(sd) * 0.26]), add(B.dir("thorax", [mix(1, -0.2, s), mix(-0.3, -1, s), 0]), [0, 0, sg(sd) * 0.6]));
  return barbell(bar);
}
function dbPress(B, s, o = {}) {
  const P = [];
  for (const sd of SIDES) {
    const sh = B.shoulder(sd);
    const low = add(B.pt("thorax", [o.arnold ? 0.16 : 0.04, 0.3, sg(sd) * (o.arnold ? 0.12 : 0.24)]), [0, 0, 0]);
    const hi = add(sh, [-0.01, ARM * 0.96, sg(sd) * 0.03]);
    let g, pole;
    if (o.arnold) {
      const r = smooth(0, 0.6, s);
      const midP = add(B.pt("thorax", [0.08, 0.36, sg(sd) * 0.25]), [0, 0, 0]);
      g = s < 0.5 ? lerp(low, midP, s / 0.5) : lerp(midP, hi, (s - 0.5) / 0.5);
      pole = norm(add(mul(B.dir("thorax", [1, -0.6, 0]), 1 - r), mul(B.dir("thorax", [0, -0.6, sg(sd)]), r)));
    } else { g = lerp(low, hi, s); pole = B.dir("thorax", [-0.1, -0.5, sg(sd)]); }
    if (o.single && sd === "R") { B.hang("R", 0.02, 0.05, 10); continue; }
    B.arm(sd, g, pole);
    P.push(...(o.kb ? kettlebell(g, B.dir("thorax", [mix(0.6, 0.15, s), 1, 0]), [0, 0, 1]) : dumbbell(g, o.arnold ? lerp(B.dir("thorax", [1, 0, 0]), [0, 0, 1], smooth(0, 0.7, s)) : [0, 0, 1])));
  }
  return P;
}
const PRESS = [
  ["Overhead Press (Barbell)", "Overhead press (stang)", "bb", "stand", ["Shoulder Press", "Military Press", "OHP", "Barbell Overhead Press"]],
  ["Standing Military Press (Barbell)", "Military press (staand)", "bb", "stand-narrow", []],
  ["Seated Overhead Press (Barbell)", "Overhead press zittend (stang)", "bb", "seat", []],
  ["Overhead Press (Smith Machine)", "Overhead press (smithmachine)", "smith", "seat", ["Smith Machine Shoulder Press"]],
  ["Overhead Press (Dumbbell)", "Overhead press (dumbbells)", "db", "stand", ["Dumbbell Standing Shoulder Press", "Standing Dumbbell Press"]],
  ["Shoulder Press (Dumbbell)", "Shoulder press (dumbbells)", "db", "seat", ["Dumbbell Seated Shoulder Press", "Seated Dumbbell Press"]],
  ["Seated Overhead Press (Dumbbell)", "Overhead press zittend (dumbbells)", "db", "seat-noback", []],
  ["Arnold Press (Dumbbell)", "Arnold press", "arnold", "seat", ["Arnold Press"]],
  ["Kettlebell Shoulder Press", "Shoulder press (kettlebell)", "kb", "stand", []],
];
for (const [title, nl, load, pos, aliases] of PRESS) {
  def({
    id: slug(title), title, nl, group: "Schouders", muscles: mus(OHP), equipment: { bb: "Stang", smith: "Smithmachine", db: "Dumbbell", arnold: "Dumbbell", kb: "Kettlebell" }[load], cam: { az: 35, el: 6 }, aliases,
    pose(t, B) {
      const s = repUp(t);
      let P = [];
      const neckBack = load === "bb" || load === "smith" ? -12 * Math.sin(Math.PI * Math.min(1, s * 1.6)) : 0;
      if (pos.startsWith("stand")) standTall(B, { w: pos === "stand-narrow" ? 0.08 : 0.13, lumbar: -3 * s, neck: neckBack });
      else P = seat(B, { noBack: pos === "seat-noback", lean: pos === "seat-noback" ? 0 : -6, neck: neckBack });
      if (load === "bb" || load === "smith") { P.push(...barPress(B, s)); if (load === "smith") P.push(...smithRails(B.pt("thorax", [0.1, 0.3, 0])[0])); }
      else P.push(...dbPress(B, s, { arnold: load === "arnold", kb: load === "kb" }));
      return P;
    },
  });
}
function machinePress(B, s, plates) {
  const P = seat(B, { lean: -10 });
  for (const sd of SIDES) {
    const sh = B.shoulder(sd);
    const g = lerp(add(B.pt("thorax", [0.08, 0.3, sg(sd) * 0.27]), [0, 0, 0]), add(sh, [0.06, ARM * 0.92, sg(sd) * 0.08]), s);
    B.arm(sd, g, B.dir("thorax", [0.2, -0.5, sg(sd)]), [1, 0, 0]);
    P.push(cyl(add(g, [-0.05, 0, 0]), add(g, [0.07, 0, 0]), 0.018, 0.018, "steel"), cyl(add(g, [-0.05, 0, 0]), [-0.45, 1.3, sg(sd) * 0.3], 0.025, 0.025, "frame"));
    if (plates) P.push(cyl(add(g, [0.02, -0.1, sg(sd) * 0.04]), add(g, [0.02, -0.1, sg(sd) * 0.12]), 0.17, 0.17, "rubber"));
  }
  P.push(box([-0.5, 0.75, 0], [0.12, 1.5, 0.7], "machine"));
  return P;
}
def({ id: "seated-shoulder-press-machine", title: "Seated Shoulder Press (Machine)", nl: "Shoulder press (machine)", group: "Schouders", muscles: mus(OHP), equipment: "Machine", cam: { az: 35, el: 6 }, aliases: ["Machine Shoulder Press"], pose: (t, B) => machinePress(B, repUp(t), false) });
def({ id: "shoulder-press-machine-plates", title: "Shoulder Press (Machine Plates)", nl: "Shoulder press (machine met schijven)", group: "Schouders", muscles: mus(OHP), equipment: "Machine", cam: { az: 35, el: 6 }, pose: (t, B) => machinePress(B, repUp(t), true) });

def({
  id: "push-press", title: "Push Press", nl: "Push press", group: "Schouders", muscles: mus("shoulders_front,triceps|quadriceps,glutes,shoulders_side,traps"), equipment: "Stang", cam: { az: 35, el: 6 }, dur: 2.4,
  pose(t, B) {
    const dip = keys(t, [[0, 0], [0.12, 0], [0.3, 1], [0.38, 0], [1, 0]]);
    const s = keys(t, [[0, 0], [0.32, 0], [0.5, 1], [0.68, 1], [0.92, 0], [1, 0]]);
    B.trunk({ pos: [0, mix(STAND - 0.01, STAND - 0.14, dip) + 0.02 * smooth(0.3, 0.38, t) * (1 - smooth(0.38, 0.46, t)), 0], pitch: 2 * dip, neck: [-10 * Math.sin(Math.PI * Math.min(1, s * 1.6)), 0, 0] });
    feet(B, { x: 0.03, w: 0.14, out: 10, pitch: 18 * smooth(0.3, 0.36, t) * (1 - smooth(0.38, 0.44, t)), anchor: "ball" });
    return barPress(B, s);
  },
});
def({
  id: "single-arm-landmine-press-barbell", title: "Single Arm Landmine Press (Barbell)", nl: "Landmine press (één arm)", group: "Schouders", muscles: mus("shoulders_front,chest|triceps,abs"), equipment: "Stang", cam: { az: 40, el: 8 },
  aliases: ["Landmine Press"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, STAND - 0.03, 0], pitch: 8, neck: [-4, 0, 0] });
    B.stand("L", [0.18, 0, 0.11], toeDir("L", 6), [1, 0, 0.15]);
    B.stand("R", [-0.2, 0, -0.11], toeDir("R", 6), [1, 0, -0.1], 25, "ball");
    const sh = B.shoulder("L");
    const low = B.pt("thorax", [0.2, 0.25, 0.14]);
    const hi = add(sh, mul(norm([0.75, 0.66, -0.15]), ARM * 0.95));
    const g = lerp(low, hi, s);
    B.arm("L", g, [-0.2, -1, 0.5]);
    B.arm("R", B.pt("pelvis", [0.02, 0.1, -0.17]), [-1, 0, -1]);
    const piv = [1.85, 0.04, 0];
    const d = norm(sub(g, piv));
    return [cyl(piv, add(g, mul(d, 0.2)), 0.015, 0.015, "steel"), cyl(add(g, mul(d, -0.22)), add(g, mul(d, -0.18)), 0.2, 0.2, "rubber"), box(piv, [0.2, 0.08, 0.2], "frame")];
  },
});

// ---------- raises ----------
function raise(B, s, o) {
  const P = [];
  const kind = o.kind; // lateral | front
  for (const sd of SIDES) {
    if (o.single && sd === "R") { B.arm("R", [0.65, 1.05, -0.28], [-0.3, -1, -1]); continue; }
    let a = mix(o.a0 ?? 8, o.a1 ?? 88, s);
    if (o.alternate) a = mix(8, 88, sd === "L" ? smooth(0, 0.5, s * 2 > 1 ? 1 : s * 2) * (1 - 0) : 0);
    const T = (v) => B.dir("thorax", v);
    const down = T([0, -1, 0]);
    const side = kind === "lateral" ? norm(add(T([0, 0, sg(sd)]), T([0.18, 0, 0]))) : norm(add(T([1, 0, 0]), T([0, 0, sg(sd) * 0.12])));
    const d = norm(add(mul(down, Math.cos(rad(a))), mul(side, Math.sin(rad(a)))));
    B.armFK(sd, d, o.bend ?? 14, kind === "lateral" ? T([0.6, 0.5, 0]) : T([0, 1, 0]), kind === "lateral" ? T([0, 1, 0]) : T([0, 0, sg(sd)]));
    const h = B.hand(sd);
    if (o.load === "db") P.push(...dumbbell(h, kind === "lateral" ? T([1, 0, 0]) : T([0, 0, 1])));
    else if (o.load === "cable") { const pul = [0.1, 0.15, -sg(sd) * 0.6]; P.push(cable(pul, h), ...dHandle(h, T([1, 0, 0]))); if (sd === "L" || o.single) P.push(box([0.1, 1.0, -sg(sd) * 0.7], [0.16, 2.0, 0.12], "frame")); }
    else if (o.load === "band") P.push(band(B.ball(sd), h));
  }
  if (o.load === "bb" || o.load === "plate" || o.load === "cable-bar") {
    const c = lerp(B.hand("L"), B.hand("R"), 0.5);
    if (o.load === "bb") P.push(...barbell(c, [0, 0, 1], { plate: 0.16 }));
    else if (o.load === "plate") P.push(cyl(add(c, [-0.02, 0, 0]), add(c, [0.02, 0, 0]), 0.2, 0.2, "rubber"));
    else { const pul = [-0.2, 0.15, 0]; P.push(...straightHandle(c, [0, 0, 1], 0.45), cable(pul, c), box([-0.3, 1.0, 0], [0.16, 2.0, 0.12], "frame")); }
  }
  return P;
}
const RAISES = [
  ["Lateral Raise (Dumbbell)", "Lateral raise (dumbbells)", { kind: "lateral", load: "db" }, ["Lateral Raise", "Dumbbell Lateral Raise", "Side Raise"]],
  ["Lateral Raise (Cable)", "Lateral raise (kabel)", { kind: "lateral", load: "cable" }, ["Cable Lateral Raise"]],
  ["Lateral Raise (Band)", "Lateral raise (elastiek)", { kind: "lateral", load: "band" }, []],
  ["Single Arm Lateral Raise (Cable)", "Lateral raise één arm (kabel)", { kind: "lateral", load: "cable", single: true }, []],
  ["Front Raise (Dumbbell)", "Front raise (dumbbells)", { kind: "front", load: "db" }, ["Front Raise"]],
  ["Front Raise (Barbell)", "Front raise (stang)", { kind: "front", load: "bb", bend: 6 }, []],
  ["Front Raise (Cable)", "Front raise (kabel)", { kind: "front", load: "cable-bar", bend: 6 }, []],
  ["Front Raise (Band)", "Front raise (elastiek)", { kind: "front", load: "band" }, []],
  ["Plate Front Raise", "Front raise (halterschijf)", { kind: "front", load: "plate", bend: 6 }, []],
  ["Overhead Plate Raise", "Plate raise boven het hoofd", { kind: "front", load: "plate", bend: 6, a1: 168 }, []],
];
for (const [title, nl, o, aliases] of RAISES) {
  def({
    id: slug(title), title, nl, group: "Schouders", muscles: mus(o.kind === "lateral" ? "shoulders_side|traps,shoulders_front" : "shoulders_front|shoulders_side,chest"), equipment: { db: "Dumbbell", cable: "Kabel", band: "Elastiek", bb: "Stang", plate: "Halterschijf", "cable-bar": "Kabel" }[o.load], cam: { az: o.kind === "lateral" ? 72 : 30, el: 6 }, aliases,
    pose(t, B) { const s = repUp(t); standTall(B); if (o.load === "cable" && o.single) B.trunk({ pos: [0, STAND - 0.01, 0], roll: 4 }); feet(B, { x: 0.03, w: 0.13, out: 8 }); return raise(B, s, o); },
  });
}
def({
  id: "seated-lateral-raise-dumbbell", title: "Seated Lateral Raise (Dumbbell)", nl: "Lateral raise zittend (dumbbells)", group: "Schouders", muscles: mus("shoulders_side|traps"), equipment: "Dumbbell", cam: { az: 72, el: 8 },
  pose(t, B) { const P = seat(B, { noBack: true, lean: 2 }); return [...P, ...raise(B, repUp(t), { kind: "lateral", load: "db" })]; },
});
def({
  id: "lateral-raise-machine", title: "Lateral Raise (Machine)", nl: "Lateral raise (machine)", group: "Schouders", muscles: mus("shoulders_side|traps"), equipment: "Machine", cam: { az: -62, el: 10 },
  pose(t, B) {
    const s = repUp(t);
    const P = seat(B, { noBack: true, lean: 6 });
    P.push(box(B.pt("thorax", [0.2, 0.12, 0]), [0.07, 0.4, 0.3], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03));
    for (const sd of SIDES) {
      const T = (v) => B.dir("thorax", v);
      const a = mix(10, 85, s);
      const d = norm(add(mul(T([0, -1, 0]), Math.cos(rad(a))), mul(T([0.1, 0, sg(sd)]), Math.sin(rad(a)))));
      B.armFK(sd, d, 85, T([1, 0, 0]));
      const el = B.elbow(sd);
      P.push(ell(add(el, mul(d, -0.02)), [0.05, 0.08, 0.05], "pad"), cyl(el, add(B.shoulder(sd), T([0.12, 0, 0])), 0.022, 0.022, "frame"));
    }
    return P;
  },
});

def({
  id: "upright-row-barbell", title: "Upright Row (Barbell)", nl: "Upright row (stang)", group: "Schouders", muscles: mus("shoulders_side,traps|biceps,shoulders_front"), equipment: "Stang", cam: { az: 45, el: 6 }, aliases: ["Upright Row"],
  pose(t, B) { const s = repUp(t); standTall(B, { scap: [0.02 * s, 0] }); return uprow(B, s, "bb"); },
});
def({ id: "upright-row-dumbbell", title: "Upright Row (Dumbbell)", nl: "Upright row (dumbbells)", group: "Schouders", muscles: mus("shoulders_side,traps|biceps"), equipment: "Dumbbell", cam: { az: 45, el: 6 }, pose(t, B) { const s = repUp(t); standTall(B, { scap: [0.02 * s, 0] }); return uprow(B, s, "db"); } });
def({ id: "upright-row-cable", title: "Upright Row (Cable)", nl: "Upright row (kabel)", group: "Schouders", muscles: mus("shoulders_side,traps|biceps"), equipment: "Kabel", cam: { az: 45, el: 6 }, pose(t, B) { const s = repUp(t); standTall(B, { x: -0.05, scap: [0.02 * s, 0] }); return uprow(B, s, "cable"); } });
function uprow(B, s, load) {
  const low = B.pt("pelvis", [0.16, 0.0, 0]);
  const high = B.pt("thorax", [0.17, 0.28, 0]);
  const c = lerp(low, high, s);
  const w = load === "db" ? 0.1 : 0.14;
  const P = [];
  for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * w]), B.dir("thorax", [-0.3, 0.2 + s, sg(sd) * 1]));
  if (load === "bb") P.push(...barbell(c, [0, 0, 1], { kind: "ez" }));
  else if (load === "db") for (const sd of SIDES) P.push(...dumbbell(add(c, [0, 0, sg(sd) * w]), [0, 0, 1]));
  else { P.push(...straightHandle(c, [0, 0, 1], 0.4), cable([0.55, 0.15, 0], c), box([0.65, 1.0, 0], [0.16, 2.0, 0.16], "frame")); }
  return P;
}

def({
  id: "chest-supported-y-raise-dumbbell", title: "Chest Supported Y Raise (Dumbbell)", nl: "Y-raise op schuine bank", group: "Schouders", muscles: mus("shoulders_side,traps|upper_back,shoulders_rear"), equipment: "Dumbbell", cam: { az: 50, el: 14 },
  pose(t, B) { const s = repUp(t); const P = proneIncline(B); return [...P, ...yRaise(B, s)]; },
});
export function proneIncline(B, a = 40) {
  // chest on a 40° incline bench, facing down
  const hinge = [0.0, 0.47, 0];
  B.trunk({ pos: [-0.22, 0.62, 0], pitch: 90 - a, neck: [-8, 0, 0] });
  for (const sd of SIDES) B.stand(sd, [-0.55, 0, sg(sd) * 0.16], toeDir(sd, 8), [1, 0, sg(sd) * 0.2], 30, "ball");
  return adjBench([-0.1, 0.47, 0], { angle: a, dir: [-1, 0, 0] });
}
function yRaise(B, s) {
  const P = [];
  for (const sd of SIDES) {
    const down = [0, -1, 0];
    const yDir = norm(add(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [0, 0, sg(sd) * 0.6])));
    const d = norm(lerp(add(down, [0.1, 0, sg(sd) * 0.05]), yDir, s));
    B.armFK(sd, d, 6, [0, 1, 0]);
    P.push(...dumbbell(B.hand(sd), [0, 0, 1]));
  }
  return P;
}
function revFlyArms(B, s, load = "db") {
  const P = [];
  for (const sd of SIDES) {
    const down = [0.05, -1, sg(sd) * 0.04];
    const out = [-0.05, -0.05, sg(sd)];
    const d = norm(lerp(down, out, s));
    B.armFK(sd, d, 14, [0.5, 0.5, -sg(sd) * 0.3].map((v, i) => (i === 0 ? v : v)));
    if (load === "db") P.push(...dumbbell(B.hand(sd), [1, 0, 0]));
  }
  return P;
}
def({ id: "chest-supported-reverse-fly-dumbbell", title: "Chest Supported Reverse Fly (Dumbbell)", nl: "Reverse fly op schuine bank", group: "Schouders", muscles: mus("shoulders_rear|upper_back,traps"), equipment: "Dumbbell", cam: { az: -50, el: 14 }, pose(t, B) { const s = repUp(t); const P = proneIncline(B); return [...P, ...revFlyArms(B, s)]; } });
def({
  id: "rear-delt-reverse-fly-dumbbell", title: "Rear Delt Reverse Fly (Dumbbell)", nl: "Reverse fly (dumbbells)", group: "Schouders", muscles: mus("shoulders_rear|upper_back,traps"), equipment: "Dumbbell", cam: { az: -50, el: 12 },
  aliases: ["Rear Delt Fly", "Bent Over Rear Delt Raise", "Dumbbell Bent Over Rear Delt Raise", "Reverse Fly"],
  pose(t, B) {
    const s = repUp(t);
    const tr = { pos: [0, STAND - 0.09, 0], pitch: 68, neck: [-30, 0, 0] };
    balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.5), 0.05);
    feet(B, { x: 0.03, w: 0.13, out: 8 });
    return revFlyArms(B, s);
  },
});
def({
  id: "rear-delt-reverse-fly-cable", title: "Rear Delt Reverse Fly (Cable)", nl: "Reverse fly (kabel)", group: "Schouders", muscles: mus("shoulders_rear|upper_back,traps"), equipment: "Kabel", cam: { az: -55, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    standTall(B, { scap: [0, mix(0.03, -0.03, s)] });
    const P = [];
    for (const sd of SIDES) {
      const T = (v) => B.dir("thorax", v);
      const d = norm(lerp(T([1, 0.05, -sg(sd) * 0.25]), T([-0.05, 0.02, sg(sd)]), s));
      B.armFK(sd, d, 8, T([1, 0, 0]));
      const pul = [0.55, 1.4, -sg(sd) * 0.75];
      P.push(cable(pul, B.hand(sd)), box([0.62, 1.0, -sg(sd) * 0.8], [0.12, 2.0, 0.16], "frame"), cyl(add(pul, [0, -0.02, 0]), add(pul, [0, 0.02, 0]), 0.04, 0.04, "steel"));
    }
    return P;
  },
});
def({
  id: "reverse-fly-single-arm-cable", title: "Reverse Fly Single Arm (Cable)", nl: "Reverse fly één arm (kabel)", group: "Schouders", muscles: mus("shoulders_rear|upper_back"), equipment: "Kabel", cam: { az: -55, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    standTall(B);
    const T = (v) => B.dir("thorax", v);
    const d = norm(lerp(T([1, 0.05, -0.3]), T([-0.05, 0.02, 1]), s));
    B.armFK("L", d, 8, T([1, 0, 0]));
    B.arm("R", B.pt("pelvis", [0.02, 0.1, -0.17]), [-1, 0, -1]);
    const pul = [0.55, 1.4, -0.75];
    return [cable(pul, B.hand("L")), box([0.62, 1.0, -0.8], [0.12, 2.0, 0.16], "frame")];
  },
});

def({
  id: "face-pull", title: "Face Pull", nl: "Face pull", group: "Schouders", muscles: mus("shoulders_rear,upper_back|traps,biceps"), equipment: "Kabel", cam: { az: -40, el: 8 }, aliases: ["Seated Face Pull", "Cable Face Pull", "Rope Face Pull"],
  pose(t, B) {
    const s = repUp(t);
    standTall(B, { lean: -4, x: -0.05, scap: [0.0, mix(0.03, -0.04, s)] });
    B.stand("L", [0.12, 0, 0.11], toeDir("L", 6), [1, 0, 0.15]);
    B.stand("R", [-0.2, 0, -0.11], toeDir("R", 6), [1, 0, -0.1], 20, "ball");
    const sh = B.shoulder("L");
    const head = B.headCenter();
    const ext = add(lerp(B.shoulder("L"), B.shoulder("R"), 0.5), [ARM * 0.95, 0.08, 0]);
    const pulled = add(head, [0.18, -0.02, 0]);
    const c = lerp(ext, pulled, s);
    for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * mix(0.06, 0.16, s)]), B.dir("thorax", [-0.6, 0.2, sg(sd) * 1]));
    const pul = [1.25, 1.65, 0];
    const tw = cableTower([1.35, 0, 0], 1.65, [-1, 0, 0]);
    return [...tw.prims, cable(tw.pulley, c), ...ropeHandle(c, [-1, 0, 0], [0, 0, 1], mix(0.06, 0.16, s)).slice(0, 2)];
  },
});
def({
  id: "band-pullaparts", title: "Band Pullaparts", nl: "Band pull-apart", group: "Schouders", muscles: mus("shoulders_rear,upper_back|traps"), equipment: "Elastiek", cam: { az: -50, el: 6 }, aliases: ["Band Pull-apart", "Band Pull Apart", "Band Pull-aparts"],
  pose(t, B) {
    const s = repUp(t);
    standTall(B, { scap: [0, mix(0.03, -0.04, s)] });
    for (const sd of SIDES) {
      const T = (v) => B.dir("thorax", v);
      const d = norm(lerp(T([1, 0.05, sg(sd) * 0.2]), T([0.05, 0.02, sg(sd)]), s));
      B.armFK(sd, d, 4, T([1, 0, 0]));
    }
    return [band(B.hand("L"), B.hand("R"), 0.014)];
  },
});

// ---------- shrugs ----------
function shrug(B, s, load) {
  standTall(B, { scap: [mix(-0.01, 0.065, s), 0], lean: load === "cable" ? 0 : 2 });
  if (load === "bb" || load === "smith") { const P = holdLoad(B, "bb-hang", { grip: 0.25 }); if (load === "smith") P.push(...smithRails(P[0].a[0])); return P; }
  if (load === "db") return holdLoad(B, "db-side", { world: true, handOut: 0.07 });
  const P = [];
  for (const sd of SIDES) {
    const g = hangWorld(B, sd, { out: 0.1, clearLegs: false });
    if (load === "cable") P.push(cable([0.0, 0.12, sg(sd) * 0.7], g), ...dHandle(g, [1, 0, 0]));
    else { P.push(cyl(add(g, [-0.06, 0, 0]), add(g, [0.06, 0, 0]), 0.018, 0.018, "steel"), cyl(add(g, [0, 0, 0]), [0, 0.3, sg(sd) * 0.4], 0.025, 0.025, "frame")); }
  }
  if (load === "cable") for (const k of [-1, 1]) P.push(box([0, 1.0, k * 0.8], [0.16, 2.0, 0.12], "frame"));
  else P.push(box([0, 0.15, 0], [0.5, 0.3, 1.0], "machine"));
  return P;
}
const SHR = [
  ["Shrug (Barbell)", "Shrug (stang)", "bb", ["Barbell Shrug", "Shrug"]],
  ["Shrug (Dumbbell)", "Shrug (dumbbells)", "db", ["Dumbbell Shrug"]],
  ["Shrug (Cable)", "Shrug (kabel)", "cable", []],
  ["Shrug (Machine)", "Shrug (machine)", "machine", []],
  ["Shrug (Smith Machine)", "Shrug (smithmachine)", "smith", []],
];
for (const [title, nl, load, aliases] of SHR) def({ id: slug(title), title, nl, group: "Trapezius", muscles: mus("traps|forearms,upper_back"), equipment: { bb: "Stang", db: "Dumbbell", cable: "Kabel", machine: "Machine", smith: "Smithmachine" }[load], cam: { az: 45, el: 6 }, dur: 2.2, aliases, pose: (t, B) => shrug(B, repUp(t), load) });

def({
  id: "kettlebell-halo", title: "Kettlebell Halo", nl: "Kettlebell halo", group: "Schouders", muscles: mus("shoulders_front,shoulders_side|triceps,abs,upper_back"), equipment: "Kettlebell", cam: { az: 50, el: 10 }, dur: 3,
  pose(t, B) {
    standTall(B);
    const a = 2 * Math.PI * t;
    const head = B.headCenter();
    const c = add(head, [0.2 * Math.cos(a) - 0.02, 0.02 + 0.04 * Math.sin(a * 2) - 0.1, 0.2 * Math.sin(a)]);
    for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.04]), [0.2 * Math.cos(a), -1, sg(sd) * 0.6 + 0.4 * Math.sin(a)]);
    return kettlebell(c, [0, -1, 0], [Math.cos(a + Math.PI / 2), 0, Math.sin(a + Math.PI / 2)]);
  },
});
def({
  id: "kettlebell-around-the-world", title: "Kettlebell Around the World", nl: "Kettlebell around the world", group: "Core", muscles: mus("abs,obliques|shoulders_front,forearms"), equipment: "Kettlebell", cam: { az: 50, el: 10 }, dur: 3,
  pose(t, B) {
    standTall(B);
    const a = 2 * Math.PI * t;
    const c = add(B.F.pelvis.o, [0.32 * Math.cos(a), 0.0, 0.3 * Math.sin(a)]);
    const front = Math.cos(a) > 0;
    // hands: one holds it, passing at front and back
    for (const sd of SIDES) {
      const holding = Math.sin(a) * sg(sd) > -0.3 || Math.abs(Math.cos(a)) > 0.8;
      B.arm(sd, holding ? add(c, [0, 0.12, sg(sd) * 0.03]) : B.pt("pelvis", [0.0, -0.1, sg(sd) * 0.24]), [-0.3, -0.5, sg(sd)]);
    }
    return kettlebell(add(c, [0, 0.12, 0]), [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]);
  },
});
def({
  id: "around-the-world", title: "Around The World", nl: "Around the world (liggend)", group: "Borst", muscles: mus("chest|shoulders_front,lats"), equipment: "Dumbbell", cam: { az: 60, el: 26 }, dur: 3.2,
  pose(t, B) {
    const P = lie(B, 0);
    const a = mix(0, 175, rep(t, { hold0: 0.05, go: 0.45, hold1: 0.05 }));
    for (const sd of SIDES) {
      // arms sweep from the hips (down along the body) out wide and up over the head
      const Y = B.dir("thorax", [0, 1, 0]), Z = B.dir("thorax", [0, 0, sg(sd)]), X = B.dir("thorax", [1, 0, 0]);
      const d = norm(add(add(mul(Y, -Math.cos(rad(a))), mul(Z, Math.sin(rad(a)))), mul(X, 0.25)));
      B.armFK(sd, d, 12, X);
      P.push(...dumbbell(B.hand(sd), X));
    }
    return P;
  },
});

def({
  id: "front-raise-suspension", title: "Front Raise (Suspension)", nl: "Front raise (TRX)", group: "Schouders", muscles: mus("shoulders_front|abs,upper_back"), equipment: "TRX", cam: { az: 30, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    const th = mix(32, 12, s);
    const u = [-Math.sin(rad(th)), Math.cos(rad(th)), 0];
    const ankle = [0.25, 0.08, 0];
    const hip = add(ankle, mul(u, LEG));
    B.trunk({ pos: add(hip, mul(u, DIM.hipDrop)), pitch: -th, neck: [th * 0.3, 0, 0] });
    for (const sd of SIDES) B.leg(sd, add(ankle, [0, 0, sg(sd) * 0.1]), [1, 0, 0], B.foot("heel", [0.27, 0, sg(sd) * 0.1], [1, 0, 0], -25));
    const anchor = [1.5, 2.5, 0];
    const P = [];
    for (const sd of SIDES) {
      const a = mix(70, 160, s);
      const d = norm(add(B.dir("thorax", [Math.sin(rad(a)), -Math.cos(rad(a)), 0]), [0, 0, sg(sd) * 0.08]));
      B.armFK(sd, d, 5, [0, 1, 0]);
      const h = B.hand(sd);
      P.push(cyl(anchor, add(h, mul(norm(sub(anchor, h)), 0.04)), 0.012, 0.012, "band"), cyl(add(h, [0, 0, -0.05]), add(h, [0, 0, 0.05]), 0.018, 0.018, "iron"));
    }
    return P;
  },
});
