(function () {
'use strict';
// =====================================================================
//  Sam's Scramble — how far down Sam's Hill can you get?
// =====================================================================
const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = n => Math.floor(Math.random() * n);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const TAU = Math.PI * 2;
const V3 = THREE.Vector3;
const DEBUG = { freezeT: null, cam: null, god: false };

// ---------------- persistence & catalog ----------------
// ---------------- saves ----------------
// All progress lives in one in-memory object. It is seeded from localStorage (plain browser) and, when the game runs inside
// Wispwoods, from the profile's cloud save (window.__SS_SEED, loaded before the game starts). Every change is mirrored to
// localStorage when that works, and sent to Wispwoods a moment later (batched, never per frame).
const WW = window.Wispwoods || null;
const SAVE = (() => {
  const o = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('ss_')) o[k.slice(3)] = JSON.parse(localStorage.getItem(k)); } } catch (e) {}
  const seed = window.__SS_SEED;
  if (seed && seed.v === 1 && seed.data && typeof seed.data === 'object') Object.assign(o, seed.data);
  return o;
})();
let wwTimer = 0;
function wwFlush() {
  clearTimeout(wwTimer); wwTimer = 0;
  if (!WW || !WW.save) return;
  try { Promise.resolve(WW.save({ v: 1, data: SAVE })).catch(() => {}); } catch (e) {}   // a failed save never breaks the game
}
const wwSaveSoon = () => { if (WW && !wwTimer) wwTimer = setTimeout(wwFlush, 1500); };
addEventListener('pagehide', wwFlush);
document.addEventListener('visibilitychange', () => { if (document.hidden && wwTimer) wwFlush(); });
const store = {
  get(k, d) { return Object.prototype.hasOwnProperty.call(SAVE, k) ? SAVE[k] : d; },
  set(k, v) { SAVE[k] = v; try { localStorage.setItem('ss_' + k, JSON.stringify(v)); } catch (e) {} wwSaveSoon(); }
};
// high scores: one best distance per Wispwoods profile; a family board on the home screen and the results screen
const WW_NAME = typeof window.__SS_PROFILE === 'string' ? window.__SS_PROFILE : null;
let wwBoard = null;
function renderBoard(el, list, note) {
  if (!el || !Array.isArray(list) || !list.length) return;
  el.replaceChildren(Object.assign(document.createElement('h3'), { textContent: 'Family best' }));
  list.forEach((r, i) => {
    const mine = WW_NAME && r.profile === WW_NAME;
    const row = document.createElement('div'); row.className = 'brow' + (mine ? ' me' : '');
    const n = document.createElement('span'); n.textContent = (i + 1) + '. ' + String(r.profile ?? '').slice(0, 24) + (mine ? ' (you)' : '');
    const v = document.createElement('b'); v.textContent = Math.floor(+r.score || 0) + ' m';
    row.append(n, v); el.append(row);
  });
  if (note) el.append(Object.assign(document.createElement('div'), { className: 'bnote', textContent: note }));
  el.classList.remove('hidden');
}
function wwRefreshBoards(note) {
  if (!WW || !WW.getScores) return Promise.resolve();
  return Promise.resolve().then(() => WW.getScores(5)).then(list => {
    if (!Array.isArray(list)) return;
    wwBoard = list;
    // a best set on another device (or before saves existed) counts here too
    const me = WW_NAME && list.find(r => r.profile === WW_NAME);
    if (me && Math.floor(+me.score || 0) > best) { best = Math.floor(+me.score); store.set('best', best); refreshMenu(); }
    renderBoard($('mBoard'), list);
    renderBoard($('oBoard'), list, note);
  }).catch(() => {});
}
function wwSubmitScore(meters) {
  if (!WW || !WW.submitScore) return;
  Promise.resolve().then(() => WW.submitScore(meters)).then(r => {
    const top = wwBoard && wwBoard.length ? Math.floor(+wwBoard[0].score || 0) : 0;
    const note = meters > top && wwBoard && wwBoard.length && wwBoard[0].profile !== WW_NAME ? '🏆 New family record!' : r && meters >= (+r.best || 0) && meters > 0 ? '★ Saved as your Wispwoods best' : '';
    return wwRefreshBoards(note);
  }, () => wwRefreshBoards()).catch(() => {});
}
function wwHello() {
  if (!WW) return;
  const el = $('mWho');
  if (el) {
    el.replaceChildren();
    if (WW_NAME) el.append('Playing as ', Object.assign(document.createElement('b'), { textContent: WW_NAME.slice(0, 24) }), ' · progress saves to your profile');
    else el.append('Progress saves to your Wispwoods profile');
    el.classList.remove('hidden');
  }
  wwRefreshBoards();
}
const SHOP = {
  hats: [
    { id: 'party', name: 'Party Hat', icon: '🎉', cost: 15 }, { id: 'beanie', name: 'Bobble Beanie', icon: '🧶', cost: 25 },
    { id: 'tophat', name: 'Top Hat', icon: '🎩', cost: 45 }, { id: 'cowboy', name: 'Cowboy Hat', icon: '🤠', cost: 70 },
    { id: 'crown', name: 'Royal Crown', icon: '👑', cost: 150 }, { id: 'flowers', name: 'Flower Crown', icon: '🌸', cost: 40, lvl: 2 },
    { id: 'viking', name: 'Viking Helmet', icon: '🪖', cost: 140, lvl: 5 }, { id: 'gradcap', name: 'Graduation Cap', icon: '🎓', cost: 260, lvl: 8 }],
  back: [
    { id: 'backpack', name: 'Backpack', icon: '🎒', cost: 20 }, { id: 'cape', name: 'Hero Cape', icon: '🦸', cost: 55 },
    { id: 'wings', name: 'Fairy Wings', icon: '🧚', cost: 100 }, { id: 'jetpack', name: 'Jetpack', icon: '🚀', cost: 180 }],
  neck: [
    { id: 'collar', name: 'Collar & Bell', icon: '🔔', cost: 12 }, { id: 'bandana', name: 'Red Bandana', icon: '🔺', cost: 20 },
    { id: 'bowtie', name: 'Bow Tie', icon: '🎀', cost: 30 }, { id: 'scarf', name: 'Knit Scarf', icon: '🧣', cost: 45 },
    { id: 'chain', name: 'Gold Chain', icon: '📿', cost: 90 }, { id: 'medal', name: 'Champion Medal', icon: '🏅', cost: 180, lvl: 6 }],
};
const SLOT = { hats: 'hat', back: 'back', neck: 'neck' };
let best = store.get('best', 0), wallet = store.get('wallet', 0);
let ownedItems = store.get('items', []), equip = Object.assign({ hat: null, back: null, neck: null }, store.get('equip', {}));
let camMode = store.get('cam', 'head');

// ---------------- renderer & adaptive quality ----------------
const isTouch = matchMedia('(pointer: coarse)').matches;
// some GPUs/browsers refuse the high-performance or antialiased context inside an iframe: fall back step by step
const renderer = (() => {
  for (const opt of [{ antialias: true, powerPreference: 'high-performance' }, { antialias: true }, { antialias: false }, { antialias: false, failIfMajorPerformanceCaveat: false, powerPreference: 'low-power' }]) {
    try { return new THREE.WebGLRenderer(opt); } catch (e) { console.warn('WebGL context failed with', opt, e); }
  }
  throw new Error('WebGL is not available in this browser (3D graphics are turned off or blocked).');
})();
// ---- graphics self-check: catch shader failures, lost contexts and a blank picture, step down, and say what happened ----
const GFX = { errs: [], lost: false, blank: 0, step: 0, next: 1.5, t: 0, box: null, plain: false };
renderer.debug.onShaderError = (gl, prog, vs, fs) => {
  const l = [gl.getProgramInfoLog(prog), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  if (GFX.errs.length < 4) GFX.errs.push(l.slice(0, 200)); console.error('Sam shader error:', l);
};
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); GFX.lost = true; gfxReport('The graphics card dropped the 3D picture (context lost). It may come back by itself.'); });
renderer.domElement.addEventListener('webglcontextrestored', () => { GFX.lost = false; GFX.blank = 0; });
function gfxInfo() {
  const gl = renderer.getContext(); let gpu = '?';
  try { const x = gl.getExtension('WEBGL_debug_renderer_info'); gpu = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch (e) {}
  const b = renderer.getDrawingBufferSize(new THREE.Vector2());
  return `WebGL${renderer.capabilities.isWebGL2 ? 2 : 1} · ${gpu}\ncanvas ${b.x}×${b.y} · window ${innerWidth}×${innerHeight} · dpr ${devicePixelRatio} · step ${GFX.step} · lost ${GFX.lost}` + (GFX.errs.length ? '\nshader: ' + GFX.errs.join('\n') : '');
}
function gfxReport(msg) {
  if (!GFX.box) {
    GFX.box = document.createElement('div');
    GFX.box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:98;max-width:620px;margin:auto;background:#FFF4E4;color:#2A1406;border:3px solid #4A2A14;border-radius:14px;padding:12px 14px;font:800 14px Nunito,system-ui,sans-serif';
    GFX.box.innerHTML = '<b></b><pre style="white-space:pre-wrap;font:11px/1.4 ui-monospace,monospace;margin:6px 0 8px"></pre><button style="font:800 13px Nunito,sans-serif;padding:6px 14px;border-radius:9px;border:2px solid #4A2A14;background:#FFD166">Hide</button>';
    GFX.box.querySelector('button').onclick = () => { GFX.box.style.display = 'none'; };
    document.body.appendChild(GFX.box);
  }
  GFX.box.style.display = '';
  GFX.box.querySelector('b').textContent = msg + ' Screenshot this and send it over.';
  GFX.box.querySelector('pre').textContent = gfxInfo();
}
function recompileAll() { scene.traverse(o => { const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { x.needsUpdate = true; }); }); }
// is the picture one flat colour? (read straight after drawing, so no preserveDrawingBuffer needed)
const _px = new Uint8Array(4);
function frameIsBlank() {
  const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  if (w < 8 || h < 8) return true;
  let lo = [255, 255, 255], hi = [0, 0, 0];
  for (let i = 1; i <= 5; i++) for (let j = 1; j <= 5; j++) {
    gl.readPixels(Math.floor(w * i / 6), Math.floor(h * j / 6), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, _px);
    for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], _px[c]); hi[c] = Math.max(hi[c], _px[c]); }
  }
  return Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) < 6;
}
function gfxCheck(dt) {
  if (GFX.step >= 4 || GFX.lost) return;
  GFX.t += dt; if (GFX.t < GFX.next) return; GFX.next = GFX.t + 1;
  fitView();
  if (!frameIsBlank()) { GFX.blank = 0; return; }
  if (++GFX.blank < 2) return;
  GFX.blank = 0; GFX.step++; console.warn('Sam: blank picture, graphics step', GFX.step, gfxInfo());
  if (GFX.step === 1) { GFX.plain = true; FX.on = false; renderer.shadowMap.enabled = false; recompileAll(); }                                  // shadow shaders are the usual casualty
  else if (GFX.step === 2) { post.on = false; pixelRatio = 1; renderer.setPixelRatio(1); fitView(true); }
  else if (GFX.step === 3) { sun.castShadow = false; recompileAll(); }
  else gfxReport('Sam’s 3D picture isn’t drawing on this computer.');
}
// size from the window, but never 0 (an iframe can start out 0×0 before the page around it lays out)
let _fitW = 0, _fitH = 0;
function fitView(force) {
  const w = innerWidth || document.documentElement.clientWidth || 0, h = innerHeight || document.documentElement.clientHeight || 0;
  if (w < 2 || h < 2) return;
  if (!force && w === _fitW && h === _fitH) return;
  _fitW = w; _fitH = h; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
}
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const HORIZON = 0xd4ecf7;
const scene = new THREE.Scene();
scene.background = new THREE.Color(HORIZON);
scene.fog = new THREE.Fog(HORIZON, 50, 165);
const camera = new THREE.PerspectiveCamera(64, (innerWidth || 16) / (innerHeight || 9), 0.08, 1400);
scene.add(new THREE.HemisphereLight(0xfff6e8, 0x6b8f3a, 1.75));
const sun = new THREE.DirectionalLight(0xfff0d2, 2.7);
sun.castShadow = true;
sun.shadow.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 24, bottom: -12, near: 1, far: 90 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// ---- motion blur: radial (speed) + directional (camera turn), edges only so Sam stays crisp ----
const post = { rt: null, size: new THREE.Vector2(), on: true, strength: 0, dir: new THREE.Vector2() };
const postMat = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, uStrength: { value: 0 }, uDir: { value: new THREE.Vector2() }, uCenter: { value: new THREE.Vector2(0.5, 0.47) }, uAspect: { value: 1 }, uSam: { value: new THREE.Vector2(0.5, 0.2) }, uSamR: { value: 0.2 }, tBloom: { value: null }, uFx: { value: 1 }, uSunC: { value: new THREE.Color(1, 0.85, 0.6) }, uLow: { value: new THREE.Color(0.96, 1, 1.05) }, uHigh: { value: new THREE.Color(1.03, 1, 0.95) }, uPulse: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uStrength, uAspect, uSamR; uniform vec2 uDir, uCenter, uSam; varying vec2 vUv; uniform sampler2D tBloom; uniform float uFx, uPulse; uniform vec3 uSunC, uLow, uHigh;
    void main(){
      vec2 d = vUv - uCenter;
      float edge = smoothstep(0.12, 0.62, length(vec2(d.x * uAspect, d.y)));
      vec2 ds = vUv - uSam;
      float keep = smoothstep(uSamR * 0.55, uSamR * 1.25, length(vec2(ds.x * uAspect, ds.y)));   // Sam stays sharp
      vec2 st = (d * uStrength * edge + uDir * (0.15 + 0.85 * edge)) * keep / 10.0;
      vec4 acc = vec4(0.0); float ws = 0.0;
      for (int i = 0; i < 11; i++) { float t = float(i) - 5.0; float w = 1.0 - abs(t) / 6.0; acc += texture2D(tDiffuse, vUv - st * t) * w; ws += w; }
      vec3 c = acc.rgb / ws;
      if (uFx > 0.5) {
        vec4 bl = texture2D(tBloom, vUv);
        c += bl.rgb * 0.75 + uSunC * bl.a * 0.4;
        c = mix(c, c * c * (3.0 - 2.0 * min(c, vec3(1.0))), 0.22);                       // soft contrast
        float l = dot(c, vec3(0.25, 0.6, 0.15));
        c *= mix(uLow, uHigh, smoothstep(0.02, 0.6, l));                                 // cool shade, warm light
        c = mix(vec3(l), c, 1.05);
        float gn = max(0.0, c.g - max(c.r, c.b)); c.g -= gn * 0.2; c.r += gn * 0.05;      // keep greens leafy, not neon
        float v = length((vUv - vec2(0.5, 0.48)) * vec2(1.0, 0.85));
        c *= 1.0 - 0.34 * smoothstep(0.38, 0.8, v);
        c += vec3(1.0, 0.55, 0.15) * uPulse * smoothstep(0.3, 0.85, v);
      }
      gl_FragColor = vec4(max(c, 0.0), 1.0);
      #include <colorspace_fragment>
    }`,
  depthTest: false, depthWrite: false
});
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
function ensureRT() {
  renderer.getDrawingBufferSize(_v2);
  if (post.rt && post.size.equals(_v2)) return;
  if (post.rt) post.rt.dispose();
  post.size.copy(_v2);
  post.rt = new THREE.WebGLRenderTarget(_v2.x, _v2.y, { samples: renderer.capabilities.isWebGL2 ? 4 : 0, colorSpace: THREE.SRGBColorSpace });
  post.rt.texture.colorSpace = THREE.SRGBColorSpace;
}
const _v2 = new THREE.Vector2();
function renderFrame() {
  const s = post.strength, dl = post.dir.length();
  if (!post.on || (!FX.on && s < 0.004 && dl < 0.0008)) { renderer.setRenderTarget(null); renderer.render(scene, camera); DEBUG.calls = renderer.info.render.calls; DEBUG.tris = renderer.info.render.triangles; return; }
  ensureRT();
  renderer.setRenderTarget(post.rt); renderer.render(scene, camera); DEBUG.calls = renderer.info.render.calls; DEBUG.tris = renderer.info.render.triangles;
  postMat.uniforms.tDiffuse.value = post.rt.texture; postMat.uniforms.uStrength.value = SETTINGS.blur ? s : 0; postMat.uniforms.uFx.value = FX.on ? 1 : 0; postMat.uniforms.uPulse.value = FX.pulse; if (FX.on) postMat.uniforms.tBloom.value = fxBloom(post.rt.texture, _v2.x, _v2.y); postMat.uniforms.uDir.value.copy(post.dir).multiplyScalar(SETTINGS.blur ? 1 : 0); postMat.uniforms.uAspect.value = innerWidth / innerHeight;
  if (cat && !RD.on) {   // where Sam is on screen, and how big
    cat.body.getWorldPosition(_samW); _samW.project(camera);
    postMat.uniforms.uSam.value.set(_samW.x * 0.5 + 0.5, _samW.y * 0.5 + 0.5);
    const dCam = camera.position.distanceTo(cat.body.getWorldPosition(_samW2));
    postMat.uniforms.uSamR.value = clamp(1.3 / (dCam * Math.tan(camera.fov * Math.PI / 360)), 0.08, 0.6);
  } else postMat.uniforms.uSamR.value = 0;
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
}
const _samW = new V3(), _samW2 = new V3(), _hd = new V3();
let qLevel = 0, ftAcc = 0, ftN = 0, warmup = 2.5;
function lowerQuality() {
  qLevel++;
  if (qLevel === 1) pixelRatio = Math.min(pixelRatio, 1.5);
  else if (qLevel === 2) pixelRatio = Math.min(pixelRatio, 1.25);
  else if (qLevel === 3) { pixelRatio = 1; sun.shadow.mapSize.set(512, 512); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } renderer.shadowMap.type = THREE.PCFShadowMap; }
  else if (qLevel === 4) { pixelRatio = 0.85; post.on = false; FX.on = false; }
  else if (qLevel === 5) sun.castShadow = false;
  renderer.setPixelRatio(pixelRatio); renderer.setSize(innerWidth, innerHeight);
}
function trackPerf(rawDt) {
  if (warmup > 0 || document.hidden) { warmup -= rawDt; ftAcc = 0; ftN = 0; return; }
  ftAcc += rawDt; ftN++;
  if (ftN >= 90) { if (ftAcc / ftN > 1 / 52 && qLevel < 5) { lowerQuality(); warmup = 1.5; } ftAcc = 0; ftN = 0; }
}

//#include look.js
//#include env.js

// ---------------- geometry helpers: merged, per-face coloured, flat-shaded ----------------
const matFlat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const matGloss = finish(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 'gloss');
const matFlat2 = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new V3(), _s = new V3(), _c = new THREE.Color(), _tmpC = new THREE.Color();
const hash3 = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
const NOGRAIN = new Set([0xc49a6c, 0xb88e60, 0xd9c79a, 0xf1c9a5, 0xe0ac69, 0xc68642, 0x8d5524, 0x5a3825, 0xffdbac, 0x3b2a14, 0xb5651d, 0xd4a373, 0x8b4513, 0xd9c49a, 0xf1e3c6]);   // cardboard, skin, hair, coats
function P(geo, col, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const bev = geo === Gx.box && BAKE.bevel && Math.min(Math.abs(sx), Math.abs(sy), Math.abs(sz)) > 0.045;
  const g = bev ? chamferBox(Math.abs(sx), Math.abs(sy), Math.abs(sz)) : geo.index ? geo.toNonIndexed() : geo.clone();
  // which way the part runs, so wood grain and brush strokes follow it
  let dir = null; { const gb = geo.boundingBox || (geo.computeBoundingBox(), geo.boundingBox), d = [(gb.max.x - gb.min.x) * Math.abs(sx), (gb.max.y - gb.min.y) * Math.abs(sy), (gb.max.z - gb.min.z) * Math.abs(sz)], i = d.indexOf(Math.max(...d)); dir = new V3(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0); }
  if (bev) sx = sy = sz = 1;
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  _m4.compose(_v.set(px, py, pz), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
  g.applyMatrix4(_m4); g.userData = { col, dir: dir.applyQuaternion(_q).multiplyScalar(BAKE.grain && !NOGRAIN.has(col) && !(col && col.name === 'card') ? 1 : 0.5) };
  return g;
}
function paintInto(colArr, posArr, start, count, col, jitter = 0.08) {
  for (let f = start; f < start + count; f += 3) {
    const i = f * 3;
    const cx = (posArr[i] + posArr[i + 3] + posArr[i + 6]) / 3, cy = (posArr[i + 1] + posArr[i + 4] + posArr[i + 7]) / 3, cz = (posArr[i + 2] + posArr[i + 5] + posArr[i + 8]) / 3;
    if (typeof col === 'function') col(_c, cx, cy, cz); else _c.setHex(col);
    const k = 1 - jitter / 2 + hash3(cx, cy, cz) * jitter;
    for (let v = 0; v < 3; v++) { colArr[i + v * 3] = _c.r * k; colArr[i + v * 3 + 1] = _c.g * k; colArr[i + v * 3 + 2] = _c.b * k; }
  }
}
function merge(parts, jitter = 0.08, ao = 0.8) {
  let n = 0; for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dir = new Int8Array(n * 3);
  let o = 0;
  for (const p of parts) { pos.set(p.attributes.position.array, o * 3); paintInto(col, pos, o, p.attributes.position.count, p.userData.col, jitter); { const d = p.userData.dir; if (d) for (let i = 0, k = o * 3; i < p.attributes.position.count; i++) { dir[k++] = Math.round(d.x * 127); dir[k++] = Math.round(d.y * 127); dir[k++] = Math.round(d.z * 127); } } o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3, true));
  g.computeVertexNormals(); g.computeBoundingSphere();
  if (ao) bakeAO(pos, g.attributes.normal.array, col, ao);
  return g;
}
const Gx = {
  ico0: new THREE.IcosahedronGeometry(1, 0), ico1: new THREE.IcosahedronGeometry(1, 1),
  dodec: new THREE.DodecahedronGeometry(1, 0), box: new THREE.BoxGeometry(1, 1, 1),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 8), cyl8: new THREE.CylinderGeometry(1, 1, 1, 12), cyl10: new THREE.CylinderGeometry(1, 1, 1, 18),
  cone3: new THREE.ConeGeometry(1, 1, 3), cone4: new THREE.ConeGeometry(1, 1, 4), cone8: new THREE.ConeGeometry(1, 1, 8),
};
const cylP = (seg, col, r1, r2, h, px, py, pz, rx = 0, ry = 0, rz = 0) => P(new THREE.CylinderGeometry(r1, r2, h, seg), col, px, py, pz, rx, ry, rz);

//#include sky.js

// ---------------- scenery geometry ----------------
const leafCol = base => (c, x, y, z) => { const t = hash3(x, y, z); c.setHex(t < 0.33 ? 0x4f9d3a : t < 0.66 ? 0x3f8a30 : 0x63b347); if (y > base) c.lerp(_tmpC.setHex(0x8fd16a), 0.35); };
// foliage kit: ragged clumps of leaves, shaded from a dark inside to sunlit tops, with small tufts breaking up the outline
const CLUMP = [1, 2, 3].map(sd => {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.86 + 0.26 * hash3(Math.round(x * 50) + sd * 7, Math.round(y * 50), Math.round(z * 50)); p.setXYZ(i, x * k, y * k, z * k); }
  return g;
});
const TUFT = (() => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.4 * hash3(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50), Math.round(p.getZ(i) * 50)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } return g; })();
const leafRamp = (pal, cy, r) => (c, x, y, z) => { const u = clamp((y - cy) / r * 0.5 + 0.5, 0, 1), t = hash3(x, y, z); c.setHex(t < 0.4 ? pal[0] : t < 0.75 ? pal[1] : pal[2]); c.lerp(_tmpC.setHex(pal[0]), (1 - u) * 0.55); if (u > 0.55) c.lerp(_tmpC.setHex(pal[3]), (u - 0.55) * 1.15); };
function foliage(parts, blobs, pal, seed, sq = 0.86, tufts = 6) {
  blobs.forEach(([x, y, z, r], i) => {
    const s = k => hash3(seed * 3.1 + i, k, 5.7);
    parts.push(P(CLUMP[i % 3], leafRamp(pal, y, r), x, y, z, 0, s(1) * 6, s(2) * 0.6, r, r * sq, r));
    for (let k = 0; k < tufts; k++) { const a = (k + s(k + 3) * 0.7) / tufts * TAU, e = -0.35 + 1.35 * s(k + 13), ce = Math.cos(e), q = r * (0.3 + 0.14 * s(k + 23)); parts.push(P(TUFT, leafRamp(pal, y, r), x + Math.cos(a) * ce * r * 0.9, y + Math.sin(e) * r * sq * 0.9, z + Math.sin(a) * ce * r * 0.9, s(k) * 3, a, 0, q, q * 0.8, q)); }
  });
}
function trunkParts(col, r0, r1, H, seed) {   // tapered trunk with root flare
  const bark = (c, x, y, z) => { c.setHex(col); c.multiplyScalar(0.82 + 0.36 * hash3(Math.round(Math.atan2(z, x) * 2.2), Math.round(y * 1.2), seed)); };
  const g = new THREE.CylinderGeometry(r1, r0, H, 9, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.14 * (hash3(Math.round(p.getX(i) * 20), Math.round(p.getY(i) * 4), Math.round(p.getZ(i) * 20)) - 0.5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  const parts = [P(g, bark, 0, H / 2, 0)];
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + hash3(seed, i, 1); parts.push(P(Gx.cone4, bark, Math.cos(a) * r0 * 0.95, r0 * 0.4, Math.sin(a) * r0 * 0.95, Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75 + Math.PI * 0, r0 * 0.36, r0 * 1.7, r0 * 0.36)); }
  return parts;
}
const FIELD_LEAF = [0x347a2a, 0x3f8a30, 0x58a93e, 0xb2e078];
function treeGeo(seed = 0) {
  const s = k => hash3(seed, k, 3.1), parts = trunkParts(0x7a5233, 0.25, 0.16, 2, seed);
  parts.push(cylP(6, 0x6b4629, 0.06, 0.11, 1.1, 0.38, 1.75, 0.12, 0.2, 0, -0.75), cylP(6, 0x6b4629, 0.05, 0.1, 1, -0.36, 1.8, -0.15, -0.2, 0, 0.75));
  foliage(parts, [[0, 2.65, 0, 1.3], [0.75, 2.3 + s(3) * 0.3, 0.35, 0.86], [-0.7, 2.4, -0.3, 0.9], [0.1, 3.45, 0.1, 0.78], [-0.2, 2.35, 0.75, 0.68]], FIELD_LEAF, seed + 2, 0.88);
  if (seed % 2) for (let i = 0; i < 9; i++) { const a = i * 2.4 + s(i), r = 1.25 + s(i + 4) * 0.2; parts.push(P(Gx.ico0, 0xd3352f, Math.cos(a) * r, 2.1 + s(i + 9) * 1.1, Math.sin(a) * r, 0, 0, 0, 0.095)); }   // apples
  return merge(parts);
}
function bushGeo(seed = 0) {
  const parts = [];
  foliage(parts, [[0, 0.5, 0, 0.68], [0.48, 0.42, 0.12, 0.52], [-0.5, 0.4, -0.05, 0.52], [0.05, 0.36, 0.42, 0.42]], FIELD_LEAF, seed + 5, 0.86, 5);
  for (let i = 0; i < 14; i++) { const a = hash3(seed, i, 1) * TAU, e = hash3(seed, i, 2) * 1.1, r = 0.72; parts.push(P(Gx.ico0, i % 4 ? 0xd62839 : 0xf0564a, Math.cos(a) * Math.cos(e) * r * 1.15, 0.45 + Math.sin(e) * r * 0.75, Math.sin(a) * Math.cos(e) * r * 0.85, 0, 0, 0, 0.055)); }
  return merge(parts);
}
function rockGeo(big, seed = 0) {
  const s = big ? 1.55 : 1, stone = (c, x, y, z) => { const n = hash3(x, y, z); c.setHex(n < 0.35 ? 0x7d858f : n < 0.75 ? 0x8f979f : 0xa39c92); if (y > (big ? 1.15 : 0.42) && hash3(Math.round(x * 3), 1, Math.round(z * 3)) > 0.35) c.setHex(n > 0.5 ? 0x6aa84f : 0x5a9343); };
  const parts = [P(CLUMP[seed % 3], stone, 0, big ? 0.72 : 0.24, 0, 0, seed * 2, 0, 1.0 * s, (big ? 0.95 : 0.58) * s, 0.86 * s)];
  [[0.85, 0.12, 0.45, 0.24], [-0.8, 0.1, 0.5, 0.18], [-0.95, 0.12, -0.2, 0.22], [0.5, 0.08, 0.8, 0.13]].forEach((q, i) => parts.push(P(TUFT, stone, q[0] * s, q[1], q[2] * s, i, seed + i, 0, q[3] * s, q[3] * 0.75 * s, q[3] * s)));
  for (let i = 0; i < 6; i++) { const a = i * 1.1 + seed; parts.push(P(Gx.cone3, 0x4f9d3a, Math.cos(a) * 0.95 * s, 0.14, Math.sin(a) * 0.82 * s, Math.sin(a) * 0.3, a, -Math.cos(a) * 0.3, 0.05, 0.36, 0.05)); }
  return merge(parts);
}
function fenceGeo() {
  const parts = [];
  for (let i = 0; i <= 6; i++) parts.push(P(Gx.box, 0xa8743f, -HALF - 1 + i * (HALF * 2 + 2) / 6, 0.5, 0, 0, 0, 0, 0.16, 1.1, 0.16));
  parts.push(P(Gx.box, 0xc99a66, 0, 0.45, -0.1, 0, 0, 0, HALF * 2 + 3, 0.12, 0.08), P(Gx.box, 0xc99a66, 0, 0.85, -0.1, 0, 0, 0, HALF * 2 + 3, 0.12, 0.08));
  return merge(parts);
}
function archGeo() {
  const bark = (c, x, y, z) => c.setHex(Math.sin(x * 3.1) > 0.6 ? 0x6b4423 : 0x8a5a33);
  const parts = [cylP(7, bark, 0.3, 0.34, HALF * 2 + 3, 0, 1.47, 0, 0, 0, Math.PI / 2)];
  for (const s of [-1, 1]) {
    parts.push(cylP(7, 0x7a5233, 0.36, 0.42, 1.5, s * (HALF + 1.1), 0.75, 0));
    parts.push(P(Gx.ico0, leafCol(1.6), s * (HALF + 0.6), 1.65, 0.1, 1, 2, 0, 0.75, 0.55, 0.6));
  }
  for (let i = 0; i < 5; i++) parts.push(P(Gx.ico0, leafCol(1.6), -HALF + 1.5 + i * 2.8, 1.62, rand(-0.1, 0.15), i, 1, 0, 0.42, 0.3, 0.38));
  return merge(parts);
}
const sideFenceGeo = () => merge([P(Gx.box, 0x94632f, 0, 0.48, 0, 0, 0.04, 0.02, 0.16, 1.02, 0.16), P(Gx.cone4, 0xb98450, 0, 1.03, 0, 0, Math.PI / 4, 0, 0.13, 0.09, 0.13), P(Gx.box, 0xc08f5b, 0.02, 0.35, -3, 0.004, 0, 0.05, 0.06, 0.13, 6.05), P(Gx.box, 0xcf9f6a, -0.01, 0.74, -3, -0.005, 0, -0.04, 0.06, 0.13, 6.05), ...[0.35, 0.74].map(y => P(Gx.ico0, 0x4a4d52, -0.09, y, 0.0, 0, 0, 0, 0.018))]);
function canGeo(label, band) {
  const can = (c, x, y, z) => { const ay = Math.abs(y); c.setHex(ay > 0.115 ? 0xd9dde3 : ay > 0.1 ? 0xaab1bb : (Math.abs(y) < 0.025 ? band : label)); };
  return merge([
    P(Gx.cyl10, can, 0, 0, 0, 0, 0, 0, 0.2, 0.26, 0.2),
    P(new THREE.TorusGeometry(1, 0.15, 4, 10), 0xb7bec8, 0, 0.13, 0, Math.PI / 2, 0, 0, 0.2, 0.2, 0.2),
    P(Gx.box, 0xc5ccd6, 0, 0.135, -0.06, 0, 0, 0, 0.07, 0.012, 0.09),
    P(Gx.ico0, 0xffffff, 0.15, 0.02, -0.12, 0, 0, 0, 0.035, 0.035, 0.02), P(Gx.cone3, 0xffffff, 0.15, 0.02, -0.06, -Math.PI / 2, 0, 0, 0.025, 0.05, 0.01),
  ], 0.04);
}
function rampGeo() {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(3.4, 0); s.lineTo(3.4, 1.15); s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.6, bevelEnabled: false });
  g.rotateY(Math.PI / 2); g.translate(-1.3, 0, 1.7);
  return merge([P(g, (c, x, y, z) => c.setHex(Math.sin(z * 4.2) > 0.55 ? 0xc79a3a : 0xe9c46a))]);
}
const baleCol = (c, x, y, z) => { const ax = Math.abs(x); c.setHex(ax > 0.62 ? (Math.sin(Math.hypot(y, z) * 25) > 0 ? 0xd4a84a : 0xe9c46a) : (Math.abs(ax - 0.33) < 0.05 ? 0x9c6b2e : 0xe9c46a)); };
const baleGeo = () => merge([P(Gx.cyl8, baleCol, 0, 0, 0, 0, 0, Math.PI / 2, 0.58, 1.3, 0.58)]);
const haystackGeo = () => merge([P(Gx.cyl8, baleCol, 0, 0.55, 0.35, 0, 0, Math.PI / 2, 0.55, 1.3, 0.55), P(Gx.cyl8, baleCol, 0, 0.55, -0.75, 0, 0, Math.PI / 2, 0.55, 1.3, 0.55), P(Gx.cyl8, baleCol, 0, 1.55, -0.2, 0, 0, Math.PI / 2, 0.55, 1.3, 0.55)]);
function sheepGeo() {
  const wool = (c, x, y, z) => c.setHex(hash3(x, y, z) > 0.5 ? 0xf7f1e4 : 0xe6dfcf), curls = [];
  for (let i = 0; i < 34; i++) { const y = 1 - 2 * (i + 0.5) / 34, r = Math.sqrt(1 - y * y), a = i * 2.4; if (y < -0.75) continue; curls.push(P(TUFT, wool, Math.cos(a) * r * 0.44, 0.86 + y * 0.38, Math.sin(a) * r * 0.62, a, y * 3, 0, 0.17)); }
  return merge([...curls,
    P(Gx.ico1, wool, 0, 0.85, 0, 0, 0, 0, 0.5, 0.42, 0.7), P(Gx.ico0, wool, 0, 1.12, 0.2, 1, 0, 0, 0.38), P(Gx.ico0, wool, 0, 1.08, -0.25, 0, 1, 0, 0.36), P(Gx.ico0, wool, 0, 0.82, 0.55, 0, 0, 1, 0.25),
    P(Gx.ico1, 0x2b2b2b, 0, 1.0, -0.72, 0.3, 0, 0, 0.19, 0.22, 0.26),
    P(Gx.cone3, 0x2b2b2b, 0.2, 1.08, -0.62, 0, 0, -1.2, 0.07, 0.2, 0.04), P(Gx.cone3, 0x2b2b2b, -0.2, 1.08, -0.62, 0, 0, 1.2, 0.07, 0.2, 0.04),
    P(Gx.ico0, 0xf7f5ee, 0, 1.2, -0.66, 0, 0, 0, 0.13), P(Gx.ico0, 0xffffff, 0.09, 1.05, -0.92, 0, 0, 0, 0.035), P(Gx.ico0, 0xffffff, -0.09, 1.05, -0.92, 0, 0, 0, 0.035),
  ]);
}
const sheepLegGeo = merge([P(Gx.cyl6, 0x2b2b2b, 0, -0.25, 0, 0, 0, 0, 0.055, 0.5, 0.055)]);
function crateGeo(k) {
  const wood = (c, x, y, z) => { const e = Math.abs(Math.abs(x) - 0.8) < 0.02 || Math.abs(Math.abs(z) - 0.8) < 0.02; const ly = ((y % 1.25) + 1.25) % 1.25; c.setHex(e || ly < 0.04 || ly > 1.21 ? 0x7a4e26 : Math.sin(y * 16) > 0.55 ? 0xa5733f : 0xc28e50); };
  const parts = [];
  for (let i = 0; i < k; i++) {
    parts.push(P(new THREE.BoxGeometry(1.6, 1.25, 1.6, 2, 3, 2), wood, 0, 0.625 + i * 1.25, 0, 0, (i % 2) * 0.12, 0));
    parts.push(P(Gx.box, 0x7a4e26, 0, 0.625 + i * 1.25, 0.81, 0, 0, Math.PI / 4, 0.12, 1.55, 0.03), P(Gx.box, 0x7a4e26, 0, 0.625 + i * 1.25, 0.81, 0, 0, -Math.PI / 4, 0.12, 1.55, 0.03));
  }
  return merge(parts, 0.07);
}
function kickerGeo() {
  const L = 5, H = 1.7, sh = new THREE.Shape(); sh.moveTo(0, 0);
  for (let i = 1; i <= 8; i++) { const u = i / 8; sh.lineTo(u * L, H * Math.pow(u, 1.6)); }
  sh.lineTo(L, 0); sh.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: false });
  g.rotateY(Math.PI / 2); g.translate(-1.3, 0, L / 2);
  const col = (c, x, y, z) => { const u = clamp((L / 2 - z) / L, 0, 1); c.setHex(y > H * Math.pow(u, 1.6) - 0.12 ? (hash3(x, y, z) > 0.5 ? 0x7cc451 : 0x6db546) : 0xa27b4c); };
  return merge([P(g, col)], 0.08);
}
function logPlatGeo() {
  const bark = (c, x, y, z) => c.setHex(Math.abs(z) > 3.45 ? 0xd4a373 : Math.sin(Math.atan2(y - 0.5, x) * 7 + z) > 0.4 ? 0x6b4423 : 0x8a5a33);
  return merge([P(new THREE.CylinderGeometry(0.55, 0.6, 7, 9, 4), bark, 0, 0.5, 0, Math.PI / 2, 0, 0), P(Gx.cyl6, 0x6b4423, 0.45, 0.75, 1.2, 0, 0, -0.9, 0.1, 0.6, 0.1), P(Gx.ico0, leafCol(1), 0.75, 1.0, 1.2, 0, 0, 0, 0.3), P(Gx.ico0, 0x6aa84f, -0.1, 1.04, -1.5, 0, 0, 0, 0.35, 0.06, 0.6)], 0.06);
}
function shelfGeo() {
  const rock = (c, x, y, z) => c.setHex(y > 1.38 ? (hash3(x, y, z) > 0.4 ? 0x6aa84f : 0x5d9a43) : hash3(x, y, z) > 0.5 ? 0x8a929c : 0x7b848f);
  const g = new THREE.CylinderGeometry(1, 1.15, 1, 7, 2);
  const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) { if (pp.getY(i) < 0.49) { pp.setX(i, pp.getX(i) * (0.9 + hash3(i, 1, 2) * 0.2)); pp.setZ(i, pp.getZ(i) * (0.9 + hash3(i, 2, 1) * 0.2)); } }
  return merge([P(g, rock, 0, 0.72, 0, 0, 0.3, 0, 1.3, 1.45, 1.95)], 0.08);
}
const GEO = {
  tree: [0, 1, 2, 3].map(treeGeo), bush: [0, 1, 2].map(bushGeo), rock: [0, 1, 2].map(s => rockGeo(false, s)), boulder: [0, 1].map(s => rockGeo(true, s)),
  fence: fenceGeo(), arch: archGeo(), can: [canGeo(0x2f6fd0, 0xffd166), canGeo(0xd62839, 0xffffff), canGeo(0x2bb673, 0xffffff)], ramp: rampGeo2(),
  bale: baleGeo2(), haystack: haystackGeo2(), sheep: sheepGeo(), sideFence: sideFenceGeo(),
  crate1: crateGeo2(1), crate2: crateGeo2(2), crate3: crateGeo2(3), kicker: kickerGeo(), logplat: logPlatGeo(), shelf: shelfGeo(),
};

//#include props.js
//#include world.js
// dust kicked up by paws, slides and tumbles
const DUST_N = 500;
const dust = { pos: new Float32Array(DUST_N * 3).fill(-999), vel: new Float32Array(DUST_N * 3), life: new Float32Array(DUST_N), idx: 0, alive: 0 };
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dust.pos, 3));
dustGeo.attributes.position.setUsage(THREE.DynamicDrawUsage);
const dustPts = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.2, map: dotTex, transparent: true, depthWrite: false, color: 0xf3ecd0, opacity: 0.85 }));
dustPts.frustumCulled = false; scene.add(dustPts);
function emitDust(n, x, y, z, power = 1) {
  for (let i = 0; i < n; i++) {
    const j = dust.idx++ % DUST_N, k = j * 3;
    dust.pos[k] = x + rand(-0.15, 0.15); dust.pos[k + 1] = y + 0.05; dust.pos[k + 2] = z + rand(-0.1, 0.1);
    dust.vel[k] = rand(-1, 1) * power; dust.vel[k + 1] = rand(0.6, 2.0) * power; dust.vel[k + 2] = rand(0.5, 2.5);
    dust.life[j] = rand(0.3, 0.6);
  }
  dust.alive = 1;
}
function updateDust(dt, dz) {
  if (!dust.alive) return;
  let any = 0;
  for (let i = 0; i < DUST_N; i++) {
    if (dust.life[i] <= 0) continue;
    const k = i * 3; dust.life[i] -= dt;
    if (dust.life[i] <= 0) { dust.pos[k + 1] = -999; continue; }
    any = 1; dust.vel[k + 1] -= 6 * dt;
    dust.pos[k] += dust.vel[k] * dt; dust.pos[k + 1] += dust.vel[k + 1] * dt; dust.pos[k + 2] += dust.vel[k + 2] * dt + dz;
  }
  dust.alive = any; dustGeo.attributes.position.needsUpdate = true;
}

// =====================================================================
//  SAM — all-tan faceted low-poly cat, skinned so he bends as one piece
// =====================================================================
const SCALE = 1.35;
const HFEM = 0.25, HTIB = 0.265, HMET = 0.125;   // hind bones: femur, tibia, metatarsus
const player = new THREE.Group(), rig = new THREE.Group();
player.add(rig); scene.add(player);
let cat = null;
const TAN = [0xe2b877, 0xe6be80, 0xdeb271], TAN_D = 0xcd9c5c, SAM_W = [0xf1ede6, 0xe9e4dc, 0xf6f3ee];
// regions: torso/fore/hind/tail/paw get (x,y,z) in their own loft space; head parts in head space.
// m = how white this facet is (0..1), dk = darken toward the back stripe
function samColor(region, c, x, y, z, m = 0, dk = 0) {
  if (region === 'nose') return c.setHex(0xe07a8a);
  if (region === 'earIn') return c.setHex(0xd2c9cf);
  const k = hash3(x * 3.1 + 1, y * 3.7, z * 2.9);
  if (region === 'muzzle') m = 1;
  if (m > 0.5) return c.setHex(SAM_W[k < 0.33 ? 0 : k < 0.66 ? 1 : 2]);
  c.setHex(TAN[k < 0.33 ? 0 : k < 0.66 ? 1 : 2]);
  if (dk > 0) c.lerp(_tmpC.setHex(TAN_D), dk);
  if (region === 'paw') c.lerp(_tmpC.setHex(0xe8c088), 0.2);
  return c;
}
function loft(st, sides, skinFn, jit = 0.05, seed = 7) {
  const n = st.length, pos = [], si = [], sw = [], idx = [];
  let rs = seed * 9301 + 49297; const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  const pushV = (x, y, z) => { const s = skinFn(z); pos.push(x, y, z); si.push(s[0], s[1], 0, 0); sw.push(s[2], s[3], 0, 0); };
  for (let i = 0; i < n; i++) {
    const [z, cx, cy, rx, ry] = st[i];
    for (let j = 0; j < sides; j++) { const a = j / sides * TAU + Math.PI / 2, k = 1 + (rnd() - 0.5) * jit * 2; pushV(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, z); }
  }
  const c0 = pos.length / 3; pushV(st[0][1], st[0][2], st[0][0]);
  const c1 = c0 + 1; pushV(st[n - 1][1], st[n - 1][2], st[n - 1][0]);
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + (j + 1) % sides, c = (i + 1) * sides + j, d = (i + 1) * sides + (j + 1) % sides;
    idx.push(a, b, c, b, d, c);
  }
  for (let j = 0; j < sides; j++) { idx.push(c0, (j + 1) % sides, j); idx.push(c1, (n - 1) * sides + j, (n - 1) * sides + (j + 1) % sides); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  return g;
}
const sstep = t => t * t * (3 - 2 * t);
const chainSkin = (joints, blend) => s => {
  let k = 0; while (k < joints.length - 1 && s >= joints[k + 1]) k++;
  if (k > 0 && s < joints[k] + blend) { const t = sstep(0.5 + 0.5 * (s - joints[k]) / blend); return [k - 1, k, 1 - t, t]; }
  if (k < joints.length - 1 && s > joints[k + 1] - blend) { const t = sstep(0.5 - 0.5 * (joints[k + 1] - s) / blend); return [k, k + 1, 1 - t, t]; }
  return [k, 0, 1, 0];
};
function skinnedPart(geo, paint, parent, px, py, pz, rotX) {
  const g = geo.toNonIndexed();
  const col = new Float32Array(g.attributes.position.count * 3);
  paintInto(col, g.attributes.position.array, 0, g.attributes.position.count, paint, 0.06);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (rotX) g.rotateX(rotX);
  g.computeVertexNormals();
  const m = new THREE.SkinnedMesh(g, matSam);
  m.position.set(px, py, pz); m.castShadow = true; m.frustumCulled = false;
  parent.add(m); return m;
}
const bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); return b; };

function buildCat() {
  BAKE.on = BAKE.bevel = false;
  const paint = (region, side = 0) => (c, x, y, z) => {
    let m = 0, dk = 0;
    if (region === 'torso') {   // white throat, bib and belly; slightly darker along the spine
      const [cy, rx, ry] = tAt(z), u = (y - cy) / ry;
      if (z < -0.22) m = u < -0.1 && Math.abs(x) < rx * (z < -0.4 ? 0.72 : 0.58) ? 1 : 0;          // throat + a bib that narrows down the chest
      else if (z < 0.36) m = u < -0.55 ? 1 : 0;                                   // belly
      dk = u > 0.55 ? 0.5 : 0;
    } else if (region === 'fore' || region === 'hind') {
      // a clean white stripe down the inside of each leg: pick whole facet columns by angle, so quads never split into a sawtooth
      const a = Math.atan2(y, x * side), d = Math.abs(Math.abs(a) - Math.PI);   // 0 = straight toward the body's midline
      m = d < 0.87 && (region === 'fore' || z < 0.34) ? 1 : 0;
    } else if (region === 'tail') dk = y > 0.02 ? 0.45 : 0;
    else if (region === 'head') { m = ((y < -0.02 && z < -0.09) || (y < -0.075 && z < 0.0)) && Math.abs(x) < 0.078 ? 1 : 0; dk = y > 0.1 && z > -0.05 ? 0.35 : 0; }
    return samColor(region, c, x, y, z, m, dk);
  };
  const S = new THREE.Group(); S.scale.setScalar(SCALE); rig.add(S);
  const body = new THREE.Group(); body.position.y = 0.6; S.add(body);
  const hips = bone(body, 0, 0, 0.22), lumbar = bone(hips, 0, 0.07, -0.11), mid = bone(lumbar, 0, 0, -0.11), thor = bone(mid, 0, -0.03, -0.105), chest = bone(thor, 0, -0.03, -0.105), neck = bone(chest, 0, 0.14, -0.17);
  const TST = [[-0.57, 0, 0.37, 0.085, 0.085], [-0.5, 0, 0.27, 0.122, 0.128], [-0.44, 0, 0.15, 0.148, 0.178], [-0.36, 0, 0.035, 0.17, 0.228],
    [-0.25, 0, -0.02, 0.18, 0.243], [-0.18, 0, -0.025, 0.176, 0.234], [-0.12, 0, -0.022, 0.17, 0.22], [-0.06, 0, -0.012, 0.16, 0.202], [0, 0, -0.003, 0.152, 0.186],
    [0.06, 0, 0.002, 0.154, 0.186], [0.12, 0, 0.007, 0.161, 0.193], [0.18, 0, 0.014, 0.17, 0.203], [0.24, 0, 0.02, 0.178, 0.212], [0.3, 0, 0.026, 0.177, 0.21], [0.36, 0, 0.03, 0.17, 0.198], [0.45, 0, 0.04, 0.136, 0.15], [0.51, 0, 0.04, 0.064, 0.07]];
  const FST = [[-0.1, 0, 0.0, 0.082, 0.118], [0.02, 0, 0.01, 0.094, 0.122], [0.1, 0, 0.015, 0.082, 0.1], [0.17, 0, 0.012, 0.067, 0.08], [0.23, 0, 0.006, 0.058, 0.065], [0.29, 0, 0, 0.053, 0.058], [0.35, 0, 0, 0.049, 0.052], [0.42, 0, 0, 0.045, 0.048], [0.47, 0, 0, 0.043, 0.046], [0.5, 0, 0, 0.025, 0.025]];
  // hind leg, by real anatomy (rest = straight down the bones: femur 0–.23, tibia .23–.46, metatarsus .46–.57):
  // broad flat thigh (hamstrings behind, quads in front at the stifle), calf bulging behind the tibia,
  // tapering to the Achilles tendon, a heel point at the hock, then a slim, straight metatarsus
  const HST = [[-0.13, 0, 0.03, 0.045, 0.09], [-0.06, 0, 0.022, 0.078, 0.15], [0.02, 0, 0.012, 0.092, 0.178], [0.09, 0, 0.0, 0.088, 0.162], [0.15, 0, -0.012, 0.075, 0.122], [0.2, 0, -0.016, 0.062, 0.088], [0.24, 0, -0.008, 0.052, 0.066],
    [0.28, 0, 0.014, 0.05, 0.07], [0.32, 0, 0.018, 0.047, 0.064], [0.37, 0, 0.012, 0.04, 0.051], [0.42, 0, 0.006, 0.034, 0.042], [0.455, 0, 0.012, 0.034, 0.046], [0.475, 0, 0.022, 0.032, 0.046],
    [0.5, 0, 0.002, 0.033, 0.038], [0.54, 0, 0, 0.032, 0.036], [0.575, 0, 0, 0.033, 0.037], [0.6, 0, 0, 0.018, 0.018]];
  for (const r of HST) if (r[0] > 0.2) { r[3] *= 1.14; r[4] *= 1.12; }   // a touch more substance below the stifle
  for (const r of HST) { const z = r[0]; r[0] = z < 0.23 ? z * HFEM / 0.23 : z < 0.46 ? HFEM + (z - 0.23) * HTIB / 0.23 : HFEM + HTIB + (z - 0.46) * HMET / 0.11; }
  // reference proportions: a chunkier cat — thick legs, deeper chest and thicker neck
  for (const r of TST) if (r[0] > -0.2 && r[0] < 0.42) { r[3] = Math.max(r[3], 0.166); r[4] = Math.max(r[4], 0.21); }   // a gentle waist, not a wasp waist
  for (const r of TST) { const front = r[0] < -0.1 ? 1 : 0, mid = r[0] > -0.45 && r[0] < 0.42 ? 1 : 0; r[3] *= 1.1 + 0.04 * front; r[4] *= 1.1 + 0.08 * front; r[2] -= 0.03 * mid; r[4] += 0.02 * mid; if (r[0] < -0.4) { r[3] *= 1.24; r[4] *= 1.14; } }
  for (const r of FST) { const k = r[0] < 0.12 ? 1.26 : 1.3 + (r[0] - 0.12) * 0.7; r[3] *= k; r[4] *= k; }   // lean legs, lower leg tapers only a little
  const tAt = z => { let i = 0; while (i < TST.length - 2 && TST[i + 1][0] < z) i++; const a = TST[i], b = TST[i + 1], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return [lerp(a[2], b[2], t), lerp(a[3], b[3], t), lerp(a[4], b[4], t)]; };
  const legs = [], parts = [], allBones = [hips, lumbar, mid, thor, chest, neck];
  const xfOf = (parent, x, y, z, rotX) => { S.updateMatrixWorld(true); const m = new THREE.Matrix4().copy(body.matrixWorld).invert().multiply(parent.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(x, y, z)); if (rotX) m.multiply(new THREE.Matrix4().makeRotationX(rotX)); return m; };
  // paw: a compact pad with four separate toes fanned along the front (the gaps read as the toe lines); hind paws narrower and longer
  const pawGeo = front => { const kx = front ? 1 : 0.9, kz = front ? 1 : 1.06, IC = new THREE.IcosahedronGeometry(1, 1);
    return smoothNormals(merge([
      P(IC, paint('paw'), 0, -0.034, -0.036 * kz, 0, 0, 0, 0.05 * kx, 0.036, 0.058 * kz),
      ...[[-1.5, 0.011], [-0.5, 0], [0.5, 0], [1.5, 0.011]].map(([k, dz]) => P(IC, paint('paw'), k * 0.0235 * kx, -0.046, (-0.084 + dz) * kz, 0, 0, 0, 0.0158 * kx, 0.019, 0.022)),
    ], 0.02)); };
  // belly-skin bone: the loose skin under the loin swings and sags on its own springs
  const bellyB = bone(lumbar, 0, -0.1, 0.02); bellyB.userData.tip = new V3(0, -0.06, 0); bellyB.userData.side = true; allBones.push(bellyB);
  // head bone (skin of the upper neck follows the head; the head's meshes ride on it)
  const headB = bone(neck, 0, 0.165, -0.1); headB.userData.tip = new V3(0, 0.08, -0.16); headB.userData.side = true; allBones.push(headB);
  const scs = [], hps = [];
  for (const side of [-1, 1]) {
    // scapula: pivots high on the ribcage; the shoulder joint hangs 0.14 below it, so the blade swinging carries the whole leg
    const sc = bone(chest, side * 0.105, 0.06, -0.02), sh = bone(sc, side * 0.005, -0.14, -0.03), el = bone(sh, 0, -0.26, 0), wr = bone(el, 0, -0.22, 0);
    const paw = bone(wr, 0, 0, 0); paw.userData.tip = new V3(0, -0.04, -0.1);
    sc.userData.side = true; scs.push(sc); allBones.push(sc, sh, el, wr, paw);
    parts.push({ geo: loftSmooth(FST, 8, 1, 0.03, 11 + side), paint: paint('fore', side), xf: xfOf(chest, side * 0.11, -0.08, -0.05, Math.PI / 2), cand: [chest, thor, sc, sh, el, wr], aff: [0.35, 0.15, 0.8, 1, 1, 1], id: 'f' + side });
    parts.push({ geo: pawGeo(true), paint: paint('paw'), xf: xfOf(wr, 0, 0, 0), cand: [wr, paw], aff: [0.25, 1], id: 'pf' + side });
    sh.rotation.order = 'ZXY';
    legs.push({ front: true, side, sc, scBase: sc.position.clone(), td: side < 0 ? 0.10 : 0.18, j: [sh, el, wr], paw, prevP: 0, out: [0, 0, 0, 0], fk: [0, 0, 0, 0], base: sh.position.clone(), stretch: 0, amp: 1, ampT: 1, jit: 0, jitT: 0, lw: 0, locked: false, released: false, lx: 0, lz: 0, p: 0, touch: false, dst: 0.28, dstS: 0.28, pa0: -0.1, peel: null, kc: 0, c: [0, 0, 0, 0, 0], cV: [0, 0, 0, 0, 0], cT: [0, 0, 0, 0, 0] });
  }
  for (const side of [-1, 1]) {
    const hp = bone(hips, side * 0.11, -0.06, 0.05), kn = bone(hp, 0, -HFEM, 0), hk = bone(kn, 0, -HTIB, 0), to = bone(hk, 0, -HMET, 0);   // hind limb longer than the fore, as in a real cat
    const paw = bone(to, 0, 0, 0); paw.userData.tip = new V3(0, -0.04, -0.1);
    hp.userData.side = true; hps.push(hp); allBones.push(hp, kn, hk, to, paw);
    parts.push({ geo: loftSmooth(HST, 10, 2, 0.02, 21 + side), paint: paint('hind', side), xf: xfOf(hips, side * 0.11, -0.06, 0.05, Math.PI / 2), cand: [hips, lumbar, hp, kn, hk, to], aff: [0.35, 0.1, 1, 1, 1, 1], id: 'h' + side });
    parts.push({ geo: pawGeo(false), paint: paint('paw'), xf: xfOf(to, 0, 0, 0), cand: [to, paw], aff: [0.25, 1], id: 'ph' + side });
    hp.rotation.order = 'ZXY';
    legs.push({ front: false, side, td: side < 0 ? 0.46 : 0.53, j: [hp, kn, hk, to], paw, prevP: 0, out: [0, 0, 0, 0], fk: [0, 0, 0, 0], base: hp.position.clone(), stretch: 0, amp: 1, ampT: 1, jit: 0, jitT: 0, lw: 0, locked: false, released: false, lx: 0, lz: 0, p: 0, touch: false, dst: 0.28, dstS: 0.28, pa0: -0.1, peel: null, kc: 0, c: [0, 0, 0, 0, 0], cV: [0, 0, 0, 0, 0], cT: [0, 0, 0, 0, 0] });
  }
  const tail = []; let tp = hips;
  for (let i = 0; i < 9; i++) { const b = bone(tp, 0, i === 0 ? 0.1 : 0, i === 0 ? 0.24 : 0.085); if (i === 0) b.userData.side = true; tail.push(b); tp = b; }
  tail[8].userData.tip = new V3(0, 0, 0.09); allBones.push(...tail);
  const TLST = []; for (let s = -0.06; s <= 0.77; s += 0.03) { const r = lerp(0.07, 0.04, clamp(s / 0.76, 0, 1)); TLST.push([s, 0, 0, r, r]); }
  TLST.push([0.8, 0, 0, 0.022, 0.022]);
  // torso + neck: spine bones, plus the shoulder blades and hip joints near the leg roots, plus the belly-skin bone
  parts.push({ geo: loftSmooth(TST, 12, 1, 0.035, 3), paint: paint('torso'), xf: xfOf(body, 0, 0, 0), cand: [hips, lumbar, mid, thor, chest, neck, headB, scs[0], scs[1], hps[0], hps[1]], aff: [1, 1, 1, 1, 1, 1, 0.7, 0.45, 0.45, 0.4, 0.4], id: 't' });
  parts.push({ geo: loftSmooth(TLST, 7, 1, 0.03, 31), paint: paint('tail'), xf: xfOf(hips, 0, 0.1, 0.24), cand: [hips, ...tail], aff: [0.4, 1, 1, 1, 1, 1, 1, 1, 1, 1], id: 'tl' });
  S.updateMatrixWorld(true);
  const bodyGeo = buildBodyMesh(body, parts, allBones, (v, pt, w, bones) => {
    if (pt.id !== 't') return;   // belly skin: the soft underside of the loin
    const k = smooth(-0.06, -0.16, v.y) * smooth(-0.2, -0.05, v.z) * smooth(0.28, 0.12, v.z);
    if (k > 0) { let s = 0; for (const x of w.values()) s += x; w.set(bones.indexOf(bellyB), s * k * 1.4); }
  });
  // corrective & muscle shapes, in rest space
  const bp = b => bodyGeo.userData.bpos.get(b), down = new V3(0, -1, 0), back = new V3(0, 0, 1), fwd = new V3(0, 0, -1), SH = {};
  for (const L of legs) {
    const id = (L.front ? 'f' : 'h') + L.side, j = L.j, mk = (c, w, amt, pref) => addShape(bodyGeo, { part: id, c, axis: down, w, amt, pref });
    if (L.front) SH[id] = { elbow: mk(bp(j[1]), 0.06, 0.28, back), wrist: mk(bp(j[2]), 0.045, 0.22, back), triceps: mk(bp(j[0]).clone().lerp(bp(j[1]), 0.45).add(new V3(0, 0, 0.02)), 0.075, 0.2, back), shoulder: mk(bp(j[0]), 0.06, 0.16, fwd) };
    else SH[id] = { knee: mk(bp(j[1]), 0.06, 0.28, fwd), hock: mk(bp(j[2]), 0.05, 0.3, back), thigh: mk(bp(j[0]).clone().lerp(bp(j[1]), 0.4), 0.08, 0.17, null), calf: mk(bp(j[1]).clone().lerp(bp(j[2]), 0.35), 0.06, 0.26, back), hip: mk(bp(j[0]), 0.07, 0.18, fwd) };
    L.shapes = SH[id];
  }
  const bodyMesh = new THREE.SkinnedMesh(bodyGeo, matSamSmooth);
  bodyMesh.castShadow = true; bodyMesh.frustumCulled = false; body.add(bodyMesh);
  bodyMesh.updateMorphTargets();
  S.updateMatrixWorld(true);
  bodyMesh.bind(new THREE.Skeleton(allBones));
  // head: rounder and bigger, big ears, black almond eyes (as in the reference)
  const head = new THREE.Group(); head.scale.setScalar(1.28); headB.add(head);
  const IC2 = new THREE.IcosahedronGeometry(1, 1);
  head.add(Object.assign(new THREE.Mesh(smoothNormals(merge([
    P(IC2, paint('head'), 0, 0.005, 0, 0, 0, 0, 0.172, 0.158, 0.168),
    P(IC2, paint('head'), 0, 0.06, 0.02, 0, 0.3, 0, 0.15, 0.11, 0.14),
    P(IC2, paint('head'), 0.083, -0.04, -0.035, 0, 0, 0.3, 0.085, 0.07, 0.078), P(IC2, paint('head'), -0.083, -0.04, -0.035, 0, 0, -0.3, 0.085, 0.07, 0.078),
    P(IC2, paint('muzzle'), 0, -0.062, -0.122, 0, 0, 0, 0.07, 0.05, 0.062),
    P(IC2, paint('muzzle'), 0, -0.1, -0.104, 0, 0, 0, 0.045, 0.03, 0.038),
    P(Gx.cone3, paint('nose'), 0, -0.036, -0.184, Math.PI / 2 + 0.35, Math.PI, 0, 0.022, 0.014, 0.012),
  ], 0.03)), matSamSmooth), { castShadow: true }));
  const ears = [];
  for (const side of [-1, 1]) {
    const eg = new THREE.Group(); eg.position.set(side * 0.105, 0.1, 0.02); eg.rotation.z = -side * 0.42; head.add(eg);
    eg.add(Object.assign(new THREE.Mesh(merge([P(Gx.cone3, paint('ear'), 0, 0.075, 0, 0, 0, 0, 0.118, 0.165, 0.07), P(Gx.cone3, paint('earIn'), 0, 0.062, -0.026, 0, 0, 0, 0.086, 0.122, 0.038)], 0.04), matSam), { castShadow: true }));
    ears.push(eg);
  }
  const eyes = [];
  const eyeGeo = merge([P(Gx.ico1, 0x15151b, 0, 0, 0, 0, 0, 0, 0.052, 0.029, 0.006), P(Gx.ico0, 0xffffff, 0.014, 0.009, -0.006, 0, 0, 0, 0.0055)], 0.0);
  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(eyeGeo, matSam);
    e.position.set(side * 0.06, 0.028, -0.141); e.rotation.set(0, side * 0.26, side * 0.32); head.add(e); eyes.push(e);
  }
  const whiskers = [], whMat = new THREE.LineBasicMaterial({ color: 0xfff6e6, transparent: true, opacity: 0.7 });
  for (const side of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(side * 0.055, -0.06, -0.17); head.add(g);
    const wv = []; for (const k of [-1, 0, 1]) wv.push(0, 0, 0, side * 0.165, 0.01 + k * 0.025, 0.03 + k * 0.01);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wv, 3));
    g.add(new THREE.LineSegments(wg, whMat)); g.visible = false; whiskers.push(g);
  }
  const belly = bellyB;

  const stars = new THREE.Group();
  const starGeo = merge([P(new THREE.OctahedronGeometry(1, 0), 0xffd23f, 0, 0, 0, 0, 0, 0, 0.09)]);
  for (let i = 0; i < 4; i++) stars.add(new THREE.Mesh(starGeo, matFlat));
  stars.visible = false; scene.add(stars);
  cat = { S, body, bodyMesh, headB, whiskers, belly, hips, lumbar, mid, thor, chest, neck, neckBase: neck.position.clone(), head, ears, eyes, legs, tail, stars, acc: [] };
  BAKE.on = BAKE.bevel = true;
  buildAccessories();
}

// ---------------- accessories ----------------
const flame = new THREE.MeshBasicMaterial({ color: 0xffa31a, transparent: true, opacity: 0.9 });
const flameIn = new THREE.MeshBasicMaterial({ color: 0xfff1a8 });
const NECK_TILT = 1.02;                   // collar plane follows the neck's slope
const NECK_POS = [0, 0.065, -0.06], NECK_R = 0.152;
const ACC = {
  // hats (head space; cranium top ≈ y .155)
  party() { const st = (c, x, y) => c.setHex(Math.sin(y * 70) > 0 ? 0xff4d8d : 0x4cc9f0); const m = new THREE.Mesh(merge([P(Gx.cone8, st, 0, 0.13, 0, 0, 0, 0, 0.078, 0.26, 0.078), P(Gx.ico1, 0xffe14d, 0, 0.27, 0, 0, 0, 0, 0.038)]), matFlat); m.position.set(0, 0.125, -0.01); m.rotation.set(-0.15, 0, -0.1); return { node: m, at: 'head' }; },
  beanie() { const st = (c, x, y) => c.setHex(Math.sin(y * 55) > 0.2 ? 0xe63946 : 0xfaf3ea); const dome = new THREE.SphereGeometry(1, 8, 4, 0, TAU, 0, Math.PI / 2); const m = new THREE.Mesh(merge([P(dome, st, 0, 0, 0, 0, 0, 0, 0.178, 0.165, 0.176), P(Gx.cyl8, 0xfaf3ea, 0, 0.016, 0, 0, 0, 0, 0.182, 0.05, 0.182), P(Gx.ico1, 0xfaf3ea, 0, 0.18, 0, 0, 0, 0, 0.05)]), matFlat); m.position.set(0, 0.05, 0.01); m.rotation.x = -0.12; return { node: m, at: 'head' }; },
  tophat() { const m = new THREE.Mesh(merge([cylP(10, 0x1d1d22, 0.15, 0.15, 0.014, 0, 0, 0), cylP(10, 0x1d1d22, 0.085, 0.09, 0.18, 0, 0.095, 0), cylP(10, 0xc1121f, 0.093, 0.093, 0.035, 0, 0.03, 0)]), matFlat); m.position.set(0, 0.15, 0.02); m.rotation.set(-0.15, 0, 0.08); return { node: m, at: 'head' }; },
  cowboy() { const brim = new THREE.CylinderGeometry(0.23, 0.23, 0.014, 14, 1); const p = brim.attributes.position; for (let i = 0; i < p.count; i++) { const ax = Math.abs(p.getX(i)); if (ax > 0.11) p.setY(i, p.getY(i) + (ax - 0.11) * 0.7); } const m = new THREE.Mesh(merge([P(brim, 0x9a6634), cylP(8, 0x8b5a2b, 0.085, 0.108, 0.125, 0, 0.066, 0), cylP(8, 0x3b2412, 0.11, 0.11, 0.028, 0, 0.02, 0)]), matFlat); m.position.set(0, 0.145, 0.02); m.rotation.x = -0.1; return { node: m, at: 'head' }; },
  crown() { const parts = [cylP(8, 0xffc93c, 0.108, 0.097, 0.068, 0, 0.034, 0)]; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; parts.push(P(Gx.cone4, 0xffd95a, Math.cos(a) * 0.1, 0.097, Math.sin(a) * 0.1, 0, 0, 0, 0.025, 0.068, 0.025), P(Gx.ico0, i % 2 ? 0xe63946 : 0x3a86ff, Math.cos(a) * 0.107, 0.034, Math.sin(a) * 0.107, 0, 0, 0, 0.016)); } const m = new THREE.Mesh(merge(parts), matFlat); m.position.set(0, 0.13, 0.01); m.rotation.z = 0.12; return { node: m, at: 'head' }; },
  flowers() { const parts = [P(new THREE.TorusGeometry(1, 0.1, 5, 16), 0x52b788, 0, 0, 0, Math.PI / 2, 0, 0, 0.15, 0.15, 0.15)]; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; parts.push(P(Gx.ico1, [0xff8fab, 0xfff176, 0xffffff, 0xc77dff][i % 4], Math.cos(a) * 0.15, 0.01, Math.sin(a) * 0.15, 0, 0, 0, 0.034), P(Gx.ico0, 0xffc93c, Math.cos(a) * 0.155, 0.03, Math.sin(a) * 0.155, 0, 0, 0, 0.012)); } const m = new THREE.Mesh(merge(parts), matFlat); m.position.set(0, 0.125, 0.0); m.rotation.set(-0.18, 0, 0.06); return { node: m, at: 'head' }; },
  viking() { const dome = new THREE.SphereGeometry(1, 8, 4, 0, TAU, 0, Math.PI / 2); const parts = [P(dome, (c, x, y, z) => c.setHex(Math.abs(x) < 0.12 ? 0x8d99ae : 0xa9b4c2), 0, 0, 0, 0, 0, 0, 0.17, 0.15, 0.17), P(Gx.cyl8, 0x7a4a12, 0, 0.012, 0, 0, 0, 0, 0.176, 0.04, 0.176)]; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) parts.push(P(Gx.cone8, 0xf4ead2, s * (0.17 + k * 0.035), 0.06 + k * 0.05, 0, 0, 0, -s * (1.1 - k * 0.35), 0.035 - k * 0.008, 0.08, 0.035 - k * 0.008)); const m = new THREE.Mesh(merge(parts), matFlat); m.position.set(0, 0.06, 0.01); m.rotation.x = -0.1; return { node: m, at: 'head' }; },
  gradcap() { const m = new THREE.Mesh(merge([cylP(8, 0x1d1d22, 0.12, 0.13, 0.08, 0, 0.04, 0), P(Gx.box, 0x1d1d22, 0, 0.09, 0, 0, Math.PI / 4, 0, 0.32, 0.02, 0.32), P(Gx.ico0, 0xffc93c, 0, 0.105, 0, 0, 0, 0, 0.02), cylP(4, 0xffc93c, 0.006, 0.006, 0.14, 0.13, 0.03, 0.0), P(Gx.cone4, 0xffc93c, 0.13, -0.05, 0, Math.PI, 0, 0, 0.02, 0.05, 0.02)]), matFlat); m.position.set(0, 0.135, 0.01); m.rotation.set(-0.15, 0.2, 0.05); return { node: m, at: 'head' }; },
  // back items (mid/chest bone space; back top ≈ y .25)
  backpack() { const m = new THREE.Mesh(merge([P(Gx.box, 0x3a86ff, 0, 0, 0, 0, 0, 0, 0.22, 0.14, 0.24), P(Gx.box, 0x2364c7, 0, 0.075, -0.045, 0, 0, 0, 0.225, 0.05, 0.14), P(Gx.box, 0xffd166, 0, -0.01, 0.125, 0, 0, 0, 0.13, 0.085, 0.03), P(Gx.box, 0x1d3557, 0.114, -0.03, 0, 0, 0, 0, 0.012, 0.18, 0.04), P(Gx.box, 0x1d3557, -0.114, -0.03, 0, 0, 0, 0, 0.012, 0.18, 0.04)]), matFlat); m.position.set(0, 0.175, 0.03); return { node: m, at: 'mid' }; },
  cape() {
    const WS = 6, LS = 10, g = new THREE.PlaneGeometry(1, 1, WS, LS);
    const col = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color();
    for (let i = 0; i < g.attributes.position.count; i++) { const u = (i % (WS + 1)) / WS, v = Math.floor(i / (WS + 1)) / LS; c.setHex(u < 0.08 || u > 0.92 || v > 0.92 ? 0xffc93c : 0xd62828); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, matFlat2); m.position.set(0, 0.235, -0.07); m.frustumCulled = false;
    const pos = g.attributes.position;
    return { node: m, at: 'chest', update(o) {
      const st = clamp(o.speed / 28, 0, 1) * (1 - o.idle), t = animTime;
      for (let i = 0; i < pos.count; i++) {
        const u = (i % (WS + 1)) / WS, v = Math.floor(i / (WS + 1)) / LS, du = Math.abs(u - 0.5) * 2;
        let y = 0.02 - v * 0.05 * (1 - st) - du * du * (0.17 * (1 - st * 0.6)) * Math.min(1, v * 3 + 0.3);
        y += v * v * (0.05 + 0.07 * st) * Math.sin(t * (5 + 11 * st) - v * 7 + u * 1.6) + v * v * 0.1 * st + v * o.air * 0.14 + v * o.dive * 0.25;
        pos.setXYZ(i, (u - 0.5) * (0.4 + v * 0.16) * (1 - du * 0.1), y, v * 0.7 * (1 - 0.06 * st));
      }
      pos.needsUpdate = true;
    } };
  },
  wings() {
    const sh = new THREE.Shape([[0, 0], [0.05, 0.16], [0.18, 0.32], [0.36, 0.4], [0.5, 0.37], [0.43, 0.27], [0.5, 0.2], [0.39, 0.14], [0.43, 0.06], [0.28, 0.03]].map(p => new THREE.Vector2(p[0], p[1])));
    const geo = merge([P(new THREE.ShapeGeometry(sh), (c, x, y) => c.setHex(0xffffff).lerp(_tmpC.setHex(0xc8b6ff), clamp(Math.hypot(x, y) / 0.55, 0, 1)))]);
    const root = new THREE.Group(); root.position.set(0, 0.225, 0.02);
    const wm = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, transparent: true, opacity: 0.9, emissive: 0x9988bb, emissiveIntensity: 0.55 });
    const flaps = [];
    for (const side of [-1, 1]) { const f = new THREE.Group(); f.position.x = side * 0.07; root.add(f); const m = new THREE.Mesh(geo, wm); m.rotation.x = 0.55; m.scale.set(side * 1.15, 1.15, 1.15); f.add(m); flaps.push([f, side]); }
    return { node: root, at: 'chest', update(o) { const fl = 0.25 + (o.air > 0.3 ? (o.float > 0.5 ? 0.6 + 0.1 * Math.sin(animTime * 6) : 0.45 * Math.sin(animTime * 22)) : o.idle > 0.5 ? 0.12 * Math.sin(animTime * 3) : 0.2 * Math.sin(TAU * o.t + 0.5)); flaps.forEach(([f, s]) => { f.rotation.z = s * fl; }); } };
  },
  jetpack() {
    const parts = [];
    for (const s of [-1, 1]) parts.push(cylP(8, 0xc0c7d0, 0.045, 0.045, 0.22, s * 0.05, 0, 0, Math.PI / 2, 0, 0), P(Gx.ico1, 0xe63946, s * 0.05, 0, -0.11, 0, 0, 0, 0.045, 0.045, 0.03), P(Gx.cone8, 0x555c66, s * 0.05, 0, 0.13, -Math.PI / 2, 0, 0, 0.035, 0.05, 0.035));
    parts.push(P(Gx.box, 0x8d99ae, 0, -0.02, 0, 0, 0, 0, 0.06, 0.05, 0.16));
    const root = new THREE.Group(); root.position.set(0, 0.17, 0.04); root.scale.setScalar(1.35); root.add(new THREE.Mesh(merge(parts), matFlat));
    const fl = [];
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(s * 0.05, 0, 0.16); root.add(g);
      const o = new THREE.Mesh(Gx.cone8, flame); o.rotation.x = -Math.PI / 2; o.scale.set(0.03, 0.14, 0.03); o.position.z = 0.07; g.add(o);
      const i = new THREE.Mesh(Gx.cone8, flameIn); i.rotation.x = -Math.PI / 2; i.scale.set(0.016, 0.08, 0.016); i.position.z = 0.04; g.add(i);
      fl.push(g);
    }
    return { node: root, at: 'mid', update(o) { const k = (0.35 + 0.9 * o.air + 0.6 * o.float + 0.2 * clamp(o.speed / 40, 0, 1)) * (1 - o.idle * 0.7); fl.forEach((g, i) => { const f = k * (0.85 + 0.3 * Math.sin(animTime * 47 + i * 2)); g.scale.set(1, 1, f); g.visible = f > 0.05; }); } };
  },
  // neckwear (neck bone space). Built flat in a ring frame, then tilted to the neck.
  collar() { return neckRing([P(new THREE.TorusGeometry(1, 0.13, 5, 14), 0xd62828), P(Gx.ico1, 0xffc93c, 0, -1.17, 0, 0, 0, 0, 0.2), P(Gx.box, 0xb8860b, 0, -1.08, 0, 0, 0, 0, 0.16, 0.06, 0.16)]); },
  bandana() { const dots = (c, x, y, z) => c.setHex(hash3(x * 9, y * 9, z * 9) > 0.8 ? 0xffffff : 0xc1121f); return neckRing([P(new THREE.TorusGeometry(1, 0.16, 5, 14), dots), P(Gx.cone3, dots, 0, -1.38, -0.05, Math.PI + NECK_TILT, 0, 0, 0.55, 0.7, 0.12)]); },
  bowtie() { return neckRing([P(new THREE.TorusGeometry(1, 0.07, 4, 14), 0x1d1d22), P(Gx.cone4, 0xc1121f, 0.24, -1.05, -0.08, NECK_TILT, 0, Math.PI / 2, 0.2, 0.36, 0.08), P(Gx.cone4, 0xc1121f, -0.24, -1.05, -0.08, NECK_TILT, 0, -Math.PI / 2, 0.2, 0.36, 0.08), P(Gx.ico0, 0x9d0b17, 0, -1.05, -0.1, 0, 0, 0, 0.11)]); },
  scarf() {
    const knit = (c, x, y, z) => c.setHex(Math.sin(Math.atan2(y, x) * 9) > 0 ? 0x2a9d8f : 0xe9c46a);
    const r = neckRing([P(new THREE.TorusGeometry(1, 0.24, 6, 16), knit)]);
    const tails = [];
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(s * 0.06, 0.0, -0.15); cat.neck.add(g);
      g.add(new THREE.Mesh(merge([P(Gx.box, (c, x, y, z) => c.setHex(Math.sin(y * 40) > 0 ? 0x2a9d8f : 0xe9c46a), 0, -0.13, 0, 0, 0, 0, 0.07, 0.26, 0.025)]), matFlat2));
      tails.push([g, s]);
    }
    r.extra = tails.map(t => t[0]);
    r.update = o => { const st = clamp(o.speed / 30, 0, 1) * (1 - o.idle); tails.forEach(([g, s], i) => { g.rotation.x = -0.2 - st * 1.0 - o.air * 0.4 + 0.15 * Math.sin(animTime * (4 + 10 * st) + i); g.rotation.z = s * 0.1; }); };
    return r;
  },
  medal() { return neckRing([P(new THREE.TorusGeometry(1, 0.1, 4, 18), (c, x, y, z) => c.setHex(Math.sin(Math.atan2(y, x) * 8) > 0 ? 0x1d3557 : 0xe63946)), P(Gx.cyl10, 0xffc93c, 0, -1.25, -0.25, NECK_TILT + Math.PI / 2, 0, 0, 0.32, 0.06, 0.32), P(Gx.ico0, 0xfff1a8, 0, -1.25, -0.32, 0, 0, 0, 0.12)]); },
  chain() { return neckRing([P(new THREE.TorusGeometry(1, 0.07, 4, 22), 0xffc93c), P(Gx.ico0, 0xe63946, 0, -1.12, 0, 0, 0, 0, 0.15), P(new THREE.TorusGeometry(1, 0.3, 4, 6), 0xffc93c, 0, -1.12, 0, 0, 0, 0, 0.18)]); },
};
function neckRing(parts) {
  const m = new THREE.Mesh(merge(parts, 0.05), matFlat);
  m.position.set(...NECK_POS); m.rotation.x = NECK_TILT; m.scale.setScalar(NECK_R);
  return { node: m, at: 'neck' };
}
function buildAccessories() {
  for (const a of cat.acc) { a.node.parent && a.node.parent.remove(a.node); (a.extra || []).forEach(e => e.parent && e.parent.remove(e)); }
  cat.acc = [];
  for (const slot of ['hat', 'back', 'neck']) {
    const id = equip[slot]; if (!id || !ACC[id]) continue;
    const a = ACC[id]();
    a.node.traverse(o => { if (o.isMesh) { o.castShadow = true; if (o.material === matFlat) o.material = matSam; } });
    ({ head: cat.head, chest: cat.chest, mid: cat.mid, neck: cat.neck })[a.at].add(a.node);
    cat.acc.push(a);
  }
}

// =====================================================================
//  POSES — every behaviour is a vector of joint targets. Behaviours are
//  blended, then every channel is driven through a damped spring so motion
//  is continuous, has weight, and follows through (soft "ragdoll" feel).
// =====================================================================
const BY = 0, BP = 1, FLEX = 2, NX = 3, NY = 4, HX = 5, HY = 6, HZ = 7, FL = 8, FR = 11, HL = 14, HR = 18,
  TB = 22, TC = 23, TW = 24, TY = 25, EAR = 26, EYE = 27, ROLL = 28, YAW = 29, PL = 30, HIPY = 34, SPREAD = 35, LAT = 36, TWS = 37, NCH = 38;
const K = new Float32Array(NCH), Z = new Float32Array(NCH);
const setK = (from, to, k, z) => { for (let i = from; i < to; i++) { K[i] = k; Z[i] = z; } };
setK(0, NCH, 700, 0.75);
setK(BY, BY + 1, 900, 0.62); setK(BP, BP + 1, 700, 0.68); setK(FLEX, FLEX + 1, 1300, 0.7);
setK(NX, HZ + 1, 260, 0.55);                // head/neck: softer, lags & settles
setK(FL, HR + 4, 3400, 0.86);               // legs: crisp; follow-through comes from phase-delayed joint targets
setK(TB, TY + 1, 160, 0.45);                // tail: loose
setK(EAR, EAR + 1, 220, 0.3);               // ears: floppy
setK(EYE, EYE + 1, 0, 0); setK(PL, PL + 4, 0, 0);
setK(ROLL, YAW + 1, 260, 0.6); setK(HIPY, HIPY + 1, 300, 0.55); setK(SPREAD, SPREAD + 1, 500, 0.7); setK(LAT, TWS + 1, 420, 0.62);
const sp = new Float32Array(NCH), sv = new Float32Array(NCH);
let springInit = false;
function springStep(T, dt) {
  if (!springInit) { sp.set(T); springInit = true; return; }
  const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
  for (let s = 0; s < n; s++) for (let i = 0; i < NCH; i++) {
    const k = K[i]; if (k === 0) { sp[i] = T[i]; sv[i] = 0; continue; }
    sv[i] += (k * (T[i] - sp[i]) - 2 * Z[i] * Math.sqrt(k) * sv[i]) * h; sp[i] += sv[i] * h;
  }
}
// tail segments get their own soft springs for whip-like follow-through
const TSN = 9, tsx = new Float32Array(TSN), tsvx = new Float32Array(TSN), tsy = new Float32Array(TSN), tsvy = new Float32Array(TSN);
function tailSpring(tx, ty, dt) {
  const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
  for (let s = 0; s < n; s++) for (let i = 0; i < TSN; i++) {
    const k = 900 - i * 80, zz = 0.42, w = Math.sqrt(k);
    tsvx[i] += (k * (tx[i] - tsx[i]) - 2 * zz * w * tsvx[i]) * h; tsx[i] += tsvx[i] * h;
    tsvy[i] += (k * (ty[i] - tsy[i]) - 2 * zz * w * tsvy[i]) * h; tsy[i] += tsvy[i] * h;
  }
}
const setL = (o, i, a) => { for (let k = 0; k < a.length; k++) o[i + k] = a[k]; };
const lerpP = (o, b, t) => { if (t <= 0) return; for (let i = 0; i < NCH; i++) o[i] += (b[i] - o[i]) * t; };

// --- gait keyframes traced from the 12-frame reference (p = phase since touchdown) ---
const FORE_KEYS = [[0.00, 0.50, 0.00, 0.15], [0.10, 0.18, 0.05, 0.00], [0.20, -0.22, 0.08, -0.25], [0.30, -0.72, 0.05, -1.00],
  [0.42, -0.62, -0.70, -1.70], [0.56, -0.05, -1.20, -1.50], [0.70, 0.72, -0.80, -0.50], [0.82, 1.15, -0.15, 0.10], [0.92, 0.92, -0.02, 0.30]];
const HIND_KEYS = [[0.00, 0.78, -1.25, 0.70, 0.00], [0.10, 0.36, -1.10, 0.75, 0.05], [0.20, -0.15, -0.85, 0.60, 0.15], [0.30, -0.82, -0.30, 0.15, 0.55],
  [0.42, -1.05, -0.20, 0.05, 0.40], [0.56, -0.70, -1.10, 0.95, -0.30], [0.70, 0.10, -1.90, 1.55, -0.55], [0.85, 0.78, -1.65, 1.15, -0.30], [0.93, 0.86, -1.40, 0.85, -0.10]];
// Gait curves: keys → dense samples → gentle circular smoothing (removes the "tick" at each key) → cubic playback
function hermiteTrack(keys) {
  const n = keys.length, ch = keys[0].length - 1, Tm = keys.map(k => k[0]), tan = [];
  for (let i = 0; i < n; i++) {
    const pv = (i - 1 + n) % n, nx = (i + 1) % n; let tp = Tm[pv], tn = Tm[nx]; if (pv > i) tp -= 1; if (nx < i) tn += 1;
    const m = []; for (let c = 0; c < ch; c++) m.push((keys[nx][c + 1] - keys[pv][c + 1]) / (tn - tp)); tan.push(m);
  }
  return (p, out) => {
    let i = n - 1; for (let k = 1; k < n; k++) if (Tm[k] > p) { i = k - 1; break; }
    const j = (i + 1) % n, t0 = Tm[i], t1 = j === 0 ? 1 : Tm[j], h = t1 - t0, u = (p - t0) / h, u2 = u * u, u3 = u2 * u;
    const a = 2 * u3 - 3 * u2 + 1, b = u3 - 2 * u2 + u, c = -2 * u3 + 3 * u2, d = u3 - u2;
    for (let q = 0; q < ch; q++) out[q] = a * keys[i][q + 1] + b * h * tan[i][q] + c * keys[j][q + 1] + d * h * tan[j][q];
    return out;
  };
}
function makeTrack(keys) {
  const raw = hermiteTrack(keys), ch = keys[0].length - 1, N = 128, S = [], tmp = [0, 0, 0, 0];
  for (let i = 0; i < N; i++) { raw(i / N, tmp); S.push(tmp.slice(0, ch)); }
  const sig = 2.2, ker = []; let ks = 0;
  for (let k = -6; k <= 6; k++) { const w = Math.exp(-(k * k) / (2 * sig * sig)); ker.push(w); ks += w; }
  const Sm = S.map((_, i) => { const o = new Array(ch).fill(0); ker.forEach((w, kk) => { const v = S[(i + kk - 6 + N) % N]; for (let c = 0; c < ch; c++) o[c] += v[c] * w / ks; }); return o; });
  const mean = new Array(ch).fill(0); Sm.forEach(v => v.forEach((x, c) => { mean[c] += x / N; }));
  const f = (p, out) => {
    const x = (((p % 1) + 1) % 1) * N, i1 = Math.floor(x), u = x - i1;
    const a = Sm[(i1 - 1 + N) % N], b = Sm[i1 % N], c = Sm[(i1 + 1) % N], d = Sm[(i1 + 2) % N];
    const u2 = u * u, u3 = u2 * u;
    for (let q = 0; q < ch; q++) out[q] = 0.5 * ((2 * b[q]) + (-a[q] + c[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u2 + (-a[q] + 3 * b[q] - 3 * c[q] + d[q]) * u3);
    return out;
  };
  f.mean = mean;
  return f;
}
const foreTrack = makeTrack(FORE_KEYS), hindTrack = makeTrack(HIND_KEYS);
//#include gait.js
//#include secondary.js
//#include samskin.js
let gaitG = 0;   // 0 = trot … 1 = full wide sprint

function poseStand(o, T) {
  o.fill(0);
  o[FLEX] = 0.05; o[NX] = 0.38 + 0.05 * Math.sin(T * 0.7); o[NY] = 0.42 * Math.sin(T * 0.45); o[HY] = 0.12 * Math.sin(T * 0.6 + 1); o[HZ] = 0.07 * Math.sin(T * 0.3);
  setL(o, FL, [0.03, 0.02, -0.03]); setL(o, FR, [0.03, 0.02, -0.03]); setL(o, HL, [0.42, -1.08, 0.78, -0.08]); setL(o, HR, [0.42, -1.08, 0.78, -0.08]);
  o[TB] = -0.7; o[TC] = 0.22; o[TW] = 0.05; o[TY] = 0.22 * Math.sin(T * 0.8);
  o[EAR] = -0.05; o[EYE] = 1; setL(o, PL, [1, 1, 1, 1]); o[SPREAD] = 0.03;
}
function poseSit(o, T) {
  poseStand(o, T);
  o[BP] = 0.9; o[FLEX] = 0.22; o[NX] = 0.3; o[NY] = 0.3 * Math.sin(T * 0.4);
  setL(o, FL, [-0.62, 0.04, 0.0]); setL(o, FR, [-0.62, 0.04, 0.0]);
  setL(o, HL, [0.85, -2.75, 3.0, -1.45]); setL(o, HR, [0.85, -2.75, 3.0, -1.45]);
  o[TB] = 0.55; o[TC] = 0.12; o[TW] = 0.03; o[TY] = 1.0 + 0.12 * Math.sin(T * 0.9);
  setL(o, PL, [0.6, 0.6, 1, 1]);
}
const IDLE = {
  stand: { dur: [3, 5], f: (o, u, T) => poseStand(o, T) },
  sit: { dur: [4, 6], f: (o, u, T) => poseSit(o, T) },
  lick: { dur: [3.5, 5], f: (o, u, T) => {
    poseSit(o, T);
    setL(o, FR, [1.05, -2.1, -0.75 + 0.15 * Math.sin(u * 9)]);
    o[NX] = -0.5 + 0.07 * Math.sin(u * 10); o[NY] = 0.25; o[HY] = 0.15; o[HZ] = 0.22; o[EYE] = 0.35; o[PL + 1] = 0; o[EAR] = 0.1;
  } },
  lie: { dur: [5, 7], f: (o, u, T) => {
    poseStand(o, T);
    o[BY] = -0.34; o[BP] = 0.03; o[FLEX] = -0.15; o[NX] = 0.12 + 0.05 * Math.sin(T * 0.6);
    setL(o, FL, [1.45, 0.0, 0.12]); setL(o, FR, [1.35, 0.05, 0.12]);
    setL(o, HL, [1.3, -2.6, 2.3, -0.9]); setL(o, HR, [1.3, -2.6, 2.3, -0.9]);
    o[TB] = 1.25; o[TC] = 0.05; o[TW] = 0.03; o[TY] = -0.7 + 0.15 * Math.sin(T * 1.3);
    setL(o, PL, [0, 0, 0, 0]); o[EYE] = 0.75 + 0.25 * Math.sin(T * 0.5) * 0;
  } },
  lookup: { dur: [2.5, 3.5], f: (o, u, T) => {
    poseStand(o, T); o[NX] = 0.6; o[NY] = 0.15 * Math.sin(u * 1.3); o[HX] = 0.05 * Math.sin(u * 14); o[EAR] = 0.05;
    setL(o, FR, [0.35, -0.15, 0.12]); o[TB] = -0.9;
  } },
  // a curious step: one front paw lifted and reaching forward, head turned to look (the reference pose)
  reach: { dur: [2.5, 3.5], f: (o, u, T) => {
    poseStand(o, T);
    const k = smooth(0, 0.6, u);
    o[NY] = lerp(o[NY], -0.85, k); o[HY] = -0.5 * k; o[HZ] = 0; o[NX] = 0.38; o[HX] = 0.3 * k; o[BY] = -0.06 * k;
    setL(o, FR, [lerp(0.04, 0.95, k), lerp(0.02, 0.15, k), lerp(-0.03, -0.55, k)]); o[PL + 1] = 1 - k;
    o[TB] = 0.25; o[TC] = 0.3; o[EAR] = 0.1;
  } },
  swat: { dur: [2.2, 3], f: (o, u, T) => {
    poseStand(o, T);
    const k = 0.5 + 0.5 * Math.sin(u * 6);
    o[BP] = -0.12; o[BY] = -0.05; o[FLEX] = 0.2; o[NX] = 0.15; o[NY] = 0.05;
    setL(o, FL, [0.12, 0.0, 0.0]); setL(o, FR, [lerp(0.25, 1.35, k), lerp(-0.9, -0.15, k), lerp(-0.7, 0.25, k)]);
    o[HIPY] = 0.15 * Math.sin(u * 8); o[TB] = -0.6; o[TW] = 0.25; o[EAR] = 0.2; o[PL + 1] = 0;
  } },
  rear: { dur: [1.8, 2.4], f: (o, u, T) => {
    poseStand(o, T);
    o[BP] = 1.1; o[BY] = 0.1; o[FLEX] = -0.2; o[NX] = -0.1;
    setL(o, FL, [0.5 + 0.35 * Math.sin(u * 7), -1.2, -0.6]); setL(o, FR, [0.5 + 0.35 * Math.sin(u * 7 + Math.PI), -1.2, -0.6]);
    setL(o, HL, [-0.75, -1.2, 1.0, -0.15]); setL(o, HR, [-0.75, -1.2, 1.0, -0.15]);
    o[TB] = 0.7; o[TC] = 0.05; setL(o, PL, [0, 0, 1, 1]);
  } },
};
const idle = { cur: 'stand', prev: 'stand', u: 0, pu: 0, blend: 1, left: 3 };
function nextIdle() {
  const c = idle.cur;
  const opts = c === 'sit' ? ['lick', 'lick', 'stand', 'lie'] : c === 'lick' ? ['sit', 'stand'] : c === 'lie' ? ['sit', 'stand'] : ['sit', 'lie', 'lookup', 'swat', 'rear', 'reach', 'stand'];
  let n = opts[randInt(opts.length)]; if (n === c) n = 'stand';
  idle.prev = c; idle.pu = idle.u; idle.cur = n; idle.u = 0; idle.blend = 0;
  const d = IDLE[n].dur; idle.left = rand(d[0], d[1]);
}
const tA = new Float32Array(NCH), tB = new Float32Array(NCH), TGT = new Float32Array(NCH);
function poseIdle(o, dt, T) {
  idle.u += dt; idle.pu += dt; idle.blend = Math.min(1, idle.blend + dt / 0.9); idle.left -= dt;
  if (idle.left <= 0) nextIdle();
  IDLE[idle.cur].f(o, idle.u, T);
  if (idle.blend < 1) { IDLE[idle.prev].f(tA, idle.pu, T); const w = smooth(0, 1, idle.blend); for (let i = 0; i < NCH; i++) o[i] = lerp(tA[i], o[i], w); }
}

let lookW = 0, lookDir = 1, lookT = 0, lookNext = 7, gaitT = 0, animTime = 0, tailPh = 0, wAir = 0, wIdle = 1, wSlide = 0, wFloat = 0, wDive = 0, landT = 0, landK = 1, corrY = 0;
let blinkT = 2, blinkHold = 0, earT = 1.5, earTwitch = 0, wRun = 0, strideN = 0;
const tmpV = new V3(), tmpV2 = new V3(), solePt = new V3(0, -0.068, -0.03);
const tx = new Float32Array(TSN), ty = new Float32Array(TSN);
const D_ST = 0.28;                                         // fraction of the stride a paw is on the ground
const DELAY = { f: [0, 0.022, 0.046], h: [0, 0.018, 0.036, 0.056] };   // follow-through: each joint trails the one above it
const neckS = { x: 0, vx: 0, y: 0, vy: 0, init: false };
const HSTAB = { y: 0, yf: 0, dy: 0 }, _hs = new V3();
const _tg = new V3(), _dn = new V3(), _qn = new THREE.Quaternion();
const ikOut = [0, 0, 0, 0];

// ---- leg IK: plant the sole exactly on the lock point. Solved in the leg's own plane after
//      tilting that plane sideways (abduction) so it contains the target; paw kept flat to the slope.
function solveLegIK(L, X, Y, Zz, roll = 0, cb = 0) {
  const root = L.j[0], parent = root.parent;
  _tg.set(X, Y, Zz);
  parent.worldToLocal(_tg);
  const s = slopeAt(X, Zz);
  parent.getWorldQuaternion(_qn).invert();
  _dn.set(0, -Math.cos(s), -Math.sin(s)).applyQuaternion(_qn);
  const dx = _tg.x - root.position.x, dy = _tg.y - root.position.y, dz = _tg.z - root.position.z;
  const alpha = Math.atan2(dx, -dy);
  const ca = Math.cos(-alpha), sa = Math.sin(-alpha);
  const ty0 = dx * sa + dy * ca, tz0 = dz;
  // paw angle: flat to the slope, then rolling up onto the toes (heel off) late in stance; the contact point moves from the
  // main pad to the toe pads as it rolls, so the paw pivots about the toes instead of dragging
  const gam = Math.atan2(-_dn.z, -(_dn.x * sa + _dn.y * ca)) - roll;
  const cy = lerp(-0.068, -0.054, cb), cz = lerp(-0.03, -0.096, cb);
  const oy = cy * Math.cos(gam) - cz * Math.sin(gam), oz = cy * Math.sin(gam) + cz * Math.cos(gam);
  let jy = ty0 - oy, jz = tz0 - oz;
  let mu = 0;
  if (!L.front) {                                          // hind: keep the hock/metatarsal angle from the animation
    mu = L.fk[0] + L.fk[1] + L.fk[2];
    const Lm = L.j[3].position.length();
    jy += Lm * Math.cos(mu); jz += Lm * Math.sin(mu);
  }
  const L1 = L.j[1].position.length(), L2 = L.j[2].position.length(), Ls = L1 + L2;
  const Draw = Math.hypot(jy, jz), over = Draw / Ls;
  // soft reach limit: approaching full extension eases in, so a straightening leg never snaps
  const knee = 0.88 * Ls, span = 0.11 * Ls;
  const D = clamp(Draw > knee ? knee + span * Math.tanh((Draw - knee) / span) : Draw, Math.abs(L1 - L2) + 1e-3, Ls * 0.995);
  const thd = Math.atan2(-jz, -jy);
  const a1 = Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1));
  const a2 = Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1));
  const t1 = thd + a1, t2 = -(Math.PI - a2);
  ikOut[0] = t1; ikOut[1] = t2;
  if (L.front) ikOut[2] = gam - t1 - t2;
  else { ikOut[2] = mu - t1 - t2; ikOut[3] = gam - mu; }
  return { alpha, over, need: Draw - 0.9 * (L1 + L2) };
}

function animateCat(dt, o) {
  animTime += dt;
  // stride rate comes from the active gait(s); gait choice comes from speed (see gait.js)
  const freq = gBlend(G0 => G0.freq(o.speed));
  const prevStride = Math.floor(gaitT);
  if (DEBUG.freezeT != null) gaitT = DEBUG.freezeT; else gaitT += dt * freq * clamp(o.speed / 4, 0, 1);
  const t = ((gaitT % 1) + 1) % 1;
  gaitUpdate(o, dt, freq, Math.floor(gaitT) !== prevStride);
  gaitG = GS.w.canter * 0.5 + GS.w.gallop;
  const G = gaitG, SPR = GS.w.gallop;
  tailPh += dt * lerp(1.6, TAU * freq, clamp(o.speed / 10, 0, 1));
  wAir += ((o.airborne ? 1 : 0) - wAir) * damp(o.airborne ? 16 : 20, dt);
  wIdle += ((o.idle ? 1 : 0) - wIdle) * damp(5, dt);
  wSlide += ((o.slide ? 1 : 0) - wSlide) * damp(o.slide ? 22 : 12, dt);   // duck fast, rise at the usual pace
  wFloat += ((o.float ? 1 : 0) - wFloat) * damp(8, dt);
  wDive += ((o.dive ? 1 : 0) - wDive) * damp(10, dt);
  wRun = (1 - wAir) * (1 - wSlide) * (1 - wIdle) * (1 - (o.climb || 0)) * clamp(o.speed / 3, 0, 1);
  landT = Math.max(0, landT - dt);
  const squash = landT > 0 ? Math.sin(Math.PI * (1 - landT / 0.22)) * landK : 0;

  // stride-to-stride variation: every leg gets slightly different reach and timing each stride
  const sn = Math.floor(gaitT);
  if (sn !== strideN) { strideN = sn; for (const L of cat.legs) { L.ampT = rand(0.94, 1.06); L.jitT = rand(-0.01, 0.01); } }
  for (const L of cat.legs) { L.amp += (L.ampT - L.amp) * damp(3, dt); L.jit += (L.jitT - L.jit) * damp(3, dt); }
  retimeLegs(dt, freq);

  // 1) leg targets: every active gait's curve sampled through the leg's own stance warp, then blended
  const R = TGT; R.fill(0);
  for (let li = 0; li < 4; li++) {
    const L = cat.legs[li], del = L.front ? DELAY.f : DELAY.h;
    const p = ((t - L.td - L.jit) % 1 + 1) % 1;
    const base = L.front ? (L.side < 0 ? FL : FR) : (L.side < 0 ? HL : HR);
    // the stance fraction is fixed for a whole stride (set when the paw lands) so the warp never jumps mid-step
    if (p < (L.prevP == null ? 0 : L.prevP) || L.dstS == null) L.dstS = clamp(L.dst || 0.3, 0.1, 0.5);
    const D = L.dstS;
    for (let j = 0; j < del.length; j++) {
      const pj = ((p - del[j]) % 1 + 1) % 1, q = warpPhase(pj, D);
      let v = 0;
      for (const gn of GAIT_ORDER) {
        const w = GS.w[gn]; if (w < 1e-4) continue;
        const G1 = GAITS[gn], tr = L.front ? TRACKS[G1.track].f : TRACKS[G1.track].h;
        tr(q, L.out); v += w * (tr.mean[j] + (L.out[j] - tr.mean[j]) * L.amp * G1.amp);
      }
      R[base + j] = v;
    }
    // inertial flick: wrist/paw lag the swing of the joint above
    R[base + 2] += -0.0055 * sv[base + 1];
    if (!L.front) R[base + 3] += -0.0055 * sv[base + 2];
    L.p = p;
    L.touch = L.prevP != null && p < L.prevP;              // paw meets the ground this frame
    L.prevP = p;
  }
  // 2) whole-body motion of each gait, blended
  const BO = { FLEX: 0, BP: 0, BY: 0, YAW: 0, HIPY: 0, ROLL: 0, LAT: 0, TWS: 0, TB: 0, TC: 0, TW: 0, NX: 0, EAR: 0 };
  for (const gn of GAIT_ORDER) { const w = GS.w[gn]; if (w < 1e-4) continue; const b = GAITS[gn].body(t, o); for (const k in BO) BO[k] += w * b[k]; }
  R[FLEX] = BO.FLEX; R[BP] = BO.BP; R[BY] = BO.BY; R[YAW] = BO.YAW; R[HIPY] = BO.HIPY; R[ROLL] = BO.ROLL; R[LAT] = BO.LAT; R[TWS] = BO.TWS;
  R[HY] = -o.turn * 0.045; R[HZ] = o.turn * 0.008; R[NY] = -o.turn * 0.025;
  R[TB] = BO.TB; R[TC] = BO.TC; R[TW] = BO.TW; R[TY] = -o.turn * 0.05 * clamp(o.speed / 15, 0.3, 1.3);
  R[NX] = BO.NX; R[EAR] = BO.EAR; R[EYE] = 1; R[SPREAD] = 0.03;
  // leaning into turns: the body banks toward the inside, more at speed
  R[ROLL] += -o.turn * 0.0022 * clamp(o.speed / 20, 0, 1.4);

  // 3) airborne: reacts to every input like a real cat in mid-air
  if (wAir > 0.001) {
    const A = tB, k = clamp(0.5 - o.vy / 12, 0, 1);
    A.fill(0);
    setL(A, FL, [lerp(1.15, 0.6, k), lerp(-0.1, 0, k), lerp(0.25, 0.3, k)]); setL(A, FR, [lerp(1.15, 0.6, k), lerp(-0.1, 0, k), lerp(0.25, 0.3, k)]);
    const hl = [lerp(-1.0, 0.65, k), lerp(-0.25, -1.5, k), lerp(0.1, 1.1, k), lerp(0.45, -0.2, k)];
    setL(A, HL, hl); setL(A, HR, hl);
    A[FLEX] = lerp(-1.6, 0.9, k); A[BP] = clamp(o.vy * 0.03, -0.3, 0.3); A[BY] = 0;
    A[TB] = -0.12; A[TC] = 0.0; A[TW] = 0.06; A[EAR] = 0.35; A[EYE] = 1; A[SPREAD] = 0.08;
    if (wFloat > 0.001) {
      const F = tA; F.set(A);
      setL(F, FL, [1.35, 0.05, 0.35]); setL(F, FR, [1.35, 0.05, 0.35]); setL(F, HL, [-1.15, -0.15, 0.05, 0.5]); setL(F, HR, [-1.15, -0.15, 0.05, 0.5]);
      F[FLEX] = -1.5; F[BP] = 0.06; F[SPREAD] = 0.5; F[TB] = -0.02; F[TC] = 0; F[EAR] = 0.65; F[NX] = 0.1;
      lerpP(A, F, wFloat);
    }
    if (wDive > 0.001) {
      const Dv = tA; Dv.set(A);
      setL(Dv, FL, [0.95, -0.1, 0.5]); setL(Dv, FR, [0.95, -0.1, 0.5]); setL(Dv, HL, [0.95, -1.9, 1.4, -0.3]); setL(Dv, HR, [0.95, -1.9, 1.4, -0.3]);
      Dv[FLEX] = 1.4; Dv[BP] = -0.45; Dv[TB] = -1.0; Dv[TC] = 0.12; Dv[EAR] = 0.5; Dv[SPREAD] = 0; Dv[NX] = -0.15;
      lerpP(A, Dv, wDive);
    }
    A[ROLL] = -o.steer * 0.35; A[YAW] = -o.steer * 0.25; A[HIPY] = o.steer * 0.3; A[TY] = o.steer * 0.9; A[NY] = -o.steer * 0.22;
    if (o.steer !== 0) { const out = o.steer > 0 ? FL : FR; A[out] += 0.2; }
    if (o.twist > 0) {   // double jump: a second bound in the air — hind legs kick back hard, front legs reach, spine stretches, then gathers
      const t = o.twist, kick = Math.sin(Math.PI * clamp(t / 0.45, 0, 1)), gath = Math.sin(Math.PI * clamp((t - 0.35) / 0.65, 0, 1));
      A[HL] += -0.95 * kick + 0.35 * gath; A[HR] += -0.95 * kick + 0.35 * gath; A[HL + 1] += 0.55 * kick - 0.3 * gath; A[HR + 1] += 0.55 * kick - 0.3 * gath;
      A[FL] += 0.7 * kick + 0.2 * gath; A[FR] += 0.7 * kick + 0.2 * gath; A[FL + 1] -= 0.3 * kick; A[FR + 1] -= 0.3 * kick;
      A[FLEX] += 0.35 * kick - 0.25 * gath; A[NX] += 0.15 * kick; A[TB] += 0.5 * kick;
    }
    lerpP(R, A, wAir);
  }
  // 3) belly slide
  if (wSlide > 0.001) {
    const Sl = tA; Sl.set(R);
    Sl[BY] = -0.3; Sl[BP] = 0.03; Sl[FLEX] = -0.6; Sl[NX] = 0.15;
    setL(Sl, FL, [1.45, 0.1, 0.25]); setL(Sl, FR, [1.45, 0.1, 0.25]); setL(Sl, HL, [-1.1, -0.25, 0.15, 0.55]); setL(Sl, HR, [-1.1, -0.25, 0.15, 0.55]);
    Sl[TB] = -0.05; Sl[TC] = 0.02; Sl[TW] = 0.05; Sl[EAR] = 0.5; Sl[SPREAD] = 0.25; Sl[YAW] = 0; Sl[ROLL] = -o.steer * 0.12; Sl[HIPY] = 0;
    lerpP(R, Sl, wSlide);
  }
  // 4) idle behaviours on the home screen / shop
  if (wIdle > 0.001) { poseIdle(tB, dt, animTime); lerpP(R, tB, wIdle); }
  if (CUT.w > 0.001) { poseCut(tA, CUT.t / CUT.dur); lerpP(R, tA, CUT.w); }
  // scramble-up
  if (o.climb > 0.001) {
    const Cl = tA; Cl.set(R); const c = o.climb, k2 = Math.sin(animTime * 22);
    setL(Cl, FL, [1.75 + 0.25 * k2, -0.55 - 0.3 * k2, 0.4]); setL(Cl, FR, [1.75 - 0.25 * k2, -0.55 + 0.3 * k2, 0.4]);
    setL(Cl, HL, [-0.9 - 0.2 * k2, -0.4, 0.3, 0.6]); setL(Cl, HR, [-0.9 + 0.2 * k2, -0.4, 0.3, 0.6]);
    Cl[BP] = 0.55; Cl[FLEX] = -0.6; Cl[NX] = 0.1; Cl[TB] = 0.2; Cl[EAR] = 0.3; Cl[YAW] = 0; Cl[ROLL] = 0;
    lerpP(R, Cl, c);
  }
  if (lookW > 0.001) { const w = lookW * (1 - wIdle); R[NY] += lookDir * 1.5 * w; R[HY] += lookDir * 0.95 * w; R[HZ] += lookDir * 0.3 * w; R[NX] += 0.18 * w; R[EAR] -= 0.25 * w; R[ROLL] += lookDir * 0.08 * w; R[YAW] += lookDir * 0.18 * w; R[HIPY] -= lookDir * 0.1 * w; }
  R[BY] -= squash * 0.08; R[FLEX] += squash * 0.6; R[TB] += squash * 0.35;

  springStep(R, dt);
  applyPose(sp, t, dt, o);
  player.updateMatrixWorld(true);

  // ---- foot locking ----
  // Each paw is pinned where it lands and stays exactly there while the ground carries it back.
  // The landing spot and the contact time are chosen from the leg's real reach, so it never has to slide.
  let ws = 0, sum = 0, rs = 0, rsum = 0;
  const A_PRE = 0.16, A_PEEL = 0.14;
  // How firmly a planted paw holds the ground. Full at jog speeds; at sprint speeds a fully pinned paw would force
  // the leg to whip ~70° in one frame, so the paw is allowed to travel back a little slower than the ground instead.
  // planted paws are held exactly where they land (no skating): the gait curves are time-warped to the real contact time instead
  const pinK = DEBUG.pin != null ? DEBUG.pin : 1;
  const vPaw = Math.max(1, o.speed * pinK), RF = gBlend(G0 => G0.reach), HG = gBlend(G0 => G0.hgt);
  for (let li = 0; li < 4; li++) {
    const L = cat.legs[li];
    tmpV.copy(solePt); L.paw.localToWorld(tmpV);
    L.j[0].getWorldPosition(tmpV2);                                    // shoulder / hip joint in the world
    const L1 = L.j[1].position.length(), L2 = L.j[2].position.length();
    const reach = (L.front ? L1 + L2 + 0.07 : L1 + L2 + (L.j[3].position.length() + 0.07) * 0.85) * SCALE;
    const pivH = tmpV2.y - (surfY(tmpV2.x, tmpV2.z) + floorAt(tmpV2.x, tmpV2.z));
    const half = Math.sqrt(Math.max(0.0025, (0.97 * reach) ** 2 - pivH * pivH));
    const pa = L.p >= 1 - A_PRE ? L.p - 1 : L.p;                      // <0: about to land, 0..dst: on the ground, >dst: peeling off
    // plan the landing just before it happens: spot = where the leg can carry it furthest without sliding
    // (also plans on the frame the paw would land if a slow frame skipped the approach window)
    if (!L.locked && (pa < 0 || (L.touch && pa < 0.5 * (L.dst || 0.2))) && wRun > 0.3) {
      L.pa0 = pa;
      L.dst = clamp(2 * RF * half * freq / vPaw, 0.1, 0.5);
      L.lx = lerp(tmpV2.x, tmpV.x, 0.5) - L.side * 0.02;
      L.lz = tmpV2.z - RF * half + vPaw * Math.max(0, pa) / freq - vPaw * Math.max(0, -pa) / freq;           // lead the spot by the ground it will travel before touchdown
      L.locked = true; L.peel = null;
    }
    if (L.touch && L.locked && o.emit) { emitDust(L.front ? 3 : 4, L.lx, surfY(L.lx, L.lz) + h, L.lz, 0.8 + o.speed * 0.02); if (L.front && o.sound) { sfx.step(); camFx.bobImp = 0.014 * (1 - 0.75 * smooth(16, 32, o.speed)); } }
    let lift = 0;
    if (L.locked) {
      L.lz += (o.dz || 0) * pinK;
      const ps = L.peel != null ? L.peel : L.dst;
      if (pa < 0) { L.lw = smooth(Math.min(L.pa0, -0.04), 0, pa); lift = 0.16 * (1 - L.lw) * (1 - L.lw); }
      else if (pa < ps) { L.lw = 1; }
      else { const u = smooth(ps, ps + A_PEEL, pa); L.lw = 1 - u; lift = 0.14 * u * u; if (pa >= ps + A_PEEL) { L.locked = false; L.lw = 0; } }
      if (wRun < 0.3) { L.locked = false; L.lw = 0; }
    } else L.lw = 0;
    const wI = sp[PL + li] * wIdle;
    if (wI > 0.01) { sum += wI * (surfY(tmpV.x, tmpV.z) + floorAt(tmpV.x, tmpV.z) + 0.012 - tmpV.y); ws += wI; }
    // one continuous IK target: the animated paw (kept above ground) blended toward the planted spot
    const gyF = surfY(tmpV.x, tmpV.z) + floorAt(tmpV.x, tmpV.z);
    const kcT = clamp((gyF + 0.07 - tmpV.y) / 0.14, 0, 1);            // how far the animated paw would sink into the ground
    L.kc += (kcT - L.kc) * damp(kcT > L.kc ? 30 : 12, dt);           // eased, so the lift never switches on/off in one frame
    const kc = sstep(L.kc);
    let TX = tmpV.x, TZ = tmpV.z, TY = Math.max(tmpV.y, gyF + 0.042);
    if (L.locked) {
      const gl = surfY(L.lx, L.lz) + floorAt(L.lx, L.lz) + 0.012 + lift;
      TX = lerp(TX, L.lx, L.lw); TZ = lerp(TZ, L.lz, L.lw); TY = lerp(TY, gl, L.lw);
    }
    // paw roll: heel rises through the second half of stance, peaking at toe-off (front ~50°, hind ~35°)
    let rollT = 0;
    if (L.locked && pa >= 0) { const u = pa / Math.max(0.05, L.peel != null ? L.peel : L.dst); rollT = (L.front ? 0.88 : 0.6) * smooth(0.45, 1.05, u) * wRun; }
    L.roll = (L.roll || 0) + (rollT - (L.roll || 0)) * damp(rollT > (L.roll || 0) ? 30 : 9, dt);
    const cb = smooth(0, 0.35, L.roll / (L.front ? 0.88 : 0.6));
    if (L.locked && cb > 0) { TZ -= 0.066 * SCALE * cb * L.lw; TY += 0.014 * SCALE * cb * L.lw; }
    L.contact = (L.contact || new V3()).set(0, lerp(-0.068, -0.054, cb), lerp(-0.03, -0.096, cb));
    // idle: legs the pose marks as planted reach down and stand on the ground (no hovering paws)
    if (wI > 0.01 && wRun < 0.5 && !L.locked) TY = lerp(TY, gyF + 0.012, wI);
    const wk = DEBUG.noik ? 0 : Math.max(wRun * Math.max(L.lw, kc), wI > 0.01 && wRun < 0.5 ? wI : 0);
    if (L.lw * wRun > 0.01 && pa >= 0 && pa < L.dst) { rsum += L.lw * wRun * (HG * reach - pivH); rs += L.lw * wRun; }   // body height: planted legs ~86% extended
    const n = L.front ? 3 : 4, a0 = L.j[0].rotation.z;
    for (let i = 0; i < n; i++) L.cT[i] = 0;
    L.cT[4] = 0;
    if (wk > 0.001) {
      const r = solveLegIK(L, TX, TY, TZ, L.roll * L.lw, cb); L.over = r.over; L.tgt = (L.tgt || new V3()).set(TX, TY, TZ);
      if (L.locked && r.over > 1.06 && pa >= 0.05 && L.peel == null) L.peel = pa;   // genuinely out of reach: peel off early
      for (let i = 0; i < n; i++) L.cT[i] = (ikOut[i] - L.fk[i]) * wk;
      L.cT[4] = (r.alpha - a0) * wk;
    }
    // the IK correction is eased by a critically damped spring (~7 Hz): legs reach for the ground smoothly instead of snapping
    // (stiffer while the paw is planted, so the leg tracks the locked paw exactly instead of lagging into a slide)
    { const steps = Math.max(1, Math.ceil(dt * 240)), hh = dt / steps, w0 = TAU * lerp(7, 17, L.lw * wRun);
      for (let st = 0; st < steps; st++) for (let i = 0; i < 5; i++) { L.cV[i] += (w0 * w0 * (L.cT[i] - L.c[i]) - 2 * w0 * L.cV[i]) * hh; L.c[i] += L.cV[i] * hh; } }
    // a planted paw is solved exactly every frame (no spring lag = no skating); the spring only eases legs in and out of contact
    { const hold = sstep(clamp((L.lw - 0.5) / 0.5, 0, 1)) * wRun; if (hold > 0) for (let i = 0; i < 5; i++) L.c[i] = lerp(L.c[i], L.cT[i], hold); }
    for (let i = 0; i < n; i++) L.j[i].rotation.x = L.fk[i] + L.c[i];
    L.j[0].rotation.z = a0 + L.c[4];
    L.paw.rotation.z = L.side * 0.16 * L.lw * wRun * (lift < 0.01 ? 1 : 0.4);   // paw rolls onto its outer edge as it loads
    // swing: right after lift-off the paw folds back and curls (the front paw "flicks"), then it opens and reaches,
    // toes up a touch, just before it lands. Held flat while planted so the foot lock is untouched.
    { const sw0 = (L.dst || 0.25) + A_PEEL, swLen = Math.max(0.1, 1 - A_PRE - sw0), u = L.locked && pa < sw0 ? -1 : clamp((L.p - sw0) / swLen, 0, 1);
      const curl = u < 0 ? 0 : smooth(0, 0.22, u) * (1 - smooth(0.5, 0.88, u)), reachUp = u < 0 ? 0 : smooth(0.62, 0.9, u) * (1 - smooth(0.95, 1, u));
      const air = clamp(1 - L.lw, 0, 1), flexT = wRun * air * ((L.front ? -1.05 : -0.55) * curl + 0.22 * reachUp) - wAir * (L.front ? 0.45 : 0.3);
      L.pflex = (L.pflex || 0) + (flexT - (L.pflex || 0)) * damp(14, dt);
      L.paw.rotation.x = L.pflex; }
    L.dbg = [+pa.toFixed(3), L.peel, +(L.dst || 0).toFixed(3), +kc.toFixed(2), +wk.toFixed(2), L.locked ? 1 : 0];
  }
  if (DEBUG.slipOn) { player.updateMatrixWorld(true); for (const L of cat.legs) { L.pa = L.p >= 1 - A_PRE ? L.p - 1 : L.p; measureSlip(L, o.dz || 0, dt); if (L.tgt) { _slp.copy(L.contact); L.paw.localToWorld(_slp); L.err = _slp.distanceTo(L.tgt); } } }
  bodyForces(dt, o, wRun);
  _hs.copy(cat.neckBase).applyMatrix4(cat.chest.matrixWorld); HSTAB.y = _hs.y - surfY(_hs.x, _hs.z);   // where the neck's base would be without stabilising
  HSTAB.yf += (HSTAB.y - HSTAB.yf) * damp(2.2, dt);
  if (ws > 0.01) corrY += clamp(sum / ws, -0.12, 0.12) / SCALE * Math.min(1, ws) * damp(9, dt);
  if (rs > 0.01) corrY += clamp(rsum / rs, -0.1, 0.1) / SCALE * damp(3, dt);
  if (ws <= 0.01 && wRun < 0.3) corrY += (0 - corrY) * damp(3, dt);
  corrY = clamp(corrY, -0.35, 0.35);

  secondaryStep(dt); driveShapes(dt, wRun);
  const ao = { t, speed: o.speed, air: wAir, idle: wIdle, float: wFloat, dive: wDive };
  for (const a of cat.acc) if (a.update) a.update(ao);
  if (DEBUG.rec) {
    player.updateMatrixWorld(true);
    const row = { t, dt, speed: o.speed, corrY, tgt: Array.from(R), sp: Array.from(sp), paws: [], lw: cat.legs.map(L => L.lw), body: [], spine: [cat.hips.rotation.x, cat.lumbar.rotation.x, cat.mid.rotation.x, cat.thor.rotation.x, cat.chest.rotation.x, cat.neck.rotation.x] };
    cat.legs.forEach(L => { tmpV.copy(solePt); L.paw.localToWorld(tmpV); row.paws.push([tmpV.x, tmpV.y - surfY(tmpV.x, tmpV.z), tmpV.z]); });
    cat.body.getWorldPosition(tmpV2); row.body = [tmpV2.x, tmpV2.y - surfY(0, 0), tmpV2.z];
    cat.head.getWorldPosition(tmpV2); row.head = [tmpV2.x, tmpV2.y - surfY(0, 0), tmpV2.z];
    row.joints = cat.legs.map(L => L.j.map(b => b.rotation.x)); row.lock = cat.legs.map(L => [L.lx, L.lz]); row.dbg = cat.legs.map(L => L.dbg);
    row.tail = cat.tail.map(b => b.rotation.x);
    DEBUG.rec.push(row);
  }
}
function applyPose(Pp, t, dt, o) {
  const flex = Pp[FLEX];
  cat.body.position.set(0, 0.6 + Pp[BY] + corrY + SEC.heave, clamp(SEC.surge - SEC.surgeM, -0.05, 0.05));
  cat.body.rotation.set(Pp[BP], Pp[YAW], Pp[ROLL]);
  cat.hips.rotation.set(0.16 * flex, Pp[HIPY], Pp[TWS] * 0.7);
  // arching (flex>0) bends fully; stretching out (flex<0) a little less so the chest keeps reaching down
  const fC = flex > 0 ? flex : flex * 0.55, tyaw = -o.turn * 0.0035;
  // side-to-side bend (C-curve, strongest low in the back) and the chest counter-twisting against the pelvis
  const lat = Pp[LAT];
  cat.lumbar.rotation.set(-0.15 * fC, tyaw + 0.35 * lat, 0); cat.mid.rotation.set(-0.12 * fC, tyaw + 0.3 * lat, 0); cat.thor.rotation.set(-0.09 * fC, tyaw + 0.2 * lat, 0); cat.chest.rotation.set(-0.06 * fC, tyaw + 0.15 * lat, -Pp[TWS] * 0.55);
  // the trunk lengthens and shortens (mostly in the loin)
  cat.lumbar.position.z = -0.11 + 0.012 * flex; cat.mid.position.z = -0.11 + 0.008 * flex; cat.thor.position.z = -0.105 + 0.004 * flex;
  const chestComp = 0.18 * fC;   // front legs keep their world swing even though the chest now tips further
  // head floats: absorbs most (not all) of the body's pitch, with its own soft lag and a little bob
  // head stabilisation: a running cat keeps its head (and eyes) almost still while the body heaves underneath.
  // The neck cancels the chest's pitch, lateral bend and yaw, and dips/raises to soak up the chest's bounce;
  // the head then counter-rotates so its own pitch stays level.
  const chestPitch = Pp[BP] + 0.16 * flex - 0.42 * fC;
  HSTAB.dy = clamp(HSTAB.y - HSTAB.yf, -0.12, 0.12) * wRun;
  const bob = clamp(-HSTAB.dy / 0.2 * 0.35, -0.2, 0.2);
  // the cancelling part is applied directly (a spring here would lag the 5–6 Hz stride and make the head nod more, not less);
  // only the head's own intent (looking around, settling after landings) goes through the soft spring
  const nxCancel = -chestPitch * lerp(0.85, 0.97, wRun) + bob, nyCancel = -(Pp[YAW] + lat) * lerp(0.6, 0.95, wRun);
  const nxT = Pp[NX] + nxCancel * (1 - wRun), nyT = Pp[NY] + nyCancel * (1 - wRun);
  if (!neckS.init) { neckS.x = nxT; neckS.y = nyT; neckS.init = true; }
  { const n = Math.max(1, Math.ceil(dt * 240)), hh = dt / n, k = lerp(400, 260, wRun), z = lerp(0.7, 0.85, wRun), w = Math.sqrt(k);
    for (let i = 0; i < n; i++) { neckS.vx += (k * (nxT - neckS.x) - 2 * z * w * neckS.vx) * hh; neckS.x += neckS.vx * hh; neckS.vy += (k * (nyT - neckS.y) - 2 * z * w * neckS.vy) * hh; neckS.y += neckS.vy * hh; } }
  cat.neck.rotation.set(neckS.x + nxCancel * wRun, neckS.y + nyCancel * wRun, 0);
  // the neck's S-curve lengthens and shortens to hold the head's height while the chest heaves
  cat.neck.position.set(cat.neckBase.x, cat.neckBase.y + clamp(-HSTAB.dy * 1.0 / SCALE, -0.085, 0.085) * wRun, cat.neckBase.z);
  cat.headB.rotation.set(Pp[HX] - bob * wRun * 0.9, Pp[HY], Pp[HZ] - Pp[ROLL] * 0.6 * wRun);
  for (let li = 0; li < 4; li++) {
    const L = cat.legs[li], base = L.front ? (L.side < 0 ? FL : FR) : (L.side < 0 ? HL : HR), n = L.front ? 3 : 4;
    for (let i = 0; i < n; i++) { L.fk[i] = Pp[base + i] + (i === 0 && L.front ? chestComp : 0); L.j[i].rotation.set(L.fk[i], 0, 0); }
    if (L.front) {
      // the shoulder blade does ~40-50% of the forelimb's fore-aft swing (it rotates on the ribcage, carrying the shoulder
      // joint with it); the shoulder joint keeps the rest. Under load the trunk sinks between the blades, so they rise.
      L.fkMean = L.fkMean == null ? L.fk[0] : L.fkMean + (L.fk[0] - L.fkMean) * damp(1.2, dt);
      const scK = gBlend(G0 => G0.scap) * wRun, scRot = clamp((L.fk[0] - L.fkMean) * scK, -0.6, 0.6);
      L.sc.rotation.set(scRot, 0, 0);
      L.sc.position.set(L.scBase.x, L.scBase.y + 0.022 * L.lw * wRun, L.scBase.z + 0.01 * Math.sin(scRot));
      L.fk[0] -= scRot; L.j[0].rotation.x = L.fk[0];
    }
    // paws land toward the midline while running, splay a little otherwise
    L.j[0].rotation.y = 0; L.j[0].rotation.z = L.side * (Pp[SPREAD] - 0.075 * wRun);
    const a = Pp[base];
    const st = L.front ? 0.08 * clamp(a - 0.55, 0, 0.9) - 0.035 * L.lw * wRun : 0.07 * clamp(-a - 0.45, 0, 0.8) - 0.03 * L.lw * wRun;
    L.stretch += (st - L.stretch) * damp(14, dt);
    if (L.front) {
      L.j[1].position.y = -0.26 * (1 + L.stretch); L.j[2].position.y = -0.22 * (1 + L.stretch * 0.7);

    } else { L.j[1].position.y = -HFEM * (1 + L.stretch); L.j[2].position.y = -HTIB * (1 + L.stretch * 0.8); }
  }
  for (let i = 0; i < TSN; i++) {
    tx[i] = i === 0 ? Pp[TB] : Pp[TC] + Pp[TW] * Math.sin(tailPh - i * 0.55);
    ty[i] = (i === 0 ? Pp[TY] : Pp[TY] * 0.12) + 0.08 * Math.sin(animTime * 2.1 - i * 0.55) + wRun * 0.14 * Math.sin(TAU * t - i * 0.5);
  }
  tailSpring(tx, ty, dt);
  for (let i = 0; i < TSN; i++) cat.tail[i].rotation.set(tsx[i], tsy[i], 0);
  earT -= dt; if (earT < 0) { earT = rand(1.5, 4); earTwitch = 1; }
  earTwitch = Math.max(0, earTwitch - dt * 6);
  cat.ears.forEach((e, i) => { e.rotation.x = Pp[EAR] + (i === 0 ? earTwitch * 0.5 : 0); });
  blinkT -= dt; if (blinkT < 0) { blinkT = rand(2, 5); blinkHold = 0.13; }
  blinkHold -= dt;
  const ey = Pp[EYE] * (blinkHold > 0 ? 0.12 : 1);
  cat.eyes.forEach(e => { e.scale.y += (ey - e.scale.y) * damp(30, dt); });
}

// =====================================================================
//  RAGDOLL — Verlet point masses on every joint, rigid bones, soft joint
//  resistance + angle limits, collides with the hill and obstacles; the
//  result is written back onto Sam's skeleton.
// =====================================================================
const RD = { on: false, p: [], q: [], r: [], cons: [], drive: [], ids: null, t: 0 };
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _mb = new THREE.Matrix4(), _va = new V3(), _vb = new V3(), _vc = new V3();
function ragdollStart(vel, spin) {
  player.updateMatrixWorld(true);
  RD.p = []; RD.q = []; RD.r = []; RD.cons = []; RD.drive = []; RD.t = 0;
  const add = (obj, local, r) => { const v = local ? local.clone() : new V3(); obj.localToWorld(v); RD.p.push(v); RD.q.push(v.clone()); RD.r.push(r); return RD.p.length - 1; };
  const c = cat;
  const iH = add(c.hips, null, 0.2), iL = add(c.lumbar, null, 0.2), iM = add(c.mid, null, 0.21), iT = add(c.thor, null, 0.21), iC = add(c.chest, null, 0.22), iN = add(c.neck, null, 0.13), iHd = add(c.head, null, 0.22);
  const legIdx = c.legs.map(L => { const ids = L.j.map(b => add(b, null, 0.05)); ids.push(add(L.j[L.j.length - 1], new V3(0, -0.07, -0.05), 0.05)); return ids; });
  const tIdx = c.tail.map(b => add(b, null, 0.05)); tIdx.push(add(c.tail[c.tail.length - 1], new V3(0, 0, 0.09), 0.04));
  RD.ids = { iH, iM, iC, iN, iHd, legIdx, tIdx };
  const P0 = RD.p;
  const link = (a, b, lo = 1, hi = 1, k = 1) => { const d = P0[a].distanceTo(P0[b]); RD.cons.push([a, b, d, d * lo, d * hi, k]); };
  const limitTriple = (a, b, c2, lo, k) => { const l1 = P0[a].distanceTo(P0[b]), l2 = P0[b].distanceTo(P0[c2]); const rest = P0[a].distanceTo(P0[c2]); RD.cons.push([a, c2, rest, Math.abs(l1 - l2) + lo * Math.min(l1, l2), (l1 + l2) * 0.995, k]); };
  // spine & head
  link(iH, iL); link(iL, iM); link(iM, iT); link(iT, iC); link(iC, iN); link(iN, iHd);
  link(iH, iM, 0.9, 1.01, 0.12); link(iL, iT, 0.9, 1.01, 0.12); link(iM, iC, 0.9, 1.01, 0.12); link(iH, iC, 0.82, 1.02, 0.1); link(iT, iN, 0.85, 1.03, 0.08); link(iC, iHd, 0.75, 1.04, 0.06);
  // shoulders/hips braced to the torso (resists twisting), legs chained with joint limits
  const [fl, fr, hl, hr] = legIdx;
  for (const L of [fl, fr]) { link(L[0], iC); link(L[0], iM, 0.95, 1.05, 0.6); link(L[0], iN, 0.9, 1.08, 0.3); }
  for (const L of [hl, hr]) { link(L[0], iH); link(L[0], iM, 0.95, 1.05, 0.6); }
  link(fl[0], fr[0]); link(hl[0], hr[0]); link(fl[0], hl[0], 0.92, 1.04, 0.3); link(fr[0], hr[0], 0.92, 1.04, 0.3); link(fl[0], hr[0], 0.92, 1.04, 0.3); link(fr[0], hl[0], 0.92, 1.04, 0.3);
  for (const L of legIdx) {
    for (let i = 0; i < L.length - 1; i++) link(L[i], L[i + 1]);
    for (let i = 0; i < L.length - 2; i++) limitTriple(L[i], L[i + 1], L[i + 2], 0.35, 0.035);
  }
  limitTriple(iC, fl[0], fl[1], 0.3, 0.02); limitTriple(iC, fr[0], fr[1], 0.3, 0.02); limitTriple(iH, hl[0], hl[1], 0.3, 0.02); limitTriple(iH, hr[0], hr[1], 0.3, 0.02);
  link(tIdx[0], iH); link(tIdx[0], iM, 0.95, 1.05, 0.5);
  for (let i = 0; i < tIdx.length - 1; i++) link(tIdx[i], tIdx[i + 1]);
  for (let i = 0; i < tIdx.length - 2; i++) limitTriple(tIdx[i], tIdx[i + 1], tIdx[i + 2], 0.45, 0.025);
  // bones to drive: [bone, particle at bone, particle at child]
  RD.drive = [[c.hips, iH, iL], [c.lumbar, iL, iM], [c.mid, iM, iT], [c.thor, iT, iC], [c.chest, iC, iN], [c.neck, iN, iHd]];
  c.legs.forEach((L, li) => L.j.forEach((b, i) => RD.drive.push([b, legIdx[li][i], legIdx[li][i + 1]])));
  c.tail.forEach((b, i) => RD.drive.push([b, tIdx[i], tIdx[i + 1]]));
  for (const d of RD.drive) { const b = d[0], child = b.children.find(x => x.isBone); d.push((child ? child.position : (b === c.neck ? c.head.position : (b.parent === c.tail[7] || c.tail.includes(b) ? new V3(0, 0, 0.09) : new V3(0, -0.07, -0.05)))).clone().normalize()); }
  // initial velocity: carry Sam's motion plus a tumble
  let com = new V3(); P0.forEach(p => com.add(p)); com.multiplyScalar(1 / P0.length);
  const dt0 = 1 / 60;
  for (let i = 0; i < P0.length; i++) { const r = _va.subVectors(P0[i], com); const v = _vb.copy(vel).add(_vc.crossVectors(spin, r)); RD.q[i].copy(P0[i]).addScaledVector(v, -dt0); }
  RD.on = true;
}
function ragdollStep(dt) {
  const n = 3, h = Math.min(dt, 1 / 30) / n, g = 26;
  for (let s = 0; s < n; s++) {
    for (let i = 0; i < RD.p.length; i++) {
      const p = RD.p[i], q = RD.q[i];
      const vx = (p.x - q.x) * 0.996, vy = (p.y - q.y) * 0.996, vz = (p.z - q.z) * 0.996;
      q.copy(p); p.x += vx; p.y += vy - g * h * h; p.z += vz;
    }
    for (let it = 0; it < 8; it++) {
      for (const c of RD.cons) {
        const a = RD.p[c[0]], b = RD.p[c[1]];
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        let target = d < c[3] ? c[3] : d > c[4] ? c[4] : d, k = 1;
        if (target === d) { target = d + (c[2] - d) * c[5]; k = 1; }   // inside limits: soft pull back to rest (joint resistance)
        const f = (d - target) / d * 0.5 * k;
        a.x += dx * f; a.y += dy * f; a.z += dz * f; b.x -= dx * f; b.y -= dy * f; b.z -= dz * f;
      }
      for (let i = 0; i < RD.p.length; i++) {
        const p = RD.p[i], q = RD.q[i], r = RD.r[i];
        const gy = surfY(p.x, p.z) + r + floorAt(p.x, p.z, p.y - surfY(p.x, p.z) + 0.5);
        if (p.y < gy) {
          const vy = p.y - q.y; p.y = gy; q.y = p.y + vy * 0.25;
          q.x += (p.x - q.x) * 0.22; q.z += (p.z - q.z) * 0.22;           // ground friction
        }
        for (const o of obstacles) {
          if (o.dead || !o.parts) continue;
          const base = surfY(o.x, o.z) + o.y;
          for (const q of o.parts) {
            if (q.off || p.y > base + q.top + r || p.y < base + q.bot - r) continue;
            const hh = partDist(p.x, p.z, p.x, p.z, o, q, o.z), R = q.r || 0, rr = r * 0.6;
            if (hh.d >= rr) continue;
            const dist = hh.d + R;
            if (dist > 1e-4) { const nx = (p.x - hh.cx) / dist, nz = (p.z - hh.cz) / dist; p.x = hh.cx + nx * (R + rr); p.z = hh.cz + nz * (R + rr); }
            else { const ox = o.x + (q.dx || 0); p.x = ox + Math.sign(p.x - ox || 1) * ((q.hx || R) + rr); }
          }
        }
      }
    }
  }
  RD.t += dt;
  writeRagdoll();
}
function writeRagdoll() {
  const { iH, iC, legIdx } = RD.ids, Pp = RD.p;
  // body orientation from the torso points
  const f = _va.subVectors(Pp[iC], Pp[iH]).normalize();
  const side = _vb.subVectors(Pp[legIdx[1][0]], Pp[legIdx[0][0]]).add(_vc.subVectors(Pp[legIdx[3][0]], Pp[legIdx[2][0]])).normalize();
  const Zx = f.clone().negate(), X = side.addScaledVector(Zx, -side.dot(Zx)).normalize(), Y = new V3().crossVectors(Zx, X);
  _mb.makeBasis(X, Y, Zx); rig.quaternion.setFromRotationMatrix(_mb);
  cat.body.rotation.set(0, 0, 0); cat.body.position.set(0, 0.6, 0); SEC.surge = SEC.heave = 0;
  player.position.copy(Pp[iH]).sub(_vc.set(0, 0.6 * SCALE, 0.22 * SCALE).applyQuaternion(rig.quaternion));
  player.updateMatrixWorld(true);
  for (const [b, ia, ib, rest] of RD.drive) {
    b.parent.getWorldQuaternion(_qa).invert();
    const d = _va.subVectors(Pp[ib], Pp[ia]).normalize().applyQuaternion(_qa);
    b.quaternion.setFromUnitVectors(rest, d);
    b.updateMatrixWorld(true);
  }
  cat.headB.rotation.set(0, 0, 0);
  cat.eyes.forEach(e => { e.scale.y += (0.18 - e.scale.y) * 0.2; });
}
function ragdollCentroid(out) { out.set(0, 0, 0); for (const p of RD.p) out.add(p); return out.multiplyScalar(1 / RD.p.length); }

// ---------------- audio ----------------
let actx = null, master = null, masterLP = null, windGain = null, noiseBuf = null, muted = store.get('muted', false);
function initAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    master = actx.createGain(); master.gain.value = muted ? 0 : 0.6; masterLP = actx.createBiquadFilter(); masterLP.type = 'lowpass'; masterLP.frequency.value = 22000; master.connect(masterLP); masterLP.connect(actx.destination);
    const len = actx.sampleRate * 2; noiseBuf = actx.createBuffer(1, len, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = actx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    windGain = actx.createGain(); windGain.gain.value = 0;
    src.connect(f); f.connect(windGain); windGain.connect(master); src.start();
  } catch (e) { actx = null; }
}
function tone(f1, f2, dur, type = 'sine', vol = 0.25, delay = 0) {
  if (!actx) return;
  const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, type = 'lowpass', f2) {
  if (!actx) return;
  const t = actx.currentTime, s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur);
}
function meow(pitch = 1, dur = 0.45, vol = 0.18) {
  if (!actx) return;
  const t = actx.currentTime, o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(480 * pitch, t); o.frequency.linearRampToValueAtTime(760 * pitch, t + dur * 0.3); o.frequency.linearRampToValueAtTime(430 * pitch, t + dur);
  f.type = 'bandpass'; f.Q.value = 3;
  f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2000, t + dur * 0.35); f.frequency.linearRampToValueAtTime(800, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.04); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
const sfx = {
  step: () => noise(0.035, 0.05, 1200),
  jump: () => tone(500, 950, 0.1, 'triangle', 0.14),
  twist: () => { noise(0.25, 0.18, 600, 'bandpass', 3000); meow(1.35, 0.22, 0.1); },
  dive: () => tone(900, 300, 0.25, 'sine', 0.08),
  land: k => noise(0.1 + k * 0.1, 0.15 + k * 0.25, 700),
  slide: () => noise(0.3, 0.15, 1800, 'bandpass', 500),
  can: () => { tone(1568, 1568, 0.06, 'square', 0.06); tone(2093, 2093, 0.12, 'triangle', 0.1, 0.05); },
  whoosh: () => noise(0.22, 0.2, 400, 'bandpass', 2400),
  ramp: () => { tone(220, 880, 0.35, 'triangle', 0.12); meow(1.25, 0.3, 0.12); },
  crash: () => { noise(0.45, 0.55, 500); meow(0.8, 0.6, 0.22); },
  thud: () => noise(0.08, 0.25, 300),
  scramble: () => { for (let i = 0; i < 4; i++) setTimeout(() => noise(0.04, 0.12, 900 + i * 200), i * 60); },
  buy: () => { [659, 784, 1047].forEach((f, i) => tone(f, f, 0.12, 'triangle', 0.14, i * 0.07)); },
  milestone: () => { [523, 659, 784].forEach((f, i) => tone(f, f, 0.15, 'triangle', 0.15, i * 0.09)); }
};
const ICON = {
  head: '<svg viewBox="0 0 24 24" fill="none" stroke="#3A1E0C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h12v9H3z"/><path d="M15 11l6-3v9l-6-3"/></svg>',
  chase: '<svg viewBox="0 0 24 24" fill="none" stroke="#3A1E0C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  snd: '<svg viewBox="0 0 24 24" fill="none" stroke="#3A1E0C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9c1.5 1.5 1.5 4.5 0 6M19 6c3 3 3 9 0 12"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="#3A1E0C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
};
function setMute(m) { muted = m; store.set('muted', m); $('muteBtn').innerHTML = m ? ICON.mute : ICON.snd; if (master) master.gain.value = m ? 0 : 0.6; }
setMute(muted);

//#include obstacles.js

// ---------------- progressive spawning ----------------
let lastFree = 2, seen = {};
const UNLOCK = { kicker: 120, logplat: 220, shelf: 380, tall: 700, boulder: 250, fence: 300, arch: 450, sheep: 650, bale: 950, haystack: 1400, double: 2000 };
const intro = { tall: 'Big crate stacks — scramble up!', arch: 'Low branches — slide under! ↓', sheep: 'Sheep crossing!', bale: 'Rolling hay!', haystack: 'Haystacks ahead!', double: 'Double rows!' };
function unlocked(k) { const ok = dist >= UNLOCK[k]; if (ok && !seen[k] && intro[k]) { seen[k] = 1; toast(intro[k]); } return ok; }
function gap() { return lerp(30, 12.5, smooth(0, 5000, dist)) * rand(0.88, 1.15); }
function blockerCount() {
  let n = 1;
  if (Math.random() < Math.min(0.85, 0.2 + dist / 2000)) n++;
  if (Math.random() < Math.min(0.7, dist / 4000)) n++;
  if (dist > 2500 && Math.random() < Math.min(0.5, (dist - 2500) / 5000)) n++;
  return n;
}
function blockerType() {
  const opts = ['tree', 'tree', 'bush', 'rock'];
  if (dist >= UNLOCK.boulder) opts.push('boulder');
  if (dist >= UNLOCK.haystack) opts.push('haystack');
  return opts[randInt(opts.length)];
}
function canLine(x, z, n) { for (let i = 0; i < n; i++) addObs('can', x, z - i * 3.2, 0.75); }
function row(z, free) {
  const others = [0, 1, 2, 3, 4].filter(i => i !== free).sort(() => Math.random() - 0.5);
  const n = blockerCount();
  for (let i = 0; i < n; i++) addObs(blockerType(), LANES[others[i]] + rand(-0.3, 0.3), z + rand(-1.5, 1.5));
  if (Math.random() < 0.5) canLine(LANES[free], z + 4, 2 + randInt(4));
}
function platformPattern(z) {
  const L = randInt(5), x = LANES[L], r = Math.random();
  const can = (xx, zz, y) => addObs('can', xx, zz, y);
  if (dist >= UNLOCK.kicker && r < 0.28) {
    addObs('kicker', x, z);
    for (let i = 1; i <= 7; i++) { const t = i * 0.13; can(x, z - 2.5 - Math.max(speed, 16) * t, 1.7 + 0.75 + 11 * t - 14 * t * t); }
  } else if (dist >= UNLOCK.logplat && r < 0.5) {
    addObs('logplat', x, z - 3.5);
    for (let i = 0; i < 4; i++) can(x, z - 1.5 - i * 1.8, 1.07 + 0.75);
  } else if (dist >= UNLOCK.shelf && r < 0.68) {
    addObs('shelf', x, z - 1.8);
    if (Math.random() < 0.5) { addObs('crate1', x, z - 2.4); can(x, z - 2.4, 1.45 + 1.25 + 0.75); }
    can(x, z - 1.2, 1.45 + 0.75); can(x, z - 4.5, 2.6); can(x, z - 6.5, 2.2);
  } else {
    const tall = dist >= UNLOCK.tall && Math.random() < 0.45;
    if (tall) unlocked('tall');
    const n = tall ? 3 : 2;
    for (let k = 1; k <= n; k++) for (let d = 0; d < 2; d++) { const zz = z - ((k - 1) * 2 + d) * 1.6; addObs('crate' + k, x, zz); if (d) can(x, zz, k * 1.25 + 0.75); }
    const zEnd = z - (2 * n - 1) * 1.6;
    for (let i = 1; i <= 4; i++) can(x, zEnd - 1.5 - i * 2.4, n * 1.25 + 1.2 - i * 0.25);
  }
  // hazards elsewhere so the platform lane is the smart line
  const others = [0, 1, 2, 3, 4].filter(i => Math.abs(i - L) > 1);
  for (const i of others) if (Math.random() < Math.min(0.75, 0.3 + dist / 3000)) addObs(blockerType(), LANES[i] + rand(-0.3, 0.3), z - rand(0, 3));
  lastFree = L;
  return 6;
}
function spawnPattern(z) {
  const r = Math.random();
  if (Math.random() < 0.2) return platformPattern(z);
  const pFence = dist < UNLOCK.fence ? 0 : Math.min(0.14, 0.06 + dist / 30000);
  const pArch = dist < UNLOCK.arch ? 0 : Math.min(0.12, 0.05 + (dist - UNLOCK.arch) / 30000);
  const pRamp = 0.1;
  const pSheep = dist < UNLOCK.sheep ? 0 : Math.min(0.13, 0.05 + (dist - UNLOCK.sheep) / 8000);
  const pBale = dist < UNLOCK.bale ? 0 : Math.min(0.11, 0.04 + (dist - UNLOCK.bale) / 8000);
  let acc = pFence;
  if (r < acc) { unlocked('fence'); addObs('fence', 0, z); if (Math.random() < 0.6) addObs('can', LANES[randInt(5)], z, 2.0); return 0; }
  if (r < (acc += pArch)) { unlocked('arch'); addObs('arch', 0, z); if (Math.random() < 0.7) addObs('can', LANES[randInt(5)], z, 0.4); return 0; }
  if (r < (acc += pRamp)) {
    const L = randInt(5), x = LANES[L]; addObs('ramp', x, z);
    for (let i = 1; i <= 6; i++) { const t = i * 0.15; addObs('can', x, z - 1.7 - Math.max(speed, 16) * t, 1.15 + 0.75 + 12 * t - 14 * t * t); }
    const others = LANES.filter((_, i) => Math.abs(i - L) > 1);
    if (others.length && Math.random() < 0.7) addObs(Math.random() < 0.6 ? 'tree' : 'bush', others[randInt(others.length)], z - rand(0, 4));
    lastFree = L; return 0;
  }
  if (r < (acc += pSheep)) { unlocked('sheep'); const n = 1 + (dist > 1800 && Math.random() < 0.5 ? 1 : 0); for (let i = 0; i < n; i++) addObs('sheep', rand(-LIM, LIM), z - i * 8); return 0; }
  if (r < (acc += pBale)) { unlocked('bale'); const a = randInt(5); addObs('bale', LANES[a], z); if (dist > 1600 && Math.random() < 0.5) addObs('bale', LANES[(a + 2 + randInt(2)) % 5], z - 6); return 0; }
  const free = dist > 3000 ? clamp(lastFree + randInt(3) - 1, 0, 4) : clamp(lastFree + randInt(5) - 2, 0, 4); lastFree = free;
  row(z, free);
  if (dist >= UNLOCK.double && Math.random() < Math.min(0.45, (dist - UNLOCK.double) / 5000)) {
    unlocked('double'); const f2 = clamp(free + (Math.random() < 0.5 ? -1 : 1), 0, 4); lastFree = f2; row(z - rand(8, 10), f2); return 10;
  }
  return 0;
}

//#include stages.js

// =====================================================================
//  GAME STATE, UI, SHOP
// =====================================================================
let state = 'menu';
let px = 0, vx = 0, h = 0, vy = 0, grounded = true, speed = 0, dist = 0, tAlive = 0, sliding = false;
let prevDive = false, canDouble = false, coyote = 0, jumpBuf = 0, airTime = 0, twistT = 0, twistDir = 1, floating = false, diving = false;
let cans = 0, spawnTimer = 0, crashT = 0, nextMilestone = 500, leanZ = 0, leanY = 0, slopePitch = 0;
let camRoll = 0;
const camFx = { trauma: 0, fovKick: 0, bob: 0, yaw: 0, pitch: -0.12 };
const camPos = new V3(4, 3, -3), camLook = new V3(0, 1, 0), camPosT = new V3(), camLookT = new V3(), rdC = new V3(), camPosV = new V3(), camLookV = new V3(), headF = new V3(), prevFwd = new V3(0, 0, -1), curFwd = new V3();
let headFInit = false, wasRel = false;
const camOff = new V3(), lookOff = new V3();

const panels = ['menu', 'shop', 'over', 'paused', 'settings', 'levelup', 'dev', 'tutorial', 'guide'];
function show(id) { panels.forEach(p => $(p).classList.toggle('hidden', p !== id)); const inRun = state === 'play' || state === 'crash' || state === 'paused'; $('hud').classList.toggle('hidden', !inRun); $('puHud').classList.toggle('hidden', !inRun); if (id === 'paused') renderMissions($('pMissions'), { live: true }); }
function toast(text) { const t = $('toast'); t.textContent = text; t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); }
function refreshMenu() { $('menuBest').textContent = best + ' m'; $('menuWallet').textContent = '🥫 ' + wallet; $('hudBest').textContent = best; if (typeof renderHome === 'function' && state === 'menu') renderHome(); }
let shopTab = 'hats';
function renderShop() {
  $('shopWallet').textContent = wallet;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === shopTab));
  const list = $('itemList'); list.innerHTML = '';
  if (shopTab === 'pu') {
    const lv = store.get('pu', {}), need = PU_LVL;
    for (const k of Object.keys(PU)) {
      const l = lv[k] || 0, cost = 60 + l * 70, locked = PROG.level < need[k], max = l >= 5;
      const btn = locked ? `<button disabled>Lv ${need[k]}</button>` : max ? `<button disabled>Max</button>` : `<button data-act="up" data-id="${k}" data-cost="${cost}" ${wallet < cost ? 'disabled' : ''}>🥫 ${cost}</button>`;
      const row = document.createElement('div'); row.className = 'item' + (locked ? ' lock' : '');
      row.innerHTML = `<span class="ic">${PU[k].icon}</span><div class="nm"><b>${PU[k].name}</b><small>${locked ? 'Unlocks at level ' + need[k] : puDur(k).toFixed(1) + ' s'} <span class="pips">${'●'.repeat(l)}${'○'.repeat(5 - l)}</span></small></div>${btn}`;
      list.appendChild(row);
    }
    return;
  }
  const slot = SLOT[shopTab];
  for (const it of SHOP[shopTab]) {
    const own = ownedItems.includes(it.id), on = equip[slot] === it.id, locked = it.lvl && PROG.level < it.lvl;
    const btn = locked ? `<button disabled>Lv ${it.lvl}</button>` : on ? `<button class="wearing" data-act="off" data-slot="${slot}">Take off</button>` : own ? `<button data-act="wear" data-slot="${slot}" data-id="${it.id}">Wear</button>` : `<button data-act="buy" data-slot="${slot}" data-id="${it.id}" data-cost="${it.cost}" ${wallet < it.cost ? 'disabled' : ''}>🥫 ${it.cost}</button>`;
    const row = document.createElement('div'); row.className = 'item' + (locked ? ' lock' : '');
    row.innerHTML = `<span class="ic">${it.icon}</span><div class="nm"><b>${it.name}</b><small>${locked ? 'Reach level ' + it.lvl : on ? 'Wearing' : own ? 'Owned' : 'Cosmetic'}</small></div>${btn}`;
    list.appendChild(row);
  }
}
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { shopTab = b.dataset.tab; renderShop(); } });
$('itemList').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const { act, id, slot } = b.dataset;
  if (act === 'up') { const cost = +b.dataset.cost; if (wallet < cost) return; wallet -= cost; const lv = store.get('pu', {}); lv[id] = (lv[id] || 0) + 1; store.set('pu', lv); sfx.buy(); store.set('wallet', wallet); renderShop(); refreshMenu(); return; }
  if (act === 'buy') { const cost = +b.dataset.cost; if (wallet < cost) return; wallet -= cost; ownedItems.push(id); equip[slot] = id; sfx.buy(); }
  else if (act === 'wear') { equip[slot] = id; meow(1.15, 0.3, 0.12); }
  else if (act === 'off') equip[slot] = null;
  buildAccessories();
  store.set('wallet', wallet); store.set('items', ownedItems); store.set('equip', equip);
  renderShop(); refreshMenu();
});
function setCam(m) { if (camMode !== m && state === 'play') toast(m === 'head' ? 'Head cam' : 'Chase cam'); camMode = m; store.set('cam', m); $('camBtn').innerHTML = m === 'head' ? ICON.head : ICON.chase; }
$('camBtn').onclick = () => setCam(camMode === 'head' ? 'chase' : 'head');
$('camBtn').innerHTML = camMode === 'head' ? ICON.head : ICON.chase;
$('playBtn').onclick = () => start();
$('againBtn').onclick = () => start();
$('shopBtn').onclick = () => { initAudio(); state = 'shop'; renderShop(); show('shop'); };
$('shopBack').onclick = () => { state = 'menu'; refreshMenu(); show('menu'); };
$('setBtn').onclick = () => { initAudio(); state = 'settings'; applySettings(); show('settings'); };
$('setBack').onclick = () => { state = 'menu'; refreshMenu(); show('menu'); };
$('luBtn').onclick = () => { if (lvlFrom === 'over') { state = 'over'; renderMissions($('oMissions'), {}); $('oLvl').textContent = PROG.level; show('over'); } else { state = 'menu'; refreshMenu(); show('menu'); } };
let lvlFrom = 'menu';
$('menuBtn').onclick = () => toMenu();
$('resumeBtn').onclick = () => togglePause();
$('quitBtn').onclick = () => toMenu();
$('muteBtn').onclick = () => { initAudio(); setMute(!muted); };
$('pauseBtn').onclick = () => togglePause();

//#include progress.js
//#include dev.js
//#include pounce.js
//#include ambience.js

function resetPlayer() {
  RD.on = false; px = 0; vx = 0; h = 0; vy = 0; grounded = true; sliding = false; twistT = 0; corrY = 0; floorH = 0; floorPrev = 0; floorRate = 0; onSolid = false; climbT = 0; lookT = 0; lookNext = rand(4, 8);
  rig.quaternion.identity(); leanZ = 0; leanY = 0; player.position.set(0, surfY(0, 0), 0);
  springInit = false; neckS.init = false;
  if (cat) for (const L of cat.legs) { L.locked = false; L.lw = 0; L.released = false; }
}
function resetRun() {
  clearObs(); resetPlayer();
  pounceReset(); mariachiT = 0; if (MARI.built) setOutfit(false); CUT.on = false; CUT.w = 0;
  stageT = 0; worldT = 0; lap = 0; gating = false; gateObj = null; transitioned = false; fadeK = 0; fadeTarget = 0; rareSpawned = false;
  magnetT = shieldT = catnipT = invulnT = 0; shieldMesh.visible = false;
  if (curStage !== 'fields' || season) applyStage('fields', false);
  U.uPatio.value.set(1e7, 1e7);
}
function start() {
  initAudio(); resetRun();
  dist = 0; tAlive = 0; cans = 0; speed = 0; jumpBuf = 0; nextMilestone = 500; lastFree = 2; seen = {};
  statsRun = { reach_fields: 1 }; runMissionDone = [];
  prefill();
  state = 'play'; show(null); $('gifts').textContent = 0;
  $('stageChip').textContent = STAGES.fields.icon + ' ' + STAGES.fields.name; $('stageBar').style.width = '0%'; document.body.classList.remove('winter');
  showStageCard('fields', false);
  meow('meow', 0.15);   // "let's go!"
}
function toMenu() { state = 'menu'; resetRun(); idle.cur = 'stand'; idle.blend = 1; idle.left = 2; refreshMenu(); show('menu'); }
function togglePause() {
  if (state === 'play') { state = 'paused'; show('paused'); wwFlush(); }
  else if (state === 'paused') { state = 'play'; show(null); lastTime = performance.now(); }
}
let crashMsg = '', crashRT = 0;
const CRASH_LEN = 3.3;
// time-scale curve over real seconds since impact
function crashTS(r) {
  if (r < 0.85) return 0.06;                                // super slow the instant he hits
  return lerp(0.06, 1, Math.pow(smooth(0.85, 1.7, r), 1.5)); // then accelerates back to full speed as he flies off
}
function slowmoFx(rdt) {
  const on = state === 'crash' ? 1 - smooth(1.5, 2.3, crashRT) : 0;
  const lb = $('letterbox');
  if (lb) { lb.style.setProperty('--lb', (on * 9).toFixed(2) + 'vh'); lb.style.opacity = on > 0.01 ? 1 : 0; }
  if (masterLP) masterLP.frequency.value = lerp(22000, 700, on);
}
function crash(o) {
  if (DEBUG.god || invulnT > 0 || pouncing()) return;
  state = 'crash'; crashT = 0; crashRT = 0; camFx.trauma = 0.7; sfx.crash(); meow('sad', 1.9); tone(110, 38, 1.6, 'sine', 0.35); noise(1.4, 0.18, 300, 'lowpass', 90);   // deep slowed-down boom
  crashMsg = (o && o.def && o.def.msg) || '';
  if (o && o.def && o.def.splash) { sfx2.splash(); emitDust(40, px, surfY(px, 0) + h + 1, 0, 2.2); }
  const fwd = Math.max(4, speed * 0.4);
  ragdollStart(new V3(vx * 0.6, Math.max(vy, 0) + 4.5, -fwd), new V3(-rand(5, 8), rand(-2, 2), -vx * 0.25 + rand(-2, 2)));
  emitDust(36, px, surfY(px, 0), 0, 1.8);
}
function gameOver() {
  state = 'over';
  const d = Math.floor(dist), isBest = d > best;
  if (isBest) { best = d; store.set('best', best); }
  wallet += cans; store.set('wallet', wallet);
  statsRun.dist = d;
  const res = endRunProgress(statsRun);
  if (!statsRun.dev) wwSubmitScore(d);
  wwFlush();   // save at the end of every run
  $('oDist').textContent = d + ' m'; $('oGifts').textContent = '🥫 ' + cans; $('oBest').textContent = best + ' m';
  $('oMsg').textContent = crashMsg; $('oStage').textContent = STAGE_ORDER.filter(id => statsRun['reach_' + id]).map(id => STAGES[id].icon).join(' ');
  $('oNew').classList.toggle('hidden', !isBest);
  $('oLvl').textContent = PROG.level;
  renderMissions($('oMissions'), { newly: res.newly });
  { const done = PROG.missions.filter(m => m.done).length, nu = nextUnlock(), hero = nu.find(u => u.big) || nu[0];
    $('oNext').innerHTML = (res.paid ? `<b class="paid">+${res.paid} 🥫 mission rewards</b>` : '') + (res.lvlUp ? `<span>All 3 done — <b>level up!</b></span>` : `<span>${done}/3 done · ${3 - done} more to unlock <b>${hero.ic} ${hero.t}</b></span>`); }
  refreshMenu();
  statsRun = null;
  if (res.lvlUp) { lvlFrom = 'over'; levelUp(); setTimeout(() => { if (state === 'over') { state = 'levelup'; show('levelup'); } }, 900); }
  show('over');
}
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') togglePause(); });

// ---------------- input ----------------
const keys = {};
let showFps = false, upEdge = false;
const isUpKey = k => k === 'arrowup' || k === 'w' || k === ' ';
const isDownKey = k => k === 'arrowdown' || k === 's';
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
  keys[k] = true; if (e.repeat) return;
  if (k === 'p' || k === 'escape') { togglePause(); return; }
  if (k === 'm') { initAudio(); setMute(!muted); return; }
  if (k === 'c') { setCam(camMode === 'head' ? 'chase' : 'head'); return; }
  if (k === 'f') { SETTINGS.fps = !SETTINGS.fps; applySettings(); return; }
  if ((k === ' ' || k === 'enter') && (state === 'menu' || state === 'over')) { start(); return; }
  if ((k === ' ' || k === 'enter') && state === 'levelup') { $('luBtn').click(); return; }
  if (k === 'e' || k === 'x' || k === 'shift') { tryPounce(); return; }
  if (isUpKey(k)) upEdge = true;
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const touches = new Map(), cv = renderer.domElement;
cv.addEventListener('touchstart', e => { e.preventDefault(); initAudio(); for (const t of e.changedTouches) touches.set(t.identifier, { x: t.clientX, y: t.clientY, y0: t.clientY, mode: null }); }, { passive: false });
cv.addEventListener('touchmove', e => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const s = touches.get(t.identifier); if (!s) continue; s.x = t.clientX; s.y = t.clientY;
    if (!s.mode && s.y0 - t.clientY > 35) { s.mode = 'up'; upEdge = true; }
    else if (!s.mode && t.clientY - s.y0 > 35) s.mode = 'down';
    else if (s.mode === 'up' && t.clientY - s.y0 > 10) { s.mode = 'down'; }
    else if (s.mode === 'down' && s.y0 - t.clientY > 35) { s.mode = 'up'; upEdge = true; s.y0 = t.clientY + 35; }
  }
}, { passive: false });
const endTouch = e => { for (const t of e.changedTouches) touches.delete(t.identifier); };
cv.addEventListener('touchend', endTouch); cv.addEventListener('touchcancel', endTouch);
const input = { steer: 0, up: false, down: false };
function readInput() {
  let s = 0, up = false, down = false;
  if (keys.arrowleft || keys.a) s -= 1;
  if (keys.arrowright || keys.d) s += 1;
  if (keys.arrowup || keys.w || keys[' ']) up = true;
  if (keys.arrowdown || keys.s) down = true;
  for (const t of touches.values()) { if (!t.mode) s += t.x < innerWidth / 2 ? -1 : 1; else if (t.mode === 'up') up = true; else down = true; }
  pollPad(); s += pad.steer; up = up || pad.up; down = down || pad.down;
  input.steer = clamp(s, -1, 1); input.up = up; input.down = down;
}

// =====================================================================
//  MOVEMENT
// =====================================================================
const G = 28, JUMP_V = 8.6, DOUBLE_V = 8.0;
let floorH = 0, floorPrev = 0, floorRate = 0, onSolid = false, climbT = 0, climbW = 0, lastLaunch = 1;
function climbOnto(top) {
  vy = Math.sqrt(2 * G * Math.max(0.3, top - h + 0.28)); grounded = false; canDouble = true; airTime = 0; climbT = 0.42; sliding = false;
  sfx.scramble(); emitDust(10, px, surfY(px, 0) + h, -0.4, 0.9); camFx.trauma += 0.08; bump('climbs');
}
function updatePlayer(dt) {
  const sx = input.steer;
  const maxS = (10 + speed * 0.17) * (sliding ? 0.65 : 1);
  vx += (sx * maxS - vx) * damp(grounded ? (sliding ? 5 : 9) : 6.5, dt);
  px += vx * dt;
  if (Math.abs(px) > LIM) { px = Math.sign(px) * LIM; vx *= -0.2; }
  if (upEdge) jumpBuf = 0.13;
  upEdge = false;
  coyote = grounded ? 0.1 : coyote - dt;
  if (jumpBuf > 0 && (grounded || coyote > 0)) {
    vy = JUMP_V * (mariachiT > 0 ? 1.28 : 1); grounded = false; coyote = 0; canDouble = true; jumpBuf = 0; airTime = 0; sliding = false;
    sfx.jump(); camFx.trauma += 0.05; bump('jumps');
  } else if (jumpBuf > 0 && !grounded && canDouble && airTime > 0.08) {
    vy = DOUBLE_V * (mariachiT > 0 ? 1.2 : 1); canDouble = false; jumpBuf = 0; twistT = 0.001; twistDir = sx || (Math.random() < 0.5 ? -1 : 1);
    sfx.twist(); camFx.trauma += 0.16; camFx.fovKick = 7; bump('twists');
  }
  jumpBuf -= dt;
  floating = false; diving = false;
  // under a table: a low one keeps Sam crouched in his slide; his head can't go through the underside
  const ceil = underUpdate();
  forcedSlide = ceil < RUN_H + 0.04;
  // walkable surfaces under / just ahead of Sam
  const fl = floorAt(px, 0), flSol = lastSol, ahead = floorAt(px, -Math.max(0.6, speed * dt * 1.6)), wasOn = onSolid;
  const rateBefore = floorRate;
  if (Math.abs(fl - floorPrev) < 0.5) floorRate += ((fl - floorPrev) / Math.max(dt, 1e-3) - floorRate) * damp(25, dt); else floorRate = 0;
  floorPrev = fl;
  climbT = Math.max(0, climbT - dt);
  if (grounded) {
    if (ahead > Math.max(h, fl) + 0.55) climbOnto(ahead);         // a wall/face ahead: scramble up it
    else if (fl >= h - 0.3) { if (fl > 0) { h = fl; onSolid = true; if (flSol) { lastLaunch = flSol.launch || 1; if (flSol.bounce) bounceOff(flSol.bounce); } } else onSolid = false; }
    else {                                                         // ran off the end of something
      grounded = false; coyote = 0.1; canDouble = true; airTime = 0;
      vy = Math.max(0, rateBefore) * (wasOn ? lastLaunch : 1);
      if (vy > 6) { sfx.ramp(); toast('BIG AIR!'); camFx.fovKick = 6; bump('bigair'); }
      onSolid = false;
    }
  } else if (ahead > Math.max(h, fl) + 0.35 && vy < 6 && ahead < 4.2) climbOnto(ahead); // hit a face mid-air: grab and scramble up
  else if (climbT > 0 && fl > 0 && h >= fl - 0.08 && vy < 3.5) { h = fl; vy = 0; grounded = true; onSolid = true; airTime = 0; landK = 0.5; landT = 0.15; } // mantle onto the top
  floorH = fl;
  if (!grounded) {
    airTime += dt;
    let g = PO.t > 0 ? G * 0.62 : G;
    if (vy > 0 && input.up) g *= 0.55;
    if (vy <= 0 && input.up && !input.down) { g *= 0.3; floating = true; bump('glideT', dt); }
    if (input.down) { g *= 2.6; diving = true; }
    else if (mariachiT > 0 && vy <= 0) { g = G * 0.3; floating = true; }   // the sombrero catches the air
    vy -= g * dt;
    vy = Math.max(vy, floating ? (mariachiT > 0 ? -3.2 : -4.5) : diving ? -28 : -22);
    h += vy * dt;
    if (diving && !prevDive) sfx.dive();
    if (h <= floorH && vy <= 0) {
      const impact = -vy; h = floorH; vy = 0; grounded = true; airTime = 0; onSolid = floorH > 0;
      if (onSolid && flSol && flSol.bounce) { bounceOff(flSol.bounce, impact); return; }
      landK = clamp(impact / 12, 0.4, 1.5); landT = 0.22;
      camFx.trauma += clamp(impact / 40, 0.03, 0.55); sfx.land(clamp(impact / 25, 0, 1));
      emitDust(10 + Math.round(impact), px, surfY(px, 0) + h, 0.2, 0.8 + impact * 0.05);
    }
  }
  prevDive = diving;
  if (ceil < Infinity) { const room = ceil - (forcedSlide ? SLIDE_H : RUN_H); if (h > room) { h = Math.max(floorH, room); if (vy > 0) { vy = -1; camFx.trauma += 0.12; sfx.land(0.3); } } }
  if (DEBUG.trace) DEBUG.trace.push([+h.toFixed(2), +floorH.toFixed(2), +vy.toFixed(1), grounded ? 1 : 0, climbT > 0 ? 1 : 0]);
  if (twistT > 0) { twistT += dt / 0.5; if (twistT >= 1) twistT = 0; }
  const wasSliding = sliding;
  sliding = grounded && (input.down || forcedSlide);
  if (sliding) bump('slideT', dt);
  if (sliding && !wasSliding) { sfx.slide(); emitDust(12, px, surfY(px, 0) + h, 0.4, 1); }
  if (sliding && Math.random() < 0.6) emitDust(1, px + rand(-0.3, 0.3), surfY(px, 0) + h, 0.5, 0.6);
}
// Sam's hitbox is measured from his skeleton every frame: a capsule from nose to rump (so it leans and
// stretches with the gait, dives and slides), bottom = lowest paw, top = top of head / back.
// It is inset a little everywhere so near-misses that *look* clear always are.
const SB = { ax: 0, az: -0.5, bx: 0, bz: 0.42, bot: 0.12, top: 1.28, r: 0.21 }, _sb = new V3(), _sb2 = new V3();
function samBounds() {
  const S = SCALE, gl = v => v.y - surfY(v.x, v.z);   // height above the terrain right under that point
  cat.head.getWorldPosition(_sb); const hr = 0.17 * cat.head.scale.x * S;
  SB.ax = _sb.x; SB.az = _sb.z - hr * 0.55;
  let top = gl(_sb) + hr * 0.78;
  cat.chest.getWorldPosition(_sb2); top = Math.max(top, gl(_sb2) + 0.19 * S);
  cat.hips.getWorldPosition(_sb2); top = Math.max(top, gl(_sb2) + 0.17 * S);
  SB.bx = _sb2.x; SB.bz = _sb2.z + 0.1 * S;
  let low = gl(_sb2) - 0.12 * S;
  for (const L of cat.legs) { _sb.copy(solePt); L.paw.localToWorld(_sb); low = Math.min(low, gl(_sb)); }
  SB.bot = low + 0.07; SB.top = top - 0.06;
  return SB;
}
function collide() {
  const B = samBounds(), rc = B.r, bot = B.bot;
  // holding a slide on the ground counts as fully ducked even while the pose is still blending down (fast approach, late press)
  const top = grounded && (sliding || input.down) ? Math.min(B.top, SLIDE_H - 0.02) : B.top;
  const ax = B.ax, az = B.az, bx = B.bx, bz = B.bz, c1 = az, c2 = bz;
  for (const o of obstacles) {
    if (o.dead) continue;
    const hb = o.hb;
    if (hb.kind === 'pick') {
      if (Math.abs(o.x - px) < (magnetT > 0 ? 0 : 0.95) && o.z > -1.0 && o.zPrev < 1.0 && Math.abs(o.y - (h + 0.6)) < 1.15) grabCan(o);
      continue;
    }
    if (o.def && o.def.touch) o.def.touch(o, bot, top);
    if (!o.parts) continue;
    const reach = o.reach != null ? o.reach : (o.reach = o.parts.reduce((m, q) => Math.max(m, Math.abs(q.dz || 0) + (q.half || q.hz || q.r || 0)), 0));
    if (o.zPrev > 2.5 + reach || o.z < -3.5 - reach) continue;
    let minD = 99, vert = false;
    for (const q of o.parts) {
      if (q.off) continue;
      if (!(bot < q.top + o.y - (q.top < 1.4 ? 0.04 : 0) && top > q.bot + o.y + (q.bot > 0.3 ? 0.02 : 0))) continue;   // a whisker of grace on grazing contacts
      vert = true;
      const steps = Math.max(1, Math.ceil(Math.abs(o.z - o.zPrev) / 0.3));
      for (let k = 1; k <= steps; k++) {
        const oz = lerp(o.zPrev, o.z, k / steps);
        const r = partDist(ax, c1, bx, c2, o, q, oz);
        minD = Math.min(minD, r.d - rc);
        if (r.d < rc) {
          if (shieldT > 0 || catnipT > 0 || PO.t > 0) { if (PO.t > 0) pounceHit(o); smashObs(o); break; }
          DEBUG.lastHit = { type: o.type, q, h, bot, top, ax, bx }; crash(o); return;
        }
      }
      if (o.dead) break;
    }
    checkNearMiss(o, vert ? minD : 9);
  }
}
function checkNearMiss(o, gapD) {
  if (o.passed || o.z < 0.6) return;
  o.passed = true;
  if (gapD < 0.6) { camFx.trauma += 0.12; sfx.whoosh(); bump('near'); }
}
function scrollWorld(dz, dt) {
  scroll += dz;
  updateHill(); syncUniforms(); U.uTime.value = animTime;
  updateDecor(dz);
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i]; o.zPrev = o.z; o.z += dz + o.vz * dt * (dz > 0 ? 1 : 0);
    if (o.z > NEAR) { releaseObs(i); continue; }
    if (o.type === 'sheep') {
      o.x += o.vx * dt;
      if (Math.abs(o.x) > LIM) { o.x = Math.sign(o.x) * LIM; o.vx = -o.vx; o.mesh.userData.yaw.rotation.y = o.vx > 0 ? -Math.PI / 2 : Math.PI / 2; }
      o.ph += dt * 9; const L = o.mesh.userData.legs;
      for (let j = 0; j < 4; j++) L[j].rotation.x = Math.sin(o.ph + (j === 0 || j === 3 ? 0 : Math.PI)) * 0.5;
    }
    if (o.def && o.def.update && !o.fly) o.def.update(o, dt, dz);
    if (o.fly) { const f = o.fly; f.vy -= 26 * dt; o.x += f.vx * dt; o.y += f.vy * dt; o.z += f.vz * dt; f.rx = (f.rx || 0) + f.sx * dt; f.rz = (f.rz || 0) + f.sz * dt; if (o.y < -6) { o.mesh.visible = false; } }
    placeObs(o);
    if (o.fly) { o.mesh.rotation.x += o.fly.rx; o.mesh.rotation.z = o.fly.rz; }
    if (o.type === 'can') { const s = o.mesh.userData.spin; s.rotation.set(0.35, s.rotation.y + dt * 2.5, 0); s.position.y = Math.sin(scroll * 0.15 + o.x) * 0.1; }
    if (o.type === 'bale') o.mesh.userData.spin.rotation.x -= (dz + o.vz * dt) / 0.6;
  }
  updateDust(dt, dz);
}

// =====================================================================
//  CAMERAS — head-cam (locked to Sam's head & gaze) and chase-cam,
//  both with roll, FOV kicks, impact shake, footfall bob.
// =====================================================================
const shakeN = (t, s) => Math.sin(t * 31.7 + s) * 0.5 + Math.sin(t * 57.3 + s * 2.1) * 0.3 + Math.sin(t * 91.1 + s * 3.7) * 0.2;
const headW = new V3(), fwd = new V3(), _cd = new V3();
function updateCamera(dt, gy) {
  camFx.trauma = Math.max(0, Math.min(1, camFx.trauma) - dt * 1.5);
  camFx.fovKick += (0 - camFx.fovKick) * damp(4, dt);
  camFx.bobImp = (camFx.bobImp || 0) * Math.exp(-14 * dt);                // footfall bump eases in and out instead of snapping
  camFx.bob += (camFx.bobImp - camFx.bob) * damp(22, dt);
  const spK = smooth(16, 32, speed);
  const sh = camFx.trauma * camFx.trauma;
  let roll = 0, fov = 64, rate = 7, relMode = false;
  if (state === 'menu' || state === 'shop' || state === 'settings' || state === 'levelup') {
    const a = 0.75 + Math.sin(animTime * 0.22) * 0.4, wide = innerWidth > 720;
    const R = wide ? 4.3 : 4.3 + 2.4 * clamp(innerHeight / innerWidth - 1, 0, 1.2);
    camPosT.set(px + Math.sin(a) * R, gy + 1.45 + (R - 3.2) * 0.25, -Math.cos(a) * R);
    camLookT.set(px, gy + 0.75, -0.1); fov = wide ? 45 : 64; rate = 3;
    camera.setViewOffset(innerWidth, innerHeight, wide ? innerWidth * 0.2 : 0, wide ? 0 : innerHeight * 0.2, innerWidth, innerHeight);
  } else {
    if (camera.view && camera.view.enabled) camera.clearViewOffset();
    if (state === 'cutscene') {   // one continuous glide around Sam's face — no cuts
      const u = CUT.t / CUT.dur; cat.head.getWorldPosition(_cw);
      // starts behind him (where the run camera is), swings wide around his left side and settles in front of his face
      const a = lerp(2.7, 0.3, sstep(clamp(u * 1.35, 0, 1))) - 0.25 * smooth(0.75, 0.86, u) - 2.75 * sstep(clamp((u - 0.86) / 0.14, 0, 1));   // …and finally carries on round his right side back to the running view
      const R = lerp(3.4, 1.9, sstep(clamp(u * 1.2, 0, 1))) + 1.1 * smooth(0.66, 0.85, u) + 0.6 * smooth(0.86, 1, u);      // eases back for the outfit reveal
      const up = (0.45 + 0.35 * Math.sin(Math.min(1, u * 1.2) * Math.PI)) * (1 - smooth(0.62, 0.8, u)) - 0.05 * smooth(0.62, 0.8, u) + 1.6 * smooth(0.88, 1, u);   // and down to eye level, under the brim
      camPosT.set(_cw.x - Math.sin(a) * R, _cw.y + up, _cw.z - Math.cos(a) * R);
      camLookT.set(_cw.x, _cw.y - 0.1 + 0.12 * smooth(0.62, 0.8, u), _cw.z); rate = lerp(4, 9, smooth(0.82, 0.9, u)); fov = 46;   // tighter follow on the final sweep so it tracks the arc instead of cutting through him
    } else if (state === 'crash' || state === 'over') {
      ragdollCentroid(rdC);
      // slow-mo: swing low and close around the tumbling cat from behind to his side, then pull back out as time speeds up
      const r = state === 'crash' ? crashRT : 9, k = smooth(1.2, 2.4, r), side = px > 0 ? -1 : 1;
      const a = lerp(0.15, 1.35, sstep(clamp(r / 1.5, 0, 1))) * side, R = lerp(3.2, 3.8, smooth(0.3, 1.8, r));
      _cd.set(rdC.x + Math.sin(a) * R, rdC.y + 0.55 + 0.2 * smooth(0, 1.5, r), rdC.z + Math.cos(a) * R);
      camPosT.set(rdC.x + 1.9, rdC.y + 1.7, rdC.z + 3.3).lerp(_cd, 1 - k); camLookT.copy(rdC); camLookT.y += 0.1 * (1 - k);
      rate = state === 'crash' ? lerp(7, 5, k) : 3; fov = lerp(46, 55, k);
      if (r < 0.1) camFx.fovKick = -4;   // punch in on the hit
    } else if (camMode === 'head') {
      cat.head.getWorldPosition(headW);
      if (!headFInit) { headF.copy(headW); headFInit = true; }
      headF.x += (headW.x - headF.x) * damp(lerp(20, 9, spK), dt); headF.y += (headW.y - headF.y) * damp(lerp(7, 3.2, spK), dt); headF.z += (headW.z - headF.z) * damp(lerp(20, 8, spK), dt);   // filter out gallop bob, harder at speed
      headW.copy(headF);
      const lookOut = lookDir * lookW * (1.5 + 0.95 + 0.18) * (1 - wIdle);
      cat.head.getWorldDirection(_hd);                                   // head's +z; Sam looks along -z
      camFx.hy = (camFx.hy == null ? Math.atan2(_hd.x, _hd.z) : camFx.hy + (Math.atan2(_hd.x, _hd.z) - camFx.hy) * damp(lerp(9, 4, spK), dt));
      const headYaw = camFx.hy;   // stride-rate head wobble is filtered out before it can swing the view
      const yawT = clamp(headYaw - lookOut, -0.9, 0.9);
      const pitchT = -0.13 + slopePitch * 0.55 + (grounded ? 0 : clamp(vy * 0.012, -0.16, 0.1)) - wDive * 0.22 + wFloat * 0.06 + sp[NX] * 0.2 * (1 - 0.6 * spK) - wSlide * 0.05;
      camFx.yaw += (yawT - camFx.yaw) * damp(lerp(4.5, 3.2, spK), dt); camFx.pitch += (pitchT - camFx.pitch) * damp(lerp(3.5, 2.4, spK), dt);
      fwd.set(-Math.sin(camFx.yaw) * Math.cos(camFx.pitch), Math.sin(camFx.pitch), -Math.cos(camFx.yaw) * Math.cos(camFx.pitch));
      const portrait = clamp(innerHeight / innerWidth - 0.8, 0, 1.2);
      const mk = mariachiT > 0 ? 1 : 0;   // the sombrero is wide: pull the head-cam up and back so it never blocks the view
      const back = 3.1 + portrait * 1.25 + clamp((speed - 15) / 25, 0, 1) * 0.5 + wDive * 0.35 + mk * 1.3, up = 1.2 + portrait * 0.4 - wSlide * 0.25 + mk * 0.9;
      camPosT.copy(headW).addScaledVector(fwd, -back); camPosT.y += up;
      camLookT.copy(headW).addScaledVector(fwd, 7); camLookT.y -= 0.05;
      relMode = true;
      roll = -vx * 0.006 - sp[ROLL] * 0.3 * (1 - 0.75 * spK) - (twistT > 0 ? Math.sin(twistT * Math.PI) * 0.05 * twistDir : 0);
      fov = 66 + clamp(speed - 15, 0, 25) * 0.5 + wDive * 9 - wFloat * 4; rate = 6.5;
    } else {
      camPosT.set(px * 0.75 + vx * 0.06, surfY(0, 0) + 3.9 + h * 0.35, 7.2);
      camLookT.set(px * 0.7 + vx * 0.32, surfY(0, -12) + 0.6 + h * 0.3, -12);
      roll = -vx * 0.006; fov = 60 + clamp(speed - 15, 0, 25) * 0.4 + wDive * 6; rate = 4.5;
    }
  }
  // critically damped springs: smooth start, smooth stop, no snapping.
  // Head-cam springs the camera's offset from Sam (so it never falls behind when he darts sideways);
  // other cameras spring their absolute position.
  const n = Math.max(1, Math.ceil(dt * 240)), hh = dt / n, w1 = rate, w2 = rate * 1.25;
  if (relMode) {
    if (!wasRel) { camOff.subVectors(camPos, headF); lookOff.subVectors(camLook, headF); }
    camPosT.sub(headF); camLookT.sub(headF);
    for (let i = 0; i < n; i++) {
      camPosV.addScaledVector(_va.subVectors(camPosT, camOff).multiplyScalar(w1 * w1).addScaledVector(camPosV, -2 * w1), hh); camOff.addScaledVector(camPosV, hh);
      camLookV.addScaledVector(_vb.subVectors(camLookT, lookOff).multiplyScalar(w2 * w2).addScaledVector(camLookV, -2 * w2), hh); lookOff.addScaledVector(camLookV, hh);
    }
    camPos.addVectors(headF, camOff); camLook.addVectors(headF, lookOff);
  } else {
    if (wasRel) { camPosV.set(0, 0, 0); camLookV.set(0, 0, 0); }
    for (let i = 0; i < n; i++) {
      camPosV.addScaledVector(_va.subVectors(camPosT, camPos).multiplyScalar(w1 * w1).addScaledVector(camPosV, -2 * w1), hh); camPos.addScaledVector(camPosV, hh);
      camLookV.addScaledVector(_vb.subVectors(camLookT, camLook).multiplyScalar(w2 * w2).addScaledVector(camLookV, -2 * w2), hh); camLook.addScaledVector(camLookV, hh);
    }
  }
  wasRel = relMode;
  camRoll += (roll - camRoll) * damp(5, dt); roll = camRoll;
  const minY = surfY(camPos.x, camPos.z) + 0.35; if (camPos.y < minY) camPos.y = minY;
  const tt = animTime;
  camera.position.set(camPos.x + shakeN(tt * 0.8, 1) * sh * 0.24, camPos.y + shakeN(tt * 0.8, 2) * sh * 0.24 - camFx.bob, camPos.z + shakeN(tt * 0.8, 3) * sh * 0.16);
  roll += shakeN(tt, 4) * sh * 0.05;
  camera.up.set(Math.sin(roll), Math.cos(roll), 0);
  camera.lookAt(camLook);
  if (DEBUG.cam) { const c = DEBUG.cam; camera.up.set(0, 1, 0); camera.position.set(px + c[0], gy + h + c[1], c[2]); camera.lookAt(px + c[3], gy + h + c[4], c[5]); fov = c[6] || 50; }
  fov += camFx.fovKick;
  // motion blur amount from speed, dives, FOV kicks and how fast the view is turning
  camera.getWorldDirection(curFwd);
  const turnX = (curFwd.x - prevFwd.x), turnY = (curFwd.y - prevFwd.y); prevFwd.copy(curFwd);
  const playing = state === 'play';
  const sTarget = playing ? clamp((speed - 14) / 26, 0, 1) * 0.07 + wDive * 0.035 + camFx.fovKick * 0.004 + (grounded ? 0 : 0.01) : 0;
  post.strength += (sTarget - post.strength) * damp(6, dt);
  const k = playing ? 1 : 0.3;
  post.dir.x += (clamp(-turnX * 0.9, -0.025, 0.025) * k - post.dir.x) * damp(10, dt); post.dir.y += (clamp(turnY * 0.9, -0.025, 0.025) * k - post.dir.y) * damp(10, dt);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * damp(6, dt); camera.updateProjectionMatrix(); }
}

// =====================================================================
//  MAIN LOOP
// =====================================================================
let forcedSlide = false, mTick = 0, lastTime = performance.now(), lastScore = -1, lastSpeed = -1, lastSteep = -1, fpsT = 0, fpsN = 0;
function frame(now) {
  if (!window.__SS_OK) { window.__SS_OK = true; const be = document.getElementById('bootErr'); if (be) be.remove(); }
  const t0 = performance.now();
  const raw = Math.max(0, (now - lastTime) / 1000); lastTime = now;
  const rdt = Math.min(raw, 1 / 20) * (DEBUG.ts || 1);
  // crash slow-motion: a beat at full speed for the impact, a near-freeze, a long slow tumble, then time snaps back
  if (state === 'crash') crashRT += rdt;
  const slowK = state === 'crash' ? crashTS(crashRT) : state === 'play' && PO.wind > 0 ? 0.22 : 1;
  const dt = rdt * slowK;
  trackPerf(raw);
  if (showFps) { fpsT += raw; fpsN++; if (fpsT > 0.5) { $('fps').textContent = `${Math.round(fpsN / fpsT)} fps · ${DEBUG.calls} calls · q${qLevel}`; fpsT = 0; fpsN = 0; } }
  if (state === 'paused') { renderFrame(); return; }
  readInput();

  if (state === 'play') {
    tAlive += dt;
    const base = Math.min(38, 9.5 + tAlive * 0.46);   // starts at a trot, canters by ~10 s, flat-out gallop by ~30 s
    const target = base * (0.72 + slopeRaw * 1.7) * (sliding ? 1.08 : 1) * (catnipT > 0 ? 1.3 : 1) * (mariachiT > 0 ? 1.12 : 1);
    speed += (target - speed) * damp(tAlive < 1.5 ? 2.2 : 1.2, dt);
    if (DEBUG.speedOverride != null) speed = DEBUG.speedOverride;
  } else if (state === 'crash' || state === 'over') speed *= Math.exp(-6 * dt);
  else if (state !== 'cutscene') speed += (0 - speed) * damp(3, dt);
  const dz = DEBUG.freezeT != null || state === 'cutscene' ? 0 : speed * dt;

  if (state === 'play') {
    dist += dz; updatePlayer(dt);
    spawnTimer -= dz;
    if (spawnTimer <= 0) { const extra = spawnNext(SPAWN_Z); spawnTimer = gap() + extra; }
    stageUpdate(dt); tickPU(dt);
    if ((mTick += dt) > 0.25) { mTick = 0; checkMissionsLive(); }
  } else if (state === 'cutscene') cutsceneFrame(dt);
  else if (state === 'crash') { crashT += dt; if (crashRT > CRASH_LEN) gameOver(); }
  else if (state === 'menu' || state === 'shop' || state === 'settings' || state === 'levelup') { px += (0 - px) * damp(3, dt); vx = 0; }
  trackerUpdate(dt);
  scrollWorld(dz, dt);
  pounceTick(rdt, dt, dz); airFrame(dt, dz); musicFrame(); farSounds(dt);
  if (state === 'play') {
    collide();
    if (dist >= nextMilestone) { toast(nextMilestone + ' m down!'); sfx.milestone(); nextMilestone += 500; }
  }

  const gy = surfY(px, 0);
  if (RD.on) {
    ragdollStep(dt);
    cat.stars.visible = RD.t > 0.8;
    if (cat.stars.visible) { cat.head.getWorldPosition(tmpV); cat.stars.children.forEach((s, i) => { const a = animTime * 3 + i * TAU / 4; s.position.set(tmpV.x + Math.cos(a) * 0.45, tmpV.y + 0.5 + Math.sin(animTime * 6 + i) * 0.05, tmpV.z + Math.sin(a) * 0.45); s.rotation.y = animTime * 4; }); }
  } else {
    cat.stars.visible = false;
    player.position.set(px, gy + h, 0);
    slopePitch += (slopeAt(px, 0) + (onSolid && grounded ? -Math.atan(floorRate / Math.max(speed, 4)) * 0.8 : 0) - slopePitch) * damp(6, dt);
    leanZ += (-vx * 0.022 - leanZ) * damp(10, dt);
    leanY += (-vx * 0.028 - leanY) * damp(10, dt);
    // every so often Sam glances back over his shoulder
    if (state === 'play' && grounded && !sliding && climbT <= 0) { lookNext -= dt; if (lookNext <= 0) { lookT = 1.25; lookDir = Math.random() < 0.5 ? -1 : 1; lookNext = rand(6, 12); } }
    lookT = Math.max(0, lookT - dt);
    const lookTarget = lookT > 0 ? Math.pow(Math.sin(Math.PI * (1 - lookT / 1.25)), 0.6) : 0;
    lookW += (lookTarget - lookW) * damp(7, dt);
    climbW += ((climbT > 0 ? 1 : 0) - climbW) * damp(14, dt);
    // no flip: a gentle nose-up surge and a small lean toward the steer side, both easing back to level
    const twistK = twistT > 0 ? Math.sin(Math.PI * twistT) : 0;
    rig.rotation.set((grounded ? slopePitch : slopePitch * 0.4) - 0.16 * twistK + PO.pitch, leanY, leanZ - 0.14 * twistDir * twistK * (Math.abs(input.steer) > 0.1 ? 1 : 0.3), 'YXZ');
    animateCat(dt, {
      speed: state === 'play' ? speed : 0,
      airborne: !grounded && state === 'play', vy, idle: state === 'menu' || state === 'shop' || state === 'settings' || state === 'levelup',
      slide: (sliding || (PO.wind > 0 && grounded)) && state === 'play', float: floating, dive: diving, steer: input.steer * (state === 'play' ? 1 : 0),
      twist: twistT, turn: vx, climb: climbW, dz: state === 'play' ? dz : 0, emit: state === 'play' && grounded && !sliding, sound: state === 'play'
    });
  }
  updateCamera(state === 'crash' ? rdt : dt, gy);   // the camera moves in real time, so it glides while the world crawls
  slowmoFx(rdt);
  LOOK.uLT.value = animTime % 1e4;
  { // where the sun sits on screen, for the light rays
    _v.copy(camera.position).addScaledVector(sunDir, 500).project(camera); camera.getWorldDirection(_va); const f = _va.dot(sunDir);
    FX.sun.set(_v.x * 0.5 + 0.5, _v.y * 0.5 + 0.5, ENV.indoor || f < 0.05 ? 0 : smooth(0.05, 0.45, f) * (1 - nightK));
  }
  sun.target.position.set(camera.position.x, camera.position.y - 4, camera.position.z - 10); sun.position.copy(sun.target.position).addScaledVector(lightDir, 30);
  envFrame(dt); fadeUpdate(dt); devFrame();

  if (windGain) windGain.gain.value = state === 'play' ? 0.03 + speed * 0.003 + (grounded ? 0 : 0.04) : 0.02;
  if (state === 'play' || state === 'crash') {
    const s = Math.floor(dist); if (s !== lastScore) { $('score').textContent = s; lastScore = s; }
    const k = Math.round(speed * 2); if (k !== lastSpeed) { $('speed').textContent = k; lastSpeed = k; }
    const st = Math.round(Math.atan(slopeNow) * 57.3); if (st !== lastSteep) { $('steep').textContent = st; lastSteep = st; }
  }
  DEBUG.js = (DEBUG.js || 0) * 0.95 + (performance.now() - t0) * 0.05;
  renderFrame();
  gfxCheck(Math.min(raw, 0.1));
}
addEventListener('pointerdown', () => { try { window.focus(); } catch (e) {} }, { once: true });   // inside an iframe, take keyboard focus on the first click
addEventListener('resize', () => fitView());
if (window.ResizeObserver) new ResizeObserver(() => fitView()).observe(document.documentElement);

buildCat();
// pre-compile shader variants so nothing hitches mid-run
{
  applyStage('fields', false);
  Object.keys(HB).concat(Object.keys(OBJ)).forEach((t, i) => addObs(t, 0, -30 - (i % 40) * 3));
  camera.position.set(0, 5, 9); camera.lookAt(0, 0, -12);
  renderer.compile(scene, camera);
  clearObs();
}
applySettings(); refreshMenu(); show('menu'); wwHello();
if (!store.get('tutDone', 0)) { state = 'tutorial'; showTutorial(); }
if (isTouch) $('touchHint').classList.remove('hidden'); else $('touchHint').classList.add('hidden');
renderer.setAnimationLoop(frame);
// test hook
window.__dd = { scene, camera, renderer, get py() { return player.position.y; }, fast() { tAlive = 70; }, look() { lookT = 1.25; lookDir = 1; }, post, get onSolid() { return onSolid; }, get floorH() { return floorH; }, platform(z) { platformPattern(z); }, addObs, clearObs, start, crash, DEBUG, idle, get state() { return state; }, set state(s) { state = s; }, setDist(d) { dist = d; }, equip(slot, id) { equip[slot] = id; buildAccessories(); }, info: () => renderer.info.render, keys, setIdle(n) { idle.prev = idle.cur; idle.cur = n; idle.u = 0; idle.blend = 1; idle.left = 99; }, get h() { return h; }, get speed() { return speed; }, stage(id, w) { clearObs(); applyStage(id, w); stageT = 0; prefill(); }, setWorldT(t) { worldT = t; }, get worldT() { return worldT; }, PROG, STAGES, get curStage() { return curStage; }, get stageT() { return stageT; }, set stageT(v) { stageT = v; }, gameOver, get statsRun() { return statsRun; }, levelUp, renderHome, activatePU, obstacles, ENV, prefill, spawnNext, samBounds, DEV, GS, SLIP, HSTAB, get cat() { return cat; }, pedGroup, get gaitG() { return gaitG; }, set speedK(v) { DEBUG.speedOverride = v; }, makeObj, HB, SOLID, SCALE, get px() { return px; }, set px(v) { px = v; }, OBJ, patioRun: z => patioRun(z), extraBackyard: z => extraBackyard(z), get crashRT() { return crashRT; }, get scroll() { return scroll; }, U, PO, tryPounce, FX, GFX, BAKE, LOOK, freezeQ() { warmup = 1e9; GFX.step = 9; } };
})();
