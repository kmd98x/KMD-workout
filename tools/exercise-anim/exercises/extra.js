// Extra exercises for the extended catalog (features/exercises/library/catalog.json):
// rotator cuff, scapula, hand, neck, breathing, hip, knee, ankle and foot work,
// carries, stretches and a few strength variants. Titles are the catalog names,
// so the app finds them by name. Muscles use the catalog's app muscle ids.
import { def, mus, feet, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG, cross, dot, len, clamp, frameYX, rotv } from "./lib.js";
import { holdLoad } from "./hold.js";
import { repDown, repUp, rep, keys, smooth, wave, ease } from "../engine/core.js";
import { barbell, bench, box, cyl, ell, dumbbell, plate, kettlebell, floorMat, plyoBox, band, cableTower, cable, dHandle, ropeHandle, straightHandle, pullupBar, parallelBars, rings, tor } from "../engine/equip.js";
import { plank } from "./chest.js";
import { seat, proneIncline } from "./shoulders.js";
import { supine, kneesBent, hang, forearmPlank } from "./core.js";
import { quadruped, sideLying, bridge } from "./glutes.js";
import { gait } from "./cardio.js";
import { slug } from "./legs.js";

// ---------- small helpers ----------
const T = (B, v) => B.dir("thorax", v);
const P = (B, v) => B.pt("thorax", v);
const L = "L", R = "R";
const loop = (t, k = 1) => 0.5 - 0.5 * Math.cos(2 * Math.PI * t * k); // 0..1..0, smooth
const pulse = (t) => 0.5 - 0.5 * Math.cos(4 * Math.PI * t); // two gentle pulses
const wall = (x, z = 0, w = 1.6, h = 2.3, axis = "x") => (axis === "x" ? box([x, h / 2, z], [0.08, h, w], "wall") : box([x, h / 2, z], [w, h, 0.08], "wall"));
const sbox = (c, s, m = "pad") => box(c, s, m, undefined, 0.025, 1);
const ball = (c, r = 0.32) => ell(c, [r, r, r], "ball", undefined, 1);

function stand(B, o = {}) {
  B.trunk({ pos: [o.x ?? 0, STAND - 0.005 - (o.drop ?? 0), o.z ?? 0], pitch: o.lean ?? 0, yaw: o.yaw ?? 0, roll: o.roll ?? 0, lumbar: o.lumbar || [0, 0, 0], thoracic: o.thoracic || [0, 0, 0], neck: o.neck || [0, 0, 0], scapL: o.scapL || o.scap || [0, 0], scapR: o.scapR || o.scap || [0, 0] });
  if (!o.noFeet) feet(B, { w: o.w ?? 0.11, out: o.out ?? 8, x: o.fx ?? 0.03 });
}
/** Seated on a box/bench, feet on the floor. Returns the seat. */
function sit(B, o = {}) {
  B.trunk({ pos: [0, 0.6, 0], pitch: o.lean ?? -2, lumbar: o.lumbar || [0, 0, 0], thoracic: o.thoracic || [0, 0, 0], neck: o.neck || [0, 0, 0], scapL: o.scapL || o.scap || [0, 0], scapR: o.scapR || o.scap || [0, 0], yaw: o.yaw ?? 0 });
  if (!o.noFeet) for (const sd of SIDES) B.stand(sd, [0.44, 0, sg(sd) * (o.w ?? 0.17)], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
  return [sbox([-0.02, 0.26, 0], [0.42, 0.5, 0.4])];
}
/** Lying on the back; hook-lying (knees bent) unless o.straight. */
function lieBack(B, o = {}) {
  supine(B, o);
  if (o.straight) for (const sd of SIDES) B.legFK(sd, [1, -0.02, sg(sd) * 0.05], 4, [0, 1, 0], null, 25);
  else if (!o.noLegs) kneesBent(B, o);
  return floorMat([0, 0, 0], 1.9, 0.7);
}
/** Lying face down, legs long. */
function prone(B, o = {}) {
  B.trunk({ pos: [0, 0.115 + (o.lift || 0), 0], pitch: 90 - (o.chest || 0), lumbar: [-(o.arch || 0), 0, 0], thoracic: [-(o.archT || 0), 0, 0], neck: [o.neck ?? -6, 0, 0], scapL: o.scap || [0, 0], scapR: o.scap || [0, 0] });
  for (const sd of SIDES) if (o.skipLeg !== sd) B.legFK(sd, [-1, -0.1, sg(sd) * 0.07], 2, [0, 1, 0], null, 60);
  return floorMat([0, 0, 0], 1.9, 0.7);
}
/** Tall kneeling (o.sitBack: hips toward the heels). */
function kneel(B, o = {}) {
  const sb = o.sitBack || 0;
  B.trunk({ pos: [mix(0, -0.3, sb), mix(0.06 + DIM.thigh + DIM.hipDrop, 0.32, sb), 0], pitch: o.lean ?? 0, lumbar: o.lumbar || [0, 0, 0], neck: o.neck || [0, 0, 0], yaw: o.yaw ?? 0 });
  for (const sd of SIDES) B.leg(sd, [-0.44, 0.06, sg(sd) * 0.11], [1, -0.6, 0], { f: [-1, 0.02, 0], u: [0, -1, 0] });
  return floorMat([-0.1, 0, 0], 1.6, 0.7);
}
/** Half-kneeling: `front` foot forward, other knee down. */
function halfKneel(B, front = L, o = {}) {
  B.trunk({ pos: [0, 0.06 + DIM.thigh + DIM.hipDrop - 0.02, 0], pitch: o.lean ?? 0, yaw: o.yaw ?? 0, neck: o.neck || [0, 0, 0], lumbar: o.lumbar || [0, 0, 0] });
  const back = front === L ? R : L;
  B.stand(front, [0.5, 0, sg(front) * 0.13], toeDir(front, 5), [1, 0.4, 0]);
  B.leg(back, [-0.42, 0.06, sg(back) * 0.12], [1, -0.6, 0], { f: [-1, 0.02, 0], u: [0, -1, 0] });
  return floorMat([0, 0, 0], 1.6, 0.7);
}
/** Long sitting on the floor, legs straight in front. */
function longSit(B, o = {}) {
  B.trunk({ pos: [0, 0.13, 0], pitch: o.lean ?? 8, lumbar: o.lumbar || [6, 0, 0], neck: o.neck || [-6, 0, 0], scapL: [0, 0], scapR: [0, 0] });
  for (const sd of SIDES) if (o.skipLeg !== sd) B.legFK(sd, [1, -0.02, sg(sd) * 0.06], o.knee ?? 4, [0, 1, 0], null, o.pitch ?? 10);
  return floorMat([0.3, 0, 0], 1.8, 0.7);
}
/** Elbow bent at the side, forearm turned by `a` deg (0 = straight ahead, + = outward). */
function elbowSide(B, sd, a, o = {}) {
  const fwd = T(B, [1, 0, 0]), out = T(B, [0, 0, sg(sd)]);
  const f = norm(add(mul(fwd, Math.cos(rad(a))), mul(out, Math.sin(rad(a)))));
  B.armFK(sd, norm(add(T(B, [0.06, -1, 0]), mul(out, o.away ?? 0.08))), o.elbow ?? 90, f, T(B, [0, 1, 0]));
}
/** Direction the shin folds toward for a thigh direction (sagittal plane). */
const kneeBack = (th) => { const v = [th[1], -th[0], 0]; return len(v) < 1e-3 ? [-1, 0, 0] : norm(v); };
function towerAt(x, z, y, faces) { return cableTower([x, 0, z], y, faces, { stack: true }).prims; }
function post(x, z, y = 1.2) { return [cyl([x, 0, z], [x, y + 0.2, z], 0.03, 0.03, "frame"), box([x, 0.02, z], [0.25, 0.04, 0.25], "machine")]; }

// ---------- 1. rotator cuff ----------
function rotStanding(t, B, o) {
  stand(B, { scap: [0, 0] });
  const s = o.iso ? 0.5 + 0.06 * pulse(t) : repUp(t);
  const P0 = [];
  const sides = o.both ? SIDES : [L];
  for (const sd of sides) {
    const a = o.ext ? mix(-35, 55, s) : mix(45, -45, s);
    elbowSide(B, sd, o.iso ? (o.ext ? 5 : -10) : a);
    const h = B.hand(sd);
    if (o.load === "cable") {
      const tz = (o.ext ? -1 : 1) * sg(sd) * 0.95;
      P0.push(...towerAt(0.15, tz, h[1], [0, 0, -Math.sign(tz)]), cable([0.15, h[1], tz - Math.sign(tz) * 0.08], h), ...dHandle(h, [0, 1, 0]));
    } else if (o.load === "band") {
      const tz = (o.ext ? -1 : 1) * sg(sd) * 0.75;
      P0.push(...post(0.15, tz, h[1]), band([0.15, h[1], tz], h));
    } else if (o.load === "wall") {
      P0.push(o.ext ? box([h[0] - 0.02, 1.1, h[2] + sg(sd) * 0.075], [0.14, 2.2, 0.08], "wall") : box([h[0] + 0.07, 1.1, h[2] - sg(sd) * 0.02], [0.08, 2.2, 0.14], "wall"));
    }
  }
  if (o.both && o.load === "band") P0.push(band(B.hand(L), B.hand(R)));
  if (!o.both) B.hang(R);
  return P0;
}
function rot90(t, B, o) {
  stand(B, { scap: [0, 0] });
  const s = repUp(t);
  const sd = L;
  const out = T(B, [0.12, 0, sg(sd)]);
  const phi = o.ext ? mix(0, 85, s) : mix(85, 5, s);
  const fore = norm(add(mul(T(B, [1, 0, 0]), Math.cos(rad(phi))), mul(T(B, [0, 1, 0]), Math.sin(rad(phi)))));
  B.armFK(sd, norm(out), 90, fore, T(B, [0, 0, sg(sd)]));
  B.hang(R);
  const h = B.hand(sd);
  if (o.load === "cable") return [...towerAt(1.1, h[2], h[1] - 0.1, [-1, 0, 0]), cable([1.0, h[1] - 0.1, h[2]], h), ...dHandle(h, [0, 0, 1])];
  return [...post(1.0, h[2], h[1]), band([1.0, h[1], h[2]], h)];
}
function rotSideLying(t, B) {
  sideLying(B);
  const s = repUp(t);
  const up = T(B, [0, 0, 1]), fwd = T(B, [1, 0, 0]);
  const phi = mix(-15, 75, s);
  const fore = norm(add(mul(fwd, Math.cos(rad(phi))), mul(up, Math.sin(rad(phi)))));
  B.armFK(L, norm(add(T(B, [0.1, -1, 0]), mul(up, 0.12))), 90, fore, up);
  return [...dumbbell(B.hand(L), T(B, [0, 1, 0])), ...floorMat([0, 0, 0], 1.9, 0.8)];
}

// ---------- 2. raises in other planes ----------
/** Straight-arm raise in a plane `plane` deg from the side (0) toward the front (90). */
function planeRaise(B, sd, a, plane, bend = 8) {
  const down = T(B, [0, -1, 0]);
  const dir = norm(add(mul(T(B, [1, 0, 0]), Math.sin(rad(plane))), mul(T(B, [0, 0, sg(sd)]), Math.cos(rad(plane)))));
  const d = norm(add(mul(down, Math.cos(rad(a))), mul(dir, Math.sin(rad(a)))));
  B.armFK(sd, d, bend, T(B, [0, 1, 0]), cross(d, T(B, [0, 1, 0])));
}
function scaption(t, B, o) {
  stand(B);
  const s = repUp(t);
  const P0 = [];
  const sides = o.single ? [L] : SIDES;
  for (const sd of sides) {
    planeRaise(B, sd, mix(8, o.a1 ?? 88, s), o.plane ?? 35);
    const h = B.hand(sd);
    if (o.load === "db") P0.push(...dumbbell(h, [0, 1, 0]));
    if (o.load === "band") P0.push(band([0.02, 0.01, sg(sd) * 0.1], h));
    if (o.load === "cable") { const tz = -sg(sd) * 0.8; P0.push(...towerAt(-0.1, tz, 0.15, [0, 0, -Math.sign(tz)]), cable([-0.1, 0.15, tz], h), ...dHandle(h, [0, 1, 0])); }
  }
  if (o.single) B.hang(R);
  return P0;
}
function sideLyingRaise(t, B, o) {
  sideLying(B);
  const s = repUp(t);
  const up = T(B, [0, 0, 1]), fwd = T(B, [1, 0, 0]), down = T(B, [0, -1, 0]);
  let d;
  if (o.rear) d = norm(lerp(norm(add(fwd, mul(up, -0.45))), norm(add(up, mul(fwd, 0.15))), s));
  else d = norm(lerp(norm(add(down, mul(up, 0.15))), norm(add(up, mul(down, 0.05))), s));
  B.armFK(L, d, 8, up, fwd);
  return [...dumbbell(B.hand(L), T(B, [0, 1, 0])), ...floorMat([0, 0, 0], 1.9, 0.8)];
}
/** Prone T / Y / W on the floor (o.bench: chest on an incline bench). */
function proneTYW(t, B, o) {
  const s = o.hold ? 0.75 + 0.1 * pulse(t) : repUp(t);
  const P0 = o.incline ? proneIncline(B, 40) : prone(B, { chest: 4 * s, neck: -10 });
  for (const sd of SIDES) {
    const head = T(B, [0, 1, 0]), side = T(B, [0, 0, sg(sd)]), up = mul(T(B, [1, 0, 0]), -1);
    const lift = o.incline ? mix(-60, 15, s) : mix(0, 22, s);
    if (o.shape === "W") {
      const upper = norm(add(mul(side, 0.85), mul(head, -0.35)));
      const ua = norm(add(mul(upper, Math.cos(rad(lift))), mul(up, Math.sin(rad(lift)))));
      B.armFK(sd, ua, 95, head, mul(up, -1));
    } else {
      const base = o.shape === "Y" ? norm(add(mul(head, 0.75), mul(side, 0.66))) : side;
      const d = norm(add(mul(base, Math.cos(rad(lift))), mul(up, Math.sin(rad(lift)))));
      B.armFK(sd, d, 4, up, o.shape === "Y" ? side : head);
    }
    if (o.load === "db") P0.push(...dumbbell(B.hand(sd), T(B, [0, 1, 0])));
  }
  B.scap = { L: [0, -0.02 * s], R: [0, -0.02 * s] };
  return P0;
}
function trap3(t, B) {
  // hinge forward, one hand on a bench, other arm raises in a Y
  const s = repUp(t);
  stand(B, { lean: 65, lumbar: [5, 0, 0], neck: [-25, 0, 0], drop: 0.05, w: 0.14 });
  const sh = B.shoulder(R);
  B.arm(R, [sh[0] + 0.12, 0.62, sg(R) * 0.17], [-1, 0, sg(R) * 0.4], [0, 1, 0]);
  const head = T(B, [0, 1, 0]), side = T(B, [0, 0, sg(L)]), down = [0, -1, 0];
  const y = norm(add(mul(head, 0.7), mul(side, 0.7)));
  B.armFK(L, norm(lerp(add(down, [0.1, 0, 0]), y, s)), 6, [0, 1, 0]);
  return [...bench([0.55, 0.46, 0], { dir: [0, 0, 1], L: 0.9 }), ...dumbbell(B.hand(L), [0, 0, 1])];
}
function chestSupRetract(t, B) {
  const P0 = proneIncline(B, 40);
  const s = loop(t);
  B.scap = { L: [0, mix(0.03, -0.035, s)], R: [0, mix(0.03, -0.035, s)] };
  for (const sd of SIDES) { const sh = B.shoulder(sd); B.arm(sd, add(sh, [0.04, -ARM * 0.97, 0]), [-1, 0, sg(sd) * 0.2]); P0.push(...dumbbell(B.hand(sd), [0, 0, 1])); }
  return P0;
}
function cableRetract(t, B) {
  const P0 = sit(B, { lean: 0 });
  const s = loop(t);
  B.scap = { L: [0, mix(0.035, -0.035, s)], R: [0, mix(0.035, -0.035, s)] };
  const c = add(P(B, [0, 0.18, 0]), [ARM * 0.96, 0, 0]);
  for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.09]), [-0.2, -1, sg(sd)]);
  const h = lerp(B.hand(L), B.hand(R), 0.5);
  return [...P0, ...towerAt(1.3, 0, h[1], [-1, 0, 0]), cable([1.21, h[1], 0], h), ...dHandle(h, [0, 0, 1])];
}

// ---------- 3. serratus, wall slides, scapula ----------
function serratusSupine(t, B) {
  const P0 = lieBack(B);
  const s = loop(t);
  B.scap = { L: [0, mix(-0.01, 0.045, s)], R: [0, mix(-0.01, 0.045, s)] };
  for (const sd of SIDES) { const sh = B.shoulder(sd); B.arm(sd, add(sh, [0.02, ARM * 0.97, -sg(sd) * 0.04]), [0, 0, sg(sd)]); P0.push(...dumbbell(B.hand(sd), [1, 0, 0])); }
  return P0;
}
function serratusStanding(t, B, o) {
  stand(B, { lean: 2 });
  const s = repUp(t);
  B.scap = { L: [0, mix(-0.01, 0.05, s)], R: [0, 0] };
  const sh = B.shoulder(L);
  B.arm(L, add(sh, [mix(0.42, ARM * 0.97, s), -0.03, -0.03]), [0, -1, 0.3]);
  B.hang(R);
  const h = B.hand(L);
  if (o.load === "cable") return [...towerAt(-0.9, h[2], h[1], [1, 0, 0]), cable([-0.8, h[1], h[2]], h), ...dHandle(h, [0, 0, 1])];
  return [...post(-0.75, h[2], h[1]), band([-0.75, h[1], h[2]], h)];
}
function wallSlide(t, B, o) {
  const s = repUp(t);
  if (o.backToWall) {
    // wall angel: back, head and arms against the wall, arms slide from W to Y
    stand(B, { x: 0.05, neck: [0, 0, 0] });
    for (const sd of SIDES) {
      const sh = B.shoulder(sd);
      const a = mix(95, 160, s);
      const up = [0, 1, 0], side = [0, 0, sg(sd)];
      const d = norm(add(mul([0, -1, 0], Math.cos(rad(a))), mul(side, Math.sin(rad(a)))));
      B.armFK(sd, norm(add(d, [-0.12, 0, 0])), mix(95, 25, s), up, [1, 0, 0]);
    }
    return [wall(-0.18)];
  }
  // facing the wall: forearms (or hands) on the wall, slide up
  stand(B, { lean: 2 });
  const wx = B.shoulder(L)[0] + 0.34;
  for (const sd of SIDES) {
    const y = mix(1.32, 1.82, s);
    const lift = o.liftOff ? 0.05 * smooth(0.75, 0.9, t < 0.6 ? t / 0.6 : 1) * s : 0;
    if (o.forearm) B.armW(sd, [wx - 0.045 - lift, y, sg(sd) * 0.2], [0.3, -1, sg(sd) * 0.6], [0, 1, 0], [-1, 0, 0]);
    else B.arm(sd, [wx - 0.04 - lift, y + 0.15, sg(sd) * 0.26], [0, -0.6, sg(sd)], [-1, 0, 0]);
  }
  B.scap = { L: [0.02 * s, 0.03 * s], R: [0.02 * s, 0.03 * s] };
  return [wall(wx + 0.04)];
}
function supportHold(t, B) {
  const barY = 1.22;
  const s = pulse(t);
  const shY = barY + ARM * 0.97 - 0.06 * s;
  B.trunk({ pos: [0, shY - DIM.lumbarBase - DIM.lumbar - DIM.shY, 0], pitch: 4, scapL: [0.03 * s, 0], scapR: [0.03 * s, 0] });
  for (const sd of SIDES) B.arm(sd, [0.02, barY + 0.03, sg(sd) * 0.24], [-1, 0, sg(sd) * 0.3]);
  for (const sd of SIDES) B.legFK(sd, [0.15, -1, sg(sd) * 0.06], 80, [-1, 0, 0], null, 20);
  return parallelBars(barY, -0.4, 0.45, 0.24);
}
function scapDrill(t, B, o) {
  stand(B);
  let sc;
  if (o.kind === "clock") { const a = 2 * Math.PI * t; sc = [0.03 * Math.sin(a), 0.03 * Math.cos(a)]; }
  else sc = [mix(0.01, -0.025, loop(t)), mix(0.01, -0.03, loop(t))]; // setting: down and back
  B.scap = { L: sc, R: sc };
  for (const sd of SIDES) B.hang(sd);
  return [];
}
function quadShift(t, B) {
  const a = 2 * Math.PI * t;
  quadruped(B, { dp: 0 });
  const dx = 0.06 * Math.sin(a), dz = 0.05 * Math.cos(a);
  B.trunk({ ...{}, pos: add(B.F.pelvis.o, [dx, 0, dz]), pitch: 80, neck: [-12, 0, 0] });
  for (const sd of SIDES) { const hip = B.hip(sd); B.leg(sd, [-0.44 + 0, 0.04, sg(sd) * 0.11], [0.2, -1, 0], { f: [-1, 0.05, 0], u: [0, -1, 0] }); }
  for (const sd of SIDES) B.arm(sd, [0.47, 0.035, sg(sd) * 0.17], [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
  return floorMat([0, 0, 0], 1.6, 0.7);
}

// ---------- 4. hands, fingers, forearm ----------
/** Seated, forearms forward, hands in front of the chest (close-up on the hands). */
function handsFront(B, o = {}) {
  const P0 = sit(B, { lean: 4, neck: [14, 0, 0] });
  for (const sd of SIDES) {
    if (o.only && o.only !== sd) { B.armFK(sd, T(B, [0.1, -1, sg(sd) * 0.1]), 30, T(B, [1, 0, 0])); continue; }
    const sh = B.shoulder(sd);
    const w = add(sh, [0.33, -0.2, -sg(sd) * (o.inward ?? 0.06)]);
    const hd = o.handDir ? o.handDir(sd) : [1, 0.15, -sg(sd) * 0.05];
    const palm = o.palm ? o.palm(sd) : [0, 0, -sg(sd)];
    B.armW(sd, w, [-0.2, -1, sg(sd) * 0.4], hd, palm);
  }
  return P0;
}
const FING = {
  // name: (t) => {curl|curls, spread, thumb, seg}
  tendon: (t) => {
    const k = Math.floor(t * 5) % 5, u = smooth(0, 0.35, (t * 5) % 1);
    const shapes = [{ curl: 0 }, { curls: [0.2, 0.9, 0.9, 0.9, 0.9], seg: [0.1, 1.1, 1.2] }, { curl: 1 }, { curls: [0.2, 0.85, 0.85, 0.85, 0.85], seg: [1.1, 0.9, 0.05] }, { curls: [0.2, 0.95, 0.95, 0.95, 0.95], seg: [1, 0.05, 0.05] }];
    const a = shapes[k], b = shapes[(k + 1) % 5];
    const ca = a.curls || [a.curl, a.curl, a.curl, a.curl, a.curl], cb = b.curls || [b.curl, b.curl, b.curl, b.curl, b.curl];
    const sa = a.seg || [1, 1, 1], sb = b.seg || [1, 1, 1];
    return { curls: ca.map((v, i) => mix(v, cb[i], u)), seg: sa.map((v, i) => mix(v, sb[i], u)) };
  },
  squeeze: (t) => ({ curl: mix(0.35, 0.95, repUp(t)), thumb: 0.5 }),
  extend: (t) => ({ curl: mix(0.55, 0, repUp(t)), spread: 0.2 * repUp(t) }),
  spread: (t) => ({ curl: 0.05, spread: repUp(t) }),
  tipPinch: (t) => { const s = repUp(t); return { curls: [mix(0.1, 0.7, s), mix(0.1, 0.62, s), 0.25, 0.3, 0.3], thumb: mix(0.1, 0.9, s) }; },
  keyPinch: (t) => { const s = repUp(t); return { curls: [mix(0, 0.6, s), 0.75, 0.8, 0.8, 0.85], thumb: mix(0, 0.25, s) }; },
  opposition: (t) => {
    const k = Math.floor(t * 4), u = smooth(0.1, 0.5, (t * 4) % 1) * (1 - smooth(0.6, 1, (t * 4) % 1));
    const c = [0.1, 0.1, 0.1, 0.1, 0.1]; c[0] = 0.15 + 0.6 * u; c[k + 1] = 0.1 + 0.55 * u;
    return { curls: c, thumb: 0.95 * u };
  },
  adduct: (t) => ({ curl: 0.05, spread: 1 - repUp(t) }),
  abduct: (t) => ({ curl: 0.05, spread: repUp(t) }),
  intrinsic: (t) => { const s = repUp(t); return { curls: [0.2, s, s, s, s], seg: [1.05, 0.05, 0.05] }; },
  thumbFlex: (t) => ({ curls: [repUp(t), 0.1, 0.1, 0.1, 0.1], thumb: 0.6 * repUp(t) }),
  thumbExt: (t) => ({ curls: [-0.35 * repUp(t), 0.1, 0.1, 0.1, 0.1], thumb: -0.4 * repUp(t) }),
  pinkyAbd: (t) => ({ curls: [0.05, 0.05, 0.05, 0.05, 0.05], spread: 0.3 + 0.7 * repUp(t) }),
  pinkyOpp: (t) => { const s = repUp(t); return { curls: [0.2 + 0.5 * s, 0.1, 0.1, 0.15, 0.2 + 0.65 * s], thumb: 0.9 * s }; },
  gripper: (t) => ({ curl: mix(0.45, 0.95, repUp(t)), thumb: 0.4 }),
};
// palm of the working hand: up and turned toward the camera, or down for spreading drills
let PALM_DOWN = false;
const PALM = (sd) => (PALM_DOWN ? [0, -1, 0] : norm([0, 0.75, sg(sd) * 0.65]));
function handDrill(t, B, o) {
  PALM_DOWN = !!o.palmDown;
  const P0 = handsFront(B, { only: o.one ? L : null, palm: PALM });
  const f = FING[o.fing](t);
  for (const sd of o.one ? [L] : SIDES) { B.fingers[sd] = f; B.palmExact[sd] = true; }
  if (o.one) B.fingers[R] = { curl: 0.25 };
  const handAxes = (sd) => {
    const h = B.hand(sd), w = B.wrist(sd);
    const ax = norm(sub(h, w));
    return { h, w, ax };
  };
  if (o.tool === "gripper") {
    for (const sd of o.one ? [L] : SIDES) {
      const { h, w, ax } = handAxes(sd);
      const palm = PALM(sd);
      const across = norm(cross(ax, palm));
      const s = repUp(t);
      const gap = mix(0.055, 0.025, s);
      // one handle in the fingers, one against the heel of the hand, joined by a coil on the thumb side
      const c1 = add(add(w, mul(ax, 0.075)), mul(palm, 0.028));
      const c2 = add(c1, mul(ax, -gap));
      P0.push(cyl(add(c1, mul(across, -0.05)), add(c1, mul(across, 0.045)), 0.012, 0.012, "rubber"));
      P0.push(cyl(add(c2, mul(across, -0.05)), add(c2, mul(across, 0.045)), 0.012, 0.012, "rubber"));
      const sp = add(lerp(c1, c2, 0.5), mul(across, 0.06));
      P0.push(tor(sp, 0.014, 0.003, across, "steel"), cyl(add(c1, mul(across, 0.045)), sp, 0.004, 0.004, "steel"), cyl(add(c2, mul(across, 0.045)), sp, 0.004, 0.004, "steel"));
    }
  }
  if (o.tool === "ring") {
    for (const sd of o.one ? [L] : SIDES) {
      const { h, w, ax } = handAxes(sd);
      P0.push(tor(add(w, mul(ax, 0.15)), 0.028 + 0.012 * (o.fing === "spread" ? repUp(t) : 0), 0.0025, ax, "band"));
    }
  }
  if (o.tool === "putty") for (const sd of o.one ? [L] : SIDES) P0.push(ell(add(B.hand(sd), [0.0, -0.02, 0]), [0.035, 0.025 - 0.008 * repUp(t), 0.035], "band"));
  return P0;
}
/** Forearm resting on the thigh: pronation / supination / deviation / wrist curl. */
function forearmOnThigh(t, B, o) {
  const P0 = sit(B, { lean: 28, lumbar: [6, 0, 0], neck: [-18, 0, 0] });
  const s = repUp(t);
  const kn = B.knee(L);
  const wrist = add(kn, [0.06, 0.08, 0]);
  const fdir = norm(sub(wrist, B.shoulder(L)));
  let hd = [1, 0, 0], palm = [0, 1, 0];
  const twist = (deg) => rotv([0, 1, 0], [1, 0, 0], deg);
  if (o.kind === "pron") { palm = twist(mix(-80, 70, s)); hd = [1, 0.25, 0]; }
  if (o.kind === "sup") { palm = twist(mix(70, -80, s)); hd = [1, 0.25, 0]; }
  if (o.kind === "flex") { const a = mix(-40, 35, s); hd = [Math.cos(rad(a)), Math.sin(rad(a)), 0]; palm = [0, -1, 0]; }
  if (o.kind === "fingerCurl") { hd = [1, -0.4, 0]; palm = [0, -1, 0]; B.fingers[L] = { curl: mix(0.1, 0.9, s) }; }
  B.armW(L, wrist, [-0.3, -1, 0.4], hd, palm);
  B.armW(R, add(B.knee(R), [0.06, 0.08, 0]), [-0.3, -1, -0.4], [1, 0, 0], [0, 1, 0]);
  B.fingers[R] = { curl: 0.2 };
  const h = B.hand(L);
  if (o.kind === "pron" || o.kind === "sup") {
    const up = norm(cross(palm, [1, 0, 0]).map((v) => -v));
    P0.push(cyl(add(h, mul(up, -0.06)), add(h, mul(up, 0.2)), 0.015, 0.015, "steel"), cyl(add(h, mul(up, 0.15)), add(h, mul(up, 0.24)), 0.05, 0.05, "iron"));
    if (o.load === "cable") P0.push(cable(add(h, mul(up, 0.2)), [h[0] + 0.1, 0.1, -0.5]));
    if (o.load === "band") P0.push(band(add(h, mul(up, 0.18)), [h[0] + 0.15, 0.02, -0.35]));
  } else if (o.kind === "flex") {
    if (o.load === "band") P0.push(band(h, [h[0] + 0.02, 0.02, h[2]]));
    else P0.push(...dumbbell(h, [0, 0, 1]));
  } else P0.push(...dumbbell(add(h, [0.02, -0.02, 0]), [0, 0, 1]));
  return P0;
}
function deviation(t, B, o) {
  stand(B);
  const s = repUp(t);
  const sh = B.shoulder(L);
  const wrist = add(sh, [0.02, -(DIM.uarm + DIM.farm) * 0.985, 0.02]);
  const a = o.ulnar ? mix(-75, -105, s) : mix(-75, -48, s); // hand direction in the sagittal plane
  const hd = [Math.cos(rad(a)), Math.sin(rad(a)), 0];
  B.armW(L, wrist, [-1, 0, 0.3], hd, [0, 0, -1]);
  B.hang(R);
  const h = B.hand(L);
  const dir = o.ulnar ? [-1, 0.05, 0] : [1, -0.05, 0];
  const d2 = rotv(dir, [0, 0, 1], o.ulnar ? -(a + 90) : (a + 90));
  const bar = [h, add(h, mul(norm(d2), 0.28))];
  const P0 = [cyl(add(h, mul(norm(d2), -0.04)), bar[1], 0.015, 0.015, "steel"), cyl(add(h, mul(norm(d2), 0.2)), add(h, mul(norm(d2), 0.28)), 0.05, 0.05, "iron")];
  if (o.load === "band") return [band(h, [h[0], 0.01, h[2]])];
  return P0;
}
function wristStretch(t, B, o) {
  stand(B);
  const s = smooth(0, 0.35, t) * (1 - smooth(0.8, 1, t));
  const sh = B.shoulder(L);
  const a = o.ext ? mix(-10, -70, s) : mix(10, 70, s);
  B.armW(L, add(sh, [ARM * 0.82, -0.05, -0.08]), [0, -1, 0.3], [Math.cos(rad(a)), Math.sin(rad(a)), 0], o.ext ? [0, 1, 0] : [0, -1, 0]);
  const h = B.hand(L);
  B.arm(R, add(h, [0.02, o.ext ? 0.03 : -0.03, -0.03]), [-0.3, -1, -0.6], [0, o.ext ? -1 : 1, 0]);
  B.fingers[L] = { curl: 0 };
  return [];
}
function wristCars(t, B) {
  stand(B);
  const a = 2 * Math.PI * t;
  for (const sd of SIDES) {
    const sh = B.shoulder(sd);
    B.armW(sd, add(sh, [0.32, -0.22, -sg(sd) * 0.05]), [-0.2, -1, sg(sd) * 0.4], [1, 0.55 * Math.sin(a), sg(sd) * 0.55 * Math.cos(a)], [0, -1, 0]);
    B.fingers[sd] = { curl: 0.85, thumb: 0.3 };
  }
  return [];
}
function quadWristRock(t, B) {
  const s = loop(t);
  quadruped(B, {});
  B.trunk({ pos: add(B.F.pelvis.o, [0.12 * s - 0.04, 0, 0]), pitch: 80 - 4 * s, neck: [-12, 0, 0] });
  for (const sd of SIDES) B.leg(sd, [-0.44, 0.04, sg(sd) * 0.11], [0.2, -1, 0], { f: [-1, 0.05, 0], u: [0, -1, 0] });
  for (const sd of SIDES) B.arm(sd, [0.47, 0.035, sg(sd) * 0.17], [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
  for (const sd of SIDES) B.fingers[sd] = { curl: 0.02 };
  return floorMat([0, 0, 0], 1.6, 0.7);
}

// ---------- 5. grip ----------
function gripHang(t, B, o) {
  const s = pulse(t);
  if (o.kind === "flexed") {
    const barY = 2.15;
    B.trunk({ pos: [-0.06, barY - 0.62, 0], pitch: -4, neck: [-8, 0, 0], scapL: [-0.02, -0.02], scapR: [-0.02, -0.02] });
    for (const sd of SIDES) B.arm(sd, [0.02, barY, sg(sd) * 0.2], [0.3, -1, sg(sd) * 0.6]);
    for (const sd of SIDES) B.legFK(sd, [0.15, -1, sg(sd) * 0.05], 40 + 6 * s, [-1, 0, 0], null, 25);
    return pullupBar(barY, 0, 1.3);
  }
  let Pb = hang(B, { barY: 2.25 });
  if (o.kind === "active") B.scap = { L: [-0.035 * s, -0.01], R: [-0.035 * s, -0.01] };
  if (o.kind === "towel") {
    // towels over a higher bar; the hands squeeze the hanging ends
    const top = 2.52;
    Pb = pullupBar(top, B.hand(L)[0], 1.3);
    for (const sd of SIDES) { const h = B.hand(sd); Pb.push(box([h[0], (top + h[1] - 0.1) / 2, h[2]], [0.035, top - h[1] + 0.1, 0.11], "towel", undefined, 0.012)); }
  }
  for (const sd of SIDES) B.legFK(sd, [0.05, -1, sg(sd) * 0.04], 8, [-1, 0, 0], null, 25);
  return Pb;
}
function gripHold(t, B, o) {
  stand(B, { scap: [-0.015, 0] });
  const s = pulse(t) * 0.01;
  if (o.load === "bb") {
    for (const sd of SIDES) B.arm(sd, [0.1, 0.74 - s, sg(sd) * 0.22], [-1, 0, sg(sd) * 0.4], [0, 0, -sg(sd)]);
    return barbell([0.1, 0.74 - s, 0], [0, 0, 1]);
  }
  const P0 = [];
  for (const sd of SIDES) {
    B.hang(sd, 0.01, 0.06, 4);
    const h = B.hand(sd);
    if (o.load === "fat") P0.push(cyl(add(h, [-0.06, 0, 0]), add(h, [0.06, 0, 0]), 0.03, 0.03, "rubber"), cyl(add(h, [-0.13, 0, 0]), add(h, [-0.06, 0, 0]), 0.06, 0.06, "iron"), cyl(add(h, [0.06, 0, 0]), add(h, [0.13, 0, 0]), 0.06, 0.06, "iron"));
    else P0.push(...dumbbell(h, [1, 0, 0], { head: 0.07, w: 0.09 }));
  }
  return P0;
}

// ---------- 6. neck ----------
function neckDrill(t, B, o) {
  const P0 = o.lying ? lieBack(B, { neck: 0 }) : sit(B, { lean: -2 });
  const s = o.iso ? 0.5 + 0.08 * pulse(t) : repUp(t);
  let n = [0, 0, 0];
  if (o.kind === "tuck") n = [mix(0, 14, s), 0, 0];
  if (o.kind === "nod") n = [mix(-4, 12, s), 0, 0];
  if (o.kind === "side") n = [0, mix(0, 18, s), 0];
  if (o.kind === "rot") n = [0, 0, o.iso ? 8 * s : mix(-55, 55, loop(t))];
  if (o.kind === "trap") n = [8, mix(0, 32, s), 0];
  if (o.kind === "levator") n = [mix(5, 32, s), 8, 32];
  if (o.kind === "tilt") n = [0, mix(-28, 28, loop(t)), 0];
  const F0 = B.F.pelvis;
  if (o.lying) supine(B, { neck: 6 + n[0] }); else B.trunk({ pos: F0.o, pitch: -2, neck: n });
  if (o.lying) kneesBent(B); else for (const sd of SIDES) B.stand(sd, [0.44, 0, sg(sd) * 0.17], toeDir(sd, 10), [1, 0.3, sg(sd) * 0.3]);
  // hands
  if (o.kind === "side" || (o.kind === "rot" && o.iso)) {
    const hc = B.headCenter();
    B.arm(L, add(hc, add(mul(B.dir("head", [0, 0, 1]), 0.1), mul(B.dir("head", [1, 0, 0]), o.kind === "rot" ? 0.03 : 0))), [0, -1, 0.5], B.dir("head", [0, 0, -1]));
    B.armFK(R, T(B, [0.15, -1, -0.12]), 70, T(B, [1, 0, 0]));
  } else if (o.kind === "trap" || o.kind === "levator") {
    const hc = B.headCenter();
    B.arm(L, add(hc, mul(B.dir("head", [o.kind === "levator" ? -0.3 : 0, 0.6, -1]), 0.1)), [-0.3, 0.6, 1], B.dir("head", [0, 0, 1]));
    B.armFK(R, T(B, [0.0, -1, -0.15]), 10, T(B, [1, 0, 0]));
  } else if (!o.lying) for (const sd of SIDES) B.armFK(sd, T(B, [0.15, -1, sg(sd) * 0.12]), 70, T(B, [1, 0, 0]));
  return P0;
}

// ---------- 7. core ----------
function crunchLong(t, B) {
  const s = repUp(t);
  const P0 = lieBack(B, { lumbar: 14 * s, thoracic: 28 * s, neck: 10 + 12 * s });
  for (const sd of SIDES) B.armFK(sd, T(B, [0.1, 1, sg(sd) * 0.15]), 6, T(B, [1, 0, 0]));
  return P0;
}
function ballCrunch(t, B) {
  const s = repUp(t);
  B.trunk({ pos: [0.12, 0.62, 0], pitch: -90 + 18 * s, lumbar: [mix(-22, 10, s), 0, 0], thoracic: [mix(-10, 22, s), 0, 0], neck: [mix(0, 22, s), 0, 0] });
  for (const sd of SIDES) B.stand(sd, [0.72, 0, sg(sd) * 0.2], toeDir(sd, 10), [0.3, 1, sg(sd) * 0.4]);
  for (const sd of SIDES) B.arm(sd, add(B.headCenter(), [0.02, -0.04, sg(sd) * 0.08]), [1, 0.2, sg(sd) * 0.8]);
  return [ball([0.0, 0.32, 0])];
}
function ballRollout(t, B) {
  const s = repDown(t);
  const P0 = kneel(B, { lean: mix(30, 62, s) });
  const bx = mix(0.48, 0.9, s);
  for (const sd of SIDES) B.armW(sd, [bx - 0.05, 0.62 - 0.1 * s, sg(sd) * 0.09], [-1, 0, sg(sd) * 0.3], [1, 0, 0], [0, 1, 0]);
  return [...P0, ball([bx, 0.32, 0])];
}
function stirPot(t, B) {
  const a = 2 * Math.PI * t;
  const bx = 0.25 + 0.05 * Math.cos(a), bz = 0.06 * Math.sin(a);
  const pivot = [-1.05, 0.1, 0];
  const sh = [bx - 0.03, 0.62 + 0.02, bz];
  const Lb = LEG + DIM.hipDrop + DIM.lumbarBase + DIM.lumbar + DIM.shY;
  const u = norm(sub(sh, pivot));
  const hip = add(pivot, mul(u, LEG));
  B.trunk({ pos: add(hip, mul(u, DIM.hipDrop)), pitch: (Math.atan2(u[0], u[1]) * 180) / Math.PI, neck: [-14, 0, 0] });
  for (const sd of SIDES) { const ft = B.foot("ball", [-1.15, 0, sg(sd) * 0.12], [1, 0, 0], 72); B.leg(sd, add(B.hip(sd), mul(norm(sub(ft.ankle, B.hip(sd))), LEG * 0.999)), [0, -1, 0], ft); }
  for (const sd of SIDES) B.armW(sd, [bx + 0.08, 0.6, bz + sg(sd) * 0.08], [0, -1, sg(sd) * 0.3], [1, 0, -sg(sd) * 0.3], [0, 1, 0]);
  return [ball([bx + 0.12, 0.32, bz])];
}
function ballPike(t, B) {
  const s = repUp(t);
  const TR = DIM.lumbarBase + DIM.lumbar + DIM.shY;
  const hx = 0.4;
  const shM = [hx - 0.02, 0.035 + ARM * 0.96, 0];
  const pel = lerp([shM[0] - TR * 0.995, 0.6, 0], [shM[0] - 0.24, 1.02, 0], s);
  const u = norm(sub(shM, pel));
  B.trunk({ pos: sub(shM, mul(u, TR)), pitch: (Math.atan2(u[0], u[1]) * 180) / Math.PI, lumbar: [mix(0, 8, s), 0, 0], neck: [mix(-12, 10, s), 0, 0] });
  for (const sd of SIDES) B.arm(sd, [hx, 0.035, sg(sd) * 0.17], [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
  const ankY = 0.64 + 0.03;
  let ax = 0;
  for (const sd of SIDES) {
    const hp = B.hip(sd);
    const dy = hp[1] - ankY, Lr = LEG * 0.985;
    ax = hp[0] - Math.sqrt(Math.max(0.01, Lr * Lr - dy * dy));
    B.leg(sd, [ax, ankY, sg(sd) * 0.07], [0, -1, 0], { f: norm([-0.45, -0.9, 0]), u: norm([-0.9, 0.45, 0]) });
  }
  return [ball([ax + 0.02, 0.32, 0])];
}
function trxSaw(t, B, o) {
  const s = loop(t);
  if (o.kind === "fallout") {
    const a = mix(8, 38, repDown(t));
    B.trunk({ pos: [mix(0.02, 0.3, repDown(t)), STAND - 0.01 - 0.05 * repDown(t), 0], pitch: a, neck: [-a * 0.4, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.0, 0, sg(sd) * 0.12], toeDir(sd, 8), null, mix(0, 30, repDown(t)), "ball");
    const reach = mix(40, 165, repDown(t));
    for (const sd of SIDES) {
      const d = norm(add(mul(T(B, [0, -1, 0]), Math.cos(rad(reach))), mul(T(B, [1, 0, 0]), Math.sin(rad(reach)))));
      B.armFK(sd, norm(add(d, T(B, [0, 0, sg(sd) * 0.12]))), 4, T(B, [0, 1, 0]));
    }
    const anchor = [1.2, 2.4, 0];
    return SIDES.flatMap((sd) => [cyl(anchor, B.hand(sd), 0.008, 0.008, "band"), cyl(add(B.hand(sd), [0, 0, -0.05]), add(B.hand(sd), [0, 0, 0.05]), 0.016, 0.016, "rubber")]);
  }
  forearmPlank(B, 0);
  const d = mix(-0.08, 0.14, s);
  B.trunk({ pos: add(B.F.pelvis.o, [-d, 0, 0]), pitch: B.F.pelvis.R ? 75 : 75, neck: [-14, 0, 0] });
  forearmPlank(B, 0);
  const F = B.F.pelvis;
  B.trunk({ pos: add(F.o, [-d, 0, 0]), pitch: 75.5, neck: [-14, 0, 0] });
  for (const sd of SIDES) { const sh = B.shoulder(sd); B.arm(sd, [0.32, 0.035, sg(sd) * 0.1], [0, -1, sg(sd) * 0.2], [0, 1, 0]); }
  for (const sd of SIDES) { const hip = B.hip(sd); B.leg(sd, add(hip, [-LEG * 0.99, 0.08, sg(sd) * 0.02]), [0, -1, 0], { f: [-0.2, -1, 0], u: [-1, 0.2, 0] }); }
  const anchor = [-1.1, 2.3, 0];
  return [...SIDES.flatMap((sd) => [cyl(anchor, add(B.ankle(sd), [0, 0.02, 0]), 0.008, 0.008, "band")]), ...floorMat([-0.3, 0, 0], 1.6, 0.7)];
}
function crossCrunch(t, B) {
  const side = t < 0.5 ? 1 : -1;
  const s = rep((t % 0.5) * 2, { hold0: 0.06, go: 0.36, hold1: 0.1 });
  B.trunk({ pos: [0, 0.115, 0], pitch: -90, lumbar: [14 * s, 0, 0], thoracic: [24 * s, 0, 0], neck: [14 + 10 * s, 0, 0] });
  B.trunk({ pos: [0, 0.115, 0], pitch: -90, lumbar: [14 * s, 0, 10 * s * side], thoracic: [24 * s, 0, 22 * s * side], neck: [14 + 10 * s, 0, 0] });
  kneesBent(B);
  holdLoad(B, "bw-head");
  return floorMat([0, 0, 0], 1.8, 0.7);
}
function chop(t, B, o) {
  // hands together on a handle, moving diagonally across the body with a trunk turn
  const s = repUp(t);
  const lowToHigh = o.dir === "up";
  const rot = mix(-35, 35, s) * (lowToHigh ? -1 : 1);
  stand(B, { w: 0.18, yaw: 0, thoracic: [0, 0, rot * 0.6], lumbar: [0, 0, rot * 0.3], drop: 0.03 });
  const hi = [0.35, 1.75, 0.55], lo = [0.4, 0.55, -0.45];
  const p = lowToHigh ? lerp([0.4, 0.55, 0.45], [0.35, 1.65, -0.5], s) : lerp(hi, lo, s);
  if (o.rot) { const a = mix(-60, 60, s); p[0] = 0.42 * Math.cos(rad(a)) + 0.1; p[1] = 1.15; p[2] = 0.42 * Math.sin(rad(a)); }
  for (const sd of SIDES) B.arm(sd, add(p, [0, 0, sg(sd) * 0.03]), [-0.3, -1, sg(sd) * 0.4]);
  const src = o.rot ? [0.1, 1.15, 1.1] : lowToHigh ? [0.4, 0.15, 1.0] : [0.4, 2.0, 1.0];
  const P0 = [];
  if (o.load === "band") P0.push(...post(src[0], src[2], src[1]), band(src, p));
  else P0.push(...towerAt(src[0], src[2] + 0.1, src[1], [0, 0, -1]), cable(src, p), ...dHandle(p, [0, 1, 0]));
  return P0;
}
function medBallThrow(t, B) {
  const s = keys(t, [[0, 0], [0.45, 1], [0.6, -0.2], [0.8, 0], [1, 0]]);
  stand(B, { w: 0.2, thoracic: [0, 0, -35 * s], lumbar: [0, 0, -15 * s], drop: 0.04 });
  const p = add(P(B, [0.32, 0.12, 0]), [0, 0, 0]);
  for (const sd of SIDES) B.arm(sd, add(p, [0, 0, sg(sd) * 0.11]), [-0.3, -1, sg(sd) * 0.5]);
  const fly = t > 0.6 ? (t - 0.6) / 0.4 : 0;
  const bp = fly > 0 ? lerp(p, [0.6, 1.2, -1.2], Math.min(1, fly * 2)) : p;
  return [ell(bp, [0.12, 0.12, 0.12], "ball", undefined, 1), wall(0.6, -1.4, 2.4, 2.3, "z")];
}
function pallof(t, B, o) {
  const s = o.hold ? 1 : repUp(t);
  const P0 = o.kneel ? halfKneel(B, R, {}) : (stand(B, { w: 0.18, drop: 0.03 }), []);
  const c = add(P(B, [0.2, 0.15, 0]), [0, 0, 0]);
  const p = add(c, [mix(0.05, 0.42, s), 0, 0]);
  for (const sd of SIDES) B.arm(sd, add(p, [0, 0, sg(sd) * 0.025]), [-0.2, -1, sg(sd) * 0.6]);
  const src = [p[0] - 0.2, p[1], 1.1];
  if (o.load === "band") P0.push(...post(src[0], src[2], src[1]), band(src, p));
  else P0.push(...towerAt(src[0], src[2] + 0.1, src[1], [0, 0, -1]), cable(src, p), ...dHandle(p, [0, 1, 0]));
  return P0;
}
function suitcase(t, B, o) {
  const P0 = [];
  if (o.walk) gait(B, t, { step: 0.5, twist: 3, lean: 2 });
  else stand(B, { lumbar: [0, 0, 0] });
  B.hang(L, 0.01, 0.07, 4);
  if (o.walk) B.hang(R, 0.02, 0.05, 10); else B.armFK(R, T(B, [0.1, -1, -0.25]), 12, T(B, [1, 0, 0]));
  const h = B.hand(L);
  if (o.load === "kb") P0.push(...kettlebell(h, [0, 1, 0], [1, 0, 0]));
  else P0.push(...dumbbell(h, [1, 0, 0], { head: 0.07, w: 0.09 }));
  return P0;
}
function carry(t, B, o) {
  gait(B, t, { step: 0.52, twist: 3, lean: 1 });
  const P0 = [];
  if (o.kind === "farmer") {
    for (const sd of SIDES) { B.hang(sd, 0.01, 0.06, 4); P0.push(...kettlebell(B.hand(sd), [0, 1, 0], [1, 0, 0])); }
  } else if (o.kind === "trap") {
    for (const sd of SIDES) B.hang(sd, 0.01, 0.13, 4);
    const c = lerp(B.hand(L), B.hand(R), 0.5);
    P0.push(...barbell(add(c, [0, 0, 0]), [0, 0, 1], { len: 1.6 }), box(add(c, [0, 0, 0]), [0.55, 0.03, 0.6], "steel"));
  } else if (o.kind === "rack") {
    for (const sd of SIDES) B.arm(sd, P(B, [0.2, 0.2, sg(sd) * 0.14]), [0.2, -1, sg(sd) * 0.4]);
    for (const sd of SIDES) P0.push(...kettlebell(B.hand(sd), [0, -0.3, sg(sd) * 0.2].map((v, i) => (i === 1 ? 1 : v)), [1, 0, 0]));
  } else if (o.kind === "overhead") {
    const sides = o.both ? SIDES : [L];
    for (const sd of sides) { const sh = B.shoulder(sd); B.arm(sd, add(sh, [0.02, ARM * 0.97, sg(sd) * 0.04]), [-1, 0, sg(sd) * 0.3]); }
    if (!o.both) B.hang(R, 0.02, 0.05, 10);
    for (const sd of sides) P0.push(...(o.load === "db" ? dumbbell(B.hand(sd), [0, 0, 1]) : kettlebell(B.hand(sd), [0, -1, 0], [1, 0, 0])));
  }
  return P0;
}
function quadArmRaise(t, B) {
  const s = repUp(t);
  quadruped(B, { skipArm: L });
  const d = norm(lerp([0.05, -1, 0.05], [1, 0.05, 0.12], s));
  B.armFK(L, d, 4, [0, 1, 0], [0, 0, 1]);
  return floorMat([0, 0, 0], 1.6, 0.7);
}
/** Lying on the back, small movements: breathing, bracing, pelvic floor. */
function hookLying(t, B, o) {
  const s = loop(t);
  const P0 = lieBack(B, { lumbar: o.tilt ? mix(0, 6, s) : 0, lift: o.tilt ? 0.005 * s : 0, neck: 6 });
  const belly = P(B, [0.12, -0.04 + (o.breath ? 0.005 * s : 0), 0]);
  const chest = P(B, [0.13, 0.15, 0]);
  if (o.hands === "ribs") for (const sd of SIDES) B.arm(sd, P(B, [0.07, 0.1 + 0.005 * s, sg(sd) * (0.14 + 0.012 * s)]), [-0.2, -1, sg(sd)], T(B, [0, 0, -sg(sd)]));
  else { B.arm(L, add(belly, [0, 0.03 + 0.02 * (o.breath ? s : 0), 0.03]), [0, -0.3, 1], [0, -1, 0]); B.arm(R, add(chest, [0, 0.03, -0.02]), [0, -0.3, -1], [0, -1, 0]); }
  if (o.feetUp) for (const sd of SIDES) B.legFK(sd, [0.05, 1, sg(sd) * 0.1], 90, [1, 0, 0], null, 0);
  if (o.ball) P0.push(ell(lerp(B.knee(L), B.knee(R), 0.5), [0.09, 0.09, 0.09], "ball", undefined, 0));
  if (o.feetUp) P0.push(sbox([0.75, 0.25, 0], [0.4, 0.5, 0.5]));
  return P0;
}
function seatedBreath(t, B, o) {
  const s = loop(t);
  const P0 = sit(B, { lean: -3, thoracic: [-3 * s, 0, 0] });
  if (o.trainer) { B.arm(L, add(B.headCenter(), [0.13, -0.08, 0.02]), [0, -1, 0.5]); B.armFK(R, T(B, [0.15, -1, -0.12]), 70, T(B, [1, 0, 0])); P0.push(cyl(add(B.headCenter(), [0.09, -0.06, 0]), add(B.headCenter(), [0.2, -0.08, 0]), 0.018, 0.022, "rubber")); }
  else if (o.ribs) for (const sd of SIDES) B.arm(sd, P(B, [0.05, 0.1, sg(sd) * (0.14 + 0.012 * s)]), [-0.5, -1, sg(sd)], T(B, [0, 0, -sg(sd)]));
  else for (const sd of SIDES) B.armFK(sd, T(B, [0.15, -1, sg(sd) * 0.12]), 70, T(B, [1, 0, 0]));
  return P0;
}
function crocBreath(t, B) {
  const s = loop(t);
  const P0 = prone(B, { lift: 0.006 * s, neck: 0 });
  for (const sd of SIDES) B.arm(sd, add(B.headCenter(), [0.08, -0.06, sg(sd) * 0.07]), [-0.2, 0.3, sg(sd)], [0, 1, 0]);
  return P0;
}
function mcgill(t, B) {
  const s = repUp(t);
  supine(B, { thoracic: 8 * s, neck: 6 + 4 * s });
  B.stand(L, [0.55, 0, sg(L) * 0.12], toeDir(L, 6), [0.2, 1, 0.2]);
  B.legFK(R, [1, -0.02, -0.05], 3, [0, 1, 0], null, 20);
  for (const sd of SIDES) B.arm(sd, P(B, [-0.08, -0.1, sg(sd) * 0.06]), [0, 1, sg(sd)], [0, 1, 0]);
  return floorMat([0, 0, 0], 1.9, 0.7);
}
function thoracicRot(t, B, o) {
  const a = mix(-40, 40, loop(t));
  const P0 = sit(B, { lean: -1, thoracic: [0, 0, a], lumbar: [0, 0, a * 0.25], neck: [0, 0, a * 0.4] });
  for (const sd of SIDES) B.arm(sd, P(B, [0.12, 0.2, -sg(sd) * 0.12]), [0, -1, sg(sd)]);
  return P0;
}
function openBook(t, B) {
  const s = repUp(t);
  const rot = -mix(0, 70, s);
  // lying on the right side, knees bent; the top arm opens and the chest turns to the ceiling
  B.trunk({ pos: [0, 0.17, 0], yaw: -90, roll: -90, thoracic: [0, 0, rot], neck: [0, -12, rot * 0.6] });
  const loc = (a) => B.dir("pelvis", a);
  for (const sd of SIDES) B.legFK(sd, norm(loc([1, -0.25, 0])), 95, norm(loc([-0.25, -1, 0])));
  const shR = B.shoulder(R);
  B.arm(R, [shR[0] + 0.02, 0.05, shR[2] + ARM * 0.93], [0, 1, 0], [0, 1, 0]);
  const phi = mix(-30, 195, s);
  const d = [0, Math.sin(rad(phi)), Math.cos(rad(phi))];
  B.armFK(L, norm(d), 6, [1, 0, 0]);
  return floorMat([0, 0, 0], 1.9, 0.9);
}
function childsPose(t, B) {
  const s = loop(t);
  B.trunk({ pos: [-0.33, 0.27, 0], pitch: 84 + 3 * s, lumbar: [14, 0, 0], thoracic: [6, 0, 0], neck: [6, 0, 0] });
  for (const sd of SIDES) B.leg(sd, [-0.44, 0.06, sg(sd) * 0.1], [1, -0.4, 0], { f: [-1, 0.02, 0], u: [0, -1, 0] });
  for (const sd of SIDES) B.arm(sd, [0.55, 0.04, sg(sd) * 0.18], [0, 1, sg(sd)], [0, 1, 0]);
  return floorMat([0, 0, 0], 1.8, 0.7);
}
function sorensen(t, B, o) {
  const s = o.reps ? repUp(t) : 0.85 + 0.05 * pulse(t);
  const hip = [0, 0.75, 0];
  B.trunk({ pos: hip, pitch: mix(150, 90, s), lumbar: [mix(20, -4, s), 0, 0], neck: [-6, 0, 0] });
  for (const sd of SIDES) B.leg(sd, add(B.hip(sd), [-LEG * 0.98, 0.05, sg(sd) * 0.02]), [0, -1, 0], { f: [-0.2, -1, 0], u: [-1, 0.2, 0] });
  for (const sd of SIDES) B.arm(sd, P(B, [0.12, 0.22, -sg(sd) * 0.1]), [0, -1, sg(sd)]);
  return [sbox([-0.42, 0.62, 0], [0.75, 0.1, 0.42]), cyl([-0.85, 0.85, -0.2], [-0.85, 0.85, 0.2], 0.05, 0.05, "pad"), cyl([-0.3, 0, 0], [-0.3, 0.58, 0], 0.04, 0.04, "frame"), cyl([-0.8, 0, 0], [-0.8, 0.8, 0], 0.04, 0.04, "frame")];
}
function proneExt(t, B, o) {
  const s = o.hold ? 0.85 + 0.05 * pulse(t) : repUp(t);
  const P0 = prone(B, { chest: 0, arch: 14 * s, archT: 10 * s, neck: -4 });
  for (const sd of SIDES) {
    if (o.cobra) B.armFK(sd, norm(add(T(B, [0, -1, 0]), [0, 0.35 * s, 0], T(B, [0, 0, sg(sd) * 0.25]))), 4, [0, 1, 0], T(B, [0, 0, sg(sd)]));
    else B.arm(sd, add(B.headCenter(), [0.02, -0.04, sg(sd) * 0.12]), [-0.4, 0.2, sg(sd)], [0, -1, 0]);
  }
  return P0;
}
function lumbarMachine(t, B) {
  const s = repUp(t);
  const P0 = sit(B, { lean: mix(35, -12, s), neck: [-8, 0, 0] });
  for (const sd of SIDES) B.arm(sd, P(B, [0.15, 0.25, -sg(sd) * 0.1]), [0, -1, sg(sd)]);
  const pad = P(B, [-0.17, 0.27, 0]);
  return [...P0, cyl(add(pad, [0, 0, -0.22]), add(pad, [0, 0, 0.22]), 0.06, 0.06, "pad"), cyl([-0.45, 0, 0], [-0.45, 1.0, 0], 0.05, 0.05, "frame"), box([-0.1, 0.02, 0], [0.9, 0.04, 0.5], "machine")];
}

// ---------- 8. hip and knee ----------
function proneHipExt(t, B) {
  const s = repUp(t);
  const P0 = prone(B, { skipLeg: L, neck: 0 });
  const a = mix(0, 20, s);
  B.legFK(L, norm([-Math.cos(rad(a)), Math.sin(rad(a)) - 0.03, 0.04]), 4, [0, 1, 0], null, 0);
  for (const sd of SIDES) B.arm(sd, add(B.headCenter(), [0.08, -0.07, sg(sd) * 0.07]), [-0.2, 0.3, sg(sd)], [0, 1, 0]);
  return P0;
}
function hipHike(t, B) {
  const s = repUp(t);
  const roll = mix(-10, 10, s);
  B.trunk({ pos: [0, STAND + 0.2 - 0.01, 0.06], roll });
  B.stand(R, [0.03, 0.2, -0.05], toeDir(R, 5));
  B.leg(L, add(B.hip(L), [0.02, -LEG * 0.99, 0.0]), [1, 0, 0], { f: [1, 0, 0], u: [0, 1, 0] });
  for (const sd of SIDES) B.hang(sd);
  return plyoBox([0.02, 0.2, -0.12], [0.4, 0.4, 0.36]);
}
function singleLegBoxSquat(t, B) {
  const s = repDown(t);
  const d = mix(0, 0.42, s);
  B.trunk({ pos: [mix(0, -0.12, s), STAND - 0.005 - d, -0.02], pitch: mix(0, 30, s) });
  B.stand(L, [0.03, 0, 0.1], toeDir(L, 6), [1, 0, 0.15]);
  { const th = norm([0.85, mix(-0.55, -0.12, s), -0.08]); B.legFK(R, th, mix(35, 12, s), kneeBack(th), null, 0); }
  for (const sd of SIDES) B.armFK(sd, T(B, [1, -0.4, sg(sd) * 0.2]), 8, T(B, [0, 1, 0]));
  return plyoBox([-0.38, 0.46, 0], [0.4, 0.46, 0.4]);
}
function tke(t, B) {
  const s = repUp(t);
  stand(B, { drop: mix(0.04, 0, s), lean: mix(8, 2, s) });
  B.stand(L, [mix(-0.05, 0.03, s), 0, 0.11], toeDir(L, 6), [1, 0, 0]);
  B.stand(R, [-0.08, 0, -0.11], toeDir(R, 6), null, 25, "ball");
  for (const sd of SIDES) B.hang(sd);
  const kn = B.knee(L);
  return [...post(1.0, kn[2], kn[1]), band([1.0, kn[1], kn[2]], add(kn, [-0.05, 0, 0]))];
}
function shortArcQuad(t, B, o) {
  const s = o.iso ? 0.5 + 0.5 * pulse(t) : repUp(t);
  supine(B, { thoracic: 18, neck: 10, lift: 0.02 });
  B.trunk({ pos: B.F.pelvis.o, pitch: -70, neck: [10, 0, 0] });
  for (const sd of SIDES) B.arm(sd, add(B.hip(sd), [-0.24, -0.08, sg(sd) * 0.12]), [-1, 0.3, sg(sd)], [0, 1, 0]);
  B.legFK(R, [1, -0.02, -0.05], 3, [0, 1, 0], null, 20);
  if (o.iso) B.legFK(L, [1, -0.02, 0.05], mix(6, 0, s), [0, 1, 0], null, mix(15, 0, s));
  else B.legFK(L, norm([1, 0.25, 0.04]), mix(40, 0, s), [0, -1, 0], null, 10);
  return [...floorMat([0, 0, 0], 1.9, 0.7), ...(o.iso ? [] : [ell(add(B.knee(L), [0, -0.12, 0]), [0.13, 0.11, 0.12], "towel", undefined, 0)])];
}
function ballCurl(t, B, o) {
  const s = repUp(t);
  supine(B, { lift: mix(0.05, 0.2, s), pitchAdd: mix(10, 25, s) });
  const bx = mix(0.95, 0.62, s);
  for (const sd of SIDES) B.arm(sd, add(B.shoulder(sd), [0.35, -0.08, sg(sd) * 0.12]), [0, 1, sg(sd)], [0, 1, 0]);
  const sides = o.single ? [L] : SIDES;
  for (const sd of sides) B.leg(sd, [bx - 0.05, o.slider ? 0.09 : 0.5, sg(sd) * 0.08], [0.3, 1, 0], { f: [0.4, 1, 0], u: [-1, 0.4, 0] });
  if (o.single) B.legFK(R, [0.5, 0.8, -0.05], 4, [0, 1, 0], null, 20);
  if (o.slider) return [...floorMat([0, 0, 0], 1.9, 0.7), ...sides.map((sd) => ell([B.heel(sd)[0], 0.01, B.heel(sd)[2]], [0.06, 0.008, 0.06], "towel"))];
  return [ball([bx + 0.12, 0.32, 0]), ...floorMat([0, 0, 0], 1.9, 0.7)];
}
function walkout(t, B) {
  const s = loop(t);
  bridge(B, s * 0.2 + 0.8, { floor: true });
  const fx = mix(0.66, 1.1, s);
  for (const sd of SIDES) B.stand(sd, [fx, 0, sg(sd) * 0.15], toeDir(sd, 10), [0.3, 1, sg(sd) * 0.35], -mix(0, 40, s), "heel");
  for (const sd of SIDES) { const S = B.shoulder(sd); B.arm(sd, [S[0] + 0.3, 0.04, sg(sd) * 0.3], [0, 1, 0], [0, -1, 0]); }
  return floorMat([0.2, 0, 0], 1.9, 0.7);
}
function adductorSqueeze(t, B) {
  const P0 = hookLying(t, B, { ball: true });
  const s = pulse(t);
  for (const sd of SIDES) B.stand(sd, [0.55, 0, sg(sd) * 0.12], toeDir(sd, 6), [0.2, 1, sg(sd) * (0.05 - 0.04 * s)]);
  return P0;
}
function copenhagen(t, B, o) {
  const s = o.lift ? repUp(t) : 0.8 + 0.1 * pulse(t);
  // side plank on the right forearm, top (left) leg on the bench
  const lift = mix(0, 0.16, s);
  B.trunk({ pos: [0, 0.2 + lift, 0], yaw: -90, roll: -78, pitch: 0, neck: [0, -8, 0] });
  const elbow = add(B.shoulder(R), [0, -0.16 - lift, 0]);
  B.armW(R, [elbow[0] + 0.22, 0.04, elbow[2] + 0.02], [0, -1, 0], [1, 0, 0], [0, 1, 0]);
  B.hang(L);
  const benchTop = 0.46;
  if (o.long) { B.leg(L, [-0.95, benchTop + 0.08, 0.15], [0, 1, 0], { f: [-0.2, 0, -1], u: [0, 1, 0] }); }
  else { B.leg(L, [-0.6, benchTop + 0.06, 0.2], [-1, 0.2, 0], { f: [-1, 0, 0], u: [0, 1, 0] }); }
  B.legFK(R, norm(sub([-0.6, 0.1, -0.05], B.hip(R))), 70, [1, 0, 0]);
  return [sbox([o.long ? -0.95 : -0.6, benchTop / 2, 0.2], [0.42, benchTop, 0.4]), ...floorMat([0, 0, 0], 1.9, 0.8)];
}
function hipFlex(t, B, o) {
  const s = o.march ? null : repUp(t);
  const P0 = [];
  if (o.kind === "seated") {
    P0.push(...sit(B, { lean: -4 }));
    for (const sd of SIDES) B.arm(sd, add(B.hip(sd), [-0.02, -0.1, sg(sd) * 0.17]), [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
    const a = mix(0, 22, s);
    B.legFK(L, norm([Math.cos(rad(a)), Math.sin(rad(a)), 0.05 + (o.extRot ? 0.25 * s : 0)]), 90 - (o.extRot ? 10 : 0), [0, -1, 0], null, 0);
    if (o.load === "kb") P0.push(...kettlebell(add(B.ball(L), [0.0, -0.01, 0]), [0, -1, 0], [1, 0, 0], 0.075));
    return P0;
  }
  if (o.kind === "pike") {
    P0.push(...longSit(B, { lean: -2, skipLeg: L }));
    for (const sd of SIDES) B.arm(sd, add(B.hip(sd), [0.18, -0.08, sg(sd) * 0.17]), [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
    B.legFK(L, norm([1, mix(0, 0.2, s), 0.06]), 3, [0, 1, 0], null, 10);
    return P0;
  }
  if (o.kind === "supine") {
    P0.push(...lieBack(B));
    const side = t < 0.5 ? L : R;
    const u = rep((t % 0.5) * 2);
    B.legFK(side, norm([mix(0.3, 0.05, u), mix(0.95, 1, u), sg(side) * 0.1]), mix(70, 90, u), [1, mix(-0.3, 0, u), 0], null, 0);
    if (u < 0.05) kneesBent(B);
    return P0;
  }
  if (o.kind === "machine") {
    stand(B);
    const a = mix(5, 85, s);
    { const th = norm([Math.sin(rad(a)), -Math.cos(rad(a)), 0.05]); B.legFK(L, th, mix(5, 80, s), kneeBack(th), null, 0); }
    for (const sd of SIDES) B.arm(sd, add(B.shoulder(sd), [0.35, -0.3, sg(sd) * 0.1]), [-0.3, -1, sg(sd) * 0.5]);
    const kn = B.knee(L);
    return [cyl(add(kn, [0.06, 0.02, -0.15]), add(kn, [0.06, 0.02, 0.15]), 0.05, 0.05, "pad"), box([0.0, 0.6, -0.45], [0.3, 1.2, 0.2], "machine"), cyl([0.4, 1.0, -0.3], [0.4, 1.0, 0.3], 0.02, 0.02, "frame")];
  }
  // standing march / knee drive (band or cable: resistance from behind the foot)
  stand(B);
  const side = o.both && t >= 0.5 ? R : L;
  const u = o.both ? rep((t % 0.5) * 2) : repUp(t);
  const a = mix(0, 95, u);
  { const th = norm([Math.sin(rad(a)), -Math.cos(rad(a)), sg(side) * 0.05]); B.legFK(side, th, mix(5, 95, u), kneeBack(th), null, 10); }
  for (const sd of SIDES) B.armFK(sd, T(B, [side === sd ? -0.3 : 0.35, -1, sg(sd) * 0.1]), 80, T(B, [1, 0, 0]));
  if (o.load === "band") P0.push(band(B.ankle(side), [-0.4, 0.08, sg(side) * 0.1]), ...post(-0.45, sg(side) * 0.1, 0.0));
  if (o.load === "cable") P0.push(...towerAt(-0.9, B.ankle(side)[2], 0.12, [1, 0, 0]), cable([-0.8, 0.12, B.ankle(side)[2]], B.ankle(side)));
  if (o.load === "kb") P0.push(...kettlebell(add(B.toe(side), [0, 0.05, 0]), [0, 1, 0], [0, 0, 1]));
  return P0;
}
function hipRot(t, B, o) {
  const P0 = sit(B, { lean: -4 });
  for (const sd of SIDES) B.arm(sd, add(B.hip(sd), [0.02, -0.08, sg(sd) * 0.18]), [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
  const s = repUp(t);
  const ang = o.int ? mix(0, 35, s) : mix(0, -35, s); // shin swings out (internal) or in (external)
  const kn = add(B.hip(L), [DIM.thigh * 0.99, -0.02, 0.02]);
  const shin = rotv([0, -1, 0], [1, 0, 0], ang);
  B.leg(L, add(kn, mul(shin, DIM.shin)), [1, 0.2, 0], { f: norm(rotv([1, 0, 0], [0, 1, 0], -ang * 0.3)), u: norm(mul(shin, -1)) });
  const a = B.ankle(L);
  if (o.load === "band") P0.push(band(a, [a[0], 0.08, o.int ? -0.5 : 0.6]), ...post(a[0], o.int ? -0.5 : 0.6, 0));
  if (o.load === "cable") P0.push(...towerAt(a[0], o.int ? -0.8 : 0.85, 0.12, [0, 0, o.int ? 1 : -1]), cable([a[0], 0.12, o.int ? -0.7 : 0.75], a));
  return P0;
}
function ninetyNinety(t, B, o) {
  // seated, feet wide and planted, both knees sway to one side and the other ("windshield wipers")
  const th = o.lift ? 52 : mix(-58, 58, loop(t));
  B.trunk({ pos: [0, 0.145, 0], pitch: -12, lumbar: [6, 0, 0], neck: [6, 0, 0] });
  for (const sd of SIDES) B.arm(sd, add(B.hip(sd), [-0.24, -0.1, sg(sd) * 0.1]), [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
  for (const sd of SIDES) {
    const lead = Math.sign(th) === sg(sd); // the leg on the side the knees fall to: outer edge of the foot down
    const lift = o.lift && !lead ? 0.05 * repUp(t) : 0;
    const pole = [0.25, Math.cos(rad(th)), Math.sin(rad(th))];
    const up = norm([0, Math.cos(rad(th * 0.7)), Math.sin(rad(th * 0.7))]);
    B.stand(sd, [0.42, lift, sg(sd) * 0.3], toeDir(sd, 12), pole, 0, "flat", up);
  }
  return floorMat([0.1, 0, 0], 1.5, 1.0);
}
function hipCars(t, B) {
  stand(B, { w: 0.11 });
  const a = 2 * Math.PI * t;
  const th = norm([0.55 + 0.45 * Math.cos(a), -0.45 + 0.35 * Math.sin(a), 0.1 + 0.55 * Math.max(0, Math.sin(a))]);
  B.legFK(L, th, 90, kneeBack(th), null, 10);
  B.arm(R, [0.12, 1.12, -0.5], [-1, 0, -0.3], [0, -1, 0]);
  B.hang(L);
  return [cyl([0.12, 0, -0.55], [0.12, 1.12, -0.55], 0.03, 0.03, "frame")];
}
function figureFour(t, B, o) {
  const s = smooth(0, 0.4, t) * (1 - smooth(0.85, 1, t));
  if (o.seated) {
    const P0 = sit(B, { lean: mix(0, 25, s), neck: [-10, 0, 0] });
    B.leg(L, add(B.knee(R), [0.0, 0.08, -0.02]), [0.3, 1, 1], { f: [0.3, 0, -1], u: [0, 1, 0] });
    for (const sd of SIDES) B.armFK(sd, T(B, [0.6, -1, sg(sd) * 0.05]), 40, T(B, [1, 0, 0]));
    return P0;
  }
  const P0 = lieBack(B);
  const pull = mix(0, 0.25, s);
  B.stand(R, [0.55 - pull, pull * 1.5, -0.12], toeDir(R, 6), [0.2, 1, -0.2]);
  B.leg(L, add(B.knee(R), [0.02, 0.08, 0.02]), [0.3, 1, 1], { f: [0.3, 0, -1], u: [0, 1, 0] });
  for (const sd of SIDES) B.arm(sd, add(B.knee(R), [-0.06, -0.02, sg(sd) * 0.06]), [-1, 0.3, sg(sd)]);
  return P0;
}

// ---------- 9. ankle and foot ----------
function pogo(t, B, o) {
  const h = 0.11 * Math.max(0, Math.sin(2 * Math.PI * (t * 2)));
  const single = o.single;
  B.trunk({ pos: [0, STAND - 0.02 + h, single ? 0.05 : 0], pitch: 3 });
  for (const sd of single ? [L] : SIDES) B.stand(sd, [0.0, h, sg(sd) * (single ? 0.06 : 0.12)], toeDir(sd, 6), null, mix(30, 18, h / 0.11), "ball");
  if (single) B.legFK(R, [0.1, -1, -0.05], 80, [-1, 0, 0], null, 20);
  for (const sd of SIDES) B.armFK(sd, T(B, [0.2, -1, sg(sd) * 0.15]), 70, T(B, [1, 0, 0]));
  return [];
}
function tibRaise(t, B, o) {
  const s = repUp(t);
  if (o.kind === "wall") {
    const lean = 12;
    B.trunk({ pos: [0.25, STAND - 0.01, 0], pitch: -lean });
    for (const sd of SIDES) B.stand(sd, [0.55, 0, sg(sd) * 0.12], toeDir(sd, 6), null, -mix(0, 28, s), "heel");
    for (const sd of SIDES) B.hang(sd, 0.0, 0.05, 6);
    return [wall(-0.08)];
  }
  if (o.kind === "walk") {
    gait(B, t, { step: 0.38, twist: 2, lean: 2 });
    for (const sd of SIDES) { const a = B.ankle(sd); const lift = 0.06; B.leg(sd, add(a, [0, 0.005, 0]), B.limb["leg" + sd].bend, { f: norm([1, lift * 6, 0]), u: norm([-lift * 6, 1, 0]) }); }
    return [];
  }
  const P0 = sit(B, { lean: -4 });
  for (const sd of SIDES) B.arm(sd, add(B.hip(sd), [-0.02, -0.08, sg(sd) * 0.18]), [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
  for (const sd of SIDES) B.stand(sd, [0.46, 0, sg(sd) * 0.15], toeDir(sd, 6), null, -mix(0, 30, s), "heel");
  if (o.kind === "bar") for (const sd of SIDES) P0.push(cyl(add(B.ball(sd), [0, 0.06, -0.06]), add(B.ball(sd), [0, 0.06, 0.06]), 0.02, 0.02, "steel"));
  if (o.kind === "bar") P0.push(...dumbbell(add(lerp(B.toe(L), B.toe(R), 0.5), [0.02, 0.06, 0]), [0, 0, 1]));
  if (o.kind === "band") for (const sd of SIDES) P0.push(band(add(B.ball(sd), [0, 0.04, 0]), [1.0, 0.05, sg(sd) * 0.15]));
  if (o.kind === "machine") P0.push(cyl(add(lerp(B.ball(L), B.ball(R), 0.5), [0, 0.06, -0.22]), add(lerp(B.ball(L), B.ball(R), 0.5), [0, 0.06, 0.22]), 0.04, 0.04, "pad"), box([0.5, 0.02, 0], [0.4, 0.04, 0.5], "machine"));
  return P0;
}
/** Seated on a bench, one foot forward: ankle movements (barefoot or with a band). */
function ankleSeated(t, B, o) {
  const P0 = longSit(B, { lean: -10, skipLeg: L });
  for (const sd of SIDES) B.arm(sd, add(B.hip(sd), [-0.22, -0.11, sg(sd) * 0.13]), [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
  const s = repUp(t);
  let pitch = 0, yaw = 0, roll = 0;
  const a = 2 * Math.PI * t;
  if (o.kind === "ev") { yaw = mix(0, 20, s); roll = mix(0, 18, s); }
  if (o.kind === "inv") { yaw = mix(0, -20, s); roll = mix(0, -22, s); }
  if (o.kind === "pf") pitch = mix(0, 38, s);
  if (o.kind === "pfinv") { pitch = mix(0, 32, s); roll = mix(0, -18, s); }
  if (o.kind === "dorsi") pitch = mix(10, -25, s);
  if (o.kind === "circle") { pitch = 22 * Math.sin(a); yaw = 18 * Math.cos(a); }
  if (o.kind === "alphabet") { pitch = 20 * Math.sin(2 * a) ; yaw = 18 * Math.sin(3 * a + 0.4); }
  if (o.kind === "tib") { yaw = mix(-14, 14, loop(t)); }
  // thigh/shin straight forward on the floor; foot orientation from pitch/yaw/roll
  const hip = B.hip(L);
  const ank = add(hip, [LEG * 0.98, -0.05, 0.05]);
  let f = rotv([0, 1, 0], [0, 0, 1], -90 + 15 - pitch); // toes up = [0,1,0] rotated forward
  let u = rotv([-1, 0, 0], [0, 0, 1], 15 - pitch);
  f = rotv(f, [1, 0, 0], roll); u = rotv(u, [1, 0, 0], roll);
  f = rotv(f, u, yaw);
  B.leg(L, ank, [0, 1, 0], { f: norm(f), u: norm(u) });
  if (o.toes) B.toes[L] = o.toes(t);
  const ball0 = B.ball(L);
  if (o.band) P0.push(band(ball0, o.kind === "ev" ? [ball0[0] + 0.1, 0.05, -0.5] : o.kind === "inv" || o.kind === "pfinv" ? [ball0[0] + 0.1, 0.05, 0.6] : o.kind === "dorsi" ? [ball0[0] + 0.5, 0.05, ball0[2]] : B.hand(L)));
  if (o.kind === "pf" && o.band) { B.arm(L, add(B.hip(L), [0.3, 0.05, 0.1]), [-1, 0, 0.3]); B.arm(R, add(B.hip(R), [0.3, 0.05, -0.05]), [-1, 0, -0.3]); P0[P0.length - 1] = band(ball0, lerp(B.hand(L), B.hand(R), 0.5)); }
  if (o.cable) P0.push(...towerAt(ball0[0] + 0.2, o.kind === "ev" ? -0.85 : 0.85, 0.12, [0, 0, o.kind === "ev" ? 1 : -1]), cable([ball0[0] + 0.2, 0.12, o.kind === "ev" ? -0.75 : 0.75], ball0));
  return P0;
}
/** Seated on a bench, bare feet flat: toe drills (close-up on the feet). */
function toesSeated(t, B, o) {
  const P0 = sit(B, { lean: 8, neck: [18, 0, 0] });
  for (const sd of SIDES) B.arm(sd, add(B.knee(sd), [-0.08, 0.04, sg(sd) * 0.02]), [-1, 0, sg(sd) * 0.3], [0, -1, 0]);
  for (const sd of o.one ? [L] : SIDES) B.toes[sd] = o.toes(t, sd);
  if (o.towel) P0.push(box([0.55, 0.004, 0.17], [0.35, 0.008, 0.2], "towel"));
  if (o.marbles) for (let k = 0; k < 5; k++) P0.push(ell([0.6 + 0.05 * k, 0.012, 0.25 - 0.03 * k], [0.012, 0.012, 0.012], "steel"));
  if (o.band) P0.push(band(add(B.toe(L), [0.01, 0.015, -0.03]), add(B.toe(L), [0.01, 0.015, 0.03])));
  return P0;
}
const TOES = {
  bigUp: (t) => ({ curl: 0, big: -repUp(t) }),
  smallUp: (t) => ({ curl: -repUp(t), big: 0 }),
  allUp: (t) => ({ curl: -repUp(t) }),
  curl: (t) => ({ curl: repUp(t) }),
  bigDown: (t) => ({ curl: 0, big: repUp(t) * 0.8 }),
  smallDown: (t) => ({ curl: repUp(t) * 0.8, big: 0 }),
  iso: (t) => ({ curl: 0.6 + 0.1 * pulse(t) }),
  spread: (t) => ({ curl: -0.15 * repUp(t), spread: repUp(t) }),
  bigOut: (t) => ({ curl: 0, big: -0.1, spread: repUp(t) * 0.6 }),
  alternate: (t) => { const k = t < 0.5; const u = rep((t % 0.5) * 2); return k ? { curl: 0, big: -u } : { curl: -u, big: 0 }; },
  yoga: (t) => { const k = t < 0.5; const u = rep((t % 0.5) * 2); return k ? { curl: 0.4 * u, big: -u } : { curl: -u, big: 0.5 * u }; },
  short: (t) => ({ curl: 0.25 * repUp(t), big: 0.1 * repUp(t) }),
  press: (t) => ({ curl: -0.2, big: 0.5 * repUp(t) }),
  scrunch: (t) => ({ curl: repUp(t) }),
};
function balanceBare(t, B, o) {
  const s = pulse(t);
  B.trunk({ pos: [0, STAND - 0.01, 0.07 + 0.005 * s], pitch: 2, roll: 1 * s });
  B.stand(L, [0.03, 0, 0.08], toeDir(L, 6));
  B.legFK(R, [0.3, -1, -0.05], 85, [-1, 0, 0], null, 20);
  for (const sd of SIDES) B.armFK(sd, T(B, [0, -1, sg(sd) * 0.5]), 15, T(B, [1, 0, 0]));
  if (o.toes) B.toes[L] = TOES.short(t);
  return [];
}
function kneeToWall(t, B) {
  const s = repUp(t);
  B.trunk({ pos: [mix(0.05, 0.16, s), 0.06 + DIM.thigh + DIM.hipDrop - 0.02, 0], pitch: 4 });
  B.stand(L, [0.38, 0, 0.13], toeDir(L, 3), [1, 0.4, 0]);
  B.leg(R, [-0.42, 0.06, -0.12], [1, -0.6, 0], { f: [-1, 0.02, 0], u: [0, -1, 0] });
  for (const sd of SIDES) B.arm(sd, [0.68, mix(1.0, 1.05, s), sg(sd) * 0.2], [-1, -0.3, sg(sd) * 0.5], [-1, 0, 0]);
  return [wall(0.72), ...floorMat([0, 0, 0], 1.4, 0.7)];
}
function calfStretch(t, B, o) {
  const s = smooth(0, 0.4, t) * (1 - smooth(0.85, 1, t));
  B.trunk({ pos: [mix(0.15, 0.25, s), STAND - 0.03 - (o.bent ? 0.08 * s : 0), 0], pitch: mix(10, 18, s) });
  B.stand(L, [0.45, 0, 0.12], toeDir(L, 4), [1, 0.4, 0.1]);
  B.stand(R, [-0.35, 0, -0.12], toeDir(R, 4), o.bent ? [1, 0, 0] : null);
  for (const sd of SIDES) B.arm(sd, [0.86, 1.35, sg(sd) * 0.22], [-1, -0.4, sg(sd) * 0.5], [-1, 0, 0]);
  return [wall(0.9)];
}

// ---------- 10. strength, carries, crawls ----------
function kroc(t, B) {
  const s = repUp(t);
  stand(B, { lean: 55 - 10 * s, lumbar: [4, 0, 0], neck: [-20, 0, 0], drop: 0.1, w: 0.2, thoracic: [0, 0, -12 * s] });
  const sh = B.shoulder(R);
  B.arm(R, [sh[0] + 0.15, 0.62, sg(R) * 0.2], [-1, 0, sg(R) * 0.4], [0, 1, 0]);
  const shL = B.shoulder(L);
  B.arm(L, add(shL, [mix(0.08, -0.12, s), mix(-ARM * 0.95, -0.22, s), 0.04]), [-1, 0.2, 0.4]);
  return [...bench([0.6, 0.46, 0], { dir: [0, 0, 1], L: 0.9 }), ...dumbbell(B.hand(L), [1, 0, 0], { head: 0.07, w: 0.1 })];
}
function standingRow(t, B, o) {
  const s = repUp(t);
  stand(B, { drop: 0.04, lean: 4, w: 0.15 });
  B.scap = { L: [0, mix(0.02, -0.03, s)], R: [0, mix(0.02, -0.03, s)] };
  const c = add(P(B, [0, 0.12, 0]), [mix(ARM * 0.95, 0.22, s), 0, 0]);
  for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.14]), [-1, -0.3, sg(sd) * 0.5]);
  const P0 = [];
  for (const sd of SIDES) P0.push(band([1.2, c[1], sg(sd) * 0.05], B.hand(sd)));
  P0.push(...post(1.25, 0, c[1]));
  return P0;
}
function ringRow(t, B) {
  const s = repUp(t);
  const th = mix(60, 40, s);
  const pivot = [0.9, 0.08, 0];
  const Lb = LEG + DIM.hipDrop + DIM.lumbarBase + DIM.lumbar + DIM.shY;
  const sh = add(pivot, [-Lb * Math.sin(rad(th)), Lb * Math.cos(rad(th)), 0]);
  const u = norm(sub(sh, pivot));
  B.trunk({ pos: add(add(pivot, mul(u, LEG)), mul(u, DIM.hipDrop)), pitch: -th, neck: [5, 0, 0] });
  const face = cross(u, [0, 0, 1]);
  for (const sd of SIDES) B.leg(sd, add(pivot, [0, 0, sg(sd) * 0.1]), mul(face, -1), { f: norm([1, 1.2, 0]), u: norm([-1.2, 1, 0]) });
  const anchorY = 2.3;
  const hands = {};
  for (const sd of SIDES) { const shx = B.shoulder(sd); const dir = norm(sub([shx[0] + 0.05, anchorY, shx[2]], shx)); hands[sd] = add(shx, mul(dir, mix(ARM * 0.95, 0.25, s))); B.arm(sd, hands[sd], [-1, -0.5, sg(sd) * 0.6]); }
  return rings(anchorY, { L: B.hand(L), R: B.hand(R) }, 0.25);
}
function blockPull(t, B) {
  const s = repUp(t);
  stand(B, { lean: mix(42, 0, s), drop: mix(0.12, 0, s), w: 0.13, neck: [mix(-25, 0, s), 0, 0] });
  for (const sd of SIDES) B.arm(sd, [mix(0.1, 0.06, s), mix(0.62, 0.78, s), sg(sd) * 0.22], [-1, 0, sg(sd) * 0.3], [0, 0, -sg(sd)]);
  const c = [mix(0.1, 0.06, s), mix(0.62, 0.78, s), 0];
  return [...barbell(c, [0, 0, 1]), box([0.1, 0.2, 0.75], [0.4, 0.4, 0.3], "wood"), box([0.1, 0.2, -0.75], [0.4, 0.4, 0.3], "wood")];
}
function pushJerk(t, B, o) {
  const d = keys(t, [[0, 0], [0.18, 0.1], [0.3, 0], [0.42, 0.13], [0.62, 0.13], [0.8, 0], [1, 0]]);
  const up = keys(t, [[0, 0], [0.18, 0], [0.42, 1], [0.8, 1], [1, 0]]);
  stand(B, { drop: d, w: 0.13 });
  const P0 = [];
  if (o.load === "db") {
    for (const sd of SIDES) { const sh = B.shoulder(sd); B.arm(sd, add(sh, [0.06 - 0.03 * up, mix(0.08, ARM * 0.95, up), sg(sd) * 0.05]), [-0.3, -1, sg(sd)]); P0.push(...dumbbell(B.hand(sd), [1, 0, 0])); }
    return P0;
  }
  const shM = lerp(B.shoulder(L), B.shoulder(R), 0.5);
  const bar = add(shM, [mix(0.14, 0.02, up), mix(0.06, ARM * 0.92, up), 0]);
  for (const sd of SIDES) B.arm(sd, add(bar, [0, 0, sg(sd) * 0.24]), [-0.2, -1, sg(sd)]);
  return barbell(bar, [0, 0, 1]);
}
function windmill(t, B) {
  const s = repUp(t);
  B.trunk({ pos: [mix(0, -0.08, s), STAND - 0.01 - 0.12 * s, 0.03], yaw: -35, roll: mix(0, -48, s), pitch: mix(0, 25, s), neck: [0, 0, mix(0, 25, s)] });
  B.stand(L, [0.05, 0, 0.18], toeDir(L, -30), null);
  B.stand(R, [0.05, 0, -0.18], toeDir(R, 30), [1, 0.2, -0.2]);
  const sh = B.shoulder(L);
  B.arm(L, add(sh, [0, ARM * 0.97, 0]), [-1, 0, 0.3]);
  B.arm(R, add(B.knee(R), [0.04, mix(0.15, -0.25, s), -0.06]), [0, -1, -0.4]);
  return kettlebell(B.hand(L), [0, -1, 0], [1, 0, 0]);
}
function crawl(t, B, o) {
  const crab = o.crab;
  const a = 2 * Math.PI * t;
  const dx = 0.08 * Math.sin(a);
  if (crab) {
    B.trunk({ pos: [dx, 0.42, 0], pitch: -75, neck: [20, 0, 0] });
    for (const sd of SIDES) { const ph = sd === L ? 0 : Math.PI; const st = 0.1 * Math.sin(a + ph); B.stand(sd, [0.5 + st, Math.max(0, 0.04 * Math.cos(a + ph)), sg(sd) * 0.16], toeDir(sd, 10), [0.2, 1, sg(sd) * 0.3]); }
    for (const sd of SIDES) { const ph = sd === L ? Math.PI : 0; const st = 0.1 * Math.sin(a + ph); B.arm(sd, [-0.38 + st, 0.035 + Math.max(0, 0.04 * Math.cos(a + ph)), sg(sd) * 0.2], [1, 0, sg(sd) * 0.4], [0, 1, 0]); }
    return [];
  }
  B.trunk({ pos: [dx, 0.62, 0], pitch: 82, neck: [-10, 0, 0] });
  for (const sd of SIDES) {
    const ph = sd === L ? 0 : Math.PI;
    const st = 0.12 * Math.sin(a + ph), lift = Math.max(0, 0.05 * Math.cos(a + ph));
    B.stand(sd, [-0.38 + st, lift, sg(sd) * 0.13], toeDir(sd, 5), [1, 0, sg(sd) * 0.2], 50, "ball");
    const st2 = 0.12 * Math.sin(a + ph + Math.PI), lift2 = Math.max(0, 0.05 * Math.cos(a + ph + Math.PI));
    const sh = B.shoulder(sd);
    B.arm(sd, [sh[0] + 0.05 + st2, 0.035 + lift2, sg(sd) * 0.17], [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
  }
  return [];
}
function manMaker(t, B) {
  const ph = t * 4;
  const P0 = [];
  if (ph < 1) { // push-up
    plank(B, loop(ph), { handY: 0.07 });
  } else if (ph < 2) { // row each side
    plank(B, 0, { handY: 0.07 });
    const sd = ph < 1.5 ? L : R, u = rep((ph % 0.5) * 2);
    const sh = B.shoulder(sd);
    B.arm(sd, add(sh, [mix(0.03, -0.05, u), mix(-ARM * 0.95 + 0.07, -0.25, u), 0]), [-1, 0.5, sg(sd) * 0.3]);
  } else if (ph < 3) { // jump in to a squat clean
    const u = ph - 2;
    stand(B, { lean: mix(60, 10, u), drop: mix(0.4, 0.05, u), w: 0.15 });
    for (const sd of SIDES) B.arm(sd, add(B.shoulder(sd), [mix(0.1, 0.12, u), mix(-0.6, 0.05, u), sg(sd) * 0.05]), [-0.3, -1, sg(sd)]);
  } else { // thruster
    const u = ph - 3;
    stand(B, { drop: mix(0.05, 0, u), w: 0.15 });
    for (const sd of SIDES) B.arm(sd, add(B.shoulder(sd), [0.05, mix(0.05, ARM * 0.93, u), sg(sd) * 0.05]), [-0.3, -1, sg(sd)]);
  }
  for (const sd of SIDES) P0.push(...dumbbell(B.hand(sd), [1, 0, 0]));
  return P0;
}
function shoulderCars(t, B) {
  stand(B);
  const a = 2 * Math.PI * t;
  const d = norm([Math.sin(a) * 0.9, -Math.cos(a), 0.25 + 0.2 * Math.sin(a)]);
  B.armFK(L, d, 4, [0, 1, 0]);
  B.hang(R);
  return [];
}
function stretchUpper(t, B, o) {
  const s = smooth(0, 0.4, t) * (1 - smooth(0.85, 1, t));
  stand(B);
  const P0 = [];
  if (o.kind === "crossbody") {
    B.armFK(L, norm([0.25, 0, -1]), 6, [0, 1, 0]);
    B.arm(R, add(B.elbow(L), [0.04, -0.02, 0.0]), [0, -1, -0.5]);
    B.limb.armL.a = B.shoulder(L);
    B.armFK(L, norm([mix(0.6, 0.25, s), -0.05, mix(-0.6, -1, s)]), 6, [0, 1, 0]);
    B.arm(R, add(B.elbow(L), [0.06, -0.03, 0.0]), [0, -1, -0.5]);
  } else if (o.kind === "doorway") {
    B.trunk({ pos: [mix(0, 0.1, s), STAND - 0.005, 0], pitch: 0 });
    feet(B, { w: 0.11 });
    for (const sd of SIDES) B.armFK(sd, norm([-0.15 * s, 0, sg(sd)]), 90, [0, 1, 0], [-1, 0, 0]);
    P0.push(box([0.02, 1.1, 0.55], [0.12, 2.2, 0.08], "wall"), box([0.02, 1.1, -0.55], [0.12, 2.2, 0.08], "wall"));
  } else if (o.kind === "passthrough") {
    const a = mix(-10, 200, loop(t));
    for (const sd of SIDES) { const d = norm([Math.sin(rad(a)) * 0.9, -Math.cos(rad(a)), sg(sd) * 0.7]); B.armFK(sd, d, 4, [0, 1, 0]); }
    P0.push(band(B.hand(L), B.hand(R)));
  } else if (o.kind === "lat") {
    B.trunk({ pos: [0, STAND - 0.005, -0.02], roll: mix(0, 18, s), lumbar: [0, 0, 0] });
    feet(B, { w: 0.11 });
    for (const sd of SIDES) B.arm(sd, add(B.pt("head", [0.02, 0.32, -0.02]), [0, 0, sg(sd) * 0.02]), [0, 0, sg(sd)]);
  } else if (o.kind === "quad") {
    B.trunk({ pos: [0, STAND - 0.005, 0.06], pitch: 2 });
    B.stand(R, [0.03, 0, -0.06], toeDir(R, 6));
    B.legFK(L, [-0.05, -1, 0.04], mix(60, 150, s), [-1, 0, 0], null, 30);
    B.arm(L, add(B.ankle(L), [0.0, 0.05, 0.05]), [-1, 0, 0.5]);
    B.arm(R, [0.15, 1.15, -0.55], [-1, 0, -0.3], [0, -1, 0]);
    P0.push(cyl([0.15, 0, -0.6], [0.15, 1.15, -0.6], 0.03, 0.03, "frame"));
  }
  return P0;
}
function stretchFloor(t, B, o) {
  const s = smooth(0, 0.4, t) * (1 - smooth(0.85, 1, t));
  if (o.kind === "hamstring") {
    const P0 = lieBack(B, { straight: true });
    const a = mix(20, 80, s);
    B.legFK(L, norm([Math.cos(rad(a)), Math.sin(rad(a)), 0.05]), 4, [0, -1, 0], null, 0);
    for (const sd of SIDES) B.arm(sd, add(B.ankle(L), [-0.08, 0.02, sg(sd) * 0.05]), [-1, 0, sg(sd)]);
    P0.push(band(B.hand(L), add(B.ball(L), [0, 0.03, 0])));
    return P0;
  }
  if (o.kind === "adductor") {
    kneel(B, { sitBack: mix(0, 0.85, loop(t)), lean: 50 });
    B.legFK(L, [0.0, -0.15, 1], 3, [0, 1, 0], null, 0);
    for (const sd of SIDES) { const sh = B.shoulder(sd); B.arm(sd, [sh[0] + 0.05, 0.035, sg(sd) * 0.17], [-1, 0, sg(sd) * 0.3], [0, 1, 0]); }
    return floorMat([0, 0, 0], 1.6, 0.9);
  }
  if (o.kind === "wgs") {
    // lunge, elbow to instep, then rotate the arm to the ceiling
    const u = loop(t);
    B.trunk({ pos: [0, 0.5, 0], pitch: 60, thoracic: [0, 0, mix(0, -50, u)], neck: [-10, 0, mix(0, -30, u)] });
    B.stand(L, [0.6, 0, 0.14], toeDir(L, 5), [1, 0.4, 0.2]);
    B.leg(R, add(B.hip(R), [-LEG * 0.97, -0.05, 0]), [0, -1, 0], { f: [-0.2, -1, 0], u: [-1, 0.2, 0] });
    const shR = B.shoulder(R);
    B.arm(R, [shR[0] + 0.05, 0.035, -0.12], [-1, 0, -0.3], [0, 1, 0]);
    B.armFK(L, norm(lerp([0.3, -1, -0.1], [0, 1, 0.3], u)), 6, [1, 0, 0]);
    return floorMat([0, 0, 0], 1.8, 0.7);
  }
  if (o.kind === "couch") {
    B.trunk({ pos: [0.15, 0.06 + DIM.thigh + DIM.hipDrop - 0.02, 0], pitch: mix(10, -4, s) });
    B.stand(L, [0.62, 0, 0.13], toeDir(L, 5), [1, 0.4, 0]);
    B.leg(R, [-0.42 + 0.06, 0.48, -0.12], [1, -1, 0], { f: [0, 1, 0], u: [1, 0, 0] });
    for (const sd of SIDES) B.arm(sd, add(B.knee(L), [0.02, 0.05, sg(sd) * 0.08]), [-1, 0, sg(sd) * 0.4], [0, -1, 0]);
    return [sbox([-0.6, 0.25, 0], [0.5, 0.5, 0.7]), ...floorMat([0.2, 0, 0], 1.4, 0.7)];
  }
  if (o.kind === "butterfly") {
    B.trunk({ pos: [0, 0.14, 0], pitch: mix(0, 22, s), neck: [-10, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.32, 0.02, sg(sd) * 0.05], toeDir(sd, 70), [0, 0.4, sg(sd)], 0, "flat", norm([0, 1, -sg(sd) * 0.9]));
    for (const sd of SIDES) B.arm(sd, add(lerp(B.ball(L), B.ball(R), 0.5), [-0.05, 0.05, sg(sd) * 0.04]), [-1, 0, sg(sd)]);
    return floorMat([0, 0, 0], 1.4, 0.8);
  }
  if (o.kind === "sleeper") {
    sideLying(B);
    const up = T(B, [0, 0, 1]), fwd = T(B, [1, 0, 0]);
    const phi = mix(0, 65, s);
    // bottom arm: elbow forward at shoulder height, forearm from pointing up to pushed toward the floor
    B.armFK(R, fwd, 90, norm(add(mul([0, 1, 0], Math.cos(rad(phi))), mul(T(B, [0, -1, 0]), Math.sin(rad(phi))))), fwd);
    B.arm(L, add(B.wrist(R), mul(up, 0.04)), [0, 1, 0]);
    return floorMat([0, 0, 0], 1.9, 0.8);
  }
  return [];
}
function revNordic(t, B) {
  const s = repDown(t);
  const lean = mix(0, -38, s);
  B.trunk({ pos: [0, 0.06 + DIM.thigh * Math.cos(rad(lean)) + DIM.hipDrop, 0], pitch: 0 });
  // knees on the floor, hips stay extended: the whole body leans back as one line from the knees
  const knee = [0, 0.06, 0];
  const th = norm([Math.sin(rad(-lean)) * -1, Math.cos(rad(lean)), 0]);
  const hip = add(knee, mul(th, DIM.thigh));
  B.trunk({ pos: add(hip, [0, DIM.hipDrop, 0]), pitch: lean, neck: [-lean * 0.3, 0, 0] });
  for (const sd of SIDES) B.leg(sd, [-0.44, 0.06, sg(sd) * 0.11], [1, -0.4, 0], { f: [-1, 0.02, 0], u: [0, -1, 0] });
  for (const sd of SIDES) B.armFK(sd, T(B, [0.6, -0.5, sg(sd) * 0.2]), 10, T(B, [0, 1, 0]));
  return floorMat([-0.1, 0, 0], 1.6, 0.7);
}
function slReach(t, B, o) {
  const s = repUp(t);
  B.trunk({ pos: [mix(0, -0.1, s), STAND - 0.01 - 0.06 * s, 0.08], pitch: mix(0, 75, s), neck: [mix(0, -20, s), 0, 0] });
  B.stand(L, [0.03, 0, 0.1], toeDir(L, 6), [1, 0, 0.1]);
  const a = mix(0, 70, s);
  B.legFK(R, norm([-Math.sin(rad(a)), -Math.cos(rad(a)), -0.04]), 6, [-1, 0, 0], null, 20);
  const P0 = [];
  if (o.load === "kb") { B.hang(L, 0.02, 0.02, 4); B.hang(R, 0.02, 0.02, 4); const c = lerp(B.hand(L), B.hand(R), 0.5); for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.04]), [-1, 0, sg(sd)]); P0.push(...kettlebell(c, [0, 1, 0], [0, 0, 1])); }
  else for (const sd of SIDES) B.armFK(sd, T(B, [0.3, -1, sg(sd) * 0.15]), 10, T(B, [1, 0, 0]));
  return P0;
}
function adductStanding(t, B, o) {
  stand(B, { z: -0.03 });
  const s = repUp(t);
  const a = mix(-24, 10, s);
  B.legFK(L, norm([0.05, -Math.cos(rad(a)), -Math.sin(rad(a))]), 4, [-1, 0, 0], null, 10);
  B.arm(R, [0.15, 1.12, -0.5], [-1, 0, -0.3], [0, -1, 0]);
  B.hang(L);
  const P0 = [cyl([0.15, 0, -0.55], [0.15, 1.12, -0.55], 0.03, 0.03, "frame")];
  const a0 = B.ankle(L);
  if (o.load === "band") P0.push(band(a0, [a0[0], 0.08, 0.7]), ...post(a0[0], 0.75, 0));
  if (o.load === "cable") P0.push(...towerAt(a0[0], 0.95, 0.12, [0, 0, -1]), cable([a0[0], 0.12, 0.85], a0));
  return P0;
}
function sideLyingAdduct(t, B) {
  sideLying(B);
  const s = repUp(t);
  const loc = (v) => B.dir("pelvis", v);
  // top leg bent in front; bottom leg straight, lifts up
  B.stand(L, [-0.28, 0, 0.3], [0, 0, 1], [0.2, 1, 0.3]);
  B.legFK(R, norm(add(loc([0, -1, 0]), loc([0, 0, mix(0, 0.3, s)]))), 3, loc([-1, 0, 0]));
  return floorMat([0, 0, 0], 1.9, 0.8);
}
function wallPushPlus(t, B) {
  const s = loop(t);
  B.trunk({ pos: [0.18, STAND - 0.01, 0], pitch: 14, scapL: [0, mix(-0.01, 0.045, s)], scapR: [0, mix(-0.01, 0.045, s)] });
  feet(B, { w: 0.11, x: -0.15 });
  for (const sd of SIDES) B.arm(sd, [0.78, 1.35, sg(sd) * 0.2], [-1, -0.3, sg(sd) * 0.6], [-1, 0, 0]);
  return [wall(0.82)];
}
function sliderFly(t, B) {
  const s = repDown(t);
  plank(B, 0, { knees: true, w: mix(0.2, 0.55, s) });
  return [...SIDES.map((sd) => ell([B.hand(sd)[0], 0.01, B.hand(sd)[2]], [0.07, 0.008, 0.07], "towel")), ...floorMat([-0.1, 0, 0], 1.6, 0.9)];
}
function slBalance(t, B) {
  return balanceBare(t, B, {});
}

/** Limbs a family left unset: lying → arms on the floor beside the body, legs stacked and bent. */
function fillLimbs(B) {
  const lying = Math.abs(B.dir("pelvis", [0, 1, 0])[1]) < 0.5;
  if (!lying) return;
  for (const sd of SIDES) {
    if (B.limb["arm" + sd]) continue;
    const S = B.shoulder(sd), H = B.hip(sd);
    const lat = B.dir("pelvis", [0, 0, sg(sd)]);
    const lh = norm([lat[0], 0, lat[2]]);
    const p = add(add(H, mul(sub(H, S), 0.05)), mul(lh, 0.1));
    B.arm(sd, [p[0], 0.04, p[2]], [0, 1, 0], [0, -1, 0]);
  }
  if (!B.limb.legL || !B.limb.legR) {
    const loc = (a) => B.dir("pelvis", a);
    const h = 35, k = 70;
    const thigh = norm(loc([Math.sin(rad(h)), -Math.cos(rad(h)), 0]));
    const back = norm(loc([-Math.cos(rad(h)), -Math.sin(rad(h)), 0]));
    for (const sd of ["R", "L"]) if (!B.limb["leg" + sd]) B.legFK(sd, thigh, k, back);
  }
}

function pressUp(t, B, o) {
  stand(B, { w: 0.15 });
  const s = repUp(t);
  const P0 = [];
  const sides = o.single ? [L] : SIDES;
  for (const sd of sides) {
    const sh = B.shoulder(sd);
    B.arm(sd, add(sh, [0.06 - 0.03 * s, mix(0.05, ARM * 0.93, s), sg(sd) * mix(0.1, 0.04, s)]), [-0.3, -1, sg(sd)]);
    const h = B.hand(sd);
    if (o.load === "cable") { const tz = sg(sd) * 0.75; P0.push(...towerAt(-0.05, tz, 0.15, [0, 0, -sg(sd)]), cable([-0.05, 0.15, tz - sg(sd) * 0.09], h), ...dHandle(h, [1, 0, 0])); }
    if (o.load === "band") P0.push(band([0.04, 0.01, sg(sd) * 0.1], h));
  }
  if (o.single) B.hang(R);
  return P0;
}
function wallBallCircles(t, B) {
  stand(B, { w: 0.12 });
  const a = 2 * Math.PI * t * 2;
  const sh = B.shoulder(L);
  const h = add(sh, [ARM * 0.86, 0.04 + 0.05 * Math.sin(a), 0.05 * Math.cos(a)]);
  B.arm(L, h, [0, -1, 0.5], [1, 0, 0]);
  B.hang(R);
  B.fingers[L] = { curl: 0.35, spread: 0.4 };
  return [ell(add(h, [0.12, 0, 0]), [0.12, 0.12, 0.12], "ball", undefined, 1), wall(h[0] + 0.28)];
}
function bottomsUp(t, B) {
  stand(B);
  const s = pulse(t);
  elbowSide(B, L, 0, { elbow: 90, away: 0.12 });
  const fore = T(B, [0, 1, 0]);
  const sh = B.shoulder(L);
  B.armFK(L, norm(add(T(B, [0.55, -1, 0]), T(B, [0, 0, 0.12]))), 95 + 2 * s, fore, T(B, [0, 0, -1]));
  B.hang(R);
  B.fingers[L] = { curl: 0.95, thumb: 0.5 };
  return kettlebell(B.hand(L), [0, -1, 0], [1, 0, 0]);
}

// ---------- list: [catalog name, family, options, muscles "p|s", equipment, cam] ----------
const C = (az, el = 8, zoom = 1, dy = 0) => ({ az, el, zoom, dy });
const LIST = [
  // rotator cuff
  ["Side-Lying Dumbbell External Rotation", rotSideLying, {}, "shoulders_rear|upper_back", "Dumbbell", C(25, 35)],
  ["Standing Cable External Rotation", rotStanding, { ext: true, load: "cable" }, "shoulders_rear|upper_back", "Kabel", C(35, 12)],
  ["Cable External Rotation at 90 Degrees", rot90, { ext: true, load: "cable" }, "shoulders_rear|upper_back", "Kabel", C(30, 10)],
  ["Band External Rotation", rotStanding, { ext: true, load: "band" }, "shoulders_rear|upper_back", "Elastiek", C(35, 12)],
  ["Band External Rotation at 90 Degrees", rot90, { ext: true, load: "band" }, "shoulders_rear|upper_back", "Elastiek", C(30, 10)],
  ["Bilateral Band External Rotation", rotStanding, { ext: true, load: "band", both: true }, "shoulders_rear|upper_back", "Elastiek", C(60, 12)],
  ["Isometric Shoulder External Rotation Against Wall", rotStanding, { ext: true, load: "wall", iso: true }, "shoulders_rear|upper_back", "Lichaamsgewicht", C(75, 10)],
  ["Cable Internal Rotation", rotStanding, { ext: false, load: "cable" }, "shoulders_front|chest", "Kabel", C(35, 12)],
  ["Band Internal Rotation", rotStanding, { ext: false, load: "band" }, "shoulders_front|chest", "Elastiek", C(35, 12)],
  ["Isometric Shoulder Internal Rotation Against Wall", rotStanding, { ext: false, load: "wall", iso: true }, "shoulders_front|chest", "Lichaamsgewicht", C(45, 12)],
  ["Dumbbell Full Can Raise", scaption, { load: "db", plane: 35 }, "shoulders_side,shoulders_front|traps", "Dumbbell", C(55, 8)],
  ["Dumbbell Scaption", scaption, { load: "db", plane: 35, a1: 110 }, "shoulders_side,shoulders_front|traps", "Dumbbell", C(55, 8)],
  ["Band Scaption", scaption, { load: "band", plane: 35, a1: 110 }, "shoulders_side,shoulders_front|traps", "Elastiek", C(55, 8)],
  ["Quadruped Shoulder Weight Shift", quadShift, {}, "shoulders_front|chest,abs", "Lichaamsgewicht", C(35, 18)],
  // scapula
  ["Chest-Supported Scapular Retraction", chestSupRetract, {}, "upper_back,traps|shoulders_rear", "Dumbbell", C(20, 15)],
  ["Prone T Raise", proneTYW, { shape: "T", load: "db" }, "upper_back,shoulders_rear|traps", "Dumbbell", C(35, 30)],
  ["Cable Scapular Retraction", cableRetract, {}, "upper_back,traps|shoulders_rear", "Kabel", C(30, 15)],
  ["Prone T Hold", proneTYW, { shape: "T", hold: true }, "upper_back,shoulders_rear|traps", "Lichaamsgewicht", C(35, 30)],
  ["Prone Incline Y Raise", proneTYW, { shape: "Y", load: "db", incline: true }, "traps,upper_back|shoulders_rear", "Dumbbell", C(25, 15)],
  ["Dumbbell Trap 3 Raise", trap3, {}, "traps,upper_back|shoulders_rear", "Dumbbell", C(25, 15)],
  ["Prone Y Raise", proneTYW, { shape: "Y" }, "traps,upper_back|shoulders_rear", "Lichaamsgewicht", C(35, 30)],
  ["Wall Slide with Lift-Off", wallSlide, { forearm: true, liftOff: true }, "traps,upper_back|shoulders_front", "Muur", C(8, 6)],
  ["Forearm Wall Slide", wallSlide, { forearm: true }, "traps,upper_back|shoulders_front,chest", "Muur", C(8, 6)],
  ["Supine Dumbbell Serratus Punch", serratusSupine, {}, "chest|shoulders_front", "Dumbbell", C(30, 25)],
  ["Standing Cable Serratus Punch", serratusStanding, { load: "cable" }, "chest|shoulders_front", "Kabel", C(30, 10)],
  ["Band Serratus Punch", serratusStanding, { load: "band" }, "chest|shoulders_front", "Elastiek", C(30, 10)],
  ["Parallel Bar Support Hold", supportHold, {}, "traps,triceps|chest,shoulders_front", "Brug", C(30, 5)],
  ["Scapular Clock", scapDrill, { kind: "clock" }, "traps,upper_back|shoulders_rear", "Lichaamsgewicht", C(-140, 10, 1.4, 0.35)],
  ["Wall Angel", wallSlide, { backToWall: true }, "traps,upper_back|shoulders_rear", "Muur", C(70, 8)],
  ["Prone W Raise", proneTYW, { shape: "W" }, "upper_back,traps|shoulders_rear", "Lichaamsgewicht", C(35, 30)],
  ["Scapular Wall Slide", wallSlide, {}, "traps,upper_back|shoulders_front", "Muur", C(8, 6)],
  ["Scapular Setting", scapDrill, { kind: "setting" }, "traps,upper_back|shoulders_rear", "Lichaamsgewicht", C(-140, 10, 1.4, 0.35)],
  // forearm & wrist
  ["Band Wrist Flexion", forearmOnThigh, { kind: "flex", load: "band" }, "forearms|", "Elastiek", C(30, 20), "hands:L"],
  ["Dumbbell Lever Pronation", forearmOnThigh, { kind: "pron" }, "forearms|", "Dumbbell", C(40, 20), "hands:L"],
  ["Cable Forearm Pronation", forearmOnThigh, { kind: "pron", load: "cable" }, "forearms|", "Kabel", C(40, 20), "hands:L"],
  ["Band Forearm Pronation", forearmOnThigh, { kind: "pron", load: "band" }, "forearms|", "Elastiek", C(40, 20), "hands:L"],
  ["Dumbbell Lever Supination", forearmOnThigh, { kind: "sup" }, "forearms,biceps|", "Dumbbell", C(40, 20), "hands:L"],
  ["Cable Forearm Supination", forearmOnThigh, { kind: "sup", load: "cable" }, "forearms,biceps|", "Kabel", C(40, 20), "hands:L"],
  ["Band Forearm Supination", forearmOnThigh, { kind: "sup", load: "band" }, "forearms,biceps|", "Elastiek", C(40, 20), "hands:L"],
  ["Dumbbell Radial Deviation", deviation, {}, "forearms|", "Dumbbell", C(15, 5), "hands:L"],
  ["Band Radial Deviation", deviation, { load: "band" }, "forearms|", "Elastiek", C(15, 5), "hands:L"],
  ["Dumbbell Ulnar Deviation", deviation, { ulnar: true }, "forearms|", "Dumbbell", C(15, 5), "hands:L"],
  ["Band Ulnar Deviation", deviation, { ulnar: true, load: "band" }, "forearms|", "Elastiek", C(15, 5), "hands:L"],
  ["Dumbbell Finger Curl", forearmOnThigh, { kind: "fingerCurl" }, "forearms|", "Dumbbell", C(40, 20), "hands:L"],
  ["Wrist Flexor Stretch", wristStretch, {}, "forearms|", "Lichaamsgewicht", C(35, 10), "hands"],
  ["Wrist Extensor Stretch", wristStretch, { ext: true }, "forearms|", "Lichaamsgewicht", C(35, 10), "hands"],
  ["Wrist CARs", wristCars, {}, "forearms|", "Lichaamsgewicht", C(40, 15), "hands"],
  ["Quadruped Wrist Rock", quadWristRock, {}, "forearms|shoulders_front", "Lichaamsgewicht", C(35, 15)],
  // grip
  ["Towel Hang", gripHang, { kind: "towel" }, "forearms|lats,upper_back", "Optrekstang", C(25, 2)],
  ["Active Hang", gripHang, { kind: "active" }, "forearms,lats|traps,upper_back", "Optrekstang", C(25, 2)],
  ["Flexed-Arm Hang", gripHang, { kind: "flexed" }, "lats,biceps,forearms|upper_back", "Optrekstang", C(25, 2)],
  ["Heavy Dumbbell Grip Hold", gripHold, {}, "forearms|traps", "Dumbbell", C(35, 8)],
  ["Barbell Static Hold", gripHold, { load: "bb" }, "forearms|traps", "Stang", C(35, 8)],
  ["Double-Overhand Deadlift Hold", gripHold, { load: "bb" }, "forearms|traps,lower_back", "Stang", C(35, 8)],
  ["Hand Gripper Crush", handDrill, { fing: "gripper", tool: "gripper", one: true }, "forearms|", "Handgrip", C(55, 30), "fingers:L"],
  ["Fat Grip Hold", gripHold, { load: "fat" }, "forearms|traps", "Dumbbell", C(35, 8)],
  // fingers & thumb
  ["Therapy Putty Finger Squeeze", handDrill, { fing: "squeeze", tool: "putty", one: true }, "forearms|", "Therapieklei", C(55, 30), "fingers:L"],
  ["Finger Curl with Gripper", handDrill, { fing: "gripper", tool: "gripper", one: true }, "forearms|", "Handgrip", C(55, 30), "fingers:L"],
  ["Tendon Gliding", handDrill, { fing: "tendon", one: true }, "forearms|", "Lichaamsgewicht", C(55, 30), "fingers:L"],
  ["Rubber Band Finger Extension", handDrill, { fing: "extend", one: true, tool: "ring" }, "forearms|", "Vingerelastiek", C(55, 30), "fingers:L"],
  ["Rubber Band Finger Spread", handDrill, { fing: "spread", one: true, palmDown: true, tool: "ring" }, "forearms|", "Vingerelastiek", C(40, 55), "fingers:L"],
  ["Therapy Putty Finger Extension", handDrill, { fing: "extend", tool: "putty", one: true }, "forearms|", "Therapieklei", C(55, 30), "fingers:L"],
  ["Therapy Putty Tip Pinch", handDrill, { fing: "tipPinch", tool: "putty", one: true }, "forearms|", "Therapieklei", C(55, 30), "fingers:L"],
  ["Therapy Putty Key Pinch", handDrill, { fing: "keyPinch", tool: "putty", one: true }, "forearms|", "Therapieklei", C(55, 30), "fingers:L"],
  ["Resisted Thumb Opposition", handDrill, { fing: "opposition", one: true }, "forearms|", "Elastiek", C(55, 30), "fingers:L"],
  ["Thumb-to-Finger Opposition", handDrill, { fing: "opposition", one: true }, "forearms|", "Lichaamsgewicht", C(55, 30), "fingers:L"],
  ["Finger Adduction Drill", handDrill, { fing: "adduct", one: true, palmDown: true }, "forearms|", "Lichaamsgewicht", C(40, 55), "fingers:L"],
  ["Finger Abduction Drill", handDrill, { fing: "abduct", one: true, palmDown: true }, "forearms|", "Lichaamsgewicht", C(40, 55), "fingers:L"],
  ["Intrinsic Plus Hand Exercise", handDrill, { fing: "intrinsic", one: true }, "forearms|", "Lichaamsgewicht", C(55, 30), "fingers:L"],
  ["Active Thumb Flexion", handDrill, { fing: "thumbFlex", one: true }, "forearms|", "Lichaamsgewicht", C(55, 30), "fingers:L"],
  ["Active Thumb Extension", handDrill, { fing: "thumbExt", one: true }, "forearms|", "Lichaamsgewicht", C(55, 30), "fingers:L"],
  ["Resisted Thumb Extension", handDrill, { fing: "thumbExt", one: true }, "forearms|", "Elastiek", C(55, 30), "fingers:L"],
  ["Little Finger Abduction", handDrill, { fing: "pinkyAbd", one: true, palmDown: true }, "forearms|", "Lichaamsgewicht", C(40, 55), "fingers:L"],
  ["Little Finger Opposition", handDrill, { fing: "pinkyOpp", one: true }, "forearms|", "Lichaamsgewicht", C(55, 30), "fingers:L"],
  // neck
  ["Supine Chin Tuck", neckDrill, { kind: "tuck", lying: true }, "neck|", "Lichaamsgewicht", C(15, 12), "upper"],
  ["Seated Chin Tuck", neckDrill, { kind: "tuck" }, "neck|", "Lichaamsgewicht", C(10, 5), "head"],
  ["Gentle Isometric Neck Side Bend", neckDrill, { kind: "side", iso: true }, "neck|traps", "Lichaamsgewicht", C(70, 5), "head"],
  ["Controlled Neck Rotation", neckDrill, { kind: "rot" }, "neck|", "Lichaamsgewicht", C(70, 5), "head"],
  ["Gentle Isometric Neck Rotation", neckDrill, { kind: "rot", iso: true }, "neck|", "Lichaamsgewicht", C(70, 5), "head"],
  ["Upper Cervical Nod", neckDrill, { kind: "nod" }, "neck|", "Lichaamsgewicht", C(10, 5), "head"],
  ["Upper Trapezius Stretch", neckDrill, { kind: "trap" }, "traps,neck|", "Lichaamsgewicht", C(70, 5), "head"],
  ["Levator Scapulae Stretch", neckDrill, { kind: "levator" }, "traps,neck|", "Lichaamsgewicht", C(60, 5), "head"],
  ["Gentle Neck Side Tilt", neckDrill, { kind: "tilt" }, "neck,traps|", "Lichaamsgewicht", C(70, 5), "head"],
  // core
  ["Long-Lever Crunch", crunchLong, {}, "abs|obliques", "Lichaamsgewicht", C(30, 16)],
  ["Stability Ball Crunch", ballCrunch, {}, "abs|obliques", "Fitnessbal", C(25, 10)],
  ["Long-Lever Plank", (t, B) => { forearmPlank(B, 0); const F = B.F.pelvis; for (const sd of SIDES) { const sh = B.shoulder(sd); B.arm(sd, [sh[0] + 0.38, 0.035, sg(sd) * 0.1], [0, -1, sg(sd) * 0.2], [0, 1, 0]); } return floorMat([-0.3, 0, 0], 1.8, 0.7); }, {}, "abs|obliques,shoulders_front", "Lichaamsgewicht", C(25, 12)],
  ["Stability Ball Rollout", ballRollout, {}, "abs|lats,shoulders_front", "Fitnessbal", C(25, 10)],
  ["Stability Ball Stir the Pot", stirPot, {}, "abs|obliques,shoulders_front", "Fitnessbal", C(25, 12)],
  ["Stability Ball Pike", ballPike, {}, "abs|hip_flexors,shoulders_front", "Fitnessbal", C(20, 8)],
  ["TRX Body Saw", trxSaw, {}, "abs|shoulders_front,lats", "TRX", C(20, 10)],
  ["TRX Fallout", trxSaw, { kind: "fallout" }, "abs|lats,shoulders_front", "TRX", C(20, 8)],
  ["Cross-Body Crunch", crossCrunch, {}, "obliques,abs|", "Lichaamsgewicht", C(40, 18)],
  ["Cable Wood Chop", chop, {}, "obliques|abs,shoulders_front", "Kabel", C(65, 8)],
  ["Cable Trunk Rotation", chop, { rot: true }, "obliques|abs", "Kabel", C(65, 8)],
  ["Band Wood Chop", chop, { load: "band" }, "obliques|abs,shoulders_front", "Elastiek", C(65, 8)],
  ["Medicine Ball Rotational Throw", medBallThrow, {}, "obliques|abs,glutes", "Medicijnbal", C(70, 8)],
  ["Half-Kneeling Pallof Press", pallof, { kneel: true }, "obliques,abs|", "Kabel", C(65, 10)],
  ["Pallof Hold", pallof, { hold: true }, "obliques,abs|", "Kabel", C(65, 10)],
  ["Pallof Press", pallof, {}, "obliques,abs|", "Kabel", C(65, 10)],
  ["Band Pallof Press", pallof, { load: "band" }, "obliques,abs|", "Elastiek", C(65, 10)],
  ["Low-to-High Cable Chop", chop, { dir: "up" }, "obliques|abs,shoulders_front", "Kabel", C(65, 8)],
  ["Kettlebell Suitcase Hold", suitcase, { load: "kb" }, "obliques|abs,forearms", "Kettlebell", C(80, 8)],
  ["Kettlebell Suitcase Carry", suitcase, { load: "kb", walk: true }, "obliques|abs,forearms", "Kettlebell", C(80, 8)],
  ["Suitcase Carry", suitcase, { load: "db", walk: true }, "obliques|abs,forearms", "Dumbbell", C(80, 8)],
  ["Farmer's Hold", gripHold, {}, "forearms,traps|abs", "Dumbbell", C(35, 8)],
  ["Quadruped Arm Raise", quadArmRaise, {}, "abs|shoulders_front,lower_back", "Lichaamsgewicht", C(30, 15)],
  ["Abdominal Bracing", hookLying, {}, "abs|obliques", "Lichaamsgewicht", C(30, 25)],
  ["Abdominal Drawing-In Maneuver", hookLying, { breath: true }, "abs|", "Lichaamsgewicht", C(30, 25)],
  ["McGill Curl-Up", mcgill, {}, "abs|obliques", "Lichaamsgewicht", C(30, 18)],
  ["Seated Thoracic Rotation", thoracicRot, {}, "obliques|upper_back", "Lichaamsgewicht", C(60, 12)],
  ["Open Book Rotation", openBook, {}, "obliques,chest|upper_back", "Lichaamsgewicht", C(70, 32)],
  ["Child's Pose", childsPose, {}, "lower_back|lats", "Lichaamsgewicht", C(25, 12)],
  ["Diaphragmatic Breathing", hookLying, { breath: true }, "abs|", "Lichaamsgewicht", C(30, 25)],
  ["90-90 Breathing", hookLying, { breath: true, feetUp: true }, "abs|", "Lichaamsgewicht", C(30, 22)],
  ["Crocodile Breathing", crocBreath, {}, "abs|lower_back", "Lichaamsgewicht", C(30, 25)],
  ["Lateral Rib Expansion Breathing", seatedBreath, { ribs: true }, "obliques,abs|", "Lichaamsgewicht", C(50, 8), "upper"],
  ["Pursed-Lip Breathing", seatedBreath, {}, "abs|", "Lichaamsgewicht", C(50, 8), "upper"],
  ["Inspiratory Muscle Training", seatedBreath, { trainer: true }, "abs|", "Ademtrainer", C(50, 8), "upper"],
  ["Pelvic Floor Slow Contraction", hookLying, { tilt: true }, "abs|", "Lichaamsgewicht", C(30, 25)],
  ["Pelvic Floor Quick Contraction", hookLying, { tilt: true }, "abs|", "Lichaamsgewicht", C(30, 25)],
  ["Pelvic Floor Contract-Relax Drill", hookLying, { tilt: true }, "abs|", "Lichaamsgewicht", C(30, 25)],
  ["Pelvic Floor Relaxation Breathing", hookLying, { breath: true }, "abs|", "Lichaamsgewicht", C(30, 25)],
  ["Supported Pelvic Floor Relaxation", hookLying, { breath: true, feetUp: true }, "abs|", "Lichaamsgewicht", C(30, 22)],
  ["Abdominal Vacuum", seatedBreath, {}, "abs|", "Lichaamsgewicht", C(50, 8), "upper"],
  ["Sorensen Hold", sorensen, {}, "lower_back|glutes,hamstrings", "Bank", C(20, 10)],
  ["Prone Cobra Hold", proneExt, { hold: true, cobra: true }, "lower_back,upper_back|glutes", "Lichaamsgewicht", C(30, 18)],
  ["Prone Trunk Extension", proneExt, {}, "lower_back|glutes,upper_back", "Lichaamsgewicht", C(30, 18)],
  ["Seated Lumbar Extension Machine", lumbarMachine, {}, "lower_back|glutes", "Machine", C(25, 8)],
  // hip and knee
  ["Prone Hip Extension", proneHipExt, {}, "glutes|hamstrings,lower_back", "Lichaamsgewicht", C(30, 18)],
  ["Hip Hike", hipHike, {}, "abductors,glutes|obliques", "Opstapbank", C(70, 3)],
  ["Single-Leg Squat to Box", singleLegBoxSquat, {}, "quadriceps,glutes|abductors", "Box", C(35, 8)],
  ["Terminal Knee Extension", tke, {}, "quadriceps|", "Elastiek", C(25, 8)],
  ["Short Arc Quad", shortArcQuad, {}, "quadriceps|", "Lichaamsgewicht", C(30, 15)],
  ["Quad Set", shortArcQuad, { iso: true }, "quadriceps|", "Lichaamsgewicht", C(30, 15)],
  ["Hamstring Walkout", walkout, {}, "hamstrings,glutes|", "Lichaamsgewicht", C(30, 12)],
  ["Stability Ball Hamstring Curl", ballCurl, {}, "hamstrings|glutes,abs", "Fitnessbal", C(25, 10)],
  ["Single-Leg Stability Ball Curl", ballCurl, { single: true }, "hamstrings|glutes,abs", "Fitnessbal", C(25, 10)],
  ["Slider Hamstring Curl", ballCurl, { slider: true }, "hamstrings|glutes,abs", "Sliders", C(25, 10)],
  ["Single-Leg Slider Curl", ballCurl, { slider: true, single: true }, "hamstrings|glutes,abs", "Sliders", C(25, 10)],
  ["Supine Adductor Squeeze", adductorSqueeze, {}, "adductors|", "Lichaamsgewicht", C(30, 22)],
  ["Ball Adductor Squeeze", adductorSqueeze, {}, "adductors|", "Bal", C(30, 22)],
  ["Short-Lever Copenhagen Plank", copenhagen, {}, "adductors|obliques,abs", "Bank", C(10, 15)],
  ["Long-Lever Copenhagen Plank", copenhagen, { long: true }, "adductors|obliques,abs", "Bank", C(10, 15)],
  ["Copenhagen Hip Lift", copenhagen, { lift: true }, "adductors|obliques,abs", "Bank", C(10, 15)],
  ["Seated Hip Flexion", hipFlex, { kind: "seated" }, "hip_flexors|quadriceps", "Lichaamsgewicht", C(30, 8)],
  ["Seated Pike Leg Lift", hipFlex, { kind: "pike" }, "hip_flexors|quadriceps,abs", "Lichaamsgewicht", C(25, 10)],
  ["Supine March", hipFlex, { kind: "supine" }, "hip_flexors,abs|", "Lichaamsgewicht", C(30, 18)],
  ["Standing March", hipFlex, { both: true }, "hip_flexors|abs", "Lichaamsgewicht", C(30, 6)],
  ["Resisted Hip Flexor March", hipFlex, { load: "band" }, "hip_flexors|abs", "Elastiek", C(30, 6)],
  ["Cable Knee Drive", hipFlex, { load: "cable" }, "hip_flexors|abs,quadriceps", "Kabel", C(30, 6)],
  ["Multi-Hip Flexion Machine", hipFlex, { kind: "machine" }, "hip_flexors|", "Machine", C(30, 6)],
  ["Kettlebell Hip Flexor Lift", hipFlex, { kind: "seated", load: "kb" }, "hip_flexors|", "Kettlebell", C(30, 8)],
  ["Standing Hip Flexion", hipFlex, {}, "hip_flexors|abs", "Lichaamsgewicht", C(30, 6)],
  ["Band Standing Hip Flexion", hipFlex, { load: "band" }, "hip_flexors|abs", "Elastiek", C(30, 6)],
  ["Standing Cable Hip Flexion", hipFlex, { load: "cable" }, "hip_flexors|abs", "Kabel", C(30, 6)],
  ["Seated Hip Flexion with External Rotation", hipFlex, { kind: "seated", extRot: true }, "hip_flexors|abductors", "Lichaamsgewicht", C(45, 8)],
  ["Seated Hip External Rotation", hipRot, {}, "glutes,abductors|", "Lichaamsgewicht", C(75, 8)],
  ["Seated Band Hip External Rotation", hipRot, { load: "band" }, "glutes,abductors|", "Elastiek", C(75, 8)],
  ["Seated Cable Hip External Rotation", hipRot, { load: "cable" }, "glutes,abductors|", "Kabel", C(75, 8)],
  ["Seated Hip Internal Rotation", hipRot, { int: true }, "abductors,glutes|", "Lichaamsgewicht", C(75, 8)],
  ["Seated Band Hip Internal Rotation", hipRot, { int: true, load: "band" }, "abductors,glutes|", "Elastiek", C(75, 8)],
  ["90-90 Hip Switch", ninetyNinety, {}, "glutes,abductors|adductors", "Lichaamsgewicht", C(60, 25)],
  ["90-90 Hip Lift-Off", ninetyNinety, { lift: true }, "glutes,abductors|adductors", "Lichaamsgewicht", C(60, 25)],
  ["Hip CARs", hipCars, {}, "glutes,hip_flexors|abductors,adductors", "Lichaamsgewicht", C(40, 8)],
  ["Figure Four Stretch", figureFour, {}, "glutes|abductors", "Lichaamsgewicht", C(30, 25)],
  ["Seated Hip Rotation", figureFour, { seated: true }, "glutes|abductors", "Lichaamsgewicht", C(40, 10)],
  ["Safety Bar Squat", (t, B) => { const s = repDown(t); stand(B, { drop: mix(0, 0.42, s), lean: mix(4, 22, s), w: 0.16, out: 14 }); const bar = P(B, [-0.1, 0.25, 0]); for (const sd of SIDES) B.arm(sd, add(bar, [0.38, -0.02, sg(sd) * 0.18]), [-0.3, -1, sg(sd)]); return [...barbell(bar, B.dir("thorax", [0, 0, 1])), cyl(add(bar, [0, 0, 0.12]), add(bar, [0.38, -0.04, 0.18]), 0.016, 0.016, "steel"), cyl(add(bar, [0, 0, -0.12]), add(bar, [0.38, -0.04, -0.18]), 0.016, 0.016, "steel")]; }, {}, "quadriceps,glutes|adductors,lower_back", "Safety bar", C(30, 8)],
  ["Heels-Elevated Squat", (t, B) => { const s = repDown(t); stand(B, { drop: mix(0, 0.44, s), lean: mix(2, 14, s), w: 0.14, out: 12, noFeet: true }); for (const sd of SIDES) B.stand(sd, [0.03, 0.04, sg(sd) * 0.14], toeDir(sd, 12), null, 18, "ball"); for (const sd of SIDES) B.armFK(sd, T(B, [1, -0.2, sg(sd) * 0.15]), 10, T(B, [0, 1, 0])); return [box([-0.03, 0.02, 0.14], [0.12, 0.04, 0.12], "wood"), box([-0.03, 0.02, -0.14], [0.12, 0.04, 0.12], "wood")]; }, {}, "quadriceps|glutes", "Lichaamsgewicht", C(30, 8)],
  ["Reverse Nordic Curl", revNordic, {}, "quadriceps|hip_flexors", "Lichaamsgewicht", C(15, 8)],
  ["Single-Leg Kettlebell Deadlift", slReach, { load: "kb" }, "hamstrings,glutes|lower_back", "Kettlebell", C(20, 8)],
  ["Single-Leg Hip Hinge", slReach, {}, "hamstrings,glutes|lower_back", "Lichaamsgewicht", C(20, 8)],
  ["Standing Band Hip Adduction", adductStanding, { load: "band" }, "adductors|", "Elastiek", C(70, 8)],
  ["Side-Lying Hip Adduction", sideLyingAdduct, {}, "adductors|", "Lichaamsgewicht", C(20, 30)],
  ["Single-Leg Balance", slBalance, {}, "glutes,abductors|calves", "Lichaamsgewicht", C(35, 8)],
  ["Single-Leg Wall Press", (t, B) => { const s = 0.6 + 0.1 * pulse(t); stand(B, { x: 0.05 }); B.legFK(L, [0.85, -0.2, 0.05], 85, [-1, 0, 0], null, 10); for (const sd of SIDES) B.arm(sd, [0.72, 1.35, sg(sd) * 0.2], [-1, -0.3, sg(sd) * 0.5], [-1, 0, 0]); return [wall(0.78)]; }, {}, "hip_flexors|abs", "Muur", C(5, 6)],
  // ankle & foot
  ["Pogo Jump", pogo, {}, "calves|quadriceps", "Lichaamsgewicht", C(30, 6)],
  ["Single-Leg Pogo Jump", pogo, { single: true }, "calves|quadriceps", "Lichaamsgewicht", C(30, 6)],
  ["Wall Tibialis Raise", tibRaise, { kind: "wall" }, "calves|", "Muur", C(15, 6)],
  ["Heel Walk", tibRaise, { kind: "walk" }, "calves|", "Lichaamsgewicht", C(15, 6)],
  ["Band Ankle Dorsiflexion", ankleSeated, { kind: "dorsi", band: true }, "calves|", "Elastiek", C(30, 15), "feet:L", true],
  ["Tib Bar Raise", tibRaise, { kind: "bar" }, "calves|", "Tib bar", C(25, 10)],
  ["Tibialis Raise Machine", tibRaise, { kind: "machine" }, "calves|", "Machine", C(25, 10)],
  ["Active Great Toe Extension", toesSeated, { toes: TOES.bigUp, one: true }, "calves|", "Lichaamsgewicht", C(35, 30), "toes:L", true],
  ["Active Lesser Toe Extension", toesSeated, { toes: TOES.smallUp, one: true }, "calves|", "Lichaamsgewicht", C(35, 30), "toes:L", true],
  ["Resisted Toe Extension", toesSeated, { toes: TOES.allUp, one: true, band: true }, "calves|", "Elastiek", C(35, 30), "toes:L", true],
  ["Band Ankle Eversion", ankleSeated, { kind: "ev", band: true }, "calves|", "Elastiek", C(40, 20), "feet:L", true],
  ["Cable Ankle Eversion", ankleSeated, { kind: "ev", cable: true }, "calves|", "Kabel", C(40, 20), "feet:L", true],
  ["Active Ankle Eversion", ankleSeated, { kind: "ev" }, "calves|", "Lichaamsgewicht", C(40, 20), "feet:L", true],
  ["Band Ankle Inversion", ankleSeated, { kind: "inv", band: true }, "calves|", "Elastiek", C(40, 20), "feet:L", true],
  ["Band Plantarflexion-Inversion", ankleSeated, { kind: "pfinv", band: true }, "calves|", "Elastiek", C(40, 20), "feet:L", true],
  ["Cable Ankle Inversion", ankleSeated, { kind: "inv", cable: true }, "calves|", "Kabel", C(40, 20), "feet:L", true],
  ["Band Ankle Plantarflexion", ankleSeated, { kind: "pf", band: true }, "calves|", "Elastiek", C(35, 20)],
  ["Resisted Great Toe Flexion", toesSeated, { toes: TOES.bigDown, one: true, band: true }, "calves|", "Elastiek", C(35, 30), "toes:L", true],
  ["Resisted Lesser Toe Flexion", toesSeated, { toes: TOES.smallDown, one: true, band: true }, "calves|", "Elastiek", C(35, 30), "toes:L", true],
  ["Toe Flexion Isometric", toesSeated, { toes: TOES.iso, one: true }, "calves|", "Lichaamsgewicht", C(35, 30), "toes:L", true],
  ["Seated Tibial Internal Rotation", ankleSeated, { kind: "tib" }, "hamstrings|calves", "Lichaamsgewicht", C(40, 20), "feet:L", true],
  ["Short Foot Exercise", toesSeated, { toes: TOES.short, one: true }, "calves|", "Lichaamsgewicht", C(35, 30), "toes:L", true],
  ["Single-Leg Short Foot Hold", balanceBare, { toes: true }, "calves|glutes", "Lichaamsgewicht", C(35, 8), null, true],
  ["Barefoot Single-Leg Balance", balanceBare, {}, "calves|glutes,abductors", "Lichaamsgewicht", C(35, 8), null, true],
  ["Toe Spread", toesSeated, { toes: TOES.spread, one: true }, "calves|", "Lichaamsgewicht", C(35, 45), "toes:L", true],
  ["Great Toe Press", toesSeated, { toes: TOES.press, one: true }, "calves|", "Lichaamsgewicht", C(35, 30), "toes:L", true],
  ["Towel Toe Curl", toesSeated, { toes: TOES.scrunch, one: true, towel: true }, "calves|", "Handdoek", C(35, 30), "toes:L", true],
  ["Marble Pickup", toesSeated, { toes: TOES.curl, one: true, marbles: true }, "calves|", "Knikkers", C(35, 30), "toes:L", true],
  ["Toe Scrunch", toesSeated, { toes: TOES.scrunch, one: true }, "calves|", "Lichaamsgewicht", C(35, 30), "toes:L", true],
  ["Great Toe Abduction", toesSeated, { toes: TOES.bigOut, one: true }, "calves|", "Lichaamsgewicht", C(35, 45), "toes:L", true],
  ["Little Toe Abduction", toesSeated, { toes: TOES.spread, one: true }, "calves|", "Lichaamsgewicht", C(35, 45), "toes:L", true],
  ["Alternating Toe Lift", toesSeated, { toes: TOES.alternate, one: true }, "calves|", "Lichaamsgewicht", C(35, 30), "toes:L", true],
  ["Toe Splay and Hold", toesSeated, { toes: TOES.spread, one: true }, "calves|", "Lichaamsgewicht", C(35, 45), "toes:L", true],
  ["Toe Yoga", toesSeated, { toes: TOES.yoga, one: true }, "calves|", "Lichaamsgewicht", C(35, 30), "toes:L", true],
  ["Knee-to-Wall Ankle Mobilization", kneeToWall, {}, "calves|", "Muur", C(20, 8)],
  ["Ankle CARs", ankleSeated, { kind: "circle" }, "calves|", "Lichaamsgewicht", C(40, 20), "feet:L", true],
  ["Ankle Alphabet", ankleSeated, { kind: "alphabet" }, "calves|", "Lichaamsgewicht", C(40, 20), "feet:L", true],
  ["Straight-Knee Calf Stretch", calfStretch, {}, "calves|", "Muur", C(20, 6)],
  ["Bent-Knee Calf Stretch", calfStretch, { bent: true }, "calves|", "Muur", C(20, 6)],
  // strength, carries, crawls
  ["Kroc Row", kroc, {}, "lats,upper_back|biceps,forearms", "Dumbbell", C(30, 10)],
  ["Standing Band Row", standingRow, {}, "upper_back,lats|biceps,shoulders_rear", "Elastiek", C(30, 8)],
  ["Ring Row", ringRow, {}, "upper_back,lats|biceps", "Ringen", C(20, 6)],
  ["Kettlebell Farmer's Carry", carry, { kind: "farmer" }, "forearms,traps|abs", "Kettlebell", C(30, 8)],
  ["Kettlebell Rack Carry", carry, { kind: "rack" }, "abs,shoulders_front|forearms", "Kettlebell", C(30, 8)],
  ["Trap Bar Farmer's Carry", carry, { kind: "trap" }, "forearms,traps|abs", "Trap bar", C(30, 8)],
  ["Kettlebell Overhead Carry", carry, { kind: "overhead" }, "shoulders_front,abs|traps", "Kettlebell", C(30, 8)],
  ["Dumbbell Overhead Carry", carry, { kind: "overhead", load: "db" }, "shoulders_front,abs|traps", "Dumbbell", C(30, 8)],
  ["Block Pull", blockPull, {}, "glutes,hamstrings,lower_back|forearms,traps", "Stang", C(30, 8)],
  ["Push Jerk", pushJerk, {}, "shoulders_front,quadriceps|triceps,glutes", "Stang", C(30, 6)],
  ["Dumbbell Push Jerk", pushJerk, { load: "db" }, "shoulders_front,quadriceps|triceps,glutes", "Dumbbell", C(30, 6)],
  ["Kettlebell Windmill", windmill, {}, "obliques,shoulders_side|glutes,hamstrings", "Kettlebell", C(60, 8)],
  ["Bear Crawl", crawl, {}, "abs,shoulders_front|quadriceps", "Lichaamsgewicht", C(30, 12)],
  ["Crab Walk", crawl, { crab: true }, "triceps,glutes|shoulders_rear,abs", "Lichaamsgewicht", C(30, 12)],
  ["Dumbbell Man Maker", manMaker, {}, "chest,shoulders_front,quadriceps|lats,triceps,glutes", "Dumbbell", C(30, 10), null, false, 5.6],
  // mobility & stretches
  ["Shoulder CARs", shoulderCars, {}, "shoulders_front,shoulders_side|shoulders_rear", "Lichaamsgewicht", C(70, 8)],
  ["Cross-Body Shoulder Stretch", stretchUpper, { kind: "crossbody" }, "shoulders_rear|upper_back", "Lichaamsgewicht", C(70, 8)],
  ["Doorway Chest Stretch", stretchUpper, { kind: "doorway" }, "chest|shoulders_front", "Deurpost", C(-120, 10)],
  ["Band Shoulder Pass-Through", stretchUpper, { kind: "passthrough" }, "shoulders_front,chest|shoulders_side", "Elastiek", C(60, 8)],
  ["Lat Stretch", stretchUpper, { kind: "lat" }, "lats|obliques", "Lichaamsgewicht", C(80, 8)],
  ["Standing Quad Stretch", stretchUpper, { kind: "quad" }, "quadriceps|hip_flexors", "Lichaamsgewicht", C(15, 8)],
  ["Supine Hamstring Stretch", stretchFloor, { kind: "hamstring" }, "hamstrings|calves", "Elastiek", C(20, 15)],
  ["Adductor Rockback", stretchFloor, { kind: "adductor" }, "adductors|hamstrings", "Lichaamsgewicht", C(70, 18)],
  ["World's Greatest Stretch", stretchFloor, { kind: "wgs" }, "hip_flexors,hamstrings|upper_back,obliques", "Lichaamsgewicht", C(40, 12)],
  ["Couch Stretch", stretchFloor, { kind: "couch" }, "quadriceps,hip_flexors|", "Bank", C(15, 8)],
  ["Butterfly Stretch", stretchFloor, { kind: "butterfly" }, "adductors|", "Lichaamsgewicht", C(70, 15)],
  ["Sleeper Stretch", stretchFloor, { kind: "sleeper" }, "shoulders_rear|", "Lichaamsgewicht", C(20, 35)],
  // corrections of loose name matches
  ["Wall Push-Up Plus", wallPushPlus, {}, "chest|shoulders_front,triceps", "Muur", C(5, 6)],
  ["Slider Chest Fly", sliderFly, {}, "chest|shoulders_front,abs", "Sliders", C(30, 14)],
  ["Side-Lying Dumbbell Lateral Raise", sideLyingRaise, {}, "shoulders_side|traps", "Dumbbell", C(25, 35)],
  ["Side-Lying Rear Delt Raise", sideLyingRaise, { rear: true }, "shoulders_rear|upper_back", "Dumbbell", C(25, 35)],
  ["Single-Arm Cable Front Raise", scaption, { load: "cable", plane: 88, single: true }, "shoulders_front|chest", "Kabel", C(25, 8)],
  ["Cable Shoulder Press", pressUp, { load: "cable" }, "shoulders_front,shoulders_side|triceps,traps", "Kabel", C(55, 8)],
  ["Single-Arm Cable Shoulder Press", pressUp, { load: "cable", single: true }, "shoulders_front,shoulders_side|triceps,traps", "Kabel", C(55, 8)],
  ["Resistance Band Overhead Press", pressUp, { load: "band" }, "shoulders_front,shoulders_side|triceps,traps", "Elastiek", C(55, 8)],
  ["Wall Ball Circles", wallBallCircles, {}, "|shoulders_side,traps", "Bal", C(6, 6)],
  ["Kettlebell Bottoms-Up Hold", bottomsUp, {}, "|shoulders_side,traps", "Kettlebell", C(45, 8)],
  ["Standing Cable Hip Adduction", adductStanding, { load: "cable" }, "adductors|", "Kabel", C(70, 8)],
  ["Cable Y Raise", scaption, { load: "cable", plane: 30, a1: 140 }, "shoulders_side,traps|upper_back", "Kabel", C(60, 8)],
];

for (const [title, fam, o, m, equipment, cam, focus, barefoot, dur] of LIST) {
  def({
    id: slug(title), title, nl: title, group: "Extra", muscles: mus(m), equipment, cam: cam || C(30, 8), dur: dur || 3,
    focus: focus || undefined, barefoot: !!barefoot, catalog: true,
    pose: (t, B) => {
      const P0 = fam(t, B, o || {}) || [];
      fillLimbs(B);
      return P0;
    },
  });
}
