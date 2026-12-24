// =====================================================================
//  POUNCE — Sam's own ability. Close calls, cans and tricks fill the paw
//  meter; when it's full, press E (or X / Shift, Ⓧ on a pad, or tap the paw).
//  Time drops to a crawl while he coils, then he launches: a long, low leap
//  that smashes whatever is in the way, pulls in cans and pays out per hit.
// =====================================================================
const PO = { m: 0, t: 0, wind: 0, v: 0, hits: 0, k: 0, pitch: 0, ring: 0, was: false };
const PO_LEN = 1.35, PO_WIND = 0.34;
const PO_GAIN = { near: 0.2, cans: 0.018, twists: 0.05, climbs: 0.04, bigair: 0.1, wickets: 0.15, fish: 0.4, bounces: 0.05 };
const pouncing = () => PO.t > 0 || PO.wind > 0;
function pounceGain(k, n) {
  if (!PO_GAIN[k] || pouncing()) return;
  PO.m = Math.min(1, PO.m + PO_GAIN[k] * n);
}
function tryPounce() {
  if (state !== 'play' || pouncing()) return;
  const el = $('pounce');
  if (PO.m < 1) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); return; }
  PO.wind = PO_WIND; PO.hits = 0; PO.m = 0; sliding = false;
  tone(90, 240, 0.4, 'sawtooth', 0.05); tone(180, 520, 0.36, 'sine', 0.12); noise(0.35, 0.12, 500, 'bandpass', 2400);
}
function pounceLaunch() {
  PO.t = PO_LEN; PO.v = Math.max(26, speed * 1.5 + 5);
  vy = 7.4; grounded = false; onSolid = false; canDouble = true; coyote = 0; airTime = 0;
  camFx.fovKick = 16; camFx.trauma += 0.4; bump('pounces'); meow('excited', 0.05);
  noise(0.7, 0.45, 3000, 'bandpass', 400); tone(420, 90, 0.5, 'triangle', 0.22);
  emitDust(34, px, surfY(px, 0) + h, 0.4, 2); PO.ring = 0.001; poRing.position.set(px, surfY(px, 0) + h + 0.08, 0);
  for (const p of poTrail) p.n = 0;
}
function pounceEnd(landed) {
  PO.t = 0; invulnT = Math.max(invulnT, 0.9); speed = Math.min(speed, PO.v * 0.75);
  if (landed) { PO.ring = 0.001; poRing.position.set(px, surfY(px, 0) + h + 0.08, 0); camFx.trauma += 0.45; tone(130, 40, 0.4, 'sine', 0.35); noise(0.3, 0.3, 700); emitDust(40, px, surfY(px, 0) + h, 0, 2.4); }
  if (PO.hits > 0) { const pay = PO.hits * PO.hits + PO.hits * 2; addCans(pay, `🐾 POUNCE ×${PO.hits}!  +${pay}`); }
}
// ---- looks: twin light trails, a shockwave ring, claw slashes, streaking air ----
const poAdd = (o = {}) => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }, o));
const PT_N = 30;
const poTrail = [-1, 1].map(side => {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(PT_N * 6), col = new Float32Array(PT_N * 6), idx = [];
  for (let i = 0; i < PT_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
  const m = new THREE.Mesh(g, poAdd({ vertexColors: true })); m.frustumCulled = false; m.visible = false; m.userData.noShadow = true; scene.add(m);
  return { side, m, pos, col, pts: Array.from({ length: PT_N }, () => new V3()), n: 0 };
});
const poRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40, 1), poAdd({ color: 0xffc46b })); poRing.rotation.x = -Math.PI / 2; poRing.visible = false; scene.add(poRing);
const poHalo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), poAdd({ map: dotTex, color: 0xff9a3c, opacity: 0 })); poHalo.visible = false; scene.add(poHalo);
const poLines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.025, 5), poAdd({ color: 0xfff0d0, opacity: 0.35 }), 34); poLines.frustumCulled = false; poLines.visible = false; scene.add(poLines);
const poL = Array.from({ length: 34 }, () => ({ a: rand(0, 6.28), r: rand(1.6, 4.5), z: rand(-40, 6) }));
const clawTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.shadowColor = '#ffb347'; g.shadowBlur = 9;
  for (let i = 0; i < 4; i++) { const x = 24 + i * 24, o = Math.abs(i - 1.5) * 7; g.beginPath(); g.moveTo(x + 16, 10 + o); g.quadraticCurveTo(x + 14, 64, x - 14, 118 - o); g.quadraticCurveTo(x + 3, 64, x + 16, 10 + o); g.fill(); }
  return new THREE.CanvasTexture(c);
})();
const poClaws = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), poAdd({ map: clawTex, opacity: 0, depthTest: false })); m.visible = false; m.renderOrder = 5; scene.add(m); return { m, t: 0 }; });
function pounceHit(o) {
  PO.hits++; bump('pounceHits');
  const c = poClaws.find(q => q.t <= 0) || poClaws[0]; c.t = 0.34; c.m.visible = true; c.m.position.set(o.x, surfY(o.x, o.z) + Math.max(1.1, h + 0.7), Math.min(-0.6, o.z)); c.m.rotation.set(0, 0, rand(-0.5, 0.5)); c.m.scale.setScalar(0.6);
  tone(700 + PO.hits * 160, 1100 + PO.hits * 200, 0.12, 'triangle', 0.14); noise(0.1, 0.3, 4000, 'highpass');
}
let poShown = -1;
function pounceTick(rdt, dt, dz) {   // rdt = real seconds, dt = game seconds
  const play = state === 'play', el = $('pounce');
  if (play) {
    if (PO.wind > 0) { PO.wind -= rdt; if (PO.wind <= 0) pounceLaunch(); }
    else if (PO.t > 0) { PO.t -= dt; speed += (PO.v - speed) * damp(12, dt); if (PO.t <= 0) pounceEnd(grounded); }   // lands and keeps tearing along the ground until it runs out
    else PO.m = Math.min(1, PO.m + dt * 0.014);
  }
  const rdy = PO.m >= 1;
  if (rdy && !PO.was && play) { toast('🐾 Pounce ready!'); [659, 880, 1319].forEach((f, i) => tone(f, f, 0.13, 'triangle', 0.12, i * 0.06)); }
  PO.was = rdy;
  el.classList.toggle('hidden', !(play || state === 'paused'));
  const q = Math.round(PO.m * 100); if (q !== poShown) { poShown = q; el.style.setProperty('--m', q + '%'); el.classList.toggle('ready', rdy); }
  // body language & screen glow
  const on = PO.t > 0 && play ? 1 : 0, coil = PO.wind > 0 && play ? 1 : 0;
  PO.k += (on - PO.k) * damp(on ? 14 : 6, rdt); PO.pitch += ((on ? clamp(-vy * 0.045, -0.34, 0.3) : coil ? 0.1 : 0) - PO.pitch) * damp(9, rdt);
  if (cat) cat.S.scale.set(SCALE * (1 - 0.05 * PO.k), SCALE * (1 - 0.03 * PO.k), SCALE * (1 + 0.13 * PO.k));
  FX.pulse += ((coil ? 0.3 : on ? 0.16 : 0) - FX.pulse) * damp(8, rdt);
  // trails
  if (cat) for (const T of poTrail) {
    if (PO.t > 0) {
      for (let i = Math.min(T.n, PT_N - 1); i > 0; i--) T.pts[i].copy(T.pts[i - 1]); T.n = Math.min(PT_N, T.n + 1);
      T.pts[0].set(T.side * 0.2, 0.05, 0.1); cat.hips.localToWorld(T.pts[0]); T.pts[0].z -= dz;   // every point is carried back with the world below
    } else if (T.n > 0 && rdt > 0) T.n = Math.max(0, T.n - 1);
    T.m.visible = T.n > 2; if (!T.m.visible) continue;
    for (let i = 0; i < PT_N; i++) {
      const p = T.pts[Math.min(i, T.n - 1)]; if (i < T.n) p.z += dz;
      const u = i / PT_N, w = 0.1 * Math.sin(Math.min(1, u * 5) * Math.PI / 2) * (1 - u), f = i < T.n ? (1 - u) * (0.5 + 0.5 * PO.k) : 0;
      T.pos.set([p.x - w, p.y + w, p.z, p.x + w, p.y - w, p.z], i * 6); T.col.set([f, f * 0.62, f * 0.2, f, f * 0.38, f * 0.12], i * 6);
    }
    T.m.geometry.attributes.position.needsUpdate = T.m.geometry.attributes.color.needsUpdate = true;
  }
  if (PO.ring > 0) { PO.ring += dt / 0.55; poRing.visible = PO.ring < 1; poRing.position.z += dz; poRing.scale.setScalar(0.6 + 5 * Math.sqrt(PO.ring)); poRing.material.opacity = Math.pow(1 - Math.min(1, PO.ring), 1.5) * 0.9; if (PO.ring >= 1) PO.ring = 0; } else poRing.visible = false;
  const glow = Math.max(PO.k, coil * (1 - PO.wind / PO_WIND)); poHalo.visible = glow > 0.02 && !!cat;
  if (poHalo.visible) { cat.body.getWorldPosition(poHalo.position); poHalo.quaternion.copy(camera.quaternion); poHalo.material.opacity = glow * 0.2; }
  poLines.visible = PO.k > 0.05;
  if (poLines.visible) { poLines.material.opacity = PO.k * 0.32; for (let i = 0; i < poL.length; i++) { const l = poL[i]; l.z += dz * 1.9; if (l.z > 6) { l.z = rand(-55, -35); l.a = rand(0, 6.28); l.r = rand(1.7, 4.6); } _m4.makeTranslation(px + Math.cos(l.a) * l.r, surfY(px, l.z) + h + 1 + Math.abs(Math.sin(l.a)) * l.r, l.z); poLines.setMatrixAt(i, _m4); } poLines.instanceMatrix.needsUpdate = true; }
  for (const c of poClaws) if (c.t > 0) { c.t -= rdt; const u = 1 - Math.max(0, c.t) / 0.34; c.m.scale.setScalar(0.6 + 0.7 * Math.sqrt(u)); c.m.material.opacity = 1 - u * u; if (c.t <= 0) c.m.visible = false; }
}
function pounceReset() { PO.m = 0; PO.t = PO.wind = PO.hits = PO.ring = 0; PO.was = false; for (const T of poTrail) T.n = 0; }
$('pounce').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); tryPounce(); });
