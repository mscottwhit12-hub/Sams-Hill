// =====================================================================
//  STAGES — prop definitions (hitboxes, solids, animation), spawn patterns
//  for each stage, power-ups, and the stage loop with themed gateways.
// =====================================================================
const sfx2 = {
  boing: () => { tone(180, 520, 0.28, 'sine', 0.2); tone(360, 1040, 0.2, 'triangle', 0.06, 0.02); },
  splash: () => { noise(0.7, 0.5, 2200, 'bandpass', 300); noise(0.4, 0.3, 600); },
  kick: () => { tone(300, 160, 0.08, 'square', 0.12); noise(0.06, 0.2, 1500); },
  power: () => { [523, 784, 1047, 1568].forEach((f, i) => tone(f, f * 1.01, 0.12, 'triangle', 0.13, i * 0.05)); },
  pop: () => { tone(900, 200, 0.15, 'sine', 0.2); noise(0.15, 0.3, 2500, 'highpass'); },
  fish: () => { [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, f, 0.1, 'sine', 0.12, i * 0.045)); },
  gate: () => { noise(0.9, 0.22, 300, 'bandpass', 2600); [392, 523, 659].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.08, 0.15 + i * 0.1)); },
  smash: () => { noise(0.3, 0.45, 900); tone(200, 60, 0.25, 'square', 0.1); },
  horn: () => { tone(330, 330, 0.25, 'sawtooth', 0.07); tone(415, 415, 0.25, 'sawtooth', 0.07); },
  dart: () => noise(0.12, 0.12, 2400, 'bandpass', 900),
  levelup: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.16, i * 0.08)); },
};
// a walkable surface following a polyline profile (car bodies etc.): pts are [z, height] from the near end
const profile = pts => u => { const L = pts[pts.length - 1][0], z = u * L; for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0])); } return pts[pts.length - 1][1]; };
const fireGroup = (x, y, z, s = 1) => {
  const g = new THREE.Group(); g.position.set(x, y, z);
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(Gx.cone4, fireMat); f.position.set((i - 1) * 0.25 * s, 0.25 * s, 0); f.scale.set(0.18 * s, 0.6 * s, 0.18 * s); f.userData.noShadow = true; g.add(f); }
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dotTex, color: 0xff9a3a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.scale.setScalar(2.6 * s); halo.position.set(0, 0.4 * s, 0.3); halo.userData.noShadow = true; g.add(halo);
  g.userData.flames = g.children.slice(0, 3); g.userData.halo = halo; return g;
};
const flicker = (g, t, seed) => { g.userData.flames.forEach((f, i) => { f.scale.y = 0.6 * (0.8 + 0.3 * Math.sin(t * (11 + i * 3) + seed + i)); f.rotation.y = t * 2 + i; }); g.userData.halo.material.opacity = 0.42 + 0.15 * Math.sin(t * 17 + seed); };
const glowHalo = (x, y, z, s, col = 0xffd27a) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: dotTex, color: col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.position.set(x, y, z); m.scale.setScalar(s); m.userData.noShadow = true; m.userData.halo = true; return m; };
const tvMat = new THREE.MeshBasicMaterial({ color: 0x5fb6ff });
const dayMat = new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false });
let statsRun = null;   // per-run counters (missions read these)
const bump = (k, n = 1) => { if (statsRun) { statsRun[k] = (statsRun[k] || 0) + n; pounceGain(k, n); } };
// ---------------------------------------------------------------- backyard
// trees: trunk up to the boughs, then the canopy (a bit inside the leaves — brushing foliage is fine) up to the real treetop
OBJ.pine = { geo: [pineGeo(11), pineGeo(12)], parts: [{ kind: 'c', r: 0.38, bot: 0, top: 1.1 }, { kind: 'c', r: 1.15, bot: 1.1, top: 4.3 }, { kind: 'c', r: 0.85, bot: 4.3, top: 7.4 }, { kind: 'c', r: 0.4, bot: 7.4, top: 10.4 }], upright: true };
OBJ.oak = { geo: [oakGeo(13)], parts: [{ kind: 'c', r: 0.6, bot: 0, top: 4.0 }, { kind: 'c', r: 2.2, bot: 4.0, top: 9.6 }], upright: true };
OBJ.birch = { geo: [birchGeo(14), birchGeo(15)], parts: [{ kind: 'c', r: 0.26, bot: 0, top: 2.8 }, { kind: 'c', r: 1.0, bot: 2.8, top: 8.1 }], upright: true };
OBJ.hydrangea = { geo: [hydrangeaGeo(1), hydrangeaGeo(2)], parts: [{ kind: 'c', r: 0.85, bot: 0, top: 1.1 }] };
OBJ.gnome = { geo: gnomeGeo2(), parts: [{ kind: 'c', r: 0.3, bot: 0, top: 1.4 }], msg: 'Sam tripped over a garden gnome!' };
OBJ.grill = { geo: grillGeo(), parts: [{ kind: 'c', r: 0.55, bot: 0, top: 2.7 }], upright: true };
OBJ.woodpile = { geo: woodpileGeo(), sols: [{ hx: 1.35, z0: -1.15, z1: 1.15, top: () => 1.55 }] };
OBJ.picnic = { geo: picnicGeo(), sols: [{ hx: 1.32, z0: -3, z1: 3, top: () => 2.48, bot: 2.3 }, { dx: -2, hx: 0.45, z0: -3, z1: 3, top: () => 1.52, bot: 1.38 }, { dx: 2, hx: 0.45, z0: -3, z1: 3, top: () => 1.52, bot: 1.38 }],
  parts: [-2.3, 2.3].flatMap(z => [{ kind: 'c', dx: -1.05, dz: z, r: 0.14, bot: 0, top: 2.3 }, { kind: 'c', dx: 1.05, dz: z, r: 0.14, bot: 0, top: 2.3 }]) };
OBJ.wallX = { geo: stoneWallGeo(8), parts: [{ kind: 'x', half: 3.8, r: 0.45, bot: 0, top: 1.05 }] };
OBJ.pool = { geo: poolGeo(), parts: [{ kind: 'b', hx: 2.6, hz: 4.1, bot: 0, top: 3.75 }, { kind: 'b', dx: 3.15, dz: 1.9, hx: 0.5, hz: 0.55, bot: 0, top: 4 }, { kind: 'b', dx: -3.1, dz: -3, hx: 0.42, hz: 0.42, bot: 0, top: 1 }], msg: 'Sam fell in the pool!', splash: true, upright: true };
OBJ.plunge = { geo: plungeGeo(), parts: [{ kind: 'c', r: 1.2, bot: 0, top: 2.15 }, { kind: 'b', dx: 1.7, dz: 0.2, hx: 0.45, hz: 0.4, bot: 0, top: 1 }], msg: 'Brrr! Into the cold plunge!', splash: true, upright: true };
OBJ.shack = {
  geo: shackGeo(), upright: true, sols: [{ hx: 2.45, z0: -2.65, z1: 2.65, top: u => 4.05 + 1.85 * (1 - Math.abs(2 * u - 1)) }],
  parts: [{ kind: 'b', dx: 3.4, dz: 1.3, hx: 0.2, hz: 0.95, bot: 0, top: 1.2 }, { kind: 'b', dx: -3.2, dz: 0.5, hx: 0.32, hz: 1.65, bot: 0, top: 0.95 }],
  build(b) { const s = signMesh('CRACK SHACK', 3.4, 0.85, '#2f2a24', '#f4d35e', 'bold 72px "Trebuchet MS", sans-serif', '#c9a36a'); s.position.set(0, 4.62, 2.79); b.add(s); },
};
OBJ.towers = {
  geo: towersGeo(), upright: true, cast: true,
  sols: [{ dx: -4.5, hx: 2.1, z0: -2.1, z1: 2.25, top: () => 5.32 }, { dx: 4.5, hx: 2.1, z0: -2.1, z1: 2.25, top: () => 5.32 },
    { dx: 0, hx: 2.45, z0: -1.0, z1: 1.0, top: () => 5.2, bot: 4.95 },
    { dx: 4.5, hx: 0.85, z0: -7.4, z1: -2.1, top: u => 5.3 - 4.85 * u, launch: 1.25 }],
  build(b) { const s = signMesh('TWIN TOWERS', 3.4, 0.75, '#f4ead2', '#2e7d4a', 'bold 70px Georgia, serif', '#2e7d4a'); s.position.set(0, 4.45, 1.02); b.add(s); },
};
OBJ.swing = {
  geo: swingFrameGeo(), upright: true,
  parts: [{ kind: 'z', dx: -2.75, half: 1.6, r: 0.22, bot: 0, top: 8.0 }, { kind: 'z', dx: 2.75, half: 1.6, r: 0.22, bot: 0, top: 8.0 }, { kind: 'b', dx: -1.08, hx: 0.5, hz: 0.28, bot: 1, top: 1.6, seat: 0 }, { kind: 'b', dx: 1.08, hx: 0.5, hz: 0.28, bot: 1, top: 1.6, seat: 1 }],
  build(b, root) { root.userData.seats = [-1.08, 1.08].map(x => { const p = new THREE.Group(); p.position.set(x, 7.75, 0); p.add(new THREE.Mesh(swingSeatGeo(), matFlat)); b.add(p); return p; }); },
  update(o, dt) {
    o.ph += dt * 1.85;
    o.mesh.userData.seats.forEach((p, i) => { const a = 0.42 * Math.sin(o.ph + i * 2.6); p.rotation.x = -a; const q = o.parts[2 + i]; q.dz = 6.35 * Math.sin(a); const y = 7.75 - 6.35 * Math.cos(a); q.bot = y - 0.42; q.top = y + 0.2; });
  },
};
OBJ.patio = {
  geo: patioGeo(), upright: true,
  parts: [{ kind: 'c', dz: -1.0, r: 1.2, bot: 0, top: 1.25 }, { kind: 'b', dx: -2.7, dz: -1.4, hx: 0.85, hz: 0.85, bot: 0, top: 2.4 }, { kind: 'b', dx: 2.7, dz: -1.4, hx: 0.85, hz: 0.85, bot: 0, top: 2.4 }], msg: 'Sam singed his whiskers in the fire pit!',
  build(b, root) { const f = fireGroup(0, 0.42, -1.0, 1.3); b.add(f); root.userData.fire = f; },
  update(o) { flicker(o.mesh.userData.fire, animTime, o.ph); },
};
OBJ.wicket = {
  geo: croquetGeo('wicket'), cast: false, hb: { kind: 'none' },
  touch(o) { if (!o.passed2 && o.zPrev < 0 && o.z >= 0) { o.passed2 = true; if (Math.abs(px - o.x) < 0.5 && h < 0.6) { bump('wickets'); addCans(3, '+3 WICKET!'); } } },
};
OBJ.stake = { geo: croquetGeo('stake'), parts: [{ kind: 'c', r: 0.12, bot: 0, top: 1.7 }], upright: true };
const kickable = (r, msgKey) => ({
  hb: { kind: 'none' }, upright: true,
  touch(o, bot) {
    if (o.kickCd > 0 || bot > o.y + r * 2 + 0.3) return;
    const d = Math.hypot(o.x - px, o.z);
    if (d < r + 0.45 && o.z > -1.2 && o.z < 0.9) { o.vz = -(speed + rand(6, 10)); o.vx = (o.x - px) * 4 + vx * 0.5 + rand(-1.5, 1.5); o.vy = rand(2, 4); o.kickCd = 0.5; sfx2.kick(); bump(msgKey); camFx.trauma += 0.05; }
  },
  update(o, dt) {
    o.kickCd = (o.kickCd || 0) - dt;
    o.vz *= Math.exp(-0.9 * dt); o.vx *= Math.exp(-1.5 * dt); o.x += o.vx * dt;
    if (Math.abs(o.x) > LIM + 1) { o.x = Math.sign(o.x) * (LIM + 1); o.vx *= -0.5; }
    o.vy = (o.vy || 0) - 20 * dt; o.y = Math.max(0, o.y + o.vy * dt); if (o.y === 0) o.vy = Math.abs(o.vy) > 2 ? -o.vy * 0.4 : 0;
    const b = o.mesh.userData.body; b.rotation.x -= (o.vz + speed * 0) * dt / r * 0.5; b.rotation.z -= o.vx * dt / r;
  },
});
['0x1d3557', '0xe63946', '0x111111', '0xffd166'].forEach((c, i) => { OBJ['cball' + i] = Object.assign(kickable(0.28, 'kicks'), { geo: croquetGeo(+c) }); });
// ---------------------------------------------------------------- basement
OBJ.pooltable = { geo: poolTableGeo(), sols: [{ hx: 2.3, z0: -4.25, z1: 4.25, top: () => 2.78, bot: 1.8 }], upright: true,
  parts: [-3.5, 3.5].flatMap(z => [{ kind: 'c', dx: -1.8, dz: z, r: 0.28, bot: 0, top: 1.85 }, { kind: 'c', dx: 1.8, dz: z, r: 0.28, bot: 0, top: 1.85 }]) };
OBJ.sectional = { geo: sectionalGeo(), upright: true, sols: [{ dx: 0.25, hx: 1.35, z0: -4, z1: 4, top: () => 1.55 }, { dx: -1.35, hx: 0.32, z0: -4, z1: 4, top: () => 3.2 }, { dx: 2.6, hx: 1.1, z0: -4.05, z1: -0.8, top: () => 1.55 }, { dx: 2.7, hx: 1.2, z0: -4.05, z1: -3.45, top: () => 3.2 }] };
OBJ.tv = {
  geo: tvGeo(), upright: true, parts: [{ kind: 'b', hx: 2.5, hz: 0.75, bot: 0, top: 4.9 }], msg: 'Sam knocked the TV over!',
  build(b) { b.children[0].material = [matFlat, tvMat]; },
};
OBJ.bed = { geo: bedGeo(), upright: true, sols: [{ hx: 2.6, z0: -3.25, z1: 3.45, top: () => 2.2, bounce: 13 }, { hx: 2.8, z0: -3.62, z1: -3.25, top: () => 4.8 }] };
OBJ.beanbag = { geo: beanbagGeo(), upright: true, sols: [{ hx: 1.35, z0: -1.4, z1: 1.4, top: u => 1.05 + 0.45 * Math.sin(u * Math.PI), bounce: 10.5 }] };
OBJ.coffee = { geo: coffeeGeo(), upright: true, sols: [{ hx: 1.32, z0: -0.78, z1: 0.78, top: () => 1.34, bot: 1.16 }],
  parts: [-0.6, 0.6].flatMap(z => [{ kind: 'c', dx: -1.15, dz: z, r: 0.09, bot: 0, top: 1.2 }, { kind: 'c', dx: 1.15, dz: z, r: 0.09, bot: 0, top: 1.2 }]) };
OBJ.blocks = { geo: [blocksGeo(0), blocksGeo(2), blocksGeo(4)], parts: [{ kind: 'c', dx: 0.2, dz: 0.1, r: 0.72, bot: 0, top: 2.05 }, { kind: 'c', dx: -0.8, dz: 0.5, r: 0.45, bot: 0, top: 0.7 }, { kind: 'c', dx: 1.1, dz: -0.9, r: 0.45, bot: 0, top: 0.7 }], msg: 'Sam tripped on the toy blocks!' };
OBJ.lamp = { geo: lampGeo(), upright: true, parts: [{ kind: 'c', r: 0.3, bot: 0, top: 5.0 }, { kind: 'c', r: 0.7, bot: 4.85, top: 5.8 }], build(b) { b.add(glowHalo(0, 5.2, 0.1, 3)); } };
OBJ.box1 = { geo: cardboardGeo(1), upright: true, sols: [{ hx: 0.9, z0: -0.85, z1: 0.85, top: () => 1.42 }] };
OBJ.box2 = { geo: cardboardGeo(2), upright: true, sols: [{ hx: 0.9, z0: -0.85, z1: 0.85, top: () => 2.82 }] };
OBJ.box3 = { geo: cardboardGeo(3), upright: true, sols: [{ hx: 0.9, z0: -0.85, z1: 0.85, top: () => 4.22 }] };
OBJ.nerf = {
  geo: nerfGeo(), upright: true, cast: false, hb: { kind: 'none' },
  update(o, dt) {
    o.t += dt;
    if (o.z > -55 && o.z < -4 && o.t > o.next) { o.next = o.t + rand(1.1, 1.6); addObs('dart', o.x - Math.sign(o.x) * 0.6, o.z, 0, { vx: -Math.sign(o.x) * 9 }); sfx2.dart(); }
  },
  init(o) { o.next = rand(0, 0.8); o.ry = o.x > 0 ? Math.PI / 2 : -Math.PI / 2; },
};
OBJ.dart = {
  geo: dartGeo(), upright: true, cast: false, parts: [{ kind: 'x', half: 0.28, r: 0.08, bot: 0.92, top: 1.32 }], msg: 'Nerfed!',
  build(b) { b.children[0].position.y = 1.12; },
  update(o, dt) { o.x += o.vx * dt; if (Math.abs(o.x) > HALF + 3) { o.dead = true; o.mesh.visible = false; } o.ry = o.vx > 0 ? Math.PI : 0; },
};
OBJ.heater = { geo: heaterGeo(), upright: true, parts: [{ kind: 'c', r: 0.95, bot: 0, top: 5.0 }, { kind: 'c', r: 0.45, bot: 5.0, top: 9.4 }] };
OBJ.furnace = { geo: furnaceGeo(), upright: true, parts: [{ kind: 'b', hx: 1.3, hz: 1.2, bot: 0, top: 5.0 }, { kind: 'b', hx: 0.8, hz: 0.8, bot: 5.0, top: 9.2 }, { kind: 'b', dz: -3, hx: 0.7, hz: 3, bot: 7.9, top: 8.9 }] };
OBJ.shelving = { geo: shelvingGeo(), upright: true, sols: [{ hx: 2.0, z0: -0.72, z1: 0.72, top: () => 5.85 }] };
OBJ.washer = { geo: washerGeo2(), upright: true, sols: [{ hx: 2.5, z0: -1.15, z1: 1.15, top: () => 3.5 }] };
OBJ.totes2 = { geo: totesGeo2(2), upright: true, sols: [{ hx: 1.05, z0: -0.8, z1: 0.8, top: () => 2.6 }] };
OBJ.totes3 = { geo: totesGeo2(3), upright: true, sols: [{ hx: 1.05, z0: -0.8, z1: 0.8, top: () => 3.9 }] };
OBJ.paint = { geo: paintGeo2(), upright: true, parts: [{ kind: 'c', r: 0.8, bot: 0, top: 0.9 }] };
OBJ.basket = { geo: basketGeo(), upright: true, parts: [{ kind: 'c', r: 0.85, bot: 0, top: 1.4 }] };
OBJ.lally = { geo: lallyGeo(), upright: true, parts: [{ kind: 'c', r: 0.2, bot: 0, top: 9.0 }] };
// ---------------------------------------------------------------- neighbourhood
const CAR_PAINT = [0xc1121f, 0x2a6fdb, 0xe9ecef, 0x2b2d42, 0x6c757d, 0x2a9d8f];
OBJ.car = { geo: CAR_PAINT.map(c => carGeo(c, false)), upright: true, hb: { kind: 'solid' }, touch(o) { if (!o.counted && h > 3.2 && Math.abs(px - o.x) < 1.6 && o.z > -3 && o.z < 3) { o.counted = true; bump('cars'); } }, sols: [{ hx: 1.5, z0: -3.2, z1: 3.2, top: profile([[0, 2.0], [1.6, 2.3], [2.3, 3.7], [4.4, 3.75], [5.3, 2.5], [6.4, 2.35]]) }] };
OBJ.rarecar = {
  geo: carGeo(0xffb703, true), upright: true, parts: [{ kind: 'b', hx: 1.55, hz: 3.25, bot: 0, top: 2.9 }], msg: 'Bonked by the super rare car!',
  init(o) { o.vz = 7; o.ry = 0; },
  update(o) { if (!o.seen && o.z > 3) { o.seen = true; bump('rare'); addCans(25, '🏎️ SUPER RARE CAR! +25'); sfx2.horn(); meow('excited', 0.3); } },
};
const PEOPLE = [[0xe63946, 0x1d3557, 0xf1c9a5, 0x3b2a14], [0x2a9d8f, 0x3a3a3a, 0x8d5524, 0x111111], [0xffd166, 0x5a4a3a, 0xe0ac69, 0xb5651d], [0x6a4c93, 0x264653, 0xc68642, 0x2b2b2b],
  [0xf4f1de, 0x3d5a80, 0xf1c9a5, 0xd4a373], [0x52b788, 0x6c584c, 0x5a3825, 0x1d1d22], [0xff8fab, 0x2b2d42, 0xffdbac, 0x8b4513], [0x8d99ae, 0x1d3557, 0xe0ac69, 0xc0c0c0], [0xf77f00, 0x495057, 0x8d5524, 0x2b2b2b], [0x3a86ff, 0xd9c49a, 0xf1c9a5, 0xe9c46a]];
OBJ.walker = {
  upright: true, parts: [{ kind: 'c', r: 0.5, bot: 0, top: 5.4 }, { kind: 'b', dx: -1.6, hx: 0.5, hz: 0.95, bot: 0, top: 2.1 }], msg: 'Sam ran into a neighbour!',
  build(b, root) {
    const pal = PEOPLE[randInt(PEOPLE.length)], W = walkerGeo(...pal), D = dogGeo([0xc68642, 0x3b2a14, 0xf1e3c6, 0x7a7a7a][randInt(4)]);
    const person = new THREE.Group(); b.add(person); person.add(new THREE.Mesh(W.body, matFlat));
    const limb = (g, x, y, z, parent) => { const p = new THREE.Group(); p.position.set(x, y, z); p.add(new THREE.Mesh(g, matFlat)); parent.add(p); return p; };
    const legs = [limb(W.leg, -0.28, 2.5, 0, person), limb(W.leg, 0.28, 2.5, 0, person)], arms = [limb(W.arm, -0.75, 4.25, 0, person), limb(W.arm, 0.75, 4.25, 0, person)];
    const dog = new THREE.Group(); b.add(dog); dog.add(new THREE.Mesh(D.body, matFlat));
    const dl = [[-0.25, 0.5], [0.25, 0.5], [-0.25, -0.5], [0.25, -0.5]].map(p => limb(D.leg, p[0], 0.75, p[1], dog));
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    const leash = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xd62828 })); leash.frustumCulled = false; b.add(leash);
    Object.assign(root.userData, { person, legs, arms, dog, dl, leash });
  },
  init(o) { o.vx = (Math.random() < 0.5 ? -1 : 1) * rand(1.6, 2.2); o.ry = 0; },
  update(o, dt) {
    o.x += o.vx * dt; if (Math.abs(o.x) > LIM + 2.5) { o.x = Math.sign(o.x) * (LIM + 2.5); o.vx = -o.vx; }
    const u = o.mesh.userData, dir = Math.sign(o.vx), ph = (o.ph += dt * Math.abs(o.vx) * 2.6);
    u.person.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    u.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + i * Math.PI) * 0.5; }); u.arms.forEach((a, i) => { a.rotation.x = -Math.sin(ph + i * Math.PI) * 0.45; });
    u.dog.position.set(-dir * 1.6, 0, 0.6); u.dog.rotation.y = u.person.rotation.y;
    u.dl.forEach((l, i) => { l.rotation.x = Math.sin(ph * 1.6 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.6; });
    o.parts[1].dx = -dir * 1.6; o.parts[1].dz = 0.6;
    const a = u.leash.geometry.attributes.position; a.setXYZ(0, dir * 0.1, 2.9, 0.15); a.setXYZ(1, -dir * 1.6 + dir * 0.9, 1.5, 0.6); a.needsUpdate = true;
  },
};
// pedestrians walking up and down the street — toward Sam or away from him, alone or in groups, some with a dog
OBJ.ped = {
  upright: true, parts: [{ kind: 'c', r: 0.48, bot: 0, top: 5.4 }, { kind: 'b', dx: 0.95, hx: 0.3, hz: 0.9, bot: 0, top: 2.1, off: true }], msg: 'Sam ran into a neighbour!',
  build(b, root) {
    OBJ.walker.build(b, root);
    root.userData.person.scale.setScalar(1);
  },
  init(o, m) {
    const u = m.userData, k = o.kid ? rand(0.62, 0.72) : rand(0.94, 1.07);
    u.person.scale.setScalar(k); o.parts[0].r = 0.48 * k;
    o.dir = o.dir || (Math.random() < 0.5 ? 1 : -1);   // +1 walks toward Sam, -1 walks away
    o.vz = o.dir * rand(1.3, 1.9) * (o.kid ? 1.05 : 1); o.vx = 0; o.ry = 0;
    u.dog.visible = u.leash.visible = !!o.dog; o.parts[1].off = !o.dog;
    o.side = o.side || (Math.random() < 0.5 ? 1 : -1); o.ph = rand(0, 6);
    const far = Math.abs(o.x) > LIM + 1; m.traverse(c => { if (c.isMesh) c.userData.noShadow = far; }); m.userData.cs = undefined;   // sidewalk walkers skip shadows (draw-call budget)
  },
  update(o, dt) {
    const u = o.mesh.userData, ph = (o.ph += dt * Math.abs(o.vz) * 2.7), face = o.dir > 0 ? 0 : Math.PI;
    u.person.rotation.y = face; u.person.position.set(0, Math.abs(Math.sin(ph)) * 0.05, 0);
    u.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + i * Math.PI) * 0.5; }); u.arms.forEach((a, i) => { a.rotation.x = -Math.sin(ph + i * Math.PI) * 0.42; a.rotation.z = (i ? -1 : 1) * 0.05; });
    if (o.dog) {
      const dx = o.side * 0.95, dz = o.dir * 0.9;
      u.dog.position.set(dx, 0, dz); u.dog.rotation.y = face + Math.sin(ph * 0.5) * 0.15;
      u.dl.forEach((l, i) => { l.rotation.x = Math.sin(ph * 1.7 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.6; });
      o.parts[1].dx = dx; o.parts[1].dz = dz;
      const a = u.leash.geometry.attributes.position; a.setXYZ(0, o.side * 0.75, 2.85, o.dir * 0.2); a.setXYZ(1, dx, 1.5, dz + o.dir * 0.55); a.needsUpdate = true;
    }
  },
};
// a group walking together: side by side (couples, families) or strung out in a line
function pedGroup(x, z, n, dir, line) {
  const dog = Math.random() < 0.35, kids = n >= 3 && Math.random() < 0.5;
  for (let i = 0; i < n; i++) {
    const off = line ? 0 : (i - (n - 1) / 2) * 1.05, zz = line ? -i * 1.8 * dir : rand(-0.35, 0.35);
    addObs('ped', clamp(x + off, -LIM - 3.5, LIM + 3.5), z + zz, 0, { dir, dog: dog && i === 0, kid: kids && i >= 2, side: off <= 0 ? -1 : 1 });
  }
}
function sidewalkPeds(z) {   // people on both sidewalks, just for life — Sam can't reach them
  const n = Math.random() < 0.75 ? 1 + randInt(2) : 0;
  for (let k = 0; k < n; k++) { const sd = Math.random() < 0.5 ? -1 : 1; pedGroup(sd * rand(HALF + 1.4, HALF + 2.4), z - rand(0, 12), 1 + (Math.random() < 0.35 ? 1 : 0), Math.random() < 0.5 ? 1 : -1, true); }
}
OBJ.bin = { geo: [binGeo2(0), binGeo2(1)], upright: true, parts: [{ kind: 'c', r: 0.95, bot: 0, top: 3.4 }] };
OBJ.cone = { geo: coneGeo2(), upright: true, parts: [{ kind: 'c', r: 0.42, bot: 0, top: 1.55 }] };
OBJ.sawhorse = { geo: sawhorseGeo(), upright: true, parts: [{ kind: 'x', half: 1.9, r: 0.12, bot: 0.92, top: 1.5 }, { kind: 'c', dx: -1.8, r: 0.2, bot: 0, top: 1.5 }, { kind: 'c', dx: 1.8, r: 0.2, bot: 0, top: 1.5 }] };
OBJ.hydrant = { geo: hydrantGeo(), upright: true, parts: [{ kind: 'c', r: 0.42, bot: 0, top: 1.75 }] };
OBJ.snowman = { geo: snowmanGeo(), upright: true, parts: [{ kind: 'c', r: 0.9, bot: 0, top: 4 }], msg: 'Sam knocked over a snowman!' };
OBJ.bball = Object.assign(kickable(0.4, 'kicks'), { geo: bballGeo() });
OBJ.mailboxX = { geo: mailboxGeo(2), upright: true, parts: [{ kind: 'c', r: 0.35, bot: 0, top: 2.6 }] };
// ---------------------------------------------------------------- gateways (no collision; trigger the stage change)
OBJ.gate_backyard = { geo: gateArborGeo(), upright: true, cast: false, hb: { kind: 'none' }, gate: true };
OBJ.gate_basement = { geo: gateHouseGeo(), upright: true, cast: false, hb: { kind: 'none' }, gate: true };
OBJ.gate_hood = { geo: gateGarageGeo(), upright: true, cast: false, hb: { kind: 'none' }, gate: true, build(b) { b.children[0].material = [matFlat, dayMat]; } };
OBJ.gate_fields = {
  geo: gateRanchGeo(), upright: true, cast: false, hb: { kind: 'none' }, gate: true,
  build(b) { const s = signMesh("SAM'S HILL", 6, 1.3, '#5b3a1e', '#f4ead2', 'bold 90px Georgia, serif', '#f4ead2'); s.position.set(0, 9.2, 0.32); b.add(s); },
};
// ---------------------------------------------------------------- pickups: power-ups & golden fish
const PU = {
  mariachi: { icon: '🌶️', name: 'Mariachi Chili', base: 10, col: 0xd62828, desc: 'Sam eats a hot chili and suits up: runs faster, jumps higher, and the sombrero floats him down slowly' },
  magnet: { icon: '🧲', name: 'Can Magnet', base: 8, col: 0xe63946, desc: 'Pulls nearby cans straight to Sam' },
  shield: { icon: '📦', name: 'Box Fort', base: 12, col: 0xc49a6c, desc: 'A cardboard box fort that takes one hit for Sam' },
  catnip: { icon: '🌿', name: 'Catnip Rush', base: 5, col: 0x52b788, desc: 'Sam goes wild: faster, and smashes straight through obstacles' },
};
const puGeo = k => {
  const col = PU[k].col;
  if (k === 'magnet') return merge([P(new THREE.TorusGeometry(0.28, 0.1, 5, 10, Math.PI), col, 0, 0.05, 0, 0, 0, Math.PI), P(Gx.box, 0xdee2e6, -0.28, 0.12, 0, 0, 0, 0, 0.2, 0.16, 0.2), P(Gx.box, 0xdee2e6, 0.28, 0.12, 0, 0, 0, 0, 0.2, 0.16, 0.2)]);
  if (k === 'shield') return merge([P(Gx.box, col, 0, 0, 0, 0, 0.5, 0, 0.5, 0.42, 0.5), P(Gx.box, 0xd9c79a, 0, 0.22, 0, 0, 0.5, 0, 0.12, 0.02, 0.52)]);
  if (k === 'mariachi') return chiliGeo(1);
  return merge([0, 1, 2, 3, 4].map(i => P(Gx.cone4, col, Math.cos(i * 1.26) * 0.14, 0.05, Math.sin(i * 1.26) * 0.14, Math.sin(i * 1.26) * 0.6, 0, -Math.cos(i * 1.26) * 0.6, 0.1, 0.42, 0.05)));
};
for (const k of Object.keys(PU)) OBJ['pu_' + k] = {
  geo: puGeo(k), cast: false, hb: { kind: 'none' }, upright: true,
  build(b) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 4, 16), new THREE.MeshBasicMaterial({ color: 0xffffff })); b.add(ring); b.add(glowHalo(0, 0, 0, 2.2, 0xfff3b0)); b.userData.ring = ring; },
  init(o, m) { m.userData.body.scale.setScalar(1.6); },
  update(o) { const b = o.mesh.userData.body; b.position.y = 1.05 + Math.sin(animTime * 3 + o.ph) * 0.12; b.children[0].rotation.y = animTime * 2.5; b.userData.ring.rotation.set(Math.PI / 2 + Math.sin(animTime) * 0.3, 0, animTime); },
  touch(o, bot, top) { if (Math.abs(o.x - px) < 1.0 && o.z > -1.2 && o.zPrev < 1.2 && bot < 2 + o.y && top > o.y) { o.dead = true; o.mesh.visible = false; activatePU(k); } },
};
OBJ.goldfish = {
  geo: merge([P(Gx.ico1, 0xffc93c, 0, 0, 0, 0, 0, 0, 0.32, 0.22, 0.12), P(Gx.cone3, 0xf4a300, 0.42, 0, 0, 0, 0, Math.PI / 2, 0.2, 0.28, 0.06), P(Gx.ico0, 0x1d1d22, -0.18, 0.05, 0.09, 0, 0, 0, 0.04)]), cast: false, hb: { kind: 'none' }, upright: true,
  build(b) { b.add(glowHalo(0, 0, 0, 2.6, 0xffe066)); b.scale.setScalar(1.6); },
  update(o) { const b = o.mesh.userData.body; b.position.y = Math.sin(animTime * 2.5) * 0.15; b.children[0].rotation.y = animTime * 3; },
  touch(o, bot, top) { if (Math.abs(o.x - px) < 1.0 && o.z > -1.2 && o.zPrev < 1.2 && bot < o.y + 0.7 && top > o.y - 0.5) { o.dead = true; o.mesh.visible = false; bump('fish'); sfx2.fish(); meow('mrrp', 0.1); addCans(25, '🐟 GOLDEN FISH! +25'); camFx.fovKick = 5; } },
};
// ---------------------------------------------------------------- power-up state
let magnetT = 0, shieldT = 0, catnipT = 0, invulnT = 0, mariachiT = 0;
const shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 1), new THREE.MeshLambertMaterial({ color: 0xffe3a3, transparent: true, opacity: 0.22, flatShading: true, emissive: 0x7a5a2a, depthWrite: false }));
shieldMesh.visible = false; scene.add(shieldMesh);
const puLevel = k => (store.get('pu', {})[k] || 0);
const puDur = k => PU[k].base * (1 + 0.25 * puLevel(k));
function activatePU(k) {
  sfx2.power(); bump('pu'); camFx.fovKick = 6; meow(k === 'mariachi' ? 'mrrp' : 'excited');
  if (k === 'mariachi') { bump('mariachi'); startChiliCutscene(); updatePUHud(); return; }
  if (k === 'magnet') magnetT = puDur(k);
  if (k === 'shield') { shieldT = puDur(k); shieldMesh.visible = true; }
  if (k === 'catnip') { catnipT = puDur(k); }
  toast(PU[k].icon + ' ' + PU[k].name + '!'); updatePUHud();
}
function updatePUHud() {
  const el = $('puHud'); if (!el) return;
  const items = [['mariachi', mariachiT], ['magnet', magnetT], ['shield', shieldT], ['catnip', catnipT]].filter(a => a[1] > 0);
  el.innerHTML = items.map(([k, t]) => `<div class="pu"><span>${PU[k].icon}</span><i style="width:${Math.round(100 * t / puDur(k))}%"></i></div>`).join('');
}
function tickPU(dt) {
  if (magnetT > 0) magnetT -= dt; if (catnipT > 0) catnipT -= dt; if (invulnT > 0) invulnT -= dt;
  if (mariachiT > 0) { mariachiT -= dt; mariachiFrame(dt); if (mariachiT <= 0) endMariachi(); }
  if (shieldT > 0) { shieldT -= dt; if (shieldT <= 0) shieldMesh.visible = false; }
  if (shieldMesh.visible) { cat.body.getWorldPosition(_v); shieldMesh.position.copy(_v); shieldMesh.rotation.y += dt; shieldMesh.material.opacity = 0.18 + 0.06 * Math.sin(animTime * 6) + (shieldT < 2 ? 0.15 * Math.sin(animTime * 25) : 0); }
  if (Math.floor(animTime * 10) !== tickPU.k) { tickPU.k = Math.floor(animTime * 10); updatePUHud(); }
  if (magnetT > 0 || PO.t > 0) for (const o of obstacles) {
    if (o.type !== 'can' || o.dead || o.z < -14 || o.z > 1.5) continue;
    const dx = px - o.x, dy = h + 0.7 - o.y, dz = -o.z, d = Math.hypot(dx, dy, dz);
    if (d < 1.0) { grabCan(o); continue; }
    const k = Math.min(1, dt * (14 / Math.max(d, 1)));
    o.x += dx * k * 1.2; o.y += dy * k * 1.2; o.z += dz * k;
  }
  if (catnipT > 0 && Math.random() < 0.7) emitDust(1, px + rand(-0.4, 0.4), surfY(px, 0) + h + rand(0.2, 1), 0.3, 0.5);
}
function smashObs(o) {
  o.dead = true; o.fly = { vx: (o.x - px) * 3 + rand(-3, 3), vy: rand(7, 11), vz: -speed * 0.6, sx: rand(-6, 6), sz: rand(-6, 6) };
  sfx2.smash(); camFx.trauma += 0.25; emitDust(20, o.x, surfY(o.x, o.z) + 0.5, o.z, 1.6);
  if (catnipT <= 0 && PO.t <= 0 && shieldT > 0) { shieldT = 0; shieldMesh.visible = false; invulnT = 1; sfx2.pop(); toast('📦 Box fort saved you!'); }
  bump('smash');
}
function grabCan(o) { o.dead = true; o.mesh.visible = false; cans++; $('gifts').textContent = cans; sfx.can(); bump('cans'); }
function addCans(n, msg) { cans += n; $('gifts').textContent = cans; bump('cans', n); if (msg) toast(msg); }
function bounceOff(v, impact = 0) {
  vy = v + Math.min(impact * 0.2, 3); grounded = false; canDouble = true; airTime = 0; onSolid = false; sliding = false;
  sfx2.boing(); camFx.trauma += 0.1; camFx.fovKick = 4; bump('bounces'); landK = 0.8; landT = 0.15;
}

// ---------------------------------------------------------------- spawn helpers
const lanesExcept = free => [0, 1, 2, 3, 4].filter(i => i !== free).sort(() => Math.random() - 0.5);
const diff = () => smooth(0, 4000, dist);
function hazardRow(z, free, pool, nMax) {
  const others = lanesExcept(free), n = Math.min(nMax || 4, blockerCount());
  for (let i = 0; i < n; i++) addObs(pool[randInt(pool.length)], LANES[others[i]] + rand(-0.3, 0.3), z + rand(-1.5, 1.5));
  if (Math.random() < 0.5) canLine(LANES[free], z + 4, 2 + randInt(4));
}
function nextFree() { const f = clamp(lastFree + randInt(5) - 2, 0, 4); lastFree = f; return f; }
function maybePickup(z) {   // power-ups & golden fish sprinkled in from level-gated unlocks
  const lvl = PROG.level;
  if (!statsRun) return;
  if (!statsRun.fishSpawned && stageT > 8 && Math.random() < 0.12) { statsRun.fishSpawned = (statsRun.fishSpawned || 0) + 1; addObs('goldfish', LANES[randInt(5)], z, rand(1.6, 3.2)); return; }
  const avail = Object.keys(PU_LVL).filter(k => lvl >= PU_LVL[k]);
  if (avail.length && dist - (statsRun.lastPU || -200) > 320 && Math.random() < 0.35) { statsRun.lastPU = dist; addObs('pu_' + avail[randInt(avail.length)], LANES[randInt(5)], z, 0); }
}
// ---------------------------------------------------------------- BACKYARD
// a paved patio across the whole yard, long enough for ~1.6 s of running, dressed with furniture
function patioRun(z) {
  const L = clamp(speed * 1.8, 28, 64), near = z + 3, far = z - L;
  U.uPatio.value.set(far - scroll, near - scroll);
  addObs('lights', 0, near - 2); addObs('lights', 0, far + 4); if (L > 36) addObs('lights', 0, (near + far) / 2);
  const kinds = ['bistro', 'firepit', 'lounger', 'planter', 'sofa', 'grill'];
  let f = 2, zz = z - 4;
  while (zz > far + 6) {
    f = clamp(f + randInt(3) - 1, 0, 4);
    const k = kinds[randInt(kinds.length)];
    if (k === 'firepit' || k === 'bistro') {   // wide pieces: centred two lanes from the free one
      const c = f <= 1 ? f + 2 + randInt(Math.min(2, 4 - f - 1)) : f >= 3 ? f - 2 - randInt(Math.min(2, f - 1)) : [0, 4][randInt(2)];
      addObs(k, LANES[c], zz);
      if (k === 'firepit') for (let i = 0; i < 4; i++) addObs('can', LANES[c], zz + 0.5 - i * 0.9, 0.7 + Math.sin(i / 3 * Math.PI) * 1.5);
    } else {
      for (const i of lanesExcept(f).slice(0, 1 + randInt(2))) addObs(k === 'lounger' || k === 'sofa' ? k : Math.random() < 0.5 ? k : 'planter', LANES[i], zz - rand(0, 1.5));
    }
    canLine(LANES[f], zz + 2, 2);
    zz -= rand(9, 12);
  }
  lastFree = f; return L + 2;
}
function spawnBackyard(z) {
  maybePickup(z - 6);
  const r = Math.random(), L = 1 + randInt(3), x = LANES[L], D = diff();
  if (r < 0.1) {   // double swing set: thread between the swings, or slide under them
    addObs('swing', x, z); canLine(x, z + 6, 3); for (let i = 0; i < 3; i++) addObs('can', x, z - 3 - i * 2, 0.5);
    const o = lanesExcept(L).filter(i => Math.abs(i - L) > 1); for (const i of o) if (Math.random() < 0.6) addObs(['pine', 'birch', 'hydrangea'][randInt(3)], LANES[i], z - rand(0, 3));
    lastFree = L; return 6;
  }
  if (r < 0.19) {   // above-ground pool across two lanes
    const s = Math.random() < 0.5 ? -1 : 1; addObs('pool', s * 3.9, z - 4);
    const free = s < 0 ? 3 : 1; canLine(LANES[free], z, 5); if (Math.random() < 0.4 + D * 0.4) addObs('gnome', LANES[s < 0 ? 4 : 0], z - rand(0, 4));
    lastFree = free; return 6;
  }
  if (r < 0.28) {   // the Crack Shack — scramble over the roof
    addObs('shack', x, z - 2.6);
    for (let i = 0; i < 5; i++) { const u = i / 4; addObs('can', x, z - 0.4 - u * 4.4, 4.05 + 1.85 * (1 - Math.abs(2 * u - 1)) + 0.8); }
    for (const i of lanesExcept(L).filter(i => Math.abs(i - L) > 1)) if (Math.random() < 0.5 + D * 0.3) addObs(['grill', 'gnome', 'birch'][randInt(3)], LANES[i], z - rand(0, 4));
    lastFree = L; return 8;
  }
  if (r < 0.36) {   // Twin Towers: run under the bridge, or climb a tower and ride the slide off the right one
    addObs('towers', 0, z - 2.2);
    for (let i = 0; i < 4; i++) addObs('can', 0, z - 0.5 - i * 1.2, 0.6);
    for (let i = 0; i < 3; i++) { addObs('can', -4.5, z - 1.4 - i * 1.2, 6.1); addObs('can', 4.5, z - 1.4 - i * 1.2, 6.1); }
    for (let i = 0; i < 5; i++) addObs('can', 4.5, z - 5 - i * 1.1, 5.3 - 4.85 * (i / 4) + 0.9);
    lastFree = 2; return 10;
  }
  if (r < 0.43) return patioRun(z);
  if (r < 0.5) {   // cold plunge + a row
    const p = randInt(5); addObs('plunge', LANES[p], z); const free = clamp(p + (Math.random() < 0.5 ? -2 : 2), 0, 4);
    for (const i of lanesExcept(free)) if (i !== p && Math.abs(i - free) > 0 && Math.random() < 0.35 + D * 0.4) addObs(['gnome', 'hydrangea', 'grill'][randInt(3)], LANES[i], z - rand(2, 4));
    canLine(LANES[free], z + 2, 4); lastFree = free; return 4;
  }
  if (r < 0.59) {   // croquet: wickets across the lanes, balls to kick, a stake
    for (let i = 0; i < 5; i++) if (i !== 2 || Math.random() < 0.5) addObs('wicket', LANES[i], z - (i % 2) * 6);
    for (let i = 0; i < 3; i++) addObs('cball' + randInt(4), LANES[randInt(5)] + rand(-0.6, 0.6), z - 10 - i * 4);
    addObs('stake', LANES[randInt(5)] + 1.3, z - 18);
    return 14;
  }
  if (r < 0.68) {   // picnic table & woodpile platforms
    addObs('picnic', x, z - 3); for (let i = 0; i < 4; i++) addObs('can', x, z - 1 - i * 1.5, 3.2);
    const w = clamp(L + (Math.random() < 0.5 ? -2 : 2), 0, 4); addObs('woodpile', LANES[w], z - 7); addObs('can', LANES[w], z - 7, 2.3);
    lastFree = L; return 6;
  }
  if (r < 0.76) {   // old New England stone walls: find the gap
    const gapL = randInt(5), gx = LANES[gapL];
    if (gx - 1.3 > -HALF - 1) addObs('wallX', gx - 1.3 - 3.8, z);
    if (gx + 1.3 < HALF + 1) addObs('wallX', gx + 1.3 + 3.8, z);
    canLine(gx, z + 2, 3); lastFree = gapL; return 2;
  }
  if (r < 0.84) {   // grassy kicker
    addObs('kicker', x, z); for (let i = 1; i <= 7; i++) { const t = i * 0.13; addObs('can', x, z - 2.5 - Math.max(speed, 16) * t, 1.7 + 0.75 + 11 * t - 14 * t * t); }
    lastFree = L; return 4;
  }
  hazardRow(z, nextFree(), ['pine', 'oak', 'birch', 'hydrangea', 'gnome', 'grill'], 2 + Math.round(D * 2));
  return 0;
}
// ---------------------------------------------------------------- BASEMENT
function spawnBasement(z) {
  maybePickup(z - 5);
  const fin = zoneAt(z) === 0, r = Math.random(), L = 1 + randInt(3), x = LANES[L], D = diff();
  if (fin) {
    if (r < 0.13) { addObs('pooltable', x, z - 4); for (let i = 0; i < 5; i++) addObs('can', x, z - 1 - i * 1.6, 3.5); for (const i of lanesExcept(L).filter(i => Math.abs(i - L) > 1)) if (Math.random() < 0.5 + D * 0.3) addObs(['blocks', 'lamp', 'basket'][randInt(3)], LANES[i], z - rand(0, 6)); lastFree = L; return 8; }
    if (r < 0.24) { addObs('bed', x, z - 3.4); for (let i = 0; i < 6; i++) { const t = i * 0.12; addObs('can', x, z - 6 - i * 2.2, 2.2 + 13 * t - 14 * t * t + 1); } for (const i of lanesExcept(L).filter(i => Math.abs(i - L) > 1)) if (Math.random() < 0.6) addObs(['blocks', 'lamp'][randInt(2)], LANES[i], z - rand(0, 5)); lastFree = L; return 10; }
    if (r < 0.34) { const s = Math.random() < 0.5 ? -1 : 1; addObs('sectional', s * 3.2, z - 4); const free = s < 0 ? 4 : 0; canLine(LANES[free], z, 5); addObs('coffee', LANES[2], z - 3); addObs('can', LANES[2], z - 3, 2.1); addObs('tv', s * -2.6 + s * 1.3, z - 14); lastFree = free; return 14; }
    if (r < 0.44) { const free = nextFree(); const others = lanesExcept(free).slice(0, 2 + Math.round(D * 2)); others.forEach(i => addObs(['blocks', 'basket', 'beanbag'][randInt(3)], LANES[i], z - rand(-1, 1))); canLine(LANES[free], z + 3, 4); return 0; }
    if (r < 0.54) { const s = Math.random() < 0.5 ? -1 : 1; addObs('nerf', s * (HALF + 0.9), z - 2); addObs('nerf', -s * (HALF + 0.9), z - 18); canLine(LANES[randInt(5)], z, 5); return 16; }
    if (r < 0.66) { const n = 2 + (Math.random() < 0.5 ? 1 : 0); for (let k = 1; k <= n; k++) { addObs('box' + k, x, z - (k - 1) * 1.8); addObs('can', x, z - (k - 1) * 1.8, k * 1.4 + 0.75); } for (let i = 1; i <= 4; i++) addObs('can', x, z - n * 1.8 - i * 2.2, n * 1.4 + 1.1 - i * 0.3); for (const i of lanesExcept(L).filter(i => Math.abs(i - L) > 1)) if (Math.random() < 0.55) addObs(['blocks', 'lamp', 'basket'][randInt(3)], LANES[i], z - rand(0, 3)); lastFree = L; return 6; }
    if (r < 0.75) { addObs('beanbag', x, z); for (let i = 0; i < 5; i++) addObs('can', x, z - 3 - i * 1.8, 2.5 + Math.sin(i / 4 * Math.PI) * 2.5); lastFree = L; return 4; }
    if (r < 0.83) { const tvL = randInt(5); addObs('tv', LANES[tvL] + (tvL < 2 ? 0.6 : tvL > 2 ? -0.6 : 0), z); const free = clamp(tvL + (tvL < 2 ? 2 : -2), 0, 4); canLine(LANES[free], z + 2, 3); lastFree = free; return 2; }
    hazardRow(z, nextFree(), ['blocks', 'lamp', 'basket', 'coffee'], 2 + Math.round(D * 2)); return 0;
  }
  // unfinished side
  if (r < 0.14) { const lal = [0, 2, 4].filter(() => Math.random() < 0.7); for (const i of lal) addObs('lally', LANES[i] + (i === 2 ? rand(-1, 1) : 0), z); canLine(LANES[[1, 3][randInt(2)]], z + 3, 4); return 2; }
  if (r < 0.26) { addObs('washer', x, z); canLine(x, z - 0.5, 2); addObs('can', x - 1.2, z, 4.3); addObs('can', x + 1.2, z, 4.3); for (const i of lanesExcept(L).filter(i => Math.abs(i - L) > 1)) if (Math.random() < 0.5) addObs(['paint', 'basket'][randInt(2)], LANES[i], z - 1); lastFree = L; return 3; }
  if (r < 0.37) { addObs('shelving', x, z); for (let i = 0; i < 3; i++) addObs('can', x, z - 0.4 + i * 0.2 - 0.6 * i, 6.7); for (const i of lanesExcept(L).filter(i => Math.abs(i - L) > 1)) if (Math.random() < 0.6) addObs(['heater', 'furnace'][randInt(2)], LANES[i], z - rand(1, 4)); lastFree = L; return 4; }
  if (r < 0.5) { const n = 2 + randInt(2); addObs('totes2', x, z); if (n > 2) addObs('totes3', x, z - 1.8); for (let i = 0; i < 4; i++) addObs('can', x, z - 1 - i * 1.6, (n > 2 ? 3.9 : 2.6) + 0.8); lastFree = L; return 5; }
  if (r < 0.62) { const free = nextFree(); lanesExcept(free).slice(0, 2 + Math.round(D * 2)).forEach(i => addObs(['heater', 'furnace', 'paint', 'basket'][randInt(4)], LANES[i], z + rand(-1, 1))); canLine(LANES[free], z + 3, 4); return 0; }
  if (r < 0.72) { const free = nextFree(); lanesExcept(free).slice(0, 3).forEach((i, k) => addObs('box' + (1 + (k % 2)), LANES[i], z - k * 0.4)); canLine(LANES[free], z + 2, 3); return 0; }
  if (r < 0.8) { addObs('kicker', x, z); for (let i = 1; i <= 6; i++) { const t = i * 0.13; addObs('can', x, z - 2.5 - Math.max(speed, 16) * t, 1.7 + 0.75 + 11 * t - 14 * t * t); } lastFree = L; return 4; }
  hazardRow(z, nextFree(), ['heater', 'paint', 'basket', 'lally', 'furnace'], 2 + Math.round(D * 2)); return 0;
}
// ---------------------------------------------------------------- NEIGHBOURHOOD
let rareSpawned = false;
function spawnHood(z) {
  maybePickup(z - 6); sidewalkPeds(z);
  const r = Math.random(), D = diff(), win = season === 1;
  if (!rareSpawned && dist > 500 && Math.random() < 0.025) { rareSpawned = true; const L = randInt(5); addObs('rarecar', LANES[L], z - 6); const free = clamp(L + (L < 2 ? 2 : -2), 0, 4); canLine(LANES[free], z, 6); lastFree = free; return 12; }
  if (r < 0.16) {   // parked cars along the curb: run up and over them
    const s = Math.random() < 0.5 ? 0 : 4, n = 1 + randInt(2) + (D > 0.5 ? 1 : 0);
    for (let k = 0; k < n; k++) { addObs('car', LANES[s] + (s ? 0.25 : -0.25), z - k * 8.5); for (let i = 0; i < 3; i++) addObs('can', LANES[s], z - k * 8.5 - 0.8 - i * 1.0, 4.6); }
    for (const i of [1, 2, 3].filter(() => Math.random() < 0.35 + D * 0.3)) addObs(['bin', 'cone', 'hydrant'][randInt(3)], LANES[i], z - rand(2, 8 * n));
    lastFree = s; return 8 * n;
  }
  if (r < 0.2) { const n = 1 + (D > 0.35 && Math.random() < 0.5 ? 1 : 0); for (let i = 0; i < n; i++) addObs('walker', rand(-LIM, LIM), z - i * 9); canLine(LANES[randInt(5)], z - 3, 4); return 6; }
  if (r < 0.42) {   // neighbours out for a walk: groups of 1–4 heading toward Sam or away, always leaving a lane open
    const free = nextFree(), others = lanesExcept(free).filter(i => Math.abs(i - free) > 0), ng = 1 + randInt(2) + (D > 0.4 ? 1 : 0);
    for (let g = 0; g < ng && g < others.length; g++) {
      const L = others[g], n = [1, 1, 2, 2, 3, 4][randInt(6)], dir = Math.random() < 0.5 ? 1 : -1;
      pedGroup(LANES[L] + (n > 2 ? 0 : rand(-0.3, 0.3)), z - g * rand(5, 9), Math.min(n, L === 0 || L === 4 ? 2 : n), dir, n > 2 && Math.random() < 0.4);
    }
    canLine(LANES[free], z + 2, 5); return 8;
  }
  if (r < 0.37) {   // road work: cones and sawhorses
    const free = nextFree(); const others = lanesExcept(free);
    addObs('sawhorse', LANES[others[0]], z); for (let i = 1; i < 3 + Math.round(D * 2); i++) addObs('cone', LANES[others[i % others.length]] + rand(-0.4, 0.4), z - i * 2.5);
    canLine(LANES[free], z + 2, 4); return 6;
  }
  if (r < 0.45) {   // a sawhorse barrier across: slide under or jump
    const a = Math.random() < 0.5 ? 1 : 3; addObs('sawhorse', LANES[a] - 1.3, z); addObs('sawhorse', LANES[a] + 1.3 + (a === 1 ? 0 : 0), z); addObs('sawhorse', LANES[a === 1 ? 4 : 0], z);
    for (let i = 0; i < 4; i++) addObs('can', LANES[a], z + 1 - i * 1.4, 0.5); return 2;
  }
  if (r < 0.53) { addObs('bball', LANES[randInt(5)], z); addObs('bball', LANES[randInt(5)], z - 7); canLine(LANES[randInt(5)], z - 2, 4); return 6; }
  if (r < 0.62) { addObs('kicker', LANES[1 + randInt(3)], z); const x = lastFree = 1 + randInt(3); void x; return 4; }
  if (win && r < 0.74) { const free = nextFree(); lanesExcept(free).slice(0, 2 + Math.round(D)).forEach(i => addObs('snowman', LANES[i] + rand(-0.3, 0.3), z + rand(-1.5, 1.5))); canLine(LANES[free], z + 3, 4); return 0; }
  hazardRow(z, nextFree(), ['bin', 'cone', 'bin', 'mailboxX', win ? 'snowman' : 'cone'], 2 + Math.round(D * 2));
  return 0;
}

// ---------------------------------------------------------------- more stage props
OBJ.cow = {
  upright: true, parts: [{ kind: 'b', hx: 1.5, hz: 0.78, bot: 0, top: 3.0 }, { kind: 'b', dx: 2.0, hx: 0.5, hz: 0.45, bot: 1.6, top: 3.2 }], msg: 'Sam ran into a cow. Moo.',
  build(b, root) {
    const C = cowGeo(), yaw = new THREE.Group(); b.add(yaw); yaw.add(new THREE.Mesh(C.body, matFlat));
    root.userData.legs = [[0.5, 1.0], [-0.5, 1.0], [0.5, -1.0], [-0.5, -1.0]].map(p => { const g = new THREE.Group(); g.position.set(p[0], 1.5, p[1]); g.add(new THREE.Mesh(C.leg, matFlat)); yaw.add(g); return g; });
    root.userData.yaw = yaw;
  },
  init(o) { o.vx = (Math.random() < 0.5 ? -1 : 1) * rand(1.1, 1.6); },
  update(o, dt) {
    o.x += o.vx * dt; if (Math.abs(o.x) > LIM + 3) { o.x = Math.sign(o.x) * (LIM + 3); o.vx = -o.vx; }
    const d = Math.sign(o.vx), u = o.mesh.userData; u.yaw.rotation.y = d > 0 ? Math.PI / 2 : -Math.PI / 2;
    o.ph += dt * Math.abs(o.vx) * 2.2; u.legs.forEach((l, i) => { l.rotation.x = Math.sin(o.ph + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.4; });
    o.parts[1].dx = d * 2.0;
    if (!o.mooed && o.z > -25) { o.mooed = true; tone(140, 110, 0.9, 'sawtooth', 0.05); }
  },
};
OBJ.tractor = { geo: tractorGeo(), upright: true, sols: [{ hx: 0.95, z0: -2.35, z1: 2.3, top: profile([[0, 2.7], [2.2, 2.7], [2.45, 3.3], [4.65, 3.3]]) }],
  parts: [{ kind: 'b', dx: -1.45, dz: -1.5, hx: 0.42, hz: 1.35, bot: 0, top: 2.7 }, { kind: 'b', dx: 1.45, dz: -1.5, hx: 0.42, hz: 1.35, bot: 0, top: 2.7 }, { kind: 'b', dx: -1.0, dz: 1.6, hx: 0.27, hz: 0.75, bot: 0, top: 1.5 }, { kind: 'b', dx: 1.0, dz: 1.6, hx: 0.27, hz: 0.75, bot: 0, top: 1.5 }] };
OBJ.scarecrow = { geo: scarecrowGeo(), upright: true, parts: [{ kind: 'c', r: 0.25, bot: 0, top: 4 }, { kind: 'x', half: 1.15, r: 0.2, bot: 2.3, top: 2.9 }] };
OBJ.trough = { geo: troughGeo2(), upright: true, parts: [{ kind: 'b', hx: 0.72, hz: 1.72, bot: 0, top: 1.05 }], msg: 'Splash! Straight into the water trough.', splash: true };
OBJ.wagon = { geo: wagonGeo(), upright: true, sols: [{ hx: 1.3, z0: -2.95, z1: 4.8, top: profile([[0, 0.2], [1.9, 1.45], [2.0, 2.3], [4.85, 2.3], [4.9, 3.2], [6.75, 3.2], [6.8, 2.3], [7.75, 2.3]]) }] };
OBJ.trampoline = { geo: trampolineGeo(), upright: true, sols: [{ hx: 2.35, z0: -2.35, z1: 2.35, top: () => 1.6, bounce: 16, bot: 1.5 }] };
// zero-turn riding mower: climb the deck → seat → over the engine; the big rear tyres and front casters are hard
OBJ.mower = { geo: zeroTurnGeo(), upright: true, msg: 'Sam bonked into the zero-turn mower!',
  sols: [{ hx: 1.0, z0: -2.6, z1: 2.25, top: profile([[0, 1.15], [1.6, 1.15], [1.7, 2.05], [3.05, 2.05], [3.15, 2.85], [3.45, 2.85], [3.55, 2.55], [4.85, 2.55]]) }, { hx: 1.75, z0: -0.5, z1: 1.6, top: () => 0.76 }],
  parts: [{ kind: 'b', dx: -1.28, dz: -1.15, hx: 0.32, hz: 0.68, bot: 0, top: 1.5 }, { kind: 'b', dx: 1.28, dz: -1.15, hx: 0.32, hz: 0.68, bot: 0, top: 1.5 },
    { kind: 'b', dx: -1.2, dz: 2.0, hx: 0.25, hz: 0.35, bot: 0, top: 1.1 }, { kind: 'b', dx: 1.2, dz: 2.0, hx: 0.25, hz: 0.35, bot: 0, top: 1.1 }] };
// volleyball: slide under the net (bottom 1.2) or double-jump the tape (3.6); the outer lanes go round the posts
OBJ.vnet = { geo: volleyNetGeo(), upright: true, msg: 'Sam got caught in the volleyball net!',
  parts: [{ kind: 'c', dx: -4.1, r: 0.16, bot: 0, top: 4.2 }, { kind: 'c', dx: 4.1, r: 0.16, bot: 0, top: 4.2 }, { kind: 'x', half: 4.0, r: 0.08, bot: 1.15, top: 3.6 }] };
OBJ.vball = Object.assign(kickable(0.36, 'kicks'), { build(b) { b.add(new THREE.Mesh(volleyballGeo(), matFlat)); b.position.y = 0.36; } });
// cornhole: the first board is a ramp (launch), the second faces back at it
OBJ.cornhole = { geo: [cornholeGeo(0xd62828), cornholeGeo(0x2a6fdb)], upright: true, sols: [{ hx: 1.05, z0: -2.0, z1: 2.0, top: profile([[0, 0.42], [4.0, 1.12]]), launch: 2.2 }] };
OBJ.cornholeB = { geo: [cornholeGeo(0x2a6fdb), cornholeGeo(0xd62828)], upright: true, init(o) { o.ry = Math.PI; }, sols: [{ hx: 1.05, z0: -2.0, z1: 2.0, top: profile([[0, 1.12], [4.0, 0.42]]) }] };
OBJ.beanbags = { geo: beanbagsGeo(), hb: { kind: 'none' }, cast: false };
// patio pieces (they sit on the paved section)
OBJ.firepit = { geo: patioGeo(false), upright: true,
  parts: [{ kind: 'c', dz: -1.0, r: 1.2, bot: 0, top: 1.25 }, { kind: 'b', dx: -2.7, dz: -1.4, hx: 0.85, hz: 0.85, bot: 0, top: 2.4 }, { kind: 'b', dx: 2.7, dz: -1.4, hx: 0.85, hz: 0.85, bot: 0, top: 2.4 }], msg: 'Sam singed his whiskers in the fire pit!',
  build(b, root) { const f = fireGroup(0, 0.42, -1.0, 1.3); b.add(f); root.userData.fire = f; },
  update(o) { flicker(o.mesh.userData.fire, animTime, o.ph); } };
OBJ.bistro = { geo: bistroGeo(), upright: true, msg: 'Sam crashed the patio table!',
  parts: [{ kind: 'c', r: 1.45, bot: 0, top: 2.45 }, ...[0, 1, 2, 3].map(i => { const a = i / 4 * TAU + 0.4; return { kind: 'c', dx: Math.cos(a) * 1.85, dz: Math.sin(a) * 1.85, r: 0.6, bot: 0, top: 2.8 }; }), { kind: 'c', r: 2.7, bot: 5.1, top: 6.3 }] };
OBJ.lounger = { geo: loungerGeo(), upright: true, sols: [{ hx: 0.8, z0: -2.4, z1: 2.3, top: profile([[0, 1.0], [3.1, 1.0], [4.7, 2.0]]), launch: 1.6 }] };
OBJ.planter = { geo: [planterGeo(1), planterGeo(2), planterGeo(3)], upright: true, parts: [{ kind: 'c', r: 0.85, bot: 0, top: 2.5 }], msg: 'Sam knocked over a planter!' };
OBJ.sofa = { geo: sofaGeo(), upright: true, sols: [{ hx: 1.9, z0: -0.85, z1: 0.85, top: profile([[0, 1.2], [1.0, 1.2], [1.1, 2.45], [1.7, 2.45]]) }] };
OBJ.lights = { geo: stringLightsGeo(), hb: { kind: 'none' }, cast: false };
OBJ.gardenbed = { geo: gardenBedGeo(), upright: true, sols: [{ hx: 1.2, z0: -2.3, z1: 2.3, top: () => 1.22 }] };
OBJ.birdbath = { geo: birdbathGeo(), upright: true, parts: [{ kind: 'c', r: 0.3, bot: 0, top: 2.5 }, { kind: 'c', r: 0.92, bot: 1.95, top: 2.55 }] };
OBJ.hammock = { geo: hammockGeo(), upright: true, parts: [{ kind: 'c', dx: -2.6, r: 0.22, bot: 0, top: 3.8 }, { kind: 'c', dx: 2.6, r: 0.22, bot: 0, top: 3.8 }, { kind: 'x', half: 1.5, r: 0.6, bot: 1.25, top: 1.8 }, { kind: 'x', half: 2.2, r: 0.6, bot: 1.8, top: 2.7 }], msg: 'Sam got tangled in the hammock!' };
OBJ.bike = { geo: [bikeGeo2(0xd62828), bikeGeo2(0x2a6fdb), bikeGeo2(0x52b788)], upright: true, parts: [{ kind: 'b', hx: 0.65, hz: 1.45, bot: 0, top: 0.75 }] };
OBJ.pingpong = { geo: pingpongGeo(), upright: true, sols: [{ hx: 2.5, z0: -4.5, z1: 4.5, top: u => Math.abs(u - 0.5) < 0.012 ? 3.05 : 2.57, bot: 2.43 }],
  parts: [-3.8, 3.8].flatMap(z => [{ kind: 'c', dx: -2.1, dz: z, r: 0.12, bot: 0, top: 2.45 }, { kind: 'c', dx: 2.1, dz: z, r: 0.12, bot: 0, top: 2.45 }]) };
OBJ.roomba = {
  geo: roombaGeo(), upright: true, cast: false, parts: [{ kind: 'c', r: 0.62, bot: 0, top: 0.36 }], msg: 'Sam tripped over the robot vacuum!',
  init(o) { o.vx = (Math.random() < 0.5 ? -1 : 1) * rand(1.4, 2.2); },
  update(o, dt) { o.x += o.vx * dt; if (Math.abs(o.x) > LIM + 1.5) { o.vx = -o.vx; o.x = Math.sign(o.x) * (LIM + 1.5); } o.ry += dt * 0.6; },
};
OBJ.treadmill = { geo: treadmillGeo(), upright: true, sols: [{ hx: 1.0, z0: -3, z1: 3, top: () => 0.56 }],
  parts: [{ kind: 'c', dx: -0.95, dz: -2.5, r: 0.12, bot: 0, top: 4 }, { kind: 'c', dx: 0.95, dz: -2.5, r: 0.12, bot: 0, top: 4 }, { kind: 'b', dz: -2.5, hx: 1.05, hz: 0.25, bot: 3.65, top: 4.5 }] };
OBJ.dehumid = { geo: dehumidGeo2(), upright: true, parts: [{ kind: 'b', hx: 0.6, hz: 0.46, bot: 0, top: 2.0 }] };
OBJ.toolchest = { geo: toolchestGeo(), upright: true, sols: [{ hx: 1.2, z0: -0.75, z1: 0.75, top: () => 3.7 }] };
OBJ.boxtruck = { geo: boxTruckGeo(), upright: true, sols: [{ hx: 1.7, z0: -6.1, z1: 5.45, top: profile([[0, 3.5], [2.4, 3.5], [2.5, 5.4], [11.55, 5.4]]) }] };
OBJ.kiddiepool = { geo: kiddiePoolGeo(), upright: true, cast: false, parts: [{ kind: 'c', r: 1.7, bot: 0, top: 0.62 }], msg: 'Sam belly-flopped into a kiddie pool!', splash: true };
OBJ.recycle = { geo: recycleGeo2(), upright: true, parts: [{ kind: 'b', hx: 0.8, hz: 0.55, bot: 0, top: 1.25 }] };
OBJ.snowfort = { geo: snowFortGeo(), upright: true, sols: [{ hx: 2.6, z0: -0.45, z1: 0.45, top: () => 2.2 }] };
OBJ.sled = { geo: sledGeo2(), upright: true, parts: [{ kind: 'b', hx: 0.68, hz: 1.6, bot: 0, top: 0.5 }] };
// extra set pieces mixed into each stage's spawner
function extraFields(z) {
  const r = Math.random(), L = randInt(5), x = LANES[L];
  if (r < 0.25) { const n = 1 + (dist > 900 && Math.random() < 0.5 ? 1 : 0); for (let i = 0; i < n; i++) addObs('cow', rand(-LIM, LIM), z - i * 10); canLine(LANES[randInt(5)], z - 3, 4); return 8; }
  if (r < 0.45) { const c = 1 + randInt(3); addObs('tractor', LANES[c], z - 2.3); for (let i = 0; i < 4; i++) addObs('can', LANES[c], z - 0.3 - i * 1.3, (i < 2 ? 2.7 : 3.3) + 0.8); lastFree = c; return 5; }
  if (r < 0.62) { const c = 1 + randInt(3); addObs('wagon', LANES[c], z - 4.8); for (let i = 0; i < 4; i++) addObs('can', LANES[c], z - 7 - i * 1.0, 4.0); lastFree = c; return 9; }
  if (r < 0.8) { addObs('scarecrow', x, z); const t = clamp(L + (Math.random() < 0.5 ? -2 : 2), 0, 4); addObs('trough', LANES[t], z - 4); canLine(x, z + 3, 3); lastFree = L; return 4; }
  const free = nextFree(); lanesExcept(free).slice(0, 2 + Math.round(diff() * 2)).forEach(i => addObs(['trough', 'scarecrow', 'bale'][randInt(3)], LANES[i], z + rand(-1, 1))); canLine(LANES[free], z + 2, 3); return 2;
}
// tiny whoop drones: hover at head height, weave across lanes and drift toward Sam. Slide under, hop over or dodge.
const blurMat = new THREE.MeshBasicMaterial({ color: 0xdde3ea, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
const blurGeo = (() => { const g = new THREE.CircleGeometry(0.15, 14); g.rotateX(-Math.PI / 2); return g; })();
OBJ.whoop = { geo: [whoopFrameGeo(0xff6b9a), whoopFrameGeo(0xff9f1c), whoopFrameGeo(0x5bc0eb), whoopFrameGeo(0x8fd957)], upright: true, cast: true, msg: 'Sam got buzzed by a tiny drone!',
  parts: [{ kind: 'c', r: 0.5, bot: -0.15, top: 0.17 }],
  build(b, root) {
    root.userData.props = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const pr = new THREE.Mesh(whoopPropGeo, matFlat); pr.position.set(sx * 0.27, 0.0, sz * 0.27); b.add(pr);
      const bl = new THREE.Mesh(blurGeo, blurMat); bl.position.copy(pr.position); bl.position.y += 0.005; b.add(bl);
      root.userData.props.push(pr);
    }
    const led = new THREE.Mesh(whoopLedGeo, glowMat); b.add(led);
  },
  init(o) { o.ry = Math.PI; o.ph = rand(0, 6.28); o.x0 = o.x; o.amp = rand(0.6, 2.4); o.fr = rand(0.5, 1.0); o.hy = rand(1.3, 1.42); const bd = o.mesh.userData.body; if (bd) bd.scale.setScalar(1.25); o.vz = rand(1.5, 3.5); o.buzz = false; },   // hovers just above a sliding cat's back
  update(o, dt) {
    o.t = (o.t || 0) + dt;
    const lx = o.amp * Math.cos(o.t * o.fr * 2 + o.ph);   // weave across the lanes
    o.x = clamp(o.x0 + o.amp * Math.sin(o.t * o.fr * 2 + o.ph), -HALF + 0.5, HALF - 0.5);
    o.y = o.hy + 0.08 * Math.sin(o.t * 5.3 + o.ph) + 0.04 * Math.sin(o.t * 11.7);
    const m = o.mesh, bd = m.userData.body || m; bd.rotation.z = -lx * o.fr * 0.18; bd.rotation.x = -0.18 + 0.03 * Math.sin(o.t * 7);   // bank into the weave, nose tipped toward Sam as it flies at him
    for (const [i, pr] of m.userData.props.entries()) pr.rotation.y += (i % 3 ? 1 : -1) * dt * 70;
    if (!o.buzz && o.z > -16 && o.z < 0) { o.buzz = true; buzzWhoop(); }
  } };
function buzzWhoop() {   // the whoop whine: a detuned saw pair sweeping up and down as it passes
  if (!actx || muted) return;
  tone(520, 680, 0.55, 'sawtooth', 0.035); tone(1040, 1300, 0.55, 'square', 0.012); tone(690, 470, 0.7, 'sawtooth', 0.03, 0.5);
}
function whoopSquad(z) {   // 1–3 drones, staggered, never covering every lane at once
  const n = 1 + (Math.random() < 0.45 ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0);
  for (let i = 0; i < n; i++) addObs('whoop', LANES[randInt(5)], z - i * 7);
  return 6 + n * 4;
}
function extraBackyard(z) {
  if (Math.random() < 0.22) return whoopSquad(z);
  const r = Math.random(), L = 1 + randInt(3), x = LANES[L];
  if (r < 0.14) { addObs('trampoline', x, z); for (let i = 0; i < 6; i++) { const t = i * 0.13; addObs('can', x, z - 3 - i * 2.4, 1.6 + 16 * t - 14 * t * t + 0.9); } lastFree = L; return 10; }
  if (r < 0.24) { addObs('hammock', x, z); for (let i = 0; i < 3; i++) addObs('can', x, z + 0.8 - i * 0.8, 0.5); for (const i of [L - 2, L + 2]) if (i >= 0 && i <= 4 && Math.random() < 0.6) addObs('birdbath', LANES[i], z - 2); lastFree = L; return 3; }
  if (r < 0.34) {   // volleyball net across the middle; balls scattered
    addObs('vnet', 0, z); for (let i = 0; i < 3; i++) addObs('can', LANES[1 + i], z + 0.2, 0.55);
    for (let i = 0; i < 2; i++) addObs('vball', LANES[randInt(5)] + rand(-0.5, 0.5), z - 6 - i * 5);
    lastFree = Math.random() < 0.5 ? 0 : 4; return 8;
  }
  if (r < 0.46) {   // cornhole: ramp up board one, fly, land past board two
    const c = 1 + randInt(3); addObs('cornhole', LANES[c], z); addObs('cornholeB', LANES[c], z - 16); addObs('beanbags', LANES[c] + rand(-0.6, 0.6), z - 8);
    for (let i = 0; i < 6; i++) { const t = i * 0.12; addObs('can', LANES[c], z - 2.5 - i * 2.4, 1.2 + 14 * t - 12 * t * t + 0.8); }
    for (const i of [c - 2, c + 2]) if (i >= 0 && i <= 4 && Math.random() < 0.6) addObs('beanbags', LANES[i], z - rand(2, 12));
    lastFree = c; return 18;
  }
  if (r < 0.62) { addObs('gardenbed', x, z); addObs('gardenbed', x, z - 7); for (let i = 0; i < 6; i++) addObs('can', x, z - i * 1.4, 2.0); for (const i of lanesExcept(L).filter(i => Math.abs(i - L) > 1)) if (Math.random() < 0.5) addObs(['mower', 'bike'][randInt(2)], LANES[i], z - rand(0, 6)); lastFree = L; return 9; }
  const free = nextFree(); lanesExcept(free).slice(0, 2 + Math.round(diff() * 2)).forEach(i => { const t = ['mower', 'bike', 'birdbath', 'gnome'][randInt(4)]; addObs(t, LANES[i] + (t === 'mower' ? 0 : rand(-0.3, 0.3)), z + rand(-1.5, 1.5)); }); canLine(LANES[free], z + 3, 4); return 2;
}
// wooden toy railway: a crossing track with a train chugging across the lanes, and an up-and-over bridge to run along
OBJ.brioX = { geo: trackPiece(2 * (HALF + 8), true), hb: { kind: 'none' }, cast: false };
OBJ.brioZ = { geo: trackPiece(8, false), hb: { kind: 'none' }, cast: false };
OBJ.brioBridge = { geo: brioBridgeGeo(), upright: true, sols: [{ hx: 0.72, z0: -5, z1: 5, top: profile([[0, 0.12], [4, 1.4], [6, 1.4], [10, 0.12]]), launch: 1.4 }],
  parts: [{ kind: 'b', dx: 0, dz: 0, hx: 0.75, hz: 1.15, bot: 0, top: 1.26 }] };   // the space under the deck is pillars — no slipping under
OBJ.brioTrain = { geo: brioTrainGeo(), upright: true, msg: 'Sam got run over by the toy train!',
  parts: [{ kind: 'b', dx: 0.2, hx: 2.55, hz: 0.42, bot: 0, top: 1.12 }],
  update(o, dt) { o.x += o.vx * dt; o.ry = o.vx > 0 ? 0 : Math.PI; if (Math.abs(o.x) > HALF + 28) { o.dead = true; o.mesh.visible = false; } } };
function brioSet(z) {
  addObs('brioX', 0, z);
  const xa = LANES[randInt(5)] + rand(-1, 1), t = (-z) / Math.max(speed, 8), vx = (Math.random() < 0.5 ? -1 : 1) * rand(2.6, 3.4);
  const tr = addObs('brioTrain', xa - vx * t, z, 0.08); tr.vx = vx;
  if (Math.random() < 0.6) {   // and a bridge in a lane, on its own straight
    const L = randInt(5), bz = z - 16; addObs('brioZ', LANES[L], bz + 9); addObs('brioBridge', LANES[L], bz); addObs('brioZ', LANES[L], bz - 9);
    for (let i = 0; i < 5; i++) addObs('can', LANES[L], bz + 3 - i * 1.5, 1.55 + (i > 0 && i < 4 ? 0.3 : 0));
    lastFree = L; return 18;
  }
  return 6;
}
function extraBasement(z) {
  if (Math.random() < 0.32) return brioSet(z);
  if (Math.random() < 0.3) return whoopSquad(z);
  const fin = zoneAt(z) === 0, r = Math.random(), L = 1 + randInt(3), x = LANES[L];
  if (fin) {
    if (r < 0.35) { addObs('pingpong', x, z - 4.5); for (let i = 0; i < 5; i++) addObs('can', x, z - 1 - i * 1.7, 3.4); lastFree = L; return 9; }
    if (r < 0.65) { addObs('treadmill', x, z); canLine(x, z + 2, 4); for (const i of lanesExcept(L).filter(i => Math.abs(i - L) > 1)) if (Math.random() < 0.5) addObs('roomba', LANES[i], z - rand(0, 4)); lastFree = L; return 4; }
    addObs('roomba', rand(-LIM, LIM), z); addObs('roomba', rand(-LIM, LIM), z - 6); canLine(LANES[randInt(5)], z - 2, 4); return 6;
  }
  if (r < 0.45) { addObs('toolchest', x, z); for (let i = 0; i < 2; i++) addObs('can', x, z - i * 0.6, 4.5); for (const i of lanesExcept(L).filter(i => Math.abs(i - L) > 1)) if (Math.random() < 0.6) addObs('dehumid', LANES[i], z - rand(0, 3)); lastFree = L; return 3; }
  const free = nextFree(); lanesExcept(free).slice(0, 2 + Math.round(diff() * 2)).forEach(i => addObs(['dehumid', 'paint', 'roomba', 'basket'][randInt(4)], LANES[i], z + rand(-1, 1))); canLine(LANES[free], z + 3, 4); return 2;
}
function extraHood(z) {
  const r = Math.random(), win = season === 1; sidewalkPeds(z);
  if (r < 0.3) { const s = Math.random() < 0.5 ? 0 : 4; addObs('boxtruck', LANES[s] + (s ? 0.3 : -0.3), z - 5.5); for (let i = 0; i < 5; i++) addObs('can', LANES[s], z - 4 - i * 1.5, 6.2); lastFree = s; return 12; }
  if (win && r < 0.6) { const c = 1 + randInt(3); addObs('snowfort', LANES[c], z); for (let i = 0; i < 3; i++) addObs('can', LANES[c], z - i * 0.5, 3.0); for (const i of lanesExcept(c).filter(i => Math.abs(i - c) > 1)) if (Math.random() < 0.6) addObs('sled', LANES[i], z - 2); lastFree = c; return 3; }
  if (!win && r < 0.6) { const p = randInt(5); addObs('kiddiepool', LANES[p], z); const free = clamp(p + (p < 2 ? 2 : -2), 0, 4); addObs('bike', LANES[clamp(p + (p < 2 ? 1 : -1), 0, 4)], z - 4); canLine(LANES[free], z + 2, 4); lastFree = free; return 4; }
  const free = nextFree(); lanesExcept(free).slice(0, 2 + Math.round(diff() * 2)).forEach(i => addObs(win ? ['recycle', 'sled', 'snowman'][randInt(3)] : ['recycle', 'bike', 'bin'][randInt(3)], LANES[i], z + rand(-1, 1))); canLine(LANES[free], z + 3, 4); return 2;
}
const EXTRA = { fields: extraFields, backyard: extraBackyard, basement: extraBasement, hood: extraHood };

const SPAWNERS = { fields: z => { maybePickup(z - 6); return spawnPattern(z); }, backyard: spawnBackyard, basement: spawnBasement, hood: spawnHood };

// ---------------------------------------------------------------- the stage loop
const STAGE_TIME = 20, DAY_LEN = 86;   // a full day ≈ four stages
let stageT = 0, gating = false, gateObj = null, loopIdx = 0, lap = 0, worldT = 0, fadeK = 0, fadeTarget = 0, transitioned = false;
const stageLoop = () => STAGE_ORDER.filter(id => PROG.stages.includes(id));
// duplicates: if a spawn repeats a type placed in the last ~70 m, re-roll it most of the time (not always — a repeat now and then is fine)
const RECENT = [], DUP_D = 70, DUP_P = 0.75, NODUP = new Set(['lights', 'beanbags', 'vball', 'ped'])   // walkers are meant to be everywhere;
function spawnNext(z) {
  if (gating) return 0;
  const wz = z - scroll;
  while (RECENT.length && Math.abs(RECENT[0].w - wz) > DUP_D * 2) RECENT.shift();
  for (let tries = 0; ; tries++) {
    const n0 = obstacles.length, pat = U.uPatio.value.clone();
    const ex = Math.random() < 0.26 ? EXTRA[curStage](z) : SPAWNERS[curStage](z);
    const types = [...new Set(obstacles.slice(n0).filter(o => o.hb.kind !== 'pick' && !NODUP.has(o.type)).map(o => o.type))];
    const dup = types.some(t => RECENT.some(r => r.t === t && Math.abs(r.w - wz) < DUP_D));
    if (dup && tries < 4 && Math.random() < DUP_P) { while (obstacles.length > n0) releaseObs(obstacles.length - 1); U.uPatio.value.copy(pat); continue; }
    for (const t of types) RECENT.push({ t, w: wz });
    return ex;
  }
}
function prefill() { for (let z = -45; z > SPAWN_Z; z -= gap()) z -= spawnNext(z); spawnTimer = gap(); }
function stageUpdate(dt) {
  stageT += dt; worldT += dt;
  if (statsRun) { statsRun['d_' + curStage] = (statsRun['d_' + curStage] || 0) + speed * dt; if (nightK > 0.6 && !ENV.indoor) bump('nightD', speed * dt); }
  const loop = stageLoop(), single = loop.length < 2;
  // the gateway is placed so Sam reaches it right as the stage's time is up (it spawns far ahead, out in the fog)
  if (!gating && stageT > (single ? STAGE_TIME * 4 : STAGE_TIME) - (6 - SPAWN_Z) / Math.max(speed, 10)) {
    gating = true; const next = single ? curStage : loop[(loop.indexOf(curStage) + 1) % loop.length];
    gateObj = addObs(next === 'basement' ? 'gate_basement' : curStage === 'basement' ? 'gate_hood' : 'gate_' + next, 0, SPAWN_Z - 6); $('fade').style.background = curStage === 'backyard' && next === 'basement' ? '#120c08' : '#fffaf0';
    gateObj.next = next;
  }
  if (gating && gateObj) {
    if (gateObj.z > -9) { fadeTarget = 1; }
    if (gateObj.z > -0.5 && !transitioned) { transitioned = true; sfx2.gate(); }
    if (gateObj.z > 1.5 && fadeK > 0.97) doTransition(gateObj.next);
  }
  // road bend: the Houghton's Mill peanut — two long lobes, two gentle waists
  if (curStage === 'hood') { const u = stageT / STAGE_TIME; ENV.bend = 0.00075 * (0.35 + 0.65 * Math.cos(TAU * 2 * u)) * Math.min(1, stageT / 3); }
}
function doTransition(next) {
  const loop = stageLoop();
  if (next === loop[0] || loop.length < 2) { lap++; }
  const winter = lap % 2 === 1;
  clearObs(); gating = false; gateObj = null; transitioned = false; stageT = 0;
  applyStage(next, winter);
  if (statsRun) { bump('reach_' + next); statsRun.fishSpawned = 0; }
  rareSpawned = false;
  prefill();
  fadeTarget = 0;
  showStageCard(next, winter);
  meow('mrrp', 0.2);
}
function showStageCard(id, winter) {
  const S = STAGES[id], el = $('stageCard');
  el.querySelector('b').textContent = S.icon + ' ' + S.name;
  el.querySelector('small').textContent = (winter ? '❄️ ' : '') + (winter && S.subW ? S.subW : S.sub);
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  $('stageChip').textContent = S.icon + ' ' + S.name + (winter ? ' ❄️' : ''); document.body.classList.toggle('winter', !!winter);
}
function fadeUpdate(dt) {
  fadeK += (fadeTarget - fadeK) * damp(fadeTarget > fadeK ? 9 : 2.6, dt);
  if (fadeTarget === 1 && fadeK > 0.995) fadeK = 1;
  const el = $('fade'); el.style.opacity = fadeK.toFixed(3);
  $('stageBar').style.width = (gating ? 100 : Math.min(100, stageT / (stageLoop().length < 2 ? STAGE_TIME * 4 : STAGE_TIME) * 100)).toFixed(1) + '%';
}
// lighting & sky each frame
let zoneK = 0;
const fill = new THREE.PointLight(0xffe2b8, 0, 9, 1.6); scene.add(fill);
function envFrame(dt) {
  const playing = state === 'play' || state === 'crash' || state === 'over' || state === 'paused';
  const t = DEV.tod != null ? DEV.tod : playing ? 0.04 + worldT / DAY_LEN : 0.16;
  applyTimeOfDay(t, ENV.indoor);
  if (DECOR.tiki) DECOR.tiki.im.visible = DECOR.tiki.active && nightK > 0.3;   // tiki torches come out after dusk
  if (ENV.indoor) {
    zoneK += (zoneAt(0) - zoneK) * damp(3, dt);
    hemi.intensity = lerp(2.0, 1.75, zoneK); hemi.color.setHex(0xfff1dc).lerp(_tmpC.setHex(0xd7e0ea), zoneK);
    sun.intensity = lerp(1.9, 1.7, zoneK);
    glowMat.color.setHex(0xfff0cf); haloMat.opacity = 0.2;
    U.uNight.value = 0;
  }
  if (ENV.indoor) dayMat.color.copy(SKYU.uHor.value).lerp(_cc.setHex(0xfff6dc), 0.55);
  fill.intensity = ENV.indoor ? 0.7 : nightK * 2.2;
  cat.head.getWorldPosition(fill.position); fill.position.y += 1.2; fill.position.z += 1.2;
  placeSky(camera.position, ENV.indoor, curStage);
  updateParticles(dt, state === 'play' ? speed * dt : 0);
  ambience(dt); puffStep(dt);
}
// ---------------- ambience: birds & a flock by day, crickets & shooting stars at night, furnace hum indoors ----------------
const birdGeo = merge([P(Gx.cone3, 0x2b2b2b, -0.5, 0, 0, 0, 0, Math.PI / 2 + 0.25, 0.18, 1.0, 0.05), P(Gx.cone3, 0x2b2b2b, 0.5, 0, 0, 0, 0, -Math.PI / 2 - 0.25, 0.18, 1.0, 0.05), P(Gx.ico0, 0x2b2b2b, 0, 0, 0, 0, 0, 0, 0.18, 0.12, 0.3)]);
const flock = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x2b2b2b, fog: false }), 7); flock.frustumCulled = false; flock.visible = false; scene.add(flock);
const shoot = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.9, 60, 4, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
shoot.frustumCulled = false; scene.add(shoot);
const amb = { bird: 2, cricket: 0, flockT: 20, flockU: -1, shootT: 8, shootU: -1, hum: null };
function ambience(dt) {
  const live = state === 'play' || state === 'menu';
  // flock crossing the sky
  amb.flockT -= dt;
  if (amb.flockU < 0 && amb.flockT < 0 && !ENV.indoor && nightK < 0.3) { amb.flockU = 0; amb.flockT = rand(25, 45); amb.fdir = Math.random() < 0.5 ? -1 : 1; amb.fy = rand(35, 60); amb.fz = rand(-160, -110); }
  flock.visible = amb.flockU >= 0 && !ENV.indoor;
  if (amb.flockU >= 0) {
    amb.flockU += dt / 14;
    for (let i = 0; i < 7; i++) {
      const row = Math.ceil(i / 2), side = i === 0 ? 0 : (i % 2 ? -1 : 1);
      const x = amb.fdir * (lerp(-170, 170, amb.flockU) - row * 5), flap = Math.sin(animTime * 9 + i) * 0.5;
      _m4.compose(_v.set(camera.position.x + x, amb.fy + Math.sin(animTime + i) * 0.6, camera.position.z + amb.fz + side * row * 4), _q.setFromEuler(_e.set(0, amb.fdir > 0 ? -Math.PI / 2 : Math.PI / 2, flap)), _s.set(2, 2, 2));
      flock.setMatrixAt(i, _m4);
    }
    flock.instanceMatrix.needsUpdate = true;
    if (amb.flockU > 1) amb.flockU = -1;
  }
  // shooting star
  amb.shootT -= dt;
  if (amb.shootU < 0 && amb.shootT < 0 && !ENV.indoor && nightK > 0.7) { amb.shootU = 0; amb.shootT = rand(7, 16); amb.sx = rand(-200, 200); amb.sd = Math.random() < 0.5 ? -1 : 1; }
  if (amb.shootU >= 0) {
    amb.shootU += dt / 0.9;
    shoot.position.set(camera.position.x + amb.sx + amb.sd * amb.shootU * 120, 230 - amb.shootU * 60, camera.position.z - 480);
    shoot.rotation.set(0, 0, amb.sd * 1.1); shoot.material.opacity = Math.sin(Math.PI * Math.min(1, amb.shootU)) * 0.9;
    if (amb.shootU > 1) { amb.shootU = -1; shoot.material.opacity = 0; }
  }
  if (state === 'menu' && actx && !muted) { amb.meowT = (amb.meowT == null ? 12 : amb.meowT) - dt; if (amb.meowT < 0) { amb.meowT = rand(18, 35); meow(Math.random() < 0.6 ? 'meow' : 'mrrp'); } }
  if (!actx || muted || !live) return;
  // birdsong by day, crickets at night (outdoors); a low furnace hum indoors
  if (!ENV.indoor) {
    amb.bird -= dt;
    if (amb.bird < 0 && nightK < 0.4) { amb.bird = rand(1.5, 4.5); const f = rand(2400, 3600), n = 2 + randInt(4); for (let i = 0; i < n; i++) tone(f * rand(0.9, 1.15), f * rand(1.1, 1.4), 0.07, 'sine', 0.025, i * 0.11); }
    amb.cricket -= dt;
    if (amb.cricket < 0 && nightK > 0.5 && ENV.snow < 0.5) { amb.cricket = rand(0.35, 0.9); for (let i = 0; i < 3; i++) tone(4400, 4300, 0.03, 'square', 0.008, i * 0.05); }
  }
  if (!amb.hum) { const s = actx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 120; amb.hum = actx.createGain(); amb.hum.gain.value = 0; s.connect(f); f.connect(amb.hum); amb.hum.connect(master); s.start(); }
  amb.hum.gain.value += ((ENV.indoor ? 0.12 : 0) - amb.hum.gain.value) * damp(2, dt);
}

// =====================================================================
//  MARIACHI CHILI — Sam's "super sneakers". Grab the chili and a short,
//  single-shot cutscene plays (the camera glides around him, no cuts):
//  Sam sits up, munches the chili, it's SPICY (blush, steam out of his ears,
//  a yowl), then — poof — a sombrero, a gold-trimmed charro jacket and a red
//  bow tie. While it lasts: ~12% faster, jumps ~28% higher (double jump
//  ~20%), and the sombrero catches the air so he floats down slowly.
//  It ends with a puff and the outfit packs away.
// =====================================================================
function chiliGeo(s) {
  const parts = [];
  for (let i = 0; i < 6; i++) { const t = i / 5, r = lerp(0.12, 0.03, t) * s; parts.push(P(Gx.ico1, i % 2 ? 0xd62828 : 0xc1121f, Math.sin(t * 1.6) * 0.18 * s, -t * 0.12 * s, -t * 0.42 * s, 0, 0, 0, r, r, r * 1.3)); }
  parts.push(P(Gx.cyl6, 0x3a7d2c, 0, 0.06 * s, 0.07 * s, 0.5, 0, 0, 0.05 * s, 0.12 * s, 0.05 * s), P(Gx.cone8, 0x52b788, 0, 0.03 * s, 0.03 * s, Math.PI, 0, 0, 0.1 * s, 0.06 * s, 0.1 * s));
  return merge(parts, 0.04);
}
const MARI = { built: false };
function buildMariachi() {
  if (MARI.built) return; MARI.built = true;
  // sombrero: wide brim with an upturned edge, tall crown, gold zig-zag band
  const brim = new THREE.CylinderGeometry(0.34, 0.34, 0.022, 20, 1), edge = new THREE.TorusGeometry(0.33, 0.026, 4, 24);
  const crown = new THREE.CylinderGeometry(0.11, 0.15, 0.24, 12, 2), top = new THREE.SphereGeometry(0.11, 12, 4, 0, TAU, 0, Math.PI / 2);
  const zig = (c, x, y, z) => c.setHex(Math.sin(Math.atan2(z, x) * 10 + y * 60) > 0 ? 0xffc93c : 0xd62828);
  MARI.hat = new THREE.Mesh(merge([P(brim, (c, x, y, z) => c.setHex(Math.hypot(x, z) > 0.24 ? 0xd9a441 : 0xe6b85c), 0, 0, 0), P(edge, 0xffc93c, 0, 0.03, 0, Math.PI / 2, 0, 0), P(crown, 0xe6b85c, 0, 0.13, 0), P(new THREE.CylinderGeometry(0.152, 0.152, 0.05, 12), zig, 0, 0.04, 0), P(top, 0xe6b85c, 0, 0.25, 0)], 0.02), matSam);
  MARI.hat.position.set(0, 0.14, 0.01); MARI.hat.rotation.set(-0.12, 0, 0.05); MARI.hat.castShadow = true;
  // charro jacket on the chest: two short black panels with gold trim and buttons
  const jk = [];
  for (const sd of [-1, 1]) {
    jk.push(P(Gx.box, 0x1d1d22, sd * 0.13, 0.03, -0.02, 0, 0, sd * 0.18, 0.06, 0.2, 0.2), P(Gx.box, 0xffc93c, sd * 0.155, -0.07, -0.02, 0, 0, sd * 0.18, 0.065, 0.02, 0.21));
    for (let i = 0; i < 3; i++) jk.push(P(Gx.ico0, 0xffd166, sd * 0.165, 0.08 - i * 0.05, -0.12, 0, 0, 0, 0.012));
  }
  jk.push(P(Gx.box, 0x1d1d22, 0, 0.16, 0.03, 0, 0, 0, 0.28, 0.05, 0.2), P(Gx.box, 0xffc93c, 0, 0.19, 0.03, 0, 0, 0, 0.28, 0.012, 0.2));
  MARI.jacket = new THREE.Mesh(merge(jk, 0.02), matSam); MARI.jacket.position.set(0, 0.03, -0.04);
  // big red bow tie (moño) at the throat
  MARI.bow = new THREE.Mesh(merge([P(Gx.cone4, 0xd62828, -0.05, 0, 0, 0, 0, Math.PI / 2, 0.045, 0.07, 0.03), P(Gx.cone4, 0xd62828, 0.05, 0, 0, 0, 0, -Math.PI / 2, 0.045, 0.07, 0.03), P(Gx.ico0, 0xa4161a, 0, 0, 0, 0, 0, 0, 0.022)]), matSam);
  MARI.bow.position.set(0, -0.06, -0.13);
  // chili held at the mouth during the cutscene; blush and steam
  MARI.chili = new THREE.Mesh(chiliGeo(0.55), matSam); MARI.chili.position.set(0.02, -0.12, -0.24); MARI.chili.rotation.set(0.3, 0.6, 1.3);
  const blushM = new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0, depthWrite: false });
  MARI.blush = [-1, 1].map(sd => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.05, 10), blushM); m.position.set(sd * 0.105, -0.045, -0.13); m.rotation.y = sd * 0.9; return m; });
  MARI.blushM = blushM;
  MARI.puffs = Array.from({ length: 28 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); return { s, life: 0, v: new V3() }; });
  [MARI.hat, MARI.chili, ...MARI.blush].forEach(m => { m.visible = false; cat.head.add(m); });
  MARI.jacket.visible = false; cat.chest.add(MARI.jacket); MARI.bow.visible = false; cat.neck.add(MARI.bow);
}
function puff(pos, vel, col, size, life) {
  const p = MARI.puffs.find(q => q.life <= 0) || MARI.puffs[0];
  p.s.position.copy(pos); p.v.copy(vel); p.life = p.max = life; p.size = size; p.s.material.color.setHex(col); p.s.visible = true;
}
function puffStep(dt) {
  if (!MARI.built) return;
  for (const p of MARI.puffs) {
    if (p.life <= 0) { p.s.visible = false; continue; }
    p.life -= dt; const k = 1 - p.life / p.max;
    p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(Math.exp(-2.5 * dt)); p.v.y += dt * 0.6;
    p.s.scale.setScalar(p.size * (0.5 + k * 1.4)); p.s.material.opacity = 0.8 * (1 - k);
  }
}
function setOutfit(on) {
  buildMariachi();
  MARI.hat.visible = MARI.jacket.visible = MARI.bow.visible = on;
  for (const a of cat.acc) if (a.at === 'head' || a.at === 'neck') a.node.visible = !on;   // the sombrero replaces any hat
}
const CUT = { on: false, t: 0, dur: 3.3, w: 0 };
const _cw = new V3(), _cv = new V3();
function startChiliCutscene() {
  buildMariachi();
  CUT.on = true; CUT.t = 0; CUT.prevState = state; CUT.fired = {};
  state = 'cutscene';
  MARI.chili.visible = true; MARI.chili.scale.setScalar(1);
  sfx2.chomp && 0;
}
// the cutscene's pose: sit up on the haunches, chili held in both front paws at the mouth, munching, then the spicy shake
function poseCut(o, u) {
  poseSit(o, animTime);
  o[BP] = 0.75; o[FLEX] = 0.25;
  setL(o, FL, [1.25, -1.45, -0.55]); setL(o, FR, [1.25, -1.45, -0.55]);
  const chew = u > 0.12 && u < 0.45 ? Math.max(0, Math.sin((u - 0.12) / 0.33 * Math.PI * 3)) : 0;
  o[NX] = -0.15 - chew * 0.18; o[HX] = chew * 0.1; o[EYE] = u < 0.45 ? 0.55 : u < 0.5 ? 1.25 : 0.3;
  if (u >= 0.45 && u < 0.7) { const k = (u - 0.45) / 0.25; o[HY] = Math.sin(k * Math.PI * 9) * 0.35 * (1 - k * 0.5); o[EAR] = 0.7; o[NX] = 0.15; o[TB] = 0.2 + Math.sin(k * 30) * 0.3; o[TW] = 0.4; }
  if (u >= 0.7) { const k = smooth(0.7, 1, u); o[BP] = lerp(0.75, 0.1, k); o[NX] = lerp(0.2, 0, k); o[EYE] = 1; o[EAR] = lerp(0.3, 0, k); setL(o, FL, [lerp(1.25, 0.3, k), lerp(-1.45, -0.2, k), 0]); setL(o, FR, [lerp(1.25, 0.3, k), lerp(-1.45, -0.2, k), 0]); }
}
function cutsceneFrame(dt) {
  CUT.t += dt; const u = CUT.t / CUT.dur, F = CUT.fired;
  CUT.w = smooth(0, 0.1, u) * (1 - smooth(0.9, 1, u));
  // bites: the chili gets shorter with each crunch
  for (const [i, at] of [[0, 0.16], [1, 0.27], [2, 0.38]].map(a => a)) if (u > at && !F['b' + i]) { F['b' + i] = 1; sfx2.chomp(); MARI.chili.scale.setScalar(1 - (i + 1) * 0.3); }
  if (u > 0.45 && !F.hot) { F.hot = 1; MARI.chili.visible = false; sfx2.sizzle(); meow('yowl'); toast('🌶️ ¡MUY PICANTE!'); }
  MARI.blushM.opacity = u > 0.44 && u < 0.85 ? Math.min(0.75, (u - 0.44) * 8) * (u > 0.75 ? (0.85 - u) * 10 : 1) : 0;
  MARI.blush.forEach(b => { b.visible = MARI.blushM.opacity > 0.01; });
  if (u > 0.46 && u < 0.72 && Math.random() < 0.7) for (const sd of [-1, 1]) { cat.ears[sd < 0 ? 0 : 1].getWorldPosition(_cw); puff(_cw, _cv.set(sd * rand(0.2, 0.6), rand(1.6, 2.6), rand(-0.2, 0.2)), 0xffffff, 0.22, 0.6); }
  if (u > 0.74 && !F.poof) {
    F.poof = 1; setOutfit(true); sfx2.fanfare(); camFx.fovKick = 5;
    cat.head.getWorldPosition(_cw);
    for (let i = 0; i < 16; i++) puff(_cw, _cv.set(rand(-1.5, 1.5), rand(-0.5, 1.8), rand(-1.5, 1.5)), [0xffc93c, 0xd62828, 0x52b788, 0xffffff][i % 4], 0.18, 0.7);
  }
  if (u >= 1) {
    CUT.on = false; CUT.w = 0; state = 'play'; mariachiT = puDur('mariachi'); toast('🎺 ¡MARIACHI SAM!'); updatePUHud(); lastTime = performance.now();
  }
}
function mariachiFrame(dt) {
  // the sombrero flutters as it catches the air; little flames now and then from the spicy breath
  if (MARI.hat) { MARI.hat.rotation.z = 0.05 + (grounded ? 0 : Math.sin(animTime * 14) * 0.06); MARI.hat.rotation.x = -0.12 + (vy < 0 && !grounded ? 0.12 : 0); }
  if (Math.random() < dt * 2.5) { cat.head.getWorldPosition(_cw); _cw.z -= 0.4; for (let i = 0; i < 3; i++) puff(_cw, _cv.set(rand(-0.3, 0.3), rand(0.2, 0.8), rand(-2.5, -1.5)), i ? 0xff8c42 : 0xffd166, 0.12, 0.35); }
  if (mariachiT < 2 && Math.floor(mariachiT * 6) % 2 === 0) { MARI.hat.visible = true; } else if (mariachiT < 2) MARI.hat.visible = false;   // blinks when it's about to run out
}
function endMariachi() {
  mariachiT = 0; setOutfit(false); sfx2.pop();
  cat.head.getWorldPosition(_cw); for (let i = 0; i < 10; i++) puff(_cw, _cv.set(rand(-1, 1), rand(0, 1.5), rand(-1, 1)), 0xffffff, 0.22, 0.6);
  updatePUHud();
}
sfx2.chomp = () => { noise(0.07, 0.35, 1800, 'bandpass', 500); tone(220, 140, 0.06, 'square', 0.05); };
sfx2.sizzle = () => { noise(0.9, 0.18, 4000, 'highpass'); noise(0.5, 0.12, 2500, 'bandpass', 6000); };
sfx2.fanfare = () => {   // a little trumpet "ta-ta-ta-taaa" with vibrato (sawtooth through a horn-ish filter)
  if (!actx || muted) return;
  const notes = [[523, 0, 0.12], [659, 0.13, 0.12], [784, 0.26, 0.12], [1047, 0.39, 0.5], [988, 0.92, 0.1], [1047, 1.03, 0.35]];
  for (const [f, at, d] of notes) {
    const t = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain(), fl = actx.createBiquadFilter(), lfo = actx.createOscillator(), lg = actx.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; fl.type = 'bandpass'; fl.frequency.value = 1400; fl.Q.value = 0.8;
    lfo.frequency.value = 6; lg.gain.value = d > 0.2 ? f * 0.012 : 0; lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.02); g.gain.setValueAtTime(0.09, t + d - 0.04); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(fl); fl.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.05); lfo.start(t); lfo.stop(t + d + 0.05);
  }
};
// =====================================================================
//  MEOWS — synthesized (no samples): a buzzy glottal source with a pitch
//  contour, shaped by three moving formant filters that glide m → ee → ah → oo(w),
//  plus a little breath. Different contours give a hello meow, a sad mrrow,
//  an excited mew, a trilled mrrp, a spicy yowl and a happy double meow.
// =====================================================================
const VOWEL = { m: [300, 1200, 2700], i: [420, 2500, 3400], e: [600, 2100, 3200], a: [950, 1700, 3000], o: [620, 1150, 2900], u: [430, 950, 2700] };
const MEOWS = {
  meow: { d: 0.62, f0: [480, 640, 720, 600, 470], v: 'm i a a u', amp: 0.16 },
  sad: { d: 0.9, f0: [560, 600, 500, 400, 300], v: 'm e a o u', amp: 0.14 },
  excited: { d: 0.3, f0: [720, 900, 980, 820], v: 'm i a u', amp: 0.15 },
  mrrp: { d: 0.38, f0: [380, 460, 620, 700], v: 'm m o a', amp: 0.15, trill: 30 },
  yowl: { d: 1.0, f0: [520, 760, 980, 900, 640], v: 'm a a o u', amp: 0.18, vib: 9 },
  happy: { d: 0.42, f0: [600, 820, 760], v: 'm i a', amp: 0.15, then: 'meow' },
};
let meowCd = 0;
function meow(kind = 'meow', delay = 0) {
  if (!actx || muted) return;
  const M = MEOWS[kind]; if (!M) return;
  const t0 = actx.currentTime + delay, d = M.d * rand(0.92, 1.08), pitch = rand(0.94, 1.06);
  const src = actx.createOscillator(); src.type = 'sawtooth';
  const f0 = new Float32Array(M.f0.map(f => f * pitch));
  src.frequency.setValueCurveAtTime(f0, t0, d);
  if (M.vib) { const l = actx.createOscillator(), lg = actx.createGain(); l.frequency.value = M.vib; lg.gain.value = 22; l.connect(lg); lg.connect(src.frequency); l.start(t0); l.stop(t0 + d + 0.05); }
  const breath = actx.createBufferSource(); breath.buffer = noiseBuf; const bg = actx.createGain(); bg.gain.value = 0.25; breath.connect(bg);
  const env = actx.createGain(); env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(M.amp * 0.35, t0 + 0.03); env.gain.linearRampToValueAtTime(M.amp, t0 + d * 0.25); env.gain.setValueAtTime(M.amp, t0 + d * 0.7); env.gain.linearRampToValueAtTime(0, t0 + d);
  if (M.trill) { const tl = actx.createOscillator(), tg = actx.createGain(); tl.frequency.value = M.trill; tg.gain.value = M.amp * 0.6; tl.connect(tg); tg.connect(env.gain); tl.start(t0); tl.stop(t0 + d * 0.6); }
  const vs = M.v.split(' ').map(k => VOWEL[k]);
  for (let fi = 0; fi < 3; fi++) {
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = [6, 9, 12][fi];
    bp.frequency.setValueCurveAtTime(new Float32Array(vs.map(v => v[fi] * pitch)), t0, d);
    const g = actx.createGain(); g.gain.value = [1, 0.55, 0.25][fi];
    src.connect(bp); bg.connect(bp); bp.connect(g); g.connect(env);
  }
  env.connect(master);
  src.start(t0); src.stop(t0 + d + 0.05); breath.start(t0); breath.stop(t0 + d + 0.05);
  if (M.then) meow(M.then, delay + d + 0.08);
}
