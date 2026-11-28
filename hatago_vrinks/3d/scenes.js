// 喫茶はたご 3D版：13ページ分の3Dシーン
// 座標は「z=0 の面で 1 単位 = ステージの 1px」。原点はステージ中央、y は上向き。
import * as THREE from 'three';
import { MEMBERS } from './data.js';

export const D = 1400;
export const IMAGES = {
  interior: 'img/interior.jpg', logo: 'img/logo.png',
  c1: 'img/interior_concept.jpg', c2: 'img/posters_concept.jpg', c3: 'img/gallery.jpg',
  s1: 'img/chat_group.jpg', s2: 'img/event_boards.jpg', s3: 'img/music_shelf.jpg',
  poster: 'img/nigaoe_poster.jpg', tree: 'img/momi_tree.jpg'
};

// ===== 小さな道具 =====
const C = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeOut = x => 1 - Math.pow(1 - clamp01(x), 3);
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const sx2w = x => x - 800;          // ステージ x → 世界 x
const sy2w = y => 450 - y;          // ステージ y → 世界 y
const aspectOf = t => t.image.width / t.image.height;

let U = null; // main.js から受け取る共有の値（uPR, mouse）

const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.22, 'rgba(255,255,255,.5)'); gr.addColorStop(.55, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
function glow(color, size, k = 2, op = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTex, color: C(color, k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op });
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1); return s;
}
function flatGlow(color, size, k = 1) {
  const m = new THREE.MeshBasicMaterial({ map: glowTex, color: C(color, k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); p.rotation.x = -Math.PI / 2; return p;
}
function label(text, { size = 64, color = '#fff', weight = 900, font = '"Zen Kaku Gothic New"' } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size * 2;
  const g = c.getContext('2d'); g.fillStyle = color; g.font = `${weight} ${size * 1.3}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, size, size * 1.05);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); return s;
}
function sampleText(text, font, w, h, step) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2);
  const d = g.getImageData(0, 0, w, h).data, out = [];
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (d[(y * w + x) * 4 + 3] > 140) out.push([x - w / 2, h / 2 - y]);
  return out;
}

// 写真（縦横比は元のまま。幅だけ決めて高さは写真の比率から出す）
const PHOTO_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const PHOTO_FS = `uniform sampler2D map; uniform float uOp, uSweep, uDim, uRefl; varying vec2 vUv;
  void main(){ vec4 c = texture2D(map, vUv);
    float s = uSweep > -.5 ? smoothstep(.13, 0., abs((vUv.x + vUv.y * .45) - uSweep * 1.9 + .25)) : 0.;
    float a = uOp; if (uRefl > .5) a *= .26 * (1. - smoothstep(0., .5, vUv.y));
    gl_FragColor = vec4(c.rgb * uDim + vec3(s * .55), a); }`;
function photoMat(t, dim = .93) {
  return new THREE.ShaderMaterial({ uniforms: { map: { value: t }, uOp: { value: 1 }, uSweep: { value: -1 }, uDim: { value: dim }, uRefl: { value: 0 } }, vertexShader: PHOTO_VS, fragmentShader: PHOTO_FS, transparent: true });
}
function photo(t, width, { frame = 0, frameColor = '#efe4cc', dim = .93 } = {}) {
  const h = width / aspectOf(t);
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, h), photoMat(t, dim)); m.position.z = 1; g.add(m);
  if (frame) { const f = new THREE.Mesh(new THREE.PlaneGeometry(width + frame * 2, h + frame * 2), new THREE.MeshBasicMaterial({ color: C(frameColor, .82), transparent: true })); g.add(f); g.userData.frame = f; }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(width + frame * 2 + 60, h + frame * 2 + 60), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, opacity: .55, depthWrite: false }));
  sh.position.set(14, -18, -6); sh.scale.set(1.15, 1.25, 1); g.add(sh);
  g.userData = Object.assign(g.userData, { mesh: m, shadow: sh, w: width, h });
  return g;
}
function setGroupOpacity(g, a) {
  g.traverse(o => { if (!o.material) return; if (o.material.uniforms && o.material.uniforms.uOp) o.material.uniforms.uOp.value = a; else { o.material.opacity = (o.userData.baseOp != null ? o.userData.baseOp : (o.userData.baseOp = o.material.opacity)) * a; } });
  g.visible = a > .003;
}

// 光の粒（加算合成）
const SOFT_FS = 'varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., r); gl_FragColor = vec4(vC, a * a * vA); }';
function pointsMat(vs, uniforms = {}, { fs = SOFT_FS, additive = true } = {}) {
  return new THREE.ShaderMaterial({ uniforms: Object.assign({ uPR: U.uPR, uT: { value: 0 }, uOp: { value: 1 } }, uniforms), vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
}
function geo(attrs, n) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(attrs.position || new Float32Array(n * 3), 3));
  for (const [k, v] of Object.entries(attrs)) if (k !== 'position') g.setAttribute(k, new THREE.Float32BufferAttribute(v.data, v.size));
  return g;
}
function points(g, m) { const p = new THREE.Points(g, m); p.frustumCulled = false; return p; }

// ふわふわ漂う粒（湯気・ほこり・ホタル）
const DUST_VS = `attribute float aSeed; attribute float aSize; uniform float uT, uPR, uOp, uRise, uSway; uniform vec3 uMin, uSize, uCol;
  varying vec3 vC; varying float vA;
  void main(){ vec3 p = position;
    float yy = mod(p.y - uMin.y + uT * uRise * (.4 + aSeed), uSize.y); p.y = uMin.y + yy;
    p.x += sin(uT * .3 + aSeed * 20.) * uSway; p.z += cos(uT * .23 + aSeed * 13.) * uSway;
    vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPR * (1400. / -mv.z);
    float f = yy / uSize.y; vC = uCol * (.7 + .3 * sin(uT * 1.7 + aSeed * 40.));
    vA = uOp * smoothstep(0., .12, f) * smoothstep(1., .8, f); }`;
function dust({ n = 400, min = [-1800, -900, -2500], size = [3600, 1800, 2800], col = '#ffd9a0', k = 1, sz = [2, 5], rise = 20, sway = 30, op = .6, seed = 1 }) {
  const r = rng(seed), pos = new Float32Array(n * 3), s = new Float32Array(n), a = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = min[0] + r() * size[0]; pos[i * 3 + 1] = min[1] + r() * size[1]; pos[i * 3 + 2] = min[2] + r() * size[2]; s[i] = r(); a[i] = sz[0] + r() * (sz[1] - sz[0]); }
  const m = pointsMat(DUST_VS, { uRise: { value: rise }, uSway: { value: sway }, uMin: { value: new THREE.Vector3(...min) }, uSize: { value: new THREE.Vector3(...size) }, uCol: { value: C(col, k) } });
  m.uniforms.uOp.value = op;
  return points(geo({ position: pos, aSeed: { data: s, size: 1 }, aSize: { data: a, size: 1 } }, n), m);
}

// 光の円すい（スポットライトの光の筋）
function beamCone(radius, height, color, k = 1) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: C(color, k) }, uI: { value: 1 } },
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uCol; uniform float uI; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(abs(dot(vN, vV)), 1.6); float a = f * mix(.05, .32, vY) * uI; gl_FragColor = vec4(uCol, a); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
  return new THREE.Mesh(new THREE.ConeGeometry(radius, height, 48, 1, true), m);
}

// 2階のばね（行き過ぎて戻る動き）
class Spring {
  constructor(v, k = 30, c = 8.5) { this.v = v.clone(); this.vel = new THREE.Vector3(); this.k = k; this.c = c; }
  step(target, dt, instant) {
    if (instant) { this.v.copy(target); this.vel.set(0, 0, 0); return this.v; }
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) {
      this.vel.x += ((target.x - this.v.x) * this.k - this.vel.x * this.c) * h;
      this.vel.y += ((target.y - this.v.y) * this.k - this.vel.y * this.c) * h;
      this.vel.z += ((target.z - this.v.z) * this.k - this.vel.z * this.c) * h;
      this.v.addScaledVector(this.vel, h);
    }
    return this.v;
  }
}

// ===== ページの共通部分 =====
class Slide {
  constructor(ctx, beats, bg) {
    this.ctx = ctx; this.beats = beats;
    this.scene = new THREE.Scene(); this.scene.background = C(bg);
    this.cam = new THREE.PerspectiveCamera(35, 16 / 9, 1, 40000); this.cam.position.set(0, 0, D);
    this.beat = 0; this.bt = 0; this.age = 0; this.inst = false; this.hold = null;
  }
  enter(b, instant) { this.age = instant ? 100 : 0; this.reset && this.reset(); this.setBeat(b, instant); }
  setBeat(b, instant) { const prev = this.beat; this.beat = b; this.bt = instant ? 100 : 0; this.inst = !!instant; this.onBeat && this.onBeat(b, prev, !!instant); }
  tick(dt, t) { this.bt += dt; this.age += dt; this.update(dt, t); this.inst = false; }
  d(a, b, l, dt) { return this.inst ? b : damp(a, b, l, dt); }
  lights(amb = 1, key = 3, keyCol = '#ffd2a0', keyPos = [-600, 800, 900]) {
    this.scene.add(new THREE.AmbientLight('#ffffff', amb));
    const k = new THREE.DirectionalLight(keyCol, key); k.position.set(...keyPos); this.scene.add(k);
    const r = new THREE.DirectionalLight('#9fb6ff', key * .35); r.position.set(700, 300, -600); this.scene.add(r);
  }
}

// ===== 1 表紙：湯気が集まって店名になる =====
const TITLE_Y = 60;
class Cover extends Slide {
  constructor(ctx) {
    super(ctx, 3, '#0b0806'); this.hold = [6800, 4600, 5200];
    const { tex } = ctx, sc = this.scene;
    // 奥の店内写真（暗いところから灯る）
    const z = -1100, visH = 900 * (D - z) / D, a = aspectOf(tex.interior);
    const w = visH * 16 / 9 * 1.25;
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(w, w / a), photoMat(tex.interior, 0)); this.bg.position.z = z; sc.add(this.bg);
    // カップ
    this.lights(1.1, 3.2, '#ffcf9a', [-500, 700, 900]);
    const warm = new THREE.PointLight('#ffb064', 2.2, 0, 0); warm.position.set(300, -150, 500); sc.add(warm);
    const cup = new THREE.Group();
    const prof = [[0, 0], [62, 0], [70, 6], [84, 54], [93, 112], [97, 140], [92, 140], [88, 113], [80, 58], [66, 13], [0, 13]].map(p => new THREE.Vector2(p[0], p[1]));
    const porcelain = new THREE.MeshStandardMaterial({ color: '#f1e8d8', roughness: .32, metalness: 0 });
    cup.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 64), porcelain));
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(89, 48), new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: .15 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 122; cup.add(coffee);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(34, 9, 16, 40, Math.PI * 1.25), porcelain); handle.position.set(96, 70, 0); handle.rotation.z = -Math.PI * .62; cup.add(handle);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(165, 120, 14, 64), porcelain); saucer.position.y = -6; cup.add(saucer);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(91.5, 87.5, 12, 64, 1, true), new THREE.MeshStandardMaterial({ color: '#557f35', roughness: .4 })); band.position.y = 96; cup.add(band);
    cup.position.set(560, -390, 120); cup.rotation.set(.34, -.5, 0); sc.add(cup); this.cup = cup;
    cup.updateMatrixWorld(true);
    const mouth = new THREE.Vector3(0, 130, 0).applyMatrix4(cup.matrixWorld);
    // 店名の形（文字の輪郭から点を取る）
    const pts = sampleText('喫茶はたご', '900 196px "Zen Kaku Gothic New"', 1600, 320, 2);
    const r = rng(7), n = 5200;
    const tgt = new Float32Array(n * 3), seed = new Float32Array(n), del = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = pts.length ? pts[Math.floor(r() * pts.length)] : [0, 0];
      tgt[i * 3] = p[0] + (r() - .5) * 1.5; tgt[i * 3 + 1] = TITLE_Y + p[1] + (r() - .5) * 1.5; tgt[i * 3 + 2] = (r() - .5) * 6;
      seed[i] = r(); del[i] = ((p[0] + 800) / 1600) * .5 + r() * .12;
    }
    const VS = `attribute vec3 aTarget; attribute float aSeed; attribute float aDelay;
      uniform float uT, uPR, uForm, uBright; uniform vec3 uCup; varying vec3 vC; varying float vA;
      void main(){
        float h = fract(uT * .11 + aSeed * 7.13);
        vec3 rise = uCup + vec3(sin(uT * .9 + aSeed * 40.) * (8. + h * 80.) - h * h * 260., h * 760., cos(uT * .7 + aSeed * 23.) * (8. + h * 50.));
        float k = smoothstep(aDelay, aDelay + .38, uForm); float e = k * k * (3. - 2. * k);
        vec3 tg = aTarget + vec3(sin(uT * 1.3 + aSeed * 50.), cos(uT * 1.1 + aSeed * 30.), 0.) * 1.4;
        vec3 mid = mix(rise, tg, e) + vec3(0., sin(e * 3.14159) * 120. * (aSeed - .5), sin(e * 3.14159) * 160.);
        vec4 mv = modelViewMatrix * vec4(mid, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = mix(7., 3.2, e) * uPR * (1400. / -mv.z);
        vA = mix((1. - h) * smoothstep(0., .08, h) * .32, uBright, e);
        vC = mix(vec3(1., .93, .82), vec3(1.3, 1.12, .9), e); }`;
    this.steam = points(geo({ aTarget: { data: tgt, size: 3 }, aSeed: { data: seed, size: 1 }, aDelay: { data: del, size: 1 } }, n),
      pointsMat(VS, { uForm: { value: 0 }, uBright: { value: 1.2 }, uCup: { value: mouth } }));
    sc.add(this.steam);
    // カップから立ちのぼり続ける湯気
    const n2 = 700, s2 = new Float32Array(n2), t2 = new Float32Array(n2 * 3), d2 = new Float32Array(n2).fill(9);
    for (let i = 0; i < n2; i++) s2[i] = r();
    this.wisp = points(geo({ aTarget: { data: t2, size: 3 }, aSeed: { data: s2, size: 1 }, aDelay: { data: d2, size: 1 } }, n2),
      pointsMat(VS, { uForm: { value: 0 }, uBright: { value: 0 }, uCup: { value: mouth } }));
    sc.add(this.wisp);
    this.embers = dust({ n: 260, col: '#ffbf70', k: 1.6, sz: [2, 4], rise: 16, op: .5, seed: 11 }); sc.add(this.embers);
  }
  update(dt, t) {
    const u = this.steam.material.uniforms;
    u.uT.value = t; u.uForm.value = clamp01(this.age / 4.2);
    u.uBright.value = this.age < 4.3 ? 1.25 : this.d(u.uBright.value, .2, 2.2, dt);
    this.wisp.material.uniforms.uT.value = t;
    this.embers.material.uniforms.uT.value = t;
    const bu = this.bg.material.uniforms;
    bu.uDim.value = this.d(bu.uDim.value, this.beat >= 2 ? .42 : this.beat >= 1 ? .2 : .06, 1.6, dt);
    this.cup.rotation.y = -.5 + Math.sin(t * .3) * .06;
    const m = this.ctx.U.mouse;
    this.cam.position.x = this.d(this.cam.position.x, m.x * 22, 2, dt);
    this.cam.position.y = this.d(this.cam.position.y, m.y * 14, 2, dt);
    this.cam.lookAt(0, 0, 0);
  }
}

// ===== 2 喫茶はたごとは：広い世界の片隅に灯る暖かい光 =====
class World extends Slide {
  constructor(ctx) {
    super(ctx, 4, '#04060c'); this.hold = [4800, 5200, 5600, 5600];
    const sc = this.scene, r = rng(21);
    // 無数の小さな光（たくさんのインスタンス）
    const n = 8000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sd = new Float32Array(n), sz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - .5) * 9000; pos[i * 3 + 1] = (r() - .5) * 5000; pos[i * 3 + 2] = -r() * 7000 + 300;
      const c = .45 + r() * .75, hue = r();
      col[i * 3] = c * (hue < .15 ? 1.1 : .78); col[i * 3 + 1] = c * (hue < .15 ? .95 : .88); col[i * 3 + 2] = c * (hue < .15 ? .8 : 1.15);
      sd[i] = r(); sz[i] = 5 + Math.pow(r(), 3) * 16;
    }
    const VS = `attribute vec3 aCol; attribute float aSeed; attribute float aSize; uniform float uT, uPR, uOp; varying vec3 vC; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPR * (1400. / max(-mv.z, 60.));
        vC = aCol; vA = uOp * (.55 + .45 * sin(uT * (1. + aSeed * 2.) + aSeed * 60.)); }`;
    this.field = points(geo({ position: pos, aCol: { data: col, size: 3 }, aSeed: { data: sd, size: 1 }, aSize: { data: sz, size: 1 } }, n), pointsMat(VS));
    sc.add(this.field);
    // 片隅の暖かい光と小さなお店
    const P = this.P = new THREE.Vector3(-520, -235, -160);
    this.halo = glow('#ffb35a', 620, 1.1, .9); this.halo.position.copy(P); sc.add(this.halo);
    this.core = glow('#ffc070', 90, 4); this.core.position.copy(P).add(new THREE.Vector3(0, 10, 30)); sc.add(this.core);
    this.lights(.7, 1.6, '#c8d4ff', [400, 800, 600]);
    const lamp = new THREE.PointLight('#ffae5c', 3.2, 0, 0); lamp.position.copy(P).add(new THREE.Vector3(0, 60, 160)); sc.add(lamp);
    const house = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: '#6a5140', roughness: .8 }), roofM = new THREE.MeshStandardMaterial({ color: '#3a2b22', roughness: .7 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(96, 66, 78), wood); body.position.y = 33; house.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(82, 46, 4), roofM); roof.position.y = 88; roof.rotation.y = Math.PI / 4; roof.scale.z = .9; house.add(roof);
    const winM = new THREE.MeshBasicMaterial({ color: C('#ffc477', 3) });
    [[-24, 34], [24, 34]].forEach(([x, y]) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(22, 18), winM); w.position.set(x, y, 39.5); house.add(w); });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(16, 30), new THREE.MeshBasicMaterial({ color: C('#ffb060', 2.2) })); door.position.set(0, 15, 39.6); house.add(door);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(140, 6, 120), wood); deck.position.y = -3; house.add(deck);
    house.position.copy(P).add(new THREE.Vector3(0, -30, 0)); house.rotation.y = .35; house.scale.setScalar(.82); sc.add(house); this.house = house;
    // 営業日の輪（月・水・木・金が灯る）
    this.ring = new THREE.Group(); this.ring.position.copy(P).add(new THREE.Vector3(0, 6, 0)); sc.add(this.ring);
    const days = ['月', '火', '水', '木', '金', '土', '日'], open = [1, 0, 1, 1, 1, 0, 0];
    this.dayObjs = days.map((d, i) => {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 7, R = 118;
      const g = new THREE.Group(); g.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
      const l = label(d, { size: 64, color: open[i] ? '#fff3dc' : '#7f8597' }); l.scale.set(30, 30, 1); g.add(l);
      const gl = glow(open[i] ? '#ffb35a' : '#6b7894', open[i] ? 78 : 40, open[i] ? 1.8 : .5); gl.position.z = -1; g.add(gl);
      this.ring.add(g); return { g, l, gl, open: open[i] };
    });
    const rl = new THREE.Mesh(new THREE.TorusGeometry(118, .9, 6, 120), new THREE.MeshBasicMaterial({ color: C('#ffcf90', 1.2), transparent: true, opacity: .5 }));
    rl.rotation.x = Math.PI / 2; this.ring.add(rl); this.ringLine = rl;
    // あちこちから立ち寄る人の光
    const m = 420, from = new Float32Array(m * 3), s2 = new Float32Array(m);
    for (let i = 0; i < m; i++) { from[i * 3] = (r() - .5) * 2600; from[i * 3 + 1] = (r() - .2) * 1400; from[i * 3 + 2] = -r() * 2600 + 200; s2[i] = r(); }
    const VV = `attribute vec3 aFrom; attribute float aSeed; uniform float uT, uPR, uOp; uniform vec3 uTo; varying vec3 vC; varying float vA;
      void main(){ float q = fract(uT * .085 + aSeed); float e = q * q * (3. - 2. * q);
        vec3 p = mix(aFrom, uTo, e); p.y += sin(q * 3.14159) * (90. + aSeed * 240.);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.4 + aSeed * 2.) * uPR * (1400. / max(-mv.z, 60.));
        vC = mix(vec3(.85, .92, 1.25), vec3(1.5, 1.15, .7), e); vA = uOp * smoothstep(0., .12, q) * smoothstep(1., .9, q); }`;
    this.visitors = points(geo({ aFrom: { data: from, size: 3 }, aSeed: { data: s2, size: 1 } }, m), pointsMat(VV, { uTo: { value: P.clone().add(new THREE.Vector3(0, -10, 40)) } }));
    this.visitors.material.uniforms.uOp.value = 0; sc.add(this.visitors);
    this.fly = 0; this.ringOp = 0;
  }
  reset() { this.fly = this.beat >= 1 ? 1 : 0; }
  update(dt, t) {
    this.field.material.uniforms.uT.value = t;
    this.field.rotation.y = Math.sin(t * .03) * .05;
    this.visitors.material.uniforms.uT.value = t;
    const b = this.beat;
    this.fly = this.d(this.fly, b >= 1 ? 1 : 0, 1.1, dt);
    const e = ease(this.fly), P = this.P;
    const near = P.clone().add(new THREE.Vector3(190, 95, 520)), look = P.clone().add(new THREE.Vector3(120, 18, 0));
    const m = this.ctx.U.mouse;
    this.cam.position.set(0 + m.x * 30, m.y * 18, D).lerp(near, e); this.cam.position.y += Math.sin(e * Math.PI) * 140;
    this.cam.lookAt(new THREE.Vector3(0, 0, 0).lerp(look, e));
    this.halo.material.opacity = (.75 + .2 * Math.sin(t * 1.3)) * (1 - .72 * e);
    this.ringOp = this.d(this.ringOp, b >= 2 ? 1 : 0, 2.2, dt);
    this.ring.rotation.y = t * .12;
    this.ring.scale.setScalar(.6 + .4 * ease(this.ringOp));
    this.dayObjs.forEach((o, i) => {
      const lit = b >= 2 ? clamp01((this.bt - .25 - i * .12) * 3) : 0;
      o.l.material.opacity = this.ringOp * (o.open ? 1 : .6);
      o.gl.material.opacity = this.ringOp * (o.open ? (.3 + .7 * (this.inst ? 1 : lit)) * (.85 + .15 * Math.sin(t * 2 + i)) : .4);
    });
    this.ringLine.material.opacity = .45 * this.ringOp;
    const vu = this.visitors.material.uniforms; vu.uOp.value = this.d(vu.uOp.value, b >= 3 ? 1 : 0, 1.5, dt);
  }
}

// ===== 3 コンセプト：光の中に浮かぶ3枚の額 =====
class Gallery extends Slide {
  constructor(ctx) {
    super(ctx, 5, '#0a0807'); this.hold = [3800, 5200, 5200, 5200, 5600];
    const { tex } = ctx, sc = this.scene;
    sc.fog = new THREE.Fog('#0a0807', 2400, 6000);
    this.lights(1.0, 1.6);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshStandardMaterial({ color: '#1a130e', roughness: .9 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -330; sc.add(floor);
    this.slots = [-500, 0, 500];
    this.frames = [tex.c1, tex.c2, tex.c3].map((t, i) => {
      const g = photo(t, 440, { frame: 14 }); sc.add(g);
      const spring = new Spring(new THREE.Vector3(this.slots[i] * 1.4, 300, -2800), 18, 7.5);
      return { g, spring, rot: 0 };
    });
    this.cones = this.slots.map(x => { const c = beamCone(250, 1000, '#ffd7a0', 1.4); c.position.set(x, 180, -40); sc.add(c); const pool = flatGlow('#ffcf90', 620, .55); pool.position.set(x, -328, -40); sc.add(pool); return { c, pool }; });
    this.fcone = beamCone(380, 1200, '#fff0d0', 1.6); this.fcone.position.set(0, 300, 340); sc.add(this.fcone);
    this.motes = dust({ n: 700, min: [-900, -330, -400], size: [1800, 1200, 900], col: '#ffe2b8', k: 1.3, sz: [1.5, 3.5], rise: 8, sway: 40, op: .55, seed: 31 }); sc.add(this.motes);
  }
  state(i) { const b = this.beat; if (b === 4) return 'slot'; if (b < i + 1) return 'hide'; if (b === i + 1) return 'focus'; return 'slot'; }
  update(dt, t) {
    this.motes.material.uniforms.uT.value = t;
    let anyFocus = false;
    this.frames.forEach((f, i) => {
      const s = this.state(i);
      const tgt = s === 'hide' ? new THREE.Vector3(this.slots[i] * 1.4, 300, -2800) : s === 'focus' ? new THREE.Vector3(0, 40, 360) : new THREE.Vector3(this.slots[i], 55, 0);
      if (s === 'focus') anyFocus = true;
      const p = f.spring.step(tgt, dt, this.inst);
      f.g.position.copy(p);
      f.g.position.y += Math.sin(t * .9 + i * 2) * (s === 'hide' ? 0 : 4);
      const rt = s === 'hide' ? (i - 1) * .9 + .6 : s === 'focus' ? Math.sin(t * .6) * .05 : 0;
      f.rot = this.d(f.rot, rt, 2.6, dt); f.g.rotation.y = f.rot;
      f.op = this.d(f.op == null ? 0 : f.op, s === 'hide' ? 0 : 1, 2.4, dt); setGroupOpacity(f.g, f.op);
      const c = this.cones[i]; const ci = s === 'slot' ? 1 : .18;
      c.c.material.uniforms.uI.value = this.d(c.c.material.uniforms.uI.value, ci, 2, dt);
      c.pool.material.opacity = c.c.material.uniforms.uI.value;
    });
    const fu = this.fcone.material.uniforms; fu.uI.value = this.d(fu.uI.value, anyFocus ? 1 : 0, 2.2, dt);
    const m = this.ctx.U.mouse;
    this.cam.position.x = this.d(this.cam.position.x, m.x * 28, 2, dt);
    this.cam.position.y = this.d(this.cam.position.y, m.y * 16, 2, dt);
    this.cam.lookAt(0, 0, 0);
  }
}

// ===== 4 店内でできること：奥から飛んでくる3枚の写真 =====
class Store extends Slide {
  constructor(ctx) {
    super(ctx, 4, '#0d0a08'); this.hold = [3600, 5600, 6200, 6200];
    const { tex } = ctx, sc = this.scene, r = rng(41);
    this.root = new THREE.Group(); sc.add(this.root);
    this.xs = [-500, 0, 500];
    this.cards = [tex.s1, tex.s2, tex.s3].map((t, i) => {
      const g = photo(t, 450, { frame: 8, frameColor: '#fff4dc' });
      const gl = glow('#ffb45a', 760, .7, 0); gl.position.z = -40; g.add(gl); g.userData.gl = gl;
      this.root.add(g);
      const sgn = i - 1 || (i === 0 ? -1 : 1);
      const start = new THREE.Vector3(this.xs[i] * 1.8 + sgn * 500, 650, -3400), startR = new THREE.Vector3(1.1, -1.7 * sgn, .5 * sgn);
      return { g, start, startR, ps: new Spring(start, 30, 8.6), rs: new Spring(startR, 26, 8), shown: -1 };
    });
    // 暖かいぼけた光
    const n = 150, pos = new Float32Array(n * 3), s = new Float32Array(n), cl = new Float32Array(n * 3), sz = new Float32Array(n);
    const pal = [[1.4, .95, .5], [1.2, 1.1, .9], [.7, 1.1, .5]];
    for (let i = 0; i < n; i++) { pos[i * 3] = (r() - .5) * 5200; pos[i * 3 + 1] = (r() - .5) * 2800; pos[i * 3 + 2] = -300 - r() * 3200; s[i] = r(); sz[i] = 30 + r() * 110; const p = pal[Math.floor(r() * 3)]; cl.set(p, i * 3); }
    const VS = `attribute float aSeed; attribute float aSize; attribute vec3 aCol; uniform float uT, uPR, uOp; varying vec3 vC; varying float vA;
      void main(){ vec3 p = position; p.x += sin(uT * .1 + aSeed * 9.) * 80.; p.y += cos(uT * .08 + aSeed * 7.) * 60.;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPR * (1400. / -mv.z);
        vC = aCol; vA = uOp * (.07 + .1 * aSeed) * (.75 + .25 * sin(uT * .7 + aSeed * 30.)); }`;
    const BOKEH_FS = 'varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, .42, r) * (.6 + .4 * smoothstep(.0, .45, r)); gl_FragColor = vec4(vC, a * vA); }';
    this.bokeh = points(geo({ position: pos, aSeed: { data: s, size: 1 }, aSize: { data: sz, size: 1 }, aCol: { data: cl, size: 3 } }, n), pointsMat(VS, {}, { fs: BOKEH_FS }));
    sc.add(this.bokeh);
  }
  onBeat(b, prev, inst) { this.cards.forEach((c, i) => { if (b >= i + 1 && c.shown < 0) c.shown = inst ? -100 : this.age; if (b < i + 1) c.shown = -1; }); }
  reset() { this.cards.forEach(c => { c.shown = -1; c.ps.v.copy(c.start); c.ps.vel.set(0, 0, 0); c.rs.v.copy(c.startR); c.rs.vel.set(0, 0, 0); }); }
  update(dt, t) {
    this.bokeh.material.uniforms.uT.value = t;
    this.cards.forEach((c, i) => {
      const on = this.beat >= i + 1;
      const p = c.ps.step(on ? new THREE.Vector3(this.xs[i], 95, 0) : c.start, dt, this.inst);
      const rr = c.rs.step(on ? new THREE.Vector3(0, 0, 0) : c.startR, dt, this.inst);
      c.g.position.copy(p); c.g.position.y += on ? Math.sin(t * .8 + i * 1.7) * 3 : 0;
      c.g.rotation.set(rr.x, rr.y, rr.z);
      c.op = this.d(c.op == null ? 0 : c.op, on ? 1 : 0, 3, dt); setGroupOpacity(c.g, c.op);
      const sw = c.shown >= 0 ? (this.age - c.shown - .7) / 1.1 : 2;
      c.g.userData.mesh.material.uniforms.uSweep.value = sw > -.05 && sw < 1 ? sw * 1.6 - .3 : -1;
      c.g.userData.gl.material.opacity = .45 * c.op;
    });
    const m = this.ctx.U.mouse;
    this.root.rotation.y = this.d(this.root.rotation.y, m.x * .035, 2.5, dt);
    this.root.rotation.x = this.d(this.root.rotation.x, -m.y * .025, 2.5, dt);
  }
}

// ===== 5 来店のしかた：灯りの道の先にお店の扉 =====
class Visit extends Slide {
  constructor(ctx) {
    super(ctx, 5, '#070605'); this.hold = [3600, 5000, 5000, 5200, 6000];
    const sc = this.scene;
    sc.fog = new THREE.Fog('#070605', 1500, 6200);
    this.lights(.6, 1.2, '#ffcf9a');
    const Y = -300;
    const curve = this.curve = new THREE.CatmullRomCurve3([[460, Y, 760], [260, Y, 120], [-80, Y, -700], [150, Y, -1650], [-50, Y, -2750], [0, Y, -3900]].map(p => new THREE.Vector3(...p)));
    // 道（灯ったところが明るくなる）
    const segs = 240, pos = [], uvs = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs, p = curve.getPointAt(u), tg = curve.getTangentAt(u), side = new THREE.Vector3().crossVectors(tg, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(62);
      pos.push(p.x - side.x, p.y + 1, p.z - side.z, p.x + side.x, p.y + 1, p.z + side.z); uvs.push(u, 0, u, 1);
      if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); pg.setIndex(idx);
    this.path = new THREE.Mesh(pg, new THREE.ShaderMaterial({
      uniforms: { uLit: { value: 0 }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uLit, uT; varying vec2 vUv;
        void main(){ float edge = smoothstep(.36, .5, abs(vUv.y - .5)); float stones = step(.35, fract(vUv.x * 70.)) * step(.12, abs(vUv.y - .5));
          float lit = smoothstep(uLit + .03, uLit - .03, vUv.x);
          vec3 c = vec3(1.6, 1.05, .55) * (edge * (.25 + 1.4 * lit)) + vec3(.6, .45, .3) * stones * (.06 + .32 * lit);
          float far = smoothstep(1., .7, vUv.x) * .7 + .3;
          gl_FragColor = vec4(c * far, (edge * .9 + stones * .35) * (.35 + .65 * lit)); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    sc.add(this.path);
    // 灯ろう
    const postM = new THREE.MeshStandardMaterial({ color: '#2a1f17', roughness: .8 });
    this.lanterns = [];
    for (let i = 0; i < 16; i++) {
      const u = .03 + i * (.9 / 15), p = curve.getPointAt(u), tg = curve.getTangentAt(u), side = new THREE.Vector3().crossVectors(tg, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(i % 2 ? 105 : -105);
      const g = new THREE.Group(); g.position.copy(p).add(side);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 110, 8), postM); post.position.y = 55; g.add(post);
      const box = new THREE.Mesh(new THREE.BoxGeometry(30, 34, 30), new THREE.MeshBasicMaterial({ color: C('#3a2a1c') })); box.position.y = 124; g.add(box);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(26, 18, 4), postM); cap.position.y = 150; cap.rotation.y = Math.PI / 4; g.add(cap);
      const gl = glow('#ffb25a', 260, 1.6, 0); gl.position.y = 124; g.add(gl);
      const pool = flatGlow('#ffb25a', 300, .5); pool.position.y = 2; pool.material.opacity = 0; g.add(pool);
      sc.add(g); this.lanterns.push({ u, box, gl, pool });
    }
    // 扉
    const end = curve.getPointAt(1);
    const dg = this.door = new THREE.Group(); dg.position.copy(end);
    const wood = new THREE.MeshStandardMaterial({ color: '#4a3526', roughness: .7 });
    [[-130, 160, 24, 320], [130, 160, 24, 320]].forEach(([x, y, w, h]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 24), wood); m.position.set(x, y, 0); dg.add(m); });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(300, 26, 30), wood); lintel.position.set(0, 330, 0); dg.add(lintel);
    const noren = new THREE.Mesh(new THREE.PlaneGeometry(236, 70), new THREE.MeshBasicMaterial({ color: C('#557f35', 1.1), side: THREE.DoubleSide })); noren.position.set(0, 282, 14); dg.add(noren);
    this.doorLight = new THREE.Mesh(new THREE.PlaneGeometry(236, 300), new THREE.MeshBasicMaterial({ color: C('#ffc477', .4) })); this.doorLight.position.set(0, 160, -6); dg.add(this.doorLight);
    const hinge = new THREE.Group(); hinge.position.set(-118, 0, 2); dg.add(hinge);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(236, 300, 8), new THREE.MeshStandardMaterial({ color: '#5b4130', roughness: .6 })); panel.position.set(118, 160, 0); hinge.add(panel); this.hinge = hinge;
    this.flood = glow('#ffc070', 2400, 1.2, 0); this.flood.position.set(0, 170, 40); dg.add(this.flood);
    sc.add(dg);
    this.flies = dust({ n: 220, min: [-1400, -300, -3600], size: [2800, 700, 4200], col: '#ffc070', k: 2.2, sz: [2.5, 5], rise: 6, sway: 60, op: .7, seed: 51 }); sc.add(this.flies);
    this.lit = 0; this.camZ = D; this.open = 0;
  }
  reset() { this.lit = 0; this.camZ = D; this.open = 0; }
  update(dt, t) {
    const b = this.beat;
    this.lit = this.d(this.lit, b >= 2 ? 1 : b >= 1 ? .5 : 0, 1.1, dt);
    this.path.material.uniforms.uLit.value = this.lit;
    this.lanterns.forEach((l, i) => {
      const k = clamp01((this.lit - l.u) / .04 + .5);
      l.gl.material.opacity = k * (.85 + .15 * Math.sin(t * 3 + i * 1.7));
      l.pool.material.opacity = k * .8;
      l.box.material.color.copy(C('#3a2a1c')).lerp(C('#ffc477', 2.4), k);
    });
    this.open = this.d(this.open, b >= 4 ? 1 : 0, 1.4, dt);
    this.hinge.rotation.y = -1.95 * ease(this.open);
    this.doorLight.material.color.copy(C('#ffc477', .4 + (b >= 3 ? 1.4 : 0) + 3.2 * this.open));
    this.flood.material.opacity = this.open * .95;
    this.camZ = this.d(this.camZ, b >= 4 ? D - 1150 : b >= 3 ? D - 450 : D, .9, dt);
    const m = this.ctx.U.mouse;
    this.cam.position.set(m.x * 30, 40 + m.y * 18, this.camZ);
    this.cam.lookAt(0, -40, this.camZ - 3200);
    this.flies.material.uniforms.uT.value = t;
  }
}

// ===== 6 お店の仕組み：光の粒が流れる3つの輪 =====
class Flow extends Slide {
  constructor(ctx) {
    super(ctx, 6, '#090807'); this.hold = [4200, 4200, 4600, 4600, 5200, 6400];
    const sc = this.scene, r = rng(61);
    const grid = new THREE.GridHelper(9000, 90, '#5a4630', '#3a2d20'); grid.position.y = -420; grid.material.transparent = true; grid.material.opacity = .28; sc.add(grid);
    this.dust = dust({ n: 300, col: '#ffd9a0', k: 1.2, sz: [1.5, 3.5], rise: 14, op: .45, seed: 62 }); sc.add(this.dust);
    const cols = ['#a8d67c', '#f2b45c', '#fff0d8'];
    this.nodes = [-520, 0, 520].map((x, i) => {
      const g = new THREE.Group(); g.position.set(x, 70, 0);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(108, 3.4, 12, 120), new THREE.MeshBasicMaterial({ color: C(cols[i], 2.6) })); g.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(104, 64), new THREE.MeshBasicMaterial({ color: '#130e0a', transparent: true, opacity: .82 })); disc.position.z = -2; g.add(disc);
      const dash = new THREE.Group();
      for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; const s = new THREE.Mesh(new THREE.PlaneGeometry(10, 3), new THREE.MeshBasicMaterial({ color: C(cols[i], 1.4), transparent: true, opacity: .7 })); s.position.set(Math.cos(a) * 128, Math.sin(a) * 128, 0); s.rotation.z = a + Math.PI / 2; dash.add(s); }
      g.add(dash);
      const gl = glow(cols[i], 520, .9); gl.position.z = -10; g.add(gl);
      g.scale.setScalar(0.001); sc.add(g);
      return { g, dash, gl, sp: new Spring(new THREE.Vector3(.001, 0, 0), 40, 7) };
    });
    // 流れ（2次ベジェ）
    this.flows = [[-520, 0], [0, 520]].map(([a, b], k) => {
      const P0 = new THREE.Vector3(a + 118, 70, 0), P2 = new THREE.Vector3(b - 118, 70, 0), P1 = new THREE.Vector3((a + b) / 2, 70 + 70, 40);
      const n = 320, off = new Float32Array(n), jit = new Float32Array(n * 2), sd = new Float32Array(n);
      for (let i = 0; i < n; i++) { off[i] = r(); jit[i * 2] = (r() - .5) * 2; jit[i * 2 + 1] = (r() - .5) * 2; sd[i] = r(); }
      const VS = `attribute float aOff; attribute vec2 aJit; attribute float aSeed; uniform float uT, uPR, uOp, uReveal; uniform vec3 uP0, uP1, uP2; varying vec3 vC; varying float vA;
        void main(){ float s = fract(aOff + uT * (.22 + aSeed * .08)); float is = 1. - s;
          vec3 p = is * is * uP0 + 2. * is * s * uP1 + s * s * uP2;
          p.y += aJit.x * 9. * sin(s * 3.14159); p.z += aJit.y * 14.;
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
          gl_PointSize = (2.5 + aSeed * 3.) * uPR * (1400. / -mv.z);
          vC = vec3(2.2, 1.45, .6); vA = uOp * step(s, uReveal) * smoothstep(0., .06, s) * smoothstep(1., .94, s); }`;
      const m = pointsMat(VS, { uReveal: { value: 0 }, uP0: { value: P0 }, uP1: { value: P1 }, uP2: { value: P2 } }); m.uniforms.uOp.value = 0;
      const p = points(geo({ aOff: { data: off, size: 1 }, aJit: { data: jit, size: 2 }, aSeed: { data: sd, size: 1 } }, n), m); sc.add(p);
      const cv = new THREE.QuadraticBezierCurve3(P0, P1, P2);
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(cv.getPoints(60)), new THREE.LineBasicMaterial({ color: C('#f2b45c', 1.2), transparent: true, opacity: 0 }));
      sc.add(line);
      const head = glow('#ffcf80', 70, 2.5, 0); sc.add(head);
      return { p, line, cv, head, rev: 0 };
    });
  }
  reset() { this.nodes.forEach(n => { n.sp.v.set(.001, 0, 0); n.sp.vel.set(0, 0, 0); }); this.flows.forEach(f => { f.rev = 0; }); }
  update(dt, t) {
    const b = this.beat;
    this.dust.material.uniforms.uT.value = t;
    const on = [b >= 1, b >= 3, b >= 4];
    this.nodes.forEach((n, i) => {
      const s = n.sp.step(new THREE.Vector3(on[i] ? 1 : .001, 0, 0), dt, this.inst).x;
      n.g.scale.setScalar(Math.max(.001, s));
      n.dash.rotation.z = t * (i % 2 ? -.25 : .25);
      n.gl.material.opacity = .55 + .25 * Math.sin(t * 1.6 + i);
    });
    const fon = [b >= 2, b >= 4];
    this.flows.forEach((f, k) => {
      f.rev = this.d(f.rev, fon[k] ? 1 : 0, 1.3, dt);
      const u = f.p.material.uniforms; u.uT.value = t; u.uReveal.value = f.rev; u.uOp.value = f.rev > .01 ? 1 : 0;
      f.line.material.opacity = .35 * f.rev;
      f.head.material.opacity = fon[k] && f.rev < .97 ? 1 : 0; f.head.position.copy(f.cv.getPoint(clamp01(f.rev)));
    });
    const m = this.ctx.U.mouse;
    this.cam.position.x = this.d(this.cam.position.x, m.x * 26, 2, dt);
    this.cam.position.y = this.d(this.cam.position.y, m.y * 16, 2, dt);
    this.cam.lookAt(0, 0, 0);
  }
}

// ===== 7 実績：降ってきて敷き詰まる34か月のタイル =====
class Record extends Slide {
  constructor(ctx) {
    super(ctx, 4, '#080a07'); this.hold = [6200, 5200, 5200, 5600];
    const sc = this.scene, r = rng(71);
    this.lights(1.2, 2.2);
    this.tiles = [];
    for (let k = 0; k < 34; k++) {
      const mi = 1 + k, row = Math.floor(mi / 12), col = mi % 12;
      const x = sx2w(190 + col * 56 + 23), y = sy2w(545 + row * 60 + 23);
      this.tiles.push({ x, y, rx: (r() - .5) * 5, rz: (r() - .5) * 4, land: .45 + k * .065 });
    }
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(46, 46, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 34);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let k = 0; k < 34; k++) this.mesh.setColorAt(k, new THREE.Color(0, 0, 0));
    sc.add(this.mesh);
    this.dummy = new THREE.Object3D();
    // 後ろの光の筋
    this.rays = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600), new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uOp: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float uT, uOp; varying vec2 vUv;
        void main(){ vec2 d = vUv - .5; float a = atan(d.y, d.x); float r = length(d);
          float s = pow(max(0., sin(a * 16. + uT * .15) * .5 + .5), 8.) + pow(max(0., sin(a * 9. - uT * .1 + 1.) * .5 + .5), 10.) * .7;
          float f = smoothstep(.5, .02, r) * smoothstep(0., .08, r);
          gl_FragColor = vec4(vec3(.75, 1., .5) * s * f * uOp * .16, 1.); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    this.rays.position.set(sx2w(300), sy2w(330), -700); sc.add(this.rays);
    this.halo = glow('#a8d67c', 900, .6, 0); this.halo.position.set(sx2w(330), sy2w(330), -300); sc.add(this.halo);
    this.dust = dust({ n: 320, col: '#cfe8a8', k: 1.4, sz: [1.5, 3.5], rise: 18, op: .5, seed: 72 }); sc.add(this.dust);
  }
  update(dt, t) {
    const a = this.age, col = new THREE.Color();
    this.tiles.forEach((tl, k) => {
      const p = clamp01((a - tl.land) / .75);
      let bounce = p < 1 ? 1 - Math.abs(Math.cos(p * Math.PI * 1.5)) * Math.pow(1 - p, 2) : 1;
      if (p < .5) bounce = easeOut(p * 2) * .95;
      const yy = tl.y + (1 - bounce) * 760;
      this.dummy.position.set(tl.x, yy, 0);
      this.dummy.rotation.set(tl.rx * (1 - p), 0, tl.rz * (1 - p));
      this.dummy.scale.setScalar(a < tl.land ? .0001 : 1);
      this.dummy.updateMatrix(); this.mesh.setMatrixAt(k, this.dummy.matrix);
      const flash = Math.exp(-Math.max(0, a - tl.land - .75) * 5) * (p >= 1 ? 1 : 0);
      const wavePos = ((a - 3.4) % 4.5) / 4.5 * 44 - 5;
      const wave = a > 3.4 ? Math.exp(-Math.pow((wavePos - k) / 2.2, 2)) : 0;
      col.setRGB(.36 + flash * 1.6 + wave * .9, .62 + flash * 1.4 + wave * 1.1, .26 + flash * .9 + wave * .5);
      if (k === 33 && p >= 1) col.setRGB(1.5 + .6 * Math.sin(t * 3), 1.0 + .4 * Math.sin(t * 3), .4);
      this.mesh.setColorAt(k, col);
    });
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
    const ru = this.rays.material.uniforms; ru.uT.value = t; ru.uOp.value = this.d(ru.uOp.value, 1, .8, dt);
    this.rays.rotation.z = t * .02;
    this.halo.material.opacity = this.d(this.halo.material.opacity, .3, 1, dt);
    this.dust.material.uniforms.uT.value = t;
    const m = this.ctx.U.mouse;
    this.cam.position.x = this.d(this.cam.position.x, m.x * 20, 2, dt);
    this.cam.position.y = this.d(this.cam.position.y, m.y * 12, 2, dt);
    this.cam.lookAt(0, 0, 0);
  }
}

// ===== 8・9 あゆみ：光の道を進み、出来事の柱が灯る =====
class Road extends Slide {
  constructor(ctx, events, color, seed) {
    super(ctx, events + 1, '#06070a'); this.hold = new Array(events + 1).fill(4600); this.hold[0] = 3400;
    const sc = this.scene, r = rng(seed);
    sc.fog = new THREE.Fog('#06070a', 1200, 7000);
    this.color = color;
    const Y = -260;
    const ctrl = [[0, Y, 1000], [80, Y, 0]];
    for (let i = 1; i <= 9; i++) ctrl.push([Math.sin(i * 1.3 + seed) * 380, Y, -i * 1150]);
    const curve = this.curve = new THREE.CatmullRomCurve3(ctrl.map(p => new THREE.Vector3(...p)));
    const segs = 500, pos = [], uvs = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs, p = curve.getPointAt(u), tg = curve.getTangentAt(u), side = new THREE.Vector3().crossVectors(tg, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(130);
      pos.push(p.x - side.x, p.y, p.z - side.z, p.x + side.x, p.y, p.z + side.z); uvs.push(u, 0, u, 1);
      if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
    this.road = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uCol: { value: C(color, 1.6) }, uT: { value: 0 }, uCam: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 uCol; uniform float uT, uCam; varying vec2 vUv;
        void main(){ float e = smoothstep(.42, .5, abs(vUv.y - .5)); float dash = step(.55, fract(vUv.x * 160. - uT * .6)) * smoothstep(.03, .0, abs(vUv.y - .5));
          float pulse = exp(-pow((vUv.x - fract(uT * .08)) * 30., 2.));
          vec3 c = uCol * (e * (.7 + pulse * 2.)) + vec3(1., .95, .85) * dash * .45;
          gl_FragColor = vec4(c, e * .95 + dash * .5 + .04); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    sc.add(this.road);
    this.us = [];
    this.pillars = [];
    for (let i = 0; i < events; i++) {
      const u = .1 + i * (.72 / Math.max(1, events - 1)); this.us.push(u);
      const p = curve.getPointAt(u), tg = curve.getTangentAt(u), side = new THREE.Vector3().crossVectors(tg, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(i % 2 ? 260 : -260);
      const pg = new THREE.Group(); pg.position.copy(p).add(side);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 1000, 16, 1, true), new THREE.ShaderMaterial({
        uniforms: { uCol: { value: C(color, 2.2) }, uI: { value: .1 } },
        vertexShader: 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform vec3 uCol; uniform float uI; varying float vY; void main(){ gl_FragColor = vec4(uCol, (1. - vY) * uI); }',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
      }));
      beam.position.y = 500; pg.add(beam);
      const ring = new THREE.Mesh(new THREE.RingGeometry(30, 38, 48), new THREE.MeshBasicMaterial({ color: C(color, 2), transparent: true, opacity: .2, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 2; pg.add(ring);
      const top = glow(color, 180, 2.2, .2); top.position.y = 40; pg.add(top);
      const pool = flatGlow(color, 360, .8); pool.position.y = 1; pg.add(pool);
      sc.add(pg); this.pillars.push({ beam, ring, top, pool, I: .1 });
    }
    // 空の星
    const n = 1500, sp = new Float32Array(n * 3), sd = new Float32Array(n), ss = new Float32Array(n), scol = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { sp[i * 3] = (r() - .5) * 16000; sp[i * 3 + 1] = 200 + r() * 5000; sp[i * 3 + 2] = -1500 - r() * 9000; sd[i] = r(); ss[i] = 2 + r() * 4; scol.set([.8, .85, 1.1], i * 3); }
    const VS = `attribute vec3 aCol; attribute float aSeed; attribute float aSize; uniform float uT, uPR, uOp; varying vec3 vC; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPR * (1400. / -mv.z) * 3.;
        vC = aCol; vA = uOp * (.5 + .5 * sin(uT * 2. + aSeed * 50.)); }`;
    this.stars = points(geo({ position: sp, aCol: { data: scol, size: 3 }, aSeed: { data: sd, size: 1 }, aSize: { data: ss, size: 1 } }, n), pointsMat(VS)); sc.add(this.stars);
    this.camU = 0;
  }
  reset() { this.camU = this.target(); }
  target() { return this.beat === 0 ? .015 : this.us[this.beat - 1] - .07; }
  update(dt, t) {
    this.road.material.uniforms.uT.value = t;
    this.stars.material.uniforms.uT.value = t;
    this.camU = this.d(this.camU, this.target(), 1.25, dt);
    const c = this.curve, u = clamp01(this.camU);
    const p = c.getPointAt(u), look = c.getPointAt(Math.min(1, u + .09));
    const m = this.ctx.U.mouse;
    this.cam.position.set(p.x + m.x * 40, p.y + 330 + m.y * 20, p.z + 200);
    this.cam.lookAt(look.x, look.y + 120, look.z);
    this.pillars.forEach((pl, i) => {
      const tgt = i === this.beat - 1 ? 1.25 : i < this.beat - 1 ? .55 : .08;
      pl.I = this.d(pl.I, tgt, 2.4, dt);
      pl.beam.material.uniforms.uI.value = pl.I * (.85 + .15 * Math.sin(t * 3 + i));
      pl.ring.material.opacity = pl.I * .8; pl.top.material.opacity = pl.I; pl.pool.material.opacity = pl.I * .6;
      pl.ring.scale.setScalar(1 + (i === this.beat - 1 ? ((t * .8) % 1) * 2.5 : 0));
    });
  }
}

// ===== 10 グループ人数：4,243個の光がひとりずつ積み上がる =====
const PL = 200, PR = 1480, PT = 210, PB = 740, YMAX = 4500;
const T0 = Date.parse('2024-02-29'), T1 = Date.parse('2026-11-27');
const SX = d => PL + (d - T0) / (T1 - T0) * (PR - PL);
const SY = v => PB - v / YMAX * (PB - PT);
class Members extends Slide {
  constructor(ctx, ov) {
    super(ctx, 3, '#06080a'); this.hold = [3800, 10500, 6000];
    this.ov = ov; const sc = this.scene, r = rng(101);
    const rows = MEMBERS.map(([d, v]) => [Date.parse(d), v]);
    // 単調な列（途中の微減は直前の最大値で扱う）
    let mx = 0; const mono = rows.map(([d, v]) => { mx = Math.max(mx, v); return [d, mx]; });
    this.rows = rows;
    const N = 4243, start = new Float32Array(N * 3), tgt = new Float32Array(N * 3), at = new Float32Array(N), sd = new Float32Array(N), gap = new Float32Array(N);
    let j = 1;
    for (let i = 1; i <= N; i++) {
      while (j < mono.length - 1 && mono[j][1] < i) j++;
      const [d0, v0] = mono[j - 1], [d1, v1] = mono[j];
      const f = v1 > v0 ? (i - v0) / (v1 - v0) : 1, d = d0 + (d1 - d0) * clamp01(f);
      const k = i - 1;
      tgt[k * 3] = sx2w(SX(d)) + (r() - .5) * 3; tgt[k * 3 + 1] = sy2w(SY(i)) + (r() + r() - 1) * 5; tgt[k * 3 + 2] = (r() - .5) * 8;
      at[k] = (d - T0) / (T1 - T0); sd[k] = r(); gap[k] = j === 1 ? 1 : 0;
      const ang = r() * Math.PI * 2, rad = 380 + Math.pow(r(), .7) * 1300;
      start[k * 3] = Math.cos(ang) * rad * 1.5; start[k * 3 + 1] = Math.sin(ang) * rad * .55 + 60; start[k * 3 + 2] = -500 - r() * 1600;
    }
    const VS = `attribute vec3 aStart; attribute float aT; attribute float aSeed; attribute float aGap; uniform float uT, uPR, uOp, uSweep; varying vec3 vC; varying float vA;
      void main(){
        float k = smoothstep(aT - .012, aT + .025, uSweep); float e = k * k * (3. - 2. * k);
        float sp = uT * .04 * (.5 + aSeed);
        vec3 s = aStart; s.xz = mat2(cos(sp), -sin(sp), sin(sp), cos(sp)) * s.xz; s.y += sin(uT * .5 + aSeed * 30.) * 30.;
        vec3 p = mix(s, position, e) + vec3(0., 0., sin(e * 3.14159) * 260.);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        float flash = e * exp(-max(0., uSweep - aT) * 45.);
        gl_PointSize = (mix(2.6, 3.3, e) + flash * 4.) * uPR * (1400. / -mv.z);
        vC = mix(vec3(.55, .65, .85) * .7, vec3(.62, .92, .44) * 1.15, e) + vec3(1.3, 1.1, .6) * flash * 1.8;
        vA = uOp * mix(.32, aGap > .5 ? .45 : 1., e); }`;
    this.pts = points(geo({ position: tgt, aStart: { data: start, size: 3 }, aT: { data: at, size: 1 }, aSeed: { data: sd, size: 1 }, aGap: { data: gap, size: 1 } }, N), pointsMat(VS, { uSweep: { value: 0 } }));
    sc.add(this.pts);
    // 面と線（なぞった所まで見せる）
    const CLIP_VS = 'varying float vX; void main(){ vX = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
    const rest = rows.slice(1);
    const shape = new THREE.Shape(); shape.moveTo(sx2w(SX(rest[0][0])), sy2w(PB));
    rest.forEach(([d, v]) => shape.lineTo(sx2w(SX(d)), sy2w(SY(v)))); shape.lineTo(sx2w(SX(rest[rest.length - 1][0])), sy2w(PB));
    this.area = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.ShaderMaterial({ uniforms: { uX: { value: -9999 } }, vertexShader: CLIP_VS,
      fragmentShader: 'uniform float uX; varying float vX; void main(){ if (vX > uX) discard; gl_FragColor = vec4(.55, .85, .4, .1); }', transparent: true, depthWrite: false }));
    this.area.position.z = -4; sc.add(this.area);
    this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(rest.map(([d, v]) => new THREE.Vector3(sx2w(SX(d)), sy2w(SY(v)), 1))), new THREE.ShaderMaterial({ uniforms: { uX: { value: -9999 } }, vertexShader: CLIP_VS,
      fragmentShader: 'uniform float uX; varying float vX; void main(){ if (vX > uX) discard; gl_FragColor = vec4(.8, 1.3, .55, .55); }', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sc.add(this.line);
    const gl = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sx2w(SX(rows[0][0])), sy2w(SY(0)), 1), new THREE.Vector3(sx2w(SX(rest[0][0])), sy2w(SY(rest[0][1])), 1)]), new THREE.LineDashedMaterial({ color: C('#a8d67c', .9), dashSize: 10, gapSize: 8, transparent: true, opacity: 0 }));
    gl.computeLineDistances(); sc.add(gl); this.gapLine = gl;
    this.head = glow('#e8ffc8', 140, 2.6, 0); sc.add(this.head);
    const last = rows[rows.length - 1];
    this.lastP = new THREE.Vector3(sx2w(SX(last[0])), sy2w(SY(last[1])), 2);
    this.burst = new THREE.Mesh(new THREE.RingGeometry(10, 13, 64), new THREE.MeshBasicMaterial({ color: C('#f2b45c', 2.4), transparent: true, opacity: 0, depthWrite: false }));
    this.burst.position.copy(this.lastP); sc.add(this.burst);
    this.lastDot = glow('#f2b45c', 90, 3, 0); this.lastDot.position.copy(this.lastP); sc.add(this.lastDot);
    // 目盛りなど（ステージ座標で文字を置く）
    const axes = ov.querySelector('.axes'); let html = '';
    [0, 1000, 2000, 3000, 4000].forEach(v => {
      html += `<div class="gl0 ${v ? '' : 'base'}" style="left:${PL}px;width:${PR - PL}px;top:${SY(v)}px"></div>`;
      html += `<div class="ax" style="left:${PL - 196}px;top:${SY(v) - 15}px">${v.toLocaleString('ja-JP')}</div>`;
    });
    ['2025-01-01', '2026-01-01'].forEach(d => { html += `<div class="vd" style="left:${SX(Date.parse(d))}px;top:${PT - 10}px;height:${PB - PT + 10}px"></div>`; });
    [['2024年', '2024-03-10'], ['2025年', '2025-01-14'], ['2026年', '2026-01-14']].forEach(([t, d]) => { html += `<div class="yl" style="left:${SX(Date.parse(d))}px;top:${PB + 14}px">${t}</div>`; });
    axes.innerHTML = html;
    const ms = ov.querySelector('.mss');
    this.miles = [1000, 2000, 3000, 4000].map(th => {
      const hit = rows.find(rw => rw[1] >= th), dd = new Date(hit[0]);
      const el = document.createElement('div'); el.className = 'ms';
      el.style.left = (SX(hit[0]) - 120) + 'px'; el.style.top = (SY(hit[1]) - 74) + 'px'; el.style.textAlign = 'right'; el.style.width = '108px';
      el.innerHTML = `<b>${th.toLocaleString('ja-JP')}人を突破</b><span>${dd.getFullYear()}年${dd.getMonth() + 1}月</span>`;
      ms.appendChild(el);
      return { el, t: (hit[0] - T0) / (T1 - T0), p: new THREE.Vector3(sx2w(SX(hit[0])), sy2w(SY(hit[1])), 2) };
    });
    this.mileDots = this.miles.map(mm => { const g = glow('#ff9a7a', 60, 2.4, 0); g.position.copy(mm.p); sc.add(g); return g; });
    const fin = ov.querySelector('.fin'); fin.style.right = (1600 - SX(last[0]) + 4) + 'px'; fin.style.top = (SY(last[1]) + 26) + 'px';
    this.cv = ov.querySelector('.cv'); this.dt = ov.querySelector('.cnt .dt');
    this.cnt = ov.querySelector('.cnt'); this.cnt.style.left = '236px'; this.cnt.style.right = 'auto'; this.cnt.style.top = '232px'; this.cnt.style.textAlign = 'left';
    this.sweep = 0; this.manual = false; this.drag = false; this.hinted = false;
    this.dust = dust({ n: 200, col: '#bfe0a0', k: 1, sz: [1.5, 3], rise: 10, op: .35, seed: 102 }); sc.add(this.dust);
  }
  valueAt(ts) {
    const rw = this.rows; if (ts <= rw[0][0]) return 0;
    for (let i = 1; i < rw.length; i++) if (ts <= rw[i][0]) { const f = (ts - rw[i - 1][0]) / (rw[i][0] - rw[i - 1][0]); return rw[i - 1][1] + (rw[i][1] - rw[i - 1][1]) * f; }
    return rw[rw.length - 1][1];
  }
  onBeat(b, prev, inst) {
    this.manual = false;
    if (b === 1 && !inst && !this.hinted) { this.hinted = true; setTimeout(() => this.ctx.toast('グラフをドラッグすると時期をさかのぼれます', 3000), 9600); }
  }
  reset() { this.sweep = this.beat >= 2 ? 1 : 0; }
  onPointer(type, x, y) {
    if (type === 'down') {
      if (this.beat < 1 || x < PL - 30 || x > PR + 30 || y < PT - 60 || y > PB + 50) return false;
      this.drag = true; this.manual = true;
    }
    if (type === 'up') { this.drag = false; return true; }
    if (this.drag) this.sweep = clamp01((x - PL) / (PR - PL));
    return true;
  }
  update(dt, t) {
    const b = this.beat;
    if (!this.manual) {
      if (b === 0) this.sweep = this.d(this.sweep, 0, 3, dt);
      else if (b === 1) this.sweep = this.inst ? 1 : Math.max(this.sweep * 0, ease(this.bt / 9.5));
      else this.sweep = this.d(this.sweep, 1, 3, dt);
    }
    const s = this.sweep, ts = T0 + (T1 - T0) * s;
    const u = this.pts.material.uniforms; u.uT.value = t; u.uSweep.value = s * 1.002 - .001;
    const xw = sx2w(SX(ts));
    this.area.material.uniforms.uX.value = xw; this.line.material.uniforms.uX.value = xw;
    this.gapLine.material.opacity = s > .005 ? .8 : 0;
    const v = this.valueAt(ts);
    this.head.position.set(xw, sy2w(SY(v)), 3);
    this.head.material.opacity = s > .003 && s < .997 ? .9 : this.d(this.head.material.opacity, 0, 4, dt);
    const n = Math.round(v); this.cv.textContent = n.toLocaleString('ja-JP');
    const dd = new Date(ts); this.dt.textContent = s >= .9995 ? '2026年11月27日' : `${dd.getFullYear()}年${dd.getMonth() + 1}月`;
    this.miles.forEach((mm, i) => { const on = s >= mm.t - .0005; mm.el.classList.toggle('show', on); this.mileDots[i].material.opacity = on ? .9 + .1 * Math.sin(t * 3 + i) : 0; });
    const fin = b >= 2;
    this.lastDot.material.opacity = this.d(this.lastDot.material.opacity, s > .999 ? 1 : 0, 4, dt);
    const ph = (t * .45) % 1;
    this.burst.scale.setScalar(1 + ph * 7); this.burst.material.opacity = fin ? (1 - ph) * .9 : 0;
    this.dust.material.uniforms.uT.value = t;
    const m = this.ctx.U.mouse;
    this.cam.position.x = this.d(this.cam.position.x, m.x * 16, 2, dt);
    this.cam.position.y = this.d(this.cam.position.y, m.y * 10, 2, dt);
    this.cam.lookAt(0, 0, 0);
  }
}

// ===== 11 クリエイター向け：ピンで留まって揺れる3枚のカード =====
class Board extends Slide {
  constructor(ctx) {
    super(ctx, 5, '#0c0907'); this.hold = [3600, 5200, 4600, 5200, 5000];
    const sc = this.scene, r = rng(111);
    const cols = ['#557f35', '#8e993f', '#b35c4f'];
    this.xs = [-500, 0, 500];
    const CARD_FS = `uniform vec3 uCol; uniform float uOp; varying vec2 vUv;
      float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      void main(){ vec2 p = (vUv - .5) * vec2(440., 470.); float d = rr(p, vec2(220., 235.), 22.); if (d > 0.) discard;
        vec3 c = uCol * (1.05 - vUv.y * .18) + vec3(.06) * smoothstep(-3., 0., d);
        gl_FragColor = vec4(c, uOp); }`;
    this.cards = cols.map((c, i) => {
      const pivot = new THREE.Group(); pivot.position.set(this.xs[i], 1400, 0);
      const card = new THREE.Mesh(new THREE.PlaneGeometry(440, 470), new THREE.ShaderMaterial({ uniforms: { uCol: { value: C(c, .95) }, uOp: { value: 1 } }, vertexShader: PHOTO_VS, fragmentShader: CARD_FS, transparent: true }));
      card.position.y = -215; pivot.add(card);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(560, 600), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, opacity: .6, depthWrite: false })); sh.position.set(16, -232, -10); pivot.add(sh);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(11, 20, 16), new THREE.MeshStandardMaterial({ color: '#f3e6cc', roughness: .3, metalness: .2 })); pin.position.z = 8; pivot.add(pin);
      const pg = glow('#fff0d0', 60, 1.6); pg.position.z = 12; pivot.add(pg);
      sc.add(pivot);
      return { pivot, ps: new Spring(new THREE.Vector3(0, 1400, 0), 46, 10), ang: 0, av: 0 };
    });
    this.lights(1.3, 2.4);
    // 奥に漂うポスターの形
    this.bits = [];
    const pal = ['#557f35', '#8e993f', '#b35c4f', '#f2b45c', '#efe4cc', '#6c8fb3'];
    for (let i = 0; i < 80; i++) {
      const w = 60 + r() * 120, h = w * (1.2 + r() * .6);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(pal[Math.floor(r() * pal.length)], .22 + r() * .12), transparent: true, opacity: .4, depthWrite: false }));
      m.position.set((r() - .5) * 5200, (r() - .5) * 3000, -1600 - r() * 3000); m.rotation.z = (r() - .5) * .5;
      m.userData = { v: 10 + r() * 30, s: r() }; sc.add(m); this.bits.push(m);
    }
    this.spark = dust({ n: 200, col: '#ffe0b0', k: 1.5, sz: [1.5, 3], rise: 12, op: 0, seed: 112 }); sc.add(this.spark);
  }
  reset() { this.cards.forEach(c => { c.ps.v.set(0, 1400, 0); c.ps.vel.set(0, 0, 0); c.ang = 0; c.av = 0; }); }
  update(dt, t) {
    this.cards.forEach((c, i) => {
      const on = this.beat >= i + 1, ty = on ? 190 : 1400;
      const was = c.ps.v.y;
      const y = c.ps.step(new THREE.Vector3(0, ty, 0), dt, this.inst).y;
      if (this.inst) { c.ang = 0; c.av = 0; }
      else {
        if (on && was > 260 && y <= 260) c.av += (i - 1 || .8) * 2.6;
        const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n;
        for (let k = 0; k < n; k++) { c.av += (-c.ang * 22 - c.av * 3.2) * h; c.ang += c.av * h; }
      }
      c.pivot.position.set(this.xs[i], y, 0); c.pivot.rotation.z = c.ang + (on ? Math.sin(t * .7 + i) * .004 : 0);
    });
    this.bits.forEach(m => { m.position.y += m.userData.v * dt; if (m.position.y > 1700) m.position.y = -1700; m.rotation.z += Math.sin(t * .2 + m.userData.s * 9) * .0008; });
    const su = this.spark.material.uniforms; su.uT.value = t; su.uOp.value = this.d(su.uOp.value, this.beat >= 4 ? .8 : .25, 1.5, dt);
    const m = this.ctx.U.mouse;
    this.cam.position.x = this.d(this.cam.position.x, m.x * 24, 2, dt);
    this.cam.position.y = this.d(this.cam.position.y, m.y * 14, 2, dt);
    this.cam.lookAt(0, 0, 0);
  }
}

// ===== 12 にがおえ屋：スポットライトの中のポスター =====
class Poster extends Slide {
  constructor(ctx) {
    super(ctx, 5, '#0a0807'); this.hold = [4200, 4600, 5200, 5200, 5600];
    const { tex } = ctx, sc = this.scene;
    const H = 620, Wd = H * aspectOf(tex.poster);
    this.g = new THREE.Group(); sc.add(this.g);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(Wd + 18, H + 18), new THREE.MeshBasicMaterial({ color: C('#f6efe0', .85), transparent: true })); this.g.add(back);
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(Wd, H), photoMat(tex.poster, .95)); pm.position.z = 1; this.g.add(pm); this.pm = pm;
    const refl = new THREE.Mesh(new THREE.PlaneGeometry(Wd, H), photoMat(tex.poster, .95)); refl.material.uniforms.uRefl.value = 1;
    refl.scale.y = -1; refl.position.set(0, -H - 22, 1); this.g.add(refl); this.refl = refl;
    this.cone = beamCone(420, 1300, '#fff2d6', 1.5); this.cone.position.set(440, 420, 60); sc.add(this.cone);
    this.floorGlow = flatGlow('#ffd9a0', 900, .5); this.floorGlow.position.set(440, -338, 0); sc.add(this.floorGlow);
    const VS = `attribute float aSeed; attribute float aSize; uniform float uT, uPR, uOp; varying vec3 vC; varying float vA;
      void main(){ vec3 p = position; p.y += sin(uT * .4 + aSeed * 20.) * 20.;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPR * (1400. / -mv.z);
        float tw = pow(max(0., sin(uT * (1.5 + aSeed * 2.) + aSeed * 80.)), 12.);
        vC = vec3(2.2, 1.7, .9); vA = uOp * (.15 + tw); }`;
    const r = rng(121), n = 280, pos = new Float32Array(n * 3), s = new Float32Array(n), z = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = 440 + (r() - .5) * 760; pos[i * 3 + 1] = (r() - .5) * 820; pos[i * 3 + 2] = (r() - .5) * 500; s[i] = r(); z[i] = 2 + r() * 4; }
    this.spark = points(geo({ position: pos, aSeed: { data: s, size: 1 }, aSize: { data: z, size: 1 } }, n), pointsMat(VS)); this.spark.material.uniforms.uOp.value = 0; sc.add(this.spark);
    this.ps = new Spring(new THREE.Vector3(440, -15, -900), 24, 8); this.rs = new Spring(new THREE.Vector3(0, -1.3, 0), 20, 6.5);
    this.op = 0;
  }
  reset() { this.ps.v.set(440, -15, -900); this.ps.vel.set(0, 0, 0); this.rs.v.set(0, -1.3, 0); this.rs.vel.set(0, 0, 0); this.op = 0; }
  update(dt, t) {
    const m = this.ctx.U.mouse;
    const go = this.age > .25 || this.inst;
    const p = this.ps.step(new THREE.Vector3(440, -15, go ? 0 : -900), dt, this.inst);
    const rr = this.rs.step(new THREE.Vector3(0, go ? -.14 : -1.3, 0), dt, this.inst);
    this.g.position.set(p.x, p.y + Math.sin(t * .8) * 5, p.z);
    this.g.rotation.y = rr.y + Math.sin(t * .5) * .03 + m.x * .07;
    this.g.rotation.x = -m.y * .04;
    this.op = this.d(this.op, go ? 1 : 0, 2.5, dt);
    this.pm.material.uniforms.uOp.value = this.op; this.refl.material.uniforms.uOp.value = this.op;
    this.g.children[0].material.opacity = this.op;
    const sw = (this.age - 1.2) / 1.2; this.pm.material.uniforms.uSweep.value = sw > 0 && sw < 1 ? sw * 1.6 - .3 : -1;
    this.cone.material.uniforms.uI.value = this.op;
    this.floorGlow.material.opacity = this.op * .7;
    const su = this.spark.material.uniforms; su.uT.value = t; su.uOp.value = this.d(su.uOp.value, this.beat >= 1 ? 1 : .4, 1.5, dt);
    this.cam.position.x = this.d(this.cam.position.x, m.x * 22, 2, dt);
    this.cam.position.y = this.d(this.cam.position.y, m.y * 12, 2, dt);
    this.cam.lookAt(0, 0, 0);
  }
}

// ===== 13 モミの木：雪の中で育つ木、最後に灯る飾り =====
class Tree extends Slide {
  constructor(ctx) {
    super(ctx, 5, '#070a0d'); this.hold = [5200, 5600, 5200, 5600, 9000];
    const { tex } = ctx, sc = this.scene, r = rng(131);
    this.scene.fog = new THREE.Fog('#070a0d', 2200, 7000);
    this.lights(.9, 2.2, '#dfe8ff', [-700, 1200, 800]);
    const warm = new THREE.PointLight('#ffb870', 1.4, 0, 0); warm.position.set(500, 0, 600); sc.add(warm);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(5000, 64), new THREE.MeshStandardMaterial({ color: '#47515e', roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -360; sc.add(ground);
    // 木
    const tree = this.tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(26, 36, 170, 10), new THREE.MeshStandardMaterial({ color: '#5a3d28', roughness: .9 })); trunk.position.y = 85; tree.add(trunk);
    const greens = ['#2f6b3a', '#357a41', '#2a5f34', '#3a8247'];
    this.tiers = [];
    for (let j = 0; j < 7; j++) {
      const rad = 360 * (1 - j / 7.6), h = 300, y = 200 + j * 118;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 9, 1), new THREE.MeshStandardMaterial({ color: greens[j % 4], roughness: .85, flatShading: true }));
      cone.position.y = y; cone.rotation.y = j * .7; tree.add(cone); this.tiers.push({ rad, h, y });
      const snow = new THREE.Mesh(new THREE.ConeGeometry(rad * .55, h * .28, 9, 1), new THREE.MeshStandardMaterial({ color: '#f3f6fa', roughness: 1, flatShading: true }));
      snow.position.y = y + h * .36; snow.rotation.y = j * .7; tree.add(snow);
    }
    const topY = 200 + 6 * 118 + 150;
    this.star = new THREE.Mesh(new THREE.OctahedronGeometry(34, 0), new THREE.MeshBasicMaterial({ color: C('#ffd27a', 1) })); this.star.position.y = topY + 20; tree.add(this.star);
    this.starGlow = glow('#ffd27a', 420, 2.2, 0); this.starGlow.position.y = topY + 20; tree.add(this.starGlow);
    // 飾りの灯り
    const nOr = 90; this.orn = new THREE.InstancedMesh(new THREE.SphereGeometry(11, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), nOr);
    const dm = new THREE.Object3D(); this.ornInfo = [];
    const ocol = [[2.4, .5, .35], [2.4, 1.6, .5], [2.1, 2.1, 1.9], [.6, 1.6, 2.4]];
    for (let i = 0; i < nOr; i++) {
      const tier = this.tiers[Math.floor(r() * 6)], f = .15 + r() * .8, a = (r() - .5) * Math.PI * 1.5;
      const rad = tier.rad * (1 - f) + 6, y = tier.y - tier.h / 2 + f * tier.h;
      dm.position.set(Math.sin(a) * rad, y, Math.cos(a) * rad); dm.updateMatrix(); this.orn.setMatrixAt(i, dm.matrix);
      this.ornInfo.push({ c: ocol[Math.floor(r() * 4)], s: r(), order: y });
      this.orn.setColorAt(i, new THREE.Color(0, 0, 0));
    }
    tree.add(this.orn);
    tree.position.set(0, -360, -700); tree.scale.setScalar(.35); sc.add(tree);
    this.tpos = tree.position.clone(); this.tscale = .35;
    // 写真（縁側の本物の木と看板）
    this.ph = photo(tex.tree, 680, { frame: 10, frameColor: '#f3ecdb' });
    this.ph.position.set(sx2w(88 + 340), sy2w(214 + 197), 0); sc.add(this.ph);
    this.phs = new Spring(new THREE.Vector3(-1.4, 0, 0), 22, 7); this.phOp = 0;
    // 雪
    const n = 2200, pos = new Float32Array(n * 3), sd = new Float32Array(n), sz = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos[i * 3] = (r() - .5) * 4200; pos[i * 3 + 1] = r() * 2400; pos[i * 3 + 2] = -2400 + r() * 3000; sd[i] = r(); sz[i] = 2 + r() * 5; }
    const SVS = `attribute float aSeed; attribute float aSize; uniform float uT, uPR, uOp; varying vec3 vC; varying float vA;
      void main(){ vec3 p = position; p.y = mod(p.y - uT * (40. + aSeed * 60.), 2400.) - 1100.; p.x += sin(uT * .6 + aSeed * 30.) * 40.;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPR * (1400. / -mv.z);
        vC = vec3(1.25, 1.3, 1.4); vA = uOp * .75; }`;
    this.snow = points(geo({ position: pos, aSeed: { data: sd, size: 1 }, aSize: { data: sz, size: 1 } }, n), pointsMat(SVS)); sc.add(this.snow);
    // 水やりのしずく
    const m2 = 260, wp = new Float32Array(m2 * 3), ws = new Float32Array(m2);
    for (let i = 0; i < m2; i++) ws[i] = r();
    const WVS = `attribute float aSeed; uniform float uT, uPR, uOp; uniform vec3 uFrom; varying vec3 vC; varying float vA;
      void main(){ float q = fract(uT * .55 + aSeed); vec3 p = uFrom + vec3(q * 260. + (aSeed - .5) * 40., -q * q * 520. + q * 120., (aSeed - .5) * 60.);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = 4. * uPR * (1400. / -mv.z);
        vC = vec3(.8, 1.3, 2.); vA = uOp * smoothstep(0., .1, q) * smoothstep(1., .8, q); }`;
    this.water = points(geo({ position: wp, aSeed: { data: ws, size: 1 } }, m2), pointsMat(WVS, { uFrom: { value: new THREE.Vector3(-260, 260, -2600) } }));
    this.water.material.uniforms.uOp.value = 0; sc.add(this.water);
    this.orOn = 0;
  }
  reset() { this.tscale = this.beat === 0 ? .35 : 1; this.phs.v.set(this.beat >= 1 && this.beat < 4 ? 0 : -1.4, 0, 0); this.phs.vel.set(0, 0, 0); this.phOp = this.beat >= 1 && this.beat < 4 ? 1 : 0; }
  update(dt, t) {
    const b = this.beat;
    const back = b >= 1 && b <= 3;
    const tp = back ? new THREE.Vector3(0, -360, -2600) : new THREE.Vector3(b === 4 ? 330 : 0, -360, b === 4 ? -900 : -700);
    this.tree.position.x = this.d(this.tree.position.x, tp.x, 1.3, dt);
    this.tree.position.z = this.d(this.tree.position.z, tp.z, 1.3, dt);
    const sTarget = b === 0 ? .35 + .5 * ease(this.age / 4.5) : b === 1 ? .9 : b === 2 ? .95 : 1;
    this.tscale = this.d(this.tscale, sTarget, 2.2, dt); this.tree.scale.setScalar(this.tscale);
    this.tree.rotation.y = Math.sin(t * .15) * .12;
    // 写真
    const phOn = back;
    const pr = this.phs.step(new THREE.Vector3(phOn ? 0 : -1.4, 0, 0), dt, this.inst);
    this.ph.rotation.y = pr.x; this.phOp = this.d(this.phOp, phOn ? 1 : 0, 3, dt); setGroupOpacity(this.ph, this.phOp);
    // 飾り
    this.orOn = this.d(this.orOn, b === 4 ? 1 : 0, 1, dt);
    const c = new THREE.Color();
    this.ornInfo.forEach((o, i) => {
      const k = clamp01(this.orOn * 1.6 - (o.order / 1100) * .6);
      const tw = .6 + .4 * Math.sin(t * (2 + o.s * 3) + o.s * 40);
      c.setRGB(.1 + (o.c[0] * tw - .1) * k, .26 + (o.c[1] * tw - .26) * k, .13 + (o.c[2] * tw - .13) * k); this.orn.setColorAt(i, c);
    });
    this.orn.instanceColor.needsUpdate = true;
    const sk = clamp01(this.orOn * 1.4 - .4);
    this.star.material.color.copy(C('#ffd27a', .6 + sk * 2.6)); this.starGlow.material.opacity = sk * (.85 + .15 * Math.sin(t * 2));
    this.star.rotation.y = t * .8;
    this.snow.material.uniforms.uT.value = t;
    const wu = this.water.material.uniforms; wu.uT.value = t; wu.uOp.value = this.d(wu.uOp.value, b === 3 ? 1 : 0, 2, dt);
    const m = this.ctx.U.mouse;
    this.cam.position.x = this.d(this.cam.position.x, m.x * 24, 2, dt);
    this.cam.position.y = this.d(this.cam.position.y, m.y * 14, 2, dt);
    this.cam.lookAt(0, 0, 0);
  }
}

export function createSlides(ctx) {
  U = ctx.U;
  const ov = ctx.ovs;
  return [
    new Cover(ctx), new World(ctx), new Gallery(ctx), new Store(ctx), new Visit(ctx), new Flow(ctx), new Record(ctx),
    new Road(ctx, 7, '#f2b45c', 81), new Road(ctx, 5, '#a8d67c', 91), new Members(ctx, ov[9]), new Board(ctx), new Poster(ctx), new Tree(ctx)
  ];
}
