// =====================================================================
//  OBSTACLES & HITBOXES
//  Each hazard has shapes that match its solid parts (trunk, not leaves),
//  slightly inset to be forgiving. Sam is a capsule from chest to rump.
//  Part kinds: c = upright cylinder, x/z = capsule along that axis, b = box;
//  bot/top = vertical extent; dx/dz = offset from the object's origin.
// =====================================================================
const HB = {
  tree: { kind: 'c', r: 0.2, bot: 0, top: 1.3, list: [{ kind: 'c', r: 0.2, bot: 0, top: 1.3 }, { kind: 'c', r: 1.0, bot: 1.3, top: 4.1 }] }, boulder: { kind: 'c', r: 1.3, bot: 0, top: 2.0 },
  haystack: { kind: 'z', half: 0.55, r: 0.5, bot: 0, top: 2.05 }, bush: { kind: 'c', r: 0.85, bot: 0, top: 1.05 },
  rock: { kind: 'c', r: 0.75, bot: 0, top: 0.65 }, fence: { kind: 'x', half: HALF + 1.5, r: 0.12, bot: 0, top: 0.92 },
  arch: { kind: 'x', half: HALF + 1.5, r: 0.22, bot: 1.17, top: 1.77 }, sheep: { kind: 'x', half: 0.38, r: 0.42, bot: 0, top: 1.3 },
  bale: { kind: 'x', half: 0.15, r: 0.5, bot: 0, top: 1.12 }, can: { kind: 'pick' }, ramp: { kind: 'solid' },
  crate1: { kind: 'solid' }, crate2: { kind: 'solid' }, crate3: { kind: 'solid' }, kicker: { kind: 'solid' }, logplat: { kind: 'solid' }, shelf: { kind: 'solid' },
};
// solid footprints: hx = half width, z range in the object's frame, top(u) with u = 0 at the end Sam meets first
const SOLID = {
  crate1: { hx: 0.8, z0: -0.8, z1: 0.8, top: () => 1.25 }, crate2: { hx: 0.8, z0: -0.8, z1: 0.8, top: () => 2.5 }, crate3: { hx: 0.8, z0: -0.8, z1: 0.8, top: () => 3.75 },
  kicker: { hx: 1.3, z0: -2.5, z1: 2.5, top: u => 1.7 * Math.pow(u, 1.6), launch: 1.1 },
  ramp: { hx: 1.3, z0: -1.7, z1: 1.7, top: u => 1.15 * u, launch: 1.45 },
  logplat: { hx: 0.55, z0: -3.5, z1: 3.5, top: () => 1.07 },
  shelf: { hx: 1.5, z0: -2.1, z1: 2.05, top: () => 1.45 },
};
const LEAFY = new Set(['tree', 'bush', 'pine', 'oak', 'birch', 'hydrangea']);
const GLOSSY = new Set(['car', 'rarecar', 'boxtruck', 'truck', 'zeroturn', 'mower', 'tractor', 'washer', 'toolchest', 'grill', 'bike', 'hydrant', 'tv', 'paint', 'heater', 'plunge', 'kiddiepool', 'goldfish', 'pu_magnet', 'pu_mariachi']);   // painted metal & enamel; everything else is matte
const OBJ = {};   // stage props register here (see stages.js)
let lastSol = null;
// solids Sam is currently underneath; heights of his body when running vs sliding (measured from the skeleton)
const UNDER = new Set(), RUN_H = 1.5, SLIDE_H = 1.06;
const samTall = () => (sliding || input.down ? SLIDE_H : RUN_H);
// keep the 'underneath' memory only while that solid is still above some part of Sam's body
function underUpdate() {
  let ceil = Infinity;
  for (const sd of UNDER) {
    const o = sd.owner; let over = false;
    if (o && !o.dead && obstacles.includes(o) && Math.abs(px - o.x - (sd.dx || 0)) < sd.hx + 0.3) { const z0 = o.z + sd.z0, z1 = o.z + sd.z1; over = z1 > -1.25 && z0 < 0.35; }
    if (!over) UNDER.delete(sd); else ceil = Math.min(ceil, sd.bot);
  }
  return ceil;
}
function floorAt(x, z, skipBelow) {   // highest walkable surface (above terrain) under (x,z)
  let f = 0; lastSol = null;
  for (const o of obstacles) {
    if (!o.sols) continue;
    for (const sd of o.sols) {
      if (Math.abs(x - o.x - (sd.dx || 0)) > sd.hx + 0.12) continue;
      const rel = z - o.z; if (rel < sd.z0 || rel > sd.z1) continue;
      const top = sd.top((sd.z1 - rel) / (sd.z1 - sd.z0));
      if (skipBelow != null && top > skipBelow) continue;
      // open underneath (tables, bridges): Sam passes below if he fits — or keeps passing once he's already under
      if (sd.bot != null && h < sd.bot - 0.25 && (UNDER.has(sd) || samTall() <= sd.bot + 0.04)) { UNDER.add(sd); continue; }
      if (top > f) { f = top; lastSol = sd; }
    }
  }
  return f;
}
// distance from segment AB (Sam, or a ragdoll point) to part p of obstacle o at z = oz
const _hit = { d: 0, cx: 0, cz: 0 };
function partDist(ax, az, bx, bz, o, p, oz) {
  const ox = o.x + (p.dx || 0), ozz = oz + (p.dz || 0);
  if (p.kind === 'b') {
    const zlo = Math.min(az, bz), zhi = Math.max(az, bz), mx = (ax + bx) / 2;
    const dx = Math.max(0, Math.abs(mx - ox) - p.hx), gz = Math.max(0, Math.max(zlo, ozz - p.hz) - Math.min(zhi, ozz + p.hz));
    _hit.d = Math.hypot(dx, gz); _hit.cx = clamp(mx, ox - p.hx, ox + p.hx); _hit.cz = clamp(clamp(ozz, zlo, zhi), ozz - p.hz, ozz + p.hz);
    return _hit;
  }
  let cx1 = ox, cz1 = ozz, cx2 = ox, cz2 = ozz;
  if (p.kind === 'x') { cx1 -= p.half; cx2 += p.half; } else if (p.kind === 'z') { cz1 -= p.half; cz2 += p.half; }
  const d1x = bx - ax, d1z = bz - az, d2x = cx2 - cx1, d2z = cz2 - cz1, rx = ax - cx1, rz = az - cz1;
  const a = d1x * d1x + d1z * d1z, e = d2x * d2x + d2z * d2z, f = d2x * rx + d2z * rz;
  let s = 0, t = 0;
  if (a < 1e-9 && e < 1e-9) { s = t = 0; }
  else if (a < 1e-9) { t = clamp(f / e, 0, 1); }
  else { const c = d1x * rx + d1z * rz; if (e < 1e-9) { s = clamp(-c / a, 0, 1); } else { const b = d1x * d2x + d1z * d2z, den = a * e - b * b; s = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); } } }
  const px = ax + d1x * s, pz = az + d1z * s, qx = cx1 + d2x * t, qz = cz1 + d2z * t;
  _hit.d = Math.hypot(px - qx, pz - qz) - (p.r || 0); _hit.cx = qx; _hit.cz = qz;
  return _hit;
}
const pools = {};
function makeObj(type) {
  const pick = a => Array.isArray(a) ? a[randInt(a.length)] : a;
  const root = new THREE.Group(), def = OBJ[type];
  if (def) {
    const body = new THREE.Group(); root.add(body); root.userData.body = body;
    if (def.geo) { const g = typeof def.geo === 'function' ? def.geo() : pick(def.geo); const M = LEAFY.has(type) ? matLeaf : GLOSSY.has(type) ? matGloss : matFlat; body.add(new THREE.Mesh(g, g.groups.length ? [M, glowMat] : M)); }
    if (def.build) def.build(body, root);
  } else if (type === 'can' || type === 'bale') {
    const spin = new THREE.Mesh(pick(GEO[type]), type === 'can' ? matGloss : matFlat); if (type === 'bale') spin.position.y = 0.6; else spin.scale.setScalar(1.3);
    root.add(spin); root.userData.spin = spin;
  } else if (type === 'sheep') {
    const yaw = new THREE.Group(); root.add(yaw); root.userData.yaw = yaw;
    yaw.add(new THREE.Mesh(GEO.sheep, matFlat));
    const legs = [];
    for (const [x, z] of [[0.25, -0.35], [-0.25, -0.35], [0.25, 0.35], [-0.25, 0.35]]) { const l = new THREE.Mesh(sheepLegGeo, matFlat); l.position.set(x, 0.55, z); yaw.add(l); legs.push(l); }
    root.userData.legs = legs;
  } else root.add(new THREE.Mesh(pick(GEO[type]), LEAFY.has(type) ? matLeaf : matFlat));
  const cast = !def || def.cast !== false;
  root.traverse(m => { if (m.isMesh) m.castShadow = cast && !m.userData.noShadow; });
  return root;
}
const obstacles = [];
function addObs(type, x, z, y = 0, extra) {
  const p = pools[type] || (pools[type] = []);
  const m = p.pop() || makeObj(type), def = OBJ[type] || null;
  const hb = def ? (def.hb || { kind: def.parts ? 'parts' : def.sols ? 'solid' : 'none' }) : HB[type];
  const o = { type, x, z, zPrev: z, y, hb, def, mesh: m, dead: false, vx: 0, vz: 0, ph: Math.random() * 6, passed: false, ry: 0, t: 0 };
  o.parts = def && def.parts ? def.parts.map(q => Object.assign({}, q)) : hb.list ? hb.list.map(q => Object.assign({}, q)) : (['c', 'x', 'z', 'b'].includes(hb.kind) ? [hb] : null);
  const sol = def ? def.sols : SOLID[type] ? [SOLID[type]] : null;
  o.sols = sol ? sol.map(q => Object.assign({}, q, { owner: o })) : null;
  m.rotation.set(0, 0, 0);
  if (['tree', 'bush', 'rock', 'boulder', 'haystack'].includes(type)) o.ry = rand(-0.5, 0.5);
  if (type === 'sheep') { o.vx = (Math.random() < 0.5 ? -1 : 1) * rand(2, 3.2); m.userData.yaw.rotation.y = o.vx > 0 ? -Math.PI / 2 : Math.PI / 2; }
  if (type === 'bale') o.vz = rand(4, 7);
  o.zMin = Math.min(-0.6, ...(o.sols || []).map(q => q.z0), ...(o.parts || []).map(q => (q.dz || 0) - (q.hz || q.half || q.r || 0)));
  if (extra) Object.assign(o, extra);
  if (def && def.init) def.init(o, m);
  m.visible = true; scene.add(m); obstacles.push(o); placeObs(o);
  return o;
}
function placeObs(o) {
  const m = o.mesh;
  m.position.set(o.x + bendX(o.z), surfY(o.x, o.z) + o.y, o.z);
  m.rotation.x = (o.type === 'can' || (o.def && o.def.upright)) ? 0 : slopeAt(o.x, o.z);
  m.rotation.y = o.ry + bendYaw(o.z);
  const passed = state === 'play' && o.z + o.zMin > (camMode === 'chase' ? 3.2 : 2.4) && !(o.def && o.def.gate);   // behind Sam: never let it block the camera
  m.visible = (o.dead ? !!o.fly : true) && !passed;
  const cs = o.z > -45; if (m.userData.cs !== cs) { m.userData.cs = cs; const ok = !o.def || o.def.cast !== false; m.traverse(c => { if (c.isMesh) c.castShadow = cs && ok && !c.userData.noShadow; }); }
}
function releaseObs(i) { const o = obstacles[i]; if (o.def && o.def.release) o.def.release(o); scene.remove(o.mesh); pools[o.type].push(o.mesh); obstacles.splice(i, 1); }
function clearObs() { while (obstacles.length) releaseObs(obstacles.length - 1); }
