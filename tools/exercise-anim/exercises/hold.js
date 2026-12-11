// What the hands are holding while the lower body moves.
import { add, sub, mul, norm, len, dot, lerp, mix, rad, sg, SIDES, ARM, DIM, gripBar } from "./lib.js";
import { barbell, dumbbell, kettlebell, plate, band, smithRails, cyl, ell } from "../engine/equip.js";

/** Arm hanging straight down in WORLD vertical from the shoulder (e.g. RDL), clearing the legs. */
export function hangWorld(B, side, { out = 0.06, fwd = 0, bend = 3, clearLegs = true, margin = 0.02 } = {}) {
  const sh = B.shoulder(side);
  const dz = sg(side) * out;
  const vy = Math.sqrt(Math.max(0, ARM * ARM * 0.985 - dz * dz - fwd * fwd));
  let g = [sh[0] + fwd, sh[1] - vy, sh[2] + dz];
  if (clearLegs) g = clearOfLegs(B, g, side, margin);
  if (g[1] < 0.03) g[1] = 0.03;
  B.arm(side, g, add(mul(B.fwd, -1), [0, 0, sg(side) * 0.6]));
  return g;
}

/** Push a point forward so it doesn't sink into the thigh/shin in front of it. */
export function clearOfLegs(B, p, side, margin = 0.07) {
  let x = p[0];
  for (const s of SIDES) {
    const L = B.limb["leg" + s];
    if (!L) continue;
    for (const [a, b, r] of [[L.a, L.m, 0.075], [L.m, L.e, 0.05]]) {
      const lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]);
      if (p[1] < lo || p[1] > hi || Math.abs(hi - lo) < 1e-3) continue;
      const u = (p[1] - a[1]) / (b[1] - a[1]);
      const lx = a[0] + (b[0] - a[0]) * u;
      if (Math.abs(p[2] - (a[2] + (b[2] - a[2]) * u)) < 0.25) x = Math.max(x, lx + r + margin);
    }
  }
  return [x, p[1], p[2]];
}

/** Configure arms + return equipment for a load type. */
export function holdLoad(B, load, o = {}) {
  const P = [];
  const T = (v) => B.pt("thorax", v);
  const TD = (v) => B.dir("thorax", v);
  const Z = TD([0, 0, 1]);
  switch (load) {
    case "bb-back":
    case "smith":
    case "machine-pads": {
      const bar = T([-0.105, 0.25, 0]);
      gripBar(B, bar, o.grip ?? 0.27, TD([-0.6, -1, 0]), Z);
      if (load === "machine-pads") {
        for (const s of SIDES) P.push(ell(T([-0.02, 0.29, sg(s) * 0.12]), [0.07, 0.04, 0.06], "pad"));
      } else P.push(...barbell(bar, Z));
      if (load === "smith") P.push(...smithRails(o.railX ?? bar[0]));
      break;
    }
    case "bb-front": {
      const bar = T([0.135, 0.262, 0]);
      for (const s of SIDES) B.arm(s, add(bar, mul(Z, sg(s) * 0.21)), TD([1, -0.05, sg(s) * 0.25]));
      P.push(...barbell(bar, Z));
      break;
    }
    case "bb-zercher": {
      for (const s of SIDES) B.arm(s, T([0.3, 0.2, sg(s) * 0.035]), TD([0.2, -1, sg(s) * 0.3]));
      const bar = add(lerp(B.elbow("L"), B.elbow("R"), 0.5), add(mul(TD([1, 0, 0]), 0.0), mul(TD([0, 1, 0]), 0.03)));
      P.push(...barbell(bar, Z));
      break;
    }
    case "bb-overhead": {
      const sh = B.shoulder("L");
      const w = o.grip ?? 0.6;
      const up = Math.sqrt(ARM * ARM * 0.985 - (w - 0.165) ** 2);
      const bar = o.bar || [lerp(B.shoulder("L"), B.shoulder("R"), 0.5)[0] + (o.barFwd ?? 0), sh[1] + up, 0];
      gripBar(B, bar, w, (s) => [-0.3, -1, sg(s) * 1], [0, 0, 1]);
      P.push(...barbell(bar, [0, 0, 1]));
      break;
    }
    case "bb-hang": {
      const w = o.grip ?? 0.24;
      const gL = hangWorld(B, "L", { out: w - DIM.shW, fwd: o.fwd ?? 0, margin: 0.018 });
      const gR = hangWorld(B, "R", { out: w - DIM.shW, fwd: o.fwd ?? 0, margin: 0.018 });
      const x = Math.max(gL[0], gR[0]);
      const c = [x, (gL[1] + gR[1]) / 2, 0];
      gripBar(B, c, w, (s) => add(mul(B.fwd, -1), [0, 0, sg(s) * 0.5]), [0, 0, 1]);
      P.push(...barbell(c, [0, 0, 1], { plate: o.plate ?? 0.225 }));
      if (o.trap) {
        for (const s of SIDES) P.push(cyl(add(c, [-0.3, 0, sg(s) * 0.29]), add(c, [0.3, 0, sg(s) * 0.29]), 0.016, 0.016, "steel"));
        P.push(cyl(add(c, [-0.3, 0, -0.29]), add(c, [-0.3, 0, 0.29]), 0.016, 0.016, "steel"), cyl(add(c, [0.3, 0, -0.29]), add(c, [0.3, 0, 0.29]), 0.016, 0.016, "steel"));
      }
      break;
    }
    case "db-side": {
      for (const s of SIDES) {
        const g = o.world ? hangWorld(B, s, { out: o.handOut ?? 0.07, clearLegs: true, margin: 0.06 }) : (B.hang(s, o.fwd ?? 0.0, o.handOut ?? 0.05, 4), B.hand(s));
        P.push(...dumbbell(g, o.across ? [0, 0, 1] : B.fwd));
      }
      break;
    }
    case "db-front": {
      // dumbbells hanging in front of the thighs (RDL)
      for (const s of SIDES) {
        const g = hangWorld(B, s, { out: 0.02, margin: 0.055 });
        P.push(...dumbbell(g, [0, 0, 1], { head: 0.05, w: 0.07 }));
      }
      break;
    }
    case "db-shoulder": {
      for (const s of SIDES) {
        B.arm(s, T([0.1, 0.31, sg(s) * 0.2]), TD([0.4, -1, sg(s) * 0.5]));
        P.push(...dumbbell(B.hand(s), TD([1, 0, 0])));
      }
      break;
    }
    case "db-goblet": {
      const c = T([0.2, 0.13, 0]);
      for (const s of SIDES) B.arm(s, T([0.18, 0.2, sg(s) * 0.05]), TD([0.1, -1, sg(s) * 0.7]));
      P.push(...dumbbell(c, TD([0, 1, 0]), { head: 0.06, w: 0.07 }));
      break;
    }
    case "kb-goblet": {
      const h = T([0.2, 0.22, 0]);
      for (const s of SIDES) B.arm(s, add(h, mul(Z, sg(s) * 0.045)), TD([0.1, -1, sg(s) * 0.7]));
      P.push(...kettlebell(h, TD([0, 1, 0]), Z));
      break;
    }
    case "kb-center":
    case "db-center": {
      const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
      const vy = Math.sqrt(ARM * ARM * 0.97 - DIM.shW ** 2);
      let h = [sh[0] + 0.04, sh[1] - vy, 0];
      h = clearOfLegs(B, h, "L", 0.06);
      for (const s of SIDES) B.arm(s, add(h, [0, 0, sg(s) * 0.035]), [-0.3, -0.2, sg(s) * 1]);
      if (load === "kb-center") P.push(...kettlebell(h, [0, 1, 0], [0, 0, 1]));
      else P.push(...dumbbell(add(h, [0, -0.12, 0]), [0, 1, 0], { head: 0.065, w: 0.08 }));
      break;
    }
    case "band-shoulders": {
      for (const s of SIDES) {
        B.arm(s, T([0.1, 0.3, sg(s) * 0.21]), TD([0.4, -1, sg(s) * 0.5]));
        P.push(band(B.ball(s), B.hand(s)));
      }
      break;
    }
    case "plate-chest": {
      const c = T([0.2, 0.17, 0]);
      for (const s of SIDES) B.arm(s, add(c, mul(Z, sg(s) * 0.11)), TD([0, -1, sg(s) * 0.8]));
      P.push(...plate(c, TD([1, 0, 0]), 0.19, 0.035));
      break;
    }
    case "db-overhead": {
      for (const s of SIDES) {
        const sh = B.shoulder(s);
        const g = add(sh, add(mul([0, 1, 0], ARM * 0.97), [0, 0, sg(s) * 0.04]));
        B.arm(s, g, [-0.2, 0, sg(s)]);
        P.push(...dumbbell(g, [0, 0, 1]));
      }
      break;
    }
    case "bw-forward": {
      const f = o.reach ?? 0;
      for (const s of SIDES) B.armFK(s, add(mul([0, -1, 0], Math.cos(rad(f))), add(mul(B.fwd, Math.sin(rad(f))), [0, 0, sg(s) * 0.12])), 6, [0, 1, 0]);
      break;
    }
    case "bw-hips": {
      for (const s of SIDES) B.arm(s, B.pt("pelvis", [0.02, 0.1, sg(s) * 0.17]), add(mul(B.fwd, -1), mul(B.left, sg(s) * 1.2)));
      break;
    }
    case "bw-chest": {
      for (const s of SIDES) B.arm(s, T([0.22, 0.17, sg(s) * 0.03]), TD([0, -1, sg(s) * 0.8]));
      break;
    }
    case "bw-head": {
      for (const s of SIDES) B.arm(s, B.pt("head", [-0.06, 0.17, sg(s) * 0.06]), add(TD([0.6, 0.1, sg(s) * 1]), [0, 0, 0]));
      break;
    }
    case "bw-hang":
    default: {
      for (const s of SIDES) B.hang(s, o.fwd ?? 0.02, o.handOut ?? 0.04, o.bend ?? 10);
    }
  }
  return P;
}

/** Balance point for a load (what should stay over mid-foot). */
export function balancePoint(load) {
  switch (load) {
    case "bb-back": case "smith": case "machine-pads": return (B) => B.pt("thorax", [-0.105, 0.25, 0]);
    case "bb-front": case "bb-zercher": return (B) => B.pt("thorax", [0.1, 0.25, 0]);
    case "bb-overhead": return (B) => B.pt("thorax", [0.02, 0.25, 0]);
    case "db-goblet": case "kb-goblet": case "plate-chest": return (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0.2, 0.2, 0]), 0.6);
    case "bw-forward": return (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0.15, 0.2, 0]), 0.5);
    default: return (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.2, 0]), 0.6);
  }
}
