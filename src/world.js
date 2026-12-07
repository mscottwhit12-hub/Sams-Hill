// =====================================================================
//  WORLD — stage-aware side decor, GPU grass, winter snow on every prop,
//  and the stage registry (palettes, terrain, decor, lighting).
// =====================================================================
// snow settles on upward-facing faces of all props in winter (Sam & his gear use their own material)
const SNOWU = { uSnowAll: { value: 0 } };
function snowHook(mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uSnowAll = SNOWU.uSnowAll;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnowAll;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 1.0), uSnowAll * smoothstep(0.5, 0.78, dot(normal, upV))); }`);
  };
}
snowHook(matFlat); snowHook(matFlat2);
const matSam = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

// ---------------- side decor sets: random scatter, or fixed world grids (walls, lamp posts) ----------------
const DECOR = {}, decorList = [];
const sideX = (min = HALF + 2.2, spread = 40, pow = 1.5) => (Math.random() < 0.5 ? -1 : 1) * (min + Math.pow(Math.random(), pow) * spread);
function makeDecor(name, geo, n, place, opt = {}) {
  const im = new THREE.InstancedMesh(geo, opt.glow ? [matFlat, glowMat] : matFlat, n);
  im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.visible = false;
  const d = Object.assign({ name, im, n, x: new Float32Array(n), z: new Float32Array(n), s: new Float32Array(n), r: new Float32Array(n), place, active: false, sink: 0.15, tilt: true }, opt);
  scene.add(im); DECOR[name] = d; decorList.push(d); return d;
}
function activateDecor(names) {
  for (const d of decorList) { const on = names.includes(d.name); d.active = on; d.im.visible = on; }
  for (const d of decorList) if (d.active && !d.grid) for (let i = 0; i < d.n; i++) { d.place(d, i); d.z[i] = FAR + (i + Math.random()) / d.n * RANGE; }
  updateDecor(0);
}
const pmod = (a, n) => ((a % n) + n) % n;
function updateDecor(dz) {
  for (const d of decorList) {
    if (!d.active) continue;
    if (d.grid) {   // fixed world grid: slot i sits at world k*spacing, both sides if asked
      const sp = d.grid, ph = d.phase || 0, k0 = Math.ceil((FAR - scroll - ph) / sp), per = d.sides ? 2 : 1;
      for (let i = 0; i < d.n; i++) {
        const k = k0 + Math.floor(i / per), z = k * sp + ph + scroll, side = d.sides ? (i % 2 ? 1 : -1) : 1;
        let sc = z <= NEAR ? 1 : 0;
        if (d.zone != null && pmod(Math.floor((k * sp) / ZONE_LEN), 2) !== d.zone) sc = 0;
        if (d.every && pmod(k, d.every) !== 0) sc = 0;
        if (d.chance && hash3(k, side, 3.3) > d.chance) sc = 0;
        const x = (d.gx || 0) * side + (d.jx ? (hash3(k, side, 1.1) - 0.5) * d.jx : 0);
        const ry = (d.sides ? (side < 0 ? d.ry || 0 : -(d.ry || 0)) : 0) + (d.jr ? (hash3(k, side, 2.2) - 0.5) * d.jr : 0) + bendYaw(z);
        _m4.compose(_v.set(x + bendX(z), surfY(x, z) - d.sink, z), _q.setFromEuler(_e.set(d.tilt ? slopeAt(x, z) : 0, ry, 0)), _s.setScalar(sc * (d.sc || 1)));
        d.im.setMatrixAt(i, _m4);
      }
    } else {
      for (let i = 0; i < d.n; i++) {
        let z = d.z[i] + dz;
        if (z > NEAR) { z -= RANGE; d.place(d, i); }
        d.z[i] = z;
        const x = d.x[i];
        _m4.compose(_v.set(x + bendX(z), surfY(x, z) - d.sink, z), _q.setFromEuler(_e.set(d.tilt ? slopeAt(x, z) : 0, d.r[i] + bendYaw(z), 0)), _s.setScalar(d.s[i]));
        d.im.setMatrixAt(i, _m4);
      }
    }
    d.im.instanceMatrix.needsUpdate = true;
  }
}
const scatter = (min, spread, smin, smax) => (d, i) => { d.x[i] = sideX(min, spread); d.s[i] = rand(smin, smax); d.r[i] = rand(0, 6); };
const facing = (min, spread, smin, smax) => (d, i) => { const s = Math.random() < 0.5 ? -1 : 1; d.x[i] = s * (min + Math.random() * spread); d.s[i] = rand(smin, smax); d.r[i] = s < 0 ? Math.PI / 2 : -Math.PI / 2; };
// fields
makeDecor('tree0', GEO.tree[0], 45, scatter(HALF + 2.2, 40, 0.75, 1.5));
makeDecor('tree2', GEO.tree[2], 40, scatter(HALF + 2.2, 40, 0.75, 1.5));
makeDecor('bush', GEO.bush[0], 45, scatter(HALF + 2.2, 40, 0.7, 1.3));
makeDecor('fence', GEO.sideFence, Math.ceil(RANGE / 6) * 2 + 2, null, { grid: 6, sides: true, gx: HALF + 0.55, sink: 0 });
// tiki torches lining the outdoor track; only shown at night
makeDecor('tiki', tikiGeo(), Math.ceil(RANGE / 14) * 2 + 4, null, { grid: 14, sides: true, gx: HALF + 1.7, sink: 0, tilt: false, glow: true, jx: 0.6 });
// backyard — New England: tall pines, oaks, birches, stone walls, split rails, colonial & barn
makeDecor('pine', pineGeo(1), 40, scatter(HALF + 3, 45, 0.8, 1.35), { tilt: false });
makeDecor('oak', oakGeo(2), 22, scatter(HALF + 4, 40, 0.8, 1.2), { tilt: false });
makeDecor('birch', birchGeo(3), 26, scatter(HALF + 2.6, 30, 0.8, 1.25), { tilt: false });
makeDecor('hydrangea', hydrangeaGeo(4), 30, scatter(HALF + 1.6, 14, 0.8, 1.2));
makeDecor('railfence', railFenceGeo(), Math.ceil(RANGE / 6) * 2 + 2, null, { grid: 6, sides: true, gx: HALF + 0.9, sink: 0 });
makeDecor('stonewall', stoneWallGeo(14), 14, (d, i) => { const s = Math.random() < 0.5 ? -1 : 1; d.x[i] = s * (HALF + 9 + Math.random() * 18); d.s[i] = rand(0.9, 1.2); d.r[i] = rand(-0.3, 0.3); });
makeDecor('colonial', colonialGeo(0xf3f0e8), 3, facing(HALF + 16, 20, 1, 1.15), { glow: true, tilt: false, sink: 0.4 });
makeDecor('colonialY', colonialGeo(0xf2d98a, WHITE, 0x1d3557, 0x2b4a2f), 2, facing(HALF + 18, 20, 1, 1.1), { glow: true, tilt: false, sink: 0.4 });
makeDecor('barn', barnGeo(), 2, facing(HALF + 22, 25, 1, 1.1), { tilt: false, sink: 0.4 });
// basement — finished / unfinished walls & ceilings swap every 60 ft
const SEGN = Math.ceil(RANGE / 6) + 2;
makeDecor('roomF', roomSegGeo(true), SEGN, null, { grid: 6, zone: 0, sink: 0, tilt: false, glow: true });
makeDecor('roomU', roomSegGeo(false), SEGN, null, { grid: 6, zone: 1, sink: 0, tilt: false, glow: true });
makeDecor('wellU', windowWellGeo(), SEGN, null, { grid: 6, zone: 1, every: 3, sink: 0, tilt: false, glow: true });
DECOR.wellU.im.material = [matFlat, wellMat];
makeDecor('doorway', doorFrameGeo(true), 6, null, { grid: ZONE_LEN, sink: 0, tilt: false });
makeDecor('clutterF', wallClutterGeo(true, 1), SEGN * 2, null, { grid: 6, sides: true, gx: BW - 1.1, zone: 0, chance: 0.35, sink: 0, tilt: false, ry: 0 });
makeDecor('clutterF2', wallClutterGeo(true, 7), SEGN * 2, null, { grid: 6, sides: true, gx: BW - 1.1, zone: 0, chance: 0.25, sink: 0, tilt: false, ry: Math.PI });
makeDecor('clutterU', wallClutterGeo(false, 2), SEGN * 2, null, { grid: 6, sides: true, gx: BW - 1.1, zone: 1, chance: 0.4, sink: 0, tilt: false, ry: 0 });
makeDecor('clutterU2', wallClutterGeo(false, 5), SEGN * 2, null, { grid: 6, sides: true, gx: BW - 1.1, zone: 1, chance: 0.3, sink: 0, tilt: false, ry: Math.PI });
// neighbourhood — houses face the road, lamps along the sidewalk, mailboxes, hedges, maples
const HOUSES = [[0xf3f0e8], [0x9fb4c7, WHITE, 0xa4161a, 0x1d3557], [0xd9c7a3, WHITE, 0x2b4a2f, 0x5a3e2b], [0xf2d98a, WHITE, 0x1d3557, 0x2b4a2f], [0x8a9a7b, 0xf3f0e8, 0x7a1f1f, 0x2b2b2b, 0x45484e], [0xc9b8a8, WHITE, 0x1d3557, 0x3a3a3a, 0x5a4a3a]];
HOUSES.forEach((h, i) => makeDecor('house' + i, colonialGeo(h[0], h[1], h[2], h[3], h[4], i % 2 ? 1.15 : 1), 3, null, { grid: 36, sides: true, gx: HALF + 14 + (i % 3) * 1.5, ry: Math.PI / 2, glow: true, tilt: false, sink: 0.3, jx: 4 }));
// spread the six house styles across the grid by giving each set its own phase
HOUSES.forEach((h, i) => { const d = DECOR['house' + i]; d.grid = 36 * 6; d.n = Math.ceil(RANGE / d.grid) * 2 + 4; d.phase = i * 36; });
makeDecor('lamps', lampPostGeo(), Math.ceil(RANGE / 30) * 2 + 4, null, { grid: 30, sides: true, gx: HALF + 2.4, glow: true, tilt: false, sink: 0.1 });
makeDecor('mailbox', mailboxGeo(1), Math.ceil(RANGE / 36) * 2 + 4, null, { grid: 36, sides: true, gx: HALF + 1.6, ry: Math.PI / 2, tilt: false, sink: 0.1 });
makeDecor('hedge', hedgeGeo(1), Math.ceil(RANGE / 12) * 2 + 4, null, { grid: 12, sides: true, gx: HALF + 4, chance: 0.55, tilt: false });
makeDecor('maple', mapleGeo(1, false), 30, (d, i) => { d.x[i] = sideX(HALF + 5, 30, 1.2); d.s[i] = rand(0.9, 1.3); d.r[i] = rand(0, 6); }, { tilt: false });
makeDecor('mapleBare', mapleGeo(1, true), 30, (d, i) => { d.x[i] = sideX(HALF + 5, 30, 1.2); d.s[i] = rand(0.9, 1.3); d.r[i] = rand(0, 6); }, { tilt: false });
makeDecor('snowmanSide', snowmanGeo(), 8, (d, i) => { d.x[i] = sideX(HALF + 5, 14, 1); d.s[i] = rand(0.8, 1.1); d.r[i] = rand(-0.6, 0.6) + (d.x[i] < 0 ? Math.PI / 2 : -Math.PI / 2); });
makeDecor('roadline', merge([P(Gx.box, 0xf2c94c, -0.12, 0.02, 0, 0, 0, 0, 0.14, 0.04, 4), P(Gx.box, 0xf2c94c, 0.12, 0.02, 0, 0, 0, 0, 0.14, 0.04, 4)], 0.02), Math.ceil(RANGE / 8) + 2, null, { grid: 8, gx: 0, sink: 0 });
makeDecor('hoop', hoopGeo(), 4, facing(HALF + 6, 4, 1, 1), { tilt: false });
// ---------------- GPU-placed low-poly grass tufts & flowers (hidden where a stage has none) ----------------
const GRASSU = { uGrassMin: { value: 0 }, uGrassOn: { value: 1 }, uGrassS: { value: 1 }, uPetalOn: { value: 1 } };
function gpuScatter(geo, N, gen, petals) {
  const off = new Float32Array(N * 4), pet = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) gen(i, off, pet);
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  geo.setAttribute('aPet', new THREE.InstancedBufferAttribute(pet, 3));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, GRASSU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + GLSL_TERRAIN + '\nattribute vec4 aOff; attribute vec3 aPet; uniform float uGrassMin, uGrassOn, uGrassS, uPetalOn; uniform vec2 uPatio;')
      .replace('#include <begin_vertex>', `
        float zz = mod(aOff.y + uScroll, ${f1(RANGE)}) + ${f1(FAR)};
        float cs = cos(aOff.w), sn = sin(aOff.w);
        float wz = zz - uScroll, onPat = step(uPatio.x - 0.5, wz) * step(wz, uPatio.y + 0.5) * step(abs(aOff.x), ${f1(HALF + 2.5)});
        float keep = uGrassOn * step(uGrassMin, abs(aOff.x)) * ${petals ? 'uPetalOn' : '1.0'} * (1.0 - onPat);
        vec3 pp = position * aOff.z * keep * uGrassS; pp = vec3(cs*pp.x + sn*pp.z, pp.y, -sn*pp.x + cs*pp.z);
        vec3 transformed = pp + vec3(aOff.x + bendX(zz), surf(aOff.x, zz) - 0.03, zz);`)
      .replace('#include <color_vertex>', '#include <color_vertex>\n  vColor.rgb = mix(vColor.rgb, aPet, step(2.7, vColor.r + vColor.g + vColor.b));');
  };
  const m = new THREE.InstancedMesh(geo, mat, N); m.frustumCulled = false; scene.add(m);
  return m;
}
const anyX = () => Math.random() < 0.18 ? rand(-HALF + 0.3, HALF - 0.3) : (Math.random() < 0.5 ? -1 : 1) * (HALF + 0.9 + Math.pow(Math.random(), 1.3) * 48);
const grassMesh = (() => {
  const blade = (c, x, y) => c.setHex(y > 0.22 ? 0x9bd96a : y > 0.1 ? 0x6fbf4a : 0x4f9d3a);
  const g = merge([P(Gx.cone3, blade, 0, 0.17, 0, 0.25, 0, 0.15, 0.05, 0.36, 0.05), P(Gx.cone3, blade, 0.06, 0.14, 0.03, -0.2, 1, -0.3, 0.045, 0.3, 0.045), P(Gx.cone3, blade, -0.05, 0.13, -0.03, 0.1, 2, 0.35, 0.045, 0.28, 0.045), P(Gx.cone3, blade, 0.01, 0.12, 0.07, 0.4, 3, 0.1, 0.04, 0.25, 0.04)], 0.1);
  return gpuScatter(g, isTouch ? 1600 : 2800, (i, off) => { off.set([anyX(), Math.random() * RANGE, rand(0.7, 1.5), rand(0, 6)], i * 4); });
})();
const flowerMesh = (() => {
  const g = merge([P(Gx.cyl6, 0x4f9d3a, 0, 0.12, 0, 0, 0, 0, 0.015, 0.24, 0.015), P(new THREE.OctahedronGeometry(1, 0), 0xffffff, 0, 0.26, 0, 0, 0.4, 0, 0.1, 0.035, 0.1), P(Gx.ico0, 0xffd23f, 0, 0.29, 0, 0, 0, 0, 0.035, 0.02, 0.035)], 0);
  const pal = [0xffffff, 0xfff176, 0xff8fab, 0xc77dff, 0xff5d5d, 0x8ecae6].map(c => new THREE.Color(c));
  return gpuScatter(g, isTouch ? 700 : 1200, (i, off, pet) => { off.set([anyX(), Math.random() * RANGE, rand(0.8, 1.6), rand(0, 6)], i * 4); const c = pal[randInt(pal.length)]; pet.set([c.r, c.g, c.b], i * 3); }, true);
})();

// ---------------- the stage registry ----------------
const STAGE_ORDER = ['fields', 'backyard', 'basement', 'hood'];
const STAGES = {
  fields: { name: 'Grassy Fields', icon: '🌾', sub: "Sam's Hill", env: { desc: 1, hill: 1, wave: 1, curv: 1, style: 0 }, fog: [50, 165],
    pal: { tA: 0x8fd35f, tB: 0x79c24e, edge: 0xc9a66a, o1: 0x5aa53c, o2: 0xa6d35c }, grass: 0,
    decor: ['tree0', 'tree2', 'bush', 'fence', 'tiki'], decorW: ['tree0', 'tree2', 'bush', 'fence', 'tiki'], gate: 'gate_backyard', flash: '#ffffff' },
  backyard: { name: 'The Backyard', icon: '🏡', sub: 'Summer on the hill', subW: 'A snowy New England yard', env: { desc: 0.55, hill: 0.55, wave: 0.6, curv: 0.6, style: 1 }, fog: [48, 165],
    pal: { tA: 0x86c95a, tB: 0x77b94d, edge: 0x6b4a33, o1: 0x5f9e44, o2: 0x8cc15c }, grass: 0,
    decor: ['pine', 'oak', 'birch', 'hydrangea', 'railfence', 'stonewall', 'colonial', 'colonialY', 'barn', 'tiki'], decorW: ['pine', 'oak', 'birch', 'railfence', 'stonewall', 'colonial', 'colonialY', 'barn', 'tiki'], gate: 'gate_basement', flash: '#120c08' },
  basement: { name: 'The Basement', icon: '🛋️', sub: 'Finished… and not so finished', env: { desc: 0, hill: 0, wave: 0, curv: 0, style: 2 }, fog: [26, 118], indoor: true,
    pal: { tA: 0xc9b8a0, tB: 0xbdab92, edge: 0xb0a088, tA2: 0x9b9a95, tB2: 0x8f8e89, edge2: 0x86857f, o1: 0xb0a088, o2: 0x7a3e2a, walk: 0x9a4a35 }, grass: -1,
    decor: ['roomF', 'roomU', 'wellU', 'doorway', 'clutterF', 'clutterF2', 'clutterU', 'clutterU2'], gate: 'gate_hood', flash: '#ffffff' },
  hood: { name: "Houghton's Mill Rd", icon: '🏘️', sub: 'Escaped out the house!', subW: 'A cold night in the neighbourhood', env: { desc: 0.45, hill: 0.12, wave: 0.4, curv: 0.5, style: 3 }, fog: [50, 165],
    pal: { tA: 0x5b5f66, tB: 0x53575e, edge: 0xb9b5ad, walk: 0xd6d2c8, o1: 0x6aae4a, o2: 0x82c25a }, grass: HALF + 3.3,
    decor: ['house0', 'house1', 'house2', 'house3', 'house4', 'house5', 'lamps', 'mailbox', 'hedge', 'maple', 'hoop', 'roadline'], decorW: ['house0', 'house1', 'house2', 'house3', 'house4', 'house5', 'lamps', 'mailbox', 'hedge', 'mapleBare', 'snowmanSide', 'hoop', 'roadline'], gate: 'gate_fields', flash: '#ffffff' },
};
let curStage = 'fields', season = 0;
const setC = (u, hex) => u.value.setHex(hex);
function applyStage(id, winter) {
  const S = STAGES[id]; curStage = id; season = winter ? 1 : 0; document.body.classList.toggle('winter', !!winter);
  Object.assign(ENV, S.env); ENV.indoor = !!S.indoor; ENV.bend = 0; ENV.bendTarget = 0;
  ENV.snow = (!S.indoor && winter) ? 1 : 0;
  const p = S.pal;
  setC(GU.uTA, p.tA); setC(GU.uTB, p.tB); setC(GU.uEdge, p.edge);
  setC(GU.uTA2, p.tA2 || p.tA); setC(GU.uTB2, p.tB2 || p.tB); setC(GU.uEdge2, p.edge2 || p.edge);
  setC(GU.uO1, p.o1); setC(GU.uO2, p.o2); setC(GU.uWalk, p.walk || p.edge);
  U.uPatio.value.set(1e7, 1e7); GU.uStyle.value = S.env.style; GU.uSnow.value = ENV.snow;
  SNOWU.uSnowAll.value = ENV.snow;
  GRASSU.uGrassOn.value = S.grass < 0 ? 0 : 1; GRASSU.uGrassMin.value = Math.max(0, S.grass);
  GRASSU.uGrassS.value = ENV.snow ? 0.0 : 1; GRASSU.uPetalOn.value = ENV.snow ? 0 : 1;
  scene.fog.near = S.fog[0]; scene.fog.far = S.fog[1];
  updateHill(); syncUniforms();
  activateDecor(winter && S.decorW ? S.decorW : S.decor);
}
