// =====================================================================
//  GAIT ENGINE
//  Three real cat gaits, each with its own footfall pattern, duty factor,
//  stride rate and whole-body motion:
//    trot   – diagonal pairs (LF+RH, RF+LH), paws down ~40% of the stride,
//             level back with a side-to-side sway, head up, tail carried high
//    canter – transverse gallop: lead fore and lead hind on the same side,
//             one flight phase, moderate spine flex
//    gallop – rotary gallop (what cats use flat-out): hind lead opposite the
//             fore lead, two flight phases, huge spine coil/uncoil, low head,
//             ears back, tail straight out as a rudder
//  Gait changes happen at stride boundaries and complete in about one stride;
//  each leg re-times only while it is in the air (as animals do), so planted
//  paws never get dragged. Steering flips the lead (flying lead change).
//  Every leg's animation is time-warped so its stance lasts exactly as long as
//  the paw is really on the ground: the animated leg and the planted paw agree.
// =====================================================================
const GAITS = {
  trot: {
    freq: s => clamp(3.5 + 0.12 * s, 3.6, 5.6), track: 'trot', amp: 1, reach: 0.8, hgt: 0.835, scap: 0.36,
    td: { L: [0.03, 0.53, 0.5, 0.0], R: [0.53, 0.03, 0.0, 0.5] },
    body(t, o) { return {
      FLEX: 0.1 + 0.3 * Math.cos(2 * TAU * (t - 0.12)), BP: -0.025 * Math.sin(2 * TAU * t), BY: 0.028 * Math.cos(2 * TAU * (t - 0.1)),
      YAW: 0.04 * Math.sin(TAU * t), HIPY: 0.09 * Math.sin(TAU * (t + 0.25)), ROLL: 0.05 * Math.sin(TAU * (t + 0.25)),
      LAT: 0.1 * Math.sin(TAU * (t + 0.05)), TWS: 0.07 * Math.sin(TAU * (t + 0.3)),
      TB: -0.62 + 0.05 * Math.sin(2 * TAU * t), TC: 0.12, TW: 0.1, NX: 0.1, EAR: -0.12 }; },
  },
  canter: {
    freq: s => clamp(2.9 + 0.105 * s, 4.2, 6.0), track: 'gallop', amp: 0.94, reach: 0.9, hgt: 0.81, scap: 0.44,
    td: { L: [0.18, 0.10, 0.53, 0.46], R: [0.10, 0.18, 0.46, 0.53] },
    body(t) { return {
      FLEX: 1.65 * Math.cos(TAU * (t - 0.47)), BP: -0.13 * Math.sin(TAU * (t + 0.03)), BY: 0.05 * Math.cos(TAU * (t - 0.97)) + 0.02 * Math.cos(2 * TAU * (t - 0.97)),
      YAW: 0.05 * Math.sin(TAU * (t - 0.2)), HIPY: -0.08 * Math.sin(TAU * (t - 0.2)), ROLL: 0.05 * Math.sin(TAU * (t + 0.1)),
      LAT: 0.035 * Math.sin(TAU * (t - 0.1)), TWS: 0.05 * Math.sin(TAU * (t + 0.1)),
      TB: -0.3 + 0.14 * Math.sin(TAU * t - 0.4), TC: 0.05, TW: 0.17, NX: 0.02, EAR: 0.12 }; },
  },
  gallop: {
    freq: s => clamp(2.5 + 0.092 * s, 4.6, 6.1), track: 'gallop', amp: 1.15, reach: 0.92, hgt: 0.78, scap: 0.52,
    td: { L: [0.18, 0.10, 0.46, 0.53], R: [0.10, 0.18, 0.53, 0.46] },
    body(t) { return {
      FLEX: 2.5 * Math.cos(TAU * (t - 0.47)), BP: -0.17 * Math.sin(TAU * (t + 0.03)), BY: 0.065 * Math.cos(TAU * (t - 0.97)) + 0.025 * Math.cos(2 * TAU * (t - 0.97)) - 0.05,
      YAW: 0.05 * Math.sin(TAU * (t - 0.2)), HIPY: -0.07 * Math.sin(TAU * (t - 0.2)), ROLL: 0.04 * Math.sin(TAU * (t + 0.1)),
      LAT: 0.02 * Math.sin(TAU * (t - 0.1)), TWS: 0.035 * Math.sin(TAU * (t + 0.1)),
      TB: -0.08 + 0.1 * Math.sin(TAU * t - 0.4), TC: 0.02, TW: 0.1, NX: -0.12, EAR: 0.52 }; },
  },
};
const GAIT_ORDER = ['trot', 'canter', 'gallop'];
function scaleKeys(keys, scale) {
  const n = keys[0].length - 1, mean = new Array(n).fill(0);
  keys.forEach(k => { for (let j = 0; j < n; j++) mean[j] += k[j + 1] / keys.length; });
  return keys.map(k => [k[0], ...k.slice(1).map((v, j) => mean[j] + (v - mean[j]) * scale[j])]);
}
// Trot curves authored to the classic four-phase cat step cycle (Philippson: E2 yield after touchdown, E3 push-off,
// F flexion early in swing, E1 extension late in swing) with trot-sized ranges (e.g. knee ~60°, Goslow et al.).
// Key phase: stance 0…0.3 (the warp maps it onto the real contact time), swing 0.3…1.
// fore: [shoulder swing, elbow, wrist]   hind: [hip swing, knee, hock, toe]
const TROT_FORE = [[0.00, 0.34, -0.04, 0.10], [0.08, 0.20, -0.10, 0.18], [0.16, 0.00, -0.08, 0.20], [0.24, -0.24, -0.03, 0.05], [0.30, -0.40, -0.08, -0.45],
  [0.40, -0.30, -0.70, -1.30], [0.52, -0.02, -1.05, -1.55], [0.66, 0.36, -0.70, -0.85], [0.80, 0.56, -0.18, -0.05], [0.92, 0.46, -0.02, 0.18]];
const TROT_HIND = [[0.00, 0.46, -1.00, 0.70, 0.00], [0.08, 0.30, -1.12, 0.82, 0.05], [0.16, 0.08, -1.02, 0.72, 0.10], [0.24, -0.20, -0.75, 0.45, 0.30], [0.30, -0.42, -0.58, 0.26, 0.45],
  [0.42, -0.34, -1.20, 0.95, 0.05], [0.54, -0.05, -1.62, 1.38, -0.38], [0.68, 0.28, -1.48, 1.18, -0.30], [0.82, 0.52, -1.12, 0.85, -0.10], [0.92, 0.52, -1.00, 0.72, -0.02]];
const TRACKS = {
  gallop: { f: foreTrack, h: hindTrack },
  trot: { f: makeTrack(TROT_FORE), h: makeTrack(TROT_HIND) },
};
const KEY_STANCE = 0.3;   // in the key tables, touchdown→lift-off spans 0 … 0.3
// monotone, C1-continuous, periodic warp of leg phase p ∈ [0,1) (stance 0…D) onto key phase (stance 0…0.3)
function warpPhase(p, D) {
  const m1 = KEY_STANCE / D, m2 = (1 - KEY_STANCE) / (1 - D), s = 2 * m1 * m2 / (m1 + m2);
  let x0, x1, y0, y1;
  if (p < D) { x0 = 0; x1 = D; y0 = 0; y1 = KEY_STANCE; } else { x0 = D; x1 = 1; y0 = KEY_STANCE; y1 = 1; }
  const h = x1 - x0, u = (p - x0) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * s + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * h * s;
}
const GS = { cur: 'trot', prev: 'trot', tp: 1, lead: 'L', leadT: 0, w: { trot: 1, canter: 0, gallop: 0 }, pendingGait: null, pendingLead: null };
function gaitWanted(s) {   // speed thresholds with hysteresis so Sam doesn't flicker between gaits
  const c = GS.cur;
  if (c === 'trot') return s > 15.5 ? 'canter' : 'trot';
  if (c === 'canter') return s < 13.5 ? 'trot' : s > 25 ? 'gallop' : 'canter';
  return s < 22.5 ? 'canter' : 'gallop';
}
function gaitUpdate(o, dt, freq, newStride) {
  // lead follows the turn: hold a steer for a moment and the leading legs swap on the next stride
  const want = o.steer > 0.35 ? 'R' : o.steer < -0.35 ? 'L' : GS.lead;
  GS.leadT = want !== GS.lead ? GS.leadT + dt : 0;
  if (GS.leadT > 0.3 && GS.cur !== 'trot') GS.pendingLead = want;   // (a trot has no lead)
  const g = gaitWanted(o.speed);
  if (g !== GS.cur && GS.tp >= 1) GS.pendingGait = g;
  if (newStride) {
    if (GS.pendingGait && GS.pendingGait !== GS.cur) { GS.prev = GS.cur; GS.cur = GS.pendingGait; GS.tp = 0; }
    if (GS.pendingLead) { GS.lead = GS.pendingLead; GS.leadT = 0; }
    GS.pendingGait = GS.pendingLead = null;
  }
  GS.tp = Math.min(1, GS.tp + dt * freq / 1.1);                      // a transition takes about one stride
  const k = sstep(GS.tp);
  for (const n of GAIT_ORDER) GS.w[n] = (n === GS.cur ? k : 0) + (n === GS.prev && GS.tp < 1 ? 1 - k : 0);
  if (GS.cur === GS.prev) { for (const n of GAIT_ORDER) GS.w[n] = n === GS.cur ? 1 : 0; }
}
const gw = n => GS.w[n];
const gBlend = f => GS.w.trot * f(GAITS.trot) + GS.w.canter * f(GAITS.canter) + GS.w.gallop * f(GAITS.gallop);
// each leg drifts toward its new footfall time only while it is in the air
function retimeLegs(dt, freq) {
  for (const L of cat.legs) {
    const gi = (L.front ? 0 : 2) + (L.side < 0 ? 0 : 1), lead = GS.lead;
    const tgt = GS.w.trot * GAITS.trot.td[lead][gi] + GS.w.canter * GAITS.canter.td[lead][gi] + GS.w.gallop * GAITS.gallop.td[lead][gi];
    if (L.tdC == null) L.tdC = tgt;
    let d = ((tgt - L.tdC + 1.5) % 1) - 0.5;
    const inAir = L.p > (L.dstS || 0.3) + 0.05 && L.p < 0.92;
    if (inAir) L.tdC = (L.tdC + clamp(d, -dt * freq * 0.9, dt * freq * 0.9) + 1) % 1;
    L.td = L.tdC;
  }
}
// slip meter (dev): how far planted paws move relative to the ground, in units/second
const SLIP = { sum: 0, n: 0, max: 0 }, _slp = new V3();
function measureSlip(L, dz, dt) {
  if (!(L.locked && L.lw > 0.97 && L.pa > 0.08 * L.dst && L.pa < 0.45 * L.dst) || dt <= 0) { L.slipPrev = null; return; }
  _slp.copy(L.contact || solePt); L.paw.localToWorld(_slp);
  if (L.slipPrev) { const v = Math.hypot(_slp.x - L.slipPrev.x, _slp.z - L.slipPrev.z - dz) / dt; SLIP.sum += v; SLIP.n++; SLIP.max = Math.max(SLIP.max, v); }
  L.slipPrev = (L.slipPrev || new V3()).copy(_slp);
}
