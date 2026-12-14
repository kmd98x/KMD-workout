// Realistic figure (style=real): drives the MakeHuman skeleton of
// real/body.json with the poses of the engine's Body.
//
// The engine still decides every pose (trunk frames, where the hands and feet
// go, knee and elbow directions). Here we turn that into a rotation per
// MakeHuman bone and skin the mesh with it (4 bones per vertex):
//   v' = sum_i w_i * (P_i + R_i (v - head_i))
// Arms and legs are solved again with the MakeHuman bone lengths, so hands
// land on the bar and feet on the floor.
import { DIM, add, sub, mul, dot, cross, len, norm, lerp, mv, axisAngle, frameYX, frameXY, clamp } from "./core.js";

// 3x3 matrices are arrays of columns [X, Y, Z], like the engine's frames.
const tr = (F) => [[F[0][0], F[1][0], F[2][0]], [F[0][1], F[1][1], F[2][1]], [F[0][2], F[1][2], F[2][2]]];
const mmul = (A, B) => [mv(A, B[0]), mv(A, B[1]), mv(A, B[2])];
/** Rotation that turns the rest frame into the target frame. */
const align = (rest, tgt) => mmul(tgt, tr(rest));
const orth = (v, axis) => norm(sub(v, mul(axis, dot(v, axis))));

function toQ(m) {
  // m columns -> quaternion [x, y, z, w]
  const m00 = m[0][0], m11 = m[1][1], m22 = m[2][2];
  const m10 = m[0][1], m01 = m[1][0], m20 = m[0][2], m02 = m[2][0], m21 = m[1][2], m12 = m[2][1];
  const t = m00 + m11 + m22;
  let x, y, z, w;
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); w = 0.25 / s; x = (m21 - m12) * s; y = (m02 - m20) * s; z = (m10 - m01) * s; }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); w = (m21 - m12) / s; x = 0.25 * s; y = (m01 + m10) / s; z = (m02 + m20) / s; }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); w = (m02 - m20) / s; x = (m01 + m10) / s; y = 0.25 * s; z = (m12 + m21) / s; }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = 0.25 * s; }
  return [x, y, z, w];
}
function fromQ([x, y, z, w]) {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
  ];
}
function slerpM(A, B, t) {
  const a = toQ(A); let b = toQ(B);
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map((v) => -v); d = -d; }
  let q;
  if (d > 0.9995) q = a.map((v, i) => v + (b[i] - v) * t);
  else { const th = Math.acos(d), s = Math.sin(th); q = a.map((v, i) => (v * Math.sin((1 - t) * th) + b[i] * Math.sin(t * th)) / s); }
  const l = Math.hypot(...q); return fromQ(q.map((v) => v / l));
}

function twoBone(a, t, l1, l2, pole) {
  const d = sub(t, a);
  const dist = len(d);
  const u = dist > 1e-6 ? mul(d, 1 / dist) : [0, -1, 0];
  const dd = clamp(dist, Math.abs(l1 - l2) + 0.02, l1 + l2 - 1e-4);
  let v = sub(pole, mul(u, dot(pole, u)));
  if (len(v) < 1e-6) v = norm(cross(u, [0, 0, 1]));
  v = norm(v);
  const along = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const mid = add(a, add(mul(u, along), mul(v, h)));
  const end = add(mid, mul(norm(sub(add(a, mul(u, dd)), mid)), l2));
  return { mid, end, bend: v };
}

// MakeHuman ".R" is the figure's right side = engine +z = engine side "L".
const SIDE = { R: "L", L: "R" };
const FINGERS = [1, 2, 3, 4, 5];

export class Rig {
  constructor(data) {
    this.bones = data.bones;
    this.ix = Object.fromEntries(this.bones.map((b, i) => [b.name, i]));
    const H = (n) => this.bones[this.ix[n]].head;
    this.H = H;
    this.pelvisO = add(lerp(H("upperleg01.L"), H("upperleg01.R"), 0.5), [0, DIM.hipDrop, 0]);
    this.rest = {};
    for (const m of ["L", "R"]) {
      const sh = H("upperarm01." + m), el = H("lowerarm01." + m), wr = H("wrist." + m);
      const hp = H("upperleg01." + m), kn = H("lowerleg01." + m), an = H("foot." + m);
      const yU = norm(sub(el, sh)), yF = norm(sub(wr, el)), yH = norm(sub(H("finger3-1." + m), wr));
      // palm normal from the thumb side (right hand: N = thumb x fingers)
      const thumb = orth(sub(H("finger1-1." + m), wr), yH);
      const N = m === "R" ? norm(cross(thumb, yH)) : norm(cross(yH, thumb));
      const yT = norm(sub(kn, hp)), yS = norm(sub(an, kn));
      this.rest[m] = {
        upper: frameYX(yU, [-1, 0, 0]), fore: frameYX(yF, [-1, 0, 0]), hand: frameYX(yH, N), palm: N, yF,
        l1: len(sub(el, sh)), l2: len(sub(wr, el)),
        thigh: frameYX(yT, [1, 0, 0]), shin: frameYX(yS, [1, 0, 0]), foot: frameXY([1, 0, 0], [0, 1, 0]),
        t1: len(sub(kn, hp)), t2: len(sub(an, kn)),
      };
      // finger curl axes in the rest pose: curl toward the palm
      this.rest[m].curl = {};
      this.rest[m].yH = yH;
      for (const b of this.bones) {
        if (!b.name.endsWith("." + m) || !b.name.startsWith("finger")) continue;
        const d = norm(sub(b.tail, b.head));
        this.rest[m].curl[b.name] = norm(cross(d, N));
      }
      // spreading the fingers: turn each one away from the middle finger (about the palm normal)
      const fb = (f) => H(`finger${f}-1.${m}`);
      const dIdx = norm(sub(this.bones[this.ix["finger2-1." + m]].tail, fb(2)));
      this.rest[m].spreadSign = Math.sign(dot(cross(N, dIdx), sub(fb(2), fb(3)))) || 1;
      // thumb across the palm: turn about the hand's length axis toward the palm side
      const dTh = norm(sub(this.bones[this.ix["finger1-1." + m]].tail, H("finger1-1." + m)));
      this.rest[m].oppSign = Math.sign(dot(cross(yH, dTh), N)) || 1;
      // toes: curl axis (toward the sole) per toe bone
      this.rest[m].toeAxis = {};
      for (const b of this.bones) {
        if (!b.name.endsWith("." + m) || !b.name.startsWith("toe")) continue;
        const d = norm(sub(b.tail, b.head));
        this.rest[m].toeAxis[b.name] = norm(cross(d, [0, -1, 0]));
      }
    }
  }

  /** World rotation R and head position P of every bone for an engine Body. */
  pose(B, grip = { L: "relaxed", R: "relaxed" }) {
    const F = B.F, n = this.bones.length;
    const R = new Array(n), P = new Array(n);
    const RP = F.pelvis.R, RLu = F.lumbar.R, RT = F.thorax.R, RH = F.head.R;
    const trunk = {
      root: RP, "pelvis.L": RP, "pelvis.R": RP,
      spine05: slerpM(RP, RLu, 0.5), spine04: RLu, spine03: slerpM(RLu, RT, 0.5), spine02: RT, spine01: RT,
      neck01: slerpM(RT, RH, 0.33), neck02: slerpM(RT, RH, 0.67), neck03: RH, head: RH,
    };
    const limb = {};
    for (let i = 0; i < n; i++) {
      const b = this.bones[i];
      const p = b.parent;
      P[i] = p < 0 ? add(F.pelvis.o, mv(RP, sub(b.head, this.pelvisO))) : add(P[p], mv(R[p], sub(b.head, this.bones[p].head)));
      const nm = b.name;
      if (trunk[nm]) { R[i] = trunk[nm]; continue; }
      const m = nm.slice(-1), base = nm.slice(0, -2), s = SIDE[m], rs = this.rest[m];
      if (base === "upperarm01") {
        const A = B.limb["arm" + s];
        const wT = B.wrist(s);
        const ik = twoBone(P[i], wT, rs.l1, rs.l2, A.bend);
        const rU = align(rs.upper, frameYX(norm(sub(ik.mid, P[i])), ik.bend));
        const rF = align(rs.fore, frameYX(norm(sub(ik.end, ik.mid)), ik.bend));
        const hd = norm(sub(A.e, wT));
        // palm: the engine gives an axis; pick the side that twists the forearm least
        const cand = norm(A.palm || mul(A.bend, -1));
        const pred = mv(rF, rs.palm);
        const X = (B.palmExact && B.palmExact[s]) || dot(cand, pred) >= 0 ? cand : mul(cand, -1);
        const rHand = align(rs.hand, frameYX(hd, X));
        // half of the twist goes into the lower forearm (no candy-wrapper wrist)
        const ax = norm(sub(ik.end, ik.mid));
        const a = orth(pred, ax), c = orth(mv(rHand, rs.palm), ax);
        const phi = Math.atan2(dot(cross(a, c), ax), dot(a, c));
        const rF2 = mmul(axisAngle(ax, (phi * 90) / Math.PI), rF);
        limb[m] = { rU, rF, rF2, rHand };
        R[i] = rU; continue;
      }
      if (base === "upperarm02") { R[i] = limb[m].rU; continue; }
      if (base === "lowerarm01") { R[i] = limb[m].rF; continue; }
      if (base === "lowerarm02") { R[i] = limb[m].rF2; continue; }
      if (base === "wrist") { R[i] = limb[m].rHand; continue; }
      if (base.startsWith("finger")) {
        const [f, seg] = base.slice(6).split("-").map(Number);
        const fc = B.fingers && B.fingers[s];
        let curl;
        if (fc) {
          // explicit hand shape from the exercise
          const c = fc.curls ? fc.curls[f - 1] : fc.curl ?? 0.2;
          curl = (f === 1 ? [25, 40, 45] : [80, 95, 65])[seg - 1] * c * (fc.seg ? fc.seg[seg - 1] : 1);
        } else {
          const g = grip[s] || "relaxed";
          curl = f === 1
            ? { grip: [8, 30, 30], relaxed: [4, 12, 10], flat: [0, 0, 0] }[g][seg - 1]
            : { grip: [62, 78, 52], relaxed: [14, 22, 16], flat: [3, 3, 3] }[g][seg - 1];
        }
        let Rl = axisAngle(rs.curl[nm], curl);
        if (fc && seg === 1 && f > 1 && fc.spread) Rl = mmul(axisAngle(rs.palm, (f - 3 + (f >= 3 ? -0.3 : 0)) * -19 * fc.spread * rs.spreadSign), Rl);
        if (fc && seg === 1 && f === 1 && fc.thumb) Rl = mmul(axisAngle(rs.yH, 55 * fc.thumb * rs.oppSign), Rl);
        R[i] = mmul(R[p], Rl);
        continue;
      }
      if (base.startsWith("toe")) {
        const tc = B.toes && B.toes[s];
        if (!tc) { R[i] = R[p]; continue; }
        const [tn, seg] = base.slice(3).split("-").map(Number);
        const c = tn === 1 && tc.big !== undefined ? tc.big : tc.curl ?? 0;
        // flexion bends every joint; lifting mostly at the base joint
        const ang = c >= 0 ? [22, 30, 25][seg - 1] * c : [38, 6, 0][seg - 1] * c;
        let Rl = axisAngle(rs.toeAxis[nm], ang);
        if (seg === 1 && tc.spread) Rl = mmul(axisAngle([0, 1, 0], (tn - 3) * 10 * tc.spread * (m === "R" ? 1 : -1)), Rl);
        R[i] = mmul(R[p], Rl);
        continue;
      }
      if (base === "upperleg01") {
        const L = B.limb["leg" + s];
        const ik = twoBone(P[i], L.e, rs.t1, rs.t2, L.bend);
        limb["leg" + m] = {
          rT: align(rs.thigh, frameYX(norm(sub(ik.mid, P[i])), ik.bend)),
          rS: align(rs.shin, frameYX(norm(sub(ik.end, ik.mid)), ik.bend)),
          rFt: align(rs.foot, frameXY(L.f, L.u)),
        };
        R[i] = limb["leg" + m].rT; continue;
      }
      if (base === "upperleg02") { R[i] = limb["leg" + m].rT; continue; }
      if (base === "lowerleg01" || base === "lowerleg02") { R[i] = limb["leg" + m].rS; continue; }
      if (base === "foot") { R[i] = limb["leg" + m].rFt; continue; }
      R[i] = R[p]; // everything else moves with its parent
    }
    return { R, P };
  }
}

/** Skin positions in place: out = sum w (P + R (v - head)). */
export function skin(rest, skinData, bones, pose, out) {
  const { R, P } = pose;
  const nb = bones.length;
  const M = new Float32Array(nb * 12);
  for (let b = 0; b < nb; b++) {
    const r = R[b], h = bones[b].head, p = P[b];
    // columns of r: r[0], r[1], r[2]; translation = p - r*h
    const t0 = p[0] - (r[0][0] * h[0] + r[1][0] * h[1] + r[2][0] * h[2]);
    const t1 = p[1] - (r[0][1] * h[0] + r[1][1] * h[1] + r[2][1] * h[2]);
    const t2 = p[2] - (r[0][2] * h[0] + r[1][2] * h[1] + r[2][2] * h[2]);
    M.set([r[0][0], r[1][0], r[2][0], t0, r[0][1], r[1][1], r[2][1], t1, r[0][2], r[1][2], r[2][2], t2], b * 12);
  }
  const nv = rest.length / 3;
  for (let v = 0; v < nv; v++) {
    const x = rest[v * 3], y = rest[v * 3 + 1], z = rest[v * 3 + 2];
    let ox = 0, oy = 0, oz = 0;
    for (let k = 0; k < 4; k++) {
      const w = skinData[v * 8 + k * 2 + 1];
      if (!w) continue;
      const o = skinData[v * 8 + k * 2] * 12;
      ox += w * (M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3]);
      oy += w * (M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7]);
      oz += w * (M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11]);
    }
    out[v * 3] = ox; out[v * 3 + 1] = oy; out[v * 3 + 2] = oz;
  }
}
