// Equipment builders. Each returns an array of primitives (stable order).
import { add, sub, mul, norm, len, cross, dot, lerp, frameYX, frameXY, perp, I3, mv, ry, rz, rx, mm } from "./core.js";

export const cyl = (a, b, r1, r2 = r1, m = "frame", fit = 0) => ({ k: "cyl", a, b, r1, r2, m, fit });
export const ell = (c, r, m = "frame", R = I3(), fit = 0) => ({ k: "ell", c, R, r: Array.isArray(r) ? r : [r, r, r], m, fit });
export const box = (c, s, m = "frame", R = I3(), rr = 0.02, fit = 0) => ({ k: "box", c, R, s, m, rr, fit });
export const tor = (c, R0, r, axis, m = "steel", fit = 0) => ({ k: "tor", c, R: torFrame(axis), R0, r, m, fit });
function torFrame(axis) { const Z = norm(axis); const X = perp(Z); return [X, cross(Z, X), Z]; }
export const fitAll = (prims) => prims.map((p) => ({ ...p, fit: 1 }));

/** Olympic barbell centred at c along axis. */
export function barbell(c, axis = [0, 0, 1], { plate = 0.225, plates = 1, len: L = 2.2, kind = "olympic" } = {}) {
  const a = norm(axis), P = [];
  const at = (d) => add(c, mul(a, d));
  if (kind === "ez") {
    P.push(cyl(at(-0.62), at(0.62), 0.0135, 0.0135, "steel"));
    for (const s of [-1, 1]) {
      P.push(cyl(at(s * 0.63), at(s * 0.66), 0.024, 0.024, "steel"));
      P.push(cyl(at(s * 0.66), at(s * 0.86), 0.022, 0.022, "steel"));
      P.push(cyl(at(s * 0.7), at(s * 0.74), 0.13, 0.13, "iron"));
    }
    return P;
  }
  const half = L / 2;
  P.push(cyl(at(-0.66), at(0.66), 0.0145, 0.0145, "steel"));
  for (const s of [-1, 1]) {
    P.push(cyl(at(s * 0.66), at(s * 0.69), 0.03, 0.03, "steel"));
    P.push(cyl(at(s * 0.69), at(s * half), 0.025, 0.025, "steel"));
    if (plates >= 1) {
      P.push(cyl(at(s * 0.7), at(s * 0.755), plate, plate, "rubber"));
      P.push(cyl(at(s * 0.697), at(s * 0.758), plate * 0.36, plate * 0.36, "iron"));
    }
    if (plates >= 2) P.push(cyl(at(s * 0.76), at(s * 0.8), plate * 0.75, plate * 0.75, "rubber"));
    P.push(cyl(at(s * (plates >= 2 ? 0.805 : 0.76)), at(s * (plates >= 2 ? 0.83 : 0.785)), 0.04, 0.04, "steel"));
  }
  return P;
}

export function dumbbell(c, axis = [0, 0, 1], { head = 0.056, w = 0.075 } = {}) {
  const a = norm(axis), at = (d) => add(c, mul(a, d));
  return [
    cyl(at(-0.075), at(0.075), 0.016, 0.016, "steel"),
    cyl(at(-0.075 - w), at(-0.075), head, head, "iron"),
    cyl(at(0.075), at(0.075 + w), head, head, "iron"),
  ];
}

/** Kettlebell held by the handle at h; bell hangs along -up. */
export function kettlebell(h, up = [0, 1, 0], side = [0, 0, 1], r = 0.095) {
  const u = norm(up), s = norm(side);
  const fwd = norm(cross(u, s));
  const bell = add(h, mul(u, -0.13));
  return [
    ell(bell, [r, r * 0.95, r], "kb", frameYX(u, fwd)),
    { k: "tor", c: add(h, mul(u, -0.04)), R: [s, u, cross(s, u)], R0: 0.055, r: 0.012, m: "kb", fit: 0 },
  ];
}

export function plate(c, axis = [0, 0, 1], r = 0.225, th = 0.045) {
  const a = norm(axis);
  return [cyl(add(c, mul(a, -th / 2)), add(c, mul(a, th / 2)), r, r, "rubber"), cyl(add(c, mul(a, -th / 2 - 0.003)), add(c, mul(a, th / 2 + 0.003)), r * 0.25, r * 0.25, "iron")];
}

/** Flat bench. top = centre of the top surface of the pad; dir = long axis. */
export function bench(top, { dir = [1, 0, 0], L = 1.2, W = 0.29, T = 0.07, h = null } = {}) {
  const d = norm(dir), R = frameXY(d, [0, 1, 0]);
  const padC = add(top, [0, -T / 2, 0]);
  const H = h ?? top[1];
  const P = [box(padC, [L, T, W], "pad", R, 0.025, 1)];
  for (const s of [-1, 1]) {
    const foot = add([top[0], 0, top[2]], mul(d, s * (L / 2 - 0.12)));
    P.push(cyl(add(foot, [0, 0.0, 0]), add(foot, [0, H - T, 0]), 0.03, 0.03, "frame"));
    P.push(box(add(foot, [0, 0.015, 0]), [0.06, 0.03, W + 0.12], "frame", R, 0.01));
  }
  P.push(box(add([top[0], H - T - 0.03, top[2]], [0, 0, 0]), [L - 0.2, 0.05, 0.06], "frame", R, 0.01));
  return P;
}

/** Adjustable bench: seat + back pad hinged at `hinge`. back pad points along -dir (toward head) at angle (deg, 0=flat, 90=upright). */
export function adjBench(hinge, { dir = [1, 0, 0], angle = 30, backL = 0.82, seatL = 0.4, W = 0.29, T = 0.07, seatAngle = 0 } = {}) {
  const d = norm(dir);
  const up = [0, 1, 0];
  const lat = norm(cross(d, up));
  const back = norm(add(mul(d, -Math.cos((angle * Math.PI) / 180)), mul(up, Math.sin((angle * Math.PI) / 180))));
  const seatDir = norm(add(mul(d, Math.cos((seatAngle * Math.PI) / 180)), mul(up, Math.sin((seatAngle * Math.PI) / 180))));
  const nb = norm(cross(lat, back)); // pad normal for back (pointing up-ish)
  const nbu = dot(nb, up) < 0 ? mul(nb, -1) : nb;
  const ns = norm(cross(seatDir, lat));
  const nsu = dot(ns, up) < 0 ? mul(ns, -1) : ns;
  const backC = add(add(hinge, mul(back, backL / 2 + 0.02)), mul(nbu, -T / 2));
  const seatC = add(add(hinge, mul(seatDir, seatL / 2)), mul(nsu, -T / 2));
  const P = [
    box(backC, [T, backL, W], "pad", frameYX(back, nbu), 0.025, 1),
    box(seatC, [seatL, T, W], "pad", frameXY(seatDir, nsu), 0.025, 1),
  ];
  const baseY = 0;
  const h = hinge[1] - T - 0.02;
  P.push(cyl([hinge[0], baseY, hinge[2]], add(hinge, [0, -T - 0.02, 0]), 0.032, 0.032, "frame"));
  const back0 = add(hinge, mul(d, -0.55)), front0 = add(hinge, mul(d, 0.35));
  P.push(cyl([back0[0], 0.03, back0[2]], [front0[0], 0.03, front0[2]], 0.025, 0.025, "frame"));
  P.push(box([back0[0], 0.02, back0[2]], [0.06, 0.04, W + 0.14], "frame", frameXY(d, up), 0.01));
  P.push(box([front0[0], 0.02, front0[2]], [0.06, 0.04, W + 0.14], "frame", frameXY(d, up), 0.01));
  // strut supporting the back pad
  const mid = add(hinge, mul(back, backL * 0.55));
  P.push(cyl(add(mid, mul(nbu, -T)), [lerp(hinge, back0, 0.6)[0], 0.04, lerp(hinge, back0, 0.6)[2]], 0.02, 0.02, "frame"));
  return P;
}

/** Plyo box / step. top centre. */
export function plyoBox(top, s = [0.45, 0.45, 0.6], m = "wood") {
  return [box([top[0], top[1] - s[1] / 2, top[2]], s, m, I3(), 0.03, 1)];
}

/** Cable column at base position; pulley at height. faces = direction the cable leaves the pulley toward user. */
export function cableTower(base, pulleyY, faces = [1, 0, 0], { stack = true, H = 2.15 } = {}) {
  const f = norm(faces);
  const R = frameXY(f, [0, 1, 0]);
  const P = [box(add(base, [0, H / 2, 0]), [0.12, H, 0.16], "frame", R, 0.015)];
  P.push(box(add(base, [0, 0.025, 0]), [0.5, 0.05, 0.5], "frame", R, 0.01));
  const pul = add(base, add([0, pulleyY, 0], mul(f, 0.09)));
  P.push(cyl(add(pul, mul(R[2], -0.015)), add(pul, mul(R[2], 0.015)), 0.045, 0.045, "steel"));
  P.push(box(add(base, add([0, pulleyY, 0], mul(f, 0.045))), [0.09, 0.06, 0.05], "frame", R, 0.01));
  if (stack) P.push(box(add(base, add([0, 0.42, 0], mul(f, -0.14))), [0.16, 0.7, 0.24], "iron", R, 0.015));
  return { prims: P, pulley: pul };
}
export const cable = (a, b) => cyl(a, b, 0.006, 0.006, "cable");

export function ropeHandle(c, down = [0, -1, 0], spread = [0, 0, 1], sep = 0.12) {
  const d = norm(down), s = norm(spread);
  const l = add(add(c, mul(s, sep)), mul(d, 0.2)), r = add(add(c, mul(s, -sep)), mul(d, 0.2));
  return [cyl(c, l, 0.018, 0.02, "rope"), cyl(c, r, 0.018, 0.02, "rope"), ell(l, 0.026, "iron"), ell(r, 0.026, "iron")];
}
export function straightHandle(c, axis = [0, 0, 1], L = 0.5) {
  const a = norm(axis);
  return [cyl(add(c, mul(a, -L / 2)), add(c, mul(a, L / 2)), 0.016, 0.016, "steel")];
}
export function dHandle(c, axis = [0, 0, 1]) {
  const a = norm(axis);
  return [cyl(add(c, mul(a, -0.06)), add(c, mul(a, 0.06)), 0.016, 0.016, "steel")];
}

/** Lat-pulldown style bar with bent ends. */
export function latBar(c, axis = [0, 0, 1], L = 1.2) {
  const a = norm(axis);
  return [
    cyl(add(c, mul(a, -L * 0.36)), add(c, mul(a, L * 0.36)), 0.016, 0.016, "steel"),
    cyl(add(c, mul(a, L * 0.36)), add(add(c, mul(a, L * 0.5)), [0, -0.05, 0]), 0.016, 0.016, "steel"),
    cyl(add(c, mul(a, -L * 0.36)), add(add(c, mul(a, -L * 0.5)), [0, -0.05, 0]), 0.016, 0.016, "steel"),
  ];
}

export function pullupBar(y, x = 0, L = 1.3) {
  return [
    cyl([x, y, -L / 2], [x, y, L / 2], 0.018, 0.018, "steel", 1),
    cyl([x, 0, -L / 2 - 0.05], [x, y + 0.08, -L / 2 - 0.05], 0.035, 0.035, "frame"),
    cyl([x, 0, L / 2 + 0.05], [x, y + 0.08, L / 2 + 0.05], 0.035, 0.035, "frame"),
  ];
}

export function parallelBars(y, x0 = -0.35, x1 = 0.45, w = 0.26) {
  const P = [];
  for (const s of [-1, 1]) {
    P.push(cyl([x0, y, s * w], [x1, y, s * w], 0.022, 0.022, "steel", 1));
    P.push(cyl([x0 + 0.08, 0, s * w], [x0 + 0.08, y, s * w], 0.03, 0.03, "frame"));
    P.push(cyl([x1 - 0.08, 0, s * w], [x1 - 0.08, y, s * w], 0.03, 0.03, "frame"));
  }
  return P;
}

/** Smith machine: rails at z = ±0.62 through the bar, at bar x. */
export function smithRails(x, H = 2.2, w = 0.62) {
  const P = [];
  for (const s of [-1, 1]) {
    P.push(cyl([x, 0, s * w], [x, H, s * w], 0.025, 0.025, "steel"));
    P.push(box([x - 0.12, H / 2, s * (w + 0.12)], [0.06, H, 0.06], "frame", I3(), 0.01));
  }
  P.push(box([x - 0.12, H + 0.03, 0], [0.06, 0.06, 2 * w + 0.3], "frame", I3(), 0.01));
  return P;
}

/** Resistance band from a to b. */
export const band = (a, b, w = 0.012) => cyl(a, b, w, w, "band");

export function floorMat(c, L = 1.8, W = 0.62) { return [box([c[0], 0.006, c[2]], [L, 0.012, W], "mat", I3(), 0.005)]; }

export function rings(anchorY, hands, w = 0.25) {
  // hands: {L:[x,y,z], R:[x,y,z]} ring grip positions
  const P = [];
  for (const s of ["L", "R"]) {
    const h = hands[s];
    const top = [h[0], anchorY, h[2] > 0 ? w : -w];
    P.push(cyl(top, add(h, [0, 0.1, 0]), 0.008, 0.008, "band"));
    P.push({ k: "tor", c: add(h, [0, 0.03, 0]), R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], R0: 0.09, r: 0.014, m: "kb", fit: 0 });
  }
  return P;
}
