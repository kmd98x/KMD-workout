// Core math + body model for the exercise animations.
// World: meters. X = forward (default facing), Y = up, Z = figure's left.

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const rad = (d) => (d * Math.PI) / 180;
export const deg = (r) => (r * 180) / Math.PI;
export const sumv = (...vs) => vs.reduce((acc, v) => add(acc, v), [0, 0, 0]);

// 3x3 matrices stored as [X, Y, Z] column vectors.
export const I3 = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const mv = (m, v) => [
  m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
  m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
  m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
];
export const mm = (a, b) => [mv(a, b[0]), mv(a, b[1]), mv(a, b[2])];
export const rx = (d) => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [[1, 0, 0], [0, c, s], [0, -s, c]]; };
export const ry = (d) => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [[c, 0, -s], [0, 1, 0], [s, 0, c]]; };
export const rz = (d) => { const c = Math.cos(rad(d)), s = Math.sin(rad(d)); return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; };
export function axisAngle(axis, d) {
  const [x, y, z] = norm(axis), c = Math.cos(rad(d)), s = Math.sin(rad(d)), t = 1 - c;
  return [
    [t * x * x + c, t * x * y + s * z, t * x * z - s * y],
    [t * x * y - s * z, t * y * y + c, t * y * z + s * x],
    [t * x * z + s * y, t * y * z - s * x, t * z * z + c],
  ];
}
export const rotv = (v, axis, d) => mv(axisAngle(axis, d), v);
export function perp(v) { const a = Math.abs(v[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; return norm(cross(v, a)); }
/** Frame whose Y is along y and whose X is as close as possible to xHint. */
export function frameYX(y, xHint) {
  const Y = norm(y);
  let X = sub(xHint, mul(Y, dot(xHint, Y)));
  if (len(X) < 1e-6) X = perp(Y);
  X = norm(X);
  return [X, Y, cross(X, Y)];
}
export function frameXY(x, yHint) {
  const X = norm(x);
  let Y = sub(yHint, mul(X, dot(yHint, X)));
  if (len(Y) < 1e-6) Y = perp(X);
  Y = norm(Y);
  return [X, Y, cross(X, Y)];
}

// ---------- timing ----------
export const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
export const smooth = (a, b, x) => ease((x - a) / (b - a));
/** One repetition: rest at 0, move to 1, short pause, back to 0. */
export function rep(t, { hold0 = 0.1, go = 0.4, hold1 = 0.08 } = {}) {
  t = ((t % 1) + 1) % 1;
  const back = 1 - hold0 - go - hold1;
  if (t < hold0) return 0;
  if (t < hold0 + go) return ease((t - hold0) / go);
  if (t < hold0 + go + hold1) return 1;
  return 1 - ease((t - hold0 - go - hold1) / back);
}
/** Eccentric first (lowering is slow): e.g. squat, bench press. */
export const repDown = (t) => rep(t, { hold0: 0.08, go: 0.46, hold1: 0.06 });
/** Concentric first (lifting is quicker): e.g. curl, row, hip thrust. */
export const repUp = (t) => rep(t, { hold0: 0.06, go: 0.36, hold1: 0.12 });
/** Piecewise-linear keyframe interpolation with easing between keys. */
export function keys(s, ks) {
  // ks: [[s0, value], [s1, value]...], values numbers or arrays
  if (s <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (s <= ks[i][0]) {
      const [s0, a] = ks[i - 1], [s1, b] = ks[i];
      const u = ease((s - s0) / (s1 - s0 || 1));
      return Array.isArray(a) ? lerp(a, b, u) : mix(a, b, u);
    }
  }
  return ks[ks.length - 1][1];
}
export const wave = (t, k = 1, ph = 0) => Math.sin(2 * Math.PI * (t * k + ph));

// ---------- body ----------
export const DIM = {
  thigh: 0.42, shin: 0.41, ankleH: 0.07, hipW: 0.085, hipDrop: 0.03,
  lumbarBase: 0.04, lumbar: 0.2, thoracic: 0.28, shY: 0.24, shW: 0.165,
  uarm: 0.28, farm: 0.245, grip: 0.055, neck: 0.07,
};
// The realistic figure (style=real, real/body.json) has her own proportions:
// the engine plans the poses with them, so hands and feet land where her
// hands and feet are.
if (typeof location !== "undefined" && new URLSearchParams(location.search).get("style") === "real") {
  Object.assign(DIM, { thigh: 0.39, shin: 0.44, ankleH: 0.071, hipW: 0.097, lumbar: 0.13, thoracic: 0.35, shY: 0.263, shW: 0.168, uarm: 0.251, farm: 0.232, grip: 0.07 });
}
// Body build: "3d" = the shaded mannequin, "line" = a slimmer, smoother figure
// for the outline drawings (muscle shapes barely bulge, so the contour stays
// one clean line).
let SHAPE = "3d";
export function setShape(s) { SHAPE = s; }
export const STAND = DIM.thigh + DIM.shin + DIM.ankleH + DIM.hipDrop; // pelvis-centre height standing
export const ARM = DIM.uarm + DIM.farm + DIM.grip;
export const LEG = DIM.thigh + DIM.shin;
export const SIDES = ["L", "R"];
export const sg = (side) => (side === "L" ? 1 : -1);

// Foot geometry in foot frame (f = toes, u = from sole up to ankle)
const FOOT = { heel: [-0.055, -0.062], ball: [0.14, -0.062], toe: [0.195, -0.05] };

function twoBone(a, t, l1, l2, pole) {
  let d = sub(t, a);
  let dist = len(d);
  const u = dist > 1e-6 ? mul(d, 1 / dist) : [0, -1, 0];
  const maxL = l1 + l2 - 1e-4, minL = Math.abs(l1 - l2) + 0.02;
  let dd = clamp(dist, minL, maxL);
  let v = sub(pole, mul(u, dot(pole, u)));
  if (len(v) < 1e-6) v = perp(u);
  v = norm(v);
  const along = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const mid = add(a, add(mul(u, along), mul(v, h)));
  const end = add(mid, mul(norm(sub(add(a, mul(u, dd)), mid)), l2));
  return { mid, end, bendDir: v, reached: dist <= maxL + 1e-3 };
}

export class Body {
  constructor() {
    this.trunk({ pos: [0, STAND, 0] });
    this.limb = {};
    // optional hand/foot detail for the realistic figure (style=real):
    //   fingers[side] = { curl: 0..1 (fist) | curls: [thumb, index, middle, ring, little],
    //                     spread: 0..1, thumb: 0..1 (thumb across the palm) }
    //   toes[side] = { curl: -1 (lifted) .. 1 (curled), big: same for the big toe only, spread: 0..1 }
    this.fingers = {};
    this.palmExact = {}; // side → true: the palm faces exactly the given direction (real style)
    this.toes = {};
  }
  /** Pelvis position/orientation + spine/neck bending (degrees). flex>0 bends forward. */
  trunk({ pos, yaw = 0, pitch = 0, roll = 0, lumbar = [0, 0, 0], thoracic = [0, 0, 0], neck = [0, 0, 0], scapL = [0, 0], scapR = [0, 0] }) {
    const R0 = mm(mm(ry(yaw), rz(-pitch)), rx(roll));
    const R1 = mm(mm(mm(R0, rz(-lumbar[0])), rx(lumbar[1])), ry(lumbar[2]));
    const R2 = mm(mm(mm(R1, rz(-thoracic[0])), rx(thoracic[1])), ry(thoracic[2]));
    const R3 = mm(mm(mm(R2, rz(-neck[0])), rx(neck[1])), ry(neck[2]));
    const o1 = add(pos, mv(R0, [0, DIM.lumbarBase, 0]));
    const o2 = add(o1, mv(R1, [0, DIM.lumbar, 0]));
    const o3 = add(o2, mv(R2, [0, DIM.thoracic, 0]));
    this.F = {
      pelvis: { o: pos, R: R0 },
      lumbar: { o: o1, R: R1 },
      thorax: { o: o2, R: R2 },
      head: { o: o3, R: R3 },
    };
    this.scap = { L: scapL, R: scapR };
    return this;
  }
  pt(frame, v) { const F = this.F[frame]; return add(F.o, mv(F.R, v)); }
  dir(frame, v) { return mv(this.F[frame].R, v); }
  get fwd() { return this.dir("pelvis", [1, 0, 0]); }
  get up() { return this.dir("pelvis", [0, 1, 0]); }
  get left() { return this.dir("pelvis", [0, 0, 1]); }
  hip(side) { return this.pt("pelvis", [0, -DIM.hipDrop, sg(side) * DIM.hipW]); }
  shoulder(side) {
    const [elev, prot] = this.scap[side];
    return this.pt("thorax", [prot * 0.8, DIM.shY + elev, sg(side) * (DIM.shW - Math.max(0, prot) * 0.35 + Math.max(0, -prot) * 0.1)]);
  }
  neckBase() { return this.F.head.o; }
  headCenter() { return this.pt("head", [0.015, DIM.neck + 0.085, 0]); }
  /** Point on the chest surface (front of ribcage), y along the thorax. */
  chest(y = 0.17, z = 0) { return this.pt("thorax", [0.135, y, z]); }

  /** Leg via IK: ankle target, knee pole direction, foot orientation. */
  leg(side, ankle, pole, foot = null) {
    const hip = this.hip(side);
    const r = twoBone(hip, ankle, DIM.thigh, DIM.shin, pole);
    let f, u;
    if (foot) { f = foot.f; u = foot.u; } else {
      const shinDir = norm(sub(r.end, r.mid));
      u = mul(shinDir, -1);
      f = frameYX(u, r.bendDir)[0];
    }
    this.limb["leg" + side] = { a: hip, m: r.mid, e: r.end, bend: r.bendDir, f, u };
    return this;
  }
  /** Leg by direction: thigh direction + knee bend toward `back` (degrees). */
  legFK(side, thighDir, knee, back, foot = null, footPitch = 0) {
    const hip = this.hip(side);
    const d = norm(thighDir);
    const kneeP = add(hip, mul(d, DIM.thigh));
    const b = frameYX(d, back)[0];
    const sd = add(mul(d, Math.cos(rad(knee))), mul(b, Math.sin(rad(knee))));
    const ankle = add(kneeP, mul(sd, DIM.shin));
    const pole = mul(b, -1);
    if (!foot) {
      // neutral ankle (+ optional pitch = pointing the toes)
      const u = mul(sd, -1);
      let f = frameYX(u, pole)[0];
      if (footPitch) { const ax = cross(f, u); f = rotv(f, ax, -footPitch); }
      foot = { f, u: norm(cross(cross(f, u), f)) };
      foot.u = mul(foot.u, dot(foot.u, u) < 0 ? -1 : 1);
    }
    return this.leg(side, ankle, pole, foot);
  }
  /** Plant a foot: anchor ('ball' | 'heel' | 'flat') at pos, toes along dir. pitch>0 lifts the heel. */
  foot(anchor, pos, dir, pitch = 0, up = [0, 1, 0]) {
    let f = norm(sub(dir, mul(up, dot(dir, up))));
    let u = norm(up);
    if (pitch) {
      const c = Math.cos(rad(pitch)), s = Math.sin(rad(pitch));
      const f2 = sub(mul(f, c), mul(u, s));
      const u2 = add(mul(u, c), mul(f, s));
      f = f2; u = u2;
    }
    const o = anchor === "heel" ? FOOT.heel : anchor === "ball" ? FOOT.ball : [0.045, FOOT.ball[1]];
    const ankle = sub(pos, add(mul(f, o[0]), mul(u, o[1])));
    return { ankle, f, u };
  }
  /** Convenience: plant foot and solve leg. */
  stand(side, pos, dir = null, pole = null, pitch = 0, anchor = "flat", up = [0, 1, 0]) {
    dir = dir || this.fwd;
    const ft = this.foot(anchor, pos, dir, pitch, up);
    const p = pole || add(norm(sub(dir, mul(up, dot(dir, up)))), mul(this.left, sg(side) * 0.25));
    return this.leg(side, ft.ankle, p, ft);
  }

  /** Arm via IK: hand (grip centre) target + elbow pole direction. */
  arm(side, grip, pole, palm = null) {
    const sh = this.shoulder(side);
    const r = twoBone(sh, grip, DIM.uarm, DIM.farm + DIM.grip, pole);
    this.limb["arm" + side] = { a: sh, m: r.mid, e: r.end, bend: r.bendDir, palm };
    return this;
  }
  /** Arm with a bendable wrist: IK to the wrist, hand points along handDir. */
  armW(side, wrist, pole, handDir, palm = null) {
    const sh = this.shoulder(side);
    const r = twoBone(sh, wrist, DIM.uarm, DIM.farm, pole);
    const hd = norm(handDir);
    this.limb["arm" + side] = { a: sh, m: r.mid, w: r.end, e: add(r.end, mul(hd, DIM.grip)), bend: r.bendDir, palm };
    return this;
  }
  /** Arm by direction: upper-arm direction, elbow angle, forearm bends toward `toward`. */
  armFK(side, upperDir, elbow, toward, palm = null) {
    const sh = this.shoulder(side);
    const d = norm(upperDir);
    const el = add(sh, mul(d, DIM.uarm));
    const b = frameYX(d, toward)[0];
    const fd = add(mul(d, Math.cos(rad(elbow))), mul(b, Math.sin(rad(elbow))));
    const grip = add(el, mul(fd, DIM.farm + DIM.grip));
    return this.arm(side, grip, mul(b, -1), palm);
  }
  /** Relaxed hanging arm. */
  hang(side, fwdAmt = 0.03, out = 0.03, bendDeg = 8) {
    const down = mul(this.up, -1);
    const d = norm(add(add(down, mul(this.fwd, fwdAmt * 2)), mul(this.left, sg(side) * out * 2)));
    return this.armFK(side, d, bendDeg, this.fwd);
  }
  get(side, part) { return this.limb[part + side]; }
  wrist(side) { const l = this.limb["arm" + side]; return l.w || sub(l.e, mul(norm(sub(l.e, l.m)), DIM.grip)); }
  hand(side) { return this.limb["arm" + side].e; }
  ankle(side) { return this.limb["leg" + side].e; }
  knee(side) { return this.limb["leg" + side].m; }
  elbow(side) { return this.limb["arm" + side].m; }
  toe(side) { const l = this.limb["leg" + side]; return add(l.e, add(mul(l.f, FOOT.toe[0]), mul(l.u, FOOT.toe[1]))); }
  heel(side) { const l = this.limb["leg" + side]; return add(l.e, add(mul(l.f, FOOT.heel[0]), mul(l.u, FOOT.heel[1]))); }
  ball(side) { const l = this.limb["leg" + side]; return add(l.e, add(mul(l.f, FOOT.ball[0]), mul(l.u, FOOT.ball[1]))); }

  /** Lowest point of the body (for keeping things on the floor). */
  footLow() {
    let y = Infinity;
    for (const s of SIDES) for (const p of [this.toe(s), this.heel(s), this.ball(s)]) y = Math.min(y, p[1]);
    return y;
  }

  // ---------- geometry ----------
  prims(hl) {
    const P = [];
    const M = (id) => (hl[id] ? hl[id] : "skin");
    // g = body part: the line style draws an outline where two parts overlap
    // with a gap in depth, never where they grow into each other.
    let G = "torso";
    const ell = (c, R, r, m = "skin") => P.push({ k: "ell", c, R, r, m, fit: 1, g: G });
    const cyl = (a, b, r1, r2, m = "skin") => P.push({ k: "cyl", a, b, r1, r2, m, fit: 1, g: G });
    const F = this.F;
    const fr = (name, c, r, m, Radj) => ell(this.pt(name, c), Radj ? mm(F[name].R, Radj) : F[name].R, r, m);

    if (SHAPE === "line") { this.primsLine(P, M, ell, cyl, fr, hl, (g) => (G = g)); return P; }
    // pelvis
    fr("pelvis", [0, 0, 0], [0.1, 0.11, 0.165], "skin");
    for (const s of SIDES) {
      fr("pelvis", [-0.072, -0.045, sg(s) * 0.074], [0.07, 0.09, 0.077], M("glutes"));
      fr("pelvis", [-0.01, 0.005, sg(s) * 0.125], [0.05, 0.065, 0.045], M("abductors"));
      fr("pelvis", [0.065, -0.035, sg(s) * 0.075], [0.035, 0.06, 0.04], M("hip_flexors"));
    }
    // waist
    fr("lumbar", [0, 0.1, 0], [0.088, 0.13, 0.122], "skin");
    fr("lumbar", [0.066, 0.095, 0], [0.032, 0.11, 0.074], M("abs"));
    for (const s of SIDES) {
      fr("lumbar", [0.015, 0.09, sg(s) * 0.098], [0.05, 0.09, 0.032], M("obliques"));
      fr("lumbar", [-0.058, 0.085, sg(s) * 0.032], [0.034, 0.1, 0.034], M("lower_back"));
    }
    // chest
    fr("thorax", [-0.005, 0.15, 0], [0.1, 0.155, 0.138], "skin");
    fr("thorax", [-0.005, 0.228, 0], [0.085, 0.06, 0.168], "skin");
    fr("thorax", [-0.078, 0.165, 0], [0.04, 0.085, 0.1], M("upper_back"));
    fr("thorax", [-0.04, 0.262, 0], [0.048, 0.046, 0.118], M("traps"));
    for (const s of SIDES) {
      fr("thorax", [0.07, 0.152, sg(s) * 0.064], [0.05, 0.056, 0.06], M("chest"));
      fr("thorax", [-0.04, 0.125, sg(s) * 0.1], [0.055, 0.11, 0.055], M("lats"));
    }
    // neck + head
    cyl(this.pt("head", [0, -0.02, 0]), this.pt("head", [0.01, 0.1, 0]), 0.045, 0.04, "skin");
    G = "head";
    fr("head", [0.015, DIM.neck + 0.085, 0], [0.093, 0.113, 0.082], "skin");
    fr("head", [0.1, DIM.neck + 0.075, 0], [0.02, 0.026, 0.015], "skin");
    fr("head", [0.045, DIM.neck + 0.03, 0], [0.058, 0.05, 0.062], "skin");
    fr("head", [-0.065, DIM.neck + 0.185, 0], [0.05, 0.048, 0.048], "hair");
    G = "torso";

    const delt = hl.shoulders_front || hl.shoulders_side || hl.shoulders_rear;
    const deltM = hl.shoulders_side || hl.shoulders_front || hl.shoulders_rear;
    for (const s of SIDES) {
      // arm
      const A = this.limb["arm" + s];
      if (A) {
        const ud = norm(sub(A.m, A.a));
        const frontU = mul(A.bend, -1);
        const RU = frameYX(ud, frontU);
        const outward = mul(this.dir("thorax", [0, 0, 1]), sg(s));
        G = "torso";
        ell(add(A.a, add(mul(outward, 0.012), mul(this.dir("thorax", [0, 1, 0]), 0.006))), frameYX(ud, frontU), [0.054, 0.06, 0.052], delt ? deltM : "skin");
        G = "uarm" + s;
        cyl(A.a, A.m, 0.041, 0.031);
        const mid = lerp(A.a, A.m, 0.5);
        ell(add(mid, mul(RU[0], 0.016)), RU, [0.026, 0.092, 0.03], M("biceps"));
        ell(add(lerp(A.a, A.m, 0.45), mul(RU[0], -0.018)), RU, [0.029, 0.1, 0.031], M("triceps"));
        ell(A.m, RU, [0.031, 0.031, 0.031]);
        const w = this.wrist(s);
        const fd = norm(sub(w, A.m));
        const RF = frameYX(fd, frontU);
        G = "farm" + s;
        ell(lerp(A.m, w, 0.32), RF, [0.034, 0.085, 0.036], M("forearms"));
        cyl(A.m, w, 0.03, 0.021);
        const hd = A.w ? norm(sub(A.e, A.w)) : fd;
        const RH = A.palm ? frameYX(hd, A.palm) : frameYX(hd, frontU);
        G = "hand" + s;
        ell(add(w, mul(hd, 0.045)), RH, [0.02, 0.05, 0.036]);
      }
      // leg
      const L = this.limb["leg" + s];
      if (L) {
        const td = norm(sub(L.m, L.a));
        const RT = frameYX(td, L.bend);
        const inward = mul(this.left, -sg(s));
        G = "thigh" + s;
        cyl(L.a, L.m, 0.078, 0.05);
        ell(add(lerp(L.a, L.m, 0.47), mul(RT[0], 0.028)), RT, [0.046, 0.165, 0.054], M("quadriceps"));
        ell(add(lerp(L.a, L.m, 0.45), mul(RT[0], -0.03)), RT, [0.045, 0.155, 0.05], M("hamstrings"));
        const inw = norm(sub(inward, mul(td, dot(inward, td))));
        ell(add(lerp(L.a, L.m, 0.3), mul(inw, 0.03)), frameYX(td, inw), [0.04, 0.12, 0.036], M("adductors"));
        ell(L.m, RT, [0.05, 0.05, 0.05]);
        const sd = norm(sub(L.e, L.m));
        const RS = frameYX(sd, L.bend);
        G = "shin" + s;
        cyl(L.m, L.e, 0.048, 0.03);
        ell(add(lerp(L.m, L.e, 0.3), mul(RS[0], -0.03)), RS, [0.043, 0.11, 0.044], M("calves"));
        ell(L.e, RS, [0.033, 0.033, 0.033]);
        const RFt = frameXY(L.f, L.u);
        G = "foot" + s;
        ell(add(L.e, add(mul(L.f, 0.068), mul(L.u, -0.038))), RFt, [0.128, 0.034, 0.043]);
      }
    }
    return P;
  }
  primsLine(P, M, ell, cyl, fr, hl, setG) {
    // Same skeleton and muscle zones as prims(), slimmer and with the muscle
    // shapes kept close to the surface, so the outline reads as one figure.
    setG("torso");
    fr("pelvis", [0, 0, 0], [0.098, 0.11, 0.152], "skin");
    for (const s of SIDES) {
      fr("pelvis", [-0.05, -0.03, sg(s) * 0.068], [0.066, 0.108, 0.072], M("glutes"));
      fr("pelvis", [-0.008, 0.0, sg(s) * 0.112], [0.05, 0.07, 0.045], M("abductors"));
      fr("pelvis", [0.056, -0.035, sg(s) * 0.072], [0.036, 0.06, 0.04], M("hip_flexors"));
    }
    fr("lumbar", [0, 0.1, 0], [0.078, 0.13, 0.106], "skin");
    fr("lumbar", [0.054, 0.095, 0], [0.03, 0.11, 0.068], M("abs"));
    for (const s of SIDES) {
      fr("lumbar", [0.012, 0.09, sg(s) * 0.084], [0.048, 0.09, 0.03], M("obliques"));
      fr("lumbar", [-0.05, 0.085, sg(s) * 0.03], [0.032, 0.1, 0.032], M("lower_back"));
    }
    fr("thorax", [-0.005, 0.15, 0], [0.092, 0.152, 0.124], "skin");
    fr("thorax", [-0.008, 0.226, 0], [0.078, 0.06, 0.152], "skin");
    fr("thorax", [-0.064, 0.165, 0], [0.032, 0.085, 0.09], M("upper_back"));
    fr("thorax", [-0.034, 0.25, 0], [0.042, 0.046, 0.1], M("traps"));
    for (const s of SIDES) {
      fr("thorax", [0.056, 0.14, sg(s) * 0.056], [0.05, 0.066, 0.056], M("chest"));
      fr("thorax", [-0.036, 0.13, sg(s) * 0.088], [0.05, 0.105, 0.045], M("lats"));
    }
    cyl(this.pt("head", [0, -0.03, 0]), this.pt("head", [0.008, 0.1, 0]), 0.038, 0.034, "skin");
    setG("head");
    fr("head", [0.015, DIM.neck + 0.088, 0], [0.088, 0.108, 0.078], "skin");
    fr("head", [0.095, DIM.neck + 0.078, 0], [0.018, 0.024, 0.014], "skin");
    fr("head", [0.042, DIM.neck + 0.035, 0], [0.056, 0.048, 0.058], "skin");
    fr("head", [-0.06, DIM.neck + 0.19, 0], [0.046, 0.044, 0.046], "hair");

    const delt = hl.shoulders_front || hl.shoulders_side || hl.shoulders_rear;
    const deltM = hl.shoulders_side || hl.shoulders_front || hl.shoulders_rear;
    for (const s of SIDES) {
      const A = this.limb["arm" + s];
      if (A) {
        const ud = norm(sub(A.m, A.a));
        const frontU = mul(A.bend, -1);
        const RU = frameYX(ud, frontU);
        const outward = mul(this.dir("thorax", [0, 0, 1]), sg(s));
        setG("torso");
        ell(add(A.a, add(mul(outward, -0.008), mul(ud, 0.016))), RU, [0.037, 0.054, 0.037], delt ? deltM : "skin");
        setG("uarm" + s);
        cyl(A.a, A.m, 0.035, 0.027);
        ell(add(lerp(A.a, A.m, 0.5), mul(RU[0], 0.009)), RU, [0.024, 0.09, 0.027], M("biceps"));
        ell(add(lerp(A.a, A.m, 0.45), mul(RU[0], -0.01)), RU, [0.026, 0.098, 0.028], M("triceps"));
        ell(A.m, RU, [0.027, 0.027, 0.027]);
        const w = this.wrist(s);
        const fd = norm(sub(w, A.m));
        const RF = frameYX(fd, frontU);
        setG("farm" + s);
        ell(lerp(A.m, w, 0.3), RF, [0.029, 0.08, 0.031], M("forearms"));
        cyl(A.m, w, 0.027, 0.019);
        const hd = A.w ? norm(sub(A.e, A.w)) : fd;
        const RH = A.palm ? frameYX(hd, A.palm) : frameYX(hd, frontU);
        setG("hand" + s);
        ell(add(w, mul(hd, 0.043)), RH, [0.018, 0.047, 0.032]);
      }
      const L = this.limb["leg" + s];
      if (L) {
        const td = norm(sub(L.m, L.a));
        const RT = frameYX(td, L.bend);
        const inward = mul(this.left, -sg(s));
        setG("thigh" + s);
        cyl(L.a, L.m, 0.08, 0.046);
        ell(add(lerp(L.a, L.m, 0.47), mul(RT[0], 0.02)), RT, [0.046, 0.17, 0.052], M("quadriceps"));
        ell(add(lerp(L.a, L.m, 0.45), mul(RT[0], -0.022)), RT, [0.045, 0.16, 0.05], M("hamstrings"));
        const inw = norm(sub(inward, mul(td, dot(inward, td))));
        ell(add(lerp(L.a, L.m, 0.3), mul(inw, 0.024)), frameYX(td, inw), [0.04, 0.12, 0.036], M("adductors"));
        ell(L.m, RT, [0.045, 0.045, 0.045]);
        const sd = norm(sub(L.e, L.m));
        const RS = frameYX(sd, L.bend);
        setG("shin" + s);
        cyl(L.m, L.e, 0.044, 0.026);
        ell(add(lerp(L.m, L.e, 0.3), mul(RS[0], -0.016)), RS, [0.038, 0.115, 0.04], M("calves"));
        ell(L.e, RS, [0.028, 0.028, 0.028]);
        const RFt = frameXY(L.f, L.u);
        setG("foot" + s);
        ell(add(L.e, add(mul(L.f, 0.066), mul(L.u, -0.04))), RFt, [0.118, 0.03, 0.038]);
      }
    }
  }

}

/** Points worth keeping in frame (camera fit). */
export function bodyFitPoints(B) {
  const pts = [B.headCenter(), B.pt("head", [0.015, DIM.neck + 0.2, 0]), B.pt("head", [-0.06, DIM.neck + 0.24, 0]), B.pt("head", [-0.11, DIM.neck + 0.19, 0]), B.F.pelvis.o, B.pt("thorax", [0, 0.15, 0])];
  for (const s of SIDES) {
    for (const p of ["arm", "leg"]) { const l = B.limb[p + s]; if (l) pts.push(l.a, l.m, l.e); }
    if (B.limb["leg" + s]) pts.push(B.toe(s), B.heel(s));
    pts.push(B.shoulder(s), B.hip(s));
  }
  return pts;
}
