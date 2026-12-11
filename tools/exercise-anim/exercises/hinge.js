// Deadlifts, RDLs, good mornings, swings, back extensions.
import { def, mus, feet, balanceX, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG } from "./lib.js";
import { holdLoad, hangWorld, clearOfLegs } from "./hold.js";
import { repDown, repUp, rep, keys, ease, smooth, rotv } from "../engine/core.js";
import { barbell, bench, plyoBox, cableTower, cable, box, cyl, ell, dumbbell, kettlebell, band, smithRails, plate, ropeHandle, floorMat } from "../engine/equip.js";
import { slug } from "./legs.js";

const HINGE = "glutes,hamstrings,lower_back|quadriceps,traps,forearms";

/** Conventional-style pull. s 0 = bar on floor, 1 = lockout. */
function pull(B, s, o = {}) {
  const h0 = o.h0 ?? 0.225, hTop = 0.85;
  const h = mix(h0, hTop, s);
  const lean = keys(s, [[0, o.lean0 ?? 58], [o.kneeAt ?? 0.42, o.leanK ?? 42], [1, -2]]);
  const tr = { pos: [0, 0.6, 0], pitch: lean, lumbar: [o.round ?? 0, 0, 0], neck: [-lean * 0.45, 0, 0], scapL: [0, 0.01], scapR: [0, 0.01] };
  // hip height so straight arms reach the bar
  B.trunk(tr);
  const handY = B.shoulder("L")[1] - Math.sqrt(ARM * ARM * 0.985 - ((o.grip ?? 0.25) - DIM.shW) ** 2);
  let y = 0.6 + (h - handY);
  y = Math.min(y, STAND - 0.01);
  tr.pos = [0, y, 0];
  balanceX(B, tr, (B) => B.shoulder("L"), keys(s, [[0, 0.1], [0.5, 0.07], [1, 0.03]]));
  feet(B, { x: 0.0, w: o.stance ?? 0.12, out: o.out ?? 8 });
}

const DL = [
  ["Deadlift (Barbell)", "Deadlift (stang)", {}, { aliases: ["Deadlift", "Conventional Deadlift", "Barbell Deadlift"] }],
  ["Sumo Deadlift", "Sumo deadlift", { stance: 0.34, out: 40, grip: 0.17, lean0: 40, leanK: 30 }, { muscles: mus("glutes,adductors,quadriceps|hamstrings,lower_back,traps"), cam: { az: 50, el: 8 } }],
  ["Rack Pull", "Rack pull", { h0: 0.5, lean0: 40, leanK: 40, kneeAt: 0.05 }, { rack: true }],
  ["Deadlift (Smith Machine)", "Deadlift (smithmachine)", { h0: 0.32, lean0: 52, leanK: 44, kneeAt: 0.3 }, { smith: true }],
];
for (const [title, nl, o, extra = {}] of DL) {
  def({
    id: slug(title), title, nl, group: "Rug", muscles: mus(HINGE), equipment: extra.smith ? "Smithmachine" : "Stang", cam: { az: 30, el: 8 }, dur: 3,
    ...extra,
    pose(t, B) {
      const s = repUp(t);
      pull(B, s, o);
      const P = holdLoad(B, "bb-hang", { grip: o.grip ?? 0.25 });
      const bar = P[0].a ? lerp(P[0].a, P[0].b, 0.5) : null;
      if (extra.rack) for (const k of [-1, 1]) P.push(box([0.05, 0.2, k * 0.56], [0.12, 0.4, 0.06], "frame"), cyl([0.0, 0.4, k * 0.56], [0.12, 0.4, k * 0.56], 0.02, 0.02, "steel"));
      if (extra.smith) P.push(...smithRails(0.07));
      return P;
    },
  });
}
def({
  id: "deadlift-trap-bar", title: "Deadlift (Trap bar)", nl: "Deadlift (trap bar)", group: "Rug", muscles: mus("glutes,quadriceps,hamstrings|lower_back,traps,forearms"), equipment: "Trap bar", cam: { az: 35, el: 12 }, dur: 3,
  aliases: ["Trap Bar Deadlift", "Hex Bar Deadlift"],
  pose(t, B) {
    const s = repUp(t);
    pull(B, s, { lean0: 40, leanK: 32, grip: 0.29 });
    const P = [];
    const gL = hangWorld(B, "L", { out: 0.29 - DIM.shW, clearLegs: false }), gR = hangWorld(B, "R", { out: 0.29 - DIM.shW, clearLegs: false });
    const c = [(gL[0] + gR[0]) / 2, (gL[1] + gR[1]) / 2, 0];
    for (const sd of SIDES) B.arm(sd, [c[0], c[1], sg(sd) * 0.29], [-1, 0, sg(sd) * 0.5]);
    const hx = [[-0.33, 0], [-0.18, 0.29], [0.18, 0.29], [0.33, 0], [0.18, -0.29], [-0.18, -0.29]];
    for (let i = 0; i < 6; i++) { const a = hx[i], b = hx[(i + 1) % 6]; P.push(cyl([c[0] + a[0], c[1], a[1]], [c[0] + b[0], c[1], b[1]], 0.016, 0.016, "steel")); }
    for (const sd of SIDES) {
      P.push(cyl([c[0] - 0.08, c[1], sg(sd) * 0.29], [c[0] + 0.08, c[1], sg(sd) * 0.29], 0.017, 0.017, "steel"));
      P.push(cyl([c[0], c[1], sg(sd) * 0.33], [c[0], c[1], sg(sd) * 0.7], 0.025, 0.025, "steel"));
      P.push(cyl([c[0], c[1], sg(sd) * 0.42], [c[0], c[1], sg(sd) * 0.475], 0.225, 0.225, "rubber"));
    }
    return P;
  },
});
def({
  id: "deadlift-dumbbell", title: "Deadlift (Dumbbell)", nl: "Deadlift (dumbbells)", group: "Rug", muscles: mus(HINGE), equipment: "Dumbbell", cam: { az: 30, el: 8 }, dur: 3,
  pose(t, B) {
    const s = repUp(t);
    pull(B, s, { h0: 0.07, lean0: 52, leanK: 40, grip: 0.24 });
    const P = [];
    for (const sd of SIDES) { const g = hangWorld(B, sd, { out: 0.08, clearLegs: true, margin: 0.06 }); P.push(...dumbbell(g, [1, 0, 0])); }
    return P;
  },
});
def({
  id: "deadlift-band", title: "Deadlift (Band)", nl: "Deadlift (elastiek)", group: "Rug", muscles: mus(HINGE), equipment: "Elastiek", cam: { az: 30, el: 8 }, dur: 3,
  pose(t, B) {
    const s = repUp(t);
    pull(B, s, { h0: 0.3, lean0: 52, leanK: 40, grip: 0.2 });
    const P = [];
    for (const sd of SIDES) { const g = hangWorld(B, sd, { out: 0.04, clearLegs: true, margin: 0.03 }); P.push(band(add(B.ball(sd), [0, 0.01, 0]), g), cyl(add(g, [0, 0, -0.05]), add(g, [0, 0, 0.05]), 0.018, 0.018, "iron")); }
    return P;
  },
});

/** Romanian-style hinge: s 0 standing, 1 bottom. */
function hinge(B, s, o = {}) {
  const lean = mix(o.lean0 ?? 0, o.lean1 ?? 74, s);
  const y = mix(STAND - 0.012, STAND - (o.drop ?? 0.075), s);
  const tr = { pos: [0, y, o.z ?? 0], pitch: lean, lumbar: [0, 0, 0], thoracic: [0, 0, 0], neck: [-lean * (o.neckK ?? 0.5), 0, 0] };
  balanceX(B, tr, o.balance || ((B) => lerp(B.F.pelvis.o, B.shoulder("L"), 0.8)), o.target ?? 0.05);
}
const RDL = [
  ["Romanian Deadlift (Barbell)", "Roemeense deadlift (stang)", "bb-hang", {}, { aliases: ["Romanian Deadlift", "Barbell RDL", "RDL"] }],
  ["Romanian Deadlift (Dumbbell)", "Roemeense deadlift (dumbbells)", "db-front", {}, { aliases: ["Dumbbell RDL", "Dumbbell Romanian Deadlift"] }],
  ["Straight Leg Deadlift", "Stiff-leg deadlift", "bb-hang", { lean1: 84, drop: 0.03 }, { aliases: ["Stiff Leg Deadlift", "Stiff-Leg Deadlift"] }],
  ["Smith Machine Romanian Deadlift", "Roemeense deadlift (smithmachine)", "bb-hang", { target: 0.07 }, { aliases: ["Smith Machine RDL"], smith: true }],
];
for (const [title, nl, load, o, extra = {}] of RDL) {
  def({
    id: slug(title), title, nl, group: "Hamstrings", muscles: mus("hamstrings,glutes|lower_back,forearms"), equipment: extra.smith ? "Smithmachine" : load === "bb-hang" ? "Stang" : "Dumbbell", cam: { az: 30, el: 8 }, dur: 3,
    ...extra,
    pose(t, B) {
      const s = repDown(t);
      hinge(B, s, o);
      feet(B, { x: 0.03, w: 0.12, out: 6 });
      const P = holdLoad(B, load, { grip: 0.24 });
      if (extra.smith) P.push(...smithRails(0.12));
      return P;
    },
  });
}

function singleLegRDL(B, s, load) {
  const lean = mix(2, 82, s);
  const y = mix(STAND - 0.012, STAND - 0.09, s);
  const tr = { pos: [0, y, 0.07], pitch: lean, neck: [-lean * 0.5, 0, 0], roll: 0 };
  balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.45), 0.05);
  B.stand("L", [0.05, 0, 0.1], toeDir("L", 5), [1, 0, 0.1]);
  const back = norm(mul(B.up, -1));
  const a = mix(0, 1, s);
  const thigh = norm(lerp([0.02, -1, -0.05], add(back, [0, -0.08, -0.05]), a));
  B.legFK("R", thigh, mix(15, 8, s), [-1, 0.2, 0], null, mix(0, -10, s));
  if (load === "db") { const P = []; for (const sd of SIDES) { const g = hangWorld(B, sd, { out: 0.03, margin: 0.06 }); P.push(...dumbbell(g, [0, 0, 1], { head: 0.05, w: 0.07 })); } return P; }
  return holdLoad(B, "bb-hang", { grip: 0.24 });
}
def({ id: "single-leg-romanian-deadlift-barbell", title: "Single Leg Romanian Deadlift (Barbell)", nl: "Single-leg RDL (stang)", group: "Hamstrings", muscles: mus("hamstrings,glutes|lower_back,abductors"), equipment: "Stang", cam: { az: 25, el: 8 }, dur: 3.2, pose: (t, B) => singleLegRDL(B, repDown(t), "bb") });
def({ id: "single-leg-romanian-deadlift-dumbbell", title: "Single Leg Romanian Deadlift (Dumbbell)", nl: "Single-leg RDL (dumbbells)", group: "Hamstrings", muscles: mus("hamstrings,glutes|lower_back,abductors"), equipment: "Dumbbell", cam: { az: 25, el: 8 }, dur: 3.2, aliases: ["Single-leg RDL", "Single Leg RDL"], pose: (t, B) => singleLegRDL(B, repDown(t), "db") });

def({
  id: "good-morning-barbell", title: "Good Morning (Barbell)", nl: "Good morning (stang)", group: "Hamstrings", muscles: mus("hamstrings,lower_back|glutes"), equipment: "Stang", cam: { az: 30, el: 8 }, dur: 3, aliases: ["Good Morning"],
  pose(t, B) {
    const s = repDown(t);
    hinge(B, s, { lean1: 76, drop: 0.08, balance: (B) => lerp(B.F.pelvis.o, B.pt("thorax", [-0.1, 0.25, 0]), 0.5), target: 0.04, neckK: 0.6 });
    feet(B, { x: 0.03, w: 0.14, out: 8 });
    return holdLoad(B, "bb-back");
  },
});

function swing(B, t, o = {}) {
  const hg = keys(t, [[0, 0], [0.12, 0.1], [0.45, 1], [0.52, 1], [0.82, 0], [1, 0]]);
  const lean = mix(-3, 58, hg);
  const y = mix(STAND - 0.01, 0.76, hg);
  const tr = { pos: [0, y, 0], pitch: lean, neck: [-lean * 0.55, 0, 0] };
  balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.55), 0.02);
  feet(B, { x: 0.02, w: 0.2, out: 16 });
  const a = keys(t, [[0, o.top ?? 88], [0.12, 70], [0.4, -22], [0.5, -30], [0.62, -10], [0.82, o.top ?? 88], [1, o.top ?? 88]]);
  const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
  const d = [Math.sin(rad(a)), -Math.cos(rad(a)), 0];
  const h = add(sh, mul(d, ARM * 0.97));
  for (const sd of SIDES) B.arm(sd, add(h, [0, 0, sg(sd) * 0.035]), [-d[1], d[0], sg(sd) * 0.8]);
  return kettlebell(h, mul(d, -1), [0, 0, 1]);
}
def({ id: "kettlebell-swing", title: "Kettlebell Swing", nl: "Kettlebell swing", group: "Billen", muscles: mus("glutes,hamstrings|lower_back,shoulders_front,abs"), equipment: "Kettlebell", cam: { az: 25, el: 8 }, dur: 2, pose: (t, B) => swing(B, t) });

def({
  id: "cable-pull-through", title: "Cable Pull Through", nl: "Cable pull-through", group: "Billen", muscles: mus("glutes,hamstrings|lower_back"), equipment: "Kabel", cam: { az: 30, el: 8 }, dur: 3,
  aliases: ["Cable Pullthrough", "Cable Pull-Through"],
  pose(t, B) {
    const s = 1 - repUp(t); // 1 = hinged, 0 = standing tall
    const lean = mix(4, 70, s);
    const tr = { pos: [0, mix(STAND - 0.015, STAND - 0.11, s), 0], pitch: lean, neck: [-lean * 0.5, 0, 0] };
    balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.55), 0.06);
    feet(B, { x: 0.05, w: 0.2, out: 15 });
    const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
    const a = mix(8, -28, s);
    const d = [Math.sin(rad(a)), -Math.cos(rad(a)), 0];
    let h = add(sh, mul(d, ARM * 0.95));
    for (const sd of SIDES) B.arm(sd, add(h, [0, 0, sg(sd) * 0.04]), [-1, 0, sg(sd) * 0.6]);
    const tw = cableTower([-1.25, 0, 0], 0.22, [1, 0, 0]);
    return [...tw.prims, cable(tw.pulley, h), ...ropeHandle(h, norm(sub(h, tw.pulley)).map((v) => v), [0, 0, 1], 0.05).slice(0, 2)];
  },
});

// ---------- back extensions ----------
function backExt(B, t, load, extra = {}) {
  const s = repUp(t);
  // trunk direction: bottom hangs down (pitch ~140), top in line with legs (pitch 45)
  const ang = 45;
  const hip = [0.12, 0.9, 0];
  const legDir = [-Math.cos(rad(ang)), -Math.sin(rad(ang)), 0];
  const pitch = mix(150, extra.glute ? 58 : 47, s);
  B.trunk({ pos: add(hip, [0, 0.0, 0]), pitch, lumbar: [mix(extra.glute ? 14 : 8, extra.glute ? 12 : -4, s), 0, 0], thoracic: [mix(6, extra.glute ? 10 : 0, s), 0, 0], neck: [mix(-30, extra.glute ? 10 : -10, s), 0, 0] });
  for (const sd of SIDES) {
    const ank = add(B.hip(sd), mul(norm(add(legDir, [0, 0, sg(sd) * (extra.glute ? 0.12 : 0.03)])), LEG * 0.99));
    B.leg(sd, ank, [0.7, -0.7, sg(sd) * (extra.glute ? 0.8 : 0.1)], { f: norm([0.7, -0.6, sg(sd) * (extra.glute ? 0.5 : 0.1)]), u: norm([0.7, 0.7, 0]) });
  }
  const P = holdLoad(B, load);
  const padC = add(hip, [0.13, -0.06, 0]);
  const R = [norm([Math.sin(rad(ang)), -Math.cos(rad(ang)), 0]).map((v) => -v), norm([Math.cos(rad(ang)), Math.sin(rad(ang)), 0]), [0, 0, 1]];
  P.push({ k: "box", c: padC, R: [[R[0][0], R[0][1], 0], R[1], [0, 0, -1]], s: [0.09, 0.32, 0.44], m: "pad", rr: 0.035, fit: 1 });
  const foot = add(hip, mul(legDir, LEG + 0.07));
  P.push({ k: "box", c: foot, R: [[R[0][0], R[0][1], 0], R[1], [0, 0, -1]], s: [0.03, 0.34, 0.5], m: "frame", rr: 0.01, fit: 0 });
  P.push(cyl(add(foot, [0.18, 0.05, -0.25]), add(foot, [0.18, 0.05, 0.25]), 0.04, 0.04, "pad"));
  P.push(cyl(add(padC, [-0.05, -0.12, 0]), [foot[0] + 0.1, foot[1] - 0.2, 0], 0.035, 0.035, "frame"), cyl(add(padC, [-0.04, -0.15, 0]), [padC[0] + 0.05, 0.02, 0], 0.035, 0.035, "frame"), box([0.0, 0.02, 0], [1.1, 0.04, 0.5], "frame"));
  return P;
}
def({ id: "back-extension-hyperextension", title: "Back Extension (Hyperextension)", nl: "Back extension (hyperextension)", group: "Onderrug", muscles: mus("lower_back,glutes|hamstrings"), equipment: "Hyperextension-bank", cam: { az: 25, el: 8 }, aliases: ["Back Extension", "Hyperextension", "45 Degree Hyperextension"], pose: (t, B) => backExt(B, t, "bw-chest") });
def({ id: "back-extension-weighted-hyperextension", title: "Back Extension (Weighted Hyperextension)", nl: "Back extension met gewicht", group: "Onderrug", muscles: mus("lower_back,glutes|hamstrings"), equipment: "Halterschijf", cam: { az: 25, el: 8 }, aliases: ["Barbell 45degree Hyperextension", "Dumbbell 45 Degree Hyperextension", "Weighted Back Extension"], pose: (t, B) => backExt(B, t, "plate-chest") });
def({ id: "glute-focused-back-extension", title: "Glute Focused Back Extension", nl: "Back extension (billen-focus)", group: "Billen", muscles: mus("glutes|hamstrings,lower_back"), equipment: "Hyperextension-bank", cam: { az: 25, el: 8 }, aliases: ["Glute Back Extension", "Glute Hyperextension"], pose: (t, B) => backExt(B, t, "bw-chest", { glute: true }) });

def({
  id: "back-extension-machine", title: "Back Extension (Machine)", nl: "Back extension (machine)", group: "Onderrug", muscles: mus("lower_back|glutes,hamstrings"), equipment: "Machine", cam: { az: 25, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    const lean = mix(42, -12, s);
    B.trunk({ pos: [0, 0.6, 0], pitch: lean, lumbar: [mix(8, -4, s), 0, 0], neck: [-lean * 0.3, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.5, 0.1, sg(sd) * 0.12], toeDir(sd, 6), [1, 0.4, 0]);
    const P = holdLoad(B, "bw-chest");
    const pad = B.pt("thorax", [-0.17, 0.17, 0]);
    P.push(cyl(add(pad, [0, 0, -0.18]), add(pad, [0, 0, 0.18]), 0.06, 0.06, "pad"), cyl(pad, [-0.3, 0.6, 0], 0.03, 0.03, "frame"));
    P.push(box([0.02, 0.47, 0], [0.42, 0.08, 0.38], "pad"), box([0.55, 0.06, 0], [0.4, 0.06, 0.45], "frame"), box([-0.3, 0.3, 0], [0.12, 0.6, 0.3], "machine"), cyl([0.0, 0, 0], [0.0, 0.43, 0], 0.04, 0.04, "frame"));
    return P;
  },
});

def({
  id: "reverse-hyperextension", title: "Reverse Hyperextension", nl: "Reverse hyperextension", group: "Billen", muscles: mus("glutes,lower_back|hamstrings"), equipment: "Machine", cam: { az: 22, el: 10 },
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0.02, 1.0, 0], pitch: 90, lumbar: [0, 0, 0], neck: [-28, 0, 0] });
    const a = mix(8, 95, s);
    for (const sd of SIDES) B.legFK(sd, [-Math.sin(rad(a)), -Math.cos(rad(a)), sg(sd) * 0.05], mix(20, 4, s), [-Math.cos(rad(a)), Math.sin(rad(a)), 0], null, 25);
    for (const sd of SIDES) B.arm(sd, [0.68, 0.86, sg(sd) * 0.24], [-0.3, 0.2, sg(sd)]);
    return [box([0.32, 0.88, 0], [0.62, 0.1, 0.4], "pad", undefined, 0.03, 1), cyl([0.32, 0, 0], [0.32, 0.83, 0], 0.045, 0.045, "frame"), cyl([0.68, 0.86, -0.3], [0.68, 0.86, 0.3], 0.02, 0.02, "steel"), box([0.3, 0.02, 0], [1.2, 0.04, 0.6], "frame")];
  },
});

def({
  id: "glute-ham-raise", title: "Glute Ham Raise", nl: "Glute ham raise", group: "Hamstrings", muscles: mus("hamstrings|glutes,calves,lower_back"), equipment: "GHD", cam: { az: 22, el: 8 },
  pose(t, B) {
    const s = repUp(t);
    const knee = mix(4, 88, s);
    const kneeP = [0, 0.95, 0];
    // shins horizontal backward from the knee pad, feet locked
    const thighDir = [Math.cos(rad(knee)) * 1, Math.sin(rad(knee)), 0];
    const hip = add(kneeP, mul(thighDir, DIM.thigh));
    const up = thighDir;
    B.trunk({ pos: add(hip, mul(up, DIM.hipDrop)), pitch: 90 - knee, neck: [-20 + 20 * s, 0, 0] });
    for (const sd of SIDES) B.leg(sd, add(add(kneeP, [-DIM.shin, 0.0, sg(sd) * 0.1]), [0, 0, 0]), [0, -1, 0], { f: [0, -1, 0], u: [1, 0, 0] });
    const P = holdLoad(B, "bw-chest");
    P.push(ell(add(kneeP, [0.05, -0.07, 0]), [0.12, 0.08, 0.22], "pad"), box([-0.42, 0.9, 0], [0.06, 0.26, 0.4], "frame"), cyl([-0.36, 1.02, -0.2], [-0.36, 1.02, 0.2], 0.04, 0.04, "pad"), cyl([-0.2, 0.0, 0], [-0.2, 0.86, 0], 0.045, 0.045, "frame"), box([-0.1, 0.02, 0], [1.2, 0.04, 0.6], "frame"));
    return P;
  },
});

def({
  id: "nordic-hamstrings-curls", title: "Nordic Hamstrings Curls", nl: "Nordic hamstring curl", group: "Hamstrings", muscles: mus("hamstrings|glutes,calves"), equipment: "Lichaamsgewicht", cam: { az: 22, el: 8 }, dur: 3.4,
  aliases: ["Nordic Curl", "Nordic Hamstring Curl"],
  pose(t, B) {
    const s = rep(t, { hold0: 0.06, go: 0.55, hold1: 0.06 });
    const ang = mix(0, 66, s); // forward lean of the knee→head line from vertical
    const kneeP = [0, 0.08, 0];
    const d = [Math.sin(rad(ang)), Math.cos(rad(ang)), 0];
    const hip = add(kneeP, mul(d, DIM.thigh));
    B.trunk({ pos: add(hip, mul(d, DIM.hipDrop)), pitch: ang, neck: [-ang * 0.3, 0, 0] });
    for (const sd of SIDES) B.leg(sd, [-DIM.shin, 0.06, sg(sd) * 0.1], [0, -1, 0], { f: [0, -1, 0], u: [1, 0, 0].map((v) => v) });
    const catchA = smooth(0.6, 1, s);
    for (const sd of SIDES) {
      const ready = B.pt("thorax", [0.25, 0.2, sg(sd) * 0.18]);
      const floor = add(B.shoulder(sd), [0.12, 0, 0]);
      floor[1] = Math.max(0.04, floor[1] - 0.5);
      B.arm(sd, lerp(ready, floor, catchA), [-0.3, 0.2, sg(sd)]);
    }
    return [...floorMat([0, 0, 0], 1.4, 0.6), cyl([-0.38, 0.1, -0.2], [-0.38, 0.1, 0.2], 0.05, 0.05, "pad")];
  },
});

def({
  id: "superman", title: "Superman", nl: "Superman", group: "Onderrug", muscles: mus("lower_back,glutes|upper_back,hamstrings"), equipment: "Lichaamsgewicht", cam: { az: 28, el: 16 },
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, 0.11, 0], pitch: 90 - mix(0, 6, s), lumbar: [-mix(0, 12, s), 0, 0], thoracic: [-mix(0, 10, s), 0, 0], neck: [-mix(10, 22, s), 0, 0] });
    for (const sd of SIDES) B.legFK(sd, [-1, mix(-0.12, 0.25, s), sg(sd) * 0.08], 2, [0, 1, 0], null, 60);
    for (const sd of SIDES) B.armFK(sd, norm([1, mix(-0.12, 0.38, s), sg(sd) * 0.25]), 2, [0, 1, 0]);
    return floorMat([0.1, 0, 0], 2.1, 0.7);
  },
});
