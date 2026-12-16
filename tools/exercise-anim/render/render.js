import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { computeFrame } from "/engine/frame.js";
import { setShape } from "/engine/core.js";
import { EX } from "/exercises/index.js";

const q = new URLSearchParams(location.search);
const SIZE = +(q.get("size") || 512);
const FPS = +(q.get("fps") || 24);
// Colours of the app (bordeaux design): the background is the colour of a
// card in the app, so the video runs seamlessly into it.
const PAL = q.get("pal") || "c";
const BG = q.get("bg") || "#301420";

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(SIZE, SIZE);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
const camera = new THREE.PerspectiveCamera(22, 1, 0.05, 50);

const hemi = new THREE.HemisphereLight(0xf4ece4, 0x3a1a26, 1.35);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xffffff, 2.6);
key.castShadow = true;
key.shadow.mapSize.set(SIZE > 600 ? 2048 : 1024, SIZE > 600 ? 2048 : 1024);
key.shadow.camera.left = -2.6; key.shadow.camera.right = 2.6;
key.shadow.camera.top = 2.6; key.shadow.camera.bottom = -2.6;
key.shadow.camera.near = 0.1; key.shadow.camera.far = 14;
key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02;
key.shadow.radius = 4;
scene.add(key, key.target);
const rim = new THREE.DirectionalLight(0xffd2c8, 1.5);
scene.add(rim, rim.target);
const fill = new THREE.DirectionalLight(0xfff4e6, 0.55);
scene.add(fill, fill.target);

// floor: soft glow + shadow catcher
const glowTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,255,255,0.10)");
  gr.addColorStop(0.55, "rgba(255,255,255,0.04)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false }));
glow.rotation.x = -Math.PI / 2; glow.position.y = 0.0005; glow.scale.set(3.6, 3.6, 1);
scene.add(glow);
const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.5 }));
shadowFloor.rotation.x = -Math.PI / 2; shadowFloor.receiveShadow = true;
scene.add(shadowFloor);

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
const MUSCLE = {
  // a: porcelain figure, cherry-rose muscles
  a: { skin: "#e6ddd3", hair: "#a8968e", m1: ["#a83d58", "#4a0f22", 0.35], m2: "#dcaab2" },
  // b: dusky figure, beige muscles
  b: { skin: "#8c6c72", hair: "#5e444b", m1: ["#ead6bf", "#6a4a36", 0.3], m2: "#bf9c86" },
  // c/d/e: darker figures with the app's beige for the working muscles
  c: { skin: "#82606a", hair: "#4e333b", m1: ["#ead5bf", "#5a4030", 0.38], m2: "#b8978a" },
  d: { skin: "#5e3b47", hair: "#3a2229", m1: ["#ecd8c2", "#6a4c38", 0.45], m2: "#a8877a" },
  e: { skin: "#a88f8c", hair: "#6b5552", m1: ["#f2e0cc", "#7a5a44", 0.3], m2: "#cdb2a2" },
}[PAL];
const MATS = {
  skin: std(MUSCLE.skin, { roughness: 0.62 }),
  hair: std(MUSCLE.hair, { roughness: 0.8 }),
  m1: std(MUSCLE.m1[0], { roughness: 0.45, emissive: MUSCLE.m1[1], emissiveIntensity: MUSCLE.m1[2] }),
  m2: std(MUSCLE.m2, { roughness: 0.55 }),
  steel: std("#cbc3bd", { roughness: 0.3, metalness: 0.35 }),
  iron: std("#4a3a40", { roughness: 0.5, metalness: 0.15 }),
  rubber: std("#3e2a32", { roughness: 0.75 }),
  pad: std("#4a2c38", { roughness: 0.85 }),
  frame: std("#8a7a7c", { roughness: 0.45, metalness: 0.25 }),
  cable: std("#ddd3cb", { roughness: 0.4 }),
  rope: std("#c4b4a2", { roughness: 0.9 }),
  band: std("#d9c5b2", { roughness: 0.6 }),
  wood: std("#5e4a44", { roughness: 0.8 }),
  kb: std("#523e46", { roughness: 0.45, metalness: 0.2 }),
  mat: std("#2c121c", { roughness: 0.95 }),
  ball: std("#6a535a", { roughness: 0.8 }),
  machine: std("#2e1820", { roughness: 0.6 }),
};
const unitSphere = new THREE.SphereGeometry(1, 30, 20);

// ---------- line style (style=line): outline drawing ----------
// Every body part / piece of equipment is drawn flat with its own id.
//  - Equipment and overlapping body parts get a line where the id changes and
//    the depth jumps (one thing in front of another).
//  - The outer contour of the figure is taken from a softened body mask, so
//    the places where the body shapes meet melt into one smooth line, like a
//    hand-drawn figure.
const STYLE = q.get("style") || "3d";
const INKS = {
  // like Martina's example: dark line on white paper
  paper: { bg: "#ffffff", fill: "#ffffff", line: "#1c1b1d", m1: null, m2: null, eq: "#ffffff", mat: "#f1efec" },
  // light tile in the app's colours: bordeaux line on ivory
  ivory: { bg: "#e6dad0", fill: "#e6dad0", line: "#301420", m1: null, m2: null, eq: "#e6dad0", mat: "#ddcfc3" },
  ivorym: { bg: "#e6dad0", fill: "#e6dad0", line: "#301420", m1: "#c9a994", m2: "#d9c4b5", eq: "#e6dad0", mat: "#ddcfc3" },
  // dark tile of the app: ivory line on bordeaux
  app: { bg: "#301420", fill: "#301420", line: "#e6dad0", m1: null, m2: null, eq: "#301420", mat: "#3a1b28" },
  appm: { bg: "#301420", fill: "#301420", line: "#e6dad0", m1: "#8c6f68", m2: "#5a3d43", eq: "#301420", mat: "#3a1b28" },
  // filled figure on the app's bordeaux: mauve body, beige working muscles
  fill: { bg: "#301420", fill: "#82606a", line: "#e6dad0", m1: "#ead5bf", m2: "#b8978a", eq: "#4a2a37", mat: "#3a1b28" },
  // filled figure on the app's bordeaux: ivory body, caramel working muscles
  fill2: { bg: "#301420", fill: "#e6dad0", line: "#301420", m1: "#c39c84", m2: "#d6bead", eq: "#9c8682", mat: "#3a1b28" },
};
const INK = INKS[q.get("ink") || "app"];
const SS = 2;
const LINE_W = +(q.get("lw") || 1);
const SMOOTH = +(q.get("sm") || 2.2); // softening of the outer contour, in output pixels at 800
const GROUP_ID = { torso: 1, head: 2, uarmL: 3, farmL: 4, handL: 5, uarmR: 6, farmR: 7, handR: 8, thighL: 9, shinL: 10, footL: 11, thighR: 12, shinR: 13, footR: 14 };
const srgb = (h) => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
let rtField, fieldMat, rtCls, rtScene, rtEdge, rtMask, rtBlurA, rtBlurB, rtMask2, rtBlurA2, rtBlurB2, edgeMat, maskMat, blurMat, finalMat, postScene, postCam, postQuad;
if (STYLE === "line") {
  setShape("line");
  scene.remove(glow); scene.remove(shadowFloor);
  scene.background = null;
  renderer.shadowMap.enabled = false;
  const W = SIZE * SS, L = Math.round(SIZE / 2);
  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  rtScene = new THREE.WebGLRenderTarget(W, W, { ...near, depthTexture: new THREE.DepthTexture(W, W) });
  rtScene.depthTexture.type = THREE.UnsignedIntType;
  rtEdge = new THREE.WebGLRenderTarget(W, W, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  // which muscle zone each body pixel belongs to (muscle shapes drawn a bit
  // larger here, so the zones show as soft patches on the figure)
  rtCls = new THREE.WebGLRenderTarget(W, W, { ...near });
  const half = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  rtMask = new THREE.WebGLRenderTarget(L, L, half);
  rtBlurA = new THREE.WebGLRenderTarget(L, L, half);
  rtBlurB = new THREE.WebGLRenderTarget(L, L, half);
  const vs = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const ID = `
    float idOf(vec4 c){ return floor(c.r * 255.0 + 0.5) + 256.0 * floor(c.g * 255.0 + 0.5); }
    float clsOf(vec4 c){ return floor(c.b * 255.0 + 0.5); }`;
  const LWPX = 3.0 * (SIZE / 800) * LINE_W; // line width in output pixels
  // 1) lines between overlapping parts and around equipment (2x resolution)
  edgeMat = new THREE.ShaderMaterial({
    uniforms: { tId: { value: rtScene.texture }, tDepth: { value: rtScene.depthTexture }, px: { value: new THREE.Vector2(1 / W, 1 / W) }, near: { value: 0.1 }, far: { value: 10 }, K: { value: LWPX * SS / 2 } },
    vertexShader: vs,
    fragmentShader: `
      uniform sampler2D tId; uniform sampler2D tDepth; uniform vec2 px; uniform float near, far, K;
      varying vec2 vUv;
      ${ID}
      float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
      bool isBody(float id){ return id > 0.5 && id < 15.5; }
      void main(){
        vec4 c = texture2D(tId, vUv);
        float id = idOf(c); float z = lin(texture2D(tDepth, vUv).x);
        // thin (2-pixel) boundary here; it is widened to the line width in the last pass
        float e = 0.0;
        for (int k = 0; k < 4; k++) {
          vec2 o = k == 0 ? vec2(1.0, 0.0) : k == 1 ? vec2(-1.0, 0.0) : k == 2 ? vec2(0.0, 1.0) : vec2(0.0, -1.0);
          vec2 uv = vUv + o * px;
          float idn = idOf(texture2D(tId, uv));
          if (idn == id) continue;
          bool bg = id < 0.5, bgn = idn < 0.5;
          if (bg || bgn) {
            // against the background: only equipment here; the body's own
            // contour comes from the softened mask in the last pass
            if ((bg && idn > 15.5) || (bgn && id > 15.5)) e = 1.0;
            continue;
          }
          float zn = lin(texture2D(tDepth, uv).x);
          float thr = (isBody(id) && isBody(idn)) ? 0.035 : 0.012;
          if (abs(z - zn) > thr) e = 1.0;
        }
        gl_FragColor = vec4(e, 0.0, 0.0, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  // 2) body masks at low resolution, one per body cluster (torso+head, each
  //    arm, each leg) so a narrow gap between e.g. two legs stays open.
  //    part 0 -> rgba = clusters 0..3, part 1 -> r = cluster 4, g = share
  //    that is not equipment (equipment hides what is behind it).
  rtMask2 = new THREE.WebGLRenderTarget(L, L, half);
  rtBlurA2 = new THREE.WebGLRenderTarget(L, L, half);
  rtBlurB2 = new THREE.WebGLRenderTarget(L, L, half);
  maskMat = new THREE.ShaderMaterial({
    uniforms: { tId: { value: rtScene.texture }, px: { value: new THREE.Vector2(1 / W, 1 / W) }, part: { value: 0 } },
    vertexShader: vs,
    fragmentShader: `
      uniform sampler2D tId; uniform vec2 px; uniform int part; varying vec2 vUv;
      ${ID}
      void main(){
        vec4 a = vec4(0.0); float c4 = 0.0, k = 0.0;
        for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
          float id = idOf(texture2D(tId, vUv + (vec2(float(i), float(j)) - 1.5) * px));
          if (id < 15.5) k += 1.0;
          if (id < 0.5 || id > 15.5) continue;
          if (id < 2.5) a.x += 1.0;
          else if (id < 5.5) a.y += 1.0;
          else if (id < 8.5) a.z += 1.0;
          else if (id < 11.5) a.w += 1.0;
          else c4 += 1.0;
        }
        gl_FragColor = part == 0 ? a / 16.0 : vec4(c4 / 16.0, k / 16.0, 0.0, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  // 3) gaussian blur (separable)
  // 9 bilinear taps cover a 17-tap gaussian (pairs of texels share one fetch)
  const sig = Math.max(0.3, SMOOTH * (SIZE / 800) / (SIZE / L));
  const gw = (x) => Math.exp((-0.5 * x * x) / (sig * sig));
  const offs = [0], wts = [gw(0)];
  for (let k = 1; k <= 4; k++) { const a = gw(2 * k - 1), b = gw(2 * k); offs.push(((2 * k - 1) * a + 2 * k * b) / (a + b)); wts.push(a + b); }
  const wsum = wts[0] + 2 * wts.slice(1).reduce((x, y) => x + y, 0);
  blurMat = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: null }, dir: { value: new THREE.Vector2(1 / L, 0) }, offs: { value: offs }, wts: { value: wts.map((w) => w / wsum) } },
    vertexShader: vs,
    fragmentShader: `
      uniform sampler2D tSrc; uniform vec2 dir; uniform float offs[5]; uniform float wts[5]; varying vec2 vUv;
      void main(){
        vec4 s = texture2D(tSrc, vUv) * wts[0];
        for (int i = 1; i < 5; i++) {
          s += (texture2D(tSrc, vUv + dir * offs[i]) + texture2D(tSrc, vUv - dir * offs[i])) * wts[i];
        }
        gl_FragColor = s;
      }`,
    depthTest: false, depthWrite: false,
  });
  // 3b) combine the softened clusters into one field (8-bit is plenty, and
  //     much faster to sample than half floats in the last pass)
  rtField = new THREE.WebGLRenderTarget(L, L, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  fieldMat = new THREE.ShaderMaterial({
    uniforms: { tBlur: { value: rtBlurB.texture }, tBlur2: { value: rtBlurB2.texture } },
    vertexShader: vs,
    fragmentShader: `
      uniform sampler2D tBlur; uniform sampler2D tBlur2; varying vec2 vUv;
      void main(){
        vec4 a = texture2D(tBlur, vUv); vec2 b = texture2D(tBlur2, vUv).rg;
        // each body cluster softened on its own; where two clusters meet the
        // sum counts in part, so seams stay closed but narrow gaps stay open
        float m = max(max(max(a.x, a.y), max(a.z, a.w)), b.x);
        float u = a.x + a.y + a.z + a.w + b.x;
        float f = b.y > 0.02 ? (m + 0.45 * (u - m)) / b.y : 0.0;
        gl_FragColor = vec4(clamp(f, 0.0, 1.0), b.y, 0.0, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  // 4) compose at output size
  const col = (h, d) => srgb(h || d);
  finalMat = new THREE.ShaderMaterial({
    uniforms: { tEdge: { value: rtEdge.texture }, tId: { value: rtScene.texture }, tCls: { value: rtCls.texture }, tField: { value: rtField.texture },
      hpx: { value: new THREE.Vector2(1 / W, 1 / W) }, opx: { value: new THREE.Vector2(1 / SIZE, 1 / SIZE) }, lw: { value: LWPX },
      cBg: { value: col(INK.bg) }, cFill: { value: col(INK.fill) }, cLine: { value: col(INK.line) }, cM1: { value: col(INK.m1, INK.fill) }, cM2: { value: col(INK.m2, INK.fill) }, cEq: { value: col(INK.eq) }, cMat: { value: col(INK.mat) } },
    vertexShader: vs,
    fragmentShader: `
      uniform sampler2D tEdge; uniform sampler2D tId; uniform sampler2D tCls; uniform sampler2D tField; uniform vec2 hpx, opx; uniform float lw;
      uniform vec3 cBg, cFill, cLine, cM1, cM2, cEq, cMat;
      varying vec2 vUv;
      ${ID}
      float sm(vec2 uv){ return texture2D(tField, uv).r; }
      void main(){
        // softened body contour
        vec4 b0 = texture2D(tField, vUv);
        float s = sm(vUv);
        vec2 g = vec2(sm(vUv + vec2(opx.x, 0.0)) - sm(vUv - vec2(opx.x, 0.0)), sm(vUv + vec2(0.0, opx.y)) - sm(vUv - vec2(0.0, opx.y))) * 0.5;
        float d = abs(s - 0.5) / max(length(g), 1e-4);
        float contour = b0.g > 0.15 ? clamp(lw * 0.5 + 0.5 - d, 0.0, 1.0) : 0.0;
        float inside = smoothstep(0.42, 0.58, s);
        // fill + raw lines, 2x2 samples per pixel
        vec3 f = vec3(0.0); float eqShare = 0.0; float edge = 0.0;
        for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) {
          vec2 uv = vUv + (vec2(float(i), float(j)) - 0.5) * hpx;
          vec4 c = texture2D(tId, uv);
          float id = idOf(c), k = clsOf(c);
          float kb = clsOf(texture2D(tCls, uv));
          vec3 body = kb > 1.5 && kb < 2.5 ? cM2 : (kb > 0.5 && kb < 1.5 ? cM1 : cFill);
          vec3 back = k > 3.5 ? cMat : cBg;
          if (id > 15.5) { f += cEq; eqShare += 1.0; }
          else if (id > 0.5) f += mix(back, body, inside);
          else f += mix(back, body, inside);
        }
        f *= 0.25; eqShare *= 0.25;
        // widen the thin boundary to the line width (max over a small disc)
        float wr = max(0.0, lw * 0.5 - 0.5);
        vec2 q1 = opx * wr, q2 = opx * wr * 0.7071, h1 = q1 * 0.5, h2 = q2 * 0.5;
        edge = texture2D(tEdge, vUv).r;
        edge = max(edge, texture2D(tEdge, vUv + vec2(q1.x, 0.0)).r);
        edge = max(edge, texture2D(tEdge, vUv - vec2(q1.x, 0.0)).r);
        edge = max(edge, texture2D(tEdge, vUv + vec2(0.0, q1.y)).r);
        edge = max(edge, texture2D(tEdge, vUv - vec2(0.0, q1.y)).r);
        edge = max(edge, texture2D(tEdge, vUv + q2).r);
        edge = max(edge, texture2D(tEdge, vUv - q2).r);
        edge = max(edge, texture2D(tEdge, vUv + vec2(q2.x, -q2.y)).r);
        edge = max(edge, texture2D(tEdge, vUv + vec2(-q2.x, q2.y)).r);
        edge = max(edge, texture2D(tEdge, vUv + vec2(h1.x, 0.0)).r);
        edge = max(edge, texture2D(tEdge, vUv - vec2(h1.x, 0.0)).r);
        edge = max(edge, texture2D(tEdge, vUv + vec2(0.0, h1.y)).r);
        edge = max(edge, texture2D(tEdge, vUv - vec2(0.0, h1.y)).r);
        edge = max(edge, texture2D(tEdge, vUv + h2).r);
        edge = max(edge, texture2D(tEdge, vUv - h2).r);
        edge = max(edge, texture2D(tEdge, vUv + vec2(h2.x, -h2.y)).r);
        edge = max(edge, texture2D(tEdge, vUv + vec2(-h2.x, h2.y)).r);
        float line = max(edge, contour * (1.0 - eqShare));
        gl_FragColor = vec4(mix(f, cLine, line), 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  postScene = new THREE.Scene();
  postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), edgeMat);
  postQuad.frustumCulled = false;
  postScene.add(postQuad);
}
const PROF = q.get("prof"); window.T = {};
const gl0 = () => { const g = renderer.getContext(); const b = new Uint8Array(4); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, b); };
let tp = 0; function tick(name) { if (!PROF) return; gl0(); const n = performance.now(); window.T[name] = (window.T[name] || 0) + n - tp; tp = n; }
function post(mat, target) { postQuad.material = mat; renderer.setRenderTarget(target); renderer.render(postScene, postCam); tick(mat === edgeMat ? "edge" : mat === maskMat ? "mask" : mat === blurMat ? "blur" : mat === fieldMat ? "field" : "final"); }
const idVS = "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const idFS = "uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, 1.0); }";
function idMaterial(id, cls) {
  return new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Vector3((id % 256) / 255, Math.floor(id / 256) / 255, cls / 255) } }, vertexShader: idVS, fragmentShader: idFS });
}


// ---------- realistic style (style=real) ----------
// A real woman's figure (MakeHuman base mesh, CC0: real/body.json), posed by
// the same engine, in black sportswear and white trainers. The working
// muscles glow warm through skin and clothes.
const REALBG = { light: "#ebe7e3", dark: "#301420", groen: "#173731", nacht: "#161e30" }[q.get("bg") || "light"] || q.get("bg");
// a dark background (bordeaux or green) gets a dark mat, wall and shadow
const DARKBG = REALBG === "#301420" || REALBG === "#173731" || REALBG === "#161e30";
const SKIN = q.get("skin") || "#b98262";
let REAL = null;
if (STYLE === "real") {
  const { Rig, skin } = await import("/engine/real.js");
  const { Body, STAND, DIM } = await import("/engine/core.js");
  const data = await (await fetch("/real/body.json")).json();
  const rig = new Rig(data);
  scene.background = new THREE.Color(REALBG);
  scene.remove(glow);
  shadowFloor.material.opacity = DARKBG ? 0.45 : 0.22;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  hemi.intensity = 0.35; hemi.color.set(0xffffff); hemi.groundColor.set(0x5a4a44);
  key.intensity = 2.3; rim.intensity = 0.9; rim.color.set(0xfff1e6); fill.intensity = 0.35;
  renderer.toneMappingExposure = 1.0;
  // realistic gym materials
  const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, metalness: 0, ...o });
  Object.assign(MATS, {
    steel: phys("#d4d6da", { metalness: 0.95, roughness: 0.28 }),
    iron: phys("#2c2c30", { metalness: 0.6, roughness: 0.42 }),
    rubber: phys("#1d1d20", { roughness: 0.78 }),
    pad: phys("#1f1e22", { roughness: 0.62, sheen: 0.4, sheenColor: new THREE.Color("#55555a") }),
    frame: phys("#2a2a2e", { metalness: 0.55, roughness: 0.38 }),
    cable: phys("#cfcfd2", { roughness: 0.35 }),
    rope: phys("#c9b99c", { roughness: 0.9 }),
    band: phys("#b85c52", { roughness: 0.55 }),
    wood: phys("#8b6a4c", { roughness: 0.7 }),
    kb: phys("#26262a", { metalness: 0.35, roughness: 0.45 }),
    mat: phys(REALBG === "#161e30" ? "#1c2740" : REALBG === "#173731" ? "#1f4a42" : DARKBG ? "#3d2230" : "#57545a", { roughness: 0.92 }),
    ball: phys("#3f3f44", { roughness: 0.7 }),
    machine: phys("#28282c", { metalness: 0.3, roughness: 0.5 }),
    wall: phys(REALBG === "#161e30" ? "#18213a" : REALBG === "#173731" ? "#1a3f38" : DARKBG ? "#3a1c29" : "#dcd6cf", { roughness: 0.95 }),
    towel: phys("#d8d2c8", { roughness: 0.95 }),
  });
  // rpal=app: the app's own colours (Martina, 14 dec: "zwart komt nergens voor"):
  // mauve clothes like the line-drawing figure, ivory trainers, plum equipment
  const RPAL = q.get("rpal") || "";
  if (RPAL === "app") {
    Object.assign(MATS, {
      steel: phys("#ddd3cb", { metalness: 0.9, roughness: 0.3 }),
      iron: phys("#4d2b3a", { metalness: 0.45, roughness: 0.45 }),
      rubber: phys("#42232f", { roughness: 0.78 }),
      pad: phys("#55303f", { roughness: 0.62, sheen: 0.4, sheenColor: new THREE.Color("#8a6470") }),
      frame: phys("#5a3546", { metalness: 0.45, roughness: 0.4 }),
      cable: phys("#e6dad0", { roughness: 0.35 }),
      band: phys("#c49a8c", { roughness: 0.55 }),
      kb: phys("#4d2b3a", { metalness: 0.3, roughness: 0.45 }),
      ball: phys("#6a4555", { roughness: 0.7 }),
      machine: phys("#4f2d3d", { metalness: 0.25, roughness: 0.5 }),
      wood: phys("#a3826d", { roughness: 0.7 }),
    });
  }
  // rpal=groen: Martina's green palette proposal (16 dec): teal clothes,
  // mint-white trainers, deep green equipment, mint-silver steel
  // rpal=nacht: the night-blue proposal (16 dec 12:52): slate-blue clothes,
  // white trainers, dark navy equipment, cool silver steel
  if (RPAL === "nacht") {
    Object.assign(MATS, {
      steel: phys("#d5dde8", { metalness: 0.9, roughness: 0.3 }),
      iron: phys("#1c2740", { metalness: 0.45, roughness: 0.45 }),
      rubber: phys("#151d30", { roughness: 0.78 }),
      pad: phys("#243150", { roughness: 0.62, sheen: 0.4, sheenColor: new THREE.Color("#6a7a96") }),
      frame: phys("#2b3a5a", { metalness: 0.45, roughness: 0.4 }),
      cable: phys("#e3e9f1", { roughness: 0.35 }),
      band: phys("#8fa3bf", { roughness: 0.55 }),
      kb: phys("#1c2740", { metalness: 0.3, roughness: 0.45 }),
      ball: phys("#34476a", { roughness: 0.7 }),
      machine: phys("#222e4a", { metalness: 0.25, roughness: 0.5 }),
      wood: phys("#a3826d", { roughness: 0.7 }),
    });
  }
  if (RPAL === "groen") {
    Object.assign(MATS, {
      steel: phys("#d3e2da", { metalness: 0.9, roughness: 0.3 }),
      iron: phys("#1d4840", { metalness: 0.45, roughness: 0.45 }),
      rubber: phys("#163a33", { roughness: 0.78 }),
      pad: phys("#245449", { roughness: 0.62, sheen: 0.4, sheenColor: new THREE.Color("#5f8f82") }),
      frame: phys("#2a5d52", { metalness: 0.45, roughness: 0.4 }),
      cable: phys("#e7f0e9", { roughness: 0.35 }),
      band: phys("#79a99a", { roughness: 0.55 }),
      kb: phys("#1d4840", { metalness: 0.3, roughness: 0.45 }),
      ball: phys("#39786b", { roughness: 0.7 }),
      machine: phys("#22504a", { metalness: 0.25, roughness: 0.5 }),
      wood: phys("#a3826d", { roughness: 0.7 }),
    });
  }

  const mk = (part) => {
    const g = new THREE.BufferGeometry();
    const rest = new Float32Array(part.pos.flat());
    g.setAttribute("position", new THREE.BufferAttribute(rest.slice(), 3));
    g.setIndex(part.tri.flat());
    return { g, rest, sk: new Float32Array(part.skin.flat()) };
  };
  const body = mk(data.body);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // hairline (rest pose, metres): low at the nape, high on the forehead,
  // down to the temples at the sides, but not over the ears
  const hairline = (x, z) => {
    const az = Math.abs(z);
    let t = 1.53 + 0.15 * sm(-0.03, 0.1, x);
    t = t + (Math.min(t, 1.628) - t) * sm(0.03, 0.075, az) * (1 - sm(0.09, 0.12, x));
    if (az > 0.068 && x > -0.012 && x < 0.062) t = Math.max(t, 1.636);
    t = t + (Math.min(t, 1.607) - t) * sm(0.058, 0.066, az) * sm(0.056, 0.064, x) * (1 - sm(0.095, 0.105, x));
    return t;
  };
  const nv = data.body.pos.length;
  // trainers: the foot (with its toes) is pressed onto a smooth, rounded
  // shoe shape, so it reads as a shoe and not as a white foot
  const preShoe = body.rest.slice(), shoeIdx = [];
  {
    const nb = rig.bones.length, isFoot = new Uint8Array(nb);
    rig.bones.forEach((b, i) => { if (/^(foot|toe)/.test(b.name)) isFoot[i] = 1; });
    const r = body.rest;
    for (const side of [1, -1]) {
      const sel = [];
      for (let i = 0; i < nv; i++) {
        let fw = 0;
        for (let k = 0; k < 4; k++) if (isFoot[body.sk[i * 8 + k * 2]]) fw += body.sk[i * 8 + k * 2 + 1];
        if (fw > 0.3 && r[i * 3 + 1] < 0.115 && Math.sign(r[i * 3 + 2]) === side) { sel.push(i); shoeIdx.push(i); }
      }
      let x0 = 1e9, x1 = -1e9, zc = 0;
      for (const i of sel) { x0 = Math.min(x0, r[i * 3]); x1 = Math.max(x1, r[i * 3]); zc += r[i * 3 + 2]; }
      zc /= sel.length;
      const L = x1 - x0 + 0.012, cx = (x0 + x1) / 2 + 0.002, H = 0.088, W = 0.052, n = 2.6;
      for (const i of sel) {
        const y = r[i * 3 + 1];
        const u = (r[i * 3] - x0) / (x1 - x0);
        const ry = (H / 2) * (1 - 0.32 * Math.max(0, u - 0.35));
        const c = [cx, ry, zc - side * 0.004];
        const d = [r[i * 3] - c[0], y - c[1], r[i * 3 + 2] - c[2]];
        const rz = W * (0.8 + 0.25 * Math.sin(Math.PI * Math.min(1, u * 1.15)));
        const t = Math.pow(Math.pow(Math.abs(d[0]) / (L / 2), n) + Math.pow(Math.abs(d[1]) / ry, n) + Math.pow(Math.abs(d[2]) / rz, n), -1 / n);
        const k = 1 - sm(0.075, 0.112, y);
        for (let j = 0; j < 3; j++) r[i * 3 + j] += (c[j] + d[j] * t - r[i * 3 + j]) * k;
        r[i * 3 + 1] = Math.max(0.001, r[i * 3 + 1]);
      }
    }
  }
  // smooth the chest under the top (no anatomical detail through the fabric)
  {
    const r = body.rest;
    const nbr = Array.from({ length: nv }, () => []);
    for (const t of data.body.tri) for (let a = 0; a < 3; a++) nbr[t[a]].push(t[(a + 1) % 3], t[(a + 2) % 3]);
    for (const side of [1, -1]) {
      let best = -1, bx = -1;
      for (let i = 0; i < nv; i++) {
        const y = r[i * 3 + 1], az = r[i * 3 + 2] * side;
        if (y > 1.18 && y < 1.34 && az > 0.03 && az < 0.13 && r[i * 3] > bx) { bx = r[i * 3]; best = i; }
      }
      const c = [r[best * 3], r[best * 3 + 1], r[best * 3 + 2]];
      const sel = [];
      for (let i = 0; i < nv; i++) { const d = Math.hypot(r[i * 3] - c[0], r[i * 3 + 1] - c[1], r[i * 3 + 2] - c[2]); if (d < 0.03) sel.push([i, 1 - sm(0.018, 0.03, d)]); }
      for (let it = 0; it < 40; it++) {
        const nx = sel.map(([i]) => { let ax = 0, ay = 0, az2 = 0; for (const j of nbr[i]) { ax += r[j * 3]; ay += r[j * 3 + 1]; az2 += r[j * 3 + 2]; } const n = nbr[i].length; return [ax / n, ay / n, az2 / n]; });
        sel.forEach(([i, w], k) => { for (let j = 0; j < 3; j++) r[i * 3 + j] += (nx[k][j] - r[i * 3 + j]) * 0.5 * w; });
      }
    }
  }
  // body part shares per vertex (from the skin weights): arm, head, foot
  const part = (re) => { const f = rig.bones.map((b) => (re.test(b.name) ? 1 : 0)); const a = new Float32Array(nv); for (let i = 0; i < nv; i++) for (let k = 0; k < 4; k++) a[i] += f[body.sk[i * 8 + k * 2]] * body.sk[i * 8 + k * 2 + 1]; return a; };
  const headSet = new Set(["head"]);
  rig.bones.forEach((b) => { if (b.parent >= 0 && headSet.has(rig.bones[b.parent].name)) headSet.add(b.name); });
  const headRe = new RegExp("^(" + [...headSet].map((n) => n.replace(/\./g, "\\.")).join("|") + ")$");
  const glowA = new Float32Array(nv);
  body.g.setAttribute("aRest", new THREE.BufferAttribute(body.rest.slice(), 3));
  // the arm share is smoothed over the surface, so the armholes of the top
  // follow a clean curve instead of the mesh's weight pattern
  const smoothField = (f, it) => {
    const nbr = Array.from({ length: nv }, () => []);
    for (const t of data.body.tri) for (let a = 0; a < 3; a++) nbr[t[a]].push(t[(a + 1) % 3], t[(a + 2) % 3]);
    for (let k = 0; k < it; k++) {
      const g = f.slice();
      for (let i = 0; i < nv; i++) { let acc = 0; for (const j of nbr[i]) acc += g[j]; f[i] = 0.5 * g[i] + 0.5 * acc / nbr[i].length; }
    }
    return f;
  };
  body.g.setAttribute("aArm", new THREE.BufferAttribute(smoothField(part(/^(upperarm|lowerarm|wrist|finger|metacarpal|shoulder01)/), 25), 1));
  body.g.setAttribute("aHead", new THREE.BufferAttribute(part(headRe), 1));
  body.g.setAttribute("aFoot", new THREE.BufferAttribute(part(/^(foot|toe)/), 1));
  body.g.setAttribute("aGlow", new THREE.BufferAttribute(glowA, 1));
  const bodyMat = q.get("std") ? new THREE.MeshStandardMaterial({ roughness: 0.6 }) : new THREE.MeshPhysicalMaterial({ roughness: 0.6, sheen: q.get("nosheen") ? 0 : 0.12, sheenRoughness: 0.6, sheenColor: new THREE.Color("#c8a896") });
  const GLOW = new THREE.Color(q.get("glow") || "#ff5b24");
  const bareU = { value: 0 };
  // muscles: "glow" = orange light (default); "paint" = coloured in like the app's line drawings
  // (light beige = most work, light brown = helping), with a little light of their own
  const PAINT = q.get("muscles") === "paint";
  const U = { uGlow: PAINT ? new THREE.Color("#ead5bf") : GLOW, uGlow2: new THREE.Color(PAINT ? "#b8978a" : GLOW), uTint: PAINT ? 1 : RPAL ? 0.5 : 0, uEmis: PAINT ? 0.3 : RPAL ? 1.9 : 0.75, uSkin: new THREE.Color(SKIN), uTop: new THREE.Color(RPAL === "nacht" ? "#3a4d6b" : RPAL === "groen" ? "#3c7366" : RPAL === "app" ? "#6a4a55" : "#121013"), uLeg: new THREE.Color(RPAL === "nacht" ? "#2a3a55" : RPAL === "groen" ? "#2c5c51" : RPAL === "app" ? "#563c46" : "#100e11"), uShoe: new THREE.Color(RPAL === "nacht" ? "#e3e9f1" : RPAL === "groen" ? "#e7f0e9" : RPAL === "app" ? "#e6dad0" : "#eceae7"), uSole: new THREE.Color(RPAL === "nacht" ? "#b1c2d3" : RPAL === "groen" ? "#b7d3c6" : RPAL === "app" ? "#c9b6a8" : "#c4c0bb"), uHair: new THREE.Color("#2a1a13") };
  bodyMat.onBeforeCompile = (sh) => {
    for (const [k, v] of Object.entries(U)) sh.uniforms[k] = { value: v };
    sh.uniforms.DEBUG = { value: q.get("debug") ? 1 : 0 };
    sh.uniforms.uBare = bareU;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aRest; attribute float aArm, aHead, aFoot, aGlow; varying vec3 vRest; varying float vArm, vHead, vFoot, vGlow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = aRest; vArm = aArm; vHead = aHead; vFoot = aFoot; vGlow = aGlow;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 uGlow, uGlow2, uSkin, uTop, uLeg, uShoe, uSole, uHair; uniform float DEBUG, uBare, uTint, uEmis;
        varying vec3 vRest; varying float vArm, vHead, vFoot, vGlow;
        // clothing drawn on the body, measured in the rest pose (metres)
        float vRough;
        vec3 outfit() {
          vec3 r = vRest; float az = abs(r.z);
          float arm = smoothstep(0.35, 0.65, vArm), head = smoothstep(0.35, 0.65, vHead), foot = smoothstep(0.35, 0.65, vFoot);
          // fitted long-sleeve crop top: scoop neck, sleeves to the wrist.
          // (Edges only at the neck, hem and cuffs: places that hardly stretch.)
          float front = smoothstep(0.0, 0.07, r.x);
          float nlF = 1.345 + 0.09 * smoothstep(0.015, 0.06, az);
          float nlB = 1.415 + 0.03 * smoothstep(0.02, 0.06, az);
          float nl = mix(nlB, nlF, front);
          nl = mix(nl, 1.62, smoothstep(0.066, 0.078, az));
          float torso = smoothstep(1.104, 1.110, r.y) * (1.0 - smoothstep(nl - 0.002, nl + 0.002, r.y));
          vec3 wr = vec3(0.175, 1.041, sign(r.z) * 0.458);
          vec3 yF = normalize(vec3(0.149, -0.133, sign(r.z) * 0.119));
          float cuff = smoothstep(-0.03, -0.026, dot(r - wr, yF));
          float sleeve = smoothstep(0.3, 0.55, vArm) * (1.0 - cuff);
          float top = (1.0 - head) * max(torso * (1.0 - cuff), sleeve);
          // high-waisted leggings to just above the ankle (not the hands)
          float leg = (1.0 - arm) * (1.0 - smoothstep(1.055, 1.061, r.y)) * smoothstep(0.124, 0.130, r.y);
          // low trainers with a light sole
          float shoe = foot * (1.0 - smoothstep(0.094, 0.1, r.y)) * (1.0 - uBare);
          float sole = shoe * (1.0 - smoothstep(0.016, 0.02, r.y));
          // hair, slicked back into the bun
          float thr = 1.53 + 0.15 * smoothstep(-0.03, 0.1, r.x);
          thr = mix(thr, min(thr, 1.628), smoothstep(0.03, 0.075, az) * (1.0 - smoothstep(0.09, 0.12, r.x)));
          thr = mix(thr, max(thr, 1.636), smoothstep(0.066, 0.07, az) * smoothstep(-0.014, -0.01, r.x) * (1.0 - smoothstep(0.046, 0.054, r.x)));
          thr = mix(thr, min(thr, 1.607), smoothstep(0.056, 0.066, az) * smoothstep(0.046, 0.056, r.x) * (1.0 - smoothstep(0.095, 0.105, r.x)));
          float hair = head * smoothstep(thr - 0.002, thr + 0.003, r.y);
          // eyebrows and a little colour on the lips
          float bx = (az - 0.012) / 0.04;
          float by = 1.6285 + 0.0045 * sin(3.14159 * clamp(bx, 0.0, 1.0)) - 0.002 * bx;
          float brow = head * step(0.105, r.x) * step(0.0, bx) * step(bx, 1.0) * (1.0 - smoothstep(0.0016, 0.0026, abs(r.y - by)));
          float lip = head * step(0.13, r.x) * (1.0 - smoothstep(0.016, 0.02, az)) * (1.0 - smoothstep(0.004, 0.0065, abs(r.y - 1.5605)));
          vec3 c = uSkin; vRough = 0.5;
          c = mix(c, uLeg, leg); vRough = mix(vRough, 0.72, leg);
          c = mix(c, uTop, top); vRough = mix(vRough, 0.8, top);
          c = mix(c, uShoe, shoe); vRough = mix(vRough, 0.55, shoe);
          c = mix(c, uSole, sole);
          c = mix(c, uHair, max(hair, brow * 0.85)); vRough = mix(vRough, 0.42, hair);
          c = mix(c, c * vec3(0.86, 0.62, 0.6), lip * 0.6);
          float gw = max(vGlow, 0.0);
          vec3 gc = mix(uGlow2, uGlow, smoothstep(0.62, 0.9, gw));
          c = mix(c, gc, uTint * smoothstep(0.06, 0.32, gw) * (1.0 - hair));
          if (DEBUG > 0.5) c = vec3(min(1.0, vArm * 8.0), min(1.0, vHead * 8.0), min(1.0, vFoot * 8.0));
          return c;
        }`)
      .replace("vec4 diffuseColor = vec4( diffuse, opacity );", "vec4 diffuseColor = vec4( outfit(), opacity );")
      .replace("float roughnessFactor = roughness;", "float roughnessFactor = vRough;")
      .replace("vec3 totalEmissiveRadiance = emissive;", "vec3 totalEmissiveRadiance = emissive + mix(uGlow2, uGlow, smoothstep(0.62, 0.9, max(vGlow, 0.0))) * uEmis * pow(max(vGlow, 0.0), 1.4);");
  };
  const bodyMesh = new THREE.Mesh(body.g, q.get("basic") ? new THREE.MeshBasicMaterial({ color: "#c05040" }) : bodyMat);
  bodyMesh.castShadow = true; bodyMesh.receiveShadow = !q.get("noshadow"); bodyMesh.frustumCulled = false;
  scene.add(bodyMesh);

  // eyes
  const eyes = mk(data.eyes);
  // eyes: white with a brown iris and dark pupil, looking ahead
  eyes.g.setAttribute("aRest", new THREE.BufferAttribute(eyes.rest.slice(), 3));
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.12, clearcoat: 1 });
  {
    const E = data.eyes.pos, cs = [[0, 0, 0, 0], [0, 0, 0, 0]];
    for (const p of E) { const k = p[2] > 0 ? 0 : 1; cs[k][0] += p[0]; cs[k][1] += p[1]; cs[k][2] += p[2]; cs[k][3]++; }
    const c0 = new THREE.Vector3(cs[0][0] / cs[0][3], cs[0][1] / cs[0][3], cs[0][2] / cs[0][3]);
    const c1 = new THREE.Vector3(cs[1][0] / cs[1][3], cs[1][1] / cs[1][3], cs[1][2] / cs[1][3]);
    eyeMat.onBeforeCompile = (sh) => {
      sh.uniforms.uE0 = { value: c0 }; sh.uniforms.uE1 = { value: c1 };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aRest; varying vec3 vER;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvER = aRest;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uE0, uE1; varying vec3 vER;")
        .replace("vec4 diffuseColor = vec4( diffuse, opacity );", `vec3 ec = vER.z > 0.0 ? uE0 : uE1; vec3 dv = normalize(vER - ec);
          float f = dv.x;
          vec3 ecol = mix(vec3(0.86, 0.82, 0.78), vec3(0.24, 0.14, 0.09), smoothstep(0.8, 0.84, f));
          ecol = mix(ecol, vec3(0.03), smoothstep(0.935, 0.95, f));
          vec4 diffuseColor = vec4( ecol, opacity );`);
    };
  }
  const eyeMesh = new THREE.Mesh(eyes.g, eyeMat);
  eyeMesh.frustumCulled = false;
  scene.add(eyeMesh);

  // hair: painted on the scalp (shader), with the scalp pushed out a little
  // for volume; the push fades out at the hairline so there is no edge
  const restGeo = new THREE.BufferGeometry();
  restGeo.setAttribute("position", new THREE.BufferAttribute(body.rest.slice(), 3));
  restGeo.setIndex(data.body.tri.flat());
  restGeo.computeVertexNormals();
  const rn = restGeo.attributes.normal.array;
  const headIx = rig.ix.head;
  {
    const headW = (() => { const hs = new Set(["head"]); rig.bones.forEach((b) => { if (b.parent >= 0 && hs.has(rig.bones[b.parent].name)) hs.add(b.name); }); const f = rig.bones.map((b) => (hs.has(b.name) ? 1 : 0)); const a = new Float32Array(nv); for (let i = 0; i < nv; i++) for (let k = 0; k < 4; k++) a[i] += f[body.sk[i * 8 + k * 2]] * body.sk[i * 8 + k * 2 + 1]; return a; })();
    for (let i = 0; i < nv; i++) {
      const x = body.rest[i * 3], y = body.rest[i * 3 + 1], z = body.rest[i * 3 + 2];
      const k = headW[i] * sm(0, 0.025, y - hairline(x, z)) * (0.004 + 0.006 * sm(1.62, 1.72, y));
      if (k > 0) for (let j = 0; j < 3; j++) body.rest[i * 3 + j] += rn[i * 3 + j] * k;
    }
  }
  // barefoot version (toe exercises): the same body with the original feet
  const restShoe = body.rest, restBare = restShoe.slice();
  for (const i of shoeIdx) for (let j = 0; j < 3; j++) restBare[i * 3 + j] = preShoe[i * 3 + j];
  const hairMat = new THREE.MeshPhysicalMaterial({ color: "#2a1a13", roughness: 0.42, sheen: 0.6, sheenColor: new THREE.Color("#7a5440"), sheenRoughness: 0.35 });
  // bun: a slightly squashed sphere on top/back of the head, moves with the head bone
  const bunG = new THREE.SphereGeometry(0.052, 28, 18);
  bunG.scale(1, 0.82, 1.08);
  bunG.translate(-0.045, 1.735, 0);
  const bunRest = bunG.attributes.position.array.slice();
  const bunMesh = new THREE.Mesh(bunG, hairMat);
  bunMesh.castShadow = true; bunMesh.frustumCulled = false;
  scene.add(bunMesh);

  // muscle zones: which vertices lie in which muscle, measured once in a
  // neutral standing pose against the engine's muscle shapes
  const B0 = new Body();
  B0.trunk({ pos: [0, STAND, 0] });
  // reference pose: feet apart, arms away from the body, so no hand sits in a thigh muscle
  for (const s of ["L", "R"]) { const k = s === "L" ? 1 : -1; B0.stand(s, [0.02, 0, k * (DIM.hipW + 0.05)]); B0.armFK(s, [0.05, -0.75, k * 0.66], 10, [1, 0, 0]); }
  const MUS = ["chest", "shoulders_front", "shoulders_side", "shoulders_rear", "biceps", "triceps", "forearms", "abs", "obliques", "lower_back", "upper_back", "lats", "traps", "glutes", "abductors", "adductors", "hip_flexors", "quadriceps", "hamstrings", "calves", "neck"];
  const hlAll = Object.fromEntries(MUS.map((m) => [m, "mus:" + m]));
  const prims0 = B0.prims(hlAll).filter((p) => p.k === "ell" && String(p.m).startsWith("mus:"));
  const pose0 = rig.pose(B0);
  const p0 = new Float32Array(nv * 3);
  skin(body.rest, body.sk, rig.bones, pose0, p0);
  const zones = {};
  for (const p of prims0) {
    const name = p.m.slice(4);
    const w = zones[name] || (zones[name] = new Float32Array(nv));
    const r = p.r.map((v) => v * 1.45);
    for (let i = 0; i < nv; i++) {
      const dx = p0[i * 3] - p.c[0], dy = p0[i * 3 + 1] - p.c[1], dz = p0[i * 3 + 2] - p.c[2];
      const a = (p.R[0][0] * dx + p.R[0][1] * dy + p.R[0][2] * dz) / r[0];
      const b = (p.R[1][0] * dx + p.R[1][1] * dy + p.R[1][2] * dz) / r[1];
      const c = (p.R[2][0] * dx + p.R[2][1] * dy + p.R[2][2] * dz) / r[2];
      const d = Math.sqrt(a * a + b * b + c * c);
      if (d < 1) w[i] = Math.max(w[i], 1 - sm(0.45, 1, d));
    }
  }
  REAL = {
    rig, body, bodyMesh, eyes, bunG, bunRest, zones, glowA,
    setFeet(bare) { body.rest = bare ? restBare : restShoe; bareU.value = bare ? 1 : 0; },
    setMuscles(ex) {
      glowA.fill(0);
      const z = (m) => zones[m.startsWith("shoulders") ? "shoulders_side" : m];
      for (const [list, k] of [[ex.muscles?.s || [], 0.55], [ex.muscles?.p || [], 1]]) {
        for (const m of list) { const w = z(m); if (!w) continue; for (let i = 0; i < nv; i++) glowA[i] = Math.max(glowA[i], w[i] * k); }
      }
      body.g.attributes.aGlow.needsUpdate = true;
    },
    draw(f) {
      const B = f.body;
      for (const s of ["L", "R"]) if (!B.limb["arm" + s]) B.hang(s);
      // fingers: wrapped round a bar or handle, flat on the floor, else relaxed
      const grip = {};
      for (const s of ["L", "R"]) {
        const e = B.limb["arm" + s].e;
        let g = e[1] < 0.075 ? "flat" : "relaxed";
        for (const p of f.eq) {
          if (g !== "relaxed" || p.k !== "cyl") continue;
          const ab = vsub(p.b, p.a), L2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] || 1e-9;
          const ae = vsub(e, p.a);
          const t = Math.max(0, Math.min(1, (ae[0] * ab[0] + ae[1] * ab[1] + ae[2] * ab[2]) / L2));
          const cp = [p.a[0] + ab[0] * t, p.a[1] + ab[1] * t, p.a[2] + ab[2] * t];
          if (vlen(vsub(e, cp)) < Math.max(p.r1, p.r2) + 0.045) g = "grip";
        }
        grip[s] = g;
      }
      const pose = rig.pose(B, grip);
      skin(body.rest, body.sk, rig.bones, pose, body.g.attributes.position.array);
      body.g.attributes.position.needsUpdate = true; body.g.computeVertexNormals();
      skin(eyes.rest, eyes.sk, rig.bones, pose, eyes.g.attributes.position.array);
      eyes.g.attributes.position.needsUpdate = true; eyes.g.computeVertexNormals();
      const R = pose.R[headIx], P = pose.P[headIx], h = rig.bones[headIx].head;
      const bp = bunG.attributes.position.array;
      for (let i = 0; i < bunRest.length; i += 3) {
        const x = bunRest[i] - h[0], y = bunRest[i + 1] - h[1], z = bunRest[i + 2] - h[2];
        bp[i] = P[0] + R[0][0] * x + R[1][0] * y + R[2][0] * z;
        bp[i + 1] = P[1] + R[0][1] * x + R[1][1] * y + R[2][1] * z;
        bp[i + 2] = P[2] + R[0][2] * x + R[1][2] * y + R[2][2] * z;
      }
      bunG.attributes.position.needsUpdate = true; bunG.computeVertexNormals();
    },
  };
}

let group = null;
let frames = [];
let meshes = [];

function setBasis(mesh, X, Y, Z, p) {
  mesh.matrix.set(X[0], Y[0], Z[0], p[0], X[1], Y[1], Z[1], p[1], X[2], Y[2], Z[2], p[2], 0, 0, 0, 1);
  mesh.matrixWorldNeedsUpdate = true;
}
const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vlen = (a) => Math.hypot(a[0], a[1], a[2]);
const vscale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vnorm = (a) => vscale(a, 1 / (vlen(a) || 1));
function perp(v) { const a = Math.abs(v[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; return vnorm(vcross(v, a)); }

function makeMesh(p) {
  let geo;
  if (p.k === "ell") geo = unitSphere;
  else if (p.k === "cyl") geo = new THREE.CylinderGeometry(p.r2, p.r1, 1, 26, 1, false);
  else if (p.k === "box") geo = new RoundedBoxGeometry(p.s[0], p.s[1], p.s[2], 3, Math.min(p.rr ?? 0.02, Math.min(...p.s) / 2 - 1e-4));
  else if (p.k === "tor") geo = new THREE.TorusGeometry(p.R0, p.r, 12, 36);
  const m = new THREE.Mesh(geo, MATS[p.m] || MATS.frame);
  m.matrixAutoUpdate = false;
  m.castShadow = p.m !== "mat";
  m.receiveShadow = true;
  return m;
}
function place(mesh, p) {
  if (p.k === "ell") setBasis(mesh, vscale(p.R[0], p.r[0]), vscale(p.R[1], p.r[1]), vscale(p.R[2], p.r[2]), p.c);
  else if (p.k === "cyl") {
    const d = vsub(p.b, p.a); const L = vlen(d) || 1e-6; const Y = vscale(d, 1 / L);
    const X = perp(Y); const Z = vcross(X, Y);
    setBasis(mesh, X, vscale(Y, L), Z, [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2]);
  } else setBasis(mesh, p.R[0], p.R[1], p.R[2], p.c);
}

function camDir(az, el) {
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
}

window.list = () => EX.map((e) => ({ id: e.id, title: e.title, nl: e.nl, group: e.group, dur: e.dur || 2.8, muscles: e.muscles, equipment: e.equipment, hevy: e.hevy || [], aliases: e.aliases || [] }));

window.load = (id, nOverride) => {
  const ex = EX.find((e) => e.id === id);
  if (!ex) throw new Error("unknown " + id);
  const dur = ex.dur || 2.8;
  const n = nOverride || Math.round(dur * FPS);
  frames = [];
  for (let i = 0; i < n; i++) frames.push(computeFrame(ex, i / n));
  if (group) { scene.remove(group); group.traverse((o) => { if (o.geometry && o.geometry !== unitSphere) o.geometry.dispose(); }); }
  group = new THREE.Group();
  meshes = frames[0].prims.map((p) => { const m = makeMesh(p); group.add(m); return m; });
  if (REAL) {
    frames[0].prims.forEach((p, k) => { if (p.g) meshes[k].visible = false; });
    REAL.setMuscles(ex);
    REAL.setFeet(!!ex.barefoot);
  }
  if (STYLE === "line") {
    let eq = 20;
    frames[0].prims.forEach((p, k) => {
      const cls = p.m === "mat" ? 4 : p.g ? (p.m === "m1" ? 1 : p.m === "m2" ? 2 : 0) : 3;
      const id = p.m === "mat" ? 0 : p.g ? GROUP_ID[p.g] || 1 : eq++;
      meshes[k].material = idMaterial(id, cls);
      meshes[k].castShadow = false;
      meshes[k].userData.idMat = meshes[k].material;
      meshes[k].userData.clsMat = idMaterial(0, p.g ? cls : 3);
      meshes[k].userData.grow = !!p.g && (p.m === "m1" || p.m === "m2");
      if (p.m === "mat") {
        // the mat lies under everything: never let it hide a hand or knee that touches the floor
        meshes[k].renderOrder = -1;
        meshes[k].userData.idMat.depthWrite = false;
        meshes[k].userData.clsMat.depthWrite = false;
      }
    });
  }
  scene.add(group);

  // camera fit
  const cam = { az: 30, el: 8, zoom: 1, ...(ex.cam || {}) };
  const d = camDir(cam.az, cam.el);
  const r = vnorm(vcross([0, 1, 0], d));
  const u = vcross(d, r);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  let gx = 0, gz = 0, gn = 0;
  for (const f of frames) for (const p of f.fit) {
    const x = p[0] * r[0] + p[1] * r[1] + p[2] * r[2];
    const y = p[0] * u[0] + p[1] * u[1] + p[2] * u[2];
    const z = p[0] * d[0] + p[1] * d[1] + p[2] * d[2];
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    gx += p[0]; gz += p[2]; gn++;
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + (cam.dy || 0), cz = (z0 + z1) / 2;
  const half = (Math.max(x1 - x0, y1 - y0) / 2) * 1.13 / cam.zoom;
  const fov = (camera.fov * Math.PI) / 180;
  const dist = half / Math.tan(fov / 2) + (z1 - cz);
  const target = [r[0] * cx + u[0] * cy + d[0] * cz, r[1] * cx + u[1] * cy + d[1] * cz, r[2] * cx + u[2] * cy + d[2] * cz];
  camera.position.set(target[0] + d[0] * dist, target[1] + d[1] * dist, target[2] + d[2] * dist);
  camera.up.set(0, 1, 0);
  camera.lookAt(target[0], target[1], target[2]);
  camera.near = Math.max(0.05, dist - 6); camera.far = dist + 8;
  camera.updateProjectionMatrix();

  const lightAt = (light, az, el, dd = 6) => {
    const v = camDir(az, el);
    light.position.set(target[0] + v[0] * dd, target[1] + v[1] * dd, target[2] + v[2] * dd);
    light.target.position.set(target[0], target[1], target[2]);
    light.target.updateMatrixWorld();
  };
  lightAt(key, cam.az + 35, 55);
  lightAt(rim, cam.az + 160, 25);
  lightAt(fill, cam.az - 70, 10);
  glow.position.set(gx / gn, 0.0005, gz / gn);
  return n;
};

window.frame = (i, type = "image/jpeg", quality = 0.94) => {
  const f = frames[i];
  for (let k = 0; k < meshes.length; k++) place(meshes[k], f.prims[k]);
  if (STYLE === "line") {
    if (PROF) { gl0(); tp = performance.now(); }
    renderer.setClearColor(0x000000, 1);
    if (INK.m1) {
      for (let k = 0; k < meshes.length; k++) {
        const m = meshes[k];
        m.material = m.userData.clsMat;
        if (m.userData.grow) place(m, { ...f.prims[k], r: f.prims[k].r.map((v) => v * 1.3) });
      }
      renderer.setRenderTarget(rtCls); renderer.clear(); renderer.render(scene, camera); tick("cls");
      for (let k = 0; k < meshes.length; k++) {
        const m = meshes[k];
        m.material = m.userData.idMat;
        if (m.userData.grow) place(m, f.prims[k]);
      }
    }
    renderer.setRenderTarget(rtScene);
    renderer.clear();
    renderer.render(scene, camera); tick("id");
    edgeMat.uniforms.near.value = camera.near; edgeMat.uniforms.far.value = camera.far;
    post(edgeMat, rtEdge);
    const L = rtMask.width;
    for (const [m, a, b, part] of [[rtMask, rtBlurA, rtBlurB, 0], [rtMask2, rtBlurA2, rtBlurB2, 1]]) {
      maskMat.uniforms.part.value = part; post(maskMat, m);
      blurMat.uniforms.tSrc.value = m.texture; blurMat.uniforms.dir.value.set(1 / L, 0); post(blurMat, a);
      blurMat.uniforms.tSrc.value = a.texture; blurMat.uniforms.dir.value.set(0, 1 / L); post(blurMat, b);
    }
    post(fieldMat, rtField);
    post(finalMat, null);
  } else {
    if (REAL) REAL.draw(f);
    renderer.render(scene, camera);
  }
  const url = renderer.domElement.toDataURL(type, quality); tick("encode"); return url;
};
window.ready = true;
