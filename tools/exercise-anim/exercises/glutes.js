// Hip thrusts, bridges, kickbacks, abduction work.
import { def, mus, feet, balanceX, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG, cross, dot, len } from "./lib.js";
import { holdLoad } from "./hold.js";
import { repDown, repUp, rep, keys, ease, smooth, rotv, frameYX } from "../engine/core.js";
import { barbell, bench, plyoBox, cableTower, cable, box, cyl, ell, dumbbell, kettlebell, band, smithRails, plate, floorMat } from "../engine/equip.js";
import { slug } from "./legs.js";

const G = "glutes|hamstrings,quadriceps,adductors";

/** Upper back on a bench (or the floor), hips extend. s 0 = bottom, 1 = top. */
export function bridge(B, s, o = {}) {
  const floor = !!o.floor;
  const T = floor ? [-0.08, 0.105, 0] : [-0.05, 0.53, 0];
  const R = 0.43;
  const a0 = floor ? 0 : -40, a1 = floor ? (o.top1 ?? 33) : (o.top1 ?? -2);
  const phi = rad(mix(o.a0 ?? a0, a1, s));
  const root = add(T, [R * Math.cos(phi), R * Math.sin(phi), 0]);
  if (floor) root[1] = Math.max(root[1], 0.115);
  const u = norm(sub(T, root));
  const pitch = (Math.atan2(u[0], u[1]) * 180) / Math.PI;
  B.trunk({ pos: root, pitch, lumbar: [mix(0, 3, s), 0, 0], thoracic: [floor ? 0 : mix(8, 4, s), 0, 0], neck: floor ? [mix(10, 30, s), 0, 0] : [mix(35, 55, s), 0, 0] });
  const fx = floor ? 0.66 : 0.84;
  const single = o.single;
  for (const sd of SIDES) {
    if (single && sd === "R") continue;
    if (o.frog) {
      // soles together, feet on their outer edge, knees fall open but stay above the floor
      const put = (y) => B.stand(sd, [fx + 0.06, y, sg(sd) * 0.06], toeDir(sd, 60), [0, 1, sg(sd) * 0.75], 0, "flat", norm([0, 1, -sg(sd) * 0.7]));
      put(0);
      const low = Math.min(B.toe(sd)[1], B.heel(sd)[1], B.ball(sd)[1]);
      if (low < 0.005) put(0.005 - low);
    } else B.stand(sd, [single ? fx - 0.02 : fx, 0, sg(sd) * (single ? 0.11 : 0.16)], toeDir(sd, 12), [0.3, 1, sg(sd) * 0.35]);
  }
  if (single) {
    // free leg: thigh vertical-ish, knee bent (or extended in line for the floor variant)
    const th = norm(B.dir("pelvis", [1, -0.1, -0.15]));
    if (o.straight) B.legFK("R", norm(add(sub(B.knee("L"), B.hip("L")), [0, 0, -0.1])), 3, [0, -1, 0], null, 10);
    else B.legFK("R", norm([0.1, 1, -0.1]), 88, [1, 0, 0], null, 10);
  }
}
function thrustLoad(B, load) {
  const P = [];
  const bar = B.pt("pelvis", [0.16, -0.04, 0]);
  if (load === "bb" || load === "smith") {
    for (const sd of SIDES) B.arm(sd, add(bar, [0, 0, sg(sd) * 0.3]), [-0.3, -1, sg(sd) * 0.6]);
    P.push(...barbell(bar));
    if (load === "smith") P.push(...smithRails(bar[0] - 0.0 > 0 ? 0.3 : 0.3));
  } else if (load === "db") {
    const c = B.pt("pelvis", [0.15, -0.02, 0]);
    for (const sd of SIDES) B.arm(sd, add(c, [0, 0, sg(sd) * 0.1]), [-0.3, -1, sg(sd) * 0.7]);
    P.push(...dumbbell(c, [0, 0, 1]));
  } else if (load === "machine") {
    const c = B.pt("pelvis", [0.16, -0.03, 0]);
    for (const sd of SIDES) B.arm(sd, add(c, [-0.05, 0.02, sg(sd) * 0.32]), [-0.3, -1, sg(sd) * 0.6]);
    P.push(cyl(add(c, [0, 0, -0.3]), add(c, [0, 0, 0.3]), 0.06, 0.06, "pad"));
    for (const sd of SIDES) P.push(cyl(add(c, [0, 0, sg(sd) * 0.3]), [-0.45, 0.45, sg(sd) * 0.36], 0.03, 0.03, "frame"));
    P.push(box([-0.45, 0.4, 0], [0.12, 0.8, 0.8], "machine"));
  } else if (load === "band") {
    for (const sd of SIDES) B.arm(sd, [-0.02, 0.46, sg(sd) * 0.3], [0, -1, sg(sd)]);
    const c = B.pt("pelvis", [0.13, -0.04, 0]);
    for (const sd of SIDES) P.push(band(add(c, [0, 0, sg(sd) * 0.18]), [c[0], 0.01, sg(sd) * 0.32]));
    P.push(band(add(c, [0, 0, -0.18]), add(c, [0, 0, 0.18])));
  } else {
    // bodyweight: arms resting along the bench
    for (const sd of SIDES) B.arm(sd, [-0.1, 0.46, sg(sd) * 0.4], [0.3, -0.4, sg(sd) * 1]);
  }
  return P;
}
const kneeBand = (B) => {
  const pL = lerp(B.knee("L"), B.hip("L"), 0.15), pR = lerp(B.knee("R"), B.hip("R"), 0.15);
  const d = norm(sub(pL, pR));
  return band(add(pL, mul(d, 0.06)), add(pR, mul(d, -0.06)), 0.011);
};

const HT = [
  ["Hip Thrust (Barbell)", "Hip thrust (stang)", "bb", {}, ["Barbell Hip Thrust", "Pause Barbell Hipthrust", "Barbell Hip Thrust Pulse", "Barbell Hip Thrust 1 1/4", "Hinge Barbell Hipthrust", "Scoop Barbell Hipthrust", "Hip Thrust Barbell"]],
  ["Hip Thrust", "Hip thrust (lichaamsgewicht)", "bw", {}, ["Bodyweight Hip Thrust"]],
  ["Hip Thrust (Machine)", "Hip thrust (machine)", "machine", {}, ["Machine Hip Thrust", "Glute Drive"]],
  ["Hip Thrust (Smith Machine)", "Hip thrust (smithmachine)", "smith", {}, ["Smith Machine Hipthrust", "Smith Machine Hip Thrust"]],
  ["Knee Banded Barbell Hip Thrust", "Hip thrust met band om de knieën", "bb", { kneeBand: true }, ["Knee Banded Bar Plus Band Hip Thrust", "Banded Hip Thrust"]],
  ["Single Leg Hip Thrust", "Single-leg hip thrust", "bw", { single: true }, []],
  ["Single Leg Hip Thrust (Dumbbell)", "Single-leg hip thrust (dumbbell)", "db", { single: true }, []],
];
for (const [title, nl, load, o, aliases] of HT) {
  def({
    id: slug(title), title, nl, group: "Billen", muscles: mus(G), equipment: { bb: "Stang", bw: "Bank", machine: "Machine", smith: "Smithmachine", db: "Dumbbell" }[load], cam: { az: 62, el: 14 }, aliases,
    pose(t, B) {
      const s = repUp(t);
      bridge(B, s, o);
      const P = thrustLoad(B, load);
      if (o.kneeBand) P.push(kneeBand(B));
      P.push(...bench([-0.16, 0.43, 0], { dir: [0, 0, 1], L: 1.1, W: 0.32 }));
      return P;
    },
  });
}

const BR = [
  ["Glute Bridge", "Glute bridge", "bw-floor", {}, ["Bridge", "Bodyweight Glute Bridge"]],
  ["Barbell Glute Bridge", "Glute bridge (stang)", "bb", {}, []],
  ["Partial Glute Bridge (Barbell)", "Gedeeltelijke glute bridge (stang)", "bb", { a0: 18 }, []],
  ["Single Leg Glute Bridge", "Single-leg glute bridge", "bw-floor", { single: true, straight: true }, []],
  ["Banded Glute Bridge", "Glute bridge met band", "bw-floor", { kneeBand: true }, ["Knee Banded Pelvic Tilt Glute Bridge", "Knee Banded Glute Bridge"]],
  ["Frog Pumps (Dumbbell)", "Frog pumps (dumbbell)", "db", { frog: true, top1: 26 }, ["Frog Pumps"]],
];
for (const [title, nl, load, o, aliases] of BR) {
  def({
    id: slug(title), title, nl, group: "Billen", muscles: mus(G), equipment: load === "bb" ? "Stang" : load === "db" ? "Dumbbell" : "Lichaamsgewicht", cam: { az: 48, el: 16 }, aliases, dur: 2.6,
    pose(t, B) {
      const s = repUp(t);
      bridge(B, s, { ...o, floor: true });
      let P;
      if (load === "bw-floor") {
        for (const sd of SIDES) B.arm(sd, [mix(0.12, 0.06, s), 0.03, sg(sd) * 0.26], [0, 1, sg(sd) * 0.5]);
        P = [];
      } else P = thrustLoad(B, load);
      if (o.kneeBand) P.push(kneeBand(B));
      return [...P, ...floorMat([0.2, 0, 0], 1.9, 0.7)];
    },
  });
}

// ---------- all fours ----------
export function quadruped(B, o = {}) {
  B.trunk({ pos: [0, 0.51, 0], pitch: 80 + (o.dp || 0), lumbar: o.lumbar || [0, 0, 0], thoracic: o.thoracic || [0, 0, 0], neck: [o.neck ?? -12, 0, 0] });
  for (const sd of SIDES) {
    if (o.skipLeg === sd) continue;
    const hip = B.hip(sd);
    B.leg(sd, [hip[0] - DIM.shin + 0.01, 0.04, sg(sd) * 0.11], [0.2, -1, 0], { f: [-1, 0.05, 0], u: [0, -1, 0] });
  }
  for (const sd of SIDES) {
    if (o.skipArm === sd) continue;
    const sh = B.shoulder(sd);
    B.arm(sd, [sh[0] + 0.03, 0.035, sg(sd) * 0.17], [-1, 0, sg(sd) * 0.3], [0, 1, 0]);
  }
}
export function kickLeg(B, sd, a, knee = 90) {
  // a = hip extension angle from thigh-down (0) to behind/up (deg)
  const d = [-Math.sin(rad(a)), -Math.cos(rad(a)), sg(sd) * 0.02];
  B.legFK(sd, d, knee, [-Math.cos(rad(a)), Math.sin(rad(a)), 0], null, 0);
}
def({
  id: "glute-kickback-on-floor", title: "Glute Kickback on Floor", nl: "Donkey kick", group: "Billen", muscles: mus("glutes|hamstrings"), equipment: "Lichaamsgewicht", cam: { az: 20, el: 14 },
  aliases: ["Donkey Kick", "Donkey Kicks", "Quadruped Glute Kickback"],
  pose(t, B) { const s = repUp(t); quadruped(B, { skipLeg: "L" }); kickLeg(B, "L", mix(4, 112, s)); return floorMat([0, 0, 0], 1.5, 0.7); },
});
def({
  id: "fire-hydrants", title: "Fire Hydrants", nl: "Fire hydrant", group: "Billen", muscles: mus("abductors,glutes|abs"), equipment: "Lichaamsgewicht", cam: { az: -130, el: 18 },
  aliases: ["Fire Hydrant"],
  pose(t, B) {
    const s = repUp(t);
    quadruped(B, { skipLeg: "L" });
    const a = mix(2, 62, s);
    const d = [0.0, -Math.cos(rad(a)), Math.sin(rad(a))];
    B.legFK("L", d, 90, [-1, 0, 0], null, 0);
    return floorMat([0, 0, 0], 1.5, 0.7);
  },
});
def({
  id: "bird-dog", title: "Bird Dog", nl: "Bird dog", group: "Core", muscles: mus("lower_back,glutes|abs,shoulders_front"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 14 }, dur: 4,
  pose(t, B) {
    const half = t < 0.5 ? 0 : 1;
    const s = rep((t % 0.5) * 2, { hold0: 0.08, go: 0.38, hold1: 0.16 });
    const arm = half ? "R" : "L", leg = half ? "L" : "R";
    quadruped(B, { skipLeg: leg, skipArm: arm });
    const a = mix(4, 98, s);
    B.legFK(leg, [-Math.sin(rad(a)), -Math.cos(rad(a)), sg(leg) * 0.04], mix(90, 2, s), [-Math.cos(rad(a)), Math.sin(rad(a)), 0], null, mix(0, 30, s));
    const f = mix(6, 94, s);
    B.armFK(arm, [Math.sin(rad(f)), -Math.cos(rad(f)), sg(arm) * 0.06], mix(5, 2, s), [0, 1, 0]);
    return floorMat([0, 0, 0], 1.6, 0.7);
  },
});

// ---------- side lying ----------
export function sideLying(B, o = {}) {
  // lying on the right side, head toward +X, belly toward the camera (+Z)
  B.trunk({ pos: [0, 0.17, 0], yaw: -90, roll: -90, lumbar: [o.flex || 0, 0, 0], neck: [0, -12, 0] });
  // bottom arm as a pillow, top hand on the floor in front
  B.arm("R", B.pt("head", [0.02, 0.12, -0.12]), [0.2, -1, 0.0].map((v, i) => (i === 1 ? -1 : v)));
  B.arm("R", add(B.headCenter(), [-0.05, -0.08, -0.02]), [1, -0.4, 0.5]);
  B.arm("L", [B.shoulder("L")[0] + 0.02, 0.045, 0.3], [-0.5, 1, 0.3], [0, 1, 0]);
}
def({
  id: "clamshell", title: "Clamshell", nl: "Clamshell", group: "Billen", muscles: mus("abductors,glutes"), equipment: "Lichaamsgewicht", cam: { az: 30, el: 32 },
  aliases: ["Banded Clamshell", "Clamshells"],
  pose(t, B) {
    const s = repUp(t);
    sideLying(B);
    const h = 50, k = 95;
    const loc = (a) => B.dir("pelvis", a);
    const thigh = norm(loc([Math.sin(rad(h)), -Math.cos(rad(h)), 0]));
    const back = norm(loc([-Math.cos(rad(h)), -Math.sin(rad(h)), 0]));
    B.legFK("R", thigh, k, back);
    // top leg: same but rotated open about the hip→ankle axis
    B.legFK("L", thigh, k, back);
    const hip = B.hip("L"), ank = B.ankle("L"), kn = B.knee("L");
    const axis = norm(sub(ank, hip));
    const open = mix(0, 42, s);
    const kn2 = add(hip, rotv(sub(kn, hip), axis, -open));
    B.leg("L", add(B.ankle("R"), [0, 0.09, 0]), sub(kn2, lerp(hip, ank, 0.5)));
    return [...floorMat([0, 0, 0], 1.9, 0.8), band(add(B.knee("L"), [0, 0, 0]), add(B.knee("R"), [0, 0, 0]), 0.018)];
  },
});
def({
  id: "lateral-leg-raises", title: "Lateral Leg Raises", nl: "Zijwaartse beenheffing (liggend)", group: "Billen", muscles: mus("abductors,glutes|obliques"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 22 },
  aliases: ["Lateral Leg Raise", "Side Lying Leg Raise"],
  pose(t, B) {
    const s = repUp(t);
    sideLying(B);
    const down = B.dir("pelvis", [0.05, -1, 0]);
    B.legFK("R", norm(add(B.dir("pelvis", [0.25, -1, 0]), [0, 0, 0])), 25, B.dir("pelvis", [-1, 0, 0]));
    const a = mix(0, 42, s);
    const d = norm(add(mul(down, Math.cos(rad(a))), mul([0, 1, 0], Math.sin(rad(a)))));
    B.legFK("L", d, 2, B.dir("pelvis", [-1, 0, 0]), null, 10);
    return floorMat([0, 0, 0], 1.9, 0.8);
  },
});

// ---------- standing / machines ----------
def({
  id: "standing-cable-glute-kickbacks", title: "Standing Cable Glute Kickbacks", nl: "Glute kickback (kabel)", group: "Billen", muscles: mus("glutes|hamstrings"), equipment: "Kabel", cam: { az: 22, el: 8 },
  aliases: ["Cable Kickback", "Cable Standing Glute Kickback", "Cable Glute Kickback"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [-0.02, STAND - 0.04, 0.0], pitch: 24, neck: [-14, 0, 0] });
    B.stand("R", [0.08, 0, -0.1], toeDir("R", 5), [1, 0, -0.1]);
    const a = mix(-4, 38, s);
    const d = [-Math.sin(rad(a)), -Math.cos(rad(a)), 0.05];
    B.legFK("L", d, mix(12, 6, s), [-Math.cos(rad(a)), Math.sin(rad(a)), 0], null, 15);
    const tw = cableTower([0.82, 0, 0], 0.12, [-1, 0, 0]);
    for (const sd of SIDES) B.arm(sd, [0.68, 1.05, sg(sd) * 0.12], [-0.4, -1, sg(sd)]);
    const ank = B.ankle("L");
    return [...tw.prims, cable(tw.pulley, add(ank, [0.02, 0, 0])), { k: "tor", c: ank, R: [[1, 0, 0], [0, 0, 1], [0, -1, 0]], R0: 0.045, r: 0.015, m: "band", fit: 0 }, cyl([0.7, 1.05, -0.2], [0.7, 1.05, 0.2], 0.02, 0.02, "steel")];
  },
});
function kickMachine(B, s, straight) {
  B.trunk({ pos: [0, 0.98, 0], pitch: 50, neck: [-30, 0, 0] });
  B.stand("R", [0.02, 0.06, -0.1], toeDir("R", 5), [1, 0, -0.1]);
  const a = mix(straight ? 0 : 20, straight ? 48 : 70, s);
  const d = [-Math.sin(rad(a)), -Math.cos(rad(a)), 0.05];
  B.legFK("L", d, straight ? mix(15, 5, s) : mix(95, 40, s), [-Math.cos(rad(a)), Math.sin(rad(a)), 0], null, 0);
  for (const sd of SIDES) B.arm(sd, B.pt("thorax", [0.25, 0.12, sg(sd) * 0.22]).map((v, i) => (i === 1 ? v - 0.12 : v)), [-0.6, -0.4, sg(sd)]);
  const ank = B.ankle("L");
  const piv = [0.1, 0.92, 0.2];
  const P = [cyl(piv, add(ank, [-0.06, 0, 0.0]), 0.03, 0.03, "frame"), box(add(ank, [-0.07, 0, 0]), [0.05, 0.2, 0.18], "pad", frameYX(norm(sub(ank, piv)), [1, 0, 0]), 0.02)];
  const chest = B.pt("thorax", [0.17, 0.12, 0]);
  P.push(box(add(chest, [0.06, -0.02, 0]), [0.08, 0.32, 0.36], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03), box([0.5, 0.6, 0], [0.15, 1.2, 0.5], "machine"), box([0.1, 0.03, 0], [1.0, 0.06, 0.6], "frame"));
  return P;
}
def({ id: "glute-kickback-machine", title: "Glute Kickback (Machine)", nl: "Glute kickback (machine)", group: "Billen", muscles: mus("glutes|hamstrings"), equipment: "Machine", cam: { az: 22, el: 8 }, aliases: ["Machine Glute Kickback", "Glute Machine"], pose: (t, B) => kickMachine(B, repUp(t), false) });
def({ id: "rear-kick-machine", title: "Rear Kick (Machine)", nl: "Rear kick (machine)", group: "Billen", muscles: mus("glutes|hamstrings"), equipment: "Machine", cam: { az: 22, el: 8 }, pose: (t, B) => kickMachine(B, repUp(t), true) });

function seatedAbd(B, s, adduct) {
  B.trunk({ pos: [0, 0.58, 0], pitch: -8, neck: [6, 0, 0] });
  const a = adduct ? mix(42, 6, s) : mix(6, 42, s);
  for (const sd of SIDES) B.legFK(sd, [Math.cos(rad(a)), -0.05, sg(sd) * Math.sin(rad(a))], 88, [0, -1, 0], null, -5);
  for (const sd of SIDES) B.arm(sd, [0.05, 0.6, sg(sd) * 0.28], [-0.3, -1, sg(sd)]);
  const P = [box([0.03, 0.5, 0], [0.42, 0.08, 0.4], "pad", undefined, 0.025, 1), box([-0.2, 0.85, 0], [0.08, 0.6, 0.38], "pad", frameYX(norm([-0.15, 1, 0]), [1, 0, 0]), 0.025, 1), box([-0.05, 0.25, 0], [0.5, 0.45, 0.3], "machine")];
  for (const sd of SIDES) {
    const k = B.knee(sd);
    const side = norm([-Math.sin(rad(a)) * 0, 0, sg(sd)]);
    const off = mul([-Math.sin(rad(a)), 0, Math.cos(rad(a)) * sg(sd)].map((v, i) => (i === 0 ? v * sg(sd) : v)), adduct ? -0.075 : 0.075);
    const padC = add(k, off);
    P.push(box(padC, [0.08, 0.24, 0.04], "pad", frameYX([0, 1, 0], [Math.cos(rad(a)), 0, sg(sd) * Math.sin(rad(a))]), 0.02));
    P.push(cyl(add(padC, [0, -0.12, 0]), [0.0, 0.3, sg(sd) * 0.1], 0.025, 0.025, "frame"));
    P.push(cyl([0.03, 0.47, sg(sd) * 0.28], [0.03, 0.62, sg(sd) * 0.28], 0.018, 0.018, "steel"));
  }
  return P;
}
def({ id: "hip-abduction-machine", title: "Hip Abduction (Machine)", nl: "Hip abduction (machine)", group: "Billen", muscles: mus("abductors,glutes"), equipment: "Machine", cam: { az: 72, el: 18 }, aliases: ["Machine Seated Hip Abduction", "Forward Lean Machine Seated Hip", "Bridged Machine Seated Hip Abduction", "Hip Abduction", "Abductor Machine"], pose: (t, B) => seatedAbd(B, repUp(t), false) });
def({ id: "hip-adduction-machine", title: "Hip Adduction (Machine)", nl: "Hip adduction (machine)", group: "Benen", muscles: mus("adductors"), equipment: "Machine", cam: { az: 72, el: 18 }, aliases: ["Hip Adduction", "Adductor Machine"], pose: (t, B) => seatedAbd(B, repUp(t), true) });

def({
  id: "banded-standing-hip-abduction", title: "Standing Hip Abduction (Band)", nl: "Staande hip abduction (elastiek)", group: "Billen", muscles: mus("abductors,glutes"), equipment: "Elastiek", cam: { az: 80, el: 8 },
  aliases: ["Band Standing Hip Abduction", "Standing Hip Abduction"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, STAND - 0.02, -0.02], roll: mix(0, -7, s), neck: [0, 6 * s, 0] });
    B.stand("R", [0.03, 0, -0.1], toeDir("R", 5), [1, 0, -0.1]);
    const a = mix(4, 36, s);
    B.legFK("L", [0.02, -Math.cos(rad(a)), Math.sin(rad(a))], 3, [-1, 0, 0], null, 5);
    holdLoad(B, "bw-hips");
    return [band(add(B.ankle("L"), [0, 0.03, 0]), add(B.ankle("R"), [0, 0.03, 0]), 0.016)];
  },
});

def({
  id: "lateral-band-walks", title: "Lateral Band Walks", nl: "Laterale band walk", group: "Billen", muscles: mus("abductors,glutes|quadriceps"), equipment: "Elastiek", cam: { az: 80, el: 10 }, dur: 2.2,
  aliases: ["Lateral Band Walk", "Banded Lateral Walk", "Monster Walk"],
  pose(t, B) {
    const zL = keys(t, [[0, 0.11], [0.4, 0.27], [0.5, 0.27], [1, 0.11]]);
    const zR = keys(t, [[0, -0.11], [0.5, -0.14], [0.6, -0.14], [0.98, -0.11], [1, -0.11]]);
    const liftL = t < 0.45 ? Math.sin(Math.PI * t / 0.45) * 0.06 : 0;
    const liftR = t > 0.55 ? Math.sin(Math.PI * (t - 0.55) / 0.45) * 0.06 : 0;
    B.trunk({ pos: [-0.08, 0.78, (zL + zR) / 2 - 0.0], pitch: 22, neck: [-14, 0, 0] });
    B.stand("L", [0.05, liftL, zL], toeDir("L", 8), [1, 0, 0.3]);
    B.stand("R", [0.05, liftR, zR], toeDir("R", 8), [1, 0, -0.3]);
    holdLoad(B, "bw-hips");
    return [band(add(B.ankle("L"), [0, 0.05, 0]), add(B.ankle("R"), [0, 0.05, 0]), 0.016)];
  },
});
