// Squats, lunges, split squats, step-ups and friends.
import { def, mus, feet, balanceX, gripBar, both, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM } from "./lib.js";
import { holdLoad, balancePoint, hangWorld } from "./hold.js";
import { repDown, repUp, rep, keys, ease, smooth, wave } from "../engine/core.js";
import { barbell, bench, plyoBox, cableTower, cable, box, cyl, ell, dumbbell, kettlebell, band, smithRails, plate, adjBench } from "../engine/equip.js";

const Q = "quadriceps,glutes|adductors,hamstrings,calves";

// ---------- squat ----------
function squat(B, s, o = {}) {
  const load = o.load || "bb-back";
  const depth = o.depth ?? 0.52, lean1 = o.lean ?? 36, lean0 = o.lean0 ?? 4;
  const y = mix(STAND - 0.01, depth, s) + (o.lift || 0);
  const lean = mix(lean0, lean1, s);
  const tr = { pos: [0, y, 0], pitch: lean, lumbar: [o.lumbar ?? -4, 0, 0], thoracic: [o.thoracic ?? 0, 0, 0], neck: [-lean * 0.55, 0, 0], scapL: o.scap || [0, 0], scapR: o.scap || [0, 0] };
  balanceX(B, tr, o.balance || balancePoint(load), (o.midX ?? 0.05) + (o.shift ?? 0) * s);
  if (o.air) {
    for (const sd of SIDES) B.legFK(sd, [0.05, -1, sg(sd) * (o.stance ?? 0.15) * 0.4], 8, [-1, 0, 0], null, 40 * o.air);
  } else feet(B, { x: 0.05, w: o.stance ?? 0.15, out: o.out ?? 18 });
  return holdLoad(B, load, o);
}
const SQ = [
  ["Squat (Barbell)", "Squat (stang)", { load: "bb-back" }, { aliases: ["Squat", "Back Squat", "Barbell Squat"] }],
  ["Full Squat", "Diepe squat (stang)", { load: "bb-back", depth: 0.42, lean: 40 }],
  ["Pause Squat (Barbell)", "Pause squat (stang)", { load: "bb-back", pause: true }, { aliases: ["Pause Back Squat"] }],
  ["Squat (Bodyweight)", "Squat (lichaamsgewicht)", { load: "bw-forward", lean: 32, depth: 0.5, reachArms: true }, { aliases: ["Air Squat", "Bodyweight Squat"] }],
  ["Squat (Dumbbell)", "Squat (dumbbells)", { load: "db-side", lean: 26, depth: 0.53, stance: 0.17, out: 22, out2: true }],
  ["Squat (Band)", "Squat (elastiek)", { load: "band-shoulders", lean: 22, depth: 0.53 }],
  ["Squat (Smith Machine)", "Squat (smithmachine)", { load: "smith", lean: 30, smith: true }],
  ["Squat (Machine)", "Squat (machine)", { load: "machine-pads", lean: 24, machine: true }],
  ["Front Squat", "Front squat", { load: "bb-front", lean: 20, depth: 0.5, lean0: 2 }, { aliases: ["Barbell Front Squat"] }],
  ["Goblet Squat", "Goblet squat (dumbbell)", { load: "db-goblet", lean: 16, depth: 0.48, stance: 0.17, out: 22 }, { aliases: ["Dumbbell Goblet Squat"] }],
  ["Kettlebell Goblet Squat", "Goblet squat (kettlebell)", { load: "kb-goblet", lean: 16, depth: 0.48, stance: 0.17, out: 22 }],
  ["Zercher Squat", "Zercher squat", { load: "bb-zercher", lean: 18, depth: 0.5 }],
  ["Overhead Squat", "Overhead squat", { load: "bb-overhead", lean: 22, depth: 0.5, stance: 0.18, out: 22 }],
  ["Sumo Squat", "Sumo squat", { load: "bw-chest", lean: 10, depth: 0.58, stance: 0.33, out: 38 }],
  ["Sumo Squat (Barbell)", "Sumo squat (stang)", { load: "bb-back", lean: 16, depth: 0.58, stance: 0.33, out: 38 }],
  ["Sumo Squat (Dumbbell)", "Sumo squat (dumbbell)", { load: "db-center", lean: 10, depth: 0.6, stance: 0.33, out: 38 }],
  ["Sumo Squat (Kettlebell)", "Sumo squat (kettlebell)", { load: "kb-center", lean: 10, depth: 0.6, stance: 0.33, out: 38 }],
  ["Box Squat (Barbell)", "Box squat (stang)", { load: "bb-back", lean: 40, depth: 0.58, shift: -0.04, box: true, stance: 0.19, out: 22 }],
];
for (const [title, nl, o, extra = {}] of SQ) {
  def({
    id: slug(title), title, nl, group: "Benen", muscles: mus(o.load === "bb-front" ? "quadriceps|glutes,abs,upper_back,adductors" : o.stance > 0.3 ? "glutes,adductors,quadriceps|hamstrings" : Q),
    equipment: eqOf(o.load), cam: { az: o.load === "bb-overhead" ? 40 : o.stance > 0.3 ? 58 : 30, el: 8 }, ...extra,
    pose(t, B) {
      const s = o.pause ? rep(t, { hold0: 0.06, go: 0.36, hold1: 0.24 }) : repDown(t);
      if (o.reachArms) o.reach = mix(15, 88, s);
      const P = squat(B, s, o);
      if (o.box) P.push(...plyoBox([-0.27, 0.43, 0], [0.38, 0.43, 0.42]));
      if (o.machine) {
        const p = B.pt("thorax", [-0.02, 0.29, 0]);
        P.push(cyl(add(p, [-0.15, 0.05, 0]), [-0.75, 0.3, 0], 0.035, 0.035, "frame"), box([-0.85, 0.75, 0], [0.18, 1.5, 0.5], "frame"), box([0.05, 0.03, 0], [0.75, 0.06, 0.7], "frame"));
      }
      return P;
    },
  });
}
function depth0(o) { return o.depth ?? 0.52; }

def({
  id: "jump-squat", title: "Jump Squat", nl: "Jump squat", group: "Benen", muscles: mus("quadriceps,glutes|calves,hamstrings"), equipment: "Lichaamsgewicht", dur: 2.2,
  pose(t, B) {
    // down, explode, airborne, land
    const s = keys(t, [[0, 0], [0.3, 1], [0.42, 0.2], [0.5, 0], [0.82, 0.55], [0.9, 0.25], [1, 0]]);
    const air = t > 0.44 && t < 0.78 ? Math.sin(Math.PI * (t - 0.44) / 0.34) : 0;
    const P = squat(B, s, { load: "bw-forward", lean: 32, depth: 0.55, lift: air * 0.32, air: air > 0.02 ? air : 0, reach: mix(20, 70, s) - air * 40 });
    return P;
  },
});

// smith squat: keep the bar on a vertical rail
EXFIX("squat-smith-machine", (ex) => {
  ex.pose = (t, B) => {
    const s = repDown(t);
    const lean = mix(4, 30, s), y = mix(STAND - 0.01, 0.53, s);
    const tr = { pos: [0, y, 0], pitch: lean, lumbar: [-4, 0, 0], neck: [-lean * 0.5, 0, 0] };
    balanceX(B, tr, (B) => B.pt("thorax", [-0.105, 0.25, 0]), -0.02);
    feet(B, { x: 0.12, w: 0.15, out: 18 });
    return holdLoad(B, "smith", { railX: -0.02 });
  };
});

def({
  id: "squat-suspension", title: "Squat (Suspension)", nl: "Squat (TRX)", group: "Benen", muscles: mus(Q), equipment: "TRX",
  pose(t, B) {
    const s = repDown(t);
    const lean = mix(-6, 18, s);
    B.trunk({ pos: [mix(0, -0.22, s), mix(STAND - 0.02, 0.48, s), 0], pitch: lean, neck: [-lean * 0.4, 0, 0] });
    feet(B, { x: 0.05, w: 0.15, out: 18 });
    const anchor = [1.4, 2.4, 0];
    const P = [];
    for (const sd of SIDES) {
      const g = [mix(0.5, 0.48, s), mix(1.18, 0.92, s), sg(sd) * 0.17];
      B.arm(sd, g, [-0.4, -1, sg(sd) * 0.7]);
      P.push(cyl(anchor, add(g, [0.03, 0.04, 0]), 0.012, 0.012, "band"), cyl(add(g, [0, 0, -0.05]), add(g, [0, 0, 0.05]), 0.018, 0.018, "iron"));
    }
    return P;
  },
});

def({
  id: "wall-sit", title: "Wall Sit", nl: "Wall sit", group: "Benen", muscles: mus("quadriceps|glutes,adductors"), equipment: "Lichaamsgewicht", dur: 3.6, aliases: ["Knee Banded Wall Sit"],
  pose(t, B) {
    const s = rep(t, { hold0: 0.05, go: 0.28, hold1: 0.42 });
    B.trunk({ pos: [mix(-0.02, -0.02, s), mix(STAND - 0.02, 0.5, s), 0], pitch: mix(-2, -1, s), neck: [0, 0, 0] });
    const fx = 0.42;
    feet(B, { x: mix(fx, fx, s), w: 0.13, out: 8 });
    for (const sd of SIDES) B.hang(sd, 0.02, 0.06, 8);
    const wx = -0.13;
    return [box([wx - 0.05, 0.95, 0], [0.08, 1.9, 1.0], "machine", undefined, 0.01, 0)];
  },
});

def({
  id: "sissy-squat-weighted", title: "Sissy Squat (Weighted)", nl: "Sissy squat (met gewicht)", group: "Benen", muscles: mus("quadriceps|abs"), equipment: "Halterschijf",
  pose(t, B) {
    const s = repDown(t);
    const th = mix(6, 62, s), tt = mix(4, 46, s); // shin forward tilt, thigh back tilt
    const heel = mix(10, 48, s);
    const ft = B.foot("ball", [0.12, 0, 0.12], [1, 0, 0], heel);
    const A = ft.ankle;
    const K = add(A, [DIM.shin * Math.sin(rad(th)), DIM.shin * Math.cos(rad(th)), 0]);
    const H = add(K, [-DIM.thigh * Math.sin(rad(tt)), DIM.thigh * Math.cos(rad(tt)), 0]);
    B.trunk({ pos: [H[0], H[1] + DIM.hipDrop, 0], pitch: -tt, neck: [tt * 0.6, 0, 0] });
    for (const sd of SIDES) {
      const f = B.foot("ball", [0.12, 0, sg(sd) * 0.12], [1, 0, sg(sd) * 0.05], heel);
      B.leg(sd, f.ankle, [1, 0.2, sg(sd) * 0.1], f);
    }
    return holdLoad(B, "plate-chest");
  },
});

function hackSquat(B, s, o = {}) {
  const ang = o.ang ?? 48; // sled incline from horizontal
  const dir = [Math.cos(rad(ang)), -Math.sin(rad(ang)), 0]; // down the rails (forward/down)
  const travel = mix(0, o.travel ?? 0.46, s);
  const p0 = [-0.12, 0.98, 0];
  const pos = add(p0, mul(dir, travel));
  B.trunk({ pos, pitch: -(90 - ang) + 8, lumbar: [-2, 0, 0], neck: [10, 0, 0] });
  const pf = [0.42, 0.22, 0];
  const up = norm([-Math.sin(rad(o.plat ?? 18)), Math.cos(rad(o.plat ?? 18)), 0]);
  for (const sd of SIDES) B.stand(sd, add(pf, [0, 0, sg(sd) * 0.14]), toeDir(sd, 15), [0.6, 1, sg(sd) * 0.3], 0, "flat", up);
  for (const sd of SIDES) B.arm(sd, B.pt("thorax", [0.02, 0.33, sg(sd) * 0.2]), B.dir("thorax", [0.5, -1, sg(sd) * 0.4]));
  // sled + pads move with the body, frame static
  const back = B.pt("thorax", [-0.16, 0.12, 0]);
  const R = [norm(B.dir("thorax", [1, 0, 0])), norm(B.dir("thorax", [0, 1, 0])), [0, 0, 1]];
  const P = [
    { k: "box", c: back, R, s: [0.07, 0.85, 0.36], m: "pad", rr: 0.025, fit: 1 },
    ...SIDES.map((sd) => ell(B.pt("thorax", [-0.04, 0.33, sg(sd) * 0.13]), [0.075, 0.05, 0.07], "pad")),
  ];
  const r0 = add(p0, [-0.3, 0.3, 0]);
  for (const k of [-1, 1]) P.push(cyl(add(r0, [0, 0, k * 0.3]), add(add(r0, mul(dir, 1.2)), [0, 0, k * 0.3]), 0.03, 0.03, "frame"));
  P.push({ k: "box", c: [0.47, 0.17, 0], R: [norm([Math.cos(rad(o.plat ?? 18)), Math.sin(rad(o.plat ?? 18)), 0]), up, [0, 0, 1]], s: [0.5, 0.05, 0.7], m: "frame", rr: 0.01, fit: 0 });
  P.push(box([0.1, 0.04, 0], [1.3, 0.08, 0.8], "machine"));
  return P;
}
def({ id: "hack-squat-machine", title: "Hack Squat (Machine)", nl: "Hack squat (machine)", group: "Benen", muscles: mus("quadriceps|glutes,adductors"), equipment: "Machine", cam: { az: 25, el: 8 }, aliases: ["Hack Squat Machine"], pose: (t, B) => hackSquat(B, repDown(t)) });
def({ id: "pendulum-squat-machine", title: "Pendulum Squat (Machine)", nl: "Pendulum squat (machine)", group: "Benen", muscles: mus("quadriceps|glutes,adductors"), equipment: "Machine", cam: { az: 25, el: 8 }, pose: (t, B) => hackSquat(B, repDown(t), { ang: 62, travel: 0.5, plat: 28 }) });

def({
  id: "hack-squat", title: "Hack Squat", nl: "Hack squat (stang achter benen)", group: "Benen", muscles: mus("quadriceps|glutes,hamstrings,forearms"), equipment: "Stang", cam: { az: 40, el: 8 },
  pose(t, B) {
    const s = repDown(t);
    const lean = mix(6, 22, s);
    B.trunk({ pos: [mix(0.0, 0.08, s), mix(STAND - 0.01, 0.56, s), 0], pitch: lean, neck: [-lean * 0.5, 0, 0] });
    feet(B, { x: 0.08, w: 0.14, out: 15 });
    const P = [];
    const by = Math.max(0.24, B.shoulder("L")[1] - ARM * 0.97);
    const bar = [B.F.pelvis.o[0] - 0.17, by, 0];
    gripBar(B, bar, 0.24, (sd) => [1, -0.2, sg(sd) * 0.4]);
    P.push(...barbell(bar));
    return P;
  },
});

def({
  id: "belt-squat-machine", title: "Belt Squat (Machine)", nl: "Belt squat (machine)", group: "Benen", muscles: mus("quadriceps,glutes|adductors,hamstrings"), equipment: "Machine",
  pose(t, B) {
    const s = repDown(t);
    const lean = mix(4, 20, s);
    B.trunk({ pos: [mix(0, -0.12, s), mix(STAND - 0.01 + 0.2, 0.62, s), 0], pitch: lean, neck: [-lean * 0.5, 0, 0] });
    feet(B, { x: 0.05, w: 0.2, out: 22, y: 0.2 });
    for (const sd of SIDES) B.arm(sd, [0.5, 1.05, sg(sd) * 0.22], [-0.3, -1, sg(sd) * 0.8]);
    const belt = B.pt("pelvis", [0, 0.05, 0]);
    return [
      { k: "tor", c: belt, R: [B.dir("pelvis", [1, 0, 0]), B.dir("pelvis", [0, 0, -1]), B.dir("pelvis", [0, 1, 0])], R0: 0.15, r: 0.018, m: "iron", fit: 0 },
      cyl(add(belt, [0, -0.05, 0]), [0.0, 0.2, 0], 0.012, 0.012, "steel"),
      box([0, 0.1, 0], [0.9, 0.2, 0.75], "machine"), ...SIDES.map((sd) => cyl([0.5, 1.05, sg(sd) * 0.3], [0.5, 1.05, sg(sd) * 0.12], 0.02, 0.02, "steel")),
      ...SIDES.map((sd) => cyl([0.55, 0.2, sg(sd) * 0.3], [0.55, 1.08, sg(sd) * 0.3], 0.03, 0.03, "frame")),
    ];
  },
});

// thrusters: front squat then press
function thruster(B, t, kind) {
  const s = keys(t, [[0, 0], [0.08, 0], [0.38, 1], [0.44, 1], [0.6, 0], [1, 0]]);
  const press = keys(t, [[0, 0], [0.5, 0], [0.66, 1], [0.8, 1], [0.96, 0], [1, 0]]);
  const lean = mix(3, 20, s);
  const tr = { pos: [0, mix(STAND - 0.01, 0.52, s), 0], pitch: lean, lumbar: [-3 * press, 0, 0], neck: [-lean * 0.55 - 6 * press, 0, 0] };
  balanceX(B, tr, (B) => B.pt("thorax", [0.1, 0.25, 0]), 0.05);
  feet(B, { x: 0.05, w: 0.15, out: 18, pitch: 0 });
  const P = [];
  if (kind === "bb") {
    const rack = B.pt("thorax", [0.135, 0.262, 0]);
    const sh = B.shoulder("L");
    const over = [lerp(B.shoulder("L"), B.shoulder("R"), 0.5)[0] - 0.02, sh[1] + Math.sqrt(ARM * ARM * 0.98 - 0.06), 0];
    const bar = lerp(rack, over, press);
    for (const sd of SIDES) B.arm(sd, add(bar, [0, 0, sg(sd) * mix(0.21, 0.4, press)]), add(B.dir("thorax", [mix(1, -0.3, press), mix(-0.05, -1, press), 0]), [0, 0, sg(sd) * 0.5]));
    P.push(...barbell(bar));
  } else {
    for (const sd of SIDES) {
      const rack = B.pt("thorax", [0.1, 0.31, sg(sd) * 0.18]);
      const sh = B.shoulder(sd);
      const over = add(sh, [-0.01, ARM * 0.96, sg(sd) * 0.04]);
      const g = lerp(rack, over, press);
      B.arm(sd, g, [mix(0.6, -0.2, press), -1, sg(sd) * 0.6]);
      P.push(...kettlebell(g, lerp([1, 0.4, 0], [0.25, 1, 0], press), [0, 0, 1]));
    }
  }
  return P;
}
def({ id: "thruster-barbell", title: "Thruster (Barbell)", nl: "Thruster (stang)", group: "Olympisch", muscles: mus("quadriceps,glutes,shoulders_front|triceps,shoulders_side,abs"), equipment: "Stang", dur: 2.8, aliases: ["Thruster"], pose: (t, B) => thruster(B, t, "bb") });
def({ id: "thruster-kettlebell", title: "Thruster (Kettlebell)", nl: "Thruster (kettlebell)", group: "Olympisch", muscles: mus("quadriceps,glutes,shoulders_front|triceps,shoulders_side,abs"), equipment: "Kettlebell", dur: 2.8, pose: (t, B) => thruster(B, t, "kb") });

def({
  id: "wall-ball", title: "Wall Ball", nl: "Wall ball", group: "Cardio", muscles: mus("quadriceps,glutes,shoulders_front|triceps,abs"), equipment: "Medicijnbal", dur: 2.6, cam: { az: 35, el: 6, zoom: 0.92 },
  pose(t, B) {
    const s = keys(t, [[0, 0], [0.3, 1], [0.36, 1], [0.5, 0.1], [0.56, 0], [0.86, 0], [0.94, 0.4], [1, 0]]);
    const lean = mix(3, 22, s);
    const tr = { pos: [0, mix(STAND - 0.01, 0.52, s), 0], pitch: lean, neck: [-lean * 0.5 - 10, 0, 0] };
    balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0.2, 0.2, 0]), 0.6), 0.05);
    feet(B, { x: 0.05, w: 0.16, out: 18 });
    const chest = B.pt("thorax", [0.25, 0.2, 0]);
    const release = keys(t, [[0, 0], [0.42, 0], [0.56, 1], [0.6, 1], [1, 1]]);
    const hands = lerp(chest, add(B.shoulder("L"), [0.25, 0.5, -0.165]), release * (t < 0.66 ? 1 : 0) + (t >= 0.66 ? keys(t, [[0.66, 1], [0.8, 0.3], [0.9, 0], [1, 0]]) : 0));
    // ball: in hands, flies up, comes back
    let ball;
    if (t < 0.56) ball = chest;
    else if (t < 0.86) { const u = (t - 0.56) / 0.3; ball = add(add(B.shoulder("L"), [0.35, 0.55, -0.165]), [0.1 * Math.sin(Math.PI * u), 0.7 * Math.sin(Math.PI * u), 0]); }
    else ball = lerp(add(B.shoulder("L"), [0.33, 0.52, -0.165]), chest, smooth(0.86, 1, t));
    const hp = t < 0.56 || t > 0.86 ? ball : hands;
    for (const sd of SIDES) B.arm(sd, add(hp, [-0.02, -0.02, sg(sd) * 0.13]), [-0.2, -1, sg(sd) * 0.9]);
    return [ell(ball, 0.14, "ball", undefined, 0), box([1.05, 1.5, 0], [0.06, 3.0, 1.0], "machine")];
  },
});

def({
  id: "landmine-squat-and-press", title: "Landmine Squat and Press", nl: "Landmine squat en press", group: "Hele lichaam", muscles: mus("quadriceps,glutes,shoulders_front|triceps,chest,abs"), equipment: "Stang", cam: { az: 40, el: 10, zoom: 0.95 },
  pose(t, B) {
    const s = keys(t, [[0, 0], [0.08, 0], [0.38, 1], [0.44, 1], [0.6, 0], [1, 0]]);
    const press = keys(t, [[0, 0], [0.55, 0], [0.7, 1], [0.8, 1], [0.95, 0], [1, 0]]);
    const lean = mix(8, 18, s);
    const tr = { pos: [0, mix(STAND - 0.01, 0.55, s), 0], pitch: lean + press * 6, neck: [-lean * 0.5, 0, 0] };
    balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0.2, 0.2, 0]), 0.6), 0.02);
    feet(B, { x: 0.0, w: 0.16, out: 18 });
    const pivot = [1.9, 0.04, 0];
    const chest = B.pt("thorax", [0.25, 0.24, 0]);
    const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
    const top = add(sh, mul(norm(sub(add(sh, [0.6, 0.35, 0]), sh)), ARM * 0.95));
    const end = lerp(chest, top, press);
    for (const sd of SIDES) B.arm(sd, add(end, [0, -0.01 * sd.length, sg(sd) * 0.035]), [-0.2, -1, sg(sd) * 0.6]);
    const dir = norm(sub(end, pivot));
    return [cyl(pivot, add(end, mul(dir, 0.25)), 0.015, 0.015, "steel"), cyl(add(end, mul(dir, -0.25)), add(end, mul(dir, 0.05)), 0.025, 0.025, "steel"), cyl(add(end, mul(dir, -0.24)), add(end, mul(dir, -0.2)), 0.2, 0.2, "rubber"), box(pivot, [0.2, 0.08, 0.2], "frame")];
  },
});

def({
  id: "squat-row", title: "Squat Row", nl: "Squat row", group: "Hele lichaam", muscles: mus("quadriceps,glutes,upper_back|lats,biceps"), equipment: "Kabel", cam: { az: 35, el: 8 },
  pose(t, B) {
    const s = keys(t, [[0, 0], [0.32, 1], [0.38, 1], [0.6, 0], [1, 0]]);
    const row = keys(t, [[0, 0], [0.55, 0], [0.72, 1], [0.82, 1], [0.97, 0], [1, 0]]);
    const lean = mix(0, 22, s);
    B.trunk({ pos: [mix(0, -0.2, s), mix(STAND - 0.02, 0.52, s), 0], pitch: lean, neck: [-lean * 0.5, 0, 0], scapL: [0, mix(0.03, -0.035, row)], scapR: [0, mix(0.03, -0.035, row)] });
    feet(B, { x: 0.05, w: 0.15, out: 15 });
    const tw = cableTower([1.35, 0, 0], 1.0, [-1, 0, 0]);
    const P = [...tw.prims];
    const ext = add(B.pt("thorax", [0, 0.22, 0]), [ARM * 0.95, 0, 0]);
    const pulled = B.pt("thorax", [0.25, 0.12, 0]);
    const h = lerp(ext, pulled, row);
    h[1] = mix(h[1], 1.0, 0.2);
    for (const sd of SIDES) B.arm(sd, add(h, [0, 0, sg(sd) * 0.05]), [-1, -0.3, sg(sd) * 0.8]);
    P.push(cable(tw.pulley, h), ...dHandleAt(h));
    return P;
  },
});
function dHandleAt(h) { return [cyl(add(h, [0, 0, -0.07]), add(h, [0, 0, 0.07]), 0.016, 0.016, "steel")]; }

// ---------- pistol ----------
function pistol(B, s, assisted) {
  const lean = mix(4, assisted ? 18 : 30, s);
  const tr = { pos: [0, mix(STAND - 0.01, 0.4, s), 0.03], pitch: lean, lumbar: [mix(0, 10, s), 0, 0], neck: [-lean * 0.4, 0, 0] };
  balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0.25, 0.2, 0]), assisted ? 0.4 : 0.55), 0.06);
  B.stand("L", [0.06, 0, 0.1], toeDir("L", 8), [1, 0, 0.15]);
  const flex = mix(25, 85, s);
  B.legFK("R", [Math.sin(rad(flex)), -Math.cos(rad(flex)), -0.08], mix(15, 4, s), [-1, 0, 0], null, 20);
  const P = [];
  if (assisted) {
    for (const sd of SIDES) B.arm(sd, [0.62, mix(1.05, 0.8, s), sg(sd) * 0.14], [-0.3, -1, sg(sd) * 0.7]);
    P.push(cyl([0.66, 0, 0], [0.66, 1.4, 0], 0.04, 0.04, "frame"));
  } else for (const sd of SIDES) B.armFK(sd, [Math.sin(rad(mix(60, 88, s))), -Math.cos(rad(mix(60, 88, s))), sg(sd) * 0.1], 5, [0, 1, 0]);
  return P;
}
def({ id: "pistol-squat", title: "Pistol Squat", nl: "Pistol squat", group: "Benen", muscles: mus("quadriceps,glutes|abs,hamstrings,hip_flexors"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 8 }, pose: (t, B) => pistol(B, repDown(t), false) });
def({ id: "assisted-pistol-squats", title: "Assisted Pistol Squats", nl: "Pistol squat (met steun)", group: "Benen", muscles: mus("quadriceps,glutes|abs,hamstrings"), equipment: "Lichaamsgewicht", cam: { az: 25, el: 8 }, pose: (t, B) => pistol(B, repDown(t), true) });

// ---------- lunges ----------
/** Split stance: front foot (L) at fx, back foot (R) ball at bx. s 0=top, 1=bottom. */
function split(B, s, o = {}) {
  const front = o.front || "L", back = front === "L" ? "R" : "L";
  const fx = o.fx ?? 0.36, bx = o.bx ?? -0.5, w = o.w ?? 0.1;
  const lean = mix(o.lean0 ?? 3, o.lean1 ?? 8, s);
  const yTop = o.top ?? 0.8, yBot = o.bottom ?? 0.5;
  B.trunk({ pos: [mix(o.x0 ?? -0.04, o.x1 ?? -0.04, s), mix(yTop, yBot, s) + (o.dy || 0), o.z ?? 0], pitch: lean, neck: [-lean * 0.5, 0, 0], yaw: o.yaw || 0 });
  B.stand(front, [fx, o.fy ?? 0, sg(front) * w], toeDir(front, 6), [1, 0, sg(front) * 0.15]);
  if (o.backOnBench) {
    B.leg(back, [bx + 0.05, 0.48, sg(back) * w], [1, -0.6, 0], { f: norm([-1, -0.15, 0]), u: norm([0.15, -1, 0]) });
  } else {
    const heel = mix(o.heel0 ?? 45, o.heel1 ?? 58, s);
    B.stand(back, [bx, 0, sg(back) * (o.bw ?? w)], toeDir(back, 4), [1, -0.5, sg(back) * 0.1], heel, "ball");
  }
}

function lungeSeq(B, s, o) {
  // forward or reverse lunge from standing: step (0..0.35) then descend
  const step = smooth(0, 0.38, s), dn = smooth(0.3, 1, s);
  const L = o.front || "L", R = L === "L" ? "R" : "L";
  const dirF = o.reverse ? 0 : 1; // which foot moves
  // stance geometry at the bottom
  const fx = 0.36, bx = -0.5, w = 0.1;
  const fxNow = o.reverse ? fx : mix(-0.02, fx, step);
  const bxNow = o.reverse ? mix(-0.02 + 0.14, bx, step) : bx;
  const yTop = mix(STAND - 0.01, 0.8, step);
  const lean = mix(2, o.lean1 ?? 8, dn);
  const x = o.reverse ? mix(fx - 0.4 + 0.02, -0.04, step) : mix(bx + 0.46, -0.04, step);
  B.trunk({ pos: [x, mix(yTop, 0.5, dn), 0], pitch: lean, neck: [-lean * 0.5, 0, 0] });
  // moving foot arcs
  const lift = Math.sin(Math.PI * step) * 0.07;
  if (o.reverse) {
    B.stand(L, [fx, 0, sg(L) * w], toeDir(L, 6), [1, 0, sg(L) * 0.15]);
    const p = mix(0, 45, step) + 13 * dn;
    B.stand(R, [bxNow, lift, sg(R) * w], toeDir(R, 4), [1, -0.5, sg(R) * 0.1], p, "ball");
  } else {
    B.stand(L, [fxNow, lift, sg(L) * w], toeDir(L, 6), [1, 0, sg(L) * 0.15], step < 0.9 ? -8 * Math.sin(Math.PI * step) : 0, step < 0.85 ? "ball" : "flat");
    B.stand(R, [bx, 0, sg(R) * w], toeDir(R, 4), [1, -0.5, sg(R) * 0.1], mix(0, 45, step) + 13 * dn, "ball");
  }
}
// absolute-x versions: keep the planted foot fixed
function reverseLunge(B, s, o = {}) {
  const step = smooth(0, 0.38, s), dn = smooth(0.32, 1, s);
  const L = o.front || "L", R = L === "L" ? "R" : "L", w = 0.1;
  const fx = 0.2, bx = fx - 0.86;
  const lean = mix(2, o.lean1 ?? 8, dn);
  const x = mix(fx - 0.03 - 0.02, fx - 0.4, step);
  const y = mix(STAND - 0.01, 0.8, step * 0.8);
  B.trunk({ pos: [x, mix(y, 0.5, dn) + (o.dy || 0), 0], pitch: lean, neck: [-lean * 0.5, 0, 0] });
  B.stand(L, [fx, o.fy ?? 0, sg(L) * w], toeDir(L, 6), [1, 0, sg(L) * 0.15]);
  const lift = Math.sin(Math.PI * step) * 0.06;
  B.stand(R, [mix(fx, bx, step), lift, sg(R) * w], toeDir(R, 4), [1, -0.5, sg(R) * 0.1], mix(0, 46, step) + 12 * dn, step < 0.15 ? "flat" : "ball");
}
function forwardLunge(B, s, o = {}) {
  const step = smooth(0, 0.4, s), dn = smooth(0.32, 1, s);
  const L = o.front || "L", R = L === "L" ? "R" : "L", w = 0.1;
  const bx = -0.35, fx = bx + 0.86;
  const lean = mix(2, o.lean1 ?? 8, dn);
  const x = mix(bx + 0.05, fx - 0.4, step);
  const y = mix(STAND - 0.01, 0.8, step * 0.8);
  B.trunk({ pos: [x, mix(y, 0.5, dn) + (o.dy || 0), 0], pitch: lean, neck: [-lean * 0.5, 0, 0] });
  const lift = Math.sin(Math.PI * step) * 0.07;
  B.stand(L, [mix(bx + 0.14, fx, step), lift, sg(L) * w], toeDir(L, 6), [1, 0, sg(L) * 0.15], step > 0.1 && step < 0.92 ? -10 * Math.sin(Math.PI * step) : 0, step > 0.1 && step < 0.85 ? "heel" : "flat");
  B.stand(R, [bx + 0.14 * (1 - smooth(0, 0.2, step)), 0, sg(R) * w], toeDir(R, 4), [1, -0.5, sg(R) * 0.1], mix(0, 46, step) + 12 * dn, step < 0.1 ? "flat" : "ball");
}

const LUNGES = [
  ["Lunge", "Lunge", forwardLunge, "bw-hips", ["Forward Lunge", "Bodyweight Lunge"]],
  ["Lunge (Barbell)", "Lunge (stang)", forwardLunge, "bb-back"],
  ["Lunge (Dumbbell)", "Lunge (dumbbells)", forwardLunge, "db-side", ["Dumbbell Lunge"]],
  ["Reverse Lunge", "Reverse lunge", reverseLunge, "bw-hips"],
  ["Reverse Lunge (Barbell)", "Reverse lunge (stang)", reverseLunge, "bb-back"],
  ["Reverse Lunge (Dumbbell)", "Reverse lunge (dumbbells)", reverseLunge, "db-side", ["Dumbbell Reverse Lunge"]],
  ["Overhead Dumbbell Lunge", "Lunge met dumbbells boven het hoofd", forwardLunge, "db-overhead"],
];
for (const [title, nl, fn, load, aliases] of LUNGES) {
  def({
    id: slug(title), title, nl, group: "Benen", muscles: mus("quadriceps,glutes|hamstrings,adductors,calves"), equipment: eqOf(load), aliases, cam: { az: 22, el: 8 }, dur: 3.2,
    pose(t, B) { const s = rep(t, { hold0: 0.05, go: 0.45, hold1: 0.06 }); fn(B, s, { lean1: load === "bb-back" ? 10 : 6 }); return holdLoad(B, load, { world: false, handOut: 0.07 }); },
  });
}

def({
  id: "smith-machine-reverse-lunge", title: "Smith Machine Reverse Lunge", nl: "Reverse lunge (smithmachine)", group: "Benen", muscles: mus("glutes,quadriceps|hamstrings,adductors"), equipment: "Smithmachine", cam: { az: 22, el: 8 }, dur: 3.2,
  aliases: ["Smith Machine Deficit Reverse Lunge", "Smith Machine Reverse Lunge"],
  pose(t, B) {
    const s = rep(t, { hold0: 0.05, go: 0.45, hold1: 0.06 });
    const step = smooth(0, 0.4, s), dn = smooth(0.32, 1, s);
    B.trunk({ pos: [-0.02, mix(mix(0.86, 0.8, step), 0.56, dn), 0], pitch: mix(4, 10, dn), neck: [-4, 0, 0] });
    B.stand("L", [0.34, 0.08, 0.1], toeDir("L", 6), [1, 0, 0.15]);
    B.stand("R", [mix(0.0, -0.52, step), Math.sin(Math.PI * step) * 0.06, -0.1], toeDir("R", 4), [1, -0.5, -0.1], mix(0, 46, step) + 12 * dn, step < 0.15 ? "flat" : "ball");
    const bar = B.pt("thorax", [-0.105, 0.25, 0]);
    return [...holdLoad(B, "bb-back", {}), ...smithRails(-0.1), box([0.32, 0.04, 0.1], [0.45, 0.08, 0.4], "pad")];
  },
});

def({
  id: "split-squat-dumbbell", title: "Split Squat (Dumbbell)", nl: "Split squat (dumbbells)", group: "Benen", muscles: mus("quadriceps,glutes|hamstrings,adductors"), equipment: "Dumbbell", cam: { az: 22, el: 8 }, aliases: ["Split Squat"],
  pose(t, B) { split(B, repDown(t), {}); return holdLoad(B, "db-side", { handOut: 0.07 }); },
});
def({
  id: "bulgarian-split-squat", title: "Bulgarian Split Squat", nl: "Bulgarian split squat", group: "Benen", muscles: mus("quadriceps,glutes|hamstrings,adductors"), equipment: "Bank", cam: { az: 22, el: 8 }, aliases: ["Bulgarian Split Squat", "Dumbbell Bulgarian Split Squat"],
  pose(t, B) {
    const s = repDown(t);
    split(B, s, { fx: 0.32, bx: -0.62, backOnBench: true, top: 0.86, bottom: 0.52, lean0: 6, lean1: 14, x0: -0.06, x1: -0.07 });
    return [...holdLoad(B, "db-side", { out: 0.07 }), ...bench([-0.78, 0.45, -0.1], { dir: [1, 0, 0], L: 0.7 })];
  },
});
def({
  id: "smith-machine-bulgarian-split-squat", title: "Smith Machine Bulgarian Split Squat", nl: "Bulgarian split squat (smithmachine)", group: "Benen", muscles: mus("quadriceps,glutes|hamstrings,adductors"), equipment: "Smithmachine", cam: { az: 22, el: 8 },
  aliases: ["Smith Machine Bulgarain Split Squat", "Smith Machine Bulgarian Split Squat"],
  pose(t, B) {
    const s = repDown(t);
    split(B, s, { fx: 0.32, bx: -0.62, backOnBench: true, top: 0.86, bottom: 0.52, lean0: 6, lean1: 12, x0: -0.06, x1: -0.07 });
    const bar = B.pt("thorax", [-0.105, 0.25, 0]);
    return [...holdLoad(B, "bb-back"), ...smithRails(-0.1), ...bench([-0.78, 0.45, -0.1], { dir: [1, 0, 0], L: 0.7 })];
  },
});

def({
  id: "curtsy-lunge-dumbbell", title: "Curtsy Lunge (Dumbbell)", nl: "Curtsy lunge (dumbbells)", group: "Billen", muscles: mus("glutes,quadriceps|adductors,abductors,hamstrings"), equipment: "Dumbbell", cam: { az: 60, el: 8 }, dur: 3.2,
  aliases: ["Deficit Dumbbell Curtsy Lunge", "Curtsy Lunge"],
  pose(t, B) {
    const s = rep(t, { hold0: 0.05, go: 0.45, hold1: 0.06 });
    const step = smooth(0, 0.38, s), dn = smooth(0.32, 1, s);
    B.trunk({ pos: [mix(0, -0.1, step), mix(mix(STAND - 0.01, 0.82, step * 0.7), 0.54, dn), mix(0, 0.07, step)], pitch: mix(2, 10, dn), yaw: -6 * step, neck: [-4, 0, 0] });
    B.stand("L", [0.1, 0, 0.11], toeDir("L", 8), [1, 0, 0.05]);
    const lift = Math.sin(Math.PI * step) * 0.06;
    B.stand("R", [mix(0.1, -0.5, step), lift, mix(-0.11, 0.26, step)], toeDir("R", 10), [1, -0.6, 0.3], mix(0, 50, step) + 8 * dn, step < 0.12 ? "flat" : "ball");
    return holdLoad(B, "db-side", { handOut: 0.07 });
  },
});

function lateral(B, s, o = {}) {
  // step out to the left and sit into the left hip, right leg straight
  const step = o.static ? 1 : smooth(0, 0.35, s), dn = o.static ? s : smooth(0.3, 1, s);
  const wide = 0.52;
  B.trunk({ pos: [mix(0, -0.12, dn), mix(STAND - 0.02, mix(0.82, o.deep ? 0.42 : 0.52, dn), step), mix(0, 0.3, dn) * (o.side === "R" ? -1 : 1)], pitch: mix(3, o.deep ? 26 : 32, dn), roll: 0, neck: [-12 * dn, 0, 0] });
  const S = o.side === "R" ? "R" : "L", O = S === "L" ? "R" : "L";
  B.stand(S, [0.02, Math.sin(Math.PI * step) * 0.06 * (o.static ? 0 : 1), sg(S) * mix(0.1, wide, step)], toeDir(S, 18), [1, 0, sg(S) * 0.4]);
  if (o.deep) {
    const ft = B.foot("heel", [0.02, 0, sg(O) * wide], toeDir(O, 10), -dn * 70, [0, 1, 0]);
    B.leg(O, ft.ankle, [0, 1, 0], ft);
  } else B.stand(O, [0.02, 0, sg(O) * 0.1 + sg(O) * 0.0], toeDir(O, 10), [1, 0.2, 0]);
}
def({
  id: "lateral-lunge", title: "Lateral Lunge", nl: "Laterale lunge", group: "Benen", muscles: mus("quadriceps,glutes,adductors|hamstrings"), equipment: "Lichaamsgewicht", cam: { az: 80, el: 8 }, dur: 3.2, aliases: ["Side Lunge"],
  pose(t, B) { lateral(B, rep(t, { hold0: 0.05, go: 0.45, hold1: 0.06 })); return holdLoad(B, "bw-chest"); },
});
function cossack(B, t, load) {
  const ph = keys(t, [[0, 0], [0.08, 0], [0.38, 1], [0.48, 1], [0.58, 0], [0.62, 0], [0.88, -1], [0.96, -1], [1, 0]]);
  const s = Math.abs(ph), S = ph >= 0 ? "L" : "R", O = S === "L" ? "R" : "L";
  const wide = 0.5;
  B.trunk({ pos: [mix(0.0, -0.14, s), mix(0.86, 0.42, s), sg(S) * mix(0, 0.34, s)], pitch: mix(5, 30, s), neck: [-14 * s, 0, 0] });
  B.stand(S, [0.02, 0, sg(S) * wide], toeDir(S, 25), [1, 0, sg(S) * 0.5]);
  const ft = B.foot("heel", [0.02, 0, sg(O) * wide], toeDir(O, 15), -s * 80);
  B.leg(O, ft.ankle, [0.3, 1, 0], ft);
  return holdLoad(B, load);
}
def({ id: "lateral-squat", title: "Lateral Squat", nl: "Laterale squat", group: "Benen", muscles: mus("quadriceps,glutes,adductors|hamstrings"), equipment: "Lichaamsgewicht", cam: { az: 82, el: 8 }, dur: 4, pose: (t, B) => cossack(B, t, "bw-chest") });
def({ id: "cossack-squat", title: "Cossack Squat", nl: "Cossack squat", group: "Benen", muscles: mus("adductors,quadriceps,glutes|hamstrings"), equipment: "Lichaamsgewicht", cam: { az: 82, el: 8 }, dur: 4, pose: (t, B) => cossack(B, t, "kb-goblet") });

def({
  id: "jumping-lunge", title: "Jumping Lunge", nl: "Jumping lunge", group: "Cardio", muscles: mus("quadriceps,glutes|calves,hamstrings"), equipment: "Lichaamsgewicht", cam: { az: 22, el: 8 }, dur: 2.2,
  pose(t, B) {
    const half = t < 0.5 ? 0 : 1, h = (t % 0.5) / 0.5;
    const front = half === 0 ? "L" : "R";
    const dn = keys(h, [[0, 1], [0.15, 1], [0.35, 0.3], [0.5, 0.0], [0.7, 0.3], [0.85, 1], [1, 1]]);
    const air = h > 0.32 && h < 0.72 ? Math.sin(Math.PI * (h - 0.32) / 0.4) : 0;
    const sw = smooth(0.35, 0.7, h);
    const fA = mix(0.36, -0.5, sw), fB = mix(-0.5, 0.36, sw);
    const back = front === "L" ? "R" : "L";
    B.trunk({ pos: [-0.04, mix(0.8, 0.5, dn) + air * 0.18, 0], pitch: 6, neck: [-3, 0, 0] });
    const airY = air * 0.12;
    B.stand(front, [fA, airY, sg(front) * 0.1], toeDir(front, 6), [1, 0, 0], sw > 0.4 ? mix(0, 50, (sw - 0.4) / 0.6) : 0, sw > 0.4 ? "ball" : "flat");
    B.stand(back, [fB, airY, sg(back) * 0.1], toeDir(back, 6), [1, -0.3, 0], sw < 0.6 ? mix(50, 0, sw / 0.6) : 0, sw < 0.6 ? "ball" : "flat");
    for (const sd of SIDES) {
      const a = (sd === front ? 1 : -1) * mix(-30, 30, sw);
      B.armFK(sd, [Math.sin(rad(a)), -Math.cos(rad(a)), sg(sd) * 0.15], 70, [1, 0.3, 0]);
    }
    return [];
  },
});

// walking lunge: camera follows, feet slide back while planted
def({
  id: "walking-lunge", title: "Walking Lunge", nl: "Walking lunge", group: "Benen", muscles: mus("quadriceps,glutes|hamstrings,adductors,calves"), equipment: "Lichaamsgewicht", cam: { az: 22, el: 8 }, dur: 4.4,
  pose(t, B) { walkingLunge(B, t); return holdLoad(B, "bw-hips"); },
});
def({
  id: "walking-lunge-dumbbell", title: "Walking Lunge (Dumbbell)", nl: "Walking lunge (dumbbells)", group: "Benen", muscles: mus("quadriceps,glutes|hamstrings,adductors,calves,forearms"), equipment: "Dumbbell", cam: { az: 22, el: 8 }, dur: 4.4,
  pose(t, B) { walkingLunge(B, t); return holdLoad(B, "db-side", { handOut: 0.07 }); },
});
function walkingLunge(B, t) {
  const half = t < 0.5 ? 0 : 1, h = (t % 0.5) / 0.5;
  const front = half === 0 ? "L" : "R", back = front === "L" ? "R" : "L";
  // h: 0..0.15 bottom pause, 0.15..1 rise & step through into the next lunge
  const m = smooth(0.12, 1, h);
  const dn = keys(h, [[0, 1], [0.12, 1], [0.5, 0.05], [0.58, 0.05], [1, 1]]);
  B.trunk({ pos: [-0.04, mix(0.84, 0.5, dn), 0], pitch: mix(3, 8, dn), neck: [-4, 0, 0] });
  // planted front foot slides from front to back position
  const fx = mix(0.36, -0.5, m);
  B.stand(front, [fx, 0, sg(front) * 0.1], toeDir(front, 6), [1, 0, 0], m > 0.6 ? mix(0, 58, (m - 0.6) / 0.4) : 0, m > 0.6 ? "ball" : "flat");
  // back foot swings through to the front
  const sw = smooth(0.15, 0.9, h);
  const bx = mix(-0.5, 0.36, sw);
  const lift = Math.sin(Math.PI * sw) * 0.14;
  B.stand(back, [bx, lift, sg(back) * 0.1], toeDir(back, 6), [1, 0, 0], sw < 0.35 ? mix(58, 10, sw / 0.35) : sw < 0.85 ? mix(10, -5, (sw - 0.35) / 0.5) : 0, sw < 0.3 ? "ball" : sw < 0.95 ? "flat" : "flat");
}

// step-ups / step-downs
function stepUp(B, s, o = {}) {
  const boxTop = o.h ?? 0.45, bx = 0.32;
  const rx = keys(s, [[0, 0.02], [0.75, 0.28], [1, 0.3]]);
  const ry = keys(s, [[0, 0.86 + (boxTop - 0.45) * 0.4], [0.7, boxTop + STAND - 0.04], [1, boxTop + STAND - 0.01]]);
  const lean = keys(s, [[0, 14], [0.45, 20], [1, 2]]);
  B.trunk({ pos: [rx, ry, 0], pitch: lean, neck: [-lean * 0.4, 0, 0] });
  B.stand("L", [bx + 0.02, boxTop, 0.11], toeDir("L", 6), [1, 0, 0.2]);
  const u = smooth(0.5, 0.95, s);
  const fx = mix(-0.2, bx + 0.02, u), fy = mix(0, boxTop, u) + Math.sin(Math.PI * u) * 0.12;
  const pitch = keys(s, [[0, 0], [0.4, 25], [0.6, 30], [0.95, 0]]);
  if (o.knee && u > 0.4 && u < 1) {
    // knee drive at the top
    const k = Math.sin(Math.PI * (u - 0.4) / 0.6);
    B.legFK("R", [Math.sin(rad(70 * k)), -Math.cos(rad(70 * k)), -0.08], 60 + 30 * k, [-1, 0, 0]);
    if (k < 0.25) B.stand("R", [fx, fy, -0.11], toeDir("R", 6), [1, 0.1, -0.2], pitch * (1 - u), "ball");
  } else B.stand("R", [fx, fy, -0.11], toeDir("R", 6), [1, 0.1, -0.2], pitch * (1 - u), "ball");
  return plyoBox([bx, boxTop, 0], [0.5, boxTop, 0.62]);
}
def({ id: "step-up", title: "Step Up", nl: "Step-up", group: "Benen", muscles: mus("quadriceps,glutes|hamstrings,calves"), equipment: "Box", dur: 3.2, aliases: ["Step-up", "Box Step Up"],
  pose(t, B) { const s = rep(t, { hold0: 0.06, go: 0.42, hold1: 0.1 }); const P = stepUp(B, s); const sw = Math.sin(Math.PI * s) * 0.6; B.hang("L", -0.04 * sw, 0.04, 12); B.hang("R", 0.08 * sw, 0.04, 14); return P; } });
def({ id: "dumbbell-step-up", title: "Dumbbell Step Up", nl: "Step-up (dumbbells)", group: "Benen", muscles: mus("quadriceps,glutes|hamstrings,calves,forearms"), equipment: "Dumbbell", dur: 3.2,
  pose(t, B) { const s = rep(t, { hold0: 0.06, go: 0.42, hold1: 0.1 }); const P = stepUp(B, s); return [...P, ...holdLoad(B, "db-side", { handOut: 0.06 })]; } });
def({ id: "bodyweight-high-step-up", title: "High Step Up", nl: "Hoge step-up", group: "Benen", muscles: mus("glutes,quadriceps|hamstrings,calves"), equipment: "Box", dur: 3.4, aliases: ["Bodyweight High Step Up"],
  pose(t, B) { const s = rep(t, { hold0: 0.06, go: 0.44, hold1: 0.1 }); const P = stepUp(B, s, { h: 0.6, knee: true }); for (const sd of SIDES) B.hang(sd, 0.02, 0.04, 12); return P; } });
def({
  id: "step-down", title: "Step Down", nl: "Step-down", group: "Benen", muscles: mus("quadriceps,glutes|calves"), equipment: "Box", dur: 3,
  pose(t, B) {
    const s = rep(t, { hold0: 0.08, go: 0.42, hold1: 0.08 });
    const h = 0.42;
    B.trunk({ pos: [mix(0.02, 0.08, s), mix(h + STAND - 0.01, h + 0.62, s), 0], pitch: mix(2, 16, s), neck: [-8 * s, 0, 0] });
    B.stand("L", [0.02, h, 0.1], toeDir("L", 6), [1, 0, 0.15]);
    const ft = [mix(0.06, 0.35, s), mix(h + 0.0, 0.0, s) + Math.sin(Math.PI * s) * 0.05, -0.1];
    B.stand("R", ft, toeDir("R", 6), [1, 0.1, -0.1], mix(0, -12, s), "heel");
    for (const sd of SIDES) B.armFK(sd, [Math.sin(rad(mix(10, 70, s))), -Math.cos(rad(mix(10, 70, s))), sg(sd) * 0.12], 8, [0, 1, 0]);
    return plyoBox([0.0, h, 0], [0.42, h, 0.6]);
  },
});

// ---------- helpers ----------
export function slug(s) { return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
export function eqOf(load) {
  if (!load) return "Lichaamsgewicht";
  if (load.startsWith("bb") || load === "smith") return load === "smith" ? "Smithmachine" : "Stang";
  if (load.startsWith("db")) return "Dumbbell";
  if (load.startsWith("kb")) return "Kettlebell";
  if (load.startsWith("band")) return "Elastiek";
  if (load.startsWith("plate")) return "Halterschijf";
  if (load.startsWith("machine")) return "Machine";
  return "Lichaamsgewicht";
}
import { EX } from "./lib.js";
function EXFIX(id, fn) { const e = EX.find((x) => x.id === id); if (!e) throw new Error("EXFIX " + id); fn(e); }
