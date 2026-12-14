// Abs, obliques, planks, hanging work, neck.
import { def, mus, feet, balanceX, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG, cross, dot, len } from "./lib.js";
import { holdLoad } from "./hold.js";
import { repDown, repUp, rep, keys, smooth, frameYX, frameXY, rotv, wave } from "../engine/core.js";
import { barbell, bench, adjBench, box, cyl, ell, dumbbell, plate, cableTower, cable, dHandle, band, kettlebell, ropeHandle, straightHandle, floorMat, pullupBar, parallelBars } from "../engine/equip.js";
import { slug } from "./legs.js";
import { plank } from "./chest.js";

const ABS = "abs|obliques";
/** Lying on the back on the floor. Head toward -X. */
export function supine(B, o = {}) {
  B.trunk({ pos: [o.x ?? 0, 0.115 + (o.lift || 0), 0], pitch: -90 + (o.pitchAdd || 0), lumbar: [o.lumbar || 0, 0, 0], thoracic: [o.thoracic || 0, 0, 0], neck: [o.neck ?? 6, 0, 0], roll: o.roll || 0 });
}
export function kneesBent(B, o = {}) {
  for (const sd of SIDES) B.stand(sd, [o.fx ?? 0.55, 0, sg(sd) * (o.w ?? 0.12)], toeDir(sd, 6), [0.2, 1, sg(sd) * 0.2]);
}
const crunchUp = (s, k = 1) => ({ lumbar: 18 * s * k, thoracic: 34 * s * k, neck: 10 + 18 * s * k });

def({
  id: "crunch", title: "Crunch", nl: "Crunch", group: "Core", muscles: mus(ABS), equipment: "Lichaamsgewicht", cam: { az: 30, el: 16 }, aliases: ["Crunches", "Ab Crunch"],
  pose(t, B) { const s = repUp(t); const c = crunchUp(s); supine(B, c); kneesBent(B); holdLoad(B, "bw-head"); return floorMat([0, 0, 0], 1.8, 0.7); },
});
def({
  id: "crunch-weighted", title: "Crunch (Weighted)", nl: "Crunch met gewicht", group: "Core", muscles: mus(ABS), equipment: "Halterschijf", cam: { az: 30, el: 16 },
  pose(t, B) { const s = repUp(t); supine(B, crunchUp(s)); kneesBent(B); return [...holdLoad(B, "plate-chest"), ...floorMat([0, 0, 0], 1.8, 0.7)]; },
});
def({
  id: "oblique-crunch", title: "Oblique Crunch", nl: "Oblique crunch", group: "Core", muscles: mus("obliques|abs"), equipment: "Lichaamsgewicht", cam: { az: 40, el: 18 }, dur: 3.2,
  pose(t, B) {
    const side = t < 0.5 ? 1 : -1;
    const s = rep((t % 0.5) * 2, { hold0: 0.06, go: 0.36, hold1: 0.1 });
    B.trunk({ pos: [0, 0.115, 0], pitch: -90, lumbar: [14 * s, 0, 10 * s * side], thoracic: [26 * s, 0, 22 * s * side], neck: [16, 0, 0] });
    kneesBent(B);
    holdLoad(B, "bw-head");
    return floorMat([0, 0, 0], 1.8, 0.7);
  },
});
def({
  id: "decline-crunch", title: "Decline Crunch", nl: "Decline crunch", group: "Core", muscles: mus(ABS), equipment: "Bank", cam: { az: 30, el: 12 },
  pose(t, B) { const s = repUp(t); return declineSit(B, s, false, "bw-head"); },
});
def({ id: "decline-crunch-weighted", title: "Decline Crunch (Weighted)", nl: "Decline crunch met gewicht", group: "Core", muscles: mus(ABS), equipment: "Halterschijf", cam: { az: 30, el: 12 }, pose: (t, B) => declineSit(B, repUp(t), false, "plate-chest") });
function declineSit(B, s, full, load) {
  const d = 22;
  const top = [0.2, 0.66, 0];
  const up = [-Math.cos(rad(d)), -Math.sin(rad(d)), 0];
  const n = [-Math.sin(rad(d)), Math.cos(rad(d)), 0];
  const k = full ? 1.0 : 0.55;
  B.trunk({ pos: add(top, add(mul(n, 0.11), mul(up, 0.08))), pitch: -90 - d + (full ? 70 * s : 0), lumbar: [mix(0, full ? 20 : 24, s), 0, 0], thoracic: [mix(0, full ? 20 : 34, s), 0, 0], neck: [10 + 10 * s, 0, 0] });
  for (const sd of SIDES) B.leg(sd, [0.62, 0.34, sg(sd) * 0.12], [0.2, 1, sg(sd) * 0.2], { f: [0.3, -1, 0], u: norm([1, 0.2, 0]) });
  const P = holdLoad(B, load);
  const padC = add(top, mul(up, 0.55));
  P.push({ k: "box", c: add(padC, mul(n, -0.035)), R: frameXY(mul(up, -1), n), s: [1.15, 0.07, 0.3], m: "pad", rr: 0.025, fit: 1 }, cyl([0.52, 0.55, -0.2], [0.52, 0.55, 0.2], 0.05, 0.05, "pad"), cyl([0.7, 0.28, -0.2], [0.7, 0.28, 0.2], 0.045, 0.045, "pad"), cyl([0.1, 0, 0], [0.1, 0.6, 0], 0.035, 0.035, "frame"), cyl([-0.7, 0, 0], [-0.7, 0.36, 0], 0.035, 0.035, "frame"), box([-0.25, 0.02, 0], [1.4, 0.04, 0.4], "machine"));
  return P;
}
def({
  id: "sit-up", title: "Sit Up", nl: "Sit-up", group: "Core", muscles: mus("abs,hip_flexors|obliques"), equipment: "Lichaamsgewicht", cam: { az: 30, el: 14 }, aliases: ["Sit-up", "Situp"],
  pose(t, B) { const s = repUp(t); sitUp(B, s); holdLoad(B, "bw-chest"); return floorMat([0, 0, 0], 1.8, 0.7); },
});
def({ id: "sit-up-weighted", title: "Sit Up (Weighted)", nl: "Sit-up met gewicht", group: "Core", muscles: mus("abs,hip_flexors|obliques"), equipment: "Halterschijf", cam: { az: 30, el: 14 }, pose(t, B) { const s = repUp(t); sitUp(B, s); return [...holdLoad(B, "plate-chest"), ...floorMat([0, 0, 0], 1.8, 0.7)]; } });
function sitUp(B, s) {
  const p = mix(-90, -12, smooth(0.2, 1, s));
  B.trunk({ pos: [0, 0.115 + 0.02 * s, 0], pitch: p, lumbar: [mix(0, 22, Math.min(1, s * 2)) * (1 - 0.5 * s), 0, 0], thoracic: [mix(0, 28, Math.min(1, s * 2)) * (1 - 0.6 * s), 0, 0], neck: [mix(10, 0, s), 0, 0] });
  kneesBent(B, { fx: 0.5 });
}
def({
  id: "jackknife-sit-up", title: "Jackknife Sit Up", nl: "Jackknife sit-up", group: "Core", muscles: mus("abs,hip_flexors"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 12 }, aliases: ["Jackknife"],
  pose(t, B) {
    const s = repUp(t);
    supine(B, { lumbar: 20 * s, thoracic: 30 * s, neck: 8 + 8 * s, pitchAdd: 22 * s, lift: 0.0 });
    const a = mix(4, 62, s);
    for (const sd of SIDES) B.legFK(sd, [Math.cos(rad(a)), Math.sin(rad(a)), sg(sd) * 0.04], mix(4, 12, s), [0, -1, 0], null, 30);
    for (const sd of SIDES) { const T = (v) => B.dir("thorax", v); B.armFK(sd, norm(lerp(T([0.1, 1, sg(sd) * 0.15]), T([1, -0.1, sg(sd) * 0.15]), s)), 4, T([1, 0, 0])); }
    return floorMat([0, 0, 0], 1.9, 0.7);
  },
});
def({
  id: "v-up", title: "V Up", nl: "V-up", group: "Core", muscles: mus("abs,hip_flexors"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 12 }, aliases: ["V-up", "V-Ups"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, 0.115, 0], pitch: mix(-90, -45, s), lumbar: [8 * s, 0, 0], thoracic: [10 * s, 0, 0], neck: [mix(4, 16, s), 0, 0] });
    const a = mix(3, 55, s);
    for (const sd of SIDES) B.legFK(sd, [Math.cos(rad(a)), Math.sin(rad(a)), sg(sd) * 0.04], 4, [0, -1, 0], null, 30);
    for (const sd of SIDES) { const T = (v) => B.dir("thorax", v); B.armFK(sd, norm(lerp(T([0.05, 1, sg(sd) * 0.15]), T([1, 0.55, sg(sd) * 0.12]), s)), 4, T([1, 0, 0])); }
    return floorMat([0, 0, 0], 1.9, 0.7);
  },
});
def({
  id: "toe-touch", title: "Toe Touch", nl: "Toe touch", group: "Core", muscles: mus("abs"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 12, zoom: 0.85 }, aliases: ["Toe Touches"],
  pose(t, B) {
    const s = repUp(t);
    supine(B, { lumbar: 14 * s, thoracic: 30 * s, neck: 10 + 12 * s });
    for (const sd of SIDES) B.legFK(sd, [0.12, 1, sg(sd) * 0.05], 4, [-1, 0, 0], null, 30);
    for (const sd of SIDES) { const toe = B.toe(sd); const sh = B.shoulder(sd); const g = lerp(add(sh, mul(norm(sub(toe, sh)), ARM * 0.95)), add(toe, [0, -0.02, 0]), 0); B.arm(sd, add(sh, mul(norm(sub(toe, sh)), ARM * 0.96)), [-1, 0, sg(sd)]); }
    return floorMat([0, 0, 0], 1.9, 0.7);
  },
});
def({
  id: "elbow-to-knee", title: "Elbow to Knee", nl: "Elleboog naar knie", group: "Core", muscles: mus("obliques,abs"), equipment: "Lichaamsgewicht", cam: { az: 40, el: 16 }, dur: 2.4,
  pose(t, B) {
    const side = t < 0.5 ? 1 : -1;
    const s = rep((t % 0.5) * 2, { hold0: 0.06, go: 0.36, hold1: 0.08 });
    B.trunk({ pos: [0, 0.115, 0], pitch: -90, lumbar: [12 * s, 0, 8 * s * side], thoracic: [28 * s, 0, 18 * s * side], neck: [16, 0, 0] });
    const kL = side > 0 ? -1 : 1;
    for (const sd of SIDES) {
      const lift = (sd === "R" && side > 0) || (sd === "L" && side < 0) ? s : 0;
      if (lift > 0) B.legFK(sd, norm([mix(0.6, 0.15, lift), mix(0.6, 1, lift), sg(sd) * 0.1]), mix(80, 95, lift), [1, -0.6, 0], null, 0);
      else B.stand(sd, [0.55, 0, sg(sd) * 0.12], toeDir(sd, 6), [0.2, 1, sg(sd) * 0.2]);
    }
    holdLoad(B, "bw-head");
    return floorMat([0, 0, 0], 1.8, 0.7);
  },
});
function bicycle(B, t, raised) {
  const ph = 2 * Math.PI * t;
  const tw = Math.sin(ph);
  B.trunk({ pos: [0, 0.115, 0], pitch: -90, lumbar: [12, 0, 6 * tw], thoracic: [22, 0, 20 * tw], neck: [18, 0, 0] });
  for (const sd of SIDES) {
    const k = sd === "L" ? Math.max(0, Math.sin(ph)) : Math.max(0, -Math.sin(ph));
    const c = (Math.cos(ph) * sg(sd) + 1) / 2;
    const thigh = norm([mix(0.95, 0.25, smooth(0, 1, (sd === "L" ? (Math.sin(ph) + 1) / 2 : (-Math.sin(ph) + 1) / 2))), mix(raised ? 0.5 : 0.35, 1, (sd === "L" ? (Math.sin(ph) + 1) / 2 : (-Math.sin(ph) + 1) / 2)), sg(sd) * 0.06]);
    B.legFK(sd, thigh, mix(10, 100, (sd === "L" ? (Math.sin(ph) + 1) / 2 : (-Math.sin(ph) + 1) / 2)), [1, -0.5, 0], null, 20);
  }
  holdLoad(B, "bw-head");
  return floorMat([0, 0, 0], 1.8, 0.7);
}
def({ id: "bicycle-crunch", title: "Bicycle Crunch", nl: "Bicycle crunch", group: "Core", muscles: mus("abs,obliques"), equipment: "Lichaamsgewicht", cam: { az: 40, el: 18 }, dur: 2.4, aliases: ["Bicycle Crunches"], pose: (t, B) => bicycle(B, t, false) });
def({ id: "bicycle-crunch-raised-legs", title: "Bicycle Crunch Raised Legs", nl: "Bicycle crunch (benen hoog)", group: "Core", muscles: mus("abs,obliques"), equipment: "Lichaamsgewicht", cam: { az: 40, el: 18 }, dur: 2.4, pose: (t, B) => bicycle(B, t, true) });

def({
  id: "reverse-crunch", title: "Reverse Crunch", nl: "Reverse crunch", group: "Core", muscles: mus("abs|hip_flexors"), equipment: "Lichaamsgewicht", cam: { az: 28, el: 14 },
  pose(t, B) {
    const s = repUp(t);
    // upper back stays down, the pelvis curls up off the floor
    supine(B, { neck: 6 });
    const T0 = B.F.thorax.o;
    const a = mix(0, 38, s);
    B.trunk({ pos: [0, 0.115, 0], pitch: -90 - a, lumbar: [a, 0, 0], neck: [6, 0, 0] });
    const d = sub(T0, B.F.thorax.o);
    B.trunk({ pos: add([0, 0.115, 0], d), pitch: -90 - a, lumbar: [a, 0, 0], neck: [6, 0, 0] });
    for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [1, -0.15, 0]), [0, 0, sg(sd) * 0.05])), 95, B.dir("pelvis", [0, -1, 0]), null, 10);
    for (const sd of SIDES) B.arm(sd, [-0.15, 0.03, sg(sd) * 0.27], [0, 1, sg(sd)], [0, 1, 0]);
    return floorMat([0, 0, 0], 1.8, 0.7);
  },
});
def({
  id: "heel-taps", title: "Heel Taps", nl: "Heel taps", group: "Core", muscles: mus("obliques|abs"), equipment: "Lichaamsgewicht", cam: { az: 40, el: 18 }, dur: 2,
  pose(t, B) {
    const sw = Math.sin(2 * Math.PI * t);
    B.trunk({ pos: [0, 0.115, 0], pitch: -90, lumbar: [10, 18 * sw, 0], thoracic: [18, 12 * sw, 0], neck: [18, 0, 0] });
    kneesBent(B, { fx: 0.48, w: 0.16 });
    for (const sd of SIDES) { const heel = B.heel(sd); const k = Math.max(0, sw * sg(sd)); const sh = B.shoulder(sd); const g = add(sh, mul(norm([1, 0.02 + 0.0 * k, sg(sd) * 0.15 + sg(sd) * k * 0.3]), ARM * 0.95)); g[1] = 0.1; B.arm(sd, g, [0, 1, sg(sd)]); }
    return floorMat([0, 0, 0], 1.8, 0.7);
  },
});
def({
  id: "dead-bug", title: "Dead Bug", nl: "Dead bug", group: "Core", muscles: mus("abs|obliques,hip_flexors"), equipment: "Lichaamsgewicht", cam: { az: 30, el: 18 }, dur: 3.6,
  pose(t, B) {
    supine(B, { neck: 8 });
    const half = t < 0.5;
    const s = rep((t % 0.5) * 2, { hold0: 0.06, go: 0.38, hold1: 0.1 });
    const ext = { arm: half ? "L" : "R", leg: half ? "R" : "L" };
    for (const sd of SIDES) {
      const k = sd === ext.leg ? s : 0;
      B.legFK(sd, norm([mix(0.1, 0.98, k), mix(1, 0.12, k), sg(sd) * 0.08]), mix(90, 5, k), [1, -0.3, 0].map((v, i) => (i === 0 ? mix(1, 0.1, k) : i === 1 ? mix(-0.3, -1, k) : 0)), null, 10);
      const a = sd === ext.arm ? s : 0;
      B.armFK(sd, norm([mix(0.0, -0.98, a), mix(1, 0.15, a), sg(sd) * 0.15]), 4, [-1, 0, 0]);
    }
    return floorMat([0, 0, 0], 1.9, 0.7);
  },
});
def({
  id: "hollow-rock", title: "Hollow Rock", nl: "Hollow rock", group: "Core", muscles: mus("abs|hip_flexors"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 12 }, dur: 1.6, aliases: ["Hollow Body Rock"],
  pose(t, B) {
    const r = 18 * Math.sin(2 * Math.PI * t);
    B.trunk({ pos: [0, 0.14, 0], pitch: -90 + 22 + r, lumbar: [10, 0, 0], thoracic: [10, 0, 0], neck: [10, 0, 0] });
    const a = 22 - r;
    for (const sd of SIDES) B.legFK(sd, [Math.cos(rad(a)), Math.sin(rad(a)), sg(sd) * 0.03], 3, [0, -1, 0], null, 35);
    for (const sd of SIDES) { const T = (v) => B.dir("thorax", v); B.armFK(sd, norm(T([0.35, 1, sg(sd) * 0.12])), 3, T([1, 0, 0])); }
    return floorMat([0, 0, 0], 1.9, 0.7);
  },
});
function lyingLegs(B, fn) {
  supine(B, { neck: 8 });
  for (const sd of SIDES) B.arm(sd, [-0.15, 0.03, sg(sd) * 0.27], [0, 1, sg(sd)], [0, 1, 0]);
  fn();
  return floorMat([0, 0, 0], 1.9, 0.7);
}
def({ id: "flutter-kicks", title: "Flutter Kicks", nl: "Flutter kicks", group: "Core", muscles: mus("abs,hip_flexors"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 12 }, dur: 1.2,
  pose: (t, B) => lyingLegs(B, () => { for (const sd of SIDES) { const a = 22 + 12 * Math.sin(2 * Math.PI * t + (sd === "L" ? 0 : Math.PI)); B.legFK(sd, [Math.cos(rad(a)), Math.sin(rad(a)), sg(sd) * 0.03], 3, [0, -1, 0], null, 35); } }) });
def({ id: "ab-scissors", title: "Ab Scissors", nl: "Scissor kicks", group: "Core", muscles: mus("abs,hip_flexors|adductors"), equipment: "Lichaamsgewicht", cam: { az: 70, el: 22 }, dur: 1.4, aliases: ["Scissor Kicks"],
  pose: (t, B) => lyingLegs(B, () => { for (const sd of SIDES) { const z = sg(sd) * (0.04 + 0.2 * (0.5 + 0.5 * Math.sin(2 * Math.PI * t))) * (sd === "L" ? 1 : 1); const cr = 0.08 * Math.cos(2 * Math.PI * t) * sg(sd); B.legFK(sd, norm([Math.cos(rad(25)), Math.sin(rad(25)) + cr, z]), 3, [0, -1, 0], null, 35); } }) });
def({ id: "lying-leg-raise", title: "Lying Leg Raise", nl: "Liggende beenheffing", group: "Core", muscles: mus("abs,hip_flexors"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 12 }, aliases: ["Leg Raise", "Lying Leg Raises"],
  pose: (t, B) => { const s = repUp(t); return lyingLegs(B, () => { const a = mix(6, 88, s); for (const sd of SIDES) B.legFK(sd, [Math.cos(rad(a)), Math.sin(rad(a)), sg(sd) * 0.04], 4, [0, -1, 0], null, 30); }); } });
def({ id: "lying-knee-raise", title: "Lying Knee Raise", nl: "Liggende knieheffing", group: "Core", muscles: mus("abs,hip_flexors"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 12 },
  pose: (t, B) => { const s = repUp(t); return lyingLegs(B, () => { const a = mix(10, 95, s); for (const sd of SIDES) B.legFK(sd, [Math.cos(rad(a)), Math.sin(rad(a)), sg(sd) * 0.05], mix(15, 95, s), [1, -0.6, 0], null, 20); }); } });

// ---------- planks ----------
def({
  id: "plank", title: "Plank", nl: "Plank", group: "Core", muscles: mus("abs|obliques,shoulders_front,glutes"), equipment: "Lichaamsgewicht", cam: { az: 28, el: 12 }, dur: 3,
  pose(t, B) {
    forearmPlank(B, 0.01 * Math.sin(2 * Math.PI * t));
    return floorMat([-0.4, 0, 0], 1.9, 0.7);
  },
});
export function forearmPlank(B, dy = 0) {
  const pivot = [-1.05, 0.1, 0];
  const shY = 0.3 + dy;
  const Lb = LEG + DIM.hipDrop + DIM.lumbarBase + DIM.lumbar + DIM.shY;
  const ddy = shY - pivot[1];
  const dx = Math.sqrt(Lb * Lb - ddy * ddy);
  const u = norm([dx, ddy, 0]);
  const pitch = (Math.atan2(u[0], u[1]) * 180) / Math.PI;
  const hip = add(pivot, mul(u, LEG));
  B.trunk({ pos: add(hip, mul(u, DIM.hipDrop)), pitch, neck: [-14, 0, 0] });
  for (const sd of SIDES) { const ft = B.foot("ball", [-1.15, 0, sg(sd) * 0.09], [1, 0, 0], 72); B.leg(sd, add(B.hip(sd), mul(norm(sub(ft.ankle, B.hip(sd))), LEG * 0.999)), [0, -1, 0], ft); }
  for (const sd of SIDES) { const sh = B.shoulder(sd); B.arm(sd, [sh[0] + 0.26, 0.035, sg(sd) * 0.1], [0, -1, sg(sd) * 0.2], [0, 1, 0]); }
}
def({
  id: "side-plank", title: "Side Plank", nl: "Side plank", group: "Core", muscles: mus("obliques|abs,abductors"), equipment: "Lichaamsgewicht", cam: { az: 20, el: 12 }, dur: 3,
  pose(t, B) {
    const feetP = [-0.95, 0.07, 0];
    const target = 0.31 + 0.012 * Math.sin(2 * Math.PI * t);
    const build = (ang) => {
      B.trunk({ pos: add(feetP, [LEG + DIM.hipDrop, DIM.hipW, 0]), yaw: -90, roll: -90, neck: [0, -6, 0] });
      tiltBody(B, ang, feetP);
      return B.shoulder("R")[1];
    };
    let lo = 0, hi = 45;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (build(m) < target) lo = m; else hi = m; }
    const ang = (lo + hi) / 2;
    build(ang);
    const legDir = norm(sub(feetP, B.hip("R")));
    const up = [-Math.sin(rad(ang)), Math.cos(rad(ang)), 0];
    const toeD = [0, 0, 1];
    for (const sd of SIDES) {
      const ank = add(B.hip(sd), mul(legDir, LEG * 0.998));
      B.leg(sd, ank, [0, 0, 1], { f: toeD, u: mul(legDir, -1) });
    }
    const sh = B.shoulder("R");
    B.arm("R", [sh[0] + 0.0, 0.035, 0.27], [0, -1, 0], [0, 1, 0]);
    B.arm("L", B.pt("pelvis", [0, 0.12, 0.17]), add(up, [0, 0, -0.3]));
    return floorMat([-0.3, 0, 0], 1.9, 0.8);
  },
});
/** Rotate the whole trunk about world Z through p0 by `ang` degrees (tilting a side-lying body up). */
function tiltBody(B, ang, p0) {
  const c = Math.cos(rad(ang)), s_ = Math.sin(rad(ang));
  const rot = (v) => [c * v[0] - s_ * v[1], s_ * v[0] + c * v[1], v[2]];
  for (const k of Object.keys(B.F)) {
    const F = B.F[k];
    F.o = add(p0, rot(sub(F.o, p0)));
    F.R = F.R.map(rot);
  }
}
def({
  id: "reverse-plank", title: "Reverse Plank", nl: "Reverse plank", group: "Core", muscles: mus("glutes,lower_back|hamstrings,shoulders_rear,triceps"), equipment: "Lichaamsgewicht", cam: { az: 28, el: 12 }, dur: 3,
  pose(t, B) {
    const s = smooth(0, 0.3, t) * (1 - smooth(0.75, 1, t));
    const heel = [0.85, 0.07, 0];
    const ang = mix(70, 64, s);
    const u = [-Math.sin(rad(ang)), Math.cos(rad(ang)), 0];
    const hip = add(heel, mul(u, LEG));
    B.trunk({ pos: add(hip, mul(u, DIM.hipDrop)), pitch: -ang - 2, neck: [10, 0, 0] });
    const face = [Math.cos(rad(ang)), Math.sin(rad(ang)), 0];
    for (const sd of SIDES) B.leg(sd, add(heel, [0, 0, sg(sd) * 0.1]), face, { f: norm(add(face, mul(u, -0.6))), u });
    for (const sd of SIDES) { const sh = B.shoulder(sd); B.arm(sd, [sh[0] - 0.02, 0.035, sg(sd) * 0.2], [-1, 0, sg(sd) * 0.2], [0, 1, 0]); }
    // lift the hips off the floor at the start
    return floorMat([0.2, 0, 0], 1.9, 0.7);
  },
});
def({
  id: "shoulder-taps", title: "Shoulder Taps", nl: "Shoulder taps", group: "Core", muscles: mus("abs,obliques|shoulders_front,triceps"), equipment: "Lichaamsgewicht", cam: { az: 40, el: 14 }, dur: 2,
  pose(t, B) {
    plank(B, 0, { noArms: true, feetW: 0.18 });
    for (const sd of SIDES) {
      const ph = sd === "L" ? t : (t + 0.5) % 1;
      const k = ph < 0.5 ? Math.sin(Math.PI * ph / 0.5) : 0;
      const sh = B.shoulder(sd);
      const floor = [sh[0] + 0.03, 0.035, sg(sd) * 0.2];
      const tap = add(B.shoulder(sd === "L" ? "R" : "L"), [0.05, 0.05, 0]);
      B.arm(sd, lerp(floor, tap, k), k > 0.2 ? [-0.4, -0.4, sg(sd) * 1] : [-0.7, 0.2, sg(sd) * 0.8], [0, 1, 0]);
    }
    return floorMat([-0.4, 0, 0], 1.9, 0.7);
  },
});
def({
  id: "mountain-climber", title: "Mountain Climber", nl: "Mountain climber", group: "Cardio", muscles: mus("abs,hip_flexors|shoulders_front,quadriceps"), equipment: "Lichaamsgewicht", cam: { az: 28, el: 12 }, dur: 1.2, aliases: ["Mountain Climbers"],
  pose(t, B) {
    plank(B, 0, {});
    for (const sd of SIDES) {
      const ph = sd === "L" ? t : (t + 0.5) % 1;
      const k = Math.max(0, Math.sin(2 * Math.PI * ph));
      if (k > 0.02) {
        const hip = B.hip(sd);
        const ft = [mix(-1.15, -0.3, k), mix(0, 0.05, k), sg(sd) * 0.09];
        const f = B.foot("ball", ft, [1, 0, 0], mix(72, 30, k));
        B.leg(sd, f.ankle, [0.3, -1, 0], f);
      }
    }
    return floorMat([-0.4, 0, 0], 1.9, 0.7);
  },
});
def({
  id: "spiderman", title: "Spiderman", nl: "Spiderman plank", group: "Core", muscles: mus("obliques,abs|hip_flexors,shoulders_front"), equipment: "Lichaamsgewicht", cam: { az: 50, el: 20 }, dur: 2.6, aliases: ["Spiderman Push Up", "Spiderman Plank"],
  pose(t, B) {
    plank(B, 0, {});
    for (const sd of SIDES) {
      const ph = sd === "L" ? t : (t + 0.5) % 1;
      const k = ph < 0.5 ? Math.sin(Math.PI * ph / 0.5) : 0;
      if (k > 0.02) {
        const el = B.elbow(sd);
        const ft = [mix(-1.15, -0.25, k), mix(0, 0.22, k), sg(sd) * mix(0.09, 0.42, k)];
        const f = B.foot("ball", ft, [1, 0, sg(sd) * 0.5], mix(72, 10, k));
        B.leg(sd, f.ankle, [0.2, 0.0, sg(sd) * 1], f);
      }
    }
    return floorMat([-0.4, 0, 0], 1.9, 0.8);
  },
});
def({
  id: "downward-dog", title: "Downward Dog", nl: "Neerwaartse hond", group: "Mobiliteit", muscles: mus("hamstrings,calves|shoulders_front,lats"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 8 }, dur: 3.4,
  pose(t, B) {
    const s = smooth(0.05, 0.4, t) * (1 - smooth(0.7, 0.98, t));
    const hip = [mix(-0.05, -0.18, s), mix(0.55, 0.92, s), 0];
    B.trunk({ pos: hip, pitch: mix(95, 132, s), neck: [mix(-10, 10, s), 0, 0] });
    for (const sd of SIDES) B.stand(sd, [-0.6, 0, sg(sd) * 0.11], toeDir(sd, 3), [1, 0.4, 0], mix(60, 8, s), "ball");
    for (const sd of SIDES) B.arm(sd, [0.5, 0.035, sg(sd) * 0.22], [-0.2, 0.6, sg(sd) * 1], [0, 1, 0]);
    return floorMat([-0.05, 0, 0], 1.6, 0.7);
  },
});
def({
  id: "cat-cow-stretch", title: "Cat Cow", nl: "Cat-cow", group: "Mobiliteit", muscles: mus("lower_back|abs,upper_back"), equipment: "Lichaamsgewicht", cam: { az: 20, el: 10 }, dur: 4, aliases: ["Cat Cow Stretch", "Cat-Cow"],
  pose(t, B) {
    const c = Math.sin(2 * Math.PI * t);
    B.trunk({ pos: [0, 0.51, 0], pitch: 80, lumbar: [18 * c, 0, 0], thoracic: [16 * c, 0, 0], neck: [c > 0 ? 28 * c : 30 * c, 0, 0] });
    for (const sd of SIDES) { const hip = B.hip(sd); B.leg(sd, [hip[0] - DIM.shin + 0.01, 0.04, sg(sd) * 0.11], [0.2, -1, 0], { f: [-1, 0.05, 0], u: [0, -1, 0] }); }
    for (const sd of SIDES) { const sh = B.shoulder(sd); B.arm(sd, [sh[0] + 0.03, 0.035, sg(sd) * 0.17], [-1, 0, sg(sd) * 0.3], [0, 1, 0]); }
    return floorMat([0, 0, 0], 1.5, 0.7);
  },
});
def({
  id: "scapular-push-up", title: "Scapular Push Up", nl: "Scapula push-up", group: "Borst", muscles: mus("upper_back,chest|shoulders_front,abs"), equipment: "Lichaamsgewicht", cam: { az: 28, el: 12 }, dur: 2.2, aliases: ["Scap Push Up", "Scapular Push-up"],
  pose(t, B) { const s = repUp(t); plank(B, 0, { prot: mix(-0.04, 0.05, s) }); return floorMat([-0.4, 0, 0], 1.9, 0.7); },
});
def({
  id: "kneeling-hip-flexor-stretch", title: "Kneeling Hip Flexor Stretch", nl: "Heupbuiger-stretch (knielend)", group: "Mobiliteit", muscles: mus("hip_flexors,quadriceps"), equipment: "Lichaamsgewicht", cam: { az: 22, el: 8 }, dur: 3.6,
  pose(t, B) {
    const s = smooth(0.05, 0.4, t) * (1 - smooth(0.7, 0.98, t));
    B.trunk({ pos: [mix(-0.05, 0.08, s), 0.55, 0], pitch: mix(2, -6, s), neck: [0, 0, 0] });
    B.stand("L", [0.4, 0, 0.11], toeDir("L", 6), [1, 0, 0.1]);
    const hip = B.hip("R");
    B.leg("R", [hip[0] - 0.42 - 0.12 * s, 0.04, -0.11], [0.1, -1, 0], { f: [-1, 0.02, 0], u: [0, -1, 0] });
    holdLoad(B, "bw-hips");
    return floorMat([0, 0, 0], 1.5, 0.6);
  },
});

// ---------- hanging ----------
export function hang(B, o = {}) {
  const barY = o.barY ?? 2.25;
  B.trunk({ pos: [0, 1.3, 0], pitch: o.pitch ?? 0, lumbar: [o.lumbar ?? 0, 0, 0], neck: [0, 0, 0], scapL: [0.05, 0], scapR: [0.05, 0] });
  const sh = B.shoulder("L");
  const shY = barY - Math.sqrt(ARM * ARM * 0.985 - 0.04);
  B.trunk({ pos: [-sh[0] + (o.dx || 0), 1.3 + shY - sh[1], 0], pitch: o.pitch ?? 0, lumbar: [o.lumbar ?? 0, 0, 0], neck: [0, 0, 0], scapL: [0.05, 0], scapR: [0.05, 0] });
  for (const sd of SIDES) B.arm(sd, [0, barY, sg(sd) * 0.36], [-0.3, -0.5, sg(sd)]);
  return pullupBar(barY, 0, 1.3);
}
def({ id: "hanging-leg-raise", title: "Hanging Leg Raise", nl: "Hanging leg raise", group: "Core", muscles: mus("abs,hip_flexors|obliques,forearms"), equipment: "Optrekstang", cam: { az: 25, el: 2 }, aliases: ["Hanging Leg Raises"],
  pose(t, B) { const s = repUp(t); const P = hang(B, { lumbar: 14 * s, pitch: -6 * s }); const a = mix(4, 95, s); for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [Math.sin(rad(a)), -Math.cos(rad(a)), 0]), [0, 0, sg(sd) * 0.04])), 4, B.dir("pelvis", [-1, 0, 0]), null, 30); return P; } });
def({ id: "hanging-knee-raise", title: "Hanging Knee Raise", nl: "Hanging knee raise", group: "Core", muscles: mus("abs,hip_flexors|forearms"), equipment: "Optrekstang", cam: { az: 25, el: 2 },
  pose(t, B) { const s = repUp(t); const P = hang(B, { lumbar: 12 * s }); const a = mix(6, 105, s); for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [Math.sin(rad(a)), -Math.cos(rad(a)), 0]), [0, 0, sg(sd) * 0.05])), mix(10, 100, s), B.dir("pelvis", [-1, 0, 0]), null, 20); return P; } });
def({ id: "toes-to-bar", title: "Toes to Bar", nl: "Toes to bar", group: "Core", muscles: mus("abs,hip_flexors|lats,forearms"), equipment: "Optrekstang", cam: { az: 20, el: 2 }, aliases: ["Toes To Bar"],
  pose(t, B) { const s = repUp(t); const P = hang(B, { lumbar: 25 * s, pitch: -30 * s, dx: -0.1 * s }); const a = mix(4, 165, s); for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [Math.sin(rad(a)), -Math.cos(rad(a)), 0]), [0, 0, sg(sd) * 0.04])), mix(4, 20, s), B.dir("pelvis", [-1, 0, 0]), null, 30); return P; } });
function captain(B, s, legs) {
  // forearms on the pads of a captain's chair / parallel bars
  B.trunk({ pos: [0, 1.15, 0], pitch: -4, lumbar: [12 * s, 0, 0], neck: [0, 0, 0], scapL: [-0.03, 0], scapR: [-0.03, 0] });
  for (const sd of SIDES) B.arm(sd, add(B.shoulder(sd), [0.3, -0.24, sg(sd) * 0.04]), [-0.3, -1, sg(sd) * 0.2], [0, 1, 0]);
  const a = mix(6, legs ? 92 : 100, s);
  for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [Math.sin(rad(a)), -Math.cos(rad(a)), 0]), [0, 0, sg(sd) * 0.04])), legs ? 4 : mix(8, 95, s), B.dir("pelvis", [-1, 0, 0]), null, 25);
  const ey = B.elbow("L")[1] - 0.04;
  return [...SIDES.map((sd) => box([0.12, ey, sg(sd) * 0.24], [0.4, 0.06, 0.12], "pad")), ...SIDES.map((sd) => cyl([0.32, ey + 0.05, sg(sd) * 0.24], [0.32, ey + 0.05, sg(sd) * 0.24 - sg(sd) * 0.0 + 0.001], 0.02, 0.02, "steel")), box([-0.2, 0.9, 0], [0.1, 1.8, 0.6], "machine"), ...SIDES.map((sd) => cyl([0.25, 0, sg(sd) * 0.3], [0.25, ey, sg(sd) * 0.3], 0.03, 0.03, "frame"))];
}
def({ id: "knee-raise-parallel-bars", title: "Knee Raise Parallel Bars", nl: "Knieheffing (captain's chair)", group: "Core", muscles: mus("abs,hip_flexors"), equipment: "Captain's chair", cam: { az: 25, el: 4 }, aliases: ["Captain's Chair Knee Raise"], pose: (t, B) => captain(B, repUp(t), false) });
def({ id: "leg-raise-parallel-bars", title: "Leg Raise Parallel Bars", nl: "Beenheffing (captain's chair)", group: "Core", muscles: mus("abs,hip_flexors"), equipment: "Captain's chair", cam: { az: 25, el: 4 }, aliases: ["Captain's Chair Leg Raise"], pose: (t, B) => captain(B, repUp(t), true) });
def({
  id: "l-sit-hold", title: "L-Sit Hold", nl: "L-sit", group: "Core", muscles: mus("abs,hip_flexors|triceps,quadriceps"), equipment: "Dipstation", cam: { az: 30, el: 6 }, dur: 3,
  pose(t, B) {
    const dy = 0.01 * Math.sin(2 * Math.PI * t);
    const hy = 1.0;
    B.trunk({ pos: [0, 1.0, 0], pitch: -4, lumbar: [10, 0, 0], neck: [-4, 0, 0], scapL: [-0.04, 0], scapR: [-0.04, 0] });
    const sh = B.shoulder("L");
    B.trunk({ pos: [0 - sh[0], 1.0 + (hy + 0.53 + dy) - sh[1], 0], pitch: -4, lumbar: [10, 0, 0], neck: [-4, 0, 0], scapL: [-0.04, 0], scapR: [-0.04, 0] });
    for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [1, -0.02, 0]), [0, 0, sg(sd) * 0.03])), 2, [0, -1, 0], null, 40);
    for (const sd of SIDES) B.arm(sd, [0.0, hy, sg(sd) * 0.25], [-1, 0, sg(sd) * 0.2], [0, 1, 0]);
    return parallelBars(hy, -0.35, 0.35, 0.25);
  },
});
function lever(B, s) {
  // hanging, body rises to horizontal with straight arms
  const barY = 2.25;
  const ang = mix(0, 90, s); // body angle from vertical (feet swing forward-up)
  B.trunk({ pos: [0, 1.3, 0], pitch: -ang, lumbar: [0, 0, 0], neck: [ang * 0.2, 0, 0], scapL: [-0.03, 0], scapR: [-0.03, 0] });
  const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const armDir = norm([Math.sin(rad(ang * 0.5)) * 0.3, 1, 0]);
  const shT = sub([0, barY, 0], mul(armDir, ARM * 0.97));
  B.trunk({ pos: add([0, 1.3, 0], sub(shT, sh)), pitch: -ang, neck: [ang * 0.2, 0, 0], scapL: [-0.03, 0], scapR: [-0.03, 0] });
  for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [0, -1, 0]), [0, 0, sg(sd) * 0.03])), 2, B.dir("pelvis", [-1, 0, 0]), null, 40);
  for (const sd of SIDES) B.arm(sd, [0, barY, sg(sd) * 0.3], [0, -1, sg(sd)]);
  return pullupBar(barY, 0, 1.3);
}
def({ id: "front-lever-hold", title: "Front Lever Hold", nl: "Front lever (vasthouden)", group: "Core", muscles: mus("lats,abs|upper_back,shoulders_rear"), equipment: "Optrekstang", cam: { az: 25, el: 2 }, dur: 3, pose: (t, B) => lever(B, 0.94 + 0.03 * Math.sin(2 * Math.PI * t)) });
def({ id: "front-lever-raise", title: "Front Lever Raise", nl: "Front lever raise", group: "Core", muscles: mus("lats,abs|upper_back"), equipment: "Optrekstang", cam: { az: 25, el: 2 }, pose: (t, B) => lever(B, repUp(t)) });
function dragon(B, s) {
  // lying on a bench, holding behind the head, body straight rising from the shoulders
  const ang = mix(8, 70, s);
  B.trunk({ pos: [0, 0.6, 0], pitch: -90 - ang, neck: [20 + ang * 0.3, 0, 0] });
  const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const anchor = [-0.5, 0.57, 0];
  B.trunk({ pos: add([0, 0.6, 0], sub(anchor, sh)), pitch: -90 - ang, neck: [20 + ang * 0.3, 0, 0] });
  for (const sd of SIDES) B.legFK(sd, norm(add(B.dir("pelvis", [0, -1, 0]), [0, 0, sg(sd) * 0.03])), 2, B.dir("pelvis", [1, 0, 0]), null, 40);
  for (const sd of SIDES) B.arm(sd, [-0.78, 0.48, sg(sd) * 0.12], [0.2, 1, sg(sd)]);
  return bench([-0.3, 0.44, 0], { dir: [1, 0, 0], L: 1.1 });
}
def({ id: "dragon-flag", title: "Dragon Flag", nl: "Dragon flag", group: "Core", muscles: mus("abs|obliques,hip_flexors,lats"), equipment: "Bank", cam: { az: 28, el: 8 }, pose: (t, B) => dragon(B, 1 - repDown(t)) });
def({ id: "dragonfly", title: "Dragonfly", nl: "Dragonfly", group: "Core", muscles: mus("abs|obliques,hip_flexors"), equipment: "Bank", cam: { az: 28, el: 8 }, pose: (t, B) => dragon(B, (1 - repDown(t)) * 0.8) });

def({
  id: "ab-wheel", title: "Ab Wheel", nl: "Ab wheel rollout", group: "Core", muscles: mus("abs|lats,shoulders_front,obliques"), equipment: "Ab wheel", cam: { az: 25, el: 8 }, aliases: ["Ab Wheel Rollout", "Ab Rollout"],
  pose(t, B) {
    const s = repDown(t);
    const kneeP = [-0.35, 0.06, 0];
    const ang = mix(32, 72, s); // thigh angle from vertical, leaning forward
    const d = [Math.sin(rad(ang)), Math.cos(rad(ang)), 0];
    const hip = add(kneeP, mul(d, DIM.thigh));
    B.trunk({ pos: add(hip, mul(d, DIM.hipDrop)), pitch: mix(58, 84, s), lumbar: [mix(14, 4, s), 0, 0], thoracic: [mix(10, 4, s), 0, 0], neck: [-20, 0, 0] });
    // wheel on the floor at (almost) straight arms' length in front of the shoulders
    const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
    const reach = ARM * 0.95, dy = Math.max(0, sh[1] - 0.1);
    const wheel = [sh[0] + Math.sqrt(Math.max(0, reach * reach - dy * dy)), 0.1, 0];
    for (const sd of SIDES) B.leg(sd, [kneeP[0] - DIM.shin, 0.04, sg(sd) * 0.1], [0.2, -1, 0], { f: [-1, 0, 0], u: [0, -1, 0] });
    for (const sd of SIDES) B.arm(sd, add(wheel, [0, 0, sg(sd) * 0.09]), [-0.3, 1, sg(sd) * 0.3]);
    return [cyl(add(wheel, [0, 0, -0.04]), add(wheel, [0, 0, 0.04]), 0.1, 0.1, "rubber"), cyl(add(wheel, [0, 0, -0.14]), add(wheel, [0, 0, 0.14]), 0.016, 0.016, "steel"), ...floorMat([0, 0, 0], 1.9, 0.6)];
  },
});

// ---------- rotation ----------
def({
  id: "russian-twist-bodyweight", title: "Russian Twist (Bodyweight)", nl: "Russian twist", group: "Core", muscles: mus("obliques,abs"), equipment: "Lichaamsgewicht", cam: { az: 55, el: 16 }, dur: 2, aliases: ["Russian Twist"],
  pose(t, B) { return twist(B, t, null); },
});
def({ id: "russian-twist-weighted", title: "Russian Twist (Weighted)", nl: "Russian twist met gewicht", group: "Core", muscles: mus("obliques,abs"), equipment: "Halterschijf", cam: { az: 55, el: 16 }, dur: 2, pose: (t, B) => twist(B, t, "plate") });
function twist(B, t, load) {
  const tw = 34 * Math.sin(2 * Math.PI * t);
  B.trunk({ pos: [0, 0.13, 0], pitch: -48, lumbar: [10, 0, tw * 0.35], thoracic: [10, 0, tw * 0.65], neck: [10, 0, 0] });
  for (const sd of SIDES) B.legFK(sd, norm([0.75, 0.5, sg(sd) * 0.08]), 85, [1, -0.6, 0], null, 0);
  const c = B.pt("thorax", [0.33, 0.06, 0]);
  for (const sd of SIDES) B.arm(sd, add(c, B.dir("thorax", [0, 0, sg(sd) * (load ? 0.12 : 0.04)])), B.dir("thorax", [0, -1, sg(sd) * 0.6]));
  const P = floorMat([0.1, 0, 0], 1.4, 0.7);
  if (load === "plate") P.push(...plate(c, B.dir("thorax", [1, 0, 0]).map((v) => v), 0.14, 0.03));
  return P;
}
function cableTwist(B, s, up) {
  B.trunk({ pos: [0, STAND - 0.06, 0], pitch: 0, lumbar: [0, 0, 0], thoracic: [0, 0, 0] });
  feet(B, { x: 0.03, w: 0.2, out: 10 });
  const pul = up ? [0.0, 0.15, -0.9] : [0.0, 2.05, -0.9];
  const tw = mix(0, -80, s);
  B.trunk({ pos: [0, STAND - 0.06, 0], yaw: 0, lumbar: [0, 0, tw * 0.3], thoracic: [0, 0, tw * 0.7], neck: [0, 0, -tw * 0.2] });
  feet(B, { x: 0.03, w: 0.2, out: 10 });
  const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const start = add(sh, mul(norm(sub(pul, sh)), ARM * 0.9));
  const end = add(sh, mul(norm(up ? [0.2, 0.6, 0.9] : [0.25, -0.6, 0.9]), ARM * 0.9));
  const h = lerp(start, end, s);
  for (const sd of SIDES) B.arm(sd, add(h, [0, 0, sg(sd) * 0.03]), [0, -1, 0]);
  return [cable(pul, h), ...dHandle(h, [0, 1, 0]), box([0, 1.0, -1.0], [0.16, 2.0, 0.16], "frame")];
}
def({ id: "cable-twist-down-to-up", title: "Cable Twist (Down to up)", nl: "Cable woodchop (laag naar hoog)", group: "Core", muscles: mus("obliques|abs,shoulders_front"), equipment: "Kabel", cam: { az: 80, el: 8 }, aliases: ["Low to High Woodchop"], pose: (t, B) => cableTwist(B, repUp(t), true) });
def({ id: "cable-twist-up-to-down", title: "Cable Twist (Up to down)", nl: "Cable woodchop (hoog naar laag)", group: "Core", muscles: mus("obliques|abs,shoulders_front"), equipment: "Kabel", cam: { az: 80, el: 8 }, aliases: ["Woodchop", "Cable Woodchop"], pose: (t, B) => cableTwist(B, repUp(t), false) });
def({
  id: "torso-rotation", title: "Torso Rotation", nl: "Romprotatie", group: "Core", muscles: mus("obliques|abs"), equipment: "Machine", cam: { az: 70, el: 10 }, dur: 2.6,
  pose(t, B) {
    const tw = 45 * Math.sin(2 * Math.PI * t);
    B.trunk({ pos: [0, 0.6, 0], pitch: 0, lumbar: [0, 0, tw * 0.4], thoracic: [0, 0, tw * 0.6], neck: [0, 0, -tw * 0.3] });
    for (const sd of SIDES) B.stand(sd, [0.42, 0, sg(sd) * 0.16], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
    holdLoad(B, "bw-chest");
    return [box([0, 0.5, 0], [0.42, 0.08, 0.42], "pad"), cyl([0, 0, 0], [0, 0.46, 0], 0.04, 0.04, "frame"), ell(B.pt("thorax", [0.2, 0.18, 0]), [0.05, 0.12, 0.18], "pad"), box([0, 0.02, 0], [0.6, 0.04, 0.5], "machine")];
  },
});
def({
  id: "landmine-180", title: "Landmine 180", nl: "Landmine 180", group: "Core", muscles: mus("obliques,abs|shoulders_front"), equipment: "Stang", cam: { az: 50, el: 12 }, dur: 3,
  pose(t, B) {
    const sw = Math.sin(2 * Math.PI * t);
    B.trunk({ pos: [0, STAND - 0.06, 0], pitch: 6, lumbar: [0, 0, -sw * 12], thoracic: [0, 0, -sw * 25], neck: [0, 0, sw * 5] });
    feet(B, { x: 0.03, w: 0.2, out: 10 });
    const piv = [1.8, 0.04, 0];
    const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
    const end = add(sh, [ARM * 0.75, -0.18 - 0.12 * Math.abs(sw), sw * 0.5]);
    for (const sd of SIDES) B.arm(sd, add(end, [0, 0, sg(sd) * 0.035]), [-0.3, -1, sg(sd) * 0.6]);
    const d = norm(sub(end, piv));
    return [cyl(piv, add(end, mul(d, 0.2)), 0.015, 0.015, "steel"), cyl(add(end, mul(d, -0.24)), add(end, mul(d, -0.2)), 0.2, 0.2, "rubber"), box(piv, [0.2, 0.08, 0.2], "frame")];
  },
});
function sideBend(B, s, db) {
  B.trunk({ pos: [0, STAND - 0.01, 0], roll: 0, lumbar: [0, mix(6, -16, s), 0], thoracic: [0, mix(6, -18, s), 0], neck: [0, 0, 0] });
  feet(B, { x: 0.03, w: 0.14, out: 8 });
  const P = [];
  if (db) { const g = (B.hang("R", 0.0, 0.03, 4), B.hand("R")); P.push(...dumbbell(g, [1, 0, 0])); B.arm("L", B.pt("head", [-0.04, 0.16, 0.07]), [0.4, 0.3, 1]); }
  else holdLoad(B, "bw-head");
  return P;
}
def({ id: "side-bend", title: "Side Bend", nl: "Side bend", group: "Core", muscles: mus("obliques"), equipment: "Lichaamsgewicht", cam: { az: 82, el: 6 }, pose: (t, B) => sideBend(B, repUp(t), false) });
def({ id: "side-bend-dumbbell", title: "Side Bend (Dumbbell)", nl: "Side bend (dumbbell)", group: "Core", muscles: mus("obliques"), equipment: "Dumbbell", cam: { az: 82, el: 6 }, aliases: ["Dumbbell Side Bend"], pose: (t, B) => sideBend(B, repUp(t), true) });

def({
  id: "cable-crunch", title: "Cable Crunch", nl: "Cable crunch", group: "Core", muscles: mus("abs|obliques"), equipment: "Kabel", cam: { az: 25, el: 8 }, aliases: ["Kneeling Cable Crunch"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, 0.06 + DIM.thigh * 0.97 + DIM.hipDrop, 0], pitch: mix(16, 28, s), lumbar: [mix(5, 32, s), 0, 0], thoracic: [mix(5, 42, s), 0, 0], neck: [mix(10, 22, s), 0, 0] });
    for (const sd of SIDES) B.leg(sd, [B.hip(sd)[0] - 0.4, 0.05, sg(sd) * 0.12], [0.2, -1, 0], { f: [-1, 0, 0], u: [0, -1, 0] });
    const head = B.headCenter();
    const c = add(head, B.dir("head", [0.06, 0.04, 0]));
    for (const sd of SIDES) B.arm(sd, add(c, B.dir("head", [0.02, 0, sg(sd) * 0.09])), B.dir("thorax", [1, -0.4, sg(sd) * 0.4]));
    const pul = [0.55, 2.05, 0];
    return [cable(pul, add(c, [0, 0.08, 0])), ...ropeHandle(add(c, [0, 0.12, 0]), [0, -1, 0], [0, 0, 1], 0.08).slice(0, 2), box([0.65, 1.1, 0], [0.16, 2.2, 0.2], "frame"), ...floorMat([0, 0, 0], 1.2, 0.6)];
  },
});
def({
  id: "crunch-machine", title: "Crunch (Machine)", nl: "Crunch (machine)", group: "Core", muscles: mus("abs|obliques"), equipment: "Machine", cam: { az: 30, el: 8 }, aliases: ["Ab Crunch Machine"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, 0.6, 0], pitch: mix(-6, 10, s), lumbar: [mix(0, 22, s), 0, 0], thoracic: [mix(0, 30, s), 0, 0], neck: [mix(0, 16, s), 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.42, 0, sg(sd) * 0.16], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
    const P = [box([0, 0.5, 0], [0.42, 0.08, 0.42], "pad"), box([-0.2, 0.25, 0], [0.4, 0.46, 0.3], "machine"), box([-0.3, 0.9, 0], [0.08, 0.7, 0.36], "pad")];
    for (const sd of SIDES) { B.arm(sd, B.pt("thorax", [0.12, 0.34, sg(sd) * 0.16]), B.dir("thorax", [0.8, -0.4, sg(sd) * 0.5])); P.push(cyl(B.hand(sd), [-0.25, 1.35, sg(sd) * 0.25], 0.022, 0.022, "frame")); P.push(ell(B.pt("thorax", [0.08, 0.3, sg(sd) * 0.12]), [0.05, 0.05, 0.06], "pad")); }
    return P;
  },
});
def({
  id: "jack-knife-suspension", title: "Jack Knife (Suspension)", nl: "Jackknife (TRX)", group: "Core", muscles: mus("abs,hip_flexors|shoulders_front"), equipment: "TRX", cam: { az: 25, el: 10 },
  pose(t, B) {
    const s = repUp(t);
    plank(B, 0, { footY: 0.45, noArms: false });
    // feet in the straps: knees come toward the chest
    const ankleTop = [-1.05, 0.5, 0];
    for (const sd of SIDES) {
      const tgt = [mix(-1.05, -0.45, s), mix(0.5, 0.45, s), sg(sd) * 0.09];
      B.leg(sd, tgt, [0.3, -1, 0], { f: [-0.2, -1, 0].map((v, i) => v), u: norm([1, 0.2, 0]) });
    }
    const anchor = [-1.2, 2.4, 0];
    return [...SIDES.map((sd) => cyl(anchor, add(B.ankle(sd), [0, 0.05, 0]), 0.012, 0.012, "band")), ...floorMat([-0.4, 0, 0], 1.9, 0.7)];
  },
});

// ---------- neck ----------
function neckLying(B, s, flex, weighted) {
  if (flex) {
    B.trunk({ pos: [0.1, 0.57, 0], pitch: -90, neck: [mix(-30, 40, s), 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.6, 0, sg(sd) * 0.2], toeDir(sd, 15), [0.4, 1, sg(sd) * 0.4]);
  } else {
    B.trunk({ pos: [0.1, 0.57, 0], pitch: 90, neck: [mix(40, -30, s), 0, 0] });
    for (const sd of SIDES) B.stand(sd, [-0.55, 0, sg(sd) * 0.2], toeDir(sd, 10), [1, 0.4, sg(sd) * 0.4], 30, "ball");
  }
  const P = bench([flex ? -0.1 : 0.3, 0.44, 0], { dir: [1, 0, 0], L: 1.0 });
  if (weighted) { const c = B.pt("head", [flex ? 0.1 : -0.1, 0.16, 0]); P.push(...plate(c, B.dir("head", [1, 0, 0]), 0.12, 0.025)); for (const sd of SIDES) B.arm(sd, add(c, B.dir("head", [0, 0, sg(sd) * 0.1])), B.dir("thorax", [flex ? -1 : 1, 0, sg(sd)])); }
  else for (const sd of SIDES) B.arm(sd, flex ? B.pt("pelvis", [0.12, 0.06, sg(sd) * 0.16]) : [B.shoulder(sd)[0] + 0.1, 0.48, sg(sd) * 0.18], [0, -1, sg(sd)]);
  return P;
}
def({ id: "lying-neck-curls", title: "Lying Neck Curls", nl: "Neck curl (liggend)", group: "Nek", muscles: mus("traps"), equipment: "Bank", cam: { az: 25, el: 10 }, aliases: ["Neck Flexion"], pose: (t, B) => neckLying(B, repUp(t), true, false) });
def({ id: "lying-neck-curls-weighted", title: "Lying Neck Curls (Weighted)", nl: "Neck curl met gewicht", group: "Nek", muscles: mus("traps"), equipment: "Halterschijf", cam: { az: 25, el: 10 }, pose: (t, B) => neckLying(B, repUp(t), true, true) });
def({ id: "lying-neck-extension", title: "Lying Neck Extension", nl: "Neck extension (liggend)", group: "Nek", muscles: mus("traps|upper_back"), equipment: "Bank", cam: { az: 25, el: 10 }, aliases: ["Neck Extension"], pose: (t, B) => neckLying(B, repUp(t), false, false) });
def({ id: "lying-neck-extension-weighted", title: "Lying Neck Extension (Weighted)", nl: "Neck extension met gewicht", group: "Nek", muscles: mus("traps|upper_back"), equipment: "Halterschijf", cam: { az: 25, el: 10 }, pose: (t, B) => neckLying(B, repUp(t), false, true) });
def({
  id: "neck-lateral-flexion", title: "Neck Lateral Flexion", nl: "Nek zijwaarts buigen", group: "Nek", muscles: mus("traps"), equipment: "Lichaamsgewicht", cam: { az: 80, el: 6 }, dur: 3,
  pose(t, B) {
    const b = 30 * Math.sin(2 * Math.PI * t);
    B.trunk({ pos: [0, STAND - 0.01, 0], neck: [0, b, 0] });
    feet(B, { x: 0.03, w: 0.12, out: 8 });
    B.arm("L", B.pt("head", [0.0, 0.17, 0.09]), [0, 0.2, 1]);
    B.hang("R", 0.02, 0.04, 8);
    return [];
  },
});
