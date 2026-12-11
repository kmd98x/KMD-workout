// Leg press, leg extension/curl, calf raises.
import { def, mus, feet, balanceX, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG, cross, dot } from "./lib.js";
import { holdLoad } from "./hold.js";
import { repDown, repUp, rep, keys, smooth, frameYX, frameXY } from "../engine/core.js";
import { barbell, box, cyl, ell, dumbbell, smithRails, plyoBox, plate } from "../engine/equip.js";
import { slug } from "./legs.js";

function legPress(B, s, o = {}) {
  const ang = o.ang ?? 45;
  const D = [Math.cos(rad(ang)), Math.sin(rad(ang)), 0];
  const N = mul(D, -1);
  const f = [-Math.sin(rad(ang)), Math.cos(rad(ang)), 0];
  const recline = o.recline ?? 58;
  B.trunk({ pos: [0, 0.5, 0], pitch: -recline, lumbar: [6, 0, 0], neck: [recline * 0.55, 0, 0] });
  const travel = mix(o.near ?? 0.02, o.far ?? 0.4, o.calf ? 0 : s);
  const P0 = add([0.36, 0.62, 0], mul(D, travel + (o.calf ? 0.4 : 0)));
  const legs = o.single ? ["L"] : SIDES;
  for (const sd of legs) {
    const pos = add(add(P0, mul(f, o.calf ? -0.17 : 0.06)), [0, 0, sg(sd) * (o.single ? 0.07 : 0.15)]);
    B.stand(sd, pos, add(f, [0, 0, sg(sd) * 0.15]), [-0.2, 1, sg(sd) * 0.4], o.calf ? mix(-10, 28, s) : 0, o.calf ? "ball" : "flat", N);
  }
  if (o.single) B.legFK("R", norm([0.35, -0.35, -0.12]), 70, [0, -1, 0], null, 0);
  for (const sd of SIDES) B.arm(sd, [-0.05, 0.42, sg(sd) * 0.3], [-0.3, -1, sg(sd)]);
  // calf press: move the sled with the feet
  let plat = P0;
  if (o.calf) plat = add(P0, mul(D, mix(0, 0.08, s)));
  const Rp = [f, D, [0, 0, 1]].map((v) => v);
  const P = [
    { k: "box", c: add(plat, mul(D, 0.03)), R: [f, D, [0, 0, 1]], s: [0.6, 0.04, 0.62], m: "pad", rr: 0.01, fit: 1 },
    box([-0.1, 0.4, 0], [0.42, 0.08, 0.42], "pad", undefined, 0.025, 1),
    box(B.pt("thorax", [-0.15, 0.12, 0]), [0.08, 0.7, 0.42], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03),
    box([-0.05, 0.18, 0], [0.7, 0.36, 0.36], "machine"),
  ];
  for (const k of [-1]) {
    P.push(cyl(add([0.25, 0.5, k * 0.42], [0, 0, 0]), add([0.25, 0.5, k * 0.42], mul(D, 1.3)), 0.03, 0.03, "frame"));
    P.push(cyl(add(plat, [0, 0, k * 0.34]), add(plat, [0, 0, k * 0.5]), 0.025, 0.025, "steel"), cyl(add(plat, [0, 0, k * 0.4]), add(plat, [0, 0, k * 0.44]), 0.2, 0.2, "rubber"));
  }
  P.push(box([0.6, 0.02, 0], [1.9, 0.04, 1.0], "machine"));
  return P;
}
def({ id: "leg-press-machine", title: "Leg Press (Machine)", nl: "Leg press (machine)", group: "Benen", muscles: mus("quadriceps,glutes|adductors,hamstrings"), equipment: "Machine", cam: { az: 30, el: 12 }, aliases: ["Leg Press", "45 Degree Leg Press", "Sitting Leg Press"], pose: (t, B) => legPress(B, repDown(t) * -1 + 1) });
def({ id: "single-leg-press-machine", title: "Single Leg Press (Machine)", nl: "Single-leg press (machine)", group: "Benen", muscles: mus("quadriceps,glutes|adductors,hamstrings"), equipment: "Machine", cam: { az: 30, el: 12 }, pose: (t, B) => legPress(B, 1 - repDown(t), { single: true }) });
def({ id: "calf-press-machine", title: "Calf Press (Machine)", nl: "Calf press (leg press)", group: "Kuiten", muscles: mus("calves"), equipment: "Machine", cam: { az: 30, el: 12 }, pose: (t, B) => legPress(B, repUp(t), { calf: true }) });

def({
  id: "leg-press-horizontal-machine", title: "Leg Press Horizontal (Machine)", nl: "Leg press horizontaal (machine)", group: "Benen", muscles: mus("quadriceps,glutes|adductors,hamstrings"), equipment: "Machine", cam: { az: 28, el: 10 },
  pose(t, B) {
    const s = 1 - repDown(t);
    const x = mix(0.0, -0.36, s);
    B.trunk({ pos: [x, 0.55, 0], pitch: -28, lumbar: [6, 0, 0], neck: [16, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.62, 0.62, sg(sd) * 0.15], [0, 1, sg(sd) * 0.15], [0.2, 1, sg(sd) * 0.4], 0, "flat", [-1, 0, 0]);
    for (const sd of SIDES) B.arm(sd, [x - 0.02, 0.5, sg(sd) * 0.3], [-0.3, -1, sg(sd)]);
    return [
      box([0.65, 0.62, 0], [0.04, 0.6, 0.6], "frame", undefined, 0.01, 1),
      box([x - 0.08, 0.46, 0], [0.4, 0.08, 0.42], "pad"),
      box(B.pt("thorax", [-0.15, 0.12, 0]), [0.08, 0.6, 0.42], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03),
      box([0.1, 0.2, 0], [1.4, 0.06, 0.2], "frame"), box([0.72, 0.5, 0], [0.12, 1.0, 0.7], "machine"), cyl([x - 0.08, 0.22, 0], [x - 0.08, 0.42, 0], 0.04, 0.04, "frame"),
    ];
  },
});

function seated(B, o = {}) {
  B.trunk({ pos: [0, 0.58, 0], pitch: o.pitch ?? -10, neck: [o.neck ?? 8, 0, 0] });
  for (const sd of SIDES) B.arm(sd, [0.04, 0.55, sg(sd) * 0.27], [-0.3, -1, sg(sd)]);
}
function legExt(B, s, single) {
  seated(B);
  const P = [];
  for (const sd of SIDES) {
    const k = single && sd === "R" ? 88 : mix(88, 6, s);
    B.legFK(sd, [1, -0.02, sg(sd) * 0.04], k, [0, -1, 0], null, 0);
  }
  const kn = B.knee("L"), ank = B.ankle(single ? "L" : "L");
  const sd = norm(sub(ank, kn));
  const padC = add(add(ank, mul(sd, -0.06)), mul(frameYX(sd, [1, 0, 0])[0], 0.06));
  P.push(cyl(add(padC, [0, 0, -0.22]), add(padC, [0, 0, single ? 0.04 : 0.22]), 0.05, 0.05, "pad"));
  const piv = add(kn, [0, 0, 0.28]);
  P.push(cyl(piv, add(padC, [0, 0, 0.26]), 0.025, 0.025, "frame"), cyl(add(padC, [0, 0, 0.22]), add(padC, [0, 0, 0.27]), 0.025, 0.025, "frame"), ell(piv, 0.05, "frame"));
  if (single) { const a2 = B.ankle("R"); P.push(cyl(add(a2, [0.06, 0, -0.06]), add(a2, [0.06, 0, 0.06]), 0.05, 0.05, "pad")); }
  P.push(box([0.06, 0.5, 0], [0.5, 0.09, 0.42], "pad", undefined, 0.025, 1), box([-0.2, 0.85, 0], [0.08, 0.6, 0.4], "pad", frameYX(norm([-0.17, 1, 0]), [1, 0, 0]), 0.025, 1), box([0.0, 0.23, 0], [0.5, 0.45, 0.3], "machine"), box([-0.1, 0.5, -0.35], [0.5, 0.9, 0.08], "machine"));
  return P;
}
def({ id: "leg-extension-machine", title: "Leg Extension (Machine)", nl: "Leg extension (machine)", group: "Benen", muscles: mus("quadriceps"), equipment: "Machine", cam: { az: 22, el: 10 }, aliases: ["Leg Extension"], pose: (t, B) => legExt(B, repUp(t), false) });
def({ id: "single-leg-extensions", title: "Single Leg Extensions", nl: "Leg extension (één been)", group: "Benen", muscles: mus("quadriceps"), equipment: "Machine", cam: { az: 22, el: 10 }, aliases: ["Single Leg Extension"], pose: (t, B) => legExt(B, repUp(t), true) });

def({
  id: "lying-leg-curl-machine", title: "Lying Leg Curl (Machine)", nl: "Liggende leg curl (machine)", group: "Hamstrings", muscles: mus("hamstrings|calves,glutes"), equipment: "Machine", cam: { az: 22, el: 14 },
  aliases: ["Lying Leg Curl", "Leg Curl"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0.05, 0.86, 0], pitch: 76, lumbar: [10, 0, 0], neck: [-32, 0, 0] });
    for (const sd of SIDES) B.legFK(sd, [-1, -0.12, sg(sd) * 0.03], mix(6, 112, s), [0, 1, 0], null, -5);
    for (const sd of SIDES) B.arm(sd, [0.62, 0.88, sg(sd) * 0.22], [-0.2, 0.5, sg(sd)]);
    const a = B.ankle("L"), kn = B.knee("L");
    const sd = norm(sub(a, kn));
    const pad = add(add(a, mul(sd, -0.05)), mul(frameYX(sd, [0, 1, 0])[0], 0.07));
    const piv = [-0.08 - 0.0, 0.8, 0.3];
    return [
      cyl(add(pad, [0, 0, -0.2]), add(pad, [0, 0, 0.2]), 0.05, 0.05, "pad"), cyl([kn[0], kn[1], 0.3], add(pad, [0, 0, 0.24]), 0.025, 0.025, "frame"), cyl(add(pad, [0, 0, 0.2]), add(pad, [0, 0, 0.25]), 0.025, 0.025, "frame"),
      box([0.25, 0.78, 0], [0.85, 0.1, 0.4], "pad", frameYX([Math.sin(rad(-12)), Math.cos(rad(-12)), 0], [1, 0, 0]), 0.03, 1), box([-0.05, 0.72, 0], [0.2, 0.1, 0.42], "pad"), box([0.25, 0.35, 0], [0.4, 0.6, 0.3], "machine"), cyl([0.62, 0.84, -0.3], [0.62, 0.84, 0.3], 0.02, 0.02, "steel"),
    ];
  },
});
def({
  id: "seated-leg-curl-machine", title: "Seated Leg Curl (Machine)", nl: "Zittende leg curl (machine)", group: "Hamstrings", muscles: mus("hamstrings|calves"), equipment: "Machine", cam: { az: 22, el: 10 },
  aliases: ["Seated Leg Curl", "Seated Single Legcurl"],
  pose(t, B) {
    const s = repUp(t);
    seated(B, { pitch: -14 });
    for (const sd of SIDES) B.legFK(sd, [1, 0.0, sg(sd) * 0.04], mix(8, 100, s), [0, -1, 0], null, -12);
    const a = B.ankle("L"), kn = B.knee("L");
    const sd = norm(sub(a, kn));
    const pad = add(add(a, mul(sd, -0.06)), mul(frameYX(sd, [1, 0, 0])[0], -0.06));
    const P = [cyl(add(pad, [0, 0, -0.22]), add(pad, [0, 0, 0.22]), 0.05, 0.05, "pad"), cyl([kn[0], kn[1], 0.3], add(pad, [0, 0, 0.26]), 0.025, 0.025, "frame")];
    const thigh = lerp(B.hip("L"), kn, 0.75);
    P.push(cyl([thigh[0], thigh[1] + 0.12, -0.22], [thigh[0], thigh[1] + 0.12, 0.22], 0.05, 0.05, "pad"));
    P.push(box([0.06, 0.5, 0], [0.5, 0.09, 0.42], "pad", undefined, 0.025, 1), box([-0.22, 0.85, 0], [0.08, 0.6, 0.4], "pad", frameYX(norm([-0.25, 1, 0]), [1, 0, 0]), 0.025, 1), box([0.0, 0.23, 0], [0.5, 0.45, 0.3], "machine"), box([-0.1, 0.5, -0.35], [0.5, 0.9, 0.08], "machine"));
    return P;
  },
});
def({
  id: "standing-leg-curls", title: "Standing Leg Curls", nl: "Staande leg curl", group: "Hamstrings", muscles: mus("hamstrings|calves"), equipment: "Machine", cam: { az: 22, el: 8 },
  aliases: ["Standing Leg Curl"],
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, STAND - 0.02, 0.02], pitch: 12, neck: [-6, 0, 0] });
    B.stand("R", [0.04, 0, -0.1], toeDir("R", 5), [1, 0, -0.1]);
    B.legFK("L", [0.06, -1, 0.04], mix(4, 112, s), [-1, 0, 0], null, -5);
    for (const sd of SIDES) B.arm(sd, [0.5, 1.15, sg(sd) * 0.18], [-0.3, -1, sg(sd)]);
    const a = B.ankle("L"), kn = B.knee("L");
    const sd = norm(sub(a, kn));
    const pad = add(add(a, mul(sd, -0.05)), mul(frameYX(sd, [-1, 0, 0])[0], 0.06));
    return [cyl(add(pad, [0, 0, -0.12]), add(pad, [0, 0, 0.12]), 0.05, 0.05, "pad"), cyl([kn[0], kn[1], 0.26], add(pad, [0, 0, 0.14]), 0.025, 0.025, "frame"), box([0.55, 0.6, 0], [0.12, 1.2, 0.5], "machine"), cyl([0.5, 1.15, -0.25], [0.5, 1.15, 0.25], 0.02, 0.02, "steel"), box([0.15, 0.03, 0], [0.9, 0.06, 0.6], "frame")];
  },
});

// ---------- calves ----------
function calfStand(B, s, o = {}) {
  const pitch = mix(-14, 32, s);
  const step = o.step ?? 0.08;
  const legs = o.single ? ["L"] : SIDES;
  const ft = B.foot("ball", [0.12, step, 0.1], [1, 0, 0], pitch);
  const lean = o.lean ?? 3;
  const hipY = ft.ankle[1] + LEG * 0.995;
  B.trunk({ pos: [ft.ankle[0] - 0.01 - Math.sin(rad(lean)) * 0.2, hipY + DIM.hipDrop, o.single ? 0.04 : 0], pitch: lean, neck: [-lean * 0.5, 0, 0] });
  for (const sd of legs) B.stand(sd, [0.12, step, sg(sd) * (o.single ? 0.1 : 0.1)], toeDir(sd, 4), [1, 0, 0], pitch, "ball");
  if (o.single) B.legFK("R", [0.08, -1, -0.05], 80, [-1, 0, 0], null, 20);
  return o.step ? [box([0.2, step / 2, 0], [0.3, step, 0.6], "wood")] : [];
}
const CALF = [
  ["Standing Calf Raise", "Calf raise (staand)", "bw", {}, ["Standing Calve Raises", "Calf Raise"]],
  ["Standing Calf Raise (Barbell)", "Calf raise (stang)", "bb-back", {}],
  ["Standing Calf Raise (Dumbbell)", "Calf raise (dumbbells)", "db-side", {}],
  ["Standing Calf Raise (Machine)", "Calf raise (machine)", "machine-pads", {}],
  ["Standing Calf Raise (Smith)", "Calf raise (smithmachine)", "smith", {}],
  ["Single Leg Standing Calf Raise", "Calf raise (één been)", "hold", { single: true }, ["Single-leg Calf Raise", "Single Leg Calf Raise"]],
  ["Single Leg Standing Calf Raise (Barbell)", "Calf raise één been (stang)", "bb-back", { single: true }],
  ["Single Leg Standing Calf Raise (Dumbbell)", "Calf raise één been (dumbbell)", "db1", { single: true }],
  ["Single Leg Standing Calf Raise (Machine)", "Calf raise één been (machine)", "machine-pads", { single: true }],
];
for (const [title, nl, load, o, aliases] of CALF) {
  def({
    id: slug(title), title, nl, group: "Kuiten", muscles: mus("calves"), equipment: { bw: "Lichaamsgewicht", "bb-back": "Stang", "db-side": "Dumbbell", "machine-pads": "Machine", smith: "Smithmachine", hold: "Lichaamsgewicht", db1: "Dumbbell" }[load], cam: { az: 25, el: 6 }, aliases, dur: 2.2,
    pose(t, B) {
      const s = repUp(t);
      const P = calfStand(B, s, { ...o, step: 0.08 });
      if (load === "hold" || load === "db1") {
        B.arm("R", [0.42, 1.12, -0.25], [-0.3, -1, -1]);
        if (load === "db1") { B.hang("L", 0.0, 0.05, 4); P.push(...dumbbell(B.hand("L"), [1, 0, 0])); } else B.hang("L", 0.02, 0.05, 8);
        P.push(cyl([0.45, 0, -0.3], [0.45, 1.3, -0.3], 0.03, 0.03, "frame"));
        return P;
      }
      if (load === "bw") { for (const sd of SIDES) B.arm(sd, [0.42, 1.15, sg(sd) * 0.2], [-0.3, -1, sg(sd)]); P.push(cyl([0.48, 1.15, -0.35], [0.48, 1.15, 0.35], 0.02, 0.02, "steel"), cyl([0.48, 0, -0.35], [0.48, 1.15, -0.35], 0.03, 0.03, "frame"), cyl([0.48, 0, 0.35], [0.48, 1.15, 0.35], 0.03, 0.03, "frame")); return P; }
      P.push(...holdLoad(B, load, { railX: B.pt("thorax", [-0.105, 0.25, 0])[0] }));
      if (load === "machine-pads") P.push(box([-0.35, 1.0, 0], [0.12, 2.0, 0.5], "machine"), cyl(B.pt("thorax", [-0.04, 0.33, 0]), [-0.3, B.pt("thorax", [0, 0.33, 0])[1], 0], 0.03, 0.03, "frame"));
      return P;
    },
  });
}
def({
  id: "seated-calf-raise", title: "Seated Calf Raise", nl: "Zittende calf raise", group: "Kuiten", muscles: mus("calves"), equipment: "Machine", cam: { az: 25, el: 8 }, dur: 2.2,
  aliases: ["Sitting Calve Raises", "Seated Calf Raise (Machine)"],
  pose(t, B) {
    const s = repUp(t);
    const pitch = mix(-14, 30, s);
    const ftL = B.foot("ball", [0.5, 0.1, 0.11], [1, 0, 0], pitch);
    B.trunk({ pos: [0, 0.55, 0], pitch: 6, neck: [-4, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.5, 0.1, sg(sd) * 0.11], toeDir(sd, 3), [1, 0.4, 0], pitch, "ball");
    for (const sd of SIDES) B.arm(sd, add(B.knee(sd), [-0.05, 0.12, sg(sd) * 0.06]), [-0.3, -1, sg(sd)]);
    const kn = lerp(B.knee("L"), B.knee("R"), 0.5);
    return [cyl(add(kn, [-0.06, 0.08, -0.24]), add(kn, [-0.06, 0.08, 0.24]), 0.05, 0.05, "pad"), cyl(add(kn, [-0.06, 0.08, -0.26]), [0.1, 0.25, -0.28], 0.025, 0.025, "frame"), box([0.0, 0.46, 0], [0.4, 0.08, 0.4], "pad"), box([0.55, 0.05, 0], [0.25, 0.1, 0.5], "frame"), box([0.1, 0.22, -0.3], [0.8, 0.44, 0.06], "machine")];
  },
});
def({
  id: "calf-extension-machine", title: "Calf Extension (Machine)", nl: "Calf extension (machine)", group: "Kuiten", muscles: mus("calves"), equipment: "Machine", cam: { az: 28, el: 10 }, dur: 2.2,
  pose(t, B) {
    const s = repUp(t);
    B.trunk({ pos: [0, 0.55, 0], pitch: -28, lumbar: [6, 0, 0], neck: [16, 0, 0] });
    const pitch = mix(-12, 30, s);
    for (const sd of SIDES) B.stand(sd, [0.86, 0.58 - 0.08, sg(sd) * 0.13], [0, 1, sg(sd) * 0.1], [0.3, 1, sg(sd) * 0.3], pitch, "ball", [-1, 0, 0]);
    for (const sd of SIDES) B.arm(sd, [-0.02, 0.5, sg(sd) * 0.3], [-0.3, -1, sg(sd)]);
    const bx = B.ball("L")[0] + 0.03;
    return [box([bx, 0.55, 0], [0.04, 0.3, 0.6], "frame", undefined, 0.01, 1), box([-0.08, 0.46, 0], [0.4, 0.08, 0.42], "pad"), box(B.pt("thorax", [-0.15, 0.12, 0]), [0.08, 0.6, 0.42], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.03), box([0.4, 0.2, 0], [1.4, 0.06, 0.2], "frame"), box([1.0, 0.5, 0], [0.12, 1.0, 0.7], "machine")];
  },
});
def({
  id: "donkey-calf-raise", title: "Donkey Calf Raise", nl: "Donkey calf raise", group: "Kuiten", muscles: mus("calves"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 8 }, dur: 2.2,
  pose(t, B) {
    const s = repUp(t);
    const pitch = mix(-14, 30, s);
    const ft = B.foot("ball", [0.0, 0.08, 0.1], [1, 0, 0], pitch);
    const hipY = ft.ankle[1] + LEG * 0.99;
    B.trunk({ pos: [ft.ankle[0] + 0.02, hipY + 0.02, 0], pitch: 86, neck: [-30, 0, 0] });
    for (const sd of SIDES) B.stand(sd, [0.0, 0.08, sg(sd) * 0.1], toeDir(sd, 4), [1, 0, 0], pitch, "ball");
    for (const sd of SIDES) B.arm(sd, [B.shoulder(sd)[0] + 0.1, 0.78, sg(sd) * 0.18], [-1, 0, sg(sd) * 0.4]);
    return [box([0.08, 0.04, 0], [0.3, 0.08, 0.6], "wood"), box([0.72, 0.38, 0], [0.4, 0.76, 0.6], "pad")];
  },
});
