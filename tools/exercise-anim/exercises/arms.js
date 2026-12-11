// Biceps, triceps, forearms.
import { def, mus, feet, balanceX, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG, cross, dot, len } from "./lib.js";
import { holdLoad, hangWorld } from "./hold.js";
import { repDown, repUp, rep, keys, smooth, frameYX, frameXY, rotv, wave } from "../engine/core.js";
import { barbell, bench, adjBench, box, cyl, ell, dumbbell, plate, cableTower, cable, dHandle, band, kettlebell, ropeHandle, straightHandle, floorMat } from "../engine/equip.js";
import { slug } from "./legs.js";
import { lie } from "./chest.js";

const BI = "biceps|forearms";
const TRI = "triceps";
const standTall = (B, o = {}) => { B.trunk({ pos: [o.x ?? 0, STAND - 0.01, 0], pitch: o.lean ?? 0, neck: [o.neck ?? 0, 0, 0], scapL: [0, -0.01], scapR: [0, -0.01] }); feet(B, { x: 0.03, w: 0.13, out: 8 }); };

/** Curl one arm: upper arm along `up` (default down the body), elbow from e0 to e1. */
function curlArm(B, sd, s, o = {}) {
  const T = (v) => B.dir("thorax", v);
  const upper = o.upper ? o.upper(sd) : norm(add(T([0.04, -1, 0]), T([0, 0, sg(sd) * 0.1])));
  const e = mix(o.e0 ?? 8, o.e1 ?? 140, s);
  const toward = o.toward ? o.toward(sd) : norm(add(T([1, 0, 0]), T([0, 0, -sg(sd) * (o.cross ? 0.6 : 0.05)])));
  B.armFK(sd, upper, e, toward, o.palm ? o.palm(sd) : null);
  return B.hand(sd);
}
function curl(B, s, o) {
  const P = [];
  const T = (v) => B.dir("thorax", v);
  for (const sd of SIDES) {
    let ss = s;
    if (o.alt) ss = sd === "L" ? keys(s, [[0, 0], [1, 1]]) : 0;
    if (o.single && sd === "R") { B.hang("R", 0.0, 0.05, 6); continue; }
    const h = curlArm(B, sd, ss, o);
    const fd = norm(sub(h, B.elbow(sd)));
    if (o.load === "db" || o.load === "zottman") P.push(...dumbbell(h, T([0, 0, 1])));
    else if (o.load === "hammer") P.push(...dumbbell(h, norm(cross(T([0, 0, 1]), fd))));
    else if (o.load === "kb") P.push(...kettlebell(h, mul(norm(cross(T([0, 0, sg(sd)]), fd)), -1), T([0, 0, 1])));
  }
  if (["bb", "ez", "cable-bar", "rope", "plate", "band", "machine", "suspension"].includes(o.load)) {
    const c = lerp(B.hand("L"), B.hand("R"), 0.5);
    if (o.load === "bb") P.push(...barbell(c, [0, 0, 1], { plate: 0.16 }));
    else if (o.load === "ez") P.push(...barbell(c, [0, 0, 1], { kind: "ez" }));
    else if (o.load === "cable-bar") P.push(...straightHandle(c, [0, 0, 1], 0.45), cable([0.55, 0.15, 0], c), box([0.65, 1.0, 0], [0.16, 2.0, 0.16], "frame"));
    else if (o.load === "rope") P.push(...ropeHandle(c, norm(sub(c, [0.55, 0.15, 0])), [0, 0, 1], 0.07).slice(0, 2), cable([0.55, 0.15, 0], c), box([0.65, 1.0, 0], [0.16, 2.0, 0.16], "frame"));
    else if (o.load === "plate") P.push(cyl(add(c, [-0.02, 0, 0]), add(c, [0.02, 0, 0]), 0.2, 0.2, "rubber"));
    else if (o.load === "band") for (const sd of SIDES) P.push(band(B.ball(sd), B.hand(sd)));
  }
  return P;
}
const CURLS = [
  ["Bicep Curl (Dumbbell)", "Biceps curl (dumbbells)", { load: "db" }, ["Dumbbell Curl", "Dumbbell Bicep Curls", "Bicep Curl", "Biceps Curl"]],
  ["Bicep Curl (Barbell)", "Biceps curl (stang)", { load: "bb" }, ["Barbell Curl"]],
  ["EZ Bar Biceps Curl", "Biceps curl (EZ-stang)", { load: "ez" }, ["EZ Bar Curl", "EZ-Bar Curl"]],
  ["Bicep Curl (Cable)", "Biceps curl (kabel)", { load: "cable-bar" }, ["Cable Curl"]],
  ["Rope Cable Curl", "Cable curl met touw", { load: "rope" }, ["Rope Curl"]],
  ["Hammer Curl (Dumbbell)", "Hammer curl (dumbbells)", { load: "hammer" }, ["Hammer Curl", "Dumbbell Hammer Curl"], "biceps,forearms"],
  ["Hammer Curl (Cable)", "Hammer curl (kabel)", { load: "rope" }, [], "biceps,forearms"],
  ["Hammer Curl (Band)", "Hammer curl (elastiek)", { load: "band" }, [], "biceps,forearms"],
  ["Cross Body Hammer Curl", "Cross-body hammer curl", { load: "hammer", cross: true, alt: true }, [], "biceps,forearms"],
  ["Pinwheel Curl (Dumbbell)", "Pinwheel curl", { load: "hammer", cross: true }, [], "biceps,forearms"],
  ["Kettlebell Curl", "Kettlebell curl", { load: "kb" }, []],
  ["Plate Curl", "Plate curl", { load: "plate" }, [], "biceps,forearms"],
  ["Reverse Curl (Barbell)", "Reverse curl (stang)", { load: "bb", palm: (sd) => [0, 1, 0] }, ["Reverse Barbell Curl"], "forearms,biceps"],
  ["Reverse Curl (Dumbbell)", "Reverse curl (dumbbells)", { load: "db" }, [], "forearms,biceps"],
  ["Reverse Curl (Cable)", "Reverse curl (kabel)", { load: "cable-bar" }, [], "forearms,biceps"],
  ["Zottman Curl (Dumbbell)", "Zottman curl", { load: "zottman" }, [], "biceps,forearms"],
  ["Bicep Curl (Machine)", "Biceps curl (machine)", { load: "machine", preacher: true }, ["Machine Curl"]],
];
for (const [title, nl, o, aliases, m] of CURLS) {
  def({
    id: slug(title), title, nl, group: "Biceps", muscles: mus(m || BI), equipment: { db: "Dumbbell", bb: "Stang", ez: "EZ-stang", "cable-bar": "Kabel", rope: "Kabel", hammer: "Dumbbell", band: "Elastiek", kb: "Kettlebell", plate: "Halterschijf", zottman: "Dumbbell", machine: "Machine" }[o.load], cam: { az: 32, el: 6 }, aliases,
    pose(t, B) {
      if (o.preacher) return preacher(B, repUp(t), "machine");
      const s = repUp(t);
      standTall(B, { x: o.load === "cable-bar" || o.load === "rope" ? -0.05 : 0 });
      if (o.alt) {
        const P = [];
        for (const sd of SIDES) { const ph = sd === "L" ? t : (t + 0.5) % 1; const ss = rep(ph, { hold0: 0.02, go: 0.22, hold1: 0.04 }) * (ph < 0.5 ? 1 : 0); const h = curlArm(B, sd, ss, o); P.push(...dumbbell(h, norm(cross(B.dir("thorax", [0, 0, 1]), norm(sub(h, B.elbow(sd))))))); }
        return P;
      }
      return curl(B, s, o);
    },
  });
}
def({
  id: "21s-bicep-curl", title: "21s Bicep Curl", nl: "21s biceps curl", group: "Biceps", muscles: mus(BI), equipment: "Stang", cam: { az: 32, el: 6 }, dur: 4.2,
  pose(t, B) {
    standTall(B);
    const k = Math.floor(t * 3), u = (t * 3) % 1;
    const r = rep(u, { hold0: 0.05, go: 0.4, hold1: 0.05 });
    const s = k === 0 ? r * 0.5 : k === 1 ? 0.5 + r * 0.5 : r;
    return curl(B, s, { load: "bb" });
  },
});
def({
  id: "drag-curl", title: "Drag Curl", nl: "Drag curl", group: "Biceps", muscles: mus(BI), equipment: "Stang", cam: { az: 30, el: 6 },
  pose(t, B) {
    const s = repUp(t);
    standTall(B);
    const c = lerp(B.pt("pelvis", [0.15, 0.0, 0]), B.pt("thorax", [0.16, 0.12, 0]), s);
    for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.2]), B.dir("thorax", [-1, -0.4, sg(sd) * 0.4]));
    return barbell(c, [0, 0, 1], { plate: 0.16 });
  },
});
def({
  id: "waiter-curl-dumbbell", title: "Waiter Curl (Dumbbell)", nl: "Waiter curl", group: "Biceps", muscles: mus(BI), equipment: "Dumbbell", cam: { az: 32, el: 6 },
  pose(t, B) {
    const s = repUp(t);
    standTall(B);
    for (const sd of SIDES) curlArm(B, sd, s, { upper: (sd) => norm(B.dir("thorax", [0.05, -1, sg(sd) * 0.05])), toward: () => B.dir("thorax", [1, 0, 0]) });
    const c = lerp(B.hand("L"), B.hand("R"), 0.5);
    return dumbbell(add(c, B.dir("thorax", [0.02, 0.09, 0])), norm(sub(c, lerp(B.elbow("L"), B.elbow("R"), 0.5))).map((v) => v), { head: 0.06, w: 0.06 });
  },
});
def({
  id: "overhead-curl-cable", title: "Overhead Curl (Cable)", nl: "Overhead curl (kabel)", group: "Biceps", muscles: mus("biceps"), equipment: "Kabel", cam: { az: 80, el: 6 },
  pose(t, B) {
    const s = repUp(t);
    standTall(B);
    const P = [];
    for (const sd of SIDES) {
      const T = (v) => B.dir("thorax", v);
      const h = curlArm(B, sd, s, { upper: (sd) => norm(T([0.1, 0.25, sg(sd)])), e0: 10, e1: 125, toward: () => T([0, 1, 0]) });
      const pul = [0.0, 1.9, sg(sd) * 1.0];
      P.push(cable(pul, h), ...dHandle(h, [1, 0, 0]), box([0, 1.0, sg(sd) * 1.08], [0.16, 2.0, 0.12], "frame"));
    }
    return P;
  },
});
def({
  id: "single-arm-curl-cable", title: "Single Arm Curl (Cable)", nl: "Cable curl (één arm)", group: "Biceps", muscles: mus(BI), equipment: "Kabel", cam: { az: 32, el: 6 },
  pose(t, B) {
    const s = repUp(t);
    standTall(B, { x: -0.05 });
    B.hang("R", 0.02, 0.05, 6);
    const h = curlArm(B, "L", s, {});
    return [cable([0.55, 0.15, 0.15], h), ...dHandle(h, [0, 0, 1]), box([0.65, 1.0, 0.15], [0.16, 2.0, 0.16], "frame")];
  },
});
def({
  id: "behind-the-back-curl-cable", title: "Behind the Back Curl (Cable)", nl: "Behind-the-back curl (kabel)", group: "Biceps", muscles: mus("biceps"), equipment: "Kabel", cam: { az: 20, el: 6 },
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0.05, STAND - 0.03, 0], pitch: 6, neck: [-3, 0, 0] });
    B.stand("L", [0.25, 0, 0.11], toeDir("L", 6), [1, 0, 0.15]);
    B.stand("R", [-0.15, 0, -0.11], toeDir("R", 6), [1, 0, -0.1], 25, "ball");
    B.hang("R", 0.02, 0.05, 6);
    const h = curlArm(B, "L", s, { upper: () => norm(B.dir("thorax", [-0.35, -1, 0.1])), e0: 5, e1: 120 });
    return [cable([-0.7, 0.15, 0.15], h), ...dHandle(h, [0, 0, 1]), box([-0.8, 1.0, 0.15], [0.16, 2.0, 0.16], "frame")];
  },
});
def({
  id: "bicep-curl-suspension", title: "Bicep Curl (Suspension)", nl: "Biceps curl (TRX)", group: "Biceps", muscles: mus(BI), equipment: "TRX", cam: { az: 30, el: 6 },
  pose(t, B) {
    const s = repUp(t);
    const th = mix(28, 18, s);
    const u = [-Math.sin(rad(th)), Math.cos(rad(th)), 0];
    const ankle = [0.25, 0.08, 0];
    const hip = add(ankle, mul(u, LEG));
    B.trunk({ pos: add(hip, mul(u, DIM.hipDrop)), pitch: -th, neck: [th * 0.3, 0, 0] });
    for (const sd of SIDES) B.leg(sd, add(ankle, [0, 0, sg(sd) * 0.1]), [1, 0, 0], B.foot("heel", [0.27, 0, sg(sd) * 0.1], [1, 0, 0], -25));
    const anchor = [1.5, 2.4, 0];
    const P = [];
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const dir = norm(sub(anchor, sh));
      const upper = norm(add(dir, [0, 0, sg(sd) * 0.05]));
      B.armFK(sd, upper, mix(5, 125, s), [0, 1, 0]);
      const h = B.hand(sd);
      P.push(cyl(anchor, add(h, mul(norm(sub(anchor, h)), 0.04)), 0.012, 0.012, "band"), cyl(add(h, [0, 0, -0.05]), add(h, [0, 0, 0.05]), 0.018, 0.018, "iron"));
    }
    return P;
  },
});

function preacher(B, s, load) {
  B.trunk({ pos: [0, 0.62, 0], pitch: 22, neck: [-10, 0, 0] });
  for (const sd of SIDES) B.stand(sd, [0.32, 0, sg(sd) * 0.16], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
  const T = (v) => B.dir("thorax", v);
  const padDir = norm([0.62, -0.78, 0]);
  const P = [];
  for (const sd of SIDES) {
    if (load === "db1" && sd === "R") { B.arm("R", B.pt("thorax", [0.35, 0.02, -0.15]), [-0.5, -1, -0.5]); continue; }
    const h = curlArm(B, sd, s, { upper: (sd) => norm(add(padDir, [0, 0, sg(sd) * 0.06])), e0: 18, e1: 128, toward: () => [0.3, 1, 0] });
    if (load === "db" || load === "db1") P.push(...dumbbell(h, [0, 0, 1]));
  }
  const c = lerp(B.hand("L"), B.hand("R"), 0.5);
  if (load === "bb") P.push(...barbell(c, [0, 0, 1], { kind: "ez" }));
  if (load === "machine") for (const sd of SIDES) P.push(cyl(add(B.hand(sd), [0, 0, -0.05]), add(B.hand(sd), [0, 0, 0.05]), 0.018, 0.018, "steel"), cyl(B.hand(sd), add(B.elbow(sd), [0, 0, sg(sd) * 0.12]), 0.02, 0.02, "frame"));
  const pc = add(B.shoulder("L"), mul(padDir, 0.17));
  P.push({ k: "box", c: [pc[0] + 0.03, pc[1] - 0.05, 0], R: frameXY(padDir, [0.78, 0.62, 0]).map((v) => v), s: [0.3, 0.06, 0.5], m: "pad", rr: 0.025, fit: 1 });
  P.push(cyl([pc[0] + 0.1, 0, 0], [pc[0] + 0.1, pc[1] - 0.15, 0], 0.035, 0.035, "frame"), box([0, 0.5, 0], [0.36, 0.07, 0.36], "pad"), cyl([0, 0, 0], [0, 0.46, 0], 0.035, 0.035, "frame"), box([0.1, 0.02, 0], [0.7, 0.04, 0.45], "machine"));
  return P;
}
def({ id: "preacher-curl-barbell", title: "Preacher Curl (Barbell)", nl: "Preacher curl (stang)", group: "Biceps", muscles: mus("biceps|forearms"), equipment: "EZ-stang", cam: { az: 25, el: 8 }, aliases: ["Preacher Curl", "EZ Bar Preacher Curl"], pose: (t, B) => preacher(B, repUp(t), "bb") });
def({ id: "preacher-curl-dumbbell", title: "Preacher Curl (Dumbbell)", nl: "Preacher curl (dumbbell)", group: "Biceps", muscles: mus("biceps|forearms"), equipment: "Dumbbell", cam: { az: 25, el: 8 }, pose: (t, B) => preacher(B, repUp(t), "db1") });
def({ id: "preacher-curl-machine", title: "Preacher Curl (Machine)", nl: "Preacher curl (machine)", group: "Biceps", muscles: mus("biceps|forearms"), equipment: "Machine", cam: { az: 25, el: 8 }, pose: (t, B) => preacher(B, repUp(t), "machine") });

function concentration(B, s, reverse) {
  B.trunk({ pos: [0, 0.6, 0], pitch: 36, lumbar: [10, 0, 0], neck: [-22, 0, 0] });
  for (const sd of SIDES) B.stand(sd, [0.45, 0, sg(sd) * 0.3], toeDir(sd, 25), [1, 0.3, sg(sd) * 0.5]);
  // left upper arm hangs straight down, elbow braced on the inside of the left thigh
  B.armFK("L", norm([0.12, -1, -0.12]), mix(8, 140, s), [0.2, 0.4, -0.6], reverse ? [0, 1, 0] : null);
  B.arm("R", add(B.knee("R"), [-0.08, 0.1, 0.03]), [-0.3, -1, -0.5]);
  return [...dumbbell(B.hand("L"), reverse ? [1, 0, 0] : [0, 0, 1]), ...bench([-0.05, 0.45, 0], { dir: [0, 0, 1], L: 0.9 })];
}
def({ id: "concentration-curl", title: "Concentration Curl", nl: "Concentration curl", group: "Biceps", muscles: mus("biceps"), equipment: "Dumbbell", cam: { az: 35, el: 10 }, pose: (t, B) => concentration(B, repUp(t), false) });
def({ id: "reverse-grip-concentration-curl", title: "Reverse Grip Concentration Curl", nl: "Concentration curl (omgekeerde greep)", group: "Biceps", muscles: mus("forearms,biceps"), equipment: "Dumbbell", cam: { az: 35, el: 10 }, pose: (t, B) => concentration(B, repUp(t), true) });

function spider(B, s, load) {
  const a = 42;
  B.trunk({ pos: [-0.24, 0.62, 0], pitch: 90 - a, neck: [-8, 0, 0] });
  for (const sd of SIDES) B.stand(sd, [-0.58, 0, sg(sd) * 0.16], toeDir(sd, 8), [1, 0, sg(sd) * 0.2], 30, "ball");
  const P = adjBench([-0.12, 0.47, 0], { angle: a, dir: [-1, 0, 0] });
  for (const sd of SIDES) curlArm(B, sd, s, { upper: (sd) => norm([0.04, -1, sg(sd) * 0.06]), e0: 6, e1: 135, toward: () => [1, 0, 0] });
  if (load === "db") for (const sd of SIDES) P.push(...dumbbell(B.hand(sd), [0, 0, 1]));
  else P.push(...barbell(lerp(B.hand("L"), B.hand("R"), 0.5), [0, 0, 1], { kind: "ez" }));
  return P;
}
def({ id: "spider-curl-dumbbell", title: "Spider Curl (Dumbbell)", nl: "Spider curl (dumbbells)", group: "Biceps", muscles: mus("biceps"), equipment: "Dumbbell", cam: { az: 40, el: 10 }, aliases: ["Spider Curl"], pose: (t, B) => spider(B, repUp(t), "db") });
def({ id: "spider-curl-barbell", title: "Spider Curl (Barbell)", nl: "Spider curl (stang)", group: "Biceps", muscles: mus("biceps"), equipment: "Stang", cam: { az: 40, el: 10 }, pose: (t, B) => spider(B, repUp(t), "bb") });
def({
  id: "seated-incline-curl-dumbbell", title: "Seated Incline Curl (Dumbbell)", nl: "Incline curl (dumbbells)", group: "Biceps", muscles: mus("biceps"), equipment: "Dumbbell", cam: { az: 40, el: 8 }, aliases: ["Incline Curl", "Incline Dumbbell Curl"],
  pose(t, B) {
    const s = repUp(t);
    const P = lie(B, 55);
    for (const sd of SIDES) { const h = curlArm(B, sd, s, { upper: (sd) => norm([-0.12, -1, sg(sd) * 0.12]), e0: 6, e1: 130, toward: () => [1, 0.2, 0] }); P.push(...dumbbell(h, [0, 0, 1])); }
    return P;
  },
});

// ---------- forearms ----------
function wristCurl(B, s, o = {}) {
  B.trunk({ pos: [0, 0.6, 0], pitch: 34, lumbar: [6, 0, 0], neck: [-20, 0, 0] });
  for (const sd of SIDES) B.stand(sd, [0.45, 0, sg(sd) * 0.14], toeDir(sd, 8), [1, 0.3, sg(sd) * 0.2]);
  const P = [];
  const a = o.up ? mix(-45, 40, s) : mix(45, -35, s);
  for (const sd of SIDES) {
    const kn = B.knee(sd);
    const wrist = add(kn, [0.02, 0.07, 0]);
    const hd = [Math.cos(rad(a)), Math.sin(rad(a)), 0];
    B.armW(sd, wrist, [-0.3, -1, sg(sd) * 0.5], hd, o.up ? [0, -1, 0] : [0, 1, 0]);
  }
  const c = lerp(B.hand("L"), B.hand("R"), 0.5);
  P.push(...barbell(add(c, [0, o.up ? 0.02 : -0.02, 0]), [0, 0, 1], { plate: 0.14 }), ...bench([0.0, 0.45, 0], { dir: [1, 0, 0], L: 0.9 }));
  return P;
}
def({ id: "seated-palms-up-wrist-curl", title: "Seated Palms Up Wrist Curl", nl: "Wrist curl (handpalmen omhoog)", group: "Onderarmen", muscles: mus("forearms"), equipment: "Stang", cam: { az: 30, el: 14 }, aliases: ["Wrist Curl", "Barbell Wrist Curl"], pose: (t, B) => wristCurl(B, repUp(t), { up: true }) });
def({ id: "seated-wrist-extension-barbell", title: "Seated Wrist Extension (Barbell)", nl: "Wrist extension (stang)", group: "Onderarmen", muscles: mus("forearms"), equipment: "Stang", cam: { az: 30, el: 14 }, aliases: ["Reverse Wrist Curl"], pose: (t, B) => wristCurl(B, repUp(t), { up: false }) });
def({
  id: "behind-the-back-bicep-wrist-curl-barbell", title: "Behind the Back Bicep Wrist Curl (Barbell)", nl: "Wrist curl achter de rug (stang)", group: "Onderarmen", muscles: mus("forearms"), equipment: "Stang", cam: { az: -30, el: 8 }, aliases: ["Behind-the-back Wrist Curl", "Behind the Back Wrist Curl"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, STAND - 0.01, 0], neck: [0, 0, 0] });
    feet(B, { x: 0.03, w: 0.13, out: 8 });
    const a = mix(-90, -10, s);
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const wrist = add(sh, [-0.12, -(DIM.uarm + DIM.farm) * 0.96, sg(sd) * 0.04]);
      B.armW(sd, wrist, [1, 0, sg(sd) * 0.2], [-Math.cos(rad(a)) * 0.2 - 0.1, Math.sin(rad(a)), 0], [-1, 0, 0]);
    }
    return barbell(lerp(B.hand("L"), B.hand("R"), 0.5), [0, 0, 1], { plate: 0.16 });
  },
});
def({
  id: "wrist-roller", title: "Wrist Roller", nl: "Wrist roller", group: "Onderarmen", muscles: mus("forearms"), equipment: "Wrist roller", cam: { az: 35, el: 6 }, dur: 2.4,
  pose(t, B) {
    standTall(B);
    const P = [];
    const c = add(lerp(B.shoulder("L"), B.shoulder("R"), 0.5), [ARM * 0.9, -0.03, 0]);
    for (const sd of SIDES) {
      const ph = sd === "L" ? t : t + 0.5;
      const a = 30 * Math.sin(2 * Math.PI * ph);
      const wrist = add(c, [-0.04, 0, sg(sd) * 0.13]);
      B.armW(sd, wrist, [-0.3, -1, sg(sd) * 0.5], [Math.cos(rad(a)), Math.sin(rad(a)) - 0.2, 0], [0, -1, 0]);
    }
    const rc = add(c, [0.02, 0, 0]);
    const ropeLen = mix(0.9, 0.6, t);
    P.push(cyl(add(rc, [0, 0, -0.25]), add(rc, [0, 0, 0.25]), 0.02, 0.02, "steel"), cyl(rc, add(rc, [0, -ropeLen, 0]), 0.005, 0.005, "rope"), ...plate(add(rc, [0, -ropeLen - 0.1, 0]), [0, 0, 1], 0.1, 0.03));
    return P;
  },
});
def({
  id: "plate-pinch", title: "Plate Pinch", nl: "Plate pinch", group: "Onderarmen", muscles: mus("forearms"), equipment: "Halterschijf", cam: { az: 40, el: 6 }, dur: 3,
  pose(t, B) {
    standTall(B);
    const P = [];
    for (const sd of SIDES) { const g = hangWorld(B, sd, { out: 0.1, clearLegs: false }); P.push(...plate(add(g, [0, -0.08, 0]), [0, 0, 1], 0.16, 0.03), ...plate(add(g, [0, -0.08, sg(sd) * 0.03]), [0, 0, 1], 0.16, 0.03)); }
    return P;
  },
});

// ---------- triceps ----------
function pushdown(B, s, o = {}) {
  standTall(B, { x: -0.04, lean: 8 });
  const T = (v) => B.dir("thorax", v);
  const P = [];
  const pul = [0.4, 2.05, 0];
  for (const sd of SIDES) {
    if (o.single && sd === "R") { B.arm("R", B.pt("pelvis", [0.02, 0.1, -0.17]), [-1, 0, -1]); continue; }
    const upper = norm(add(T([0.12, -1, 0]), T([0, 0, sg(sd) * 0.06])));
    const e = mix(o.e0 ?? 100, 4, s);
    B.armFK(sd, upper, e, add(T([1, 0, 0]), [0, 0, 0]), o.rope ? T([0, 0, sg(sd)]) : [0, 1, 0]);
  }
  const hL = B.hand("L"), hR = o.single ? hL : B.hand("R");
  const c = lerp(hL, hR, 0.5);
  if (o.rope) P.push(...ropeHandle(add(c, [0.0, 0.18, 0]), [0, -1, 0], [0, 0, 1], mix(0.05, 0.12, s)).slice(0, 2), cable(pul, add(c, [0, 0.2, 0])));
  else if (o.single) P.push(...dHandle(c, [1, 0, 0]), cable(pul, c));
  else { P.push(...straightHandle(c, [0, 0, 1], o.v ? 0.3 : 0.45), cable(pul, c)); }
  P.push(box([0.5, 1.1, 0], [0.16, 2.2, 0.2], "frame"), box([0.5, 0.45, 0], [0.2, 0.7, 0.26], "iron"), cyl([0.5, 2.12, 0], [0.36, 2.12, 0], 0.03, 0.03, "frame"));
  return P;
}
def({ id: "triceps-pushdown", title: "Triceps Pushdown", nl: "Triceps pushdown", group: "Triceps", muscles: mus(TRI), equipment: "Kabel", cam: { az: 30, el: 6 }, aliases: ["Tricep Pushdown", "Cable Push Down", "Cable Pushdown"], pose: (t, B) => pushdown(B, repUp(t)) });
def({ id: "triceps-pressdown", title: "Triceps Pressdown", nl: "Triceps pressdown (V-bar)", group: "Triceps", muscles: mus(TRI), equipment: "Kabel", cam: { az: 30, el: 6 }, pose: (t, B) => pushdown(B, repUp(t), { v: true }) });
def({ id: "triceps-rope-pushdown", title: "Triceps Rope Pushdown", nl: "Triceps pushdown (touw)", group: "Triceps", muscles: mus(TRI), equipment: "Kabel", cam: { az: 30, el: 6 }, aliases: ["Rope Pushdown", "Rope Tricep Pushdown"], pose: (t, B) => pushdown(B, repUp(t), { rope: true }) });
def({ id: "single-arm-triceps-pushdown-cable", title: "Single Arm Triceps Pushdown (Cable)", nl: "Triceps pushdown (één arm)", group: "Triceps", muscles: mus(TRI), equipment: "Kabel", cam: { az: 30, el: 6 }, pose: (t, B) => pushdown(B, repUp(t), { single: true }) });

function overheadExt(B, s, o = {}) {
  const T = (v) => B.dir("thorax", v);
  const P = [];
  for (const sd of SIDES) {
    if (o.single && sd === "R") { B.arm("R", B.pt("pelvis", [0.02, 0.1, -0.17]), [-1, 0, -1]); continue; }
    const upper = norm(add(T([o.upperFwd ?? 0.08, 1, 0]), T([0, 0, sg(sd) * (o.single ? 0.05 : 0.15)])));
    B.armFK(sd, upper, mix(o.e0 ?? 130, 6, s), T([-1, 0, -sg(sd) * 0.15]), T([0, 0, -sg(sd)]));
  }
  const c = o.single ? B.hand("L") : lerp(B.hand("L"), B.hand("R"), 0.5);
  return { P, c };
}
const OHX = [
  ["Triceps Extension (Dumbbell)", "Triceps extension boven hoofd (dumbbell)", "db", "stand", ["Overhead Extension", "Dumbbell Overhead Triceps Extension"]],
  ["Seated Triceps Press", "Seated triceps press", "db", "seat", []],
  ["Single Arm Tricep Extension (Dumbbell)", "Triceps extension één arm (dumbbell)", "db1", "stand", ["One-arm Extension", "One Arm Overhead Extension"]],
  ["Triceps Extension (Barbell)", "Triceps extension boven hoofd (stang)", "bb", "stand", ["Barbell Overhead Extension"]],
];
for (const [title, nl, load, pos, aliases] of OHX) {
  def({
    id: slug(title), title, nl, group: "Triceps", muscles: mus("triceps"), equipment: load === "bb" ? "EZ-stang" : "Dumbbell", cam: { az: 30, el: 6 }, aliases,
    pose(t, B) {
      const s = repUp(t);
      let P = [];
      if (pos === "seat") {
        B.trunk({ pos: [0, 0.6, 0], pitch: -2, neck: [-6, 0, 0] });
        for (const sd of SIDES) B.stand(sd, [0.42, 0, sg(sd) * 0.2], toeDir(sd, 12), [1, 0.3, sg(sd) * 0.3]);
        P.push(box([0.0, 0.5, 0], [0.42, 0.08, 0.38], "pad"), cyl([0, 0, 0], [0, 0.46, 0], 0.035, 0.035, "frame"), box([0, 0.02, 0], [0.5, 0.04, 0.4], "machine"));
      } else standTall(B, { neck: -6 });
      const r = overheadExt(B, s, { single: load === "db1" });
      if (load === "db" && pos !== "seat" || load === "db" && pos === "seat") {
        // one dumbbell held with both hands under the top plate
        const c = r.c;
        for (const sd of SIDES) B.arm(sd, add(c, B.dir("thorax", [0, 0, sg(sd) * 0.035])), B.dir("thorax", [0.2, 1, sg(sd) * 0.5]));
        P.push(...dumbbell(add(c, mul(norm(sub(lerp(B.elbow("L"), B.elbow("R"), 0.5), c)), 0.1)), norm(sub(c, lerp(B.elbow("L"), B.elbow("R"), 0.5))), { head: 0.06, w: 0.07 }));
      } else if (load === "db1") P.push(...dumbbell(r.c, B.dir("thorax", [1, 0, 0])));
      else P.push(...barbell(r.c, B.dir("thorax", [0, 0, 1]), { kind: "ez" }));
      return P;
    },
  });
}
def({
  id: "overhead-triceps-extension-cable", title: "Overhead Triceps Extension (Cable)", nl: "Overhead triceps extension (kabel)", group: "Triceps", muscles: mus("triceps"), equipment: "Kabel", cam: { az: 25, el: 6 }, aliases: ["Cable Overhead Triceps Extension"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0.05, STAND - 0.05, 0], pitch: 26, neck: [-10, 0, 0] });
    B.stand("L", [0.32, 0, 0.11], toeDir("L", 6), [1, 0, 0.15]);
    B.stand("R", [-0.2, 0, -0.11], toeDir("R", 6), [1, 0, -0.1], 30, "ball");
    const r = overheadExt(B, s, { e0: 125, upperFwd: 0.25 });
    const pul = [-0.65, 1.7, 0];
    return [...ropeHandle(r.c, norm(sub(r.c, pul)), [0, 0, 1], 0.06).slice(0, 2), cable(pul, r.c), box([-0.75, 1.1, 0], [0.16, 2.2, 0.2], "frame")];
  },
});
def({ id: "triceps-extension-cable", title: "Triceps Extension (Cable)", nl: "Triceps extension (kabel)", group: "Triceps", muscles: mus("triceps"), equipment: "Kabel", cam: { az: 30, el: 6 }, pose: (t, B) => pushdown(B, repUp(t), { e0: 120 }) });
def({
  id: "triceps-extension-machine", title: "Triceps Extension (Machine)", nl: "Triceps extension (machine)", group: "Triceps", muscles: mus("triceps"), equipment: "Machine", cam: { az: 30, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, 0.6, 0], pitch: -6, neck: [4, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.42, 0, sg(sd) * 0.18], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
    const T = (v) => B.dir("thorax", v);
    const P = [box([0, 0.5, 0], [0.42, 0.08, 0.4], "pad"), box(B.pt("thorax", [-0.15, 0.12, 0]), [0.08, 0.6, 0.36], "pad", frameYX(T([0, 1, 0]), T([1, 0, 0])), 0.03), box([-0.12, 0.24, 0], [0.4, 0.46, 0.3], "machine")];
    for (const sd of SIDES) {
      const upper = norm(add(T([1, -0.35, 0]), T([0, 0, sg(sd) * 0.05])));
      B.armFK(sd, upper, mix(110, 8, s), T([0, 1, 0]), T([0, 0, sg(sd)]));
      P.push(ell(add(B.elbow(sd), T([0, -0.05, 0])), [0.08, 0.04, 0.06], "pad"));
      const h = B.hand(sd);
      P.push(cyl(add(h, [0, -0.06, 0]), add(h, [0, 0.06, 0]), 0.018, 0.018, "steel"), cyl(h, add(B.elbow(sd), [0, 0, sg(sd) * 0.12]), 0.02, 0.02, "frame"));
    }
    const ec = lerp(B.elbow("L"), B.elbow("R"), 0.5);
    P.push(box(add(ec, [0.02, -0.1, 0]), [0.3, 0.06, 0.5], "pad", frameXY([1, -0.35, 0], [0.35, 1, 0]), 0.02), cyl([ec[0], 0, 0], [ec[0], ec[1] - 0.12, 0], 0.035, 0.035, "frame"));
    return P;
  },
});
def({
  id: "triceps-extension-suspension", title: "Triceps Extension (Suspension)", nl: "Triceps extension (TRX)", group: "Triceps", muscles: mus("triceps|abs"), equipment: "TRX", cam: { az: 30, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    const lean = mix(42, 30, s);
    const ft = B.foot("ball", [-0.55, 0, 0], [1, 0, 0], 40);
    const root = add(ft.ankle, [Math.sin(rad(lean)) * (LEG + 0.03), Math.cos(rad(lean)) * (LEG + 0.03), 0]);
    B.trunk({ pos: root, pitch: lean, neck: [-lean * 0.4, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [-0.55, 0, sg(sd) * 0.1], toeDir(sd, 4), [1, 0, 0], 40, "ball");
    const T = (v) => B.dir("thorax", v);
    const anchor = [1.4, 2.4, 0];
    const P = [];
    for (const sd of SIDES) {
      const upper = norm(add(T([1, 0.45, 0]), T([0, 0, sg(sd) * 0.08])));
      B.armFK(sd, upper, mix(125, 6, s), T([0, 1, 0]));
      const h = B.hand(sd);
      P.push(cyl(anchor, add(h, [0, 0.04, 0]), 0.012, 0.012, "band"), cyl(add(h, [0, 0, -0.05]), add(h, [0, 0, 0.05]), 0.018, 0.018, "iron"));
    }
    return P;
  },
});
function skull(B, s, load) {
  const P = lie(B, 0);
  const T = (v) => B.dir("thorax", v);
  for (const sd of SIDES) {
    const upper = norm(add(T([1, 0.22, 0]), T([0, 0, sg(sd) * 0.04])));
    B.armFK(sd, upper, mix(4, 115, s), T([0, 1, 0]), T([0, 0, -sg(sd)]));
  }
  if (load === "db") for (const sd of SIDES) P.push(...dumbbell(B.hand(sd), T([0, 1, 0])));
  else P.push(...barbell(lerp(B.hand("L"), B.hand("R"), 0.5), [0, 0, 1], { kind: "ez" }));
  return P;
}
def({ id: "skullcrusher-barbell", title: "Skullcrusher (Barbell)", nl: "Skullcrusher (stang)", group: "Triceps", muscles: mus("triceps"), equipment: "EZ-stang", cam: { az: 58, el: 22 }, aliases: ["Skullcrusher", "Skull Crusher", "Lying Triceps Extension"], pose: (t, B) => skull(B, repDown(t), "bb") });
def({ id: "skullcrusher-dumbbell", title: "Skullcrusher (Dumbbell)", nl: "Skullcrusher (dumbbells)", group: "Triceps", muscles: mus("triceps"), equipment: "Dumbbell", cam: { az: 58, el: 22 }, pose: (t, B) => skull(B, repDown(t), "db") });
def({
  id: "jm-press-barbell", title: "JM Press (Barbell)", nl: "JM press", group: "Triceps", muscles: mus("triceps|chest,shoulders_front"), equipment: "Stang", cam: { az: 58, el: 22 },
  pose(t, B) {
    const s = repDown(t);
    const P = lie(B, 0);
    const shM = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
    const top = add(shM, [0.02, Math.sqrt(ARM * ARM * 0.97 - 0.006), 0]);
    const bot = add(B.pt("thorax", [0.2, 0.3, 0]), [0, 0.06, 0]);
    const c = lerp(top, bot, s);
    for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.22]), B.dir("thorax", [0.2, 1, sg(sd) * 0.2]));
    return [...P, ...barbell(c)];
  },
});
def({
  id: "wide-elbow-triceps-press-dumbbell", title: "Wide-Elbow Triceps Press (Dumbbell)", nl: "Tate press (dumbbells)", group: "Triceps", muscles: mus("triceps"), equipment: "Dumbbell", cam: { az: 58, el: 22 }, aliases: ["Tate Press"],
  pose(t, B) {
    const s = repDown(t);
    const P = lie(B, 0);
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const top = add(sh, [0.02, ARM * 0.96, -sg(sd) * 0.03]);
      const bot = add(B.pt("thorax", [0.2, 0.16, sg(sd) * 0.03]), [0, 0.05, 0]);
      const g = lerp(top, bot, s);
      B.arm(sd, g, B.dir("thorax", [0.3, 0, sg(sd) * 1]));
      P.push(...dumbbell(g, B.dir("thorax", [0, 1, 0])));
    }
    return P;
  },
});
function kickback(B, s, cable) {
  const tr = { pos: [0, STAND - 0.1, 0], pitch: 55, neck: [-30, 0, 0] };
  balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.55), 0.05);
  B.stand("L", [0.2, 0, 0.12], toeDir("L", 6), [1, 0, 0.15]);
  B.stand("R", [-0.18, 0, -0.12], toeDir("R", 6), [1, 0, -0.1]);
  const T = (v) => B.dir("thorax", v);
  const P = [];
  for (const sd of SIDES) {
    if (cable && sd === "R") { B.arm("R", add(B.knee("L"), [0.0, 0.1, -0.1]), [-1, 0, -0.5]); continue; }
    const upper = norm(add(T([-0.25, -1, 0]), T([0, 0, sg(sd) * 0.08])));
    const sh = B.shoulder(sd);
    const up = norm(sub(add(sh, mul(B.dir("thorax", [0, -1, 0]), 0.25)), sh));
    const ud = norm(add(mul(B.dir("thorax", [0, -1, 0]), 1), B.dir("thorax", [-0.05, 0, sg(sd) * 0.06])));
    const e = mix(95, 4, s);
    B.armFK(sd, ud, e, [0, -1, 0].map((v, i) => (i === 0 ? 0.25 : v)), T([0, 0, sg(sd)]));
    if (!cable) P.push(...dumbbell(B.hand(sd), [1, 0, 0].map((v, i) => (i === 0 ? 0 : i === 2 ? 1 : 0))));
    else P.push(cable_(B.hand(sd)), ...dHandle(B.hand(sd), [0, 0, 1]));
  }
  if (cable) P.push(box([0.75, 1.0, 0.1], [0.16, 2.0, 0.16], "frame"));
  return P;
}
const cable_ = (h) => cable([0.68, 0.35, 0.1], h);
def({ id: "triceps-kickback-dumbbell", title: "Triceps Kickback (Dumbbell)", nl: "Triceps kickback (dumbbells)", group: "Triceps", muscles: mus("triceps"), equipment: "Dumbbell", cam: { az: 25, el: 8 }, aliases: ["Tricep Kickback", "Triceps Kickback", "Dumbbell Kickback"], pose: (t, B) => kickback(B, repUp(t), false) });
def({ id: "triceps-kickback-cable", title: "Triceps Kickback (Cable)", nl: "Triceps kickback (kabel)", group: "Triceps", muscles: mus("triceps"), equipment: "Kabel", cam: { az: 25, el: 8 }, aliases: ["Cable Kickback Triceps"], pose: (t, B) => kickback(B, repUp(t), true) });
