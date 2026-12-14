// Cardio, plyometrics and sports.
import { def, mus, feet, balanceX, gripBar, add, sub, mul, mix, norm, rad, lerp, STAND, sg, SIDES, toeDir, ARM, DIM, LEG, cross, dot, len } from "./lib.js";
import { holdLoad, hangWorld } from "./hold.js";
import { repDown, repUp, rep, keys, smooth, frameYX, frameXY, rotv, wave, ease } from "../engine/core.js";
import { barbell, box, cyl, ell, dumbbell, plate, kettlebell, floorMat, plyoBox, band } from "../engine/equip.js";
import { slug } from "./legs.js";
import { plank } from "./chest.js";

const LEGS = "quadriceps,glutes,calves|hamstrings,abs";
const HEEL_TO_BALL = 0.195;

/** Place a foot that rolls heel → flat → ball. hx = heel x when flat. pitch<0 heel rocker, >0 toe-off. */
function rollFoot(B, sd, hx, y, z, pitch, yaw = 0) {
  const dir = toeDir(sd, 6, yaw);
  if (pitch < 0) B.stand(sd, [hx, y, z], dir, [1, 0, sg(sd) * 0.1], pitch, "heel");
  else B.stand(sd, [hx + HEEL_TO_BALL * dir[0], y, z + HEEL_TO_BALL * dir[2]], dir, [1, 0, sg(sd) * 0.1], pitch, "ball");
}
/** Walking / running cycle, camera-follow style (feet slide back while planted). */
export function gait(B, t, o = {}) {
  const run = !!o.run;
  const step = o.step ?? (run ? 1.05 : 0.62);
  const duty = o.duty ?? (run ? 0.36 : 0.62);
  const lift = o.lift ?? (run ? 0.3 : 0.1);
  const base = o.base ?? (run ? STAND - 0.06 : STAND - 0.025);
  const bob = run ? 0.045 * Math.cos(4 * Math.PI * (t - duty / 2) + Math.PI) : -0.018 * Math.cos(4 * Math.PI * (t - duty / 2));
  const lean = o.lean ?? (run ? 9 : 3);
  const rot = (o.twist ?? (run ? 8 : 5)) * Math.sin(2 * Math.PI * t);
  const fy0 = o.floorY ?? 0;
  B.trunk({ pos: [0, base + bob + fy0, 0], pitch: lean, yaw: rot * 0.6, thoracic: [0, 0, -rot * 1.4], neck: [-lean * 0.6, 0, rot * 0.6], scapL: [0, 0], scapR: [0, 0] });
  for (const sd of SIDES) {
    const p = (t + (sd === "L" ? 0 : 0.5)) % 1;
    const z = sg(sd) * (o.width ?? 0.09);
    if (p < duty) {
      const u = p / duty;
      const hx = step / 2 - u * step - 0.08;
      const pitch = u < 0.18 ? mix(-14, 0, u / 0.18) : u > 0.62 ? mix(0, run ? 38 : 42, (u - 0.62) / 0.38) : 0;
      rollFoot(B, sd, hx, fy0, z, run && u < 0.18 ? pitch * 0.3 : pitch);
    } else {
      const u = (p - duty) / (1 - duty);
      const hx = -step / 2 - 0.08 + ease(u) * step;
      const peak = run ? 0.38 : 0.45;
      const y = lift * (u < peak ? Math.sin((Math.PI / 2) * (u / peak)) : Math.cos((Math.PI / 2) * ((u - peak) / (1 - peak))));
      const pitch = u < 0.3 ? mix(run ? 38 : 42, 20, u / 0.3) : mix(20, -10, (u - 0.3) / 0.7);
      rollFoot(B, sd, hx + (run ? -0.12 * Math.sin(Math.PI * u) : 0), y + fy0, z, pitch);
    }
  }
  if (o.arms === false) return;
  for (const sd of SIDES) {
    const p = (t + (sd === "L" ? 0.5 : 0)) % 1;
    const a = (o.armSwing ?? (run ? 38 : 18)) * Math.sin(2 * Math.PI * p - Math.PI / 2 + Math.PI / 2);
    const sw = Math.sin(2 * Math.PI * (t + (sd === "L" ? 0.5 : 0)));
    const ang = (o.armSwing ?? (run ? 40 : 20)) * sw;
    const d = norm(add(B.dir("thorax", [Math.sin(rad(ang)), -Math.cos(rad(ang)), 0]), B.dir("thorax", [0, 0, sg(sd) * 0.1])));
    B.armFK(sd, d, run ? 88 + 10 * sw : 12 + 10 * Math.max(0, sw), B.dir("thorax", [1, 0.3, -sg(sd) * 0.2]));
  }
}
def({ id: "walking", title: "Walking", nl: "Wandelen", group: "Cardio", muscles: mus("quadriceps,glutes,calves|hamstrings"), equipment: "Geen", cam: { az: 25, el: 6 }, dur: 1.2, pose: (t, B) => { gait(B, t); return []; } });
def({ id: "running", title: "Running", nl: "Hardlopen", group: "Cardio", muscles: mus(LEGS), equipment: "Geen", cam: { az: 25, el: 6 }, dur: 0.75, pose: (t, B) => { gait(B, t, { run: true }); return []; } });
def({ id: "sprints", title: "Sprints", nl: "Sprints", group: "Cardio", muscles: mus("quadriceps,glutes,hamstrings,calves"), equipment: "Geen", cam: { az: 25, el: 6 }, dur: 0.6, pose: (t, B) => { gait(B, t, { run: true, step: 1.3, lean: 16, lift: 0.4, armSwing: 55 }); return []; } });
function treadmill(x0 = -0.2) {
  return [box([x0, 0.08, 0], [1.7, 0.1, 0.7], "machine", undefined, 0.02), box([x0, 0.135, 0], [1.55, 0.01, 0.52], "mat"), ...SIDES.map((sd) => cyl([0.55, 0.12, sg(sd) * 0.32], [0.62, 1.15, sg(sd) * 0.32], 0.025, 0.025, "frame")), box([0.66, 1.2, 0], [0.12, 0.25, 0.7], "machine"), ...SIDES.map((sd) => cyl([0.62, 1.05, sg(sd) * 0.32], [0.2, 1.05, sg(sd) * 0.32], 0.02, 0.02, "frame"))];
}
def({ id: "treadmill", title: "Treadmill", nl: "Loopband", group: "Cardio", muscles: mus(LEGS), equipment: "Loopband", cam: { az: 25, el: 8 }, dur: 0.75, pose: (t, B) => { gait(B, t, { run: true, step: 0.95, floorY: 0.14 }); return treadmill(); } });
def({ id: "hiking", title: "Hiking", nl: "Hiken", group: "Cardio", muscles: mus("quadriceps,glutes,calves|hamstrings"), equipment: "Geen", cam: { az: 25, el: 6 }, dur: 1.3,
  pose: (t, B) => {
    gait(B, t, { lean: 10, step: 0.6 });
    const pack = B.pt("thorax", [-0.2, 0.12, 0]);
    return [box(pack, [0.16, 0.38, 0.28], "pad", frameYX(B.dir("thorax", [0, 1, 0]), B.dir("thorax", [1, 0, 0])), 0.04)];
  } });
def({
  id: "farmers-walk", title: "Farmers Walk", nl: "Farmer's walk", group: "Onderarmen", muscles: mus("forearms,traps|abs,glutes,quadriceps"), equipment: "Dumbbell", cam: { az: 25, el: 6 }, dur: 1.2, aliases: ["Farmer's Walk", "Farmer Carry", "Farmers Carry"],
  pose(t, B) {
    gait(B, t, { arms: false, step: 0.55, twist: 2 });
    const P = [];
    for (const sd of SIDES) { B.hang(sd, 0.0, 0.07, 3); P.push(...dumbbell(B.hand(sd), [1, 0, 0])); }
    return P;
  },
});

def({
  id: "high-knees", title: "High Knees", nl: "High knees", group: "Cardio", muscles: mus("hip_flexors,quadriceps,calves|abs,glutes"), equipment: "Geen", cam: { az: 25, el: 6 }, dur: 0.7,
  pose(t, B) {
    const bob = 0.03 * Math.abs(Math.sin(2 * Math.PI * t));
    B.trunk({ pos: [0, STAND - 0.03 + bob, 0], pitch: -2, neck: [0, 0, 0] });
    for (const sd of SIDES) {
      const ph = (t + (sd === "L" ? 0 : 0.5)) % 1;
      const k = ph < 0.5 ? Math.sin(Math.PI * ph / 0.5) : 0;
      if (k > 0.02) B.legFK(sd, norm([Math.sin(rad(85 * k)), -Math.cos(rad(85 * k)), sg(sd) * 0.05]), mix(10, 100, k), [-1, 0, 0], null, 25);
      else B.stand(sd, [0.05, 0, sg(sd) * 0.1], toeDir(sd, 6), [1, 0, 0], 20, "ball");
      const a = 45 * Math.sin(2 * Math.PI * (t + (sd === "L" ? 0.5 : 0)));
      B.armFK(sd, norm([Math.sin(rad(a)), -Math.cos(rad(a)), sg(sd) * 0.12]), 90, [1, 0.3, 0]);
    }
    return [];
  },
});
def({
  id: "high-knee-skips", title: "High Knee Skips", nl: "Skippings (A-skip)", group: "Cardio", muscles: mus("hip_flexors,calves,quadriceps|glutes"), equipment: "Geen", cam: { az: 25, el: 6 }, dur: 1.2,
  pose(t, B) {
    const air = Math.max(0, Math.sin(4 * Math.PI * t)) * 0.08;
    B.trunk({ pos: [0, STAND - 0.03 + air, 0], pitch: 2 });
    for (const sd of SIDES) {
      const ph = (t + (sd === "L" ? 0 : 0.5)) % 1;
      const k = ph < 0.5 ? Math.sin(Math.PI * ph / 0.5) : 0;
      if (k > 0.02) B.legFK(sd, norm([Math.sin(rad(90 * k)), -Math.cos(rad(90 * k)), sg(sd) * 0.05]), mix(10, 95, k), [-1, 0, 0], null, 30);
      else B.stand(sd, [0.05, air, sg(sd) * 0.1], toeDir(sd, 6), [1, 0, 0], 25, "ball");
      const a = 70 * Math.sin(2 * Math.PI * (t + (sd === "L" ? 0.5 : 0)));
      B.armFK(sd, norm([Math.sin(rad(a)), -Math.cos(rad(a)), sg(sd) * 0.12]), 80, [1, 0.3, 0]);
    }
    return [];
  },
});
def({
  id: "jumping-jack", title: "Jumping Jack", nl: "Jumping jack", group: "Cardio", muscles: mus("calves,shoulders_side|abductors,adductors,quadriceps"), equipment: "Geen", cam: { az: 82, el: 6 }, dur: 1, aliases: ["Jumping Jacks"],
  pose(t, B) {
    const s = 0.5 - 0.5 * Math.cos(2 * Math.PI * t);
    const air = Math.max(0, Math.sin(4 * Math.PI * t)) * 0.07;
    B.trunk({ pos: [0, STAND - 0.02 + air - 0.03 * s, 0] });
    for (const sd of SIDES) B.stand(sd, [0.04, air, sg(sd) * mix(0.09, 0.34, s)], toeDir(sd, mix(6, 18, s)), [1, 0, sg(sd) * 0.4], 25, "ball");
    for (const sd of SIDES) { const a = mix(10, 170, s); B.armFK(sd, norm([0.08, -Math.cos(rad(a)), sg(sd) * Math.sin(rad(a))]), 8, [0, 1, 0]); }
    return [];
  },
});
def({
  id: "jump-rope", title: "Jump Rope", nl: "Touwtjespringen", group: "Cardio", muscles: mus("calves|shoulders_front,forearms,quadriceps"), equipment: "Springtouw", cam: { az: 30, el: 6 }, dur: 0.55, aliases: ["Skipping Rope"],
  pose(t, B) {
    const air = Math.max(0, Math.sin(2 * Math.PI * t)) * 0.06;
    B.trunk({ pos: [0, STAND - 0.03 + air, 0] });
    for (const sd of SIDES) B.stand(sd, [0.05, air, sg(sd) * 0.08], toeDir(sd, 5), [1, 0, 0], 28, "ball");
    const phi = 2 * Math.PI * t + Math.PI / 2;
    const P = [];
    for (const sd of SIDES) {
      const c = B.pt("pelvis", [0.12, 0.02, sg(sd) * 0.25]);
      const h = add(c, [0.03 * Math.cos(phi), 0.03 * Math.sin(phi), 0]);
      B.arm(sd, h, [-1, 0, sg(sd) * 0.5]);
      P.push(cyl(add(h, [0, -0.02, 0]), add(h, [0, 0.09, 0]), 0.014, 0.014, "iron"));
    }
    // rope: arc from the left hand to the right hand around the body
    const hL = B.hand("L"), hR = B.hand("R");
    const mid = lerp(hL, hR, 0.5);
    const R = 0.95;
    const dir = [Math.cos(phi - Math.PI / 2), Math.sin(phi - Math.PI / 2), 0];
    const ctr = add(mid, [0, 0.55 - 0.55, 0]);
    let prev = hL;
    const N = 10;
    for (let i = 1; i <= N; i++) {
      const u = i / N;
      const z = mix(hL[2], hR[2], u);
      const bulge = Math.sin(Math.PI * u);
      const p = add([mid[0], mid[1], z], add(mul(dir, R * bulge), [0, 0, 0]));
      const q = [p[0], Math.max(0.01, p[1]), p[2]];
      P.push(cyl(prev, q, 0.005, 0.005, "rope"));
      prev = q;
    }
    return P;
  },
});

function boxJump(B, t, lateral) {
  const h = 0.5;
  const dip = keys(t, [[0, 0], [0.12, 0], [0.28, 1], [0.36, 0.2], [0.5, 0.2], [0.58, 0.8], [0.7, 0.1], [1, 0]]);
  const fly = smooth(0.32, 0.52, t);
  const air = Math.sin(Math.PI * smooth(0.32, 0.52, t)) * 0.25;
  const back = smooth(0.78, 0.98, t);
  const onBox = fly * (1 - back);
  const lean = mix(4, 34, dip);
  const baseY = mix(0, h, onBox);
  const off = lateral ? [0, 0, mix(-0.55, 0, onBox)] : [mix(-0.55, 0, onBox), 0, 0];
  const stepAir = Math.sin(Math.PI * back) * 0.06;
  B.trunk({ pos: add(off, [0, baseY + mix(STAND - 0.02, 0.6, dip) + air + stepAir, 0]), pitch: lean, neck: [-lean * 0.5, 0, 0] });
  const fy = baseY + Math.max(0, air - 0.05) + stepAir;
  for (const sd of SIDES) B.stand(sd, add(off, [0.04, fy, sg(sd) * 0.13]), toeDir(sd, 10), [1, 0, sg(sd) * 0.3], air > 0.05 ? 30 : 0, air > 0.05 ? "ball" : "flat");
  const a = keys(t, [[0, 10], [0.25, -45], [0.4, 120], [0.55, 40], [0.7, 10], [1, 10]]);
  for (const sd of SIDES) B.armFK(sd, norm([Math.sin(rad(a)), -Math.cos(rad(a)), sg(sd) * 0.12]), 20, [1, 0.3, 0]);
  return plyoBox([0.04, h, 0], [0.55, h, 0.7]);
}
def({ id: "box-jump", title: "Box Jump", nl: "Box jump", group: "Cardio", muscles: mus("quadriceps,glutes,calves|hamstrings"), equipment: "Box", cam: { az: 25, el: 6 }, dur: 3, pose: (t, B) => boxJump(B, t, false) });
def({ id: "lateral-box-jump", title: "Lateral Box Jump", nl: "Laterale box jump", group: "Cardio", muscles: mus("quadriceps,glutes,calves|abductors,adductors"), equipment: "Box", cam: { az: 75, el: 6 }, dur: 3, pose: (t, B) => boxJump(B, t, true) });
def({
  id: "frog-jumps", title: "Frog Jumps", nl: "Frog jumps", group: "Cardio", muscles: mus("quadriceps,glutes,calves|adductors"), equipment: "Geen", cam: { az: 30, el: 6 }, dur: 1.6,
  pose(t, B) {
    const dip = keys(t, [[0, 1], [0.15, 1], [0.32, 0.2], [0.68, 0.2], [0.86, 1], [1, 1]]);
    const air = Math.sin(Math.PI * smooth(0.3, 0.7, t)) * 0.35;
    const lean = mix(6, 45, dip);
    const tr = { pos: [0, mix(STAND - 0.02, 0.48, dip) + air, 0], pitch: lean, neck: [-lean * 0.5, 0, 0] };
    balanceX(B, tr, (B) => lerp(B.F.pelvis.o, B.pt("thorax", [0, 0.25, 0]), 0.5), 0.05);
    const fy = Math.max(0, air - 0.05);
    for (const sd of SIDES) B.stand(sd, [0.05, fy, sg(sd) * 0.22], toeDir(sd, 30), [1, 0, sg(sd) * 0.6], fy > 0.01 ? 35 : 0, fy > 0.01 ? "ball" : "flat");
    for (const sd of SIDES) { const sh = B.shoulder(sd); const touch = [sh[0] + 0.15, 0.04, sg(sd) * 0.12]; const upA = mix(170, 10, dip); const d = norm([Math.sin(rad(upA)) * 0.4, -Math.cos(rad(upA)), sg(sd) * 0.15]); if (dip > 0.8) B.arm(sd, touch, [-1, 0, sg(sd) * 0.4]); else B.armFK(sd, d, 10, [1, 0, 0]); }
    return [];
  },
});

function burpee(B, t, o = {}) {
  // stand → squat, hands down → jump feet back (plank) → push-up → feet in → jump up
  const ph = [0, 0.12, 0.24, 0.36, 0.5, 0.62, 0.74, 0.86, 1];
  if (t < 0.12 || t >= 0.86) {
    // standing / jump & land
    const u = t >= 0.86 ? (t - 0.86) / 0.14 : 0;
    const air = Math.sin(Math.PI * Math.min(1, u * 1.4)) * 0.2 * (t >= 0.86 ? 1 : 0);
    const dip = t < 0.12 ? smooth(0.04, 0.12, t) * 0.5 : 0;
    B.trunk({ pos: [0, STAND - 0.02 + air - dip * 0.3, 0], pitch: dip * 30 });
    for (const sd of SIDES) B.stand(sd, [0.05, Math.max(0, air - 0.05), sg(sd) * 0.13], toeDir(sd, 8), [1, 0, sg(sd) * 0.2], air > 0.05 ? 30 : 0, air > 0.05 ? "ball" : "flat");
    const a = t >= 0.86 ? mix(170, 10, smooth(0.5, 1, u)) : mix(10, 40, dip);
    for (const sd of SIDES) B.armFK(sd, norm([Math.sin(rad(a)) * 0.3, -Math.cos(rad(a)), sg(sd) * 0.15]), 10, [1, 0, 0]);
    return;
  }
  if (t < 0.24 || (t >= 0.74 && t < 0.86)) {
    // deep squat with hands on the floor
    const u = t < 0.24 ? smooth(0.12, 0.24, t) : 1 - smooth(0.74, 0.86, t);
    const tr = { pos: [0, mix(0.8, 0.5, u), 0], pitch: mix(15, 45, u), neck: [-20, 0, 0] };
    balanceX(B, tr, (B) => B.F.pelvis.o, -0.05);
    for (const sd of SIDES) B.stand(sd, [0.05, 0, sg(sd) * 0.13], toeDir(sd, 12), [1, 0, sg(sd) * 0.3], 10 * u, "ball");
    for (const sd of SIDES) { const sh = B.shoulder(sd); B.arm(sd, lerp(add(sh, [0.3, -0.4, 0]), [0.45, 0.035, sg(sd) * 0.2], u), [-1, 0, sg(sd) * 0.4], [0, 1, 0]); }
    return;
  }
  // plank / push-up
  const pu = keys(t, [[0.24, 0], [0.36, 0], [0.48, 1], [0.6, 0], [0.74, 0]]);
  plank(B, o.noPushup ? 0 : pu, { handFwd: 0.03 });
}
def({ id: "burpee", title: "Burpee", nl: "Burpee", group: "Cardio", muscles: mus("chest,quadriceps,glutes|triceps,shoulders_front,abs,calves"), equipment: "Geen", cam: { az: 28, el: 8 }, dur: 3.2, aliases: ["Burpees", "HIIT"], pose: (t, B) => { burpee(B, t); return floorMat([-0.3, 0, 0], 1.9, 0.7); } });
def({
  id: "burpee-over-the-bar", title: "Burpee Over the Bar", nl: "Burpee over de stang", group: "Cardio", muscles: mus("chest,quadriceps,glutes|triceps,shoulders_front,abs,calves"), equipment: "Stang", cam: { az: 50, el: 8 }, dur: 3.4,
  pose(t, B) {
    burpee(B, t);
    // lateral jump over the bar at the end
    const k = smooth(0.86, 1, t);
    if (k > 0) { for (const key of Object.keys(B.F)) B.F[key].o = add(B.F[key].o, [0, 0, 0]); }
    return [...barbell([0.25, 0.225, 0], [1, 0, 0]).map((p) => p), ...floorMat([-0.3, 0, 0], 1.9, 0.7)];
  },
});

def({
  id: "battle-ropes", title: "Battle Ropes", nl: "Battle ropes", group: "Cardio", muscles: mus("shoulders_front,forearms|abs,biceps,quadriceps"), equipment: "Battle ropes", cam: { az: 30, el: 10 }, dur: 0.8,
  pose(t, B) {
    const tr = { pos: [0, 0.78, 0], pitch: 18, neck: [-10, 0, 0] };
    B.trunk(tr);
    feet(B, { x: 0.05, w: 0.22, out: 14 });
    const P = [];
    const anchor = [2.6, 0.2, 0];
    for (const sd of SIDES) {
      const ph = 2 * Math.PI * (t + (sd === "L" ? 0 : 0.5));
      const g = B.pt("thorax", [0.42, -0.05 + 0.14 * Math.sin(ph), sg(sd) * 0.2]);
      B.arm(sd, g, [-0.5, -1, sg(sd) * 0.6]);
      // wavy rope
      let prev = g;
      const N = 12;
      for (let i = 1; i <= N; i++) {
        const u = i / N;
        const base = lerp(g, add(anchor, [0, 0, sg(sd) * 0.15]), u);
        const y = base[1] + 0.16 * (1 - u) * Math.sin(ph - u * 9);
        const q = [base[0], Math.max(0.02, y), base[2]];
        P.push(cyl(prev, q, 0.018, 0.018, "rope"));
        prev = q;
      }
    }
    P.push(box(anchor, [0.12, 0.4, 0.4], "frame"));
    return P;
  },
});
def({
  id: "sled-push", title: "Sled Push", nl: "Sled push", group: "Cardio", muscles: mus("quadriceps,glutes,calves|hamstrings,shoulders_front,triceps"), equipment: "Slee", cam: { az: 30, el: 8 }, dur: 1.4,
  pose(t, B) {
    gait(B, t, { lean: 48, base: 0.78, step: 0.8, duty: 0.6, lift: 0.14, arms: false, twist: 2 });
    const P = [];
    for (const sd of SIDES) { const sh = B.shoulder(sd); const g = add(sh, [0.5, -0.06, sg(sd) * 0.05]); B.arm(sd, g, [-0.4, -1, sg(sd) * 0.6]); P.push(cyl(add(g, [0, -0.08, 0]), add(g, [0, 0.12, 0]), 0.02, 0.02, "steel")); }
    const gx = B.hand("L")[0];
    P.push(box([gx + 0.25, 0.18, 0], [0.6, 0.12, 0.7], "frame"), ...SIDES.map((sd) => cyl([gx + 0.02, 0.24, sg(sd) * 0.2], [gx + 0.02, B.hand(sd)[1] + 0.1, sg(sd) * 0.2], 0.022, 0.022, "steel")), ...plate([gx + 0.25, 0.4, 0], [0, 1, 0], 0.22, 0.05), box([gx + 0.25, 0.05, 0], [0.8, 0.05, 0.75], "machine"));
    return P;
  },
});

// ---------- machines ----------
function bike(B, t, o = {}) {
  const crank = o.crank ?? [0.42, 0.32, 0];
  const r = 0.17;
  const seat = o.seat ?? [0, 0.9, 0];
  B.trunk({ pos: seat, pitch: o.lean ?? 35, neck: [-(o.lean ?? 35) * 0.7, 0, 0] });
  const P = [];
  for (const sd of SIDES) {
    const a = 2 * Math.PI * t + (sd === "L" ? 0 : Math.PI);
    const ped = add(crank, [r * Math.cos(a), r * Math.sin(a), sg(sd) * 0.12]);
    const fd = norm([1, -0.08 + 0.2 * Math.sin(a) * 0, 0]);
    const ft = B.foot("ball", ped, fd, 15 + 10 * Math.sin(a + 1));
    B.leg(sd, ft.ankle, [1, 0.3, sg(sd) * 0.05], ft);
    P.push(cyl(crank, ped, 0.012, 0.012, "steel"), cyl(add(ped, [-0.05, 0, 0]), add(ped, [0.05, 0, 0]), 0.015, 0.015, "iron"));
  }
  if (o.airbike) {
    for (const sd of SIDES) {
      const a = 2 * Math.PI * t + (sd === "L" ? Math.PI : 0);
      const g = add([0.55, 1.05, sg(sd) * 0.28], [0.13 * Math.cos(a), 0, 0]);
      B.arm(sd, g, [-0.5, -1, sg(sd) * 0.6]);
      P.push(cyl(add(g, [0, -0.08, 0]), add(g, [0, 0.08, 0]), 0.018, 0.018, "steel"), cyl(add(g, [0, -0.06, 0]), add(crank, [0.05, 0.2, sg(sd) * 0.18]), 0.022, 0.022, "frame"));
    }
    P.push(cyl([0.85, 0.55, -0.06], [0.85, 0.55, 0.06], 0.38, 0.38, "machine"));
  } else for (const sd of SIDES) B.arm(sd, add(o.bars ?? [0.6, 1.08, 0], [0, 0, sg(sd) * 0.22]), [-0.5, -1, sg(sd) * 0.7]);
  P.push(box(add(seat, [-0.02, -0.12, 0]), [0.26, 0.06, 0.18], "pad", undefined, 0.03), cyl(add(seat, [0, -0.15, 0]), crank, 0.03, 0.03, "frame"), cyl(crank, [0.75, 0.05, 0], 0.035, 0.035, "frame"), cyl([0.6, 1.0, 0], crank, 0.035, 0.035, "frame"), cyl([-0.3, 0.04, 0], [0.9, 0.04, 0], 0.035, 0.035, "frame"), cyl([0.6, 1.08, -0.24], [0.6, 1.08, 0.24], 0.018, 0.018, "steel"));
  if (!o.airbike) P.push(cyl(add(crank, [0.32, 0.1, -0.03]), add(crank, [0.32, 0.1, 0.03]), 0.22, 0.22, "machine"));
  return P;
}
def({ id: "cycling", title: "Cycling", nl: "Fietsen", group: "Cardio", muscles: mus("quadriceps,glutes|calves,hamstrings"), equipment: "Fiets", cam: { az: 25, el: 8 }, dur: 0.9, aliases: ["Stationary Bike", "Bike"], pose: (t, B) => bike(B, t, { lean: 30 }) });
def({ id: "spinning", title: "Spinning", nl: "Spinning", group: "Cardio", muscles: mus("quadriceps,glutes|calves,hamstrings"), equipment: "Spinningfiets", cam: { az: 25, el: 8 }, dur: 0.7, pose: (t, B) => bike(B, t, { lean: 42, bars: [0.62, 1.0, 0] }) });
def({ id: "air-bike", title: "Air Bike", nl: "Air bike", group: "Cardio", muscles: mus("quadriceps,glutes,shoulders_front|calves,triceps,biceps"), equipment: "Air bike", cam: { az: 28, el: 8 }, dur: 0.9, pose: (t, B) => bike(B, t, { lean: 12, airbike: true }) });

def({
  id: "elliptical-trainer", title: "Elliptical Trainer", nl: "Crosstrainer", group: "Cardio", muscles: mus("quadriceps,glutes|calves,hamstrings,shoulders_front"), equipment: "Crosstrainer", cam: { az: 28, el: 8 }, dur: 1.3, aliases: ["Elliptical", "Cross Trainer"],
  pose(t, B) {
    const P = [];
    const c = [0.05, 0.3, 0];
    B.trunk({ pos: [-0.02, 0.3 + STAND - 0.06 + 0.02 * Math.sin(4 * Math.PI * t), 0], pitch: 6, neck: [-3, 0, 0] });
    for (const sd of SIDES) {
      const a = 2 * Math.PI * t + (sd === "L" ? 0 : Math.PI);
      const ped = add(c, [0.24 * Math.cos(a), 0.08 * Math.sin(a), sg(sd) * 0.12]);
      B.stand(sd, ped, [1, 0, 0], [1, 0.1, sg(sd) * 0.1], 0, "flat");
      P.push(box(add(ped, [0.0, -0.02, 0]), [0.36, 0.03, 0.13], "iron"));
      const g = [0.45 - 0.16 * Math.cos(a), 1.25, sg(sd) * 0.27];
      B.arm(sd, g, [-0.5, -1, sg(sd) * 0.5]);
      P.push(cyl(add(g, [0, -0.1, 0]), add(g, [0, 0.12, 0]), 0.02, 0.02, "steel"), cyl(add(g, [0, -0.1, 0]), add(ped, [0.18, 0.02, 0]), 0.022, 0.022, "frame"));
    }
    P.push(box([0.7, 0.5, 0], [0.25, 1.0, 0.35], "machine"), cyl([-0.6, 0.05, 0], [0.7, 0.05, 0], 0.04, 0.04, "frame"));
    return P;
  },
});
def({
  id: "rowing-machine", title: "Rowing Machine", nl: "Roeimachine", group: "Cardio", muscles: mus("upper_back,lats,quadriceps,glutes|biceps,hamstrings,abs"), equipment: "Roeimachine", cam: { az: 28, el: 10 }, dur: 2, aliases: ["Rowing", "Rower", "Indoor Rowing"],
  pose(t, B) {
    // catch → drive (legs, back, arms) → finish → recovery
    const legs = keys(t, [[0, 0], [0.28, 1], [0.6, 1], [0.9, 0], [1, 0]]);
    const back = keys(t, [[0, 0], [0.15, 0], [0.33, 1], [0.55, 1], [0.7, 0], [1, 0]]);
    const arms = keys(t, [[0, 0], [0.25, 0], [0.4, 1], [0.48, 1], [0.6, 0], [1, 0]]);
    const seatX = mix(-0.1, -0.62, legs);
    B.trunk({ pos: [seatX, 0.42, 0], pitch: mix(28, -22, back), neck: [mix(-20, 18, back), 0, 0], scapL: [0, mix(0.03, -0.04, arms)], scapR: [0, mix(0.03, -0.04, arms)] });
    for (const sd of SIDES) B.stand(sd, [0.36, 0.2, sg(sd) * 0.1], norm([0.6, 0.8, 0]), [0.3, 1, sg(sd) * 0.15], 0, "flat", norm([-0.8, 0.6, 0]));
    const sh = lerp(B.shoulder("L"), B.shoulder("R"), 0.5);
    const ext = add(sh, mul(norm([1, -0.25, 0]), ARM * 0.96));
    const fin = B.pt("lumbar", [0.18, 0.2, 0]);
    const h = lerp(ext, fin, arms);
    for (const sd of SIDES) B.arm(sd, add(h, [0, 0, sg(sd) * 0.13]), [-1, 0.2, sg(sd) * 0.8]);
    return [straightH(h), cyl(h, [0.55, 0.38, 0], 0.006, 0.006, "cable"), box([seatX, 0.35, 0], [0.32, 0.06, 0.28], "pad"), cyl([-1.2, 0.3, 0], [0.6, 0.3, 0], 0.03, 0.03, "frame"), cyl([-1.2, 0.0, 0], [-1.2, 0.3, 0], 0.03, 0.03, "frame"), cyl([0.62, 0.4, -0.05], [0.62, 0.4, 0.05], 0.24, 0.24, "machine"), box([0.36, 0.17, 0], [0.04, 0.3, 0.32], "iron", frameXY([0.6, 0.8, 0], [-0.8, 0.6, 0]), 0.01)];
  },
});
const straightH = (h) => cyl(add(h, [0, 0, -0.22]), add(h, [0, 0, 0.22]), 0.018, 0.018, "iron");

function stairs(B, t) {
  const P = [];
  const rise = 0.2, run = 0.18;
  const feetPos = {};
  for (const sd of SIDES) {
    const ph = (t + (sd === "L" ? 0 : 0.5)) % 1;
    const stance = ph < 0.5;
    const u = stance ? ph / 0.5 : (ph - 0.5) / 0.5;
    // standing foot rides the step down one level; the swing foot lifts two levels up
    const lvl = stance ? 1 - u : -0 + u * 2 - 1 + 0;
    const y = stance ? rise * (1 - u) : rise * (u * 2 - 1) + Math.sin(Math.PI * u) * 0.12;
    const x = stance ? run * (1 - u) : run * (u * 2 - 1);
    feetPos[sd] = [x + 0.02, Math.max(-0.2, y) + 0.06, sg(sd) * 0.11];
  }
  const hipY = Math.max(feetPos.L[1], feetPos.R[1]) + STAND - 0.1;
  B.trunk({ pos: [-0.1, hipY + 0.02, 0], pitch: 12, neck: [-6, 0, 0] });
  for (const sd of SIDES) B.stand(sd, feetPos[sd], toeDir(sd, 5), [1, 0.1, 0], 0, "flat");
  for (const sd of SIDES) B.arm(sd, [0.4, hipY + 0.25, sg(sd) * 0.3], [-0.5, -1, sg(sd) * 0.6]);
  const off = (t * 2) % 1;
  for (let k = -1; k < 5; k++) {
    const sx = (k - off) * run + 0.09, sy = (k - off) * rise + 0.04;
    P.push(box([sx, sy, 0], [run + 0.02, 0.04, 0.62], "machine", undefined, 0.01));
  }
  P.push(...SIDES.map((sd) => cyl([-0.05, 0.1, sg(sd) * 0.42], [0.45, hipY + 0.25, sg(sd) * 0.42], 0.03, 0.03, "frame")), ...SIDES.map((sd) => cyl([0.45, hipY + 0.25, sg(sd) * 0.42], [0.45, hipY + 0.25, sg(sd) * 0.25], 0.02, 0.02, "steel")));
  return P;
}
def({ id: "stair-machine-steps", title: "Stair Machine (Steps)", nl: "Trappenmachine (treden)", group: "Cardio", muscles: mus("glutes,quadriceps,calves|hamstrings"), equipment: "Trappenmachine", cam: { az: 28, el: 8 }, dur: 1.4, aliases: ["StairMaster", "Stairmaster", "Stair Climber"], pose: (t, B) => stairs(B, t) });
def({ id: "stair-machine-floors", title: "Stair Machine (Floors)", nl: "Trappenmachine (verdiepingen)", group: "Cardio", muscles: mus("glutes,quadriceps,calves|hamstrings"), equipment: "Trappenmachine", cam: { az: 28, el: 8 }, dur: 1.4, pose: (t, B) => stairs(B, t) });

// ---------- sports ----------
def({
  id: "skating", title: "Skating", nl: "Schaatsen / skater hops", group: "Cardio", muscles: mus("glutes,quadriceps,abductors|adductors,calves"), equipment: "Geen", cam: { az: 70, el: 8 }, dur: 1.6, aliases: ["Skater Jumps", "Speed Skaters"],
  pose(t, B) {
    const side = Math.sin(2 * Math.PI * t);
    const S = side > 0 ? "L" : "R", O = S === "L" ? "R" : "L";
    const k = Math.abs(side);
    B.trunk({ pos: [0, mix(0.82, 0.74, k), side * 0.42], pitch: 30, roll: -side * 6, neck: [-16, 0, 0] });
    B.stand(S, [0.02, 0, side * 0.42 + sg(S) * 0.06], toeDir(S, 15), [1, 0, sg(S) * 0.3]);
    B.legFK(O, norm([-0.45, -1, -sg(O) * 0.15]), 30, [-1, 0, 0], null, 30);
    for (const sd of SIDES) { const a = side * sg(sd) * 50; B.armFK(sd, norm([Math.sin(rad(a)) * 0.6, -Math.cos(rad(a)), sg(sd) * 0.25 + side * 0.4]), 20, [1, 0, 0]); }
    return [];
  },
});
def({
  id: "skiing", title: "Skiing", nl: "Skiën", group: "Cardio", muscles: mus("quadriceps,glutes|calves,abs,adductors"), equipment: "Ski's", cam: { az: 40, el: 10 }, dur: 2.4,
  pose(t, B) {
    const sw = Math.sin(2 * Math.PI * t);
    const dip = 0.5 + 0.5 * Math.cos(4 * Math.PI * t);
    B.trunk({ pos: [-0.12, mix(0.76, 0.68, dip), sw * 0.08], pitch: 32, roll: -sw * 8, yaw: sw * 6, neck: [-22, 0, 0] });
    const P = [];
    for (const sd of SIDES) {
      B.stand(sd, [0.05, 0.04, sg(sd) * 0.13 + sw * 0.05], [Math.cos(rad(sw * 10)), 0, -Math.sin(rad(sw * 10))], [1, 0, sg(sd) * 0.1 + sw * 0.5], 0, "flat");
      const ft = B.ankle(sd);
      P.push(box([ft[0] + 0.05, 0.02, ft[2]], [1.6, 0.025, 0.09], "pad", [[Math.cos(rad(sw * 10)), 0, -Math.sin(rad(sw * 10))], [0, 1, 0], [Math.sin(rad(sw * 10)), 0, Math.cos(rad(sw * 10))]], 0.01));
      const g = B.pt("thorax", [0.35, 0.02, sg(sd) * 0.3]);
      B.arm(sd, g, [-0.3, -1, sg(sd) * 0.6]);
      P.push(cyl(add(g, [0, 0.05, 0]), add(g, [-0.55, -0.9, sg(sd) * 0.05]), 0.01, 0.01, "steel"));
    }
    return P;
  },
});
def({
  id: "snowboarding", title: "Snowboarding", nl: "Snowboarden", group: "Cardio", muscles: mus("quadriceps,glutes|calves,abs,obliques"), equipment: "Snowboard", cam: { az: 70, el: 12 }, dur: 2.6,
  pose(t, B) {
    const sw = Math.sin(2 * Math.PI * t);
    B.trunk({ pos: [0, 0.74 + 0.04 * sw, 0], yaw: 70, pitch: 14 + 6 * sw, neck: [-10, 0, -40], thoracic: [0, 0, -15] });
    const P = [];
    for (const sd of SIDES) {
      const z = sd === "L" ? 0.27 : -0.27;
      B.stand(sd, [0.02, 0.05, z], [0.9, 0, sd === "L" ? 0.4 : 0.1], [1, 0.2, 0], 0, "flat");
      B.armFK(sd, norm([sd === "L" ? 0.3 : -0.3, -0.6, sg(sd) * 0.7 + (sd === "L" ? 0.4 : -0.2)]), 30, [0, 1, 0]);
    }
    P.push(box([0.06, 0.025, 0], [0.3, 0.03, 1.5], "pad", undefined, 0.012));
    return P;
  },
});
def({
  id: "swimming", title: "Swimming", nl: "Zwemmen", group: "Cardio", muscles: mus("lats,shoulders_front,upper_back|triceps,abs,glutes"), equipment: "Geen", cam: { az: 30, el: 14 }, dur: 1.6,
  pose(t, B) {
    const roll = 25 * Math.sin(2 * Math.PI * t);
    B.trunk({ pos: [0, 0.55, 0], pitch: 88, roll, neck: [-10, 0, roll * 0.6] });
    for (const sd of SIDES) {
      const a = 2 * Math.PI * t + (sd === "L" ? 0 : Math.PI);
      const ang = (a * 180) / Math.PI;
      const d = norm(add(B.dir("pelvis", [0, 0, 0]), [Math.cos(a), -Math.sin(a), sg(sd) * 0.18]));
      B.armFK(sd, d, Math.sin(a) > 0 ? 40 : 10, [0, 1, 0]);
      const k = 18 * Math.sin(2 * Math.PI * t * 3 + (sd === "L" ? 0 : Math.PI));
      B.legFK(sd, norm([-1, Math.sin(rad(k)), sg(sd) * 0.05]), 8 + Math.max(0, k) * 0.6, [0, 1, 0], null, 60);
    }
    return [];
  },
});
def({
  id: "climbing", title: "Climbing", nl: "Klimmen", group: "Cardio", muscles: mus("lats,forearms|biceps,quadriceps,glutes,calves"), equipment: "Klimwand", cam: { az: -140, el: 6 }, dur: 2.4, aliases: ["Rock Climbing", "Bouldering"],
  pose(t, B) {
    // camera follows upward: holds slide down
    const off = (t % 1) * 0.8;
    B.trunk({ pos: [-0.2, 1.1 + 0.05 * Math.sin(4 * Math.PI * t), 0], pitch: -6, neck: [-20, 0, 0] });
    const P = [box([0.0, 1.3, 0], [0.06, 2.8, 1.8], "machine")];
    for (const sd of SIDES) {
      const ph = (t + (sd === "L" ? 0 : 0.5)) % 1;
      const reach = ph < 0.3 ? ph / 0.3 : 0;
      const hy = 1.75 - (ph * 0.8) + (ph < 0.3 ? 0.0 : 0);
      const handY = ph < 0.3 ? mix(1.35, 1.95, ease(reach)) : mix(1.95, 1.35, (ph - 0.3) / 0.7);
      B.arm(sd, [-0.06, handY, sg(sd) * 0.3], [-1, -0.3, sg(sd) * 0.5]);
      const fy = ph < 0.5 ? mix(0.55, 0.15, ph / 0.5) : mix(0.15, 0.55, smooth(0.5, 0.8, ph));
      B.stand(sd, [-0.08, fy, sg(sd) * 0.2], [1, 0, 0], [-0.5, 0, sg(sd)], 20, "ball", [0, 1, 0]);
      P.push(ell([-0.03, handY - 0.03, sg(sd) * 0.3], [0.04, 0.03, 0.05], "band"), ell([-0.03, fy - 0.03, sg(sd) * 0.2], [0.04, 0.025, 0.05], "band"));
    }
    return P;
  },
});
def({
  id: "boxing", title: "Boxing", nl: "Boksen", group: "Cardio", muscles: mus("shoulders_front,triceps|chest,obliques,abs,calves"), equipment: "Geen", cam: { az: 40, el: 6 }, dur: 1.4, aliases: ["Shadow Boxing", "Kickboxing"],
  pose(t, B) {
    const jab = Math.max(0, Math.sin(2 * Math.PI * smooth(0.0, 0.3, t))) * (t < 0.3 ? 1 : 0);
    const cross_ = Math.max(0, Math.sin(Math.PI * smooth(0.45, 0.8, t)));
    const tw = -18 * cross_ + 8 * jab;
    B.trunk({ pos: [0, STAND - 0.06 + 0.01 * Math.sin(4 * Math.PI * t), 0], pitch: 8, yaw: -20, thoracic: [0, 0, tw], neck: [-6, 0, 22 - tw * 0.8] });
    B.stand("L", [0.18, 0, 0.13], toeDir("L", 10, 0), [1, 0, 0.1], 10, "ball");
    B.stand("R", [-0.2, 0, -0.12], toeDir("R", 30), [1, 0, -0.1], 25 + 10 * cross_, "ball");
    const guard = (sd) => B.pt("head", [0.12, 0.03, sg(sd) * 0.09]);
    const reachL = add(B.shoulder("L"), mul(norm([1, 0.05, -0.15]), ARM * 0.96));
    const reachR = add(B.shoulder("R"), mul(norm([1, 0.05, 0.2]), ARM * 0.96));
    B.arm("L", lerp(guard("L"), reachL, jab), [-0.3, -1, 0.5], [0, 1, 0]);
    B.arm("R", lerp(guard("R"), reachR, cross_), [-0.3, -1, -0.5], [0, 1, 0]);
    return [ell(B.hand("L"), [0.06, 0.06, 0.07], "band"), ell(B.hand("R"), [0.06, 0.06, 0.07], "band")];
  },
});
def({
  id: "aerobics", title: "Aerobics", nl: "Aerobics", group: "Cardio", muscles: mus("quadriceps,calves,shoulders_side|glutes"), equipment: "Geen", cam: { az: 70, el: 6 }, dur: 1.6, aliases: ["Dance", "Zumba"],
  pose(t, B) {
    // step-touch with arm raises
    const sw = Math.sin(2 * Math.PI * t);
    const zc = sw * 0.18;
    B.trunk({ pos: [0, STAND - 0.05 - 0.03 * Math.abs(Math.cos(2 * Math.PI * t)), zc], roll: -sw * 4 });
    for (const sd of SIDES) {
      const lead = sw * sg(sd) > 0;
      B.stand(sd, [0.03, lead ? 0 : Math.max(0, Math.abs(Math.cos(Math.PI * t * 2)) - 0.6) * 0.15, zc + sg(sd) * (lead ? 0.2 : 0.06)], toeDir(sd, 12), [1, 0, sg(sd) * 0.3], lead ? 0 : 25, lead ? "flat" : "ball");
      const a = 30 + 120 * Math.max(0, sw * sg(sd));
      B.armFK(sd, norm([0.2, -Math.cos(rad(a)), sg(sd) * Math.sin(rad(a))]), 20, [0, 1, 0]);
    }
    return [];
  },
});
def({
  id: "pilates", title: "Pilates", nl: "Pilates (the hundred)", group: "Core", muscles: mus("abs|hip_flexors,shoulders_front"), equipment: "Mat", cam: { az: 30, el: 14 }, dur: 1.2, aliases: ["The Hundred"],
  pose(t, B) {
    B.trunk({ pos: [0, 0.12, 0], pitch: -90, lumbar: [10, 0, 0], thoracic: [22, 0, 0], neck: [20, 0, 0] });
    for (const sd of SIDES) B.legFK(sd, [0.85, 0.55, sg(sd) * 0.03], 3, [0, -1, 0], null, 35);
    // arms long beside the body, hovering just above the mat, pumping up and down
    for (const sd of SIDES) { const p = 0.07 * Math.sin(4 * Math.PI * t); B.armFK(sd, norm([1, 0.02 + p, sg(sd) * 0.12]), 3, [0, 1, 0]); }
    return floorMat([0.1, 0, 0], 1.9, 0.7);
  },
});
def({
  id: "yoga", title: "Yoga", nl: "Yoga (krijger II)", group: "Mobiliteit", muscles: mus("quadriceps,glutes|adductors,shoulders_side"), equipment: "Mat", cam: { az: 80, el: 6 }, dur: 4, aliases: ["Warrior II"],
  pose(t, B) {
    const s = smooth(0.05, 0.35, t) * (1 - smooth(0.75, 0.98, t));
    B.trunk({ pos: [0, mix(STAND - 0.02, 0.72, s), mix(0, 0.12, s)], yaw: 0, neck: [0, 0, mix(0, -70, s)] });
    B.stand("L", [0.0, 0, mix(0.1, 0.55, s)], toeDir("L", mix(5, 85, s)), [0.2, 0, 1]);
    B.stand("R", [0.0, 0, mix(-0.1, -0.45, s)], toeDir("R", 10), [1, 0, -0.2]);
    for (const sd of SIDES) { const a = mix(8, 90, s); B.armFK(sd, norm([0, -Math.cos(rad(a)), sg(sd) * Math.sin(rad(a))]), 3, [0, 1, 0]); }
    return floorMat([0, 0, 0], 0.7, 1.8);
  },
});
def({
  id: "stretching", title: "Stretching", nl: "Stretchen", group: "Mobiliteit", muscles: mus("obliques,lats|abs"), equipment: "Geen", cam: { az: 82, el: 6 }, dur: 4, aliases: ["Stretch", "Side Stretch"],
  pose(t, B) {
    const s = Math.sin(2 * Math.PI * t);
    B.trunk({ pos: [0, STAND - 0.01, 0], lumbar: [0, s * 10, 0], thoracic: [0, s * 16, 0] });
    feet(B, { x: 0.03, w: 0.15, out: 8 });
    for (const sd of SIDES) { const T = (v) => B.dir("thorax", v); B.armFK(sd, norm(T([0, 1, sg(sd) * 0.25])), 8, T([0, 0, -sg(sd)])); }
    return [];
  },
});
def({
  id: "warm-up", title: "Warm Up", nl: "Warming-up (armzwaaien)", group: "Mobiliteit", muscles: mus("shoulders_front,shoulders_side|calves"), equipment: "Geen", cam: { az: 40, el: 6 }, dur: 1.6, aliases: ["Arm Circles"],
  pose(t, B) {
    gait(B, t, { step: 0.0, lift: 0.12, arms: false, twist: 0 });
    for (const sd of SIDES) { const a = 2 * Math.PI * t + (sd === "L" ? 0 : Math.PI); B.armFK(sd, norm([Math.sin(a), -Math.cos(a), sg(sd) * 0.35]), 8, [0, 1, 0]); }
    return [];
  },
});
