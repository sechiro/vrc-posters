// 喫茶はたご 3D版：ページ送り・段階送り・切り替え・発光の土台
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createSlides, IMAGES, D } from './scenes.js';
import { NOTES } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const params = new URLSearchParams(location.search);
const STILL = params.has('still') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const stage = $('#stage');
const ovs = $$('#stage > .ov');
const N = ovs.length;

// 見出しを1文字ずつに分ける（動きのある文字）
$$('.kin').forEach(el => {
  let c = 0;
  const walk = node => {
    Array.from(node.childNodes).forEach(ch => {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const chr of ch.textContent) { const s = document.createElement('span'); s.textContent = chr; s.style.setProperty('--c', c++); frag.appendChild(s); }
        node.replaceChild(frag, ch);
      } else if (ch.nodeType === 1 && ch.tagName !== 'BR') walk(ch);
    });
  };
  walk(el);
});

// ===== WebGL =====
const canvas = $('#gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) throw new Error('webgl2');
} catch (e) {
  document.body.classList.add('nogl');
  $('#load').classList.add('done');
  ovs.forEach(o => o.classList.add('on'));
  throw e;
}
renderer.setClearColor(0x000000, 1);

let W = innerWidth, H = innerHeight, S = 1, DPR = 1;
const U = { uPR: { value: 1 }, mouse: new THREE.Vector2(), time: 0 };
const rtOpts = { type: THREE.HalfFloatType, samples: 4, depthBuffer: true };
const rtA = new THREE.WebGLRenderTarget(16, 16, rtOpts);
const rtB = new THREE.WebGLRenderTarget(16, 16, rtOpts);

const transMat = new THREE.ShaderMaterial({
  uniforms: { tA: { value: rtA.texture }, tB: { value: rtB.texture }, uP: { value: 0 }, uType: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 16 / 9 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tA; uniform sampler2D tB; uniform float uP; uniform float uType; uniform float uTime; uniform float uAspect;
    varying vec2 vUv;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a * noise(p); p *= 2.03; a *= .5; } return v; }
    vec3 A(vec2 uv){ return texture2D(tA, clamp(uv, 0., 1.)).rgb; }
    vec3 B(vec2 uv){ return texture2D(tB, clamp(uv, 0., 1.)).rgb; }
    vec2 Z(vec2 uv, float s){ return (uv - .5) / s + .5; }
    float tearX(float y){ return .5 + (y - .5) * .28 + (fbm(vec2(y * 9., 1.7)) - .5) * .09 + (hash(vec2(floor(y * 160.), 3.)) - .5) * .006; }
    void main(){
      vec2 uv = vUv; float p = uP; vec3 col; int t = int(uType + .5);
      vec3 warm = vec3(1.7, 1.15, .6);
      if (t == 0) {
        float e = p * p * (3. - 2. * p);
        col = mix(A(Z(uv, 1. + e * .06)), B(Z(uv, 1.06 - e * .06)), e);
      } else if (t == 1) { // ポータル
        vec2 d = (uv - .5) * vec2(uAspect, 1.); float r = length(d);
        float R = pow(p, 1.7) * 1.25 * max(uAspect, 1.);
        float ang = atan(d.y, d.x);
        float edge = R + (fbm(vec2(ang * 2.5 + 3., uTime * .9)) - .5) * .08 * (1. - p);
        vec3 a = A(Z(uv, 1. + p * .9)) * (1. - .55 * p);
        vec2 bd = Z(uv, 1.4 - .4 * p) - .5;
        float sw = smoothstep(edge, edge - .3, r) * (1. - p) * 2.2;
        float cs = cos(sw), sn = sin(sw); bd = mat2(cs, -sn, sn, cs) * bd;
        vec3 b = B(bd + .5);
        float m = smoothstep(edge + .004, edge - .004, r);
        col = mix(a, b, m);
        col += warm * exp(-pow((r - edge) / .01, 2.)) * (1. - smoothstep(.8, 1., p)) * 1.25;
      } else if (t == 2) { // 液体のように洗い流す
        float n = fbm(uv * vec2(uAspect, 1.) * 2.4 + vec2(0., uTime * .05)) * .85 + (1. - uv.y) * .15;
        float th = p * 1.3 - .15;
        float m = smoothstep(th + .03, th - .03, n);
        vec2 dis = (vec2(fbm(uv * 6. + uTime * .2), fbm(uv * 6. - uTime * .2)) - .5) * .05 * (1. - abs(2. * p - 1.));
        col = mix(A(uv + dis), B(uv - dis), m);
        col += vec3(.75, 1.25, .6) * exp(-pow((n - th) / .011, 2.)) * step(.02, p) * step(p, .98) * .8;
      } else if (t == 3) { // 紙を破る
        float e = p * p * (3. - 2. * p); float off = e * .8;
        col = B(Z(uv, 1.1 - .1 * e)) * (.45 + .55 * e);
        vec2 lu = vec2(uv.x + off, uv.y + e * .05); float lt = tearX(lu.y);
        vec2 ru = vec2(uv.x - off, uv.y - e * .05); float rt = tearX(ru.y);
        if (lu.x < lt) { col = A(lu) * (1. - e * .3); col = mix(col, vec3(1.2, 1.12, .98), smoothstep(.014, 0., lt - lu.x) * .95); }
        else if (ru.x > rt) { col = A(ru) * (1. - e * .3); col = mix(col, vec3(1.2, 1.12, .98), smoothstep(.014, 0., ru.x - rt) * .95); }
      } else if (t == 4) { // 横のブラインドが裏返る
        float n = 14.; float i = floor(uv.y * n); float ly = fract(uv.y * n);
        float q = clamp(p * 1.7 - (1. - i / n) * .7, 0., 1.); q = q * q * (3. - 2. * q);
        float c = cos(q * 3.14159); float h = abs(c);
        float y = (ly - .5) / max(h, .001) + .5;
        if (y < 0. || y > 1.) col = B(uv) * .18;
        else { vec2 s = vec2(uv.x, (i + y) / n); col = (c > 0. ? A(s) : B(s)) * (.3 + .7 * h) + warm * .35 * (1. - h); }
      } else if (t == 5) { // 左へ折りたたむ
        float e = p * p * (3. - 2. * p); float w = 1. - e;
        if (uv.x < w) { float x = uv.x / w; float f = fract(x * 7.); col = A(vec2(x, uv.y)) * mix(1., .35 + .65 * abs(sin(f * 3.14159)), e) * (1. - e * .25); col += warm * .3 * e * smoothstep(.06, 0., abs(f - .5) - .44); }
        else col = B(uv) * (.5 + .5 * e);
      } else if (t == 6) { // 吸い込まれるズーム
        vec3 acc = vec3(0.); float bl = sin(p * 3.14159) * .4; float mixv = smoothstep(.42, .58, p);
        float sa = 1. + p * p * 3.5; float sb = mix(2.8, 1., smoothstep(.45, 1., p));
        for (int k = 0; k < 18; k++) { float f = float(k) / 17.; float s = 1. + bl * f;
          acc += mix(A(Z(uv, sa * s)), B(Z(uv, sb * s)), mixv); }
        col = acc / 18. + vec3(1.3, 1.1, .85) * exp(-pow((p - .5) / .07, 2.)) * .3;
      } else if (t == 7) { // 夜明け
        float h = p * 1.4 - .2 + sin(uv.x * 9. + uTime * 1.5) * .012 + (fbm(vec2(uv.x * 4., uTime * .3)) - .5) * .06;
        float m = smoothstep(h + .012, h - .012, uv.y);
        col = mix(A(uv) * (1. - p * .6), B(Z(uv, 1.05 - .05 * p)), m);
        col += vec3(2.3, 1.5, .8) * exp(-pow((uv.y - h) / .022, 2.)) * (1. - smoothstep(.85, 1., p)) * .5;
      } else { // タイルが回って飛ぶ
        vec2 g = vec2(16., 9.); vec2 id = floor(uv * g); vec2 f = fract(uv * g) - .5;
        float d = hash(id) * .4 + (id.x / g.x) * .35;
        float q = clamp((p - d) / .28, 0., 1.); q = q * q;
        float s = 1. - q; float r = q * 2.6;
        vec2 rf = mat2(cos(r), -sin(r), sin(r), cos(r)) * f;
        col = B(uv) * (.35 + .65 * smoothstep(.25, 1., p));
        if (max(abs(rf.x), abs(rf.y)) < .5 * s) col = A((id + .5 + rf / max(s, .001)) / g) * (1. - q * .3) + warm * q * .22;
      }
      vec2 vv = (uv - .5) * vec2(uAspect * .62, 1.);
      col *= 1. - dot(vv, vv) * .6;
      gl_FragColor = vec4(max(col, 0.), 1.);
    }`,
  depthTest: false, depthWrite: false
});
const composer = new EffectComposer(renderer);
const tPass = new ShaderPass(transMat);
composer.addPass(tPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.85, 0.6, 1.0);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ===== 読み込み =====
const loader = new THREE.TextureLoader();
async function loadAll() {
  const tex = {};
  await Promise.all(Object.entries(IMAGES).map(async ([k, url]) => {
    const t = await loader.loadAsync(url);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    tex[k] = t;
  }));
  try {
    await Promise.race([
      Promise.all(['900 196px "Zen Kaku Gothic New"', '700 40px "Zen Kaku Gothic New"', '800 40px "Outfit"'].map(f => document.fonts.load(f, '喫茶はたご0123'))),
      new Promise(r => setTimeout(r, 3500))
    ]);
  } catch (e) { /* 文字の読み込みに失敗しても続ける */ }
  return tex;
}

const tex = await loadAll();
const ctx = { THREE, renderer, tex, U, ovs, stage, toast };
const slides = createSlides(ctx);

// ===== 画面サイズ =====
function fitCamera(cam) {
  cam.aspect = W / H;
  cam.fov = 2 * Math.atan((H / S) / 2 / D) * 180 / Math.PI;
  cam.updateProjectionMatrix();
}
function resize() {
  W = innerWidth; H = innerHeight;
  S = Math.min(W / 1600, H / 900);
  DPR = Math.min(window.devicePixelRatio || 1, 1.75);
  if (W * H * DPR * DPR > 2560 * 1440 * 1.1) DPR = Math.sqrt(2560 * 1440 * 1.1 / (W * H));
  renderer.setPixelRatio(DPR);
  renderer.setSize(W, H, false);
  rtA.setSize(Math.round(W * DPR), Math.round(H * DPR));
  rtB.setSize(Math.round(W * DPR), Math.round(H * DPR));
  composer.setPixelRatio(DPR);
  composer.setSize(W, H);
  transMat.uniforms.uAspect.value = W / H;
  U.uPR.value = S * DPR;
  stage.style.transform = `translate(-50%,-50%) scale(${S})`;
  slides.forEach(s => { fitCamera(s.cam); s.resize && s.resize(W, H, S); });
}
addEventListener('resize', resize);
resize();

// ===== 文字レイヤー =====
function countUp(el) {
  const to = +el.dataset.count, t0 = performance.now(), dur = 1700;
  const step = now => { const p = Math.min(1, (now - t0) / dur); el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(step); };
  el.textContent = '0'; requestAnimationFrame(step);
}
function applyOverlay(i, b, instant) {
  const ov = ovs[i];
  if (instant) ov.classList.add('instant');
  $$('[data-b]', ov).forEach(el => {
    const eb = +el.dataset.b, ex = el.dataset.x != null ? +el.dataset.x : 1e9;
    const show = b >= eb && b < ex, was = el.classList.contains('in');
    el.classList.toggle('in', show);
    el.classList.toggle('gone', b >= ex);
    if (el.tagName === 'LI' && el.closest('.tl')) el.classList.toggle('cur', eb === b);
    if (show && !was && !instant) $$('[data-count]', el).forEach(countUp);
  });
  if (instant) { void ov.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => ov.classList.remove('instant'))); }
}
function showOverlay(i) { ovs.forEach((o, k) => o.classList.toggle('on', k === i)); }
const foot = $('#foot');
function updateChrome() {
  $('.by', foot).textContent = cur === 0 ? 'Produced by Digitalregion（株式会社デジタルリージョン）' : 'Produced by Digitalregion';
  $('.pg', foot).textContent = cur === 0 ? '' : `${cur + 1} / ${N}`;
  $('#hudL').textContent = `${String(cur + 1).padStart(2, '0')} / ${N}　${ovs[cur].dataset.title}`;
  $$('#bar i b').forEach((b, k) => { b.style.width = k < cur ? '100%' : k > cur ? '0%' : `${((beat + 1) / slides[cur].beats) * 100}%`; });
  $('#noteText').textContent = NOTES[cur] || '';
  history.replaceState(null, '', `#p${cur + 1}` + (beat ? `.${beat + 1}` : ''));
  $$('#listIn button').forEach((b, k) => b.classList.toggle('cur', k === cur));
}
$('#bar').innerHTML = ovs.map(() => '<i><b></b></i>').join('');
$('#listIn').innerHTML = ovs.map((o, k) => `<button type="button" data-k="${k}"><span>${String(k + 1).padStart(2, '0')}</span>${o.dataset.title}</button>`).join('');

// ===== ページ送り =====
const TRANS = [null, ['portal', 1.7], ['wash', 1.6], ['tiles', 1.6], ['flaps', 1.5], ['fold', 1.5], ['daybreak', 1.8], ['tear', 1.6], ['wash', 1.5], ['portal', 1.7], ['tiles', 1.6], ['zoom', 1.5], ['daybreak', 1.8]];
const TYPE = { fade: 0, portal: 1, wash: 2, tear: 3, flaps: 4, fold: 5, zoom: 6, daybreak: 7, tiles: 8 };
let cur = 0, beat = 0, trans = null, ovTimer = 0;

function setBeat(b) {
  beat = b;
  slides[cur].setBeat(b, false);
  applyOverlay(cur, b, false);
  updateChrome();
}
function goSlide(n, b, dir, instant) {
  if (n === cur && !instant) { setBeat(b); return; }
  const from = cur; cur = n; beat = b;
  const backward = dir < 0;
  slides[n].enter(b, backward || instant || STILL);
  clearTimeout(ovTimer);
  if (instant || STILL) {
    trans = null;
    applyOverlay(n, b, true); showOverlay(n); updateChrome();
    return;
  }
  const spec = backward ? ['fade', 0.9] : (TRANS[n] || ['fade', 1]);
  trans = { from, to: n, t: 0, dur: spec[1], type: TYPE[spec[0]] };
  ovs[from].classList.remove('on');
  applyOverlay(n, -1, true);
  ovTimer = setTimeout(() => { showOverlay(n); applyOverlay(n, b, backward); }, spec[1] * (backward ? 450 : 560));
  updateChrome();
}
function next() {
  if (trans) return;
  if (beat < slides[cur].beats - 1) setBeat(beat + 1);
  else if (cur < N - 1) goSlide(cur + 1, 0, 1);
  else stopAuto();
}
function prev() {
  if (trans) return;
  if (beat > 0) setBeat(beat - 1);
  else if (cur > 0) goSlide(cur - 1, slides[cur - 1].beats - 1, -1);
}

// ===== 描画ループ =====
let last = performance.now(), time = 0;
function renderSlide(sl, rt) {
  renderer.setRenderTarget(rt);
  renderer.clear();
  renderer.render(sl.scene, sl.cam);
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; time += dt;
  U.time = time;
  const u = transMat.uniforms;
  u.uTime.value = time;
  if (trans) {
    const A = slides[trans.from], B = slides[trans.to];
    A.tick(dt, time); B.tick(dt, time);
    renderSlide(A, rtA); renderSlide(B, rtB);
    trans.t += dt;
    u.uP.value = Math.min(1, trans.t / trans.dur); u.uType.value = trans.type;
    if (trans.t >= trans.dur) trans = null;
    if (!trans) { u.uP.value = 0; u.uType.value = 0; }
  } else {
    const A = slides[cur];
    A.tick(dt, time);
    renderSlide(A, rtA);
    u.uP.value = 0; u.uType.value = 0;
  }
  renderer.setRenderTarget(null);
  composer.render(dt);
}

// ===== 操作 =====
const notesEl = $('#notes'), listEl = $('#list'), helpEl = $('#help'), blackEl = $('#black');
let autoTimer = 0;
function holdFor() { const h = slides[cur].hold; return (h && h[beat]) || 5200; }
function autoStep() { autoTimer = setTimeout(() => { next(); if (autoTimer) autoStep(); }, holdFor() + (trans ? trans.dur * 1000 : 0)); }
function stopAuto() { clearTimeout(autoTimer); autoTimer = 0; $('#bAuto').setAttribute('aria-pressed', 'false'); }
function toggleAuto() { if (autoTimer) { stopAuto(); toast('自動再生を止めました'); } else { $('#bAuto').setAttribute('aria-pressed', 'true'); toast('自動再生'); autoStep(); } }
function toggleNotes() { notesEl.hidden = !notesEl.hidden; $('#bNotes').setAttribute('aria-pressed', String(!notesEl.hidden)); }
function toggleFull() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); }
let toastTimer = 0;
function toast(msg, ms = 2200) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms); }
ctx.toast = toast;

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === 'Escape') { listEl.hidden = true; helpEl.hidden = true; blackEl.hidden = true; return; }
  if (!listEl.hidden && k !== 'o' && k !== 'O') return;
  if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' || k === 'Enter') { e.preventDefault(); next(); }
  else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); prev(); }
  else if (k === 'Home') goSlide(0, 0, 1, true);
  else if (k === 'End') goSlide(N - 1, slides[N - 1].beats - 1, 1, true);
  else if (k === 'f' || k === 'F') toggleFull();
  else if (k === 'n' || k === 'N') toggleNotes();
  else if (k === 'o' || k === 'O') listEl.hidden = !listEl.hidden;
  else if (k === 'b' || k === 'B' || k === '.') blackEl.hidden = !blackEl.hidden;
  else if (k === 'p' || k === 'P') toggleAuto();
  else if (k === '?' || k === '/') helpEl.hidden = !helpEl.hidden;
});
$('#bList').onclick = e => { e.stopPropagation(); listEl.hidden = !listEl.hidden; };
$('#bNotes').onclick = e => { e.stopPropagation(); toggleNotes(); };
$('#bAuto').onclick = e => { e.stopPropagation(); toggleAuto(); };
$('#bFull').onclick = e => { e.stopPropagation(); toggleFull(); };
$('#bHelp').onclick = e => { e.stopPropagation(); helpEl.hidden = !helpEl.hidden; };
$('#listIn').onclick = e => { const b = e.target.closest('button'); if (!b) return; listEl.hidden = true; goSlide(+b.dataset.k, 0, 1, true); };
[helpEl, notesEl].forEach(x => x.addEventListener('pointerdown', e => e.stopPropagation()));
blackEl.addEventListener('pointerdown', e => { e.stopPropagation(); blackEl.hidden = true; });
listEl.addEventListener('pointerdown', e => { if (e.target === listEl) listEl.hidden = true; e.stopPropagation(); });

// 画面上の位置（ステージ座標）
function stageXY(e) { return [(e.clientX - (W - 1600 * S) / 2) / S, (e.clientY - (H - 900 * S) / 2) / S]; }
let down = null, idleTimer = 0;
function wake() { document.body.classList.remove('idle'); document.body.classList.add('ui'); clearTimeout(idleTimer); idleTimer = setTimeout(() => { document.body.classList.add('idle'); document.body.classList.remove('ui'); }, 2600); }
addEventListener('pointermove', e => {
  wake();
  U.mouse.set(e.clientX / W * 2 - 1, -(e.clientY / H * 2 - 1));
  if (down && down.scene) { const [x, y] = stageXY(e); slides[cur].onPointer && slides[cur].onPointer('move', x, y); }
  if (down) down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x, e.clientY - down.y));
});
addEventListener('pointerdown', e => {
  if (e.button !== 0 || e.target.closest('#hud')) return;
  const [x, y] = stageXY(e);
  const used = !trans && slides[cur].onPointer && slides[cur].onPointer('down', x, y);
  down = { x: e.clientX, y: e.clientY, scene: !!used, moved: 0 };
});
addEventListener('pointerup', e => {
  if (!down) return;
  const d = down; down = null;
  if (d.scene) { const [x, y] = stageXY(e); slides[cur].onPointer('up', x, y); return; }
  const dx = e.clientX - d.x;
  if (Math.abs(dx) > 60 && e.pointerType !== 'mouse') { dx < 0 ? next() : prev(); return; }
  if (d.moved > 12) return;
  if (e.clientX < W * 0.28) prev(); else next();
});

// ===== 開始 =====
const m = /^#p(\d+)(?:\.(\d+))?$/.exec(location.hash || '');
let startN = 0, startB = 0;
if (params.get('p')) { startN = +params.get('p') - 1; startB = +(params.get('b') || 1) - 1; }
else if (m) { startN = +m[1] - 1; startB = m[2] ? +m[2] - 1 : 0; }
startN = Math.max(0, Math.min(N - 1, startN)); startB = Math.max(0, Math.min(slides[startN].beats - 1, startB));
cur = startN; beat = startB;
slides[cur].enter(beat, beat > 0);
showOverlay(cur);
applyOverlay(cur, -1, true);
requestAnimationFrame(() => applyOverlay(cur, beat, beat > 0));
updateChrome();
$('#load').classList.add('done');
requestAnimationFrame(loop);
setTimeout(() => toast('→キーかクリックで次へ　？で操作説明', 3200), 1200);
window.__hatago = { next, prev, go: (n, b) => goSlide(n - 1, (b || 1) - 1, 1, true), state: () => ({ cur, beat, trans: !!trans }) };
