// =====================================================================
//  BODY DYNAMICS & SECONDARY MOTION
//  • surge/heave: planted front paws brake the body early in their stance,
//    planted hind paws drive it forward late in theirs; weight on the legs
//    lifts it, flight phases let it drop. The body rides on these forces as
//    a damped mass, so it speeds up / slows down and rises / falls within
//    every stride, exactly in time with the footfalls.
//  • loose belly skin (the primordial pouch) swings and bounces
//  • ears and whiskers react to the head's accelerations
// =====================================================================
const SEC = { surgeM: 0, surge: 0, surgeV: 0, heave: 0, heaveV: 0, loadAvg: 1, belly: 0, bellyV: 0, bellyS: 0, bellySV: 0, ear: 0, earV: 0, wh: 0, whV: 0, whY: 0, whYV: 0, prevHead: null, hv: new V3(), ha: new V3(), prevChest: null, cv: new V3(), ca: new V3() };
const _sc1 = new V3(), _sc2 = new V3();
function springInt(s, key, vkey, target, k, z, force, dt) {
  const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, w = Math.sqrt(k);
  for (let i = 0; i < n; i++) { s[vkey] += (k * (target - s[key]) - 2 * z * w * s[vkey] + force) * h; s[key] += s[vkey] * h; }
}
// called inside the foot-lock pass: accumulate the ground forces of the planted paws
function bodyForces(dt, o, wRun) {
  let fz = 0, load = 0;
  for (const L of cat.legs) {
    if (!(L.locked && L.lw > 0.05) || L.dst <= 0) continue;
    const pa = L.p >= 0.84 ? L.p - 1 : L.p; if (pa < 0) continue;
    const u = clamp(pa / Math.max(0.05, L.dst), 0, 1), w = L.lw;
    // braking (−) then propulsion (+): front legs mostly brake, hind legs mostly drive
    const f = L.front ? (u < 0.55 ? -1.0 : 0.55) : (u < 0.35 ? -0.35 : 1.15);
    fz += f * Math.sin(Math.PI * u) * w; load += Math.sin(Math.PI * u) * w;
  }
  const k = clamp(o.speed / 18, 0, 1.3) * wRun * gaitG;   // trotting bodies glide (their bounce is in the trot's own body motion); galloping bodies surge
  SEC.loadAvg += (load - SEC.loadAvg) * damp(1.5, dt);
  // forward surge (−z = forward): propulsion pushes the body ahead of its average place, braking pulls it back
  springInt(SEC, 'surge', 'surgeV', 0, 140, 0.55, -fz * 35 * k, dt);
  // vertical heave: above-average support lifts the body, flight phases let it settle
  springInt(SEC, 'heave', 'heaveV', 0, 170, 0.6, (load - SEC.loadAvg) * 18 * k, dt);
  SEC.surge = clamp(SEC.surge, -0.08, 0.08); SEC.heave = clamp(SEC.heave, -0.035, 0.035);
  SEC.surgeM += (SEC.surge - SEC.surgeM) * damp(1.2, dt);   // only the within-stride wave is applied, never a standing offset
  if (wRun < 0.05) { SEC.surge *= 0.9; SEC.heave *= 0.9; }
}
function secondaryStep(dt) {
  if (dt <= 0) return;
  // head & chest accelerations (world), smoothed
  cat.head.getWorldPosition(_sc1); cat.chest.getWorldPosition(_sc2);
  if (SEC.prevHead) {
    const hvx = (_sc1.x - SEC.prevHead.x) / dt, hvy = (_sc1.y - SEC.prevHead.y) / dt, hvz = (_sc1.z - SEC.prevHead.z) / dt;
    const cvy = (_sc2.y - SEC.prevChest.y) / dt, cvz = (_sc2.z - SEC.prevChest.z) / dt;
    const kk = damp(25, dt);
    SEC.ha.x += ((hvx - SEC.hv.x) / dt - SEC.ha.x) * kk; SEC.ha.y += ((hvy - SEC.hv.y) / dt - SEC.ha.y) * kk;
    SEC.ca.y += ((cvy - SEC.cv.y) / dt - SEC.ca.y) * kk; SEC.ca.z += ((cvz - SEC.cv.z) / dt - SEC.ca.z) * kk;
    SEC.hv.set(hvx, hvy, hvz); SEC.cv.set(0, cvy, cvz);
  } else { SEC.prevHead = new V3(); SEC.prevChest = new V3(); }
  SEC.prevHead.copy(_sc1); SEC.prevChest.copy(_sc2);
  const ay = clamp(SEC.ca.y, -60, 60), az = clamp(SEC.ca.z, -60, 60), hay = clamp(SEC.ha.y, -60, 60), hax = clamp(SEC.ha.x, -60, 60);
  // belly skin: a soft pendulum (swings fore-aft against the body's surges) and a stretchy bag (sags as the body drops)
  springInt(SEC, 'belly', 'bellyV', 0, 110, 0.22, az * 0.06, dt);
  springInt(SEC, 'bellyS', 'bellySV', 0, 260, 0.25, -ay * 0.012, dt);
  SEC.belly = clamp(SEC.belly, -0.6, 0.6); SEC.bellyS = clamp(SEC.bellyS, -0.35, 0.45);
  if (cat.belly) { cat.belly.rotation.x = SEC.belly; cat.belly.scale.set(1 - SEC.bellyS * 0.25, 1 + SEC.bellyS, 1); }
  // ears flick when the head jolts up or down; whiskers trail the head's motion
  springInt(SEC, 'ear', 'earV', 0, 300, 0.3, -hay * 0.02, dt); SEC.ear = clamp(SEC.ear, -0.5, 0.5);
  springInt(SEC, 'wh', 'whV', 0, 500, 0.35, -hay * 0.015, dt); SEC.wh = clamp(SEC.wh, -0.35, 0.35);
  springInt(SEC, 'whY', 'whYV', 0, 500, 0.35, -hax * 0.012, dt); SEC.whY = clamp(SEC.whY, -0.35, 0.35);
  cat.ears.forEach((e, i) => { e.rotation.x += SEC.ear * (i ? 1 : 0.85); e.rotation.z = (i ? 1 : -1) * SEC.ear * 0.25; });
  if (cat.whiskers) cat.whiskers.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.set(SEC.wh + 0.05 * Math.sin(animTime * 1.7 + i), s * 0.06 * Math.sin(animTime * 0.9 + i) + SEC.whY, 0); });
}
