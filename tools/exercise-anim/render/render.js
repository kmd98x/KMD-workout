import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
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
  // the same filled figure on a darker, browner bordeaux: darker than every
  // tile of that palette, so the app can blend it away (mix-blend lighten)
  filldark: { bg: "#1a0a0c", fill: "#82606a", line: "#e6dad0", m1: "#ead5bf", m2: "#b8978a", eq: "#4a2a37", mat: "#3a1b28" },
  // black and gold: warm grey figure, gold working muscles, near-black
  // background that blends away on every tile of that palette
  noir: { bg: "#080808", fill: "#6c635b", line: "#ece6dc", m1: "#e6cc98", m2: "#a88d66", eq: "#2a2724", mat: "#1d1b19" },
  // filled figure for the navy palette: slate-blue body, white working muscles.
  // The background is darker than every navy tile, so the app can blend it
  // away (mix-blend-mode: lighten).
  navy: { bg: "#0b1530", fill: "#56688f", line: "#f5f5f5", m1: "#f5f5f5", m2: "#a9b8d6", eq: "#1f2e56", mat: "#16224a" },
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
  } else renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL(type, quality); tick("encode"); return url;
};
window.ready = true;
