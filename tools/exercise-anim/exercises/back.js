// Pull-ups, pulldowns, rows, pullovers.
import { def, mus, feet, balanceX, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG, cross, dot, len } from "./lib.js";
import { holdLoad, hangWorld, clearOfLegs } from "./hold.js";
import { repDown, repUp, rep, keys, smooth, frameYX, frameXY, rotv, wave } from "../engine/core.js";
import { barbell, bench, adjBench, box, cyl, ell, dumbbell, smithRails, plate, cableTower, cable, dHandle, band, kettlebell, ropeHandle, straightHandle, latBar, pullupBar, rings, floorMat } from "../engine/equip.js";
import { slug } from "./legs.js";
import { lie } from "./chest.js";

const LAT = "lats|biceps,upper_back,shoulders_rear";
const ROW = "upper_back,lats|biceps,shoulders_rear,traps";
const BAR_Y = 2.25;

/** Hang from a bar and pull. s 0 = dead hang, 1 = chin over the bar. */
function hangPull(B, s, o = {}) {
  const w = o.w ?? 0.36;
  const barY = o.barY ?? BAR_Y;
  const lean = mix(o.lean0 ?? 2, o.lean1 ?? -14, s);
  const elev = mix(0.05, -0.03, Math.min(1, s * 1.6));
  const tr = { pos: [0, 1.2, 0], pitch: lean, lumbar: [mix(0, -6, s), 0, 0], neck: [mix(-6, 12, s) + (o.neck || 0), 0, 0], scapL: [elev, mix(0.01, -0.03, s)], scapR: [elev, mix(0.01, -0.03, s)] };
  B.trunk(tr);
  const sh = B.shoulder("L");
  const shTop = barY - (o.topGap ?? 0.12), shBot = barY - Math.sqrt(ARM * ARM * 0.985 - (w - DIM.shW) ** 2);
  const shY = mix(shBot, shTop, s);
  const shX = mix(0.0, o.topX ?? -0.07, s);
  B.trunk({ ...tr, pos: [tr.pos[0] + shX - sh[0], tr.pos[1] + shY - sh[1], 0] });
  // legs: knees slightly bent, ankles crossed
  const kneeB = o.legs === "straight" ? 4 : 35;
  for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [o.legs === "straight" ? 0.05 : 0.15, -1, 0]), [0, 0, sg(sd) * 0.03])), kneeB, B.dir("pelvis", [-1, 0, 0]), null, 25);
  const grip = o.grip || "over";
  for (const sd of SIDES) B.arm(sd, [0.02, barY, sg(sd) * w], grip === "under" ? [0.6, -0.4, sg(sd) * 0.3] : [-0.3, -0.5, sg(sd) * 1], [0, 0, 0].map((v, i) => (i === 0 ? 1 : 0)));
  return o.rings ? rings(barY + 0.5, { L: B.hand("L"), R: B.hand("R") }, w) : pullupBar(barY, 0.02, 1.3);
}
const PULLS = [
  ["Pull Up", "Pull-up", {}, ["Pull-up", "Pullup", "Pull Ups"], LAT],
  ["Wide Pull Up", "Pull-up brede greep", { w: 0.46 }, ["Wide Grip Pull Up"], LAT],
  ["Pull Up (Weighted)", "Pull-up met gewicht", { weight: true }, ["Weighted Pull Up"], LAT],
  ["Chin Up", "Chin-up", { w: 0.2, grip: "under", lean1: -6 }, ["Chin-up", "Chinup"], "lats,biceps|upper_back"],
  ["Chin Up (Weighted)", "Chin-up met gewicht", { w: 0.2, grip: "under", lean1: -6, weight: true }, ["Weighted Chin-up", "Weighted Chin Up"], "lats,biceps|upper_back"],
  ["Ring Pull Up", "Pull-up aan ringen", { w: 0.26, rings: true }, [], LAT],
  ["Sternum Pull up (Gironda)", "Sternum pull-up (Gironda)", { lean1: -36, topGap: 0.08, topX: -0.13, w: 0.3 }, ["Sternum Pull Up"], "lats,upper_back|biceps,shoulders_rear"],
];
for (const [title, nl, o, aliases, m] of PULLS) {
  def({
    id: slug(title), title, nl, group: "Lats", muscles: mus(m), equipment: o.rings ? "Ringen" : "Optrekstang", cam: { az: 32, el: 2 }, aliases,
    pose(t, B) {
      const s = repUp(t);
      const P = hangPull(B, s, o);
      if (o.weight) { const c = B.pt("pelvis", [0.12, -0.3, 0]); P.push(cyl(B.pt("pelvis", [0.08, 0.0, -0.12]), c, 0.006, 0.006, "steel"), cyl(B.pt("pelvis", [0.08, 0.0, 0.12]), c, 0.006, 0.006, "steel"), ...plate(add(c, [0, -0.12, 0]), [1, 0, 0], 0.15, 0.03)); }
      return P;
    },
  });
}
def({
  id: "pull-up-band", title: "Pull Up (Band)", nl: "Pull-up met elastiek", group: "Lats", muscles: mus(LAT), equipment: "Elastiek", cam: { az: 32, el: 2 }, aliases: ["Band Assisted Pull Up"],
  pose(t, B) {
    const s = repUp(t);
    const P = hangPull(B, s, { legs: "knee" });
    const kn = lerp(B.knee("L"), B.knee("R"), 0.5);
    P.push(band([0.02, BAR_Y, 0.08], add(kn, [0, -0.02, 0.06]), 0.01), band([0.02, BAR_Y, -0.08], add(kn, [0, -0.02, -0.06]), 0.01));
    return P;
  },
});
function assistedMachine(B, s, o) {
  const P = hangPull(B, s, { ...o, barY: 2.05 });
  const kn = lerp(B.knee("L"), B.knee("R"), 0.5);
  P.push(box(add(kn, [0.02, -0.06, 0]), [0.28, 0.06, 0.36], "pad"), cyl(add(kn, [-0.1, -0.08, 0]), [-0.6, 0.45, 0], 0.03, 0.03, "frame"), box([-0.65, 1.1, 0], [0.12, 2.2, 0.7], "machine"));
  return P;
}
def({ id: "pull-up-assisted", title: "Pull Up (Assisted)", nl: "Pull-up (met hulp)", group: "Lats", muscles: mus(LAT), equipment: "Machine", cam: { az: 32, el: 2 }, aliases: ["Assisted Pull Up", "Assisted Pull-up"], pose: (t, B) => assistedMachine(B, repUp(t), {}) });
def({ id: "chin-up-assisted", title: "Chin Up (Assisted)", nl: "Chin-up (met hulp)", group: "Lats", muscles: mus("lats,biceps|upper_back"), equipment: "Machine", cam: { az: 32, el: 2 }, aliases: ["Assisted Chin-up", "Assisted Chin Up"], pose: (t, B) => assistedMachine(B, repUp(t), { w: 0.2, grip: "under", lean1: -6 }) });
def({ id: "negative-pull-up", title: "Negative Pull Up", nl: "Negatieve pull-up", group: "Lats", muscles: mus(LAT), equipment: "Optrekstang", cam: { az: 32, el: 2 }, dur: 3.4, pose: (t, B) => hangPull(B, keys(t, [[0, 0], [0.1, 1], [0.22, 1], [0.92, 0], [1, 0]]), {}) });
def({ id: "scapular-pull-ups", title: "Scapular Pull Ups", nl: "Scapula pull-up", group: "Lats", muscles: mus("lats,upper_back|traps"), equipment: "Optrekstang", cam: { az: 32, el: 2 }, dur: 2.2, aliases: ["Scapular Pull Up"],
  pose(t, B) { const s = repUp(t); return hangPull(B, s * 0.1, { neck: 0 }); } });
def({
  id: "kipping-pull-up", title: "Kipping Pull Up", nl: "Kipping pull-up", group: "Lats", muscles: mus("lats|biceps,abs,upper_back"), equipment: "Optrekstang", cam: { az: 20, el: 2 }, dur: 1.8,
  pose(t, B) {
    const s = keys(t, [[0, 0], [0.3, 0], [0.55, 1], [0.65, 1], [0.9, 0.1], [1, 0]]);
    const sw = Math.sin(2 * Math.PI * t);
    const P = hangPull(B, s, { lean0: sw * 18, lean1: -20, legs: "straight" });
    for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [0.1 - sw * 0.5, -1, 0]), [0, 0, sg(sd) * 0.03])), 10 + 20 * Math.max(0, sw), B.dir("pelvis", [-1, 0, 0]), null, 30);
    return P;
  },
});
def({
  id: "dead-hang", title: "Dead Hang", nl: "Dead hang", group: "Onderarmen", muscles: mus("forearms,lats|shoulders_rear"), equipment: "Optrekstang", cam: { az: 32, el: 2 }, dur: 3,
  pose(t, B) { return hangPull(B, 0.02 + 0.02 * Math.sin(2 * Math.PI * t), { legs: "straight" }); },
});
def({
  id: "muscle-up", title: "Muscle Up", nl: "Muscle-up", group: "Lats", muscles: mus("lats,triceps,chest|biceps,shoulders_front,abs"), equipment: "Optrekstang", cam: { az: 25, el: 4 }, dur: 3,
  pose(t, B) {
    // pull high, transition over the bar, press out to support, lower back down
    const pull = keys(t, [[0, 0], [0.08, 0], [0.32, 1.25], [1, 1.25]]);
    const over = keys(t, [[0, 0], [0.3, 0], [0.42, 1], [0.7, 1], [0.84, 0], [1, 0]]);
    const press = keys(t, [[0, 0], [0.42, 0], [0.56, 1], [0.66, 1], [0.78, 0], [1, 0]]);
    if (over < 0.01) return hangPull(B, keys(t, [[0, 0], [0.08, 0], [0.3, 1.1], [0.84, 1.1], [1, 0]]), { lean1: -20, topGap: 0.0 });
    // support phase on top of the bar
    const barY = BAR_Y;
    const lean = mix(25, 12, press);
    const tr = { pos: [0, 1.6, 0], pitch: lean, neck: [-10, 0, 0] };
    B.trunk(tr);
    const sh = B.shoulder("L");
    const shY = mix(barY + 0.05, barY + 0.5, press);
    const shX = mix(0.12, 0.02, press);
    B.trunk({ ...tr, pos: [tr.pos[0] + shX - sh[0], tr.pos[1] + shY - sh[1], 0] });
    for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [-0.1, -1, 0]), [0, 0, sg(sd) * 0.03])), 20, B.dir("pelvis", [-1, 0, 0]), null, 30);
    for (const sd of SIDES) B.arm(sd, [0.02, barY + 0.03, sg(sd) * 0.3], [-1, 0.2, sg(sd) * 0.3]);
    return pullupBar(barY, 0.02, 1.3);
  },
});

// ---------- pulldowns ----------
function pulldownSeat(B, s, o = {}) {
  const lean = mix(-10, -20, s);
  B.trunk({ pos: [0, 0.6, 0], pitch: lean, lumbar: [-6 * s, 0, 0], thoracic: [-6 * s, 0, 0], neck: [mix(-18, 8, s), 0, 0], scapL: [mix(0.05, -0.02, s), mix(0.01, -0.03, s)], scapR: [mix(0.05, -0.02, s), mix(0.01, -0.03, s)] });
  for (const sd of SIDES) B.stand(sd, [0.5, 0, sg(sd) * 0.13], toeDir(sd, 6), [1, 0.4, sg(sd) * 0.2]);
  return [
    box([0.02, 0.46, 0], [0.4, 0.07, 0.36], "pad"), cyl([0.02, 0, 0], [0.02, 0.42, 0], 0.035, 0.035, "frame"),
    cyl([0.3, 0.74, -0.2], [0.3, 0.74, 0.2], 0.055, 0.055, "pad"), cyl([0.3, 0.74, 0], [0.75, 0.74, 0], 0.025, 0.025, "frame"),
    box([0.9, 1.18, 0], [0.16, 2.36, 0.2], "frame"), box([0.9, 0.45, 0], [0.2, 0.7, 0.26], "iron"), cyl([0.9, 2.3, 0], [0.05, 2.3, 0], 0.035, 0.035, "frame"), box([0.6, 0.025, 0], [0.9, 0.05, 0.5], "machine"),
  ];
}
function pulldown(B, s, o = {}) {
  const P = pulldownSeat(B, s, o);
  const shY = B.shoulder("L")[1];
  const pul = [0.08, 2.28, 0];
  const w = o.w ?? 0.42;
  const top = [0.06, shY + Math.sqrt(ARM * ARM * 0.98 - Math.max(0, w - DIM.shW) ** 2), 0];
  const low = add(B.pt("thorax", [0.18, 0.25, 0]), [0.05, 0.04, 0]);
  const c = lerp(top, low, s);
  if (o.single) {
    const g = lerp(add(B.shoulder("L"), [0.02, ARM * 0.97, 0.02]), B.pt("thorax", [0.12, 0.27, 0.2]), s);
    B.arm("L", g, [-0.4, -0.6, 1]);
    B.arm("R", add(B.knee("R"), [0, 0.1, 0]), [-0.3, -1, -0.5]);
    P.push(cable(pul, g), ...dHandle(g, [1, 0, 0]));
    return P;
  }
  for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * w]), o.grip === "under" || o.v ? [0.4, -0.8, sg(sd) * 0.4] : [-0.4, -0.6, sg(sd) * 1]);
  if (o.v) P.push(cyl(add(c, [0, 0, -0.05]), add(c, [0, 0, 0.05]), 0.016, 0.016, "steel"), cyl(add(c, [0, 0.0, 0]), add(c, [-0.0, 0.12, 0]), 0.016, 0.016, "steel"));
  else if (o.machine) { for (const sd of SIDES) P.push(cyl(add(c, [0, -0.06, sg(sd) * w]), add(c, [0, 0.06, sg(sd) * w]), 0.018, 0.018, "steel"), cyl(add(c, [0, 0.06, sg(sd) * w]), [0.5, 2.0, sg(sd) * 0.3], 0.025, 0.025, "frame")); return P; }
  else P.push(...latBar(c, [0, 0, 1], o.short ? 0.9 : 1.2));
  P.push(cable(pul, add(c, [0, 0.02, 0])), cyl(add(pul, [0, 0, -0.015]), add(pul, [0, 0, 0.015]), 0.045, 0.045, "steel"));
  return P;
}
const PD = [
  ["Lat Pulldown (Cable)", "Lat pulldown (kabel)", {}, ["Lat Pulldown", "Wide Grip Pulldown", "Wide Grip Lat Pulldown", "Lat Pull Down"]],
  ["Lat Pulldown (Machine)", "Lat pulldown (machine)", { machine: true, w: 0.36 }, ["Machine Pulldown", "Machine Lat Pulldown"]],
  ["Lat Pulldown - Close Grip (Cable)", "Lat pulldown smalle greep", { v: true, w: 0.05 }, ["Close Grip Lat Pulldown", "V Bar Pulldown"]],
  ["Reverse Grip Lat Pulldown (Cable)", "Lat pulldown onderhandse greep", { grip: "under", w: 0.22, short: true }, ["Reverse Grip Pulldown"]],
  ["Single Arm Lat Pulldown", "Lat pulldown (één arm)", { single: true }, []],
  ["Vertical Traction (Machine)", "Vertical traction (machine)", { machine: true, w: 0.3 }, []],
];
for (const [title, nl, o, aliases] of PD) def({ id: slug(title), title, nl, group: "Lats", muscles: mus(o.grip === "under" ? "lats,biceps|upper_back" : LAT), equipment: o.machine ? "Machine" : "Kabel", cam: { az: 35, el: 10 }, aliases, pose: (t, B) => pulldown(B, repUp(t), o) });

def({
  id: "lat-pulldown-band", title: "Lat Pulldown (Band)", nl: "Lat pulldown (elastiek)", group: "Lats", muscles: mus(LAT), equipment: "Elastiek", cam: { az: 35, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, 0.6, 0], pitch: mix(-2, -10, s), neck: [mix(-10, 4, s), 0, 0], scapL: [mix(0.05, -0.02, s), 0], scapR: [mix(0.05, -0.02, s), 0] });
    for (const sd of SIDES) { B.leg(sd, [-0.38, 0.06, sg(sd) * 0.12], [0.2, -1, 0], { f: [-1, 0, 0], u: [0, -1, 0] }); }
    B.trunk({ pos: [0, 0.6, 0], pitch: mix(-2, -10, s), neck: [mix(-10, 4, s), 0, 0], scapL: [mix(0.05, -0.02, s), 0], scapR: [mix(0.05, -0.02, s), 0] });
    for (const sd of SIDES) B.leg(sd, [B.hip(sd)[0] - 0.4, 0.06, sg(sd) * 0.12], [0.2, -1, 0], { f: [-1, 0, 0], u: [0, -1, 0] });
    const P = [];
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const g = lerp(add(sh, [0.08, ARM * 0.95, sg(sd) * 0.18]), B.pt("thorax", [0.1, 0.3, sg(sd) * 0.3]), s);
      B.arm(sd, g, [-0.4, -0.6, sg(sd)]);
      P.push(band(g, [0.25, 2.25, sg(sd) * 0.08]));
    }
    P.push(cyl([0.25, 2.3, -0.4], [0.25, 2.3, 0.4], 0.02, 0.02, "steel"), ...floorMat([0, 0, 0], 1.2, 0.6));
    return P;
  },
});
def({
  id: "kneeling-pulldown-band", title: "Kneeling Pulldown (band)", nl: "Knielende pulldown (elastiek)", group: "Lats", muscles: mus(LAT), equipment: "Elastiek", cam: { az: 35, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    // tall kneeling: thighs vertical
    B.trunk({ pos: [0, 0.06 + DIM.thigh + DIM.hipDrop, 0], pitch: mix(4, 14, s), neck: [mix(-10, 0, s), 0, 0], scapL: [mix(0.05, -0.02, s), 0], scapR: [mix(0.05, -0.02, s), 0] });
    for (const sd of SIDES) B.leg(sd, [B.hip(sd)[0] - 0.4, 0.06, sg(sd) * 0.12], [0.2, -1, 0], { f: [-1, 0, 0], u: [0, -1, 0] });
    const P = [];
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const g = lerp(add(sh, [0.25, ARM * 0.88, sg(sd) * 0.1]), B.pt("thorax", [0.12, 0.28, sg(sd) * 0.28]), s);
      B.arm(sd, g, [-0.4, -0.6, sg(sd)]);
      P.push(band(g, [0.6, 1.9, sg(sd) * 0.05]));
    }
    P.push(cyl([0.6, 0, 0], [0.6, 2.0, 0], 0.04, 0.04, "frame"), ...floorMat([0, 0, 0], 1.2, 0.6));
    return P;
  },
});

function straightArm(B, s, rope) {
  const tr = { pos: [0, STAND - 0.05, 0], pitch: 28, neck: [-16, 0, 0], scapL: [mix(0.03, -0.02, s), 0], scapR: [mix(0.03, -0.02, s), 0] };
  B.trunk(tr);
  feet(B, { x: 0.08, w: 0.13, out: 8 });
  const tw = cableTower([0.95, 0, 0], 2.05, [-1, 0, 0]);
  const shM = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const a = mix(rope ? 80 : 75, rope ? -8 : 2, s);
  const d = [Math.sin(rad(a)), -Math.cos(rad(a)), 0];
  const c = add(shM, mul(d, ARM * 0.97));
  const w = rope ? mix(0.06, 0.13, s) : 0.26;
  for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * w]), [-1, 0.1, sg(sd) * 0.5]);
  return [...tw.prims, cable(tw.pulley, c), ...(rope ? ropeHandle(c, norm(sub(c, tw.pulley)), [0, 0, 1], w).slice(0, 2) : straightHandle(c, [0, 0, 1], 0.6))];
}
def({ id: "straight-arm-lat-pulldown-cable", title: "Straight Arm Lat Pulldown (Cable)", nl: "Straight-arm pulldown (kabel)", group: "Lats", muscles: mus("lats|triceps,shoulders_rear,abs"), equipment: "Kabel", cam: { az: 28, el: 6 }, aliases: ["Straight-arm Pulldown", "Straight Arm Pulldown"], pose: (t, B) => straightArm(B, repUp(t), false) });
def({ id: "rope-straight-arm-pulldown", title: "Rope Straight Arm Pulldown", nl: "Straight-arm pulldown (touw)", group: "Lats", muscles: mus("lats|triceps,shoulders_rear,abs"), equipment: "Kabel", cam: { az: 28, el: 6 }, pose: (t, B) => straightArm(B, repUp(t), true) });

def({
  id: "pullover-dumbbell", title: "Pullover (Dumbbell)", nl: "Pullover (dumbbell)", group: "Lats", muscles: mus("lats,chest|triceps"), equipment: "Dumbbell", cam: { az: 55, el: 22 }, aliases: ["Dumbbell Pullover"],
  pose(t, B) {
    const P = lie(B, 0);
    const s = repDown(t);
    const shM = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
    const X = B.dir("thorax", [1, 0, 0]), Y = B.dir("thorax", [0, 1, 0]);
    const a = mix(8, 105, s);
    const d = norm(add(mul(X, Math.cos(rad(a))), mul(Y, Math.sin(rad(a)))));
    const c = add(shM, mul(d, ARM * 0.9));
    for (const sd of SIDES) B.arm(sd, add(c, mul(B.dir("thorax", [0, 0, 1]), sg(sd) * 0.045)), add(mul(Y, -0.3), B.dir("thorax", [0, 0, sg(sd)])));
    P.push(...dumbbell(add(c, mul(d, 0.06)), d, { head: 0.06, w: 0.07 }));
    return P;
  },
});
def({
  id: "pullover-machine", title: "Pullover (Machine)", nl: "Pullover (machine)", group: "Lats", muscles: mus("lats|chest,triceps"), equipment: "Machine", cam: { az: 30, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, 0.6, 0], pitch: -10, neck: [5, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.42, 0, sg(sd) * 0.18], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
    const P = [box([0, 0.5, 0], [0.42, 0.08, 0.4], "pad"), box(B.pt("thorax", [-0.15, 0.14, 0]), [0.08, 0.72, 0.36], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03), box([-0.15, 0.24, 0], [0.4, 0.46, 0.3], "machine"), box([-0.35, 1.0, 0], [0.12, 2.0, 0.8], "machine")];
    const a = mix(170, 70, s);
    for (const sd of SIDES) {
      const d = norm(add(B.dir("thorax", [Math.sin(rad(a)) * 0.6, -Math.cos(rad(a)), sg(sd) * 0.35]), [0, 0, 0]));
      B.armFK(sd, d, 95, B.dir("thorax", [0.2, 1, -sg(sd) * 0.5]));
      const el = B.elbow(sd);
      P.push(ell(el, [0.06, 0.09, 0.06], "pad"), cyl(el, [-0.1, B.shoulder(sd)[1], sg(sd) * 0.3], 0.022, 0.022, "frame"));
    }
    return P;
  },
});

// ---------- rows ----------
function bentRow(B, s, o = {}) {
  const lean = o.lean ?? 52;
  const tr = { pos: [0, STAND - 0.11, 0], pitch: lean, neck: [-lean * 0.55, 0, 0], scapL: [0, mix(0.03, -0.04, s)], scapR: [0, mix(0.03, -0.04, s)] };
  balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.55), 0.05);
  feet(B, { x: 0.03, w: 0.14, out: 10 });
  const P = [];
  const w = o.w ?? 0.26;
  const hangY = B.shoulder("L")[1] - Math.sqrt(ARM * ARM * 0.98 - (w - DIM.shW) ** 2);
  const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const low = clearOfLegs(B, [sh[0], hangY, 0], "L", 0.03);
  const high = B.pt("lumbar", [0.15, 0.17, 0]);
  const c = lerp(low, high, s);
  if (o.load === "bb") { gripBar(B, c, w, (sd) => [-0.6, 0.6, sg(sd) * 0.3].map((v, i) => (i === 1 ? 0.5 : v))); P.push(...barbell(c)); }
  else if (o.load === "db" || o.load === "band") {
    for (const sd of SIDES) {
      const g = add(c, [0, 0, sg(sd) * 0.18]);
      B.arm(sd, g, [-0.6, 0.5, sg(sd) * 0.2]);
      if (o.load === "db") P.push(...dumbbell(g, [1, 0, 0]));
      else P.push(band(B.ball(sd), g));
    }
  }
  return P;
}
def({ id: "bent-over-row-barbell", title: "Bent Over Row (Barbell)", nl: "Bent-over row (stang)", group: "Bovenrug", muscles: mus(ROW), equipment: "Stang", cam: { az: 30, el: 8 }, aliases: ["Barbell Row", "Barbell Bent Over Row", "Bent Over Row"], pose: (t, B) => bentRow(B, repUp(t), { load: "bb" }) });
def({ id: "bent-over-row-dumbbell", title: "Bent Over Row (Dumbbell)", nl: "Bent-over row (dumbbells)", group: "Bovenrug", muscles: mus(ROW), equipment: "Dumbbell", cam: { az: 30, el: 8 }, pose: (t, B) => bentRow(B, repUp(t), { load: "db" }) });
def({ id: "bent-over-row-band", title: "Bent Over Row (Band)", nl: "Bent-over row (elastiek)", group: "Bovenrug", muscles: mus(ROW), equipment: "Elastiek", cam: { az: 30, el: 8 }, pose: (t, B) => bentRow(B, repUp(t), { load: "band" }) });
def({
  id: "pendlay-row-barbell", title: "Pendlay Row (Barbell)", nl: "Pendlay row", group: "Bovenrug", muscles: mus("upper_back,lats|biceps,lower_back,shoulders_rear"), equipment: "Stang", cam: { az: 30, el: 8, zoom: 0.82 }, aliases: ["Pendlay Row"], dur: 2.4,
  pose(t, B) {
    const s = rep(t, { hold0: 0.18, go: 0.28, hold1: 0.06 });
    const lean = 80;
    const tr = { pos: [0, 0.7, 0], pitch: lean, neck: [-lean * 0.55, 0, 0], scapL: [0, mix(0.03, -0.04, s)], scapR: [0, mix(0.03, -0.04, s)] };
    B.trunk(tr);
    const hangY = B.shoulder("L")[1] - Math.sqrt(ARM * ARM * 0.98 - 0.01);
    tr.pos[1] += 0.225 - hangY;
    balanceX(B, tr, (B) => B.shoulder("L"), 0.08);
    feet(B, { x: 0.0, w: 0.15, out: 10 });
    const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
    const low = clearOfLegs(B, [sh[0], 0.225, 0], "L", 0.03);
    const c = lerp(low, B.pt("lumbar", [0.17, 0.18, 0]), s);
    gripBar(B, c, 0.27, (sd) => [-0.6, 0.5, sg(sd) * 0.3]);
    return barbell(c);
  },
});
function landmineRow(B, s, kind) {
  const lean = 48;
  const tr = { pos: [0, STAND - 0.13, 0], pitch: lean, neck: [-lean * 0.55, 0, 0], scapL: [0, mix(0.03, -0.04, s)], scapR: [0, mix(0.03, -0.04, s)] };
  balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.55), 0.0);
  const P = [];
  const piv = [-1.5, 0.04, 0];
  if (kind === "meadows") {
    B.trunk({ ...tr, pos: [tr.pos[0], tr.pos[1], 0.05], yaw: 90, pitch: lean });
    B.stand("L", [0.25, 0, 0.35], [0, 0, 1], [0.2, 0, 1]);
    B.stand("R", [-0.2, 0, -0.1], [0, 0, 1], [0, 0, 1]);
    const sh = B.shoulder("L");
    const g = lerp(add(sh, [0, -ARM * 0.95, 0.0]), add(B.pt("thorax", [0.0, 0.05, 0.24]), [0, 0, 0]), s);
    B.arm("L", g, [0.4, 0.6, -0.3]);
    B.arm("R", add(B.knee("L"), [0.0, 0.12, 0.0]), [0, 0, -1]);
    const end = [g[0], g[1], g[2]];
    P.push(cyl([end[0], 0.04, -1.5], add(end, [0, 0, 0.3]), 0.015, 0.015, "steel"), cyl(add(end, [0, 0.0, 0.12]), add(end, [0, 0, 0.16]), 0.2, 0.2, "rubber"), box([end[0], 0.04, -1.5], [0.2, 0.08, 0.2], "frame"));
    return P;
  }
  feet(B, { x: 0.03, w: 0.18, out: 12 });
  const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const low = clearOfLegs(B, [sh[0] + 0.03, B.shoulder("L")[1] - ARM * 0.97, 0], "L", 0.06);
  const c = lerp(low, B.pt("lumbar", [0.18, 0.2, 0]), s);
  if (kind === "tbar") {
    for (const sd of SIDES) B.arm(sd, add(c, [0.0, 0, sg(sd) * 0.12]), [-0.6, 0.5, sg(sd) * 0.3]);
    const d = norm(sub(c, piv));
    P.push(cyl(piv, add(c, mul(d, 0.3)), 0.016, 0.016, "steel"), cyl(add(c, [0, 0, -0.14]), add(c, [0, 0, 0.14]), 0.017, 0.017, "steel"), cyl(add(c, mul(d, 0.12)), add(c, mul(d, 0.17)), 0.2, 0.2, "rubber"), box(piv, [0.2, 0.08, 0.2], "frame"));
  } else {
    for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.035]), [-0.6, 0.5, sg(sd) * 0.4]);
    const d = norm(sub(c, piv));
    P.push(cyl(piv, add(c, mul(d, 0.22)), 0.016, 0.016, "steel"), cyl(add(c, mul(d, 0.08)), add(c, mul(d, 0.13)), 0.2, 0.2, "rubber"), box(piv, [0.2, 0.08, 0.2], "frame"));
  }
  return P;
}
def({ id: "t-bar-row", title: "T Bar Row", nl: "T-bar row", group: "Bovenrug", muscles: mus(ROW), equipment: "Stang", cam: { az: 30, el: 8 }, aliases: ["T-Bar Row"], pose: (t, B) => landmineRow(B, repUp(t), "tbar") });
def({ id: "landmine-row", title: "Landmine Row", nl: "Landmine row", group: "Bovenrug", muscles: mus(ROW), equipment: "Stang", cam: { az: 30, el: 8 }, pose: (t, B) => landmineRow(B, repUp(t), "lm") });
def({ id: "meadows-rows-barbell", title: "Meadows Rows (Barbell)", nl: "Meadows row", group: "Bovenrug", muscles: mus(ROW), equipment: "Stang", cam: { az: 120, el: 10 }, pose: (t, B) => landmineRow(B, repUp(t), "meadows") });

function oneArmRow(B, s, o = {}) {
  // left knee + left hand on the bench, row with the right arm
  B.trunk({ pos: [-0.05, 0.86, 0.02], pitch: 78, neck: [-36, 0, 0], roll: 0, scapR: [0, mix(0.03, -0.05, s)] });
  const hipL = B.hip("L");
  B.leg("L", [hipL[0] - 0.4, 0.53, 0.1], [0.1, -1, 0], { f: [-1, 0, 0], u: [0, -1, 0] });
  B.stand("R", [0.05, 0, -0.3], toeDir("R", 10), [1, 0, -0.3]);
  const shL = B.shoulder("L");
  B.arm("L", [shL[0] + 0.05, 0.495, 0.17], [-1, 0, 0.3], [0, 1, 0]);
  const shR = B.shoulder("R");
  const low = add(shR, [0.02, -ARM * 0.96, -0.02]);
  const high = B.pt("lumbar", [0.12, 0.12, -0.2]);
  const g = lerp(low, high, s);
  B.arm("R", g, [-0.7, 0.7, -0.1]);
  const P = bench([-0.05, 0.46, 0.15], { dir: [1, 0, 0], L: 1.2 });
  if (o.kb) P.push(...kettlebell(g, [0, 1, 0], [1, 0, 0]));
  else P.push(...dumbbell(g, [1, 0, 0]));
  return P;
}
def({ id: "dumbbell-row", title: "Dumbbell Row", nl: "Dumbbell row (één arm)", group: "Bovenrug", muscles: mus(ROW), equipment: "Dumbbell", cam: { az: -35, el: 12 }, aliases: ["One Arm Row", "One Arm Dumbbell Row", "Single Arm Dumbbell Row"], pose: (t, B) => oneArmRow(B, repUp(t)) });

def({
  id: "gorilla-row-kettlebell", title: "Gorilla Row (Kettlebell)", nl: "Gorilla row (kettlebell)", group: "Bovenrug", muscles: mus(ROW), equipment: "Kettlebell", cam: { az: 40, el: 10 }, dur: 3,
  pose(t, B) {
    const tr = { pos: [0, 0.72, 0], pitch: 62, neck: [-34, 0, 0] };
    balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.55), 0.02);
    feet(B, { x: 0.02, w: 0.32, out: 22 });
    const P = [];
    for (const sd of SIDES) {
      const ph = sd === "L" ? t : (t + 0.5) % 1;
      const s = rep(ph, { hold0: 0.05, go: 0.22, hold1: 0.06 }) * (ph < 0.5 ? 1 : 0);
      const sh = B.shoulder(sd);
      const low = [sh[0] + 0.03, 0.14, sg(sd) * 0.1];
      const g = lerp(low, B.pt("lumbar", [0.12, 0.14, sg(sd) * 0.18]), s);
      B.arm(sd, g, [-0.6, 0.6, sg(sd) * 0.2]);
      P.push(...kettlebell(g, [0, 1, 0], [1, 0, 0]));
    }
    return P;
  },
});
def({
  id: "renegade-row-dumbbell", title: "Renegade Row (Dumbbell)", nl: "Renegade row", group: "Bovenrug", muscles: mus("upper_back,lats|abs,obliques,biceps,triceps"), equipment: "Dumbbell", cam: { az: 30, el: 14 }, dur: 3.2,
  pose(t, B) {
    const half = t < 0.5 ? "L" : "R";
    const s = rep((t % 0.5) * 2, { hold0: 0.1, go: 0.35, hold1: 0.1 });
    plankRow(B);
    const P = [];
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const base = [sh[0] + 0.03, 0.09, sg(sd) * 0.2];
      const g = sd === half ? lerp(base, B.pt("lumbar", [0.12, 0.18, sg(sd) * 0.2]), s) : base;
      B.arm(sd, g, sd === half ? [-0.5, 0.6, sg(sd) * 0.2] : [-0.7, 0.2, sg(sd) * 0.8]);
      P.push(...dumbbell(g, [1, 0, 0], { head: 0.055, w: 0.07 }));
    }
    return [...P, ...floorMat([-0.4, 0, 0], 1.9, 0.7)];
  },
});
function plankRow(B) {
  const pivot = [-1.05, 0.1, 0];
  const Lb = LEG + DIM.hipDrop + DIM.lumbarBase + DIM.lumbar + DIM.shY;
  const shY = 0.09 + ARM * 0.95;
  const dy = shY - pivot[1];
  const dx = Math.sqrt(Lb * Lb - dy * dy);
  const sh = add(pivot, [dx, dy, 0]);
  const u = norm(sub(sh, pivot));
  const pitch = (Math.atan2(u[0], u[1]) * 180) / Math.PI;
  const hip = add(pivot, mul(u, LEG));
  B.trunk({ pos: add(hip, mul(u, DIM.hipDrop)), pitch, neck: [-14, 0, 0] });
  for (const sd of SIDES) { const ft = B.foot("ball", [-1.15, 0, sg(sd) * 0.2], [1, 0, 0], 72); B.leg(sd, add(B.hip(sd), mul(norm(sub(ft.ankle, B.hip(sd))), LEG * 0.999)), [0, -1, 0], ft); }
}

function seatedRow(B, s, o = {}) {
  const lean = mix(14, -6, s);
  B.trunk({ pos: [0, 0.18, 0], pitch: lean, neck: [-lean * 0.3, 0, 0], scapL: [0, mix(0.04, -0.045, s)], scapR: [0, mix(0.04, -0.045, s)] });
  for (const sd of SIDES) B.stand(sd, [0.72, 0.18, sg(sd) * 0.14], [0, 1, sg(sd) * 0.1], [0.3, 1, sg(sd) * 0.3], 0, "flat", [-1, 0.25, 0]);
  const P = [box([0.0, 0.12, 0], [1.2, 0.08, 0.36], "pad", undefined, 0.025, 1), cyl([0, 0, 0], [0, 0.08, 0], 0.04, 0.04, "frame"), { k: "box", c: [0.82, 0.3, 0], R: frameXY([0.25, 1, 0], [-1, 0.25, 0]).map((v) => v), s: [0.04, 0.36, 0.5], m: "iron", rr: 0.01, fit: 1 }];
  const pul = [1.25, 0.5, 0];
  const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const ext = add(sh, mul(norm(sub(pul, sh)), ARM * 0.96));
  const pulled = B.pt("lumbar", [0.2, 0.15, 0]);
  const c = lerp(ext, pulled, s);
  const w = o.w ?? 0.06;
  for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * w]), [-1, 0.0, sg(sd) * (w > 0.15 ? 0.8 : 0.2)]);
  if (o.handle === "bar") P.push(...straightHandle(c, [0, 0, 1], o.wide ? 0.95 : 0.55));
  else if (o.single) {}
  else P.push(cyl(add(c, [0, 0, -0.06]), add(c, [0, 0, 0.06]), 0.016, 0.016, "steel"), cyl(c, add(c, [0.12, 0, 0]), 0.014, 0.014, "steel"));
  P.push(cable(add(c, [0.12, 0, 0]), pul), box([1.35, 0.9, 0], [0.18, 1.8, 0.3], "frame"), box([1.35, 0.45, 0], [0.22, 0.7, 0.3], "iron"));
  return P;
}
def({ id: "seated-cable-row-v-grip-cable", title: "Seated Cable Row - V Grip (Cable)", nl: "Seated cable row (V-greep)", group: "Bovenrug", muscles: mus(ROW), equipment: "Kabel", cam: { az: 35, el: 10 }, aliases: ["Seated Cable Row", "Cable Row", "Seated Row"], pose: (t, B) => seatedRow(B, repUp(t)) });
def({ id: "seated-cable-row-bar-grip", title: "Seated Cable Row - Bar Grip", nl: "Seated cable row (stang)", group: "Bovenrug", muscles: mus(ROW), equipment: "Kabel", cam: { az: 35, el: 10 }, pose: (t, B) => seatedRow(B, repUp(t), { handle: "bar", w: 0.22 }) });
def({ id: "seated-cable-row-bar-wide-grip", title: "Seated Cable Row - Bar Wide Grip", nl: "Seated cable row (brede greep)", group: "Bovenrug", muscles: mus("upper_back,shoulders_rear|lats,biceps,traps"), equipment: "Kabel", cam: { az: 35, el: 10 }, pose: (t, B) => seatedRow(B, repUp(t), { handle: "bar", wide: true, w: 0.4 }) });

function machineRow(B, s, o = {}) {
  B.trunk({ pos: [0, 0.6, 0], pitch: 6, neck: [-3, 0, 0], scapL: [0, mix(0.04, -0.045, s)], scapR: [0, mix(0.04, -0.045, s)] });
  for (const sd of SIDES) B.stand(sd, [0.38, 0, sg(sd) * 0.16], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
  const P = [box([0, 0.5, 0], [0.42, 0.08, 0.42], "pad"), box(B.pt("thorax", [0.2, 0.12, 0]), [0.07, 0.42, 0.34], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03), box([0.05, 0.24, 0], [0.3, 0.46, 0.3], "machine"), box([0.85, 0.8, 0], [0.14, 1.6, 0.8], "machine")];
  const hy = o.high ? 0.3 : o.low ? 0.02 : 0.16;
  for (const sd of SIDES) {
    if (o.single && sd === "R") { B.arm("R", B.pt("thorax", [0.25, 0.05, -0.2]), [-0.4, -1, -0.6]); continue; }
    const sh = B.shoulder(sd);
    const ext = add(sh, mul(norm([1, o.high ? 0.35 : o.low ? -0.35 : -0.05, sg(sd) * 0.08]), ARM * 0.95));
    const ph = o.iso ? (sd === "L" ? s : s) : s;
    const g = lerp(ext, B.pt("thorax", [0.15, hy, sg(sd) * 0.24]), ph);
    B.arm(sd, g, [-1, o.high ? 0.6 : 0, sg(sd) * (o.high ? 0.9 : 0.3)], o.neutral ? [0, 0, sg(sd)] : [0, 1, 0]);
    if (o.cable) P.push(cable([0.8, g[1], sg(sd) * 0.15], g), ...dHandle(g, [0, 1, 0]));
    else P.push(cyl(add(g, [0, -0.06, 0]), add(g, [0, 0.06, 0]), 0.018, 0.018, "steel"), cyl(add(g, [0, 0.06, 0]), [0.75, 1.3, sg(sd) * 0.3], 0.025, 0.025, "frame"));
  }
  return P;
}
def({ id: "seated-row-machine", title: "Seated Row (Machine)", nl: "Seated row (machine)", group: "Bovenrug", muscles: mus(ROW), equipment: "Machine", cam: { az: 35, el: 10 }, aliases: ["Machine Row", "Chest Supported Row", "Machine Chest-Supported Row", "Chest-Supported Row"], pose: (t, B) => machineRow(B, repUp(t), { neutral: true }) });
def({ id: "iso-lateral-row-machine", title: "Iso-Lateral Row (Machine)", nl: "Iso-lateral row (machine)", group: "Bovenrug", muscles: mus(ROW), equipment: "Machine", cam: { az: 35, el: 10 }, pose: (t, B) => machineRow(B, repUp(t), { neutral: true }) });
def({ id: "iso-lateral-high-row-machine", title: "Iso-Lateral High Row (Machine)", nl: "Iso-lateral high row (machine)", group: "Bovenrug", muscles: mus("lats,upper_back|biceps,shoulders_rear"), equipment: "Machine", cam: { az: 35, el: 10 }, pose: (t, B) => machineRow(B, repUp(t), { high: true }) });
def({ id: "iso-lateral-low-row", title: "Iso-Lateral Low Row", nl: "Iso-lateral low row (machine)", group: "Bovenrug", muscles: mus("lats,upper_back|biceps"), equipment: "Machine", cam: { az: 35, el: 10 }, pose: (t, B) => machineRow(B, repUp(t), { low: true, neutral: true }) });
def({ id: "single-arm-cable-row", title: "Single Arm Cable Row", nl: "Cable row (één arm)", group: "Bovenrug", muscles: mus(ROW), equipment: "Kabel", cam: { az: 35, el: 10 }, pose: (t, B) => machineRow(B, repUp(t), { single: true, cable: true, neutral: true }) });

def({
  id: "chest-supported-incline-row-dumbbell", title: "Chest Supported Incline Row (Dumbbell)", nl: "Incline row met borststeun (dumbbells)", group: "Bovenrug", muscles: mus(ROW), equipment: "Dumbbell", cam: { az: 45, el: 12 }, aliases: ["Chest Supported Dumbbell Row", "Incline Dumbbell Row"],
  pose(t, B) {
    const s = repUp(t);
    const a = 40;
    B.trunk({ pos: [-0.22, 0.62, 0], pitch: 90 - a, neck: [-8, 0, 0], scapL: [0, mix(0.03, -0.045, s)], scapR: [0, mix(0.03, -0.045, s)] });
    for (const sd of SIDES) B.stand(sd, [-0.55, 0, sg(sd) * 0.16], toeDir(sd, 8), [1, 0, sg(sd) * 0.2], 30, "ball");
    const P = adjBench([-0.1, 0.47, 0], { angle: a, dir: [-1, 0, 0] });
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const g = lerp(add(sh, [0.05, -ARM * 0.96, sg(sd) * 0.02]), B.pt("lumbar", [0.2, 0.22, sg(sd) * 0.2]), s);
      B.arm(sd, g, [-0.5, 0.6, sg(sd) * 0.3]);
      P.push(...dumbbell(g, [1, 0, 0]));
    }
    return P;
  },
});
def({
  id: "inverted-row", title: "Inverted Row", nl: "Inverted row", group: "Bovenrug", muscles: mus(ROW), equipment: "Stang", cam: { az: 30, el: 6 }, aliases: ["Inverted Row", "Australian Pull Up"],
  pose(t, B) { const s = repUp(t); return invRow(B, s, false); },
});
def({ id: "low-row-suspension", title: "Low Row (Suspension)", nl: "Row (TRX)", group: "Bovenrug", muscles: mus(ROW), equipment: "TRX", cam: { az: 30, el: 6 }, aliases: ["TRX Row"], pose: (t, B) => invRow(B, repUp(t), true) });
function invRow(B, s, trx) {
  const pivot = [0.9, 0.08, 0];
  const Lb = LEG + DIM.hipDrop + DIM.lumbarBase + DIM.lumbar + DIM.shY;
  const S = (th) => add(pivot, [-Lb * Math.sin(rad(th)), Lb * Math.cos(rad(th)), 0]);
  const anchor = [1.7, 2.5, 0];
  let th, bar = [-0.2, 1.0, 0];
  if (trx) th = mix(42, 24, s);
  else {
    // Body hangs UNDER the bar, heels on the floor. Bottom: arms straight up
    // from the chest to the bar; top: chest pulled up to the bar.
    const th0 = 66;
    bar = add(S(th0), mul([Math.cos(rad(th0)), Math.sin(rad(th0)), 0], ARM * 0.97));
    const thMin = (Math.atan2(pivot[0] - bar[0], bar[1] - pivot[1]) * 180) / Math.PI; // shoulders closest to the bar
    const d = mix(ARM * 0.97, 0.17, s);
    let lo = thMin, hi = th0; // distance to the bar grows from lo to hi
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (len(sub(S(m), bar)) < d) lo = m; else hi = m; }
    th = (lo + hi) / 2;
  }
  const u = [-Math.sin(rad(th)), Math.cos(rad(th)), 0];
  const face = [Math.cos(rad(th)), Math.sin(rad(th)), 0];
  const hip = add(pivot, mul(u, LEG));
  B.trunk({ pos: add(hip, mul(u, DIM.hipDrop)), pitch: -th, neck: [th * 0.25, 0, 0], scapL: [0, mix(0.04, -0.045, s)], scapR: [0, mix(0.04, -0.045, s)] });
  for (const sd of SIDES) B.leg(sd, add(pivot, [0, 0, sg(sd) * 0.1]), face, { f: norm(add(face, mul(u, -0.2))), u });
  const P = [];
  if (trx) {
    for (const sd of SIDES) {
      const ch = B.pt("thorax", [0.14, 0.18, sg(sd) * 0.24]);
      const dir = norm(sub(anchor, ch));
      const g = add(ch, mul(dir, (1 - s) * ARM * 0.85));
      B.arm(sd, g, [-0.3, -1, sg(sd) * 0.6]);
      P.push(cyl(anchor, add(g, mul(dir, 0.05)), 0.012, 0.012, "band"), cyl(add(g, [0, 0, -0.05]), add(g, [0, 0, 0.05]), 0.018, 0.018, "iron"));
    }
    return P;
  }
  for (const sd of SIDES) B.arm(sd, [bar[0], bar[1], sg(sd) * 0.3], [-0.2, -1, sg(sd) * 0.6]);
  P.push(cyl([bar[0], bar[1], -0.7], [bar[0], bar[1], 0.7], 0.016, 0.016, "steel"), ...[-1, 1].map((k) => box([bar[0], bar[1] / 2, k * 0.72], [0.06, bar[1], 0.06], "frame")));
  return P;
}
