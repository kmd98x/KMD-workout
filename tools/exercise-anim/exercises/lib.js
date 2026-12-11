// Shared helpers for exercise definitions.
import { add, sub, mul, norm, len, dot, cross, lerp, mix, rad, deg, STAND, DIM, ARM, LEG, sg, SIDES, frameYX, rotv, clamp } from "../engine/core.js";

export const EX = [];
const seen = new Set();
/** Register an exercise. */
export function def(o) {
  if (seen.has(o.id)) throw new Error("duplicate id " + o.id);
  seen.add(o.id);
  EX.push({ dur: 2.8, cam: { az: 30, el: 8 }, ...o });
}

/** Muscles shorthand: "glutes,hamstrings|quadriceps" → {p:[...], s:[...]} */
export function mus(str) {
  const [p, s = ""] = str.split("|");
  return { p: p.split(",").filter(Boolean), s: s.split(",").filter(Boolean) };
}

/** Toe direction for a foot turned out by `deg` degrees (figure facing +X). */
export const toeDir = (side, d = 10, yaw = 0) => {
  const a = rad(d * sg(side));
  const v = [Math.cos(a), 0, Math.sin(a)];
  if (!yaw) return v;
  const y = rad(yaw);
  return [v[0] * Math.cos(y) + v[2] * Math.sin(y), 0, -v[0] * Math.sin(y) + v[2] * Math.cos(y)];
};

/** Both feet flat on the floor, ground point under mid-foot at (x, 0, ±w). */
export function feet(B, { x = 0.03, w = 0.12, out = 10, y = 0, pole = null, xL = null, xR = null, pitch = 0, anchor = "flat" } = {}) {
  for (const s of SIDES) {
    const px = s === "L" ? xL ?? x : xR ?? x;
    const d = toeDir(s, out);
    const p = pole ? (typeof pole === "function" ? pole(s) : pole) : add(d, [0, 0, sg(s) * 0.15]);
    B.stand(s, [px, y, sg(s) * w], d, p, pitch, anchor);
  }
}

/** Solve root x so that a given body point ends at targetX (keeps load over mid-foot). */
export function balanceX(B, trunkArgs, pointFn, targetX) {
  B.trunk({ ...trunkArgs, pos: [0, trunkArgs.pos[1], trunkArgs.pos[2] ?? 0] });
  const px = pointFn(B)[0];
  const x = targetX - px;
  B.trunk({ ...trunkArgs, pos: [x, trunkArgs.pos[1], trunkArgs.pos[2] ?? 0] });
  return x;
}

/** Hands on a bar along world Z at centre c, half-grip w. */
export function gripBar(B, c, w, pole, axis = [0, 0, 1], palm = null) {
  for (const s of SIDES) B.arm(s, add(c, mul(axis, sg(s) * w)), typeof pole === "function" ? pole(s) : pole, palm);
}
/** Hands each on own point. */
export function hands(B, pL, pR, pole) {
  B.arm("L", pL, typeof pole === "function" ? pole("L") : pole);
  B.arm("R", pR, typeof pole === "function" ? pole("R") : pole);
}
export const both = (fn) => { for (const s of SIDES) fn(s, sg(s)); };

/** Body standing upright helper. */
export function upright(B, { x = 0, y = STAND - 0.005, z = 0, yaw = 0, pitch = 0, roll = 0, lumbar = [0, 0, 0], thoracic = [0, 0, 0], neck = [0, 0, 0], scapL = [0, 0], scapR = [0, 0] } = {}) {
  B.trunk({ pos: [x, y, z], yaw, pitch, roll, lumbar, thoracic, neck, scapL, scapR });
}

export { add, sub, mul, norm, len, dot, cross, lerp, mix, rad, deg, STAND, DIM, ARM, LEG, sg, SIDES, frameYX, rotv, clamp };
