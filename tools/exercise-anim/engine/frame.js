import { Body, bodyFitPoints, add, mul } from "./core.js";

export function highlightMap(ex) {
  const hl = {};
  for (const m of ex.muscles?.s || []) hl[m] = "m2";
  for (const m of ex.muscles?.p || []) hl[m] = "m1";
  return hl;
}

/** Close-up framing for small movements: hands, feet or head. */
function focusPoints(B, focus) {
  const [what, only] = focus.split(":");
  const sides = only ? [only] : ["L", "R"];
  const pts = [];
  const around = (p, r) => { for (const d of [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]]) pts.push(add(p, d)); };
  for (const s of sides) {
    if (what === "fingers") {
      // close-up: hand and wrist
      const w = B.wrist(s), e = B.hand(s), el = B.elbow(s);
      around(e, 0.08); around(w, 0.05); pts.push(add(w, mul(sub(el, w), 0.45)));
    } else if (what === "hands") {
      // the whole arm, so the movement keeps its context
      around(B.hand(s), 0.13); around(B.elbow(s), 0.06); pts.push(B.shoulder(s));
    } else if (what === "toes") {
      around(B.toe(s), 0.05); around(B.heel(s), 0.05); around(B.ankle(s), 0.06);
      pts.push(add(B.ankle(s), mul(sub(B.knee(s), B.ankle(s)), 0.35)));
    } else if (what === "feet") {
      around(B.toe(s), 0.1); around(B.heel(s), 0.08); pts.push(B.knee(s), B.hip(s));
    }
  }
  if (what === "head") { around(B.headCenter(), 0.2); for (const s of ["L", "R"]) pts.push(B.shoulder(s)); }
  if (what === "upper") { around(B.headCenter(), 0.15); for (const s of ["L", "R"]) { pts.push(B.shoulder(s), B.hip(s), B.hand(s), B.elbow(s)); } }
  return pts;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Evaluate one frame of an exercise: body + equipment primitives and fit points. */
export function computeFrame(ex, t) {
  const B = new Body();
  const eq = ex.pose(t, B) || [];
  const hl = highlightMap(ex);
  const bodyPrims = B.prims(hl);
  const fit = bodyFitPoints(B);
  for (const p of eq) {
    if (!p.fit) continue;
    if (p.k === "cyl") fit.push(p.a, p.b);
    else if (p.k === "box") {
      const h = p.s.map((v) => v / 2);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1])
        fit.push(add(p.c, add(add(mul(p.R[0], sx * h[0]), mul(p.R[1], sy * h[1])), mul(p.R[2], sz * h[2]))));
    } else fit.push(p.c);
  }
  const f2 = ex.focus ? focusPoints(B, ex.focus) : fit;
  return { prims: [...bodyPrims, ...eq], fit: f2, body: B, eq };
}
