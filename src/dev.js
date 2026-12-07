// =====================================================================
//  DEVELOPER MODE — jump to any stage/season, scrub the time of day,
//  god mode, and a live overlay of every hitbox and walkable surface.
// =====================================================================
const DEV = { hit: false, god: false, tod: null };
const HBV = 24000;
const hbGeo = new THREE.BufferGeometry();
hbGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(HBV * 3), 3).setUsage(THREE.DynamicDrawUsage));
hbGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(HBV * 3), 3).setUsage(THREE.DynamicDrawUsage));
const hbLines = new THREE.LineSegments(hbGeo, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.9, fog: false }));
hbLines.frustumCulled = false; hbLines.renderOrder = 999; hbLines.visible = false; scene.add(hbLines);
let hbN = 0;
const HBC = { haz: [1, 0.25, 0.2], sol: [0.2, 1, 0.35], sam: [1, 0.85, 0.1], soft: [0.3, 0.7, 1] };
function hbSeg(x1, y1, z1, x2, y2, z2, c) {
  if (hbN + 2 > HBV) return;
  const p = hbGeo.attributes.position.array, q = hbGeo.attributes.color.array, i = hbN * 3;
  p[i] = x1 + bendX(z1); p[i + 1] = y1; p[i + 2] = z1; p[i + 3] = x2 + bendX(z2); p[i + 4] = y2; p[i + 5] = z2;
  q.set(c, i); q.set(c, i + 3); hbN += 2;
}
// outline of a footprint (closed polygon in xz) swept from y0 to y1, following the terrain
function hbPrism(pts, y0, y1, c) {
  const n = pts.length;
  for (let k = 0; k < n; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[(k + 1) % n], ga = surfY(ax, az), gb = surfY(bx, bz);
    hbSeg(ax, ga + y0, az, bx, gb + y0, bz, c); hbSeg(ax, ga + y1, az, bx, gb + y1, bz, c);
    if (k % Math.max(1, Math.floor(n / 4)) === 0) hbSeg(ax, ga + y0, az, ax, ga + y1, az, c);
  }
}
const circ = (cx, cz, r, n = 14) => Array.from({ length: n }, (_, k) => [cx + Math.cos(k / n * TAU) * r, cz + Math.sin(k / n * TAU) * r]);
const capsule = (x1, z1, x2, z2, r, n = 8) => {
  const a = Math.atan2(z2 - z1, x2 - x1), out = [];
  for (let k = 0; k <= n; k++) { const t = a + Math.PI / 2 + k / n * Math.PI; out.push([x1 + Math.cos(t) * r, z1 + Math.sin(t) * r]); }
  for (let k = 0; k <= n; k++) { const t = a - Math.PI / 2 + k / n * Math.PI; out.push([x2 + Math.cos(t) * r, z2 + Math.sin(t) * r]); }
  return out;
};
function drawHitboxes() {
  hbN = 0;
  for (const o of obstacles) {
    if (o.dead || !o.mesh.visible) continue;
    if (o.parts) for (const q of o.parts) {
      if (q.off) continue;
      const cx = o.x + (q.dx || 0), cz = o.z + (q.dz || 0), y0 = o.y + q.bot, y1 = o.y + Math.min(q.top, 9);
      const pts = q.kind === 'b' ? [[cx - q.hx, cz - q.hz], [cx + q.hx, cz - q.hz], [cx + q.hx, cz + q.hz], [cx - q.hx, cz + q.hz]]
        : q.kind === 'c' ? circ(cx, cz, q.r) : q.kind === 'x' ? capsule(cx - q.half, cz, cx + q.half, cz, q.r) : capsule(cx, cz - q.half, cx, cz + q.half, q.r);
      hbPrism(pts, y0, y1, HBC.haz);
    }
    if (o.sols) for (const sd of o.sols) {
      const x0 = o.x + (sd.dx || 0) - sd.hx, x1 = o.x + (sd.dx || 0) + sd.hx, N = 8;
      for (let k = 0; k < N; k++) {   // the walkable top, following its profile
        const u0 = k / N, u1 = (k + 1) / N, z0 = o.z + sd.z1 - u0 * (sd.z1 - sd.z0), z1 = o.z + sd.z1 - u1 * (sd.z1 - sd.z0);
        for (const x of [x0, x1]) hbSeg(x, surfY(x, z0) + o.y + sd.top(u0), z0, x, surfY(x, z1) + o.y + sd.top(u1), z1, HBC.sol);
      }
      for (const [u, z] of [[0, o.z + sd.z1], [1, o.z + sd.z0]]) { const t = sd.top(u); hbSeg(x0, surfY(x0, z) + t, z, x1, surfY(x1, z) + t, z, HBC.sol); hbSeg(x0, surfY(x0, z) + (sd.bot || 0), z, x0, surfY(x0, z) + t, z, HBC.sol); hbSeg(x1, surfY(x1, z) + (sd.bot || 0), z, x1, surfY(x1, z) + t, z, HBC.sol); }
    }
    if (o.type === 'can' || o.type.startsWith('pu_') || o.type === 'goldfish') hbPrism(circ(o.x, o.z, 0.5, 8), o.y + 0.1, o.y + 1.1, HBC.soft);
  }
  if (state === 'play' || state === 'paused') { const B = samBounds(); hbPrism(capsule(B.ax, B.az, B.bx, B.bz, B.r), B.bot, B.top, HBC.sam); }
  hbGeo.setDrawRange(0, hbN); hbGeo.attributes.position.needsUpdate = true; hbGeo.attributes.color.needsUpdate = true;
}
function devFrame() {
  hbLines.visible = DEV.hit;
  if (DEV.hit) drawHitboxes();
  DEBUG.god = DEV.god;
}
function devJump(id, winter) {
  if (state !== 'play') { start(); }
  if (statsRun) statsRun.dev = true;
  clearObs(); gating = false; gateObj = null; transitioned = false; stageT = 0; fadeK = 0; fadeTarget = 0;
  if (!PROG.stages.includes(id) && !DEV.unlocked) { /* dev jumps work on locked stages too, without unlocking them */ }
  lap = winter ? 1 : 0; applyStage(id, winter); rareSpawned = false; prefill();
  showStageCard(id, winter);
  devFrom = 'play'; state = 'play'; show(null);
}
function renderDev() {
  $('devStages').innerHTML = STAGE_ORDER.map(id => { const S = STAGES[id]; return `<div class="devst"><span>${S.icon} ${S.name}</span>${S.indoor ? `<button data-dev="go:${id}:0">Go</button>` : `<button data-dev="go:${id}:0">☀️ Summer</button><button data-dev="go:${id}:1">❄️ Winter</button>`}</div>`; }).join('');
  document.querySelectorAll('#dev [data-tog]').forEach(b => b.classList.toggle('on', !!DEV[b.dataset.tog]));
  $('devTod').value = DEV.tod == null ? -0.05 : DEV.tod;
  const t = DEV.tod; $('devTodV').textContent = t == null ? 'auto' : t < 0.04 ? 'dawn' : t < 0.18 ? 'morning' : t < 0.32 ? 'noon' : t < 0.45 ? 'afternoon' : t < 0.54 ? 'dusk' : t < 0.6 ? 'evening' : t < 0.95 ? 'night' : 'dawn';
}
let devFrom = 'menu';
$('devBtn').onclick = () => {
  if (!$('dev').classList.contains('hidden')) { $('devClose').click(); return; }
  devFrom = state;
  if (state === 'play') state = 'paused';
  renderDev(); show('dev');
};
$('devClose').onclick = () => {
  if (devFrom === 'play') { state = 'play'; show(null); }
  else if (devFrom === 'over') show('over');
  else { state = 'menu'; refreshMenu(); show('menu'); }
};
$('dev').addEventListener('click', e => {
  const b = e.target.closest('[data-dev],[data-tog]'); if (!b) return;
  if (b.dataset.tog) { DEV[b.dataset.tog] = !DEV[b.dataset.tog]; if (b.dataset.tog === 'unlocked') { if (DEV.unlocked) PROG.stages = STAGE_ORDER.slice(); saveProg(); } renderDev(); return; }
  const [k, id, w] = b.dataset.dev.split(':');
  if (k === 'go') { initAudio(); devJump(id, w === '1'); }
  if (k === 'lvl') { PROG.missions.forEach(m => { m.done = true; m.p = m.n; }); levelUp(); lvlFrom = 'menu'; renderDev(); toast('Level ' + PROG.level); }
  if (k === 'cans') { wallet += 500; store.set('wallet', wallet); toast('+500 cans'); }
});
$('devTod').oninput = e => { const v = +e.target.value; DEV.tod = v < 0 ? null : v; renderDev(); };
