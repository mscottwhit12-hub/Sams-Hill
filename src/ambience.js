// =====================================================================
//  AMBIENCE — things in the air and things you hear, per place and hour:
//  pollen and butterflies, falling leaves, dust in the basement light,
//  a small generative kalimba tune, rustling wind, far-off neighbours.
// =====================================================================
const motes = makePts(isTouch ? 90 : 170, 0xfff2c0, 0.07, true);
for (let i = 0; i < motes.n; i++) motes.pos.set([rand(-14, 14), rand(0.3, 7), rand(-45, 6)], i * 3);
const leafFall = (() => {
  const g = merge([P(new THREE.OctahedronGeometry(1, 0), 0xffffff, 0, 0, 0, 0, 0, 0, 0.09, 0.012, 0.15)], 0, 0), m = new THREE.InstancedMesh(g, matFlat2, 46), pal = [0x8cc152, 0xd9a441, 0xc9713a, 0xa9c95a, 0xe0b84a].map(c => new THREE.Color(c));
  m.frustumCulled = false; m.visible = false; const L = [];
  for (let i = 0; i < 46; i++) { m.setColorAt(i, pal[i % 5]); L.push({ x: rand(-16, 16), y: rand(0.5, 9), z: rand(-60, 6), p: rand(0, 6), s: rand(0.7, 1.4) }); }
  scene.add(m); return { m, L };
})();
const flutter = (() => {   // butterflies: two hinged wings each
  const w = merge([P(TUFT, 0xffffff, 0.11, 0, -0.03, 0, 0, 0, 0.12, 0.008, 0.1), P(TUFT, 0xffffff, 0.09, 0, 0.09, 0, 0, 0, 0.09, 0.008, 0.07)], 0, 0), m = new THREE.InstancedMesh(w, matFlat2, 18), B = [];
  const pal = [0xff9f1c, 0x7cc6fe, 0xfff3b0, 0xf28482].map(c => new THREE.Color(c)); m.frustumCulled = false; m.visible = false;
  for (let i = 0; i < 9; i++) { m.setColorAt(i * 2, pal[i % 4]); m.setColorAt(i * 2 + 1, pal[i % 4]); B.push({ x: rand(-9, 9), z: rand(-45, 0), y: rand(0.8, 2.2), p: rand(0, 6) }); }
  scene.add(m); return { m, B };
})();
const _fqa = new THREE.Quaternion(), _fqb = new THREE.Quaternion(), _fUp = new V3(0, 1, 0), _fFw = new V3(0, 0, 1);
function airFrame(dt, dz) {
  const t = animTime, ind = ENV.indoor, day = 1 - nightK, warm = !ind && ENV.snow < 0.5;
  motes.m.visible = ind || (warm && day > 0.2); motes.m.material.opacity = ind ? 0.5 : 0.55 * day; motes.m.material.size = ind ? 0.05 : 0.075;
  if (motes.m.visible) {
    const p = motes.pos; for (let i = 0; i < motes.n; i++) { const k = i * 3; p[k] += (0.35 + 0.25 * Math.sin(t * 0.6 + i)) * dt * (ind ? 0.2 : 1); p[k + 1] += Math.sin(t * 0.8 + i * 1.7) * dt * 0.18; p[k + 2] += dz; if (p[k + 2] > 7 || p[k] > 15) { p[k] = rand(-14, 13); p[k + 2] = p[k + 2] > 7 ? p[k + 2] - 52 : p[k + 2]; p[k + 1] = surfY(p[k], p[k + 2]) + rand(0.3, 7); } }
    motes.m.geometry.attributes.position.needsUpdate = true;
  }
  leafFall.m.visible = warm && (curStage === 'backyard' || curStage === 'hood');
  if (leafFall.m.visible) { leafFall.L.forEach((l, i) => {
    l.y -= dt * 0.75 * l.s; l.x += Math.sin(t * 1.3 + l.p) * dt * 0.9 + dt * 0.25; l.z += dz; const g0 = surfY(l.x, l.z);
    if (l.y < 0 || l.z > 7) { l.y = l.y < 0 ? rand(5, 10) : l.y; l.x = rand(-16, 16); l.z = l.z > 7 ? l.z - 66 : rand(-60, 5); }
    _m4.compose(_v.set(l.x, g0 + l.y + 0.05, l.z), _q.setFromEuler(_e.set(Math.sin(t * 2.1 + l.p) * 0.9, t * 1.1 + l.p, Math.cos(t * 1.7 + l.p) * 0.9)), _s.setScalar(l.s)); leafFall.m.setMatrixAt(i, _m4); }); leafFall.m.instanceMatrix.needsUpdate = true; }
  flutter.m.visible = warm && day > 0.5;
  if (flutter.m.visible) { flutter.B.forEach((b, i) => {
    b.z += dz * 0.96; b.x += Math.sin(t * 0.7 + b.p) * dt * 1.4; if (b.z > 6) { b.z -= 52; b.x = rand(-9, 9); }
    const f = 0.25 + Math.abs(Math.sin(t * 11 + b.p)) * 1.05, y = surfY(b.x, b.z) + b.y + Math.sin(t * 2.3 + b.p) * 0.3;
    _fqa.setFromAxisAngle(_fUp, Math.sin(t * 0.5 + b.p) * 1.2 + b.p); _v.set(b.x, y, b.z);
    for (const sd of [0, 1]) { _fqb.setFromAxisAngle(_fFw, sd ? -f : f); _q.copy(_fqa).multiply(_fqb); _s.set(sd ? -0.6 : 0.6, 0.6, 0.6); _m4.compose(_v, _q, _s); flutter.m.setMatrixAt(i * 2 + sd, _m4); } }); flutter.m.instanceMatrix.needsUpdate = true; }
}
// ---- music: a kalimba improvising over four gentle chords; more notes and a soft bass as Sam speeds up ----
const TUNE = { next: 0, step: 0, bus: null, lp: null, last: 7 };
const CHORDS = { fields: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], backyard: [[5, 9, 12, 16], [0, 4, 7, 14], [2, 5, 9, 12], [7, 11, 14, 17]], basement: [[9, 12, 16, 19], [5, 9, 12, 16], [2, 5, 9, 12], [4, 7, 11, 14]], hood: [[0, 4, 7, 11], [4, 7, 11, 14], [5, 9, 12, 16], [7, 12, 14, 17]] };
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const midi = n => 261.63 * Math.pow(2, n / 12);
function pluck(f, t, vol, dur = 1.1) {
  const o = actx.createOscillator(), o2 = actx.createOscillator(), g = actx.createGain(), g2 = actx.createGain();
  o.type = 'sine'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 5.4; g2.gain.setValueAtTime(vol * 0.35, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); o2.connect(g2); g.connect(TUNE.bus); g2.connect(TUNE.bus); o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + 0.1);
}
function musicFrame() {
  if (!actx || actx.state !== 'running') return;
  if (!TUNE.bus) { TUNE.bus = actx.createGain(); TUNE.bus.gain.value = 0; TUNE.lp = actx.createBiquadFilter(); TUNE.lp.type = 'lowpass'; TUNE.lp.frequency.value = 5000; const d = actx.createDelay(1), fb = actx.createGain(); d.delayTime.value = 0.33; fb.gain.value = 0.32; TUNE.bus.connect(TUNE.lp); TUNE.lp.connect(master); TUNE.lp.connect(d); d.connect(fb); fb.connect(d); fb.connect(master); }
  const now = actx.currentTime, want = SETTINGS.music && !muted && state !== 'paused' ? (state === 'crash' || state === 'over' ? 0.25 : 0.62) : 0;
  TUNE.bus.gain.setTargetAtTime(want, now, 0.4); TUNE.lp.frequency.setTargetAtTime(ENV.indoor ? 1500 : lerp(5200, 2200, nightK), now, 0.8);
  if (TUNE.next < now - 0.5) TUNE.next = now + 0.1;
  const run = state === 'play' ? clamp((speed - 8) / 26, 0, 1) : 0, beat = 60 / lerp(nightK > 0.5 ? 76 : 88, 112, run) / 2;
  while (TUNE.next < now + 0.16) {
    const s = TUNE.step++, bar = Math.floor(s / 8) % 4, k = s % 8, ch = CHORDS[curStage][bar], t = TUNE.next + (k % 2 ? beat * 0.12 : 0), low = nightK > 0.5 ? -12 : 0;
    if (want > 0) {
      if (k === 0) { ch.forEach((n, i) => pluck(midi(n - 12), t + i * 0.022, 0.035, 2.2)); pluck(midi(ch[0] - 24), t, 0.085, 1.5); }
      if (k === 4 || (k === 6 && run > 0.3)) pluck(midi(ch[k === 4 ? 0 : 2] - 24), t, 0.06, 0.8);
      if (Math.random() < (k % 2 ? 0.28 + run * 0.35 : 0.52)) { TUNE.last = clamp(TUNE.last + randInt(5) - 2, 2, PENTA.length - 1); pluck(midi(PENTA[TUNE.last] + low), t, 0.055 + 0.02 * Math.random()); }
      if (run > 0.25 && k % 2) { const n = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(); n.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(0.016 * run, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); n.connect(f); f.connect(g); g.connect(TUNE.bus); n.start(t, Math.random()); n.stop(t + 0.06); }
    }
    TUNE.next += beat;
  }
}
// ---- one-off sounds from further away ----
const far2 = { t: 6, rustle: null };
function farSounds(dt) {
  if (!actx || muted) return;
  if (!far2.rustle) { const s = actx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.4; far2.rustle = actx.createGain(); far2.rustle.gain.value = 0; s.connect(f); f.connect(far2.rustle); far2.rustle.connect(master); s.start(); }
  const gust = Math.pow(0.5 + 0.5 * Math.sin(animTime * 0.31) * Math.sin(animTime * 0.13 + 2), 2);
  far2.rustle.gain.value += ((ENV.indoor || state === 'paused' ? 0 : 0.004 + 0.022 * gust) - far2.rustle.gain.value) * damp(2, dt); LOOK.uWind.value = 0.6 + gust * 1.3;
  if (state !== 'play' && state !== 'menu') return;
  far2.t -= dt; if (far2.t > 0) return; far2.t = rand(5, 12);
  if (curStage === 'basement') { if (Math.random() < 0.6) { tone(1500, 700, 0.09, 'sine', 0.05); tone(900, 500, 0.12, 'sine', 0.025, 0.16); } else { tone(95, 70, 0.7, 'sawtooth', 0.012); tone(70, 92, 0.5, 'sawtooth', 0.01, 0.5); } }   // a drip, a creaking joist
  else if (curStage === 'hood' && nightK < 0.6) { const n = 2 + randInt(2); for (let i = 0; i < n; i++) tone(330, 170, 0.11, 'sawtooth', 0.018, i * 0.26); }   // a dog three houses down
  else if (nightK > 0.5) { tone(420, 370, 0.35, 'sine', 0.028); tone(420, 360, 0.6, 'sine', 0.03, 0.55); }   // an owl
  else if (nightK < 0.3) for (let i = 0; i < 9; i++) tone(900, 600, 0.02, 'square', 0.006, i * 0.045);   // a woodpecker
}
