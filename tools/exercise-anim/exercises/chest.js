// Presses, flys, push-ups, dips.
import { def, mus, feet, balanceX, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG, cross, dot, len } from "./lib.js";
import { holdLoad } from "./hold.js";
import { repDown, repUp, rep, keys, smooth, frameYX, frameXY, rotv } from "../engine/core.js";
import { barbell, bench, adjBench, box, cyl, ell, dumbbell, smithRails, plate, cableTower, cable, dHandle, band, parallelBars, floorMat, rings, kettlebell } from "../engine/equip.js";
import { slug } from "./legs.js";

const CH = "chest|triceps,shoulders_front";

/** Lie (or recline) on a bench. incline: deg (0 flat, >0 incline, <0 decline, "floor"). Returns bench prims. */
export function lie(B, incline = 0, o = {}) {
  if (incline === "floor") {
    B.trunk({ pos: [0, 0.12, 0], pitch: -90, lumbar: [-2, 0, 0], neck: [8, 0, 0], scapL: [0, -0.015], scapR: [0, -0.015] });
    for (const sd of SIDES) B.stand(sd, [0.62, 0, sg(sd) * 0.16], toeDir(sd, 10), [0.2, 1, sg(sd) * 0.3]);
    return floorMat([-0.1, 0, 0], 1.9, 0.7);
  }
  if (incline < 0) {
    const d = -incline;
    const top = [0.18, 0.62, 0];
    const up = [-Math.cos(rad(d)), -Math.sin(rad(d)), 0];
    const n = [-Math.sin(rad(d)), Math.cos(rad(d)), 0];
    B.trunk({ pos: add(top, add(mul(n, 0.12), mul(up, 0.08))), pitch: -90 - d, lumbar: [-6, 0, 0], neck: [10, 0, 0], scapL: [-0.01, -0.02], scapR: [-0.01, -0.02] });
    for (const sd of SIDES) B.leg(sd, [0.58, 0.32, sg(sd) * 0.12], [0.2, 1, sg(sd) * 0.2], { f: [0.3, -1, 0].map((v, i) => v), u: norm([1, 0.2, 0]) });
    const padC = add(top, mul(up, 0.55));
    const R = [n, mul(up, -1), [0, 0, 1]].map((v) => v);
    return [
      { k: "box", c: add(padC, mul(n, -0.035)), R: frameXY(mul(up, -1), n), s: [1.15, 0.07, 0.29], m: "pad", rr: 0.025, fit: 1 },
      cyl([0.5, 0.52, -0.2], [0.5, 0.52, 0.2], 0.05, 0.05, "pad"), cyl([0.66, 0.26, -0.2], [0.66, 0.26, 0.2], 0.045, 0.045, "pad"),
      cyl([0.1, 0, 0], [0.1, 0.56, 0], 0.035, 0.035, "frame"), cyl([-0.7, 0, 0], [-0.7, 0.32, 0], 0.035, 0.035, "frame"), cyl([0.1, 0.52, 0], [0.62, 0.22, 0], 0.03, 0.03, "frame"),
      box([-0.25, 0.02, 0], [1.3, 0.04, 0.4], "machine"),
    ];
  }
  if (incline > 0) {
    const a = incline;
    const hinge = [0.05, 0.47, 0];
    const back = [-Math.cos(rad(a)), Math.sin(rad(a)), 0];
    const n = [Math.sin(rad(a)), Math.cos(rad(a)), 0];
    B.trunk({ pos: add(hinge, add(mul(n, 0.12), mul(back, 0.06))), pitch: -(90 - a), lumbar: [-5, 0, 0], neck: [Math.max(0, 40 - a) * 0.3, 0, 0], scapL: [-0.01, -0.02], scapR: [-0.01, -0.02] });
    for (const sd of SIDES) B.stand(sd, [0.55, 0, sg(sd) * 0.24], toeDir(sd, 20), [0.4, 1, sg(sd) * 0.4]);
    return adjBench(hinge, { angle: a });
  }
  B.trunk({ pos: [0, 0.57, 0], pitch: -90, lumbar: [-8, 0, 0], thoracic: [-4, 0, 0], neck: [6, 0, 0], scapL: [-0.01, -0.02], scapR: [-0.01, -0.02] });
  if (o.feetUp) for (const sd of SIDES) B.legFK(sd, [0.35, 1, sg(sd) * 0.15], 95, [1, -0.2, 0], null, 0);
  else for (const sd of SIDES) B.stand(sd, [0.5, 0, sg(sd) * 0.24], toeDir(sd, 20), [0.4, 1, sg(sd) * 0.4]);
  return bench([-0.26, 0.44, 0], { dir: [1, 0, 0], L: 1.22 });
}

/** Bar positions for a press: top (lockout over shoulders), bottom (touch chest). */
function pressPath(B, w, o = {}) {
  const shM = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const reach = Math.sqrt(ARM * ARM * 0.975 - Math.max(0, w - DIM.shW) ** 2);
  const top = add(shM, [o.topX ?? 0.03, reach, 0]);
  const touch = add(B.pt("thorax", [0.15, o.touchY ?? 0.15, 0]), mul(B.dir("thorax", [1, 0, 0]), 0.02));
  if (o.floorStop) touch[1] = Math.max(touch[1], 0.36);
  return { top, touch };
}
const pressPole = (B) => (sd) => B.dir("thorax", [-1, -0.3, sg(sd) * 0.9]);

function press(B, s, o) {
  const P = lie(B, o.incline ?? 0, o);
  const w = o.grip ?? 0.4;
  const touchY = o.incline > 0 ? 0.2 : o.incline < 0 ? 0.12 : 0.14;
  const { top, touch } = pressPath(B, w, { touchY, floorStop: o.incline === "floor" });
  if (o.load === "db" || o.load === "hex") {
    for (const sd of SIDES) {
      const hz = o.load === "hex" ? 0.06 : mix(0.14, 0.27, s);
      const pTop = [top[0], top[1], sg(sd) * (o.load === "hex" ? 0.06 : 0.14)];
      const pBot = add(touch, [0, 0.02, 0]);
      pBot[2] = sg(sd) * (o.load === "hex" ? 0.06 : 0.27);
      if (o.load !== "hex") pBot[1] = Math.max(pBot[1], touch[1] - 0.02);
      const g = lerp(pTop, pBot, s);
      B.arm(sd, g, pressPole(B)(sd));
      P.push(...dumbbell(g, o.load === "hex" ? B.dir("thorax", [0, 1, 0]) : [0, 0, 1]));
    }
    return P;
  }
  if (o.load === "cable") {
    for (const sd of SIDES) {
      const g = lerp([top[0], top[1], sg(sd) * 0.2], [touch[0], touch[1] + 0.03, sg(sd) * 0.3], s);
      B.arm(sd, g, pressPole(B)(sd));
      const pul = [touch[0] + 0.05, 0.12, sg(sd) * 0.85];
      P.push(cable(pul, g), ...dHandle(g, [1, 0, 0]), box([pul[0], 0.9, sg(sd) * 0.95], [0.16, 1.8, 0.12], "frame"), cyl(add(pul, [0, 0, -0.02]), add(pul, [0, 0, 0.02]), 0.045, 0.045, "steel"));
    }
    return P;
  }
  let bar = lerp(top, touch, s);
  if (o.load === "smith") bar = [touch[0], mix(top[1], touch[1], s), 0];
  gripBar(B, bar, w, pressPole(B));
  P.push(...barbell(bar));
  if (o.load === "smith") P.push(...smithRails(bar[0], 2.0));
  else if (o.incline !== "floor" && !(o.incline < 0)) {
    const rx = top[0];
    for (const k of [-1, 1]) P.push(cyl([rx - 0.05, 0, k * 0.55], [rx - 0.05, top[1] + 0.05, k * 0.55], 0.028, 0.028, "frame"), cyl([rx - 0.05, top[1] + 0.02, k * 0.55], [rx + 0.04, top[1] + 0.02, k * 0.55], 0.018, 0.018, "frame"));
  }
  return P;
}
const PRESSES = [
  ["Bench Press (Barbell)", "Bankdrukken (stang)", { load: "bb" }, ["Bench Press", "Barbell Bench Press", "Pause Barbell Bench Press", "Flat Bench Press"]],
  ["Bench Press - Close Grip (Barbell)", "Bankdrukken smalle greep", { load: "bb", grip: 0.24 }, ["Close Grip Bench Press", "Pause Close Grip Bench Press"], "triceps,chest|shoulders_front"],
  ["Bench Press - Wide Grip (Barbell)", "Bankdrukken brede greep", { load: "bb", grip: 0.5 }, ["Wide Grip Bench Press"]],
  ["Bench Press (Dumbbell)", "Bankdrukken (dumbbells)", { load: "db" }, ["Dumbbell Bench Press", "Dumbbell Press"]],
  ["Bench Press (Smith Machine)", "Bankdrukken (smithmachine)", { load: "smith" }, ["Smith Machine Bench Press"]],
  ["Bench Press (Cable)", "Bankdrukken (kabel)", { load: "cable" }, []],
  ["Feet Up Bench Press (Barbell)", "Bankdrukken met voeten omhoog", { load: "bb", feetUp: true }, []],
  ["Incline Bench Press (Barbell)", "Schuin bankdrukken (stang)", { load: "bb", incline: 32 }, ["Incline Bench Press", "Barbell Incline Bench Press"], "chest,shoulders_front|triceps"],
  ["Incline Bench Press (Dumbbell)", "Schuin bankdrukken (dumbbells)", { load: "db", incline: 32 }, ["Incline Dumbbell Press", "Dumbbell Incline Press", "Incline Dumbbell Bench Press"], "chest,shoulders_front|triceps"],
  ["Incline Bench Press (Smith Machine)", "Schuin bankdrukken (smithmachine)", { load: "smith", incline: 32 }, ["Smith Machine Incline Bench Press"], "chest,shoulders_front|triceps"],
  ["Decline Bench Press (Barbell)", "Decline bankdrukken (stang)", { load: "bb", incline: -18 }, ["Decline Bench Press"]],
  ["Decline Bench Press (Dumbbell)", "Decline bankdrukken (dumbbells)", { load: "db", incline: -18 }, []],
  ["Decline Bench Press (Smith Machine)", "Decline bankdrukken (smithmachine)", { load: "smith", incline: -18 }, []],
  ["Floor Press (Barbell)", "Floor press (stang)", { load: "bb", incline: "floor" }, ["Floor Press"]],
  ["Floor Press (Dumbbell)", "Floor press (dumbbells)", { load: "db", incline: "floor" }, []],
  ["Dumbbell Squeeze Press", "Squeeze press (dumbbells)", { load: "hex" }, []],
  ["Hex Press (Dumbbell)", "Hex press (dumbbells)", { load: "hex" }, ["Hex Press"]],
];
for (const [title, nl, o, aliases, m] of PRESSES) {
  def({
    id: slug(title), title, nl, group: "Borst", muscles: mus(m || (o.load === "hex" ? "chest|triceps,shoulders_front" : CH)), equipment: { bb: "Stang", db: "Dumbbell", smith: "Smithmachine", cable: "Kabel", hex: "Dumbbell" }[o.load],
    cam: { az: o.incline > 0 ? 50 : 58, el: o.incline === "floor" ? 22 : 24 }, aliases,
    pose: (t, B) => press(B, repDown(t), o),
  });
}

// ---------- seated / standing presses ----------
function seatPress(B, s, o = {}) {
  B.trunk({ pos: [0, 0.6, 0], pitch: o.lean ?? -12, neck: [8, 0, 0], scapL: [0, mix(-0.02, 0.02, s)], scapR: [0, mix(-0.02, 0.02, s)] });
  for (const sd of SIDES) B.stand(sd, [0.42, 0, sg(sd) * 0.18], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
  const P = [box([0.0, 0.5, 0], [0.42, 0.08, 0.42], "pad", undefined, 0.025, 1), box(B.pt("thorax", [-0.15, 0.12, 0]), [0.08, 0.66, 0.4], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03, 1), box([-0.12, 0.24, 0], [0.4, 0.46, 0.3], "machine")];
  const ang = o.angle ?? 0; // push direction above horizontal (deg)
  for (const sd of SIDES) {
    const sh = B.shoulder(sd);
    const dir = [Math.cos(rad(ang)), Math.sin(rad(ang)), 0];
    const start = add(B.pt("thorax", [0.16, o.y ?? 0.17, sg(sd) * (o.w ?? 0.25)]), [0, 0, 0]);
    const end = add(add(sh, mul(dir, ARM * 0.93)), [0, (o.y ?? 0.17) - DIM.shY, sg(sd) * ((o.w ?? 0.25) - DIM.shW) * 0.6]);
    const iso = o.iso ? (sd === "L" ? s : smooth(0, 1, s)) : s;
    const g = lerp(start, end, 1 - iso);
    B.arm(sd, g, [-0.6, -1, sg(sd) * 0.8], [0, 0, sg(sd)]);
    P.push(cyl(add(g, [0, -0.06, 0]), add(g, [0, 0.06, 0]), 0.018, 0.018, "steel"), cyl(add(g, [0, 0.06, 0]), [-0.2, 1.1, sg(sd) * 0.4], 0.025, 0.025, "frame"));
  }
  P.push(box([-0.3, 0.75, 0], [0.15, 1.5, 0.9], "machine"));
  return P;
}
def({ id: "chest-press-machine", title: "Chest Press (Machine)", nl: "Chest press (machine)", group: "Borst", muscles: mus(CH), equipment: "Machine", cam: { az: 35, el: 10 }, aliases: ["Machine Chest Press", "Seated Chest Press"], pose: (t, B) => seatPress(B, repDown(t)) });
def({ id: "incline-chest-press-machine", title: "Incline Chest Press (Machine)", nl: "Incline chest press (machine)", group: "Borst", muscles: mus("chest,shoulders_front|triceps"), equipment: "Machine", cam: { az: 35, el: 10 }, pose: (t, B) => seatPress(B, repDown(t), { angle: 30, y: 0.2, lean: -16 }) });
def({ id: "decline-bench-press-machine", title: "Decline Bench Press (Machine)", nl: "Decline chest press (machine)", group: "Borst", muscles: mus(CH), equipment: "Machine", cam: { az: 35, el: 10 }, pose: (t, B) => seatPress(B, repDown(t), { angle: -22, y: 0.12 }) });
def({ id: "iso-lateral-chest-press-machine", title: "Iso-Lateral Chest Press (Machine)", nl: "Iso-lateral chest press (machine)", group: "Borst", muscles: mus(CH), equipment: "Machine", cam: { az: 35, el: 10 }, pose: (t, B) => seatPress(B, repDown(t), { w: 0.22 }) });

def({
  id: "chest-press-band", title: "Chest Press (Band)", nl: "Chest press (elastiek)", group: "Borst", muscles: mus(CH), equipment: "Elastiek", cam: { az: 35, el: 8 },
  pose(t, B) {
    const s = repDown(t);
    B.trunk({ pos: [0.02, STAND - 0.02, 0], pitch: 6, neck: [-3, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [sd === "L" ? 0.2 : -0.2, 0, sg(sd) * 0.12], toeDir(sd, 8), [1, 0, sg(sd) * 0.2], sd === "R" ? 25 : 0, sd === "R" ? "ball" : "flat");
    const P = [];
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const g = lerp(add(sh, [ARM * 0.94, -0.03, -sg(sd) * 0.04]), B.pt("thorax", [0.2, 0.2, sg(sd) * 0.24]), s);
      B.arm(sd, g, [-0.5, -1, sg(sd) * 0.7]);
      P.push(band(g, [-0.6, 1.25, sg(sd) * 0.05]));
    }
    P.push(cyl([-0.65, 0, 0], [-0.65, 1.9, 0], 0.04, 0.04, "frame"));
    return P;
  },
});

def({
  id: "plate-squeeze-svend-press", title: "Plate Squeeze (Svend Press)", nl: "Svend press", group: "Borst", muscles: mus("chest|shoulders_front,triceps"), equipment: "Halterschijf", cam: { az: 40, el: 8 }, aliases: ["Svend Press", "Plate Squeeze"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, STAND - 0.01, 0], neck: [0, 0, 0] });
    feet(B, { x: 0.03, w: 0.12, out: 8 });
    const c = lerp(B.pt("thorax", [0.21, 0.17, 0]), add(B.pt("thorax", [0.21, 0.17, 0]), [0.42, 0.0, 0]), s);
    for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.04]), [-0.3, -1, sg(sd) * 0.6], [0, 0, -sg(sd)]);
    return [...plate(add(c, [0, 0, 0.011]), [0, 0, 1], 0.12, 0.02), ...plate(add(c, [0, 0, -0.011]), [0, 0, 1], 0.12, 0.02)];
  },
});
def({
  id: "plate-press", title: "Plate Press", nl: "Plate press", group: "Borst", muscles: mus("chest,shoulders_front|triceps"), equipment: "Halterschijf", cam: { az: 40, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, STAND - 0.01, 0], neck: [0, 0, 0] });
    feet(B, { x: 0.03, w: 0.12, out: 8 });
    const c = lerp(B.pt("thorax", [0.22, 0.18, 0]), add(B.pt("thorax", [0.22, 0.18, 0]), [0.4, 0.06, 0]), s);
    for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.16]), [-0.3, -1, sg(sd) * 0.6], [0, 0, -sg(sd)]);
    return plate(c, [1, 0, 0], 0.2, 0.04);
  },
});

// ---------- flys ----------
function flyArms(B, s, o = {}) {
  const X = B.dir("thorax", [1, 0, 0]), Y = B.dir("thorax", [0, 1, 0]), Z = B.dir("thorax", [0, 0, 1]);
  const P = [];
  for (const sd of SIDES) {
    if (o.single && sd === "R") continue;
    const top = norm(add(X, mul(Z, -sg(sd) * 0.12)));
    const bot = norm(add(add(mul(Z, sg(sd)), mul(X, o.low ?? -0.12)), mul(Y, o.headward ?? 0.05)));
    const d = norm(lerp(top, bot, s));
    B.armFK(sd, d, o.elbow ?? 18, add(X, mul(Z, -sg(sd) * 0.3)), Y);
    if (o.db !== false) P.push(...dumbbell(B.hand(sd), Y));
  }
  return P;
}
const FLYS = [
  ["Chest Fly (Dumbbell)", "Chest fly (dumbbells)", 0, ["Chest Fly", "Dumbbell Fly", "Dumbbell Chest Fly"]],
  ["Incline Chest Fly (Dumbbell)", "Schuine chest fly (dumbbells)", 30, ["Incline Dumbbell Fly"]],
  ["Decline Chest Fly (Dumbbell)", "Decline chest fly (dumbbells)", -18, []],
];
for (const [title, nl, inc, aliases] of FLYS) {
  def({ id: slug(title), title, nl, group: "Borst", muscles: mus("chest|shoulders_front"), equipment: "Dumbbell", cam: { az: 62, el: 26 }, aliases, pose(t, B) { const s = repDown(t); const P = lie(B, inc); return [...P, ...flyArms(B, s)]; } });
}

function seatedFly(B, s, o = {}) {
  B.trunk({ pos: [0, 0.6, 0], pitch: -6, neck: [5, 0, 0] });
  for (const sd of SIDES) B.stand(sd, [0.42, 0, sg(sd) * 0.18], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
  const P = [box([0.0, 0.5, 0], [0.42, 0.08, 0.42], "pad", undefined, 0.025, 1), box(B.pt("thorax", [-0.15, 0.12, 0]), [0.08, 0.66, 0.36], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03, 1), box([-0.12, 0.24, 0], [0.4, 0.46, 0.3], "machine"), box([-0.3, 1.1, 0], [0.12, 0.5, 1.2], "machine")];
  const X = B.dir("thorax", [1, 0, 0]), Y = B.dir("thorax", [0, 1, 0]), Z = B.dir("thorax", [0, 0, 1]);
  for (const sd of SIDES) {
    const rev = o.reverse;
    const a = rev ? mix(0, 1, s) : 1 - s; // 1 = out
    const out = norm(add(mul(Z, sg(sd)), mul(X, rev ? -0.1 : -0.05)));
    const front = norm(add(X, mul(Z, -sg(sd) * 0.08)));
    const d = norm(lerp(front, out, a));
    const dd = norm(add(d, mul(Y, o.low ?? -0.05)));
    if (o.pecdeck) B.armFK(sd, dd, 88, Y, Y);
    else B.armFK(sd, dd, o.elbow ?? 15, add(X, mul(Z, -sg(sd) * 0.3)), Y);
    const h = B.hand(sd);
    const piv = [-0.22, 1.35, sg(sd) * 0.22];
    if (o.pecdeck) { const el = B.elbow(sd); P.push(box(lerp(el, h, 0.5), [0.05, 0.3, 0.08], "pad", frameYX(Y, X), 0.02), cyl(lerp(el, h, 0.5), piv, 0.022, 0.022, "frame")); }
    else P.push(cyl(add(h, mul(Y, -0.06)), add(h, mul(Y, 0.06)), 0.018, 0.018, "steel"), cyl(add(h, mul(Y, 0.06)), piv, 0.022, 0.022, "frame"));
  }
  return P;
}
def({ id: "butterfly-pec-deck", title: "Butterfly (Pec Deck)", nl: "Butterfly (pec deck)", group: "Borst", muscles: mus("chest|shoulders_front"), equipment: "Machine", cam: { az: 62, el: 12 }, aliases: ["Pec Deck", "Pec Deck Fly"], pose: (t, B) => seatedFly(B, repUp(t), { pecdeck: true }) });
def({ id: "chest-fly-machine", title: "Chest Fly (Machine)", nl: "Chest fly (machine)", group: "Borst", muscles: mus("chest|shoulders_front"), equipment: "Machine", cam: { az: 62, el: 12 }, aliases: ["Machine Fly"], pose: (t, B) => seatedFly(B, repUp(t)) });
def({ id: "rear-delt-reverse-fly-machine", title: "Rear Delt Reverse Fly (Machine)", nl: "Reverse fly (machine)", group: "Schouders", muscles: mus("shoulders_rear|upper_back,traps"), equipment: "Machine", cam: { az: -40, el: 12 }, aliases: ["Reverse Pec Deck", "Reverse Fly Machine"],
  pose(t, B) {
    const s = repUp(t);
    // facing the pad: chest against it, arms from front to out to the sides
    B.trunk({ pos: [0, 0.6, 0], pitch: 6, neck: [-4, 0, 0], scapL: [0, mix(0.03, -0.03, s)], scapR: [0, mix(0.03, -0.03, s)] });
    for (const sd of SIDES) B.stand(sd, [0.3, 0, sg(sd) * 0.18], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
    const X = B.dir("thorax", [1, 0, 0]), Y = B.dir("thorax", [0, 1, 0]), Z = B.dir("thorax", [0, 0, 1]);
    const P = [box([0.0, 0.5, 0], [0.42, 0.08, 0.42], "pad", undefined, 0.025, 1), box(B.pt("thorax", [0.19, 0.12, 0]), [0.08, 0.5, 0.34], "pad", frameYX(Y, X), 0.03, 1), box([0.05, 0.24, 0], [0.3, 0.46, 0.3], "machine"), box([0.5, 1.1, 0], [0.12, 0.6, 1.2], "machine")];
    for (const sd of SIDES) {
      const front = norm(add(X, mul(Z, -sg(sd) * 0.1)));
      const out = norm(add(mul(Z, sg(sd)), mul(X, -0.15)));
      const d = norm(add(lerp(front, out, s), mul(Y, -0.04)));
      B.armFK(sd, d, 10, add(X, mul(Z, -sg(sd) * 0.3)), Y);
      const h = B.hand(sd);
      P.push(cyl(add(h, mul(Y, -0.06)), add(h, mul(Y, 0.06)), 0.018, 0.018, "steel"), cyl(add(h, mul(Y, 0.06)), [0.45, 1.35, sg(sd) * 0.2], 0.022, 0.022, "frame"));
    }
    return P;
  },
});

function cableFly(B, s, o = {}) {
  // stance between two towers
  B.trunk({ pos: [0.02, STAND - 0.03, 0], pitch: o.lean ?? 14, neck: [-(o.lean ?? 14) * 0.5, 0, 0] });
  B.stand("L", [0.22, 0, 0.11], toeDir("L", 6), [1, 0, 0.15]);
  B.stand("R", [-0.22, 0, -0.11], toeDir("R", 6), [1, 0, -0.15], 30, "ball");
  const P = [];
  const X = [1, 0, 0], Y = [0, 1, 0];
  for (const sd of SIDES) {
    if (o.single && sd === "R") { B.arm("R", B.pt("pelvis", [0.02, 0.1, -0.17]), [-1, 0, -1]); continue; }
    const sh = B.shoulder(sd);
    const pY = o.low ? 0.18 : o.mid ? 1.3 : 2.05;
    const pul = [-0.05, pY, sg(sd) * 0.95];
    const startDir = norm(sub(pul, sh));
    const endDir = o.low ? norm([0.75, 0.45, -sg(sd) * 0.1]) : o.mid ? norm([1, -0.05, -sg(sd) * 0.12]) : norm([0.6, -0.75, -sg(sd) * 0.16]);
    const d = norm(lerp(mul(startDir, 1), endDir, s));
    const dd = norm(lerp(add(startDir, [0.25, 0, 0]), endDir, s));
    B.armFK(sd, dd, 15, add(X, [0, 0, -sg(sd) * 0.3]));
    const h = B.hand(sd);
    const tw = cableTower([pul[0] - 0.09, 0, pul[2]].map((v, i) => (i === 2 ? v + sg(sd) * 0.0 : v)), pY, [0, 0, -sg(sd)], { stack: false });
    P.push(...tw.prims.slice(0, 2), cyl(add(pul, [-0.02, 0, 0]), add(pul, [0.02, 0, 0]), 0.045, 0.045, "steel"), cable(pul, h), ...dHandle(h, [0, 1, 0]));
  }
  return P;
}
def({ id: "cable-fly-crossovers", title: "Cable Fly Crossovers", nl: "Cable crossover", group: "Borst", muscles: mus("chest|shoulders_front"), equipment: "Kabel", cam: { az: 55, el: 8 }, aliases: ["Cable Fly", "Cable Crossover", "High to Low Cable Fly"], pose: (t, B) => cableFly(B, repUp(t)) });
def({ id: "low-cable-fly-crossovers", title: "Low Cable Fly Crossovers", nl: "Low-to-high cable fly", group: "Borst", muscles: mus("chest,shoulders_front"), equipment: "Kabel", cam: { az: 55, el: 8 }, aliases: ["Low to High Cable Fly"], pose: (t, B) => cableFly(B, repUp(t), { low: true, lean: 6 }) });
def({ id: "single-arm-cable-crossover", title: "Single Arm Cable Crossover", nl: "Cable crossover (één arm)", group: "Borst", muscles: mus("chest|shoulders_front"), equipment: "Kabel", cam: { az: 55, el: 8 }, pose: (t, B) => cableFly(B, repUp(t), { single: true }) });
def({
  id: "seated-chest-flys-cable", title: "Seated Chest Flys (Cable)", nl: "Zittende cable fly", group: "Borst", muscles: mus("chest|shoulders_front"), equipment: "Kabel", cam: { az: 55, el: 12 },
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, 0.6, 0], pitch: -6, neck: [5, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.42, 0, sg(sd) * 0.18], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
    const P = [box([0.0, 0.5, 0], [0.42, 0.08, 0.42], "pad", undefined, 0.025, 1), box(B.pt("thorax", [-0.15, 0.12, 0]), [0.08, 0.66, 0.36], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03, 1)];
    for (const sd of SIDES) {
      const pul = [-0.15, 1.2, sg(sd) * 0.95];
      const sh = B.shoulder(sd);
      const d = norm(lerp(add(norm(sub(pul, sh)), [0.3, 0, 0]), [1, 0, -sg(sd) * 0.12], s));
      B.armFK(sd, d, 15, [1, 0, -sg(sd) * 0.3]);
      const h = B.hand(sd);
      P.push(cable(pul, h), ...dHandle(h, [0, 1, 0]), box([pul[0] - 0.09, 1.0, pul[2]], [0.12, 2.0, 0.16], "frame"), cyl(add(pul, [-0.02, 0, 0]), add(pul, [0.02, 0, 0]), 0.045, 0.045, "steel"));
    }
    return P;
  },
});
def({
  id: "chest-fly-band", title: "Chest Fly (Band)", nl: "Chest fly (elastiek)", group: "Borst", muscles: mus("chest|shoulders_front"), equipment: "Elastiek", cam: { az: 55, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0.02, STAND - 0.02, 0], pitch: 6, neck: [-3, 0, 0] });
    feet(B, { x: 0.03, w: 0.13, out: 8 });
    const P = [];
    for (const sd of SIDES) {
      const d = norm(lerp([0.1, -0.05, sg(sd)], [1, -0.02, -sg(sd) * 0.12], s));
      B.armFK(sd, d, 15, [1, 0, -sg(sd) * 0.3]);
      P.push(band(B.hand(sd), [-0.6, 1.3, sg(sd) * 0.3]));
    }
    P.push(cyl([-0.65, 0, 0], [-0.65, 1.9, 0], 0.04, 0.04, "frame"));
    return P;
  },
});
def({
  id: "chest-fly-suspension", title: "Chest Fly (Suspension)", nl: "Chest fly (TRX)", group: "Borst", muscles: mus("chest|shoulders_front,abs"), equipment: "TRX", cam: { az: 50, el: 10 },
  pose(t, B) {
    const s = repDown(t);
    const lean = mix(38, 55, s);
    const ft = [-0.55, 0, 0];
    const L = LEG + 0.5;
    const root = add(B.foot("ball", ft, [1, 0, 0], 40).ankle, [Math.sin(rad(lean)) * (LEG + 0.03), Math.cos(rad(lean)) * (LEG + 0.03), 0]);
    B.trunk({ pos: root, pitch: lean, neck: [-lean * 0.4, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [-0.55, 0, sg(sd) * 0.1], toeDir(sd, 4), [1, 0, 0], 40, "ball");
    const P = [];
    const anchor = [1.4, 2.4, 0];
    const X = B.dir("thorax", [1, 0, 0]), Y = B.dir("thorax", [0, 1, 0]), Z = B.dir("thorax", [0, 0, 1]);
    for (const sd of SIDES) {
      const d = norm(lerp(add(X, mul(Z, -sg(sd) * 0.1)), add(mul(Z, sg(sd)), mul(X, 0.2)), s));
      B.armFK(sd, d, 15, X, Y);
      const h = B.hand(sd);
      P.push(cyl(anchor, add(h, [0, 0.05, 0]), 0.012, 0.012, "band"), cyl(add(h, [0, 0, -0.05]), add(h, [0, 0, 0.05]), 0.018, 0.018, "iron"));
    }
    return P;
  },
});

// ---------- push-ups ----------
/** Straight-body support: toes (or knees) pivot, hands under shoulders. s 0 = arms straight, 1 = chest near floor. */
export function plank(B, s, o = {}) {
  const handY = o.handY ?? 0.035, footY = o.footY ?? 0;
  const knees = o.knees;
  const w = o.w ?? 0.2;
  // body line from pivot (ankle or knee) to shoulder
  const pivot = knees ? [-0.45, 0.06, 0] : add([-1.05, footY, 0], [0, 0.1, 0]);
  const Lb = knees ? DIM.thigh + DIM.hipDrop + DIM.lumbarBase + DIM.lumbar + DIM.shY : LEG + DIM.hipDrop + DIM.lumbarBase + DIM.lumbar + DIM.shY;
  const shTop = handY + ARM * 0.96 * (o.armK ?? 1);
  const shBot = handY + (o.bottom ?? 0.2);
  const shY = mix(shTop, shBot, s);
  const dy = shY - pivot[1];
  const dx = Math.sqrt(Math.max(0.01, Lb * Lb - dy * dy));
  const sh = add(pivot, [dx, dy, 0]);
  const u = norm(sub(sh, pivot));
  const pitch = (Math.atan2(u[0], u[1]) * 180) / Math.PI;
  const hipFromPivot = knees ? DIM.thigh : LEG;
  const hip = add(pivot, mul(u, hipFromPivot));
  B.trunk({ pos: add(hip, mul(u, DIM.hipDrop)), pitch: pitch + (o.pike || 0), lumbar: [o.sag || 0, 0, 0], neck: [-12 + (o.neck || 0), 0, 0], scapL: [0, o.prot || 0], scapR: [0, o.prot || 0] });
  for (const sd of SIDES) {
    if (knees) B.leg(sd, [pivot[0] - DIM.shin + 0.02, 0.05, sg(sd) * 0.1], [0, -1, 0], { f: [-1, 0, 0], u: [0, -1, 0] });
    else { const ft = B.foot("ball", [-1.05 - 0.1, footY, sg(sd) * (o.feetW ?? 0.09)], [1, 0, 0], footY > 0 ? 60 : 72, [0, 1, 0]); B.leg(sd, add(B.hip(sd), mul(norm(sub(ft.ankle, B.hip(sd))), LEG * 0.999)), [0, -1, 0], ft); }
  }
  if (!o.noArms) for (const sd of SIDES) {
    const shx = B.shoulder(sd);
    B.arm(sd, [shx[0] + (o.handFwd ?? 0.03), handY, sg(sd) * w], o.pole ? o.pole(sd) : [-0.7, 0.2, sg(sd) * 0.8], [0, 1, 0]);
  }
}
const PU = [
  ["Push Up", "Push-up", {}, ["Push-up", "Pushup", "Push-ups"], CH + ",abs"],
  ["Push Up (Weighted)", "Push-up met gewicht", { plate: true }, ["Weighted Push Up"], CH],
  ["Push Up - Close Grip", "Push-up smalle greep", { w: 0.13, pole: (sd) => [-1, 0.1, sg(sd) * 0.15] }, ["Close Grip Push Up"], "triceps,chest|shoulders_front"],
  ["Diamond Push Up", "Diamond push-up", { w: 0.05, pole: (sd) => [-0.4, 0.1, sg(sd) * 1] }, [], "triceps,chest|shoulders_front"],
  ["Kneeling Push Up", "Push-up op de knieën", { knees: true }, ["Knee Push Up"], CH],
  ["Incline Push Ups", "Incline push-up", { handY: 0.47, bench: true }, ["Incline Push Up"], CH],
  ["Decline Push Up", "Decline push-up", { footY: 0.45, box: true }, [], "chest,shoulders_front|triceps"],
  ["Ring Push Up", "Push-up aan ringen", { handY: 0.2, rings: true }, [], CH + ",abs"],
];
for (const [title, nl, o, aliases, m] of PU) {
  def({
    id: slug(title), title, nl, group: "Borst", muscles: mus(m), equipment: o.bench ? "Bank" : o.rings ? "Ringen" : o.plate ? "Halterschijf" : "Lichaamsgewicht", cam: { az: 28, el: 12 }, aliases,
    pose(t, B) {
      const s = repDown(t);
      plank(B, s, o);
      const P = [];
      if (o.bench) P.push(...bench([0.12, 0.45, 0], { dir: [0, 0, 1], L: 1.1, W: 0.32 }));
      if (o.box) P.push(box([-1.12, 0.22, 0], [0.4, 0.45, 0.5], "wood"));
      if (o.rings) P.push(...rings(2.3, { L: B.hand("L"), R: B.hand("R") }, 0.2));
      if (o.plate) P.push(...plate(B.pt("thorax", [-0.13, 0.1, 0]), B.dir("thorax", [1, 0, 0]), 0.2, 0.035));
      if (!o.bench && !o.box) P.push(...floorMat([-0.4, 0, 0], 1.9, 0.7));
      return P;
    },
  });
}
def({
  id: "clap-push-ups", title: "Clap Push Ups", nl: "Clap push-up", group: "Borst", muscles: mus("chest|triceps,shoulders_front"), equipment: "Lichaamsgewicht", cam: { az: 28, el: 12 }, dur: 1.8, aliases: ["Clap Push Up", "Plyo Push Up"],
  pose(t, B) {
    const s = keys(t, [[0, 0], [0.35, 1], [0.45, 0.6], [0.55, -0.12], [0.65, -0.12], [0.75, 0.5], [0.85, 0.7], [1, 0]]);
    const air = smooth(0.48, 0.55, t) * (1 - smooth(0.66, 0.74, t));
    plank(B, Math.max(0, s), { noArms: true, armK: 1 + Math.max(0, -s) * 0.3 });
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const onFloor = [sh[0] + 0.03, 0.035 + Math.max(0, -s) * 0.6, sg(sd) * 0.2];
      const clap = add(B.pt("thorax", [0.25, 0.22, 0]), [0, 0, sg(sd) * 0.02]);
      B.arm(sd, lerp(onFloor, clap, air), [-0.7, 0.2, sg(sd) * 0.8], [0, 1, 0]);
    }
    return floorMat([-0.4, 0, 0], 1.9, 0.7);
  },
});
def({
  id: "one-arm-push-up", title: "One Arm Push Up", nl: "Push-up met één arm", group: "Borst", muscles: mus("chest,triceps|shoulders_front,abs,obliques"), equipment: "Lichaamsgewicht", cam: { az: 40, el: 14 },
  pose(t, B) {
    const s = repDown(t);
    plank(B, s * 0.85, { noArms: true, feetW: 0.3 });
    const sh = B.shoulder("L");
    B.arm("L", [sh[0] + 0.05, 0.035, 0.08], [-0.8, 0.2, 0.8], [0, 1, 0]);
    B.arm("R", B.pt("pelvis", [-0.08, 0.08, -0.17]), [0, 1, -1]);
    return floorMat([-0.4, 0, 0], 1.9, 0.8);
  },
});
def({
  id: "pike-pushup", title: "Pike Pushup", nl: "Pike push-up", group: "Schouders", muscles: mus("shoulders_front,shoulders_side|triceps,traps"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 8 }, aliases: ["Pike Push Up"],
  pose(t, B) {
    const s = repDown(t);
    // hips high, body folded; head moves toward the floor between the hands
    const hip = [-0.12, mix(0.8, 0.78, s), 0];
    const lean = mix(125, 147, s);
    B.trunk({ pos: add(hip, [0, 0.03, 0]), pitch: lean, neck: [mix(10, -10, s), 0, 0] });
    for (const sd of SIDES) B.stand(sd, [-0.56, 0, sg(sd) * 0.11], toeDir(sd, 4), [1, 0.5, 0], 30, "ball");
    for (const sd of SIDES) B.arm(sd, [0.36, 0.035, sg(sd) * 0.22], [-0.2, 0.6, sg(sd) * 1], [0, 1, 0]);
    return floorMat([-0.1, 0, 0], 1.6, 0.7);
  },
});
def({
  id: "plank-pushup", title: "Plank Pushup", nl: "Plank push-up", group: "Borst", muscles: mus("triceps,abs|chest,shoulders_front"), equipment: "Lichaamsgewicht", cam: { az: 28, el: 12 }, dur: 3.2, aliases: ["Plank Up Down", "Up Down Plank"],
  pose(t, B) {
    // forearm plank -> hand plank, one arm after the other
    const a = smooth(0.08, 0.3, t) * (1 - smooth(0.6, 0.82, t));
    const b = smooth(0.2, 0.42, t) * (1 - smooth(0.7, 0.92, t));
    const lift = (a + b) / 2;
    plank(B, 0, { noArms: true, armK: mix(0.6, 1, lift) });
    const shY = B.shoulder("L")[1];
    for (const [sd, k] of [["L", a], ["R", b]]) {
      const sh = B.shoulder(sd);
      const fore = [sh[0] + 0.25, 0.03, sg(sd) * 0.13];
      const hand = [sh[0] + 0.03, 0.035, sg(sd) * 0.2];
      B.arm(sd, lerp(fore, hand, k), k < 0.5 ? [0, -1, sg(sd) * 0.2] : [-0.7, 0.2, sg(sd) * 0.8], [0, 1, 0]);
    }
    return floorMat([-0.4, 0, 0], 1.9, 0.7);
  },
});
def({
  id: "handstand-push-up", title: "Handstand Push Up", nl: "Handstand push-up", group: "Schouders", muscles: mus("shoulders_front,shoulders_side,triceps|traps,upper_back"), equipment: "Lichaamsgewicht", cam: { az: 35, el: 8 }, aliases: ["Handstand Push-up", "Wall Handstand Push Up"],
  pose(t, B) {
    const s = repDown(t);
    const shY = mix(0.035 + ARM * 0.97, 0.22, s);
    const sh = [0.05, shY, 0];
    B.trunk({ pos: add(sh, [-0.0, DIM.lumbarBase + DIM.lumbar + DIM.shY, 0]), pitch: 176, neck: [mix(-10, -30, s), 0, 0] });
    const d = sub(sh, B.shoulder("L"));
    B.trunk({ pos: add(B.F.pelvis.o, [d[0], d[1], 0]), pitch: 176, neck: [mix(-10, -30, s), 0, 0] });
    for (const sd of SIDES) B.legFK(sd, [0.1, 1, sg(sd) * 0.05], 4, [-1, 0, 0], null, 35);
    for (const sd of SIDES) B.arm(sd, [0.09, 0.035, sg(sd) * 0.24], [-0.3, 0.4, sg(sd) * 1], [0, 1, 0]);
    return [box([-0.22, 1.3, 0], [0.08, 2.6, 1.2], "machine"), ...floorMat([0.1, 0, 0], 0.9, 0.8)];
  },
});
def({
  id: "handstand-hold", title: "Handstand Hold", nl: "Handstand (vasthouden)", group: "Schouders", muscles: mus("shoulders_front,shoulders_side|triceps,abs,traps"), equipment: "Lichaamsgewicht", cam: { az: 35, el: 8 }, dur: 3.2,
  pose(t, B) {
    const s = 0.05 + 0.03 * Math.sin(2 * Math.PI * t);
    const shY = 0.035 + ARM * 0.97;
    B.trunk({ pos: [0, 1.0, 0], pitch: 178, neck: [-20, 0, 0] });
    const d = sub([0.05, shY, 0], B.shoulder("L"));
    B.trunk({ pos: add(B.F.pelvis.o, [d[0], d[1], 0]), pitch: 178 + s * 10, neck: [-20, 0, 0] });
    for (const sd of SIDES) B.legFK(sd, [0.02, 1, sg(sd) * 0.03], 2, [-1, 0, 0], null, 40);
    for (const sd of SIDES) B.arm(sd, [0.08, 0.035, sg(sd) * 0.22], [-0.3, 0.4, sg(sd) * 1], [0, 1, 0]);
    return floorMat([0.1, 0, 0], 0.9, 0.8);
  },
});

// ---------- dips ----------
function dip(B, s, o = {}) {
  const hy = o.handY ?? 1.22, hw = o.w ?? 0.25;
  const lean = mix(o.lean0 ?? 6, o.lean1 ?? (o.chest ? 30 : 10), s);
  const shY = mix(hy + 0.53, hy + (o.bottom ?? 0.12), s);
  const tr = { pos: [0, 1, 0], pitch: lean, neck: [-lean * 0.4, 0, 0], scapL: [mix(-0.03, 0.04, s), 0], scapR: [mix(-0.03, 0.04, s), 0] };
  B.trunk(tr);
  const sh = B.shoulder("L");
  const target = [mix(0.0, -0.1, s) + (o.chest ? -0.05 * s : 0), shY];
  B.trunk({ ...tr, pos: [tr.pos[0] + target[0] - sh[0], tr.pos[1] + target[1] - sh[1], 0] });
  for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [0.25, -1, 0]), [0, 0, sg(sd) * 0.04])), 80, B.dir("pelvis", [-1, 0, 0]), null, 20);
  for (const sd of SIDES) B.arm(sd, [0.02, hy, sg(sd) * hw], [-1, 0.1, sg(sd) * (o.chest ? 0.6 : 0.15)], [0, 1, 0]);
}
const DIPS = [
  ["Chest Dip", "Dips (borst)", { chest: true }, ["Dip", "Dips", "Parallel Bar Dip"], "chest,triceps|shoulders_front"],
  ["Chest Dip (Weighted)", "Dips borst (met gewicht)", { chest: true, weight: true }, ["Weighted Dip"], "chest,triceps|shoulders_front"],
  ["Triceps Dip", "Dips (triceps)", {}, ["Tricep Dip"], "triceps|chest,shoulders_front"],
  ["Triceps Dip (Weighted)", "Dips triceps (met gewicht)", { weight: true }, [], "triceps|chest,shoulders_front"],
  ["Ring Dips", "Dips aan ringen", { rings: true, w: 0.22 }, ["Ring Dip"], "triceps,chest|shoulders_front,abs"],
];
for (const [title, nl, o, aliases, m] of DIPS) {
  def({
    id: slug(title), title, nl, group: o.chest ? "Borst" : "Triceps", muscles: mus(m), equipment: o.rings ? "Ringen" : "Dipstation", cam: { az: 35, el: 8 }, aliases,
    pose(t, B) {
      const s = repDown(t);
      dip(B, s, o);
      const P = o.rings ? rings(2.6, { L: B.hand("L"), R: B.hand("R") }, 0.25) : parallelBars(1.2, -0.38, 0.4, 0.25);
      if (o.weight) { const c = B.pt("pelvis", [0.12, -0.28, 0]); P.push(cyl(B.pt("pelvis", [0.08, 0.0, -0.12]), c, 0.006, 0.006, "steel"), cyl(B.pt("pelvis", [0.08, 0.0, 0.12]), c, 0.006, 0.006, "steel"), ...plate(add(c, [0, -0.12, 0]), [1, 0, 0], 0.15, 0.03)); }
      return P;
    },
  });
}
function assistedDip(B, s, chest) {
  dip(B, s, { chest, handY: 1.15 });
  const kn = lerp(B.knee("L"), B.knee("R"), 0.5);
  const P = parallelBars(1.15, -0.38, 0.4, 0.25);
  P.push(box(add(kn, [0, -0.06, 0]), [0.28, 0.06, 0.36], "pad"), cyl(add(kn, [-0.1, -0.08, 0]), [-0.55, 0.5, 0], 0.03, 0.03, "frame"), box([-0.6, 1.0, 0], [0.12, 2.0, 0.7], "machine"));
  return P;
}
def({ id: "chest-dip-assisted", title: "Chest Dip (Assisted)", nl: "Dips borst (met hulp)", group: "Borst", muscles: mus("chest,triceps|shoulders_front"), equipment: "Machine", cam: { az: 35, el: 8 }, aliases: ["Assisted Dip"], pose: (t, B) => assistedDip(B, repDown(t), true) });
def({ id: "triceps-dip-assisted", title: "Triceps Dip (Assisted)", nl: "Dips triceps (met hulp)", group: "Triceps", muscles: mus("triceps|chest,shoulders_front"), equipment: "Machine", cam: { az: 35, el: 8 }, pose: (t, B) => assistedDip(B, repDown(t), false) });

def({
  id: "bench-dip", title: "Bench Dip", nl: "Bench dip", group: "Triceps", muscles: mus("triceps|chest,shoulders_front"), equipment: "Bank", cam: { az: 35, el: 10 }, aliases: ["Bench Dips", "Tricep Bench Dip"],
  pose(t, B) {
    const s = repDown(t);
    const hy = 0.46;
    const shY = mix(hy + 0.53, hy + 0.2, s);
    const tr = { pos: [0, 1, 0], pitch: 4, neck: [-2, 0, 0], scapL: [mix(-0.02, 0.04, s), 0], scapR: [mix(-0.02, 0.04, s), 0] };
    B.trunk(tr);
    const sh = B.shoulder("L");
    B.trunk({ ...tr, pos: [tr.pos[0] + 0.05 - sh[0], tr.pos[1] + shY - sh[1], 0] });
    for (const sd of SIDES) B.stand(sd, [0.72, 0, sg(sd) * 0.12], toeDir(sd, 4), [0.4, 1, 0], -20, "heel");
    for (const sd of SIDES) B.arm(sd, [-0.06, hy + 0.03, sg(sd) * 0.2], [-1, 0.2, sg(sd) * 0.1], [0, 1, 0]);
    return bench([-0.2, hy, 0], { dir: [0, 0, 1], L: 1.1, W: 0.32 });
  },
});
def({
  id: "floor-triceps-dip", title: "Floor Triceps Dip", nl: "Triceps dip op de vloer", group: "Triceps", muscles: mus("triceps|shoulders_front"), equipment: "Lichaamsgewicht", cam: { az: 35, el: 10 },
  pose(t, B) {
    const s = repDown(t);
    const shY = mix(0.035 + 0.53, 0.035 + 0.43, s);
    const tr = { pos: [0, 0.5, 0], pitch: -40, neck: [22, 0, 0] };
    B.trunk(tr);
    const sh = B.shoulder("L");
    B.trunk({ ...tr, pos: [tr.pos[0] + 0.0 - sh[0], tr.pos[1] + shY - sh[1], 0] });
    for (const sd of SIDES) B.stand(sd, [0.72, 0, sg(sd) * 0.12], toeDir(sd, 6), [0.2, 1, sg(sd) * 0.2]);
    for (const sd of SIDES) B.arm(sd, [-0.12, 0.035, sg(sd) * 0.18], [-1, 0.2, sg(sd) * 0.1], [0, 1, 0]);
    return floorMat([0.2, 0, 0], 1.4, 0.7);
  },
});
def({
  id: "seated-dip-machine", title: "Seated Dip Machine", nl: "Dip machine (zittend)", group: "Triceps", muscles: mus("triceps|chest,shoulders_front"), equipment: "Machine", cam: { az: 35, el: 10 },
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, 0.58, 0], pitch: 6, neck: [-3, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.4, 0, sg(sd) * 0.15], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.2]);
    const P = [box([0, 0.5, 0], [0.42, 0.08, 0.42], "pad"), box(B.pt("thorax", [-0.15, 0.12, 0]), [0.08, 0.6, 0.38], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03), box([-0.12, 0.24, 0], [0.4, 0.46, 0.3], "machine")];
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const g = lerp(add(sh, [0.02, -0.18, sg(sd) * 0.1]), add(sh, [0.0, -ARM * 0.93, sg(sd) * 0.08]), s);
      B.arm(sd, g, [-1, 0, sg(sd) * 0.2]);
      P.push(cyl(add(g, [-0.06, 0, 0]), add(g, [0.08, 0, 0]), 0.02, 0.02, "steel"), cyl(add(g, [-0.06, 0, 0]), [-0.3, 0.7, sg(sd) * 0.3], 0.025, 0.025, "frame"));
    }
    return P;
  },
});
