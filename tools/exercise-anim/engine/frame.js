import { Body, bodyFitPoints, add, mul } from "./core.js";

export function highlightMap(ex) {
  const hl = {};
  for (const m of ex.muscles?.s || []) hl[m] = "m2";
  for (const m of ex.muscles?.p || []) hl[m] = "m1";
  return hl;
}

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
  return { prims: [...bodyPrims, ...eq], fit };
}
