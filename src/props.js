// =====================================================================
//  STAGE PROPS — Backyard, Basement, Neighbourhood, gateways.
//  1 unit ≈ 1 ft (Sam is ~1.5 ft nose to rump).
// =====================================================================
const jit = (c, hex, a, x, y, z) => c.setHex(hash3(x, y, z) > 0.5 ? hex : a);
// geometry with two material groups: [0] regular faceted, [1] glowing (windows, lamps, screens)
function merge2(main, glow) {
  const a = merge(main), b = merge(glow.length ? glow : [P(Gx.box, 0, 0, -999, 0, 0, 0, 0, 0.001)]);
  const n1 = a.attributes.position.count, n2 = b.attributes.position.count;
  const pos = new Float32Array((n1 + n2) * 3), col = new Float32Array((n1 + n2) * 3), nor = new Float32Array((n1 + n2) * 3);
  pos.set(a.attributes.position.array); pos.set(b.attributes.position.array, n1 * 3);
  col.set(a.attributes.color.array); col.set(b.attributes.color.array, n1 * 3);
  nor.set(a.attributes.normal.array); nor.set(b.attributes.normal.array, n1 * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  { const d = new Int8Array((n1 + n2) * 3); d.set(a.attributes.aDir.array); d.set(b.attributes.aDir.array, n1 * 3); g.setAttribute('aDir', new THREE.BufferAttribute(d, 3, true)); }
  g.addGroup(0, n1, 0); g.addGroup(n1, n2, 1); g.computeBoundingSphere();
  return g;
}
// text signs drawn on a canvas
function signMesh(text, w, h, bg = '#f4ead2', fg = '#5b3a1e', font = 'bold 64px Georgia, serif', border = '#5b3a1e') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = border; g.lineWidth = 14; g.strokeRect(7, 7, c.width - 14, c.height - 14);
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = parseInt(font.match(/(\d+)px/)[1]); while (g.measureText(text).width > c.width - 60 && size > 10) { size -= 4; g.font = font.replace(/\d+px/, size + 'px'); }
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t }));
}
const WOOD = 0x8b5a2b, WOOD_D = 0x6b4423, WOOD_L = 0xb07c4a, WHITE = 0xf3f0e8;

// ---------------------------------------------------------------- trees (New England)
function pineGeo(seed) {
  const s = k => hash3(seed, k, 9.1), parts = trunkParts(0x5c3b22, 0.36, 0.2, 5, seed);
  const tiers = 8;
  for (let i = 0; i < tiers; i++) {   // drooping, ragged-edged boughs
    const t = i / (tiers - 1), r = lerp(2.6, 0.55, Math.pow(t, 0.9)), y = 2.1 + i * 0.98, n = 14, g = new THREE.ConeGeometry(1, 1, n, 1, true), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) if (p.getY(v) < 0) { const a = Math.round((Math.atan2(p.getZ(v), p.getX(v)) / TAU + 1) * n) % n, k = a % 2 ? 0.74 + 0.1 * hash3(a, i, seed) : 1 + 0.12 * hash3(a, i, seed); p.setXYZ(v, p.getX(v) * k, -0.5 - (a % 2 ? -0.14 : 0.1), p.getZ(v) * k); }
    parts.push(P(g, (c, x, yy, z) => { const e = Math.hypot(x, z) / r; jit(c, 0x2b5636, 0x366a41, x, yy, z); if (e > 0.55) c.lerp(_tmpC.setHex(0x5f9a55), 0.32); }, (s(i) - 0.5) * 0.15, y + 0.9, 0, (s(i + 20) - 0.5) * 0.08, s(i + 9) * 3, 0, r, 1.9, r));
    parts.push(P(new THREE.ConeGeometry(1, 1, 8, 1, true), 0x1f4029, 0, y + 0.66, 0, 0, s(i) * 3, 0, r * 0.82, 1.25, r * 0.82));
  }
  parts.push(P(Gx.cone4, 0x5f9a55, 0, 10.4, 0, 0, 0, 0, 0.16, 0.9, 0.16));
  return merge(parts, 0.1);
}
function oakGeo(seed) {
  const s = k => hash3(seed, k, 4.4), parts = trunkParts(0x5a4330, 0.6, 0.36, 4.4, seed);
  [[1.3, 5.2, 0.1, 0, -0.85], [-1.2, 5.3, 0.3, 0.3, 0.75], [0.2, 5.4, -1, -0.7, 0.05], [0.3, 5.3, 1, 0.7, -0.1]].forEach(b => parts.push(cylP(7, 0x5a4330, 0.12, 0.27, 2.9, b[0] * 0.75, b[1] - 0.5, b[2] * 0.75, b[3], 0, b[4])));
  foliage(parts, [[0, 7, 0, 2.5], [1.9, 6.2, 0.4, 1.8], [-1.9, 6.4, -0.3, 1.9], [0.4, 6, 1.7, 1.65], [-0.5, 6.1, -1.7, 1.7], [0.6, 8.4, -0.2, 1.5]], [0x3b6728, 0x4a7d32, 0x5b8f3c, 0x9cc65f], seed, 0.82);
  return merge(parts, 0.1);
}
function birchGeo(seed) {
  const bark = (c, x, y, z) => c.setHex(hash3(Math.round(x * 9), Math.round(y * 5), Math.round(z * 9)) > 0.82 ? 0x34302c : 0xe9e4d8);
  const parts = [P(new THREE.CylinderGeometry(0.15, 0.24, 6.5, 8, 14), bark, 0, 3.25, 0, 0, 0, 0.05), P(new THREE.CylinderGeometry(0.1, 0.16, 4.5, 8, 10), bark, 0.7, 3, 0.2, 0, 0, -0.18), P(new THREE.CylinderGeometry(0.05, 0.08, 2, 6, 3), bark, -0.55, 5, 0, 0, 0, 0.7)];
  foliage(parts, [[0, 6.6, 0, 1.25], [0.9, 5.9, 0.3, 1.0], [-0.7, 5.6, -0.2, 0.95], [0.5, 7.3, 0, 0.85], [1.3, 4.8, 0.3, 0.75]], [0x6da03f, 0x8cc152, 0x9fd45f, 0xd6ee8d], seed, 1.15);
  return merge(parts, 0.08);
}
function mapleGeo(seed, bare) {
  const s = k => hash3(seed, k, 7.7), parts = trunkParts(0x5d4632, 0.42, 0.26, 3.5, seed);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + s(i); parts.push(cylP(6, 0x5d4632, bare ? 0.06 : 0.09, 0.15, 3, Math.cos(a) * 0.8, 4.4, Math.sin(a) * 0.8, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5)); if (bare) for (let j = 0; j < 3; j++) { const b = a + (s(i * 3 + j) - 0.5) * 1.6, h0 = 4.9 + j * 0.45; parts.push(cylP(5, 0x6b533d, 0.02, 0.05, 1.6, Math.cos(a) * (0.95 + j * 0.2) + Math.cos(b) * 0.4, h0 + 0.5, Math.sin(a) * (0.95 + j * 0.2) + Math.sin(b) * 0.4, Math.sin(b) * 0.7, 0, -Math.cos(b) * 0.7)); } }
  if (!bare) foliage(parts, [[0, 5.4, 0, 2.1], [1.3, 4.8, 0.2, 1.4], [-1.3, 4.9, -0.2, 1.4], [0.2, 6.5, 0.1, 1.35], [0, 5, 1.2, 1.2]], [0x3f7a30, 0x4f8f3a, 0x5fa043, 0xa5d46a], seed, 0.86);
  return merge(parts, 0.08);
}
// ---------------------------------------------------------------- backyard props
function swingFrameGeo() {
  const parts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cylP(6, WOOD, 0.17, 0.2, 8, sx * 2.75, 3.9, sz * 0.95, -sz * 0.24, 0, 0));
  parts.push(P(Gx.box, WOOD_D, 0, 7.75, 0, 0, 0, 0, 6.3, 0.42, 0.42));
  for (const sx of [-1, 1]) parts.push(P(Gx.box, WOOD, sx * 2.75, 2.2, 0, 0, 0, 0, 0.16, 0.16, 1.9));
  return merge(parts, 0.08);
}
function swingSeatGeo() {   // pivot at the beam; seat hangs 6.3 below
  const chain = (c, x, y) => c.setHex(Math.sin(y * 30) > 0 ? 0x6d7177 : 0x50545a);
  return merge([P(Gx.box, 0x2e9d4a, 0, -6.35, 0, 0, 0, 0, 1.15, 0.12, 0.55), P(Gx.box, 0x24803b, 0, -6.28, 0, 0, 0, 0, 1.2, 0.06, 0.6),
    cylP(4, chain, 0.03, 0.03, 6.3, -0.52, -3.15, 0), cylP(4, chain, 0.03, 0.03, 6.3, 0.52, -3.15, 0)], 0.05);
}
function patioGeo(pad = true) {
  const stone = (c, x, y, z) => { const k = hash3(Math.floor(x * 0.7), 0, Math.floor(z * 0.7)); c.setHex(k < 0.33 ? 0xb9ad9a : k < 0.66 ? 0xa89c88 : 0xc8bda9); };
  const fs = (c, x, y, z) => jit(c, 0x9a8f80, 0x857a6c, Math.round(x * 2), Math.round(y * 2), z);
  const parts = pad ? [P(new THREE.BoxGeometry(9, 0.2, 7, 9, 1, 7), stone, 0, 0.1, 0)] : [P(Gx.box, 0x8a8174, 0, 0.1, -1.0, 0, 0, 0, 2.9, 0.2, 2.9)];
  // open round fire pit: ring of field stones, ash bed, crossed logs
  const PZ = -1.0;
  parts.push(P(new THREE.CylinderGeometry(1.05, 1.05, 0.06, 12), 0x3a3330, 0, 0.23, PZ));
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, r = 1.22; parts.push(P(Gx.dodec, fs, Math.cos(a) * r, 0.42, PZ + Math.sin(a) * r, i, i * 2, 0, 0.36, 0.3, 0.3)); }
  for (let i = 0; i < 13; i++) { const a = (i + 0.5) / 13 * TAU, r = 1.2; parts.push(P(Gx.dodec, fs, Math.cos(a) * r, 0.78, PZ + Math.sin(a) * r, i, i, 1, 0.3, 0.2, 0.26)); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; parts.push(cylP(5, i % 2 ? 0x5b3a1e : 0x4a2e17, 0.11, 0.13, 1.4, Math.cos(a) * 0.1, 0.4 + i * 0.03, PZ + Math.sin(a) * 0.1, 0, a, Math.PI / 2 - 0.15)); }
  // two adirondack chairs facing the fire
  for (const sx of [-1, 1]) {
    const col = sx < 0 ? 0x2f6f8f : 0xd9a441, x = sx * 2.7, z = -1.4, ry = sx * 1.3;
    const ch = []; ch.push(P(Gx.box, col, 0, 0.75, 0, -0.1, 0, 0, 1.5, 0.12, 1.4)); for (let i = -2; i <= 2; i++) ch.push(P(Gx.box, col, i * 0.3, 1.6, 0.75, -0.35, 0, 0, 0.22, 1.9, 0.08));
    ch.push(P(Gx.box, col, -0.8, 1.1, 0, 0, 0, 0, 0.3, 0.08, 1.5), P(Gx.box, col, 0.8, 1.1, 0, 0, 0, 0, 0.3, 0.08, 1.5));
    for (const lx of [-0.75, 0.75]) for (const lz of [-0.6, 0.6]) ch.push(P(Gx.box, col, lx, 0.5, lz, 0, 0, 0, 0.12, 1, 0.12));
    const g = merge(ch); g.rotateY(ry); g.translate(x, 0, z); g.userData = { col: 0 }; parts.push(Object.assign(g, {}));
  }
  return mergeKeep(parts);
}
// merge that keeps already-painted geometry colours (for pre-coloured sub-assemblies)
function mergeKeep(parts) {
  const painted = [], raw = [];
  for (const p of parts) (p.attributes.color ? painted : raw).push(p);
  const all = raw.length ? [merge(raw), ...painted] : painted;
  let n = 0; for (const p of all) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dir = new Int8Array(n * 3); let o = 0;
  for (const p of all) { const pp = p.index ? p.toNonIndexed() : p; if (pp.attributes.aDir) dir.set(pp.attributes.aDir.array, o * 3); pos.set(pp.attributes.position.array, o * 3); col.set(pp.attributes.color.array, o * 3); o += pp.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3, true));
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
function poolGeo() {
  const wall = (c, x, y, z) => { const post = Math.abs(((x + 2.55) % 1.7 + 1.7) % 1.7 - 0.85) > 0.72 || Math.abs(((z + 4.05) % 2 + 2) % 2 - 1) > 0.86; c.setHex(post ? 0xe9edf1 : y < 0.3 ? 0x5f7f99 : 0x7fa6c4); };
  const water = (c, x, y, z) => c.setHex(hash3(Math.round(x * 2), 0, Math.round(z * 2)) > 0.6 ? 0x6fd0ef : 0x3fb6e0);
  return merge([P(new THREE.BoxGeometry(5.2, 3.6, 8.2, 6, 2, 8), wall, 0, 1.8, 0), P(Gx.box, 0xf2f4f6, 2.65, 3.66, 0, 0, 0, 0, 0.32, 0.16, 8.5), P(Gx.box, 0xf2f4f6, -2.65, 3.66, 0, 0, 0, 0, 0.32, 0.16, 8.5), P(Gx.box, 0xf2f4f6, 0, 3.66, 4.15, 0, 0, 0, 5.5, 0.16, 0.32), P(Gx.box, 0xf2f4f6, 0, 3.66, -4.15, 0, 0, 0, 5.5, 0.16, 0.32),
    P(new THREE.BoxGeometry(4.9, 0.05, 7.9, 5, 1, 8), water, 0, 3.38, 0),
    P(Gx.box, 0xc9d2da, 2.95, 2, 1.5, 0, 0, 0.35, 0.1, 4.2, 0.1), P(Gx.box, 0xc9d2da, 2.95, 2, 2.3, 0, 0, 0.35, 0.1, 4.2, 0.1),
    ...[0.6, 1.4, 2.2, 3].map(y => P(Gx.box, 0xc9d2da, 2.6 + (3.7 - y) * 0.36 - 0.3, y, 1.9, 0, 0, 0, 0.1, 0.06, 0.9)),
    P(new THREE.TorusGeometry(0.6, 0.18, 5, 10), 0xff6f61, 0.8, 3.48, -2, Math.PI / 2, 0, 0), P(Gx.box, 0x6c7a86, -3.1, 0.5, -3, 0, 0, 0, 0.8, 1, 0.8)]);
}
function shackGeo() {
  const shingle = (c, x, y, z) => { const r = Math.floor(y * 2.2); c.setHex(hash3(Math.floor(x * 3 + r), r, Math.floor(z * 3)) > 0.5 ? 0x9b7653 : 0x8a6847); };
  const roof = (c, x, y, z) => c.setHex(Math.floor(y * 4) % 2 ? 0x4a4e55 : 0x3d4148);
  const rs = new THREE.Shape(); rs.moveTo(-2.7, 0); rs.lineTo(0, 1.9); rs.lineTo(2.7, 0); rs.lineTo(-2.7, 0);
  const gable = new THREE.ExtrudeGeometry(rs, { depth: 5.6, bevelEnabled: false }); gable.rotateY(Math.PI / 2); gable.translate(-2.8, 0, 0);
  const g2 = gable.clone();   // gable runs along z so the roof rises front→back for Sam
  const parts = [P(new THREE.BoxGeometry(4.6, 4, 5, 5, 5, 5), shingle, 0, 2, 0)];
  const prof = new THREE.Shape(); prof.moveTo(-2.75, 0); prof.lineTo(0, 1.9); prof.lineTo(2.75, 0); prof.lineTo(-2.75, 0);
  const roofG = new THREE.ExtrudeGeometry(prof, { depth: 5.2, bevelEnabled: false }); roofG.rotateY(-Math.PI / 2); roofG.translate(2.6, 4, 0);
  parts.push(P(roofG, roof), P(Gx.box, WHITE, 0, 4.02, 0, 0, 0, 0, 4.7, 0.12, 5.1));
  // door, window, trim, sawhorse, lumber
  parts.push(P(Gx.box, 0x3b5f7a, -0.8, 1.45, 2.52, 0, 0, 0, 1.3, 2.9, 0.06), P(Gx.box, WHITE, -0.8, 2.95, 2.53, 0, 0, 0, 1.5, 0.12, 0.06));
  parts.push(P(Gx.box, WHITE, 1.2, 2.3, 2.53, 0, 0, 0, 1.1, 1.0, 0.05));
  for (const x of [-2.3, 2.3]) for (const z of [-2.5, 2.5]) parts.push(P(Gx.box, WHITE, x, 2, z, 0, 0, 0, 0.14, 4, 0.14));
  parts.push(P(Gx.box, WOOD_L, 3.4, 1.1, 1.3, 0, 0, 0, 0.16, 0.12, 1.8), P(Gx.box, WOOD_L, 3.4, 0.55, 0.6, 0.2, 0, 0, 0.12, 1.1, 0.12), P(Gx.box, WOOD_L, 3.4, 0.55, 2.0, -0.2, 0, 0, 0.12, 1.1, 0.12));
  for (let i = 0; i < 4; i++) parts.push(P(Gx.box, i % 2 ? 0xc99a66 : 0xd9b07a, -3.2, 0.12 + i * 0.22, 0.5 - i * 0.05, 0, 0.04 * i, 0, 0.55, 0.2, 3.2));
  void g2;
  return merge2(parts, [P(Gx.box, 0, 1.2, 2.3, 2.56, 0, 0, 0, 0.9, 0.8, 0.02)]);
}
function plungeGeo() {
  const tub = (c, x, y, z) => c.setHex(y > 1.75 ? 0x3c7fb0 : Math.abs(y - 0.9) < 0.07 ? 0x3c7fb0 : 0x3a3f47);
  return merge([P(new THREE.CylinderGeometry(1.15, 1.2, 2.0, 14, 3), tub, 0, 1.0, 0), P(new THREE.TorusGeometry(1.05, 0.16, 5, 16), 0x2f3338, 0, 2.0, 0, Math.PI / 2, 0, 0),
    P(new THREE.CylinderGeometry(0.98, 0.98, 0.04, 14), (c, x, y, z) => jit(c, 0x7fd6f0, 0x5fc8e8, x, y, z), 0, 1.86, 0),
    P(Gx.box, 0xe8eaec, 1.7, 0.5, 0.2, 0, 0.3, 0, 0.8, 1, 0.6), cylP(6, 0x2f3338, 0.06, 0.06, 0.8, 1.35, 0.6, 0.15, 0, 0, Math.PI / 2.4),
  ]);
}
function towersGeo() {   // two towers side by side across the track, rope bridge overhead between them, slide forward off the right tower
  const post = (c, x, y, z) => jit(c, 0x8b5a2b, 0x7d5026, x, Math.round(y), z);
  const roof = (c, x, y, z) => jit(c, 0x2e7d4a, 0x276b3f, x, y, z);
  const parts = [];
  for (const tx of [-4.5, 4.5]) {
    for (const x of [-1.8, 1.8]) for (const z of [-1.8, 1.8]) parts.push(P(Gx.box, post, tx + x, 4.1, z, 0, 0, 0, 0.38, 8.2, 0.38));
    parts.push(P(new THREE.BoxGeometry(4.2, 0.32, 4.2, 6, 1, 6), (c, x, y, z) => c.setHex(Math.floor((z + 3) * 2.5) % 2 ? 0xb07c4a : 0xa06e3e), tx, 5.15, 0));
    parts.push(P(Gx.cone4, roof, tx, 9.2, 0, 0, Math.PI / 4, 0, 3.4, 2.2, 3.4), P(Gx.box, WOOD_D, tx, 8.1, 0, 0, 0, 0, 4.3, 0.2, 4.3));
    const outer = tx + Math.sign(tx) * 1.95;   // railings on the outside and back; open toward the bridge and the front
    parts.push(P(Gx.box, WOOD_L, outer, 6.2, 0, 0, 0, 0, 0.1, 0.12, 3.8), P(Gx.box, WOOD_L, outer, 5.7, 0, 0, 0, 0, 0.1, 0.12, 3.8));
    parts.push(P(Gx.box, WOOD_L, tx, 6.2, -1.95, 0, 0, 0, 3.8, 0.12, 0.1), P(Gx.box, WOOD_L, tx, 5.7, -1.95, 0, 0, 0, 3.8, 0.12, 0.1));
    parts.push(cylP(4, 0xdddddd, 0.04, 0.04, 1.4, tx, 10.9, 0), P(Gx.box, tx < 0 ? 0xe63946 : 0x2a6fdb, tx + 0.35, 11.3, 0, 0, 0, 0, 0.7, 0.42, 0.04));
  }
  // rope bridge spanning the track between the decks (Sam runs underneath it or across from a deck)
  for (let i = 0; i < 9; i++) parts.push(P(Gx.box, i % 2 ? 0xb07c4a : 0x9a6a3c, -2.2 + i * 0.55, 5.1 - Math.sin(i / 8 * Math.PI) * 0.18, 0, 0, 0, 0, 0.45, 0.12, 1.9));
  for (const z of [-1, 1]) parts.push(cylP(4, 0xd9c49a, 0.04, 0.04, 4.6, 0, 6.1, z, 0, 0, Math.PI / 2));
  for (let i = 0; i < 6; i++) for (const z of [-1, 1]) parts.push(cylP(4, 0xd9c49a, 0.02, 0.02, 1.0, -1.9 + i * 0.76, 5.6, z));
  // climbing wall on the front of the left tower
  parts.push(P(Gx.box, 0xd9b07a, -4.5, 2.6, 2.05, 0, 0, 0, 3.4, 5.2, 0.18));
  for (let i = 0; i < 10; i++) parts.push(P(Gx.ico0, [0xe63946, 0xffd166, 0x2a9d8f, 0x3a86ff][i % 4], -4.5 + (hash3(i, 1, 2) - 0.5) * 2.8, 0.6 + i * 0.47, 2.2, i, i, 0, 0.14));
  // ladder on the front of the right tower; yellow slide runs forward (down-track) off its back
  for (const x of [3.9, 5.1]) parts.push(P(Gx.box, WOOD, x, 2.6, 2.1, 0, 0, 0, 0.14, 5.2, 0.14));
  for (let i = 0; i < 7; i++) parts.push(P(Gx.box, WOOD_L, 4.5, 0.5 + i * 0.72, 2.1, 0, 0, 0, 1.2, 0.1, 0.1));
  const chute = new THREE.BoxGeometry(1.6, 0.22, 6.2, 1, 1, 6);
  parts.push(P(chute, 0xffc93c, 4.5, 2.75, -4.9, -0.82, 0, 0), P(Gx.box, 0xf4a300, 5.34, 3.0, -4.9, -0.82, 0, 0, 0.1, 0.5, 6.2), P(Gx.box, 0xf4a300, 3.66, 3.0, -4.9, -0.82, 0, 0, 0.1, 0.5, 6.2));
  return merge(parts, 0.07);
}
function croquetGeo(kind) {
  if (kind === 'wicket') return merge([P(new THREE.TorusGeometry(0.5, 0.035, 4, 12, Math.PI), WHITE, 0, 0.75, 0), cylP(4, WHITE, 0.035, 0.035, 0.75, -0.5, 0.375, 0), cylP(4, WHITE, 0.035, 0.035, 0.75, 0.5, 0.375, 0)], 0.02);
  if (kind === 'stake') return merge([P(new THREE.CylinderGeometry(0.09, 0.09, 1.6, 6, 6), (c, x, y) => c.setHex([0x1d3557, 0xe63946, 0x111111, 0xffd166, 0x2a9d8f, 0xf4f1de][Math.floor(y * 4) % 6]), 0, 0.8, 0), P(Gx.cone8, WHITE, 0, 1.66, 0, 0, 0, 0, 0.09, 0.14, 0.09)]);
  return merge([P(Gx.ico1, kind, 0, 0.28, 0, 0, 0, 0, 0.28)], 0.06);
}
function picnicGeo() {
  const w = (c, x, y, z) => jit(c, 0xa8743f, 0x9a6a38, x, y, Math.round(z * 3));
  const parts = [P(Gx.box, w, 0, 2.4, 0, 0, 0, 0, 2.6, 0.16, 6), P(Gx.box, w, -2, 1.45, 0, 0, 0, 0, 0.9, 0.14, 6), P(Gx.box, w, 2, 1.45, 0, 0, 0, 0, 0.9, 0.14, 6)];
  for (const z of [-2.3, 2.3]) for (const s of [-1, 1]) parts.push(P(Gx.box, WOOD_D, s * 1.2, 1.2, z, 0, 0, s * 0.62, 0.16, 2.9, 0.16));
  parts.push(P(Gx.box, 0xd62828, 0, 2.5, 0.8, 0, 0, 0, 2.2, 0.03, 2.4), P(Gx.ico0, 0xffd166, 0.4, 2.6, 0.8, 0, 0, 0, 0.18), P(Gx.box, 0x7a4a12, -0.5, 2.62, 1.2, 0, 0, 0, 0.6, 0.2, 0.4));
  return merge(parts, 0.06);
}
function stoneWallGeo(len) {
  const parts = [];
  for (let i = 0; i < len * 1.6; i++) { const x = -len / 2 + (i / (len * 1.6)) * len, r = rand(0.35, 0.55); parts.push(P(Gx.dodec, (c, xx, y, z) => jit(c, 0x8a8a82, 0x9e9a8e, xx, y, z), x, r * 0.8 + (i % 3 === 0 ? 0.55 : 0), rand(-0.15, 0.15), rand(0, 3), rand(0, 3), 0, r * 1.2, r * 0.85, r)); }
  return merge(parts, 0.12);
}
const gnomeGeo = () => merge([P(Gx.cone8, 0xd62828, 0, 1.15, 0, 0, 0, 0.1, 0.28, 0.6, 0.28), P(Gx.ico1, 0xf1c9a5, 0, 0.78, 0, 0, 0, 0, 0.17), P(Gx.cone4, WHITE, 0, 0.6, -0.12, 0.2, 0, 0, 0.17, 0.3, 0.1), P(Gx.cyl8, 0x2a6fdb, 0, 0.35, 0, 0, 0, 0, 0.26, 0.6, 0.26), P(Gx.box, 0x5b3a1e, 0, 0.05, 0, 0, 0, 0, 0.5, 0.1, 0.4)]);
const grillGeo = () => merge([P(new THREE.SphereGeometry(0.62, 8, 4, 0, TAU, Math.PI / 2, Math.PI / 2), 0x1d1d22, 0, 2.0, 0), P(new THREE.SphereGeometry(0.62, 8, 3, 0, TAU, 0, Math.PI / 2), 0x26262c, 0, 2.02, 0), P(Gx.box, 0x9aa0a6, 0, 2.66, 0, 0, 0, 0, 0.3, 0.08, 0.08),
  ...[0, 1, 2].map(i => cylP(4, 0x6b6f75, 0.04, 0.04, 2, Math.cos(i * 2.1) * 0.35, 1.0, Math.sin(i * 2.1) * 0.35, Math.sin(i * 2.1) * 0.2, 0, -Math.cos(i * 2.1) * 0.2)), cylP(8, 0x6b6f75, 0.3, 0.3, 0.04, 0, 0.6, 0)]);
const woodpileGeo = () => { const parts = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) parts.push(P(new THREE.CylinderGeometry(0.22, 0.22, 2.3, 6), (c, x, y, z) => c.setHex(Math.abs(z) > 1.1 ? 0xd4a373 : 0x6b4423), (i - (5 - r) / 2) * 0.44, 0.22 + r * 0.38, 0, Math.PI / 2, 0, 0)); return merge(parts, 0.1); };
const hydrangeaGeo = s => { const parts = [P(CLUMP[0], leafRamp([0x35703a, 0x3f7a3a, 0x4f8f45, 0x86bd62], 0.55, 0.7), 0, 0.55, 0, s, 1, 0, 0.95, 0.65, 0.85)]; for (let i = 0; i < 9; i++) parts.push(P(Gx.ico0, hash3(s, i, 4) > 0.5 ? 0x8fa8f0 : 0xb7a6ef, (hash3(s, i, 1) - 0.5) * 1.5, 0.7 + hash3(s, i, 2) * 0.45, (hash3(s, i, 3) - 0.5) * 1.2, i, 0, 0, 0.22)); return merge(parts); };
function colonialGeo(body, trim = WHITE, door = 0xa4161a, shutter = 0x1d1d22, roofC = 0x3d3f45, wide = 1) {
  const W = 13 * wide, D = 9, H = 8.5;
  const clap = (c, x, y) => c.setHex(Math.floor(y * 1.6) % 2 ? body : _tmpC.setHex(body).multiplyScalar(0.93).getHex());
  const rs = new THREE.Shape(); rs.moveTo(-D / 2 - 0.5, 0); rs.lineTo(0, 4.6); rs.lineTo(D / 2 + 0.5, 0); rs.lineTo(-D / 2 - 0.5, 0);
  const roof = new THREE.ExtrudeGeometry(rs, { depth: W + 1, bevelEnabled: false }); roof.rotateY(Math.PI / 2); roof.translate(-(W + 1) / 2, H, 0);
  const parts = [P(new THREE.BoxGeometry(W, H, D, 8, 6, 4), clap, 0, H / 2, 0), P(roof, (c, x, y) => c.setHex(Math.floor(y * 3) % 2 ? roofC : _tmpC.setHex(roofC).multiplyScalar(1.12).getHex())),
    P(new THREE.BoxGeometry(1.6, 4, 1.6, 2, 3, 2), (c, x, y, z) => jit(c, 0x9c4a3a, 0x8a3e30, Math.round(x * 3), Math.round(y * 3), z), 0, H + 3.2, 0), P(Gx.box, trim, 0, H, D / 2 + 0.05, 0, 0, 0, W + 0.2, 0.3, 0.12),
    P(Gx.box, door, 0, 1.6, D / 2 + 0.06, 0, 0, 0, 1.6, 3.2, 0.1), P(Gx.box, trim, 0, 3.4, D / 2 + 0.1, 0, 0, 0, 2.4, 0.4, 0.2), P(Gx.box, 0x9a948a, 0, 0.15, D / 2 + 1.1, 0, 0, 0, 3, 0.3, 2)];
  for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) parts.push(P(Gx.box, trim, x, H / 2, D / 2 + 0.05, 0, 0, 0, 0.3, H, 0.12));
  const glow = [];
  for (const row of [2.3, 6.2]) for (const k of [-2, -1, 1, 2]) {
    if (row < 3 && Math.abs(k) === 1 && wide < 1.1) continue;
    const x = k * W / 5.2;
    glow.push(P(Gx.box, 0, x, row, D / 2 + 0.07, 0, 0, 0, 1.3, 1.9, 0.04));
    parts.push(P(Gx.box, trim, x, row, D / 2 + 0.06, 0, 0, 0, 1.55, 2.15, 0.05), P(Gx.box, trim, x, row, D / 2 + 0.1, 0, 0, 0, 1.3, 0.08, 0.05), P(Gx.box, trim, x, row, D / 2 + 0.1, 0, 0, 0, 0.08, 1.9, 0.05));
    for (const s of [-1, 1]) parts.push(P(Gx.box, shutter, x + s * 1.05, row, D / 2 + 0.08, 0, 0, 0, 0.5, 2.0, 0.06));
  }
  return merge2(parts, glow);
}
function barnGeo() {
  const red = (c, x, y, z) => c.setHex(Math.floor(x * 1.5 + z * 1.5) % 2 ? 0xa4161a : 0x931419);
  const rs = new THREE.Shape(); rs.moveTo(-5.5, 0); rs.lineTo(-4.2, 3); rs.lineTo(0, 5); rs.lineTo(4.2, 3); rs.lineTo(5.5, 0); rs.lineTo(-5.5, 0);
  const roof = new THREE.ExtrudeGeometry(rs, { depth: 15, bevelEnabled: false }); roof.translate(0, 9, -7.5);
  const wallF = new THREE.ExtrudeGeometry(rs, { depth: 14.6, bevelEnabled: false }); wallF.scale(0.92, 0.92, 1); wallF.translate(0, 9, -7.3);
  return merge([P(new THREE.BoxGeometry(10, 9, 14.6, 6, 4, 6), red, 0, 4.5, 0), P(wallF, red), P(roof, 0x4a4e55), P(Gx.box, WHITE, 0, 3.5, 7.35, 0, 0, 0, 4.6, 6.6, 0.1), P(Gx.box, 0x931419, 0, 3.5, 7.4, 0, 0, 0, 4.2, 6.2, 0.1), P(Gx.box, WHITE, 0, 3.5, 7.45, 0, 0, 0.83, 0.25, 7.5, 0.05), P(Gx.box, WHITE, 0, 3.5, 7.45, 0, 0, -0.83, 0.25, 7.5, 0.05)]);
}
function railFenceGeo() {   // New England split-rail along the track edge (6 ft section)
  return merge([P(Gx.box, 0x7a6a58, 0, 0.75, 0, 0, 0.1, 0, 0.22, 1.5, 0.22), P(Gx.box, 0x9a8a72, 0, 0.55, -3, 0.04, 0, 0, 0.14, 0.18, 6.2), P(Gx.box, 0x8a7a62, 0, 1.1, -3, -0.03, 0, 0, 0.14, 0.18, 6.2)]);
}
// ---------------------------------------------------------------- basement
function poolTableGeo() {
  const felt = (c, x, y, z) => jit(c, 0x1f7a4a, 0x1c7044, x, y, z);
  const parts = [P(new THREE.BoxGeometry(4.2, 0.4, 7.8, 4, 1, 8), felt, 0, 2.45, 0), P(Gx.box, 0x5b3a1e, 0, 2.1, 0, 0, 0, 0, 4.4, 0.6, 8.2)];
  for (const x of [-2.2, 2.2]) parts.push(P(Gx.box, 0x6b4423, x, 2.6, 0, 0, 0, 0, 0.3, 0.3, 8.4));
  for (const z of [-4.1, 4.1]) parts.push(P(Gx.box, 0x6b4423, 0, 2.6, z, 0, 0, 0, 4.7, 0.3, 0.3));
  for (const x of [-1.8, 1.8]) for (const z of [-3.5, 3.5]) parts.push(P(Gx.box, 0x4a2e17, x, 0.9, z, 0, 0, 0, 0.5, 1.8, 0.5));
  for (const x of [-2.05, 2.05]) for (const z of [-3.95, 0, 3.95]) parts.push(cylP(6, 0x111111, 0.17, 0.17, 0.05, x, 2.67, z));
  const bc = [0xffd166, 0x2a6fdb, 0xe63946, 0x6a4c93, 0xf77f00, 0x2a9d8f, 0x8b1e3f, 0x111111, 0xffffff];
  for (let i = 0; i < 9; i++) parts.push(P(Gx.ico1, bc[i], -0.7 + (i % 3) * 0.3 + (i > 5 ? 0.15 : 0), 2.8, -1.5 - Math.floor(i / 3) * 0.27 + (i === 8 ? 4 : 0), 0, 0, 0, 0.13));
  parts.push(cylP(5, 0xc99a66, 0.04, 0.06, 5, 1.2, 2.8, 1.5, Math.PI / 2, 0.4, 0));
  return merge(parts, 0.05);
}
function sectionalGeo() {
  const fab = (c, x, y, z) => jit(c, 0xcbb89d, 0xc2ae92, Math.round(x * 2), Math.round(y * 2), Math.round(z * 2));
  const cush = (c, x, y, z) => jit(c, 0xd8c8ae, 0xd2c1a5, Math.round(x * 1.5), y, Math.round(z * 1.5));
  return merge([P(Gx.box, fab, 0, 0.6, 0, 0, 0, 0, 3.2, 1.2, 8), P(Gx.box, cush, 0.2, 1.35, 0, 0, 0, 0, 2.6, 0.35, 7.6), P(Gx.box, fab, -1.35, 1.9, 0, 0, 0, 0, 0.6, 2.6, 8),
    P(Gx.box, fab, 2.6, 0.6, -2.4, 0, 0, 0, 2.2, 1.2, 3.2), P(Gx.box, cush, 2.6, 1.35, -2.2, 0, 0, 0, 2, 0.35, 2.8), P(Gx.box, fab, 2.7, 1.9, -3.75, 0, 0, 0, 2.4, 2.6, 0.6),
    P(Gx.box, 0x2a6f6f, -0.7, 2.2, 1.8, 0.3, 0.4, 0.2, 1.0, 1.0, 0.35), P(Gx.box, 0xd98a3a, -0.75, 2.2, -1.8, -0.2, -0.3, 0, 1.0, 1.0, 0.35), P(Gx.box, 0x7a8f6a, 0.4, 1.6, 2.8, 0, 0.2, 0, 2.2, 0.12, 1.6)], 0.05);
}
function tvGeo() {
  const parts = [P(Gx.box, 0x3a2d22, 0, 0.9, 0, 0, 0, 0, 5, 1.8, 1.4), P(Gx.box, 0x2c2219, -1.25, 0.9, 0.72, 0, 0, 0, 2.3, 1.5, 0.04), P(Gx.box, 0x2c2219, 1.25, 0.9, 0.72, 0, 0, 0, 2.3, 1.5, 0.04),
    P(Gx.box, 0x15161a, 0, 3.5, -0.2, 0, 0, 0, 4.6, 2.7, 0.18), P(Gx.box, 0x15161a, 0, 2.05, -0.2, 0, 0, 0, 1.2, 0.2, 0.7), P(Gx.box, 0x15161a, 0, 2.4, -0.25, 0, 0, 0, 0.2, 0.6, 0.1),
    P(Gx.box, 0x222, -2, 1.9, 0.3, 0, 0, 0, 0.5, 0.15, 0.3), P(Gx.box, 0xffffff, 1.9, 1.88, 0.3, 0, 0.3, 0, 0.5, 0.12, 0.35)];
  return merge2(parts, [P(Gx.box, 0, 0, 3.5, -0.1, 0, 0, 0, 4.35, 2.45, 0.02)]);
}
function bedGeo() {
  const duvet = (c, x, y, z) => c.setHex(Math.abs(x) > 2.45 && y < 2 ? 0xd8d0c0 : hash3(Math.round(x * 2), 0, Math.round(z * 2)) > 0.5 ? 0xeae3d4 : 0xe3dccc);
  return merge([P(Gx.box, 0x6b5a48, 0, 0.55, 0, 0, 0, 0, 5.3, 1.1, 6.9), P(new THREE.BoxGeometry(5.1, 1, 6.7, 4, 1, 5), duvet, 0, 1.6, 0.1),
    P(Gx.box, 0x7a8f6a, 0, 2.15, 1.6, 0, 0, 0, 5.15, 0.14, 1.8), P(Gx.box, 0x5a4a3a, 0, 2.4, -3.45, 0, 0, 0, 5.6, 4.8, 0.3),
    P(Gx.box, WHITE, -1.2, 2.3, -2.6, 0.25, 0, 0, 2, 0.5, 1.1), P(Gx.box, WHITE, 1.2, 2.3, -2.6, 0.25, 0, 0, 2, 0.5, 1.1), P(Gx.box, 0xb89f7a, 0, 2.45, -2.2, 0.1, 0, 0, 1.3, 0.4, 0.8)], 0.04);
}
function blocksGeo(seed) {
  const cols = [0xe63946, 0xffd166, 0x2a9d8f, 0x3a86ff, 0xf77f00, 0x8ac926], parts = [];
  const layout = [[0, 0.35, 0], [0.72, 0.35, 0.1], [0.36, 1.05, 0.05], [-0.8, 0.35, 0.5], [1.1, 0.35, -0.9]];
  layout.forEach((p, i) => parts.push(P(Gx.box, cols[(i + seed) % 6], p[0], p[1], p[2], 0, hash3(seed, i, 0) * 0.6, 0, 0.7, 0.7, 0.7)));
  parts.push(P(Gx.cone4, cols[(seed + 3) % 6], 0.36, 1.75, 0.05, 0, Math.PI / 4, 0, 0.55, 0.7, 0.55));
  return merge(parts, 0.03);
}
function nerfGeo() {
  return merge([P(Gx.box, 0xff7f11, 0, 0.35, 0, 0, 0.3, 0, 0.5, 0.35, 1.6), P(Gx.box, 0x2a6fdb, 0, 0.62, 0.25, 0, 0.3, 0, 0.3, 0.3, 0.9), P(Gx.box, 0xffd166, 0.1, 0.2, 0.55, 0, 0.3, 0.3, 0.22, 0.5, 0.25), cylP(6, 0x2a6fdb, 0.12, 0.12, 0.6, -0.2, 0.35, -0.65, Math.PI / 2, 0.3, 0),
    ...[0, 1, 2, 3, 4].map(i => P(Gx.box, 0x2a6fdb, -1 + i * 0.4, 0.06, 1 + (i % 2) * 0.3, 0, i, 0, 0.08, 0.08, 0.5))], 0.04);
}
const dartGeo = () => merge([cylP(6, 0x2a6fdb, 0.06, 0.06, 0.5, 0, 0, 0, 0, 0, Math.PI / 2), P(Gx.ico0, 0xff7f11, -0.28, 0, 0, 0, 0, 0, 0.08)]);
function cardboardGeo(k) {
  const card = (c, x, y, z) => { const ly = ((y % 1.4) + 1.4) % 1.4; c.setHex(Math.abs(x) < 0.12 && ly > 1.2 ? 0xc9b48a : hash3(Math.round(x * 2), Math.round(y * 2), Math.round(z * 2)) > 0.5 ? 0xc49a6c : 0xb88e60); };
  const parts = [];
  for (let i = 0; i < k; i++) { const s = 1 - i * 0.06; parts.push(P(new THREE.BoxGeometry(1.8 * s, 1.4, 1.7 * s, 2, 2, 2), card, (i % 2) * 0.1, 0.7 + i * 1.4, 0, 0, (i % 2) * 0.15, 0), P(Gx.box, 0xd9c79a, (i % 2) * 0.1, 1.41 + i * 1.4, 0, 0, (i % 2) * 0.15, 0, 0.3, 0.02, 1.72 * s)); }
  return merge(parts, 0.05);
}
const beanbagGeo = () => merge([P(Gx.ico1, (c, x, y, z) => jit(c, 0x8a5a9e, 0x7d4f91, x, y, z), 0, 0.7, 0, 0, 0, 0, 1.4, 0.75, 1.4), P(Gx.ico1, 0x8a5a9e, 0, 1.0, -0.7, 0, 0, 0, 1.1, 0.8, 0.6)]);
const coffeeGeo = () => merge([P(Gx.box, 0x7a5233, 0, 1.25, 0, 0, 0, 0, 2.6, 0.18, 1.5), ...[[-1.15, -0.6], [1.15, -0.6], [-1.15, 0.6], [1.15, 0.6]].map(p => P(Gx.box, 0x5b3a1e, p[0], 0.62, p[1], 0, 0, 0, 0.14, 1.25, 0.14)), P(Gx.box, 0xe63946, 0.5, 1.45, 0.1, 0, 0.3, 0, 0.7, 0.2, 0.5), cylP(8, 0xfaf3ea, 0.15, 0.13, 0.35, -0.6, 1.52, -0.2)]);
const lampGeo = () => merge2([P(Gx.cyl8, 0x2b2b2b, 0, 0.06, 0, 0, 0, 0, 0.5, 0.12, 0.5), cylP(6, 0x2b2b2b, 0.05, 0.05, 5, 0, 2.6, 0)], [P(new THREE.CylinderGeometry(0.45, 0.7, 0.9, 8, 1, true), 0, 0, 5.3, 0)]);
// unfinished side
const heaterGeo = () => merge([P(new THREE.CylinderGeometry(0.95, 0.95, 5, 12, 2), (c, x, y) => c.setHex(y > 4.95 ? 0xb9b5ac : 0xd9d4c8), 0, 2.5, 0), cylP(8, 0xb87333, 0.1, 0.1, 4.2, 0.35, 7.1, 0), cylP(8, 0xb87333, 0.1, 0.1, 4.2, -0.35, 7.1, 0), cylP(8, 0x8a8f96, 0.25, 0.25, 4.5, 0, 7.2, 0.2), P(Gx.box, 0x3a3f47, 0, 0.8, 0.95, 0, 0, 0, 0.6, 0.4, 0.1), P(Gx.box, 0xd62828, 0.3, 0.8, 1.0, 0, 0, 0, 0.12, 0.12, 0.05)]);
const furnaceGeo = () => merge([P(new THREE.BoxGeometry(2.6, 5, 2.4, 2, 4, 2), (c, x, y) => c.setHex(Math.floor(y * 2) % 4 === 0 ? 0x7d828a : 0x8a8f96), 0, 2.5, 0), P(Gx.box, 0xa9aeb5, 0, 7.1, 0, 0, 0, 0, 1.6, 4.2, 1.6), P(Gx.box, 0xa9aeb5, 0, 8.4, -3, 0, 0, 0, 1.4, 1, 6), P(Gx.box, 0x2b2b2b, 0, 1.2, 1.21, 0, 0, 0, 1.4, 0.6, 0.02), P(Gx.box, 0xffd166, 0.8, 4.2, 1.21, 0, 0, 0, 0.3, 0.2, 0.02)]);
function shelvingGeo() {
  const parts = [];
  for (const x of [-1.9, 1.9]) for (const z of [-0.65, 0.65]) parts.push(cylP(4, 0x9aa0a6, 0.05, 0.05, 6, x, 3, z));
  for (const y of [0.4, 2.2, 4.0, 5.8]) parts.push(P(Gx.box, (c, x) => c.setHex(Math.floor(x * 6) % 2 ? 0xa9aeb5 : 0x8f959c), 0, y, 0, 0, 0, 0, 4, 0.08, 1.4));
  const tote = [0x2a6fdb, 0x2a9d8f, 0x3a3f47, 0xe63946];
  for (const y of [0.45, 2.25, 4.05]) for (const x of [-1.05, 1.05]) { if (hash3(x, y, 1) > 0.8) continue; const c = tote[Math.floor(hash3(x, y, 2) * 4)]; parts.push(P(Gx.box, 0xe7ecef, x, y + 0.65, 0, 0, 0, 0, 1.8, 1.2, 1.2), P(Gx.box, c, x, y + 1.3, 0, 0, 0, 0, 1.9, 0.12, 1.3)); }
  return merge(parts, 0.05);
}
const washerGeo = () => merge([P(Gx.box, 0xf1f3f5, -1.25, 1.75, 0, 0, 0, 0, 2.4, 3.5, 2.3), P(Gx.box, 0xe9ecef, 1.25, 1.75, 0, 0, 0, 0, 2.4, 3.5, 2.3), P(Gx.cyl10, 0x3a3f47, -1.25, 1.6, 1.16, Math.PI / 2, 0, 0, 0.75, 0.05, 0.75), P(Gx.cyl10, 0x6c757d, 1.25, 1.6, 1.16, Math.PI / 2, 0, 0, 0.75, 0.05, 0.75), P(Gx.box, 0xced4da, -1.25, 3.35, -0.95, 0, 0, 0, 2.4, 0.5, 0.4), P(Gx.box, 0xced4da, 1.25, 3.35, -0.95, 0, 0, 0, 2.4, 0.5, 0.4), P(Gx.box, 0x5bc0eb, -0.6, 3.62, 0.3, 0, 0.3, 0, 0.5, 0.7, 0.4)]);
function totesGeo(k) { const cols = [0x2a6fdb, 0x2a9d8f, 0x3a3f47, 0xe63946, 0x6a4c93]; const parts = []; for (let i = 0; i < k; i++) { const c = cols[(i * 2 + k) % 5]; parts.push(P(new THREE.BoxGeometry(2, 1.15, 1.5, 1, 2, 1), (cc, x, y) => cc.setHex(((y % 1.3) + 1.3) % 1.3 > 1.0 ? c : 0xdfe5e9), 0, 0.6 + i * 1.3, 0, 0, (i % 2) * 0.06, 0), P(Gx.box, c, 0, 1.22 + i * 1.3, 0, 0, (i % 2) * 0.06, 0, 2.1, 0.14, 1.6)); } return merge(parts, 0.04); }
const paintGeo = () => merge([0, 1, 2, 3].map(i => cylP(10, i === 3 ? 0x8a8f96 : 0xd9dde3, 0.38, 0.38, 0.85, (i % 2) * 0.8 - 0.4, 0.43, Math.floor(i / 2) * 0.8 - 0.4)).concat([P(Gx.cyl10, 0x2a9d8f, -0.4, 0.75, -0.4, 0, 0, 0, 0.36, 0.2, 0.36), P(Gx.cyl10, 0xe9c46a, 0.4, 0.75, 0.4, 0, 0, 0, 0.36, 0.2, 0.36)]));
const basketGeo = () => merge([P(new THREE.CylinderGeometry(0.85, 0.7, 1.3, 10, 3, true), (c, x, y) => c.setHex(Math.floor(y * 6) % 2 ? 0xf1f3f5 : 0xdee2e6), 0, 0.65, 0), P(Gx.ico1, 0x5bc0eb, 0.1, 1.2, 0, 0, 0, 0, 0.7, 0.3, 0.6), P(Gx.ico1, 0xffadad, -0.2, 1.35, 0.1, 0, 0, 0, 0.5, 0.25, 0.45)]);
const lallyGeo = () => merge([cylP(8, 0xb5281d, 0.18, 0.18, 9, 0, 4.5, 0), P(Gx.box, 0x5a5f66, 0, 0.05, 0, 0, 0, 0, 0.6, 0.1, 0.6), P(Gx.box, 0x5a5f66, 0, 8.95, 0, 0, 0, 0, 0.6, 0.1, 0.6)]);
// basement shell: wall + ceiling segment, 6 ft long, both sides
const BW = HALF + 2.6, BH = 9;
function roomSegGeo(finished) {
  const L = 6, parts = [], glow = [];
  for (const s of [-1, 1]) {
    if (finished) {
      parts.push(P(new THREE.BoxGeometry(0.3, BH, L, 1, 3, 2), (c, x, y, z) => jit(c, 0xefe6d2, 0xebe1cb, x, Math.round(y), Math.round(z)), s * BW, BH / 2, -L / 2));
      parts.push(P(Gx.box, WHITE, s * (BW - 0.2), 0.3, -L / 2, 0, 0, 0, 0.12, 0.6, L), P(Gx.box, WHITE, s * (BW - 0.2), BH - 0.2, -L / 2, 0, 0, 0, 0.14, 0.35, L));
      parts.push(P(Gx.box, 0xf8f9fa, s * (BW - 0.16), 1.2, -1.5, 0, 0, 0, 0.04, 0.4, 0.25));
    } else {
      parts.push(P(new THREE.BoxGeometry(0.4, BH, L, 1, 6, 4), (c, x, y, z) => { const r = Math.floor(y / 1.5); c.setHex(hash3(r, Math.floor((z + r * 0.75) / 1.5), s) > 0.5 ? 0x9a9a94 : 0x8e8e88); }, s * BW, BH / 2, -L / 2));
      parts.push(P(Gx.box, 0xd9c59a, s * (BW - 0.3), BH - 0.6, -L / 2, 0, 0, 0, 0.3, 0.25, L));
    }
  }
  if (finished) {
    parts.push(P(new THREE.BoxGeometry(BW * 2 + 0.4, 0.3, L, 6, 1, 2), (c, x, y, z) => jit(c, 0xf4efe4, 0xefe9dd, Math.round(x / 3), y, z), 0, BH + 0.15, -L / 2));
    for (const x of [-4, 4]) { parts.push(cylP(10, 0xe9ecef, 0.42, 0.42, 0.06, x, BH - 0.03, -3)); glow.push(cylP(10, 0, 0.32, 0.32, 0.04, x, BH - 0.07, -3)); }
  } else {
    for (let i = 0; i < 4; i++) parts.push(P(Gx.box, (c, x, y, z) => jit(c, 0xc9a36a, 0xbf9860, Math.round(x), y, z), 0, BH + 0.5, -i * 1.5 - 0.4, 0, 0, 0, BW * 2 + 0.4, 1.0, 0.18));
    for (let i = 0; i < 4; i++) parts.push(P(Gx.box, (c, x, y, z) => jit(c, 0xf4a6b8, 0xeb98ac, Math.round(x * 2), y, Math.round(z * 3)), 0, BH + 0.85, -i * 1.5 - 1.15, 0, 0, 0, BW * 2 + 0.3, 0.3, 1.3));
    parts.push(cylP(6, 0xb87333, 0.07, 0.07, L, 2.5, BH - 0.15, -L / 2, Math.PI / 2, 0, 0), cylP(6, 0x6c757d, 0.12, 0.12, L, -3.2, BH - 0.25, -L / 2, Math.PI / 2, 0, 0));
    parts.push(cylP(6, 0x2b2b2b, 0.03, 0.03, 0.6, 0, BH - 0.25, -3)); glow.push(P(Gx.ico1, 0, 0, BH - 0.65, -3, 0, 0, 0, 0.18, 0.24, 0.18));
  }
  return merge2(parts, glow);
}
function windowWellGeo() {   // high basement window on the unfinished walls (its glass shows the sky)
  const parts = [], glow = [];
  for (const s of [-1, 1]) { parts.push(P(Gx.box, 0xdfe5ea, s * (BW - 0.25), BH - 1.8, -3, 0, 0, 0, 0.12, 1.4, 2.6)); glow.push(P(Gx.box, 0, s * (BW - 0.3), BH - 1.8, -3, 0, 0, 0, 0.06, 1.15, 2.35)); }
  return merge2(parts, glow);
}
function doorFrameGeo(finished) {   // header & jambs where the hallway changes between finished and unfinished
  const c = finished ? WHITE : 0xc9a36a;
  return merge([P(Gx.box, c, 0, BH - 0.9, 0, 0, 0, 0, BW * 2, 1.8, 0.5), P(Gx.box, c, -BW + 0.6, BH / 2, 0, 0, 0, 0, 1.2, BH, 0.5), P(Gx.box, c, BW - 0.6, BH / 2, 0, 0, 0, 0, 1.2, BH, 0.5)]);
}
function wallClutterGeo(finished, seed) {   // along-the-wall props (bookcase, framed pictures, mini fridge / tool bench, boxes)
  const s = k => hash3(seed, k, 5.5), parts = [];
  if (finished) {
    const kind = Math.floor(s(1) * 3);
    if (kind === 0) { parts.push(P(Gx.box, 0x6b4423, 0, 2.6, 0, 0, 0, 0, 1.2, 5.2, 3)); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) parts.push(P(Gx.box, [0xe63946, 0x2a6fdb, 0x2a9d8f, 0xffd166, 0x6a4c93][(i + r) % 5], -0.1, 0.9 + r * 1.2, -1.2 + i * 0.45, 0, 0, s(i + r) * 0.15, 0.9, 0.9, 0.3)); }
    else if (kind === 1) { parts.push(P(Gx.box, 0xe9ecef, 0, 1.4, 0, 0, 0, 0, 1.6, 2.8, 1.6), P(Gx.box, 0x6b4423, 0.2, 5, -0.6, 0, 0, 0, 0.08, 1.6, 2.2), P(Gx.box, 0x8ecae6, 0.25, 5, -0.6, 0, 0, 0, 0.06, 1.3, 1.9)); }
    else { parts.push(P(Gx.box, 0x7a8f6a, 0, 0.9, 0, 0, 0, 0, 1.6, 1.8, 2.8), P(Gx.box, 0x5a4a3a, 0.2, 4.6, 0.6, 0, 0, 0, 0.08, 2, 1.4), P(Gx.box, 0xffb703, 0.25, 4.6, 0.6, 0, 0, 0, 0.06, 1.7, 1.1), P(Gx.cone8, 0xd9c79a, 0, 2.6, -0.8, 0, 0, 0, 0.5, 0.7, 0.5)); }
  } else {
    const kind = Math.floor(s(1) * 3);
    if (kind === 0) { parts.push(P(Gx.box, 0x8b6a45, 0, 1.8, 0, 0, 0, 0, 1.6, 0.15, 4), ...[[-1.8], [1.8]].map(z => P(Gx.box, 0x6b4423, 0, 0.9, z[0], 0, 0, 0, 1.4, 1.8, 0.15)), P(Gx.box, 0xc49a6c, -0.4, 4.5, 0, 0, 0, 0, 0.1, 3, 4), P(Gx.box, 0xd62828, 0, 2.05, 1, 0, 0.3, 0, 0.6, 0.35, 0.9)); for (let i = 0; i < 5; i++) parts.push(P(Gx.box, 0x5a5f66, -0.3, 3.6 + (i % 2) * 0.9, -1.4 + i * 0.7, 0, 0, 0, 0.08, 0.7, 0.12)); }
    else if (kind === 1) parts.push(...[0, 1, 2].map(i => P(Gx.box, 0xc49a6c, 0, 0.7 + i * 1.35, (i - 1) * 0.2, 0, i * 0.1, 0, 1.5, 1.35, 1.7)), P(Gx.box, 0x2a9d8f, 0, 0.55, 2.2, 0, 0, 0, 1.4, 1.1, 1.6));
    else parts.push(P(Gx.box, 0x2b2b2b, 0, 0.2, 0, 0, 0, 0, 1.2, 0.4, 2.8), cylP(6, 0x2b2b2b, 0.05, 0.05, 3, 0, 1.7, -1.2), P(Gx.box, 0x8d99ae, 0, 3.2, -1.2, 0, 0, 0, 0.6, 0.3, 0.3), P(Gx.cyl8, 0x2a9d8f, 0, 1.1, 0.8, 0, 0, Math.PI / 2, 0.5, 1, 0.5));
  }
  return merge(parts, 0.05);
}
// ---------------------------------------------------------------- neighbourhood
function lampPostGeo() { return merge2([P(Gx.cyl8, 0x2b2d31, 0, 0.2, 0, 0, 0, 0, 0.35, 0.4, 0.35), cylP(6, 0x2b2d31, 0.08, 0.1, 7, 0, 3.6, 0), P(Gx.cone4, 0x2b2d31, 0, 7.75, 0, 0, Math.PI / 4, 0, 0.6, 0.45, 0.6)], [P(Gx.cyl6, 0, 0, 7.25, 0, 0, 0, 0, 0.42, 0.65, 0.42)]); }
const mailboxGeo = s => merge([P(Gx.box, 0x6b4423, 0, 1.1, 0, 0, 0, 0, 0.18, 2.2, 0.18), P(new THREE.CylinderGeometry(0.35, 0.35, 1.1, 8, 1, false, 0, Math.PI), [0x1d1d22, 0x2a6fdb, 0xa4161a, 0x2a9d8f][s % 4], 0, 2.2, 0, Math.PI / 2, 0, Math.PI / 2), P(Gx.box, [0x1d1d22, 0x2a6fdb, 0xa4161a, 0x2a9d8f][s % 4], 0, 2.05, 0, 0, 0, 0, 0.7, 0.3, 1.1), P(Gx.box, 0xe63946, 0.38, 2.4, 0.2, 0, 0, 0, 0.04, 0.4, 0.12)]);
const hedgeGeo = s => { const parts = [P(new THREE.BoxGeometry(1.3, 1.35, 5.8, 1, 1, 4), 0x2f6230, 0, 0.72, -3)]; const b = []; for (let i = 0; i < 9; i++) for (const y of [0.45, 1.15]) for (const sd of [-1, 1]) b.push([sd * 0.42, y + (hash3(i, y, sd) - 0.5) * 0.12, -0.35 - i * 0.66, 0.5]); b.forEach((q, i) => parts.push(P(CLUMP[i % 3], leafRamp([0x35703a, 0x3f7a3a, 0x4a8a44, 0x7db860], q[1], q[3]), q[0], q[1], q[2], i, i * 2, 0, q[3], q[3] * 0.9, q[3]))); return merge(parts); };
// a proper wheel: rounded tyre, dished rim, spokes and hub, axle along x
function wheelParts(parts, x, y, z, r, w, rim = 0xc4c9cf, tyre = 0x1b1b1f, spokes = 5) {
  const sd = Math.sign(x) || 1;
  parts.push(cylP(20, tyre, r, r, w * 0.7, x, y, z, 0, 0, Math.PI / 2), cylP(20, tyre, r * 0.93, r * 0.93, w, x, y, z, 0, 0, Math.PI / 2));
  parts.push(cylP(16, 0x2c2e33, r * 0.66, r * 0.66, w * 1.03, x, y, z, 0, 0, Math.PI / 2), cylP(8, rim, r * 0.17, r * 0.2, 0.05, x + sd * (w * 0.55), y, z, 0, 0, Math.PI / 2), P(new THREE.TorusGeometry(1, 0.1, 5, 18), rim, x + sd * w * 0.51, y, z, 0, Math.PI / 2, 0, r * 0.62));
  for (let i = 0; i < spokes; i++) { const a = i / spokes * TAU; parts.push(P(Gx.box, rim, x + sd * w * 0.53, y + Math.sin(a) * r * 0.34, z + Math.cos(a) * r * 0.34, -a, 0, 0, 0.05, r * 0.15, r * 0.56)); }
}
const extrudeZ = (pts, W, bev = 0.07) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), { depth: W - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2, curveSegments: 6 }); g.rotateY(Math.PI / 2); g.translate(-W / 2 + bev, 0, 0); return g; };
function carGeo(paint, rare) {
  const L = rare ? 6.6 : 6.4, W = rare ? 3.2 : 3, wz = rare ? 2.17 : 2.05, wr = 0.62, parts = [], glow = [], dark = 0x15191f;
  const arch = x => Array.from({ length: 9 }, (_, i) => { const a = Math.PI - i / 8 * Math.PI; return [x + Math.cos(a) * 0.78, 0.6 + Math.sin(a) * 0.76]; });
  // lower body with real wheel arches; the shape's x runs front (−) to back (+)
  const top = rare ? [[3.25, 1.2], [3.2, 1.95], [2.6, 2.02], [1.1, 2.05], [-1.4, 1.85], [-2.7, 1.52], [-3.25, 1.2]] : [[3.15, 1.1], [3.15, 2.05], [2.95, 2.3], [2.1, 2.42], [-1.6, 2.28], [-2.7, 2.08], [-3.1, 1.85], [-3.18, 1.1]];
  parts.push(P(extrudeZ([[-L / 2 + 0.1, 0.5], ...arch(-wz), ...arch(wz), [L / 2 - 0.1, 0.5], ...top], W), paint));
  // cabin: glass all round, painted roof and pillars, sides leaning in
  const cab = rare ? [[-1.45, 1.8], [-0.45, 2.82], [0.95, 2.9], [2.5, 2.0]] : [[-1.55, 2.2], [-0.8, 3.52], [1.25, 3.58], [2.05, 2.36]], yT = rare ? 2.9 : 3.58, yB = rare ? 1.85 : 2.25;
  const lean = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - 0.15 * clamp((p.getY(i) - yB) / (yT - yB), 0, 1))); return g; };
  parts.push(P(lean(extrudeZ(cab, W * 0.93, 0.05)), dark));
  const roofY = yT + 0.04; parts.push(P(Gx.box, paint, 0, roofY, rare ? -0.25 : -0.22, rare ? 0.05 : 0.03, 0, 0, W * 0.8, 0.13, rare ? 1.5 : 2.15));
  for (const sd of [-1, 1]) {
    for (const [z, l, r] of rare ? [[0.95, 1.5, -0.8], [-1.7, 1.9, 0.52]] : [[1.17, 1.58, -0.52], [-0.25, 1.32, 0], [-1.62, 1.5, 0.6]]) parts.push(P(Gx.box, paint, sd * W * 0.432, (yB + yT) / 2, z, r, 0, sd * 0.155, 0.07, l, 0.12));
    parts.push(P(Gx.box, 0xb9bec5, sd * W * 0.468, yB + 0.06, 0.1, 0, 0, 0, 0.05, 0.05, rare ? 2.8 : 3.4));   // belt trim
    parts.push(P(Gx.box, 0x101216, sd * (W / 2 + 0.002), 1.5, 0.9, 0, 0, 0, 0.02, 1.35, 0.03), P(Gx.box, 0x101216, sd * (W / 2 + 0.002), 1.5, -0.55, 0, 0, 0, 0.02, 1.35, 0.03));   // door gaps
    parts.push(P(Gx.box, 0xc4c9cf, sd * (W / 2 + 0.02), 1.86, -0.32, 0, 0, 0, 0.05, 0.07, 0.3), P(Gx.box, paint, sd * (W / 2 + 0.16), yB + 0.18, 1.35, 0, -sd * 0.2, 0, 0.3, 0.2, 0.14), P(Gx.box, 0x1b1d21, sd * (W / 2 + 0.01), 0.66, 0, 0, 0, 0, 0.06, 0.2, 2.4));
    for (const z of [-wz, wz]) wheelParts(parts, sd * (W / 2 - 0.2), wr, z, wr, 0.42, rare ? 0xffd166 : 0xc4c9cf);
    glow.push(P(Gx.box, 0, sd * (W / 2 - 0.5), rare ? 1.3 : 1.66, L / 2 - 0.02, 0, 0, 0, 0.62, 0.22, 0.12)); parts.push(P(Gx.box, 0x8f959c, sd * (W / 2 - 0.5), rare ? 1.3 : 1.66, L / 2 - 0.06, 0, 0, 0, 0.74, 0.34, 0.12));
    parts.push(P(Gx.box, 0xc1121f, sd * (W / 2 - 0.42), rare ? 1.6 : 1.78, -L / 2 + 0.02, 0, 0, 0, 0.56, 0.3, 0.1), P(Gx.box, 0xff8c1a, sd * (W / 2 - 0.42), rare ? 1.4 : 1.56, -L / 2 + 0.02, 0, 0, 0, 0.56, 0.1, 0.1));
  }
  parts.push(P(Gx.box, 0x22252a, 0, 0.78, L / 2, 0, 0, 0, W * 0.94, 0.32, 0.2), P(Gx.box, 0x22252a, 0, 0.78, -L / 2, 0, 0, 0, W * 0.94, 0.32, 0.2), P(Gx.box, 0xf1f3f5, 0, 1.12, -L / 2 - 0.03, 0, 0, 0, 0.72, 0.3, 0.05));
  for (let i = 0; i < 4; i++) parts.push(P(Gx.box, 0x14161a, 0, 1.12 + i * 0.11, L / 2 + 0.0, 0, 0, 0, W * 0.42, 0.05, 0.08));   // grille
  if (rare) parts.push(P(Gx.box, 0x1d1d22, 0, 2.6, -3.0, 0.12, 0, 0, W * 0.92, 0.07, 0.6), P(Gx.box, 0x1d1d22, 0.9, 2.25, -3.0, 0, 0, 0, 0.08, 0.65, 0.12), P(Gx.box, 0x1d1d22, -0.9, 2.25, -3.0, 0, 0, 0, 0.08, 0.65, 0.12), P(Gx.box, 0x1d1d22, 0, 1.78, 1.9, 0.2, 0, 0, 0.5, 0.03, 2.2));
  else parts.push(cylP(6, 0x22252a, 0.015, 0.025, 0.7, 0.8, 3.95, -1.1, -0.4, 0, 0));
  return merge2(parts, glow);
}
function walkerGeo(shirt, pants, skin, hair) {   // person built facing +z; limbs animated separately
  return {
    body: merge([P(Gx.box, shirt, 0, 3.55, 0, 0, 0, 0, 1.15, 1.6, 0.6), P(Gx.ico1, skin, 0, 4.85, 0, 0, 0, 0, 0.42, 0.48, 0.42), P(Gx.ico1, hair, 0, 5.1, -0.06, 0, 0, 0, 0.45, 0.32, 0.45), P(Gx.box, pants, 0, 2.62, 0, 0, 0, 0, 1.1, 0.4, 0.6)], 0.05),
    leg: merge([P(Gx.box, pants, 0, -1.25, 0, 0, 0, 0, 0.42, 2.5, 0.45), P(Gx.box, 0x2b2b2b, 0, -2.5, 0.12, 0, 0, 0, 0.45, 0.22, 0.7)], 0.04),
    arm: merge([P(Gx.box, shirt, 0, -0.5, 0, 0, 0, 0, 0.3, 1.0, 0.32), P(Gx.box, skin, 0, -1.3, 0, 0, 0, 0, 0.26, 0.7, 0.28)], 0.04),
  };
}
const dogGeo = c => ({ body: merge([P(Gx.ico1, c, 0, 1.1, 0, 0, 0, 0, 0.42, 0.42, 0.8), P(Gx.ico1, c, 0, 1.6, 0.85, 0, 0, 0, 0.32, 0.32, 0.38), P(Gx.box, 0x2b2b2b, 0, 1.55, 1.25, 0, 0, 0, 0.14, 0.12, 0.1), P(Gx.cone4, c, 0.2, 1.95, 0.75, 0.3, 0, -0.3, 0.12, 0.3, 0.08), P(Gx.cone4, c, -0.2, 1.95, 0.75, 0.3, 0, 0.3, 0.12, 0.3, 0.08), P(Gx.cone4, c, 0, 1.45, -0.9, -1.0, 0, 0, 0.08, 0.5, 0.08), P(Gx.box, 0xd62828, 0, 1.45, 0.62, 0, 0, 0, 0.5, 0.1, 0.12)], 0.05), leg: merge([P(Gx.box, c, 0, -0.35, 0, 0, 0, 0, 0.16, 0.75, 0.18)]) });
const binGeo = s => merge([P(new THREE.BoxGeometry(1.8, 3.2, 1.8, 1, 3, 1), s ? 0x2a6fdb : 0x2f3e46, 0, 1.6, 0, 0, 0, 0, 1, 1, 1), P(Gx.box, s ? 0x2364c7 : 0x263238, 0, 3.25, -0.05, 0, 0, 0, 1.9, 0.14, 1.95), cylP(8, 0x1d1d22, 0.25, 0.25, 0.25, 0.8, 0.25, -0.8, 0, 0, Math.PI / 2), cylP(8, 0x1d1d22, 0.25, 0.25, 0.25, -0.8, 0.25, -0.8, 0, 0, Math.PI / 2)], 0.04);
const coneGeo = () => merge([P(Gx.box, 0xf77f00, 0, 0.06, 0, 0, 0, 0, 1, 0.12, 1), P(new THREE.ConeGeometry(0.4, 1.5, 8, 3), (c, x, y) => c.setHex(Math.abs(y - 0.15) < 0.15 || Math.abs(y + 0.3) < 0.1 ? WHITE : 0xf77f00), 0, 0.85, 0)]);
const sawhorseGeo = () => merge([P(new THREE.BoxGeometry(4.2, 0.5, 0.15, 8, 1, 1), (c, x) => c.setHex(Math.floor(x * 2 + 10) % 2 ? 0xf77f00 : WHITE), 0, 1.22, 0), ...[-1.8, 1.8].map(x => P(Gx.box, 0xe9ecef, x, 0.7, 0, 0.3, 0, 0, 0.14, 1.5, 0.14)), ...[-1.8, 1.8].map(x => P(Gx.box, 0xe9ecef, x, 0.7, 0, -0.3, 0, 0, 0.14, 1.5, 0.14))]);
const hydrantGeo = () => merge([P(Gx.cyl8, 0xd62828, 0, 0.75, 0, 0, 0, 0, 0.35, 1.5, 0.35), P(new THREE.SphereGeometry(0.36, 8, 3, 0, TAU, 0, Math.PI / 2), 0xd62828, 0, 1.5, 0), cylP(6, 0xc1121f, 0.14, 0.14, 1.1, 0, 1.1, 0, 0, 0, Math.PI / 2), P(Gx.box, 0xc1121f, 0, 0.08, 0, 0, 0, 0, 0.8, 0.16, 0.8)]);
const snowmanGeo = () => merge([P(Gx.ico1, 0xf8f9fa, 0, 0.9, 0, 0, 0, 0, 1.0), P(Gx.ico1, 0xf1f3f5, 0, 2.2, 0, 0, 0, 0, 0.72), P(Gx.ico1, 0xf8f9fa, 0, 3.2, 0, 0, 0, 0, 0.5), P(Gx.cone8, 0xf77f00, 0, 3.2, 0.65, Math.PI / 2, 0, 0, 0.08, 0.4, 0.08), P(Gx.cyl8, 0x1d1d22, 0, 3.75, 0, 0, 0, 0, 0.42, 0.5, 0.42), P(Gx.cyl8, 0x1d1d22, 0, 3.52, 0, 0, 0, 0, 0.62, 0.06, 0.62), new THREE.TorusGeometry(0.55, 0.12, 5, 12) && P(new THREE.TorusGeometry(0.55, 0.14, 5, 12), 0xd62828, 0, 2.75, 0, Math.PI / 2, 0, 0), ...[0, 1, 2].map(i => P(Gx.ico0, 0x1d1d22, 0, 2.5 - i * 0.35, 0.7, 0, 0, 0, 0.07)), cylP(4, 0x5c3b22, 0.04, 0.04, 1.5, 0.9, 2.5, 0, 0, 0, -1)]);
const sledGeo = () => merge([P(Gx.box, 0xd62828, 0, 0.35, 0, 0, 0, 0, 1.3, 0.1, 3), P(new THREE.TorusGeometry(0.4, 0.06, 4, 8, Math.PI), 0xd62828, 0, 0.75, 1.5, 0, Math.PI / 2, 0), ...[-0.55, 0.55].map(x => P(Gx.box, 0x6c757d, x, 0.12, 0, 0, 0, 0, 0.08, 0.15, 3.2))]);
const hoopGeo = () => merge([cylP(6, 0x2b2d31, 0.12, 0.12, 9, 0, 4.5, 0), P(Gx.box, WHITE, 0, 9, -0.8, 0, 0, 0, 3, 2, 0.12), P(Gx.box, 0xd62828, 0, 8.7, -0.75, 0, 0, 0, 1.1, 0.8, 0.13), P(new THREE.TorusGeometry(0.6, 0.05, 4, 10), 0xf77f00, 0, 8.2, -0.05, Math.PI / 2, 0, 0)]);
const bballGeo = () => merge([P(Gx.ico1, (c, x, y, z) => c.setHex(Math.abs(y - 0.4) < 0.04 || Math.abs(x) < 0.04 ? 0x2b2b2b : 0xf77f00), 0, 0.4, 0, 0, 0, 0, 0.4)]);
// ---------------------------------------------------------------- gateways between stages (span the whole track; no collision)
function gateArborGeo() {   // fields → backyard: picket fence with a long rose pergola over the track
  const parts = [], pick = (c, x, y) => c.setHex(WHITE);
  for (let x = -HALF - 22; x <= HALF + 22; x += 0.7) if (Math.abs(x) > HALF + 0.9) parts.push(P(Gx.box, pick, x, 1.6, 0, 0, 0, 0, 0.35, 3.2, 0.12), P(Gx.cone4, WHITE, x, 3.35, 0, 0, Math.PI / 4, 0, 0.25, 0.3, 0.09));
  parts.push(P(Gx.box, WHITE, -HALF - 15.5, 2.3, -0.1, 0, 0, 0, 14, 0.2, 0.08), P(Gx.box, WHITE, HALF + 15.5, 2.3, -0.1, 0, 0, 0, 14, 0.2, 0.08), P(Gx.box, WHITE, -HALF - 15.5, 0.9, -0.1, 0, 0, 0, 14, 0.2, 0.08), P(Gx.box, WHITE, HALF + 15.5, 0.9, -0.1, 0, 0, 0, 14, 0.2, 0.08));
  for (const z of [0, -3]) { for (const x of [-HALF - 0.8, HALF + 0.8]) parts.push(P(Gx.box, WHITE, x, 4, z, 0, 0, 0, 0.45, 8, 0.45)); }
  for (let z = 0.5; z >= -3.5; z -= 0.7) parts.push(P(Gx.box, WHITE, 0, 8.1, z, 0, 0, 0, HALF * 2 + 3.4, 0.25, 0.22));
  for (const x of [-HALF - 0.8, HALF + 0.8]) parts.push(P(Gx.box, WHITE, x, 7.7, -1.5, 0, 0, 0, 0.3, 0.4, 4.4));
  for (let i = 0; i < 70; i++) { const x = rand(-HALF - 1, HALF + 1), z = rand(-3.6, 0.6); parts.push(P(Gx.ico0, Math.random() < 0.6 ? leafCol(9) : (Math.random() < 0.5 ? 0xe5446d : 0xff8fab), x, 8.3 + rand(-0.2, 0.3), z, rand(0, 3), rand(0, 3), 0, rand(0.25, 0.45))); }
  for (const x of [-HALF - 0.8, HALF + 0.8]) for (let i = 0; i < 9; i++) parts.push(P(Gx.ico0, i % 3 ? leafCol(9) : 0xe5446d, x + rand(-0.4, 0.4), 0.8 + i * 0.85, rand(-3, 0.3), i, i, 0, rand(0.25, 0.4)));
  return merge(parts, 0.06);
}
function gateHouseGeo() {   // backyard → basement: back of the colonial with an open walk-out (dark doorway spans the track)
  const clap = (c, x, y) => c.setHex(Math.floor(y * 1.6) % 2 ? 0xf3f0e8 : 0xe6e2d8), parts = [];
  for (const s of [-1, 1]) parts.push(P(new THREE.BoxGeometry(30, 24, 12, 10, 12, 2), clap, s * (HALF + 1.2 + 15), 12, -6));
  parts.push(P(new THREE.BoxGeometry(HALF * 2 + 2.6, 14, 12, 6, 6, 2), clap, 0, 6.5 + 10, -6), P(Gx.box, 0x1c1612, 0, 4.7, -5.5, 0, 0, 0, HALF * 2 + 2.4, 9.4, 11));
  parts.push(P(Gx.box, WHITE, 0, 9.55, 0.1, 0, 0, 0, HALF * 2 + 3, 0.5, 0.3), P(Gx.box, WHITE, -HALF - 1.15, 4.7, 0.1, 0, 0, 0, 0.5, 9.4, 0.3), P(Gx.box, WHITE, HALF + 1.15, 4.7, 0.1, 0, 0, 0, 0.5, 9.4, 0.3));
  const rs = new THREE.Shape(); rs.moveTo(-8, 0); rs.lineTo(0, 7); rs.lineTo(8, 0); rs.lineTo(-8, 0);
  const roof = new THREE.ExtrudeGeometry(rs, { depth: 80, bevelEnabled: false }); roof.rotateY(Math.PI / 2); roof.translate(-40, 24, -6);
  parts.push(P(roof, 0x3d3f45));
  const glow = [];
  for (const x of [-26, -18, -10, 10, 18, 26]) for (const y of [8, 17]) { glow.push(P(Gx.box, 0, x, y, 0.06, 0, 0, 0, 2.4, 3.4, 0.05)); parts.push(P(Gx.box, WHITE, x, y, 0.04, 0, 0, 0, 2.8, 3.8, 0.04)); for (const s of [-1, 1]) parts.push(P(Gx.box, 0x1d1d22, x + s * 1.9, y, 0.06, 0, 0, 0, 0.9, 3.8, 0.06)); }
  for (const x of [-4, 4]) { glow.push(P(Gx.box, 0, x, 17.5, 0.06, 0, 0, 0, 2.4, 3.4, 0.05)); parts.push(P(Gx.box, WHITE, x, 17.5, 0.04, 0, 0, 0, 2.8, 3.8, 0.04)); }
  parts.push(P(Gx.box, 0x9a8f80, 0, 0.1, 3, 0, 0, 0, HALF * 2 + 4, 0.2, 6));
  return merge2(parts, glow);
}
function gateGarageGeo() {   // basement → neighbourhood: big roll-up door, open to daylight
  const parts = [], wall = (c, x, y, z) => jit(c, 0x9a9a94, 0x8e8e88, Math.round(x), Math.round(y), z);
  for (const s of [-1, 1]) parts.push(P(Gx.box, wall, s * (BW - 0.9), BH / 2, 0, 0, 0, 0, 2.2, BH, 0.6));
  parts.push(P(Gx.box, 0xe9ecef, 0, BH - 1.0, 0, 0, 0, 0, BW * 2, 2.0, 0.5));
  for (let i = 0; i < 4; i++) parts.push(P(Gx.box, 0xdfe3e6, 0, BH - 0.3 + i * 0.05, -0.6 - i * 1.6, 0, 0, 0, BW * 2 - 2, 0.08, 1.5));
  parts.push(P(Gx.box, 0x8a8f96, 0, 0.05, 0, 0, 0, 0, BW * 2, 0.1, 1.2));
  return merge2(parts, [P(Gx.box, 0, 0, BH / 2 - 1, -1.5, 0, 0, 0, BW * 2 - 2.2, BH - 2, 0.05)]);
}
function gateRanchGeo() {   // neighbourhood → fields: stone pillars, open ranch gates, "SAM'S HILL" arch
  const stone = (c, x, y, z) => jit(c, 0x8a8a82, 0x9e9a8e, Math.round(x * 2), Math.round(y * 2), Math.round(z * 2)), parts = [];
  for (const s of [-1, 1]) {
    parts.push(P(new THREE.BoxGeometry(1.8, 7, 1.8, 2, 6, 2), stone, s * (HALF + 1.6), 3.5, 0), P(Gx.cone4, 0x6e655a, s * (HALF + 1.6), 7.4, 0, 0, Math.PI / 4, 0, 1.5, 0.8, 1.5));
    const gate = []; for (let i = 0; i < 5; i++) gate.push(P(Gx.box, WOOD_L, 0, 0.8 + i * 0.75, 3.5, 0, 0, 0, 0.18, 0.22, 7)); gate.push(P(Gx.box, WOOD, 0, 2.3, 3.5, 0.5, 0, 0, 0.2, 0.25, 7.6), P(Gx.box, WOOD, 0, 2.3, 7, 0, 0, 0, 0.25, 4, 0.25));
    const gg = merge(gate); gg.rotateY(s * 0.25); gg.translate(s * (HALF + 0.7), 0, 0.6); parts.push(gg);
    for (let x = HALF + 2.6; x < HALF + 40; x += 6) parts.push(P(Gx.box, 0x7a6a58, s * x, 0.9, 0, 0, 0, 0, 0.25, 1.8, 0.25), P(Gx.box, 0x9a8a72, s * (x + 3), 0.7, 0, 0, 0, 0, 6.2, 0.18, 0.16), P(Gx.box, 0x9a8a72, s * (x + 3), 1.4, 0, 0, 0, 0, 6.2, 0.18, 0.16));
  }
  parts.push(P(Gx.box, WOOD, 0, 9.2, 0, 0, 0, 0, HALF * 2 + 6, 0.6, 0.6));
  return mergeKeep(parts);
}
// ---------------------------------------------------------------- more props (fields, backyard, basement, neighbourhood)
function cowGeo() {   // built facing +z; legs animated separately
  const spots = [[0.7, 2.5, 0.7, 0.62], [-0.75, 2.2, -0.4, 0.66], [0.2, 2.85, -1.1, 0.6], [0.75, 2.0, -1.2, 0.45], [-0.6, 2.7, 1.0, 0.42], [0.3, 2.9, 2.0, 0.3]];
  const hide = (c, x, y, z) => c.setHex(spots.some(q => Math.hypot(x - q[0], y - q[1], z - q[2]) < q[3] * (0.85 + 0.3 * hash3(Math.round(z * 3), Math.round(y * 3), 2))) ? 0x2d2a2a : 0xf3eee3);
  const I2 = new THREE.IcosahedronGeometry(1, 2), barrel = new THREE.CapsuleGeometry(0.72, 1.55, 6, 14);
  barrel.rotateX(Math.PI / 2); { const p = barrel.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0.42) p.setY(i, 0.42 + (p.getY(i) - 0.42) * 0.45); if (p.getY(i) < -0.4) p.setY(i, p.getY(i) * (1.06 + 0.06 * Math.cos(p.getZ(i)))); } }
  const parts = [P(barrel, hide, 0, 2.2, 0), P(I2, hide, 0, 2.28, -0.95, 0, 0, 0, 0.7, 0.58, 0.55), P(I2, hide, 0, 2.2, 0.95, 0, 0, 0, 0.66, 0.66, 0.5), P(new THREE.CylinderGeometry(0.32, 0.5, 0.95, 10), hide, 0, 2.55, 1.4, 0.95, 0, 0),
    P(I2, hide, 0, 2.78, 1.8, 0.35, 0, 0, 0.36, 0.4, 0.46), P(I2, hide, 0, 2.55, 2.12, 0.35, 0, 0, 0.27, 0.26, 0.34), P(I2, 0xe8a7a8, 0, 2.42, 2.36, 0.2, 0, 0, 0.29, 0.21, 0.19),
    P(I2, 0xe8a7a8, 0, 1.5, -0.62, 0, 0, 0, 0.36, 0.24, 0.34), cylP(6, 0xf3eee3, 0.035, 0.05, 1.15, 0, 2.05, -1.55, 0.18, 0, 0), P(TUFT, 0x2d2a2a, 0, 1.42, -1.66, 0, 0, 0, 0.1, 0.2, 0.1),
    P(new THREE.TorusGeometry(0.42, 0.04, 5, 14), 0xb3362b, 0, 2.42, 1.42, 0.6, 0, 0), P(Gx.cyl8, 0xf0c040, 0, 1.92, 1.66, 0, 0, 0, 0.11, 0.2, 0.11), P(Gx.ico0, 0x8a6a1a, 0, 1.8, 1.66, 0, 0, 0, 0.05), P(TUFT, 0xf3eee3, 0, 3.1, 1.72, 0, 0, 0, 0.16, 0.12, 0.16)];
  for (const s of [-1, 1]) parts.push(P(Gx.cone8, 0xe9e2cf, s * 0.3, 3.18, 1.66, 0, 0, -s * 0.75, 0.055, 0.34, 0.055), P(I2, 0x2d2a2a, s * 0.48, 2.95, 1.62, 0, 0, -s * 0.35, 0.24, 0.08, 0.14), P(I2, 0xe8a7a8, s * 0.47, 2.93, 1.67, 0, 0, -s * 0.35, 0.17, 0.05, 0.1),
    P(I2, 0x17171a, s * 0.28, 2.82, 2.02, 0, 0, 0, 0.055, 0.075, 0.06), P(Gx.ico0, 0xffffff, s * 0.31, 2.86, 2.07, 0, 0, 0, 0.018), P(Gx.ico0, 0x9c5a5c, s * 0.1, 2.45, 2.53, 0, 0, 0, 0.045, 0.035, 0.03));
  for (let i = 0; i < 4; i++) parts.push(cylP(5, 0xd98e90, 0.03, 0.04, 0.16, (i % 2 ? 1 : -1) * 0.13, 1.25, -0.62 + (i < 2 ? 0.13 : -0.13)));
  return {
    body: merge(parts, 0.03),
    leg: merge([P(new THREE.CylinderGeometry(0.25, 0.15, 0.85, 9), 0xf3eee3, 0, -0.35, 0), P(I2, 0xe9e3d6, 0, -0.78, 0.01, 0, 0, 0, 0.155), P(new THREE.CylinderGeometry(0.12, 0.13, 0.62, 9), 0xf3eee3, 0, -1.1, 0), P(new THREE.CylinderGeometry(0.15, 0.18, 0.17, 9), 0x2b2626, 0, -1.45, 0.02)], 0.03),
  };
}
function tractorGeo() {
  const red = 0xc1121f, blk = 0x1f2024, parts = [];
  parts.push(P(extrudeZ([[-2.2, 1.5], [-2.2, 2.45], [-1.9, 2.68], [1.0, 2.72], [1.0, 1.45]], 1.5, 0.09), red), P(Gx.box, blk, 0, 1.35, 0.6, 0, 0, 0, 1.1, 0.5, 3.4));
  for (let i = 0; i < 6; i++) parts.push(P(Gx.box, 0x34373d, 0, 1.66 + i * 0.14, 2.26, 0, 0, 0, 1.05, 0.06, 0.06)); parts.push(P(Gx.box, 0xb9bec5, 0, 2.02, 2.24, 0, 0, 0, 1.2, 0.95, 0.04));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) parts.push(P(Gx.box, blk, s * 0.76, 2.2, 1.6 - i * 0.24, 0, 0, 0, 0.03, 0.4, 0.1));   // bonnet louvres
    parts.push(P(new THREE.CylinderGeometry(1.58, 1.58, 0.92, 12, 1, true, -0.3, 2.1), red, s * 1.45, 1.35, -1.5, 0, 0, Math.PI / 2), P(Gx.cyl8, 0xfff0c0, s * 0.62, 2.35, 2.25, Math.PI / 2, 0, 0, 0.14, 0.12, 0.14));
    wheelParts(parts, s * 1.45, 1.35, -1.5, 1.35, 0.72, 0xf0b429, blk, 7); wheelParts(parts, s * 1.0, 0.75, 1.6, 0.75, 0.46, 0xf0b429, blk, 6);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; parts.push(P(Gx.box, 0x17181b, s * 1.45 + (i % 2 ? 0.17 : -0.17), 1.35 + Math.sin(a) * 1.35, -1.5 + Math.cos(a) * 1.35, -a, 0, 0, 0.4, 0.17, 0.1)); }   // lugs
  }
  parts.push(P(Gx.box, blk, 0, 2.35, -1.4, 0, 0, 0, 2.0, 0.22, 1.7), P(Gx.box, 0x2b2d31, 0, 3.0, -1.6, 0, 0, 0, 1.05, 0.2, 0.95), P(Gx.box, 0x2b2d31, 0, 3.4, -2.05, 0.15, 0, 0, 1.05, 0.75, 0.16), cylP(8, 0x5a5e66, 0.12, 0.16, 0.5, 0, 2.7, -1.6));
  parts.push(cylP(8, 0x8f959c, 0.075, 0.075, 1.5, 0.42, 3.35, 1.1), cylP(8, 0x5a5e66, 0.13, 0.13, 0.6, 0.42, 3.15, 1.1), cylP(6, 0x3a3d43, 0.04, 0.04, 1.0, 0, 2.95, -0.55, 0.5, 0, 0), P(new THREE.TorusGeometry(0.34, 0.04, 6, 18), blk, 0, 3.35, -0.8, Math.PI / 2 + 0.5, 0, 0), P(Gx.box, blk, 0, 3.35, -0.8, 0.5, 0, 0, 0.64, 0.04, 0.06));
  return merge(parts, 0.03);
}
const scarecrowGeo = () => merge([P(Gx.box, 0x7a5a3a, 0, 1.6, 0, 0, 0, 0, 0.16, 3.2, 0.16), P(Gx.box, 0x7a5a3a, 0, 2.6, 0, 0, 0, 0, 2.6, 0.14, 0.14), P(Gx.box, 0x2a6fdb, 0, 2.45, 0, 0, 0, 0, 0.9, 1.0, 0.4), P(Gx.box, 0xd62828, 0, 2.55, 0, 0, 0, 0, 2.2, 0.32, 0.38),
  P(Gx.ico1, 0xe9c46a, 0, 3.35, 0, 0, 0, 0, 0.36), P(Gx.cyl8, 0x8b5a2b, 0, 3.72, 0, 0, 0, 0, 0.75, 0.06, 0.75), P(Gx.cyl8, 0x8b5a2b, 0, 3.85, 0, 0, 0, 0, 0.38, 0.28, 0.38), P(Gx.box, 0x1d1d22, 0.12, 3.4, 0.33, 0, 0, 0, 0.07, 0.07, 0.03), P(Gx.box, 0x1d1d22, -0.12, 3.4, 0.33, 0, 0, 0, 0.07, 0.07, 0.03),
  ...[-1.15, 1.15].map(x => P(Gx.cone4, 0xe9c46a, x, 2.55, 0, 0, 0, Math.sign(x) * Math.PI / 2, 0.15, 0.3, 0.15))], 0.05);
const troughGeo = () => merge([P(new THREE.BoxGeometry(1.4, 0.9, 3.4, 1, 1, 3), (c, x, y) => c.setHex(y > 0.85 ? 0xaab2bb : 0x8d99ae), 0, 0.6, 0), P(Gx.box, 0x5fb0d8, 0, 1.0, 0, 0, 0, 0, 1.2, 0.04, 3.2), ...[-1.3, 1.3].map(z => P(Gx.box, 0x6c757d, 0, 0.1, z, 0, 0, 0, 1.6, 0.2, 0.2))]);
function wagonGeo() {   // hay wagon: drive ramp up the back of the bales
  const parts = [P(Gx.box, WOOD, 0, 1.3, 0, 0, 0, 0, 2.6, 0.2, 6), ...[-1.25, 1.25].map(x => P(Gx.box, WOOD_D, x, 1.75, 0, 0, 0, 0, 0.1, 0.7, 6))];
  for (const s of [-1, 1]) for (const z of [-2.2, 2.2]) parts.push(cylP(10, 0x3a2a1a, 0.65, 0.65, 0.2, s * 1.35, 0.65, z, 0, 0, Math.PI / 2), cylP(6, 0xc1121f, 0.18, 0.18, 0.22, s * 1.35, 0.65, z, 0, 0, Math.PI / 2));
  for (let i = 0; i < 3; i++) for (const x of [-0.62, 0.62]) parts.push(P(new THREE.BoxGeometry(1.2, 0.9, 1.9, 2, 2, 2), (c, xx, y, z) => jit(c, 0xe9c46a, 0xd9b45a, Math.round(xx * 4), Math.round(y * 4), Math.round(z * 4)), x, 1.85, -1.95 + i * 1.95));
  parts.push(P(new THREE.BoxGeometry(2.4, 0.9, 1.9, 2, 2, 2), (c, xx, y, z) => jit(c, 0xe9c46a, 0xd9b45a, Math.round(xx * 4), Math.round(y * 4), Math.round(z * 4)), 0, 2.75, -1.0));
  parts.push(P(Gx.box, WOOD_L, 0, 0.75, 3.9, -0.55, 0, 0, 2.2, 0.12, 2.0));
  return merge(parts, 0.05);
}
const trampolineGeo = () => merge([P(new THREE.CylinderGeometry(2.4, 2.4, 0.06, 16), 0x1d1d22, 0, 1.55, 0), P(new THREE.TorusGeometry(2.45, 0.18, 4, 18), 0x2a9d8f, 0, 1.58, 0, Math.PI / 2, 0, 0),
  ...[0, 1, 2, 3, 4, 5].map(i => cylP(5, 0x8d99ae, 0.06, 0.06, 1.6, Math.cos(i * 1.05) * 2.3, 0.78, Math.sin(i * 1.05) * 2.3)), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => cylP(4, 0x8d99ae, 0.03, 0.03, 2.6, Math.cos(i * 0.785) * 2.45, 2.9, Math.sin(i * 0.785) * 2.45))], 0.03);
const mowerGeo = () => merge([P(Gx.box, 0xd62828, 0, 0.55, 0, 0, 0, 0, 1.3, 0.6, 1.5), P(Gx.cyl8, 0x2b2d31, 0, 0.95, -0.1, 0, 0, 0, 0.5, 0.35, 0.5), P(Gx.box, 0x6c757d, 0, 0.3, 0, 0, 0, 0, 1.4, 0.2, 1.6),
  ...[-0.6, 0.6].flatMap(x => [cylP(8, 0x1d1d22, 0.24, 0.24, 0.16, x, 0.24, 0.55, 0, 0, Math.PI / 2), cylP(8, 0x1d1d22, 0.24, 0.24, 0.16, x, 0.24, -0.55, 0, 0, Math.PI / 2)]),
  ...[-0.4, 0.4].map(x => cylP(5, 0x8d99ae, 0.04, 0.04, 2.0, x, 1.45, 1.35, 0.75, 0, 0)), cylP(5, 0x1d1d22, 0.06, 0.06, 0.9, 0, 2.2, 2.05, 0, 0, Math.PI / 2), P(Gx.box, 0x5b8f3c, 0, 0.6, -1.1, 0, 0, 0, 0.9, 0.8, 0.7)]);
function gardenBedGeo() {
  const parts = [P(Gx.box, WOOD_L, 0, 0.6, 0, 0, 0, 0, 2.4, 1.2, 4.6), P(Gx.box, 0x4a3324, 0, 1.18, 0, 0, 0, 0, 2.1, 0.06, 4.3)];
  for (let i = 0; i < 6; i++) parts.push(P(Gx.ico0, leafCol(9), (i % 2 - 0.5) * 1.0, 1.45, -1.7 + i * 0.68, i, i, 0, 0.42, 0.35, 0.42), P(Gx.ico0, i % 3 ? 0xd62828 : 0xffb703, (i % 2 - 0.5) * 1.0 + 0.2, 1.55, -1.6 + i * 0.68, 0, 0, 0, 0.12));
  return merge(parts, 0.05);
}
const birdbathGeo = () => merge([P(Gx.cyl8, 0xb9b5ac, 0, 0.1, 0, 0, 0, 0, 0.9, 0.2, 0.9), cylP(8, 0xb9b5ac, 0.18, 0.26, 2.0, 0, 1.1, 0), P(new THREE.CylinderGeometry(0.95, 0.4, 0.4, 10), 0xc8c3b8, 0, 2.25, 0), P(Gx.cyl10, 0x8ecae6, 0, 2.42, 0, 0, 0, 0, 0.82, 0.04, 0.82), P(Gx.ico0, 0x3a6ea5, 0.3, 2.62, 0.1, 0, 0, 0, 0.16, 0.12, 0.22)]);
function hammockGeo() {
  const parts = [...[-2.6, 2.6].map(x => P(Gx.box, WOOD, x, 1.9, 0, 0, 0, 0, 0.3, 3.8, 0.3))];
  for (let i = 0; i < 12; i++) { const t = i / 11, x = -2.2 + t * 4.4, y = 2.6 - Math.sin(t * Math.PI) * 1.25; parts.push(P(Gx.box, i % 2 ? 0xe76f51 : 0xf4a261, x, y, 0, 0, 0, -Math.cos(t * Math.PI) * 0.45, 0.44, 0.08, 1.4)); }
  for (const x of [-2.4, 2.4]) parts.push(cylP(4, 0xd9c49a, 0.03, 0.03, 0.9, x, 3.0, 0, 0, 0, Math.sign(x) * 0.9));
  return merge(parts, 0.04);
}
function bikeGeo(col) {
  const parts = [];
  for (const z of [-0.85, 0.85]) parts.push(P(new THREE.TorusGeometry(0.55, 0.06, 4, 14), 0x1d1d22, 0, 0.58, z, 0, Math.PI / 2, 0));
  parts.push(P(Gx.box, col, 0, 0.9, 0, 0.5, 0, 0, 0.08, 0.08, 1.5), P(Gx.box, col, 0, 0.85, -0.35, -0.9, 0, 0, 0.08, 0.08, 0.9), P(Gx.box, 0x1d1d22, 0, 1.4, 0.55, 0, 0, 0, 0.25, 0.08, 0.45), P(Gx.box, 0x6c757d, 0, 1.45, -0.85, 0, 0, 0, 0.9, 0.06, 0.06), cylP(4, col, 0.04, 0.04, 0.9, 0, 1.0, -0.8, 0.3, 0, 0));
  const g = merge(parts, 0.02); g.rotateZ(1.35); g.translate(0.5, 0.06, 0); return g;   // lying on its side
}
function pingpongGeo() {
  const parts = [P(new THREE.BoxGeometry(5, 0.14, 9, 4, 1, 8), (c, x, y, z) => c.setHex(Math.abs(x) < 0.05 || Math.abs(Math.abs(x) - 2.44) < 0.06 || Math.abs(Math.abs(z) - 4.44) < 0.06 ? 0xffffff : 0x1f5f8b), 0, 2.5, 0), P(Gx.box, 0x1d1d22, 0, 2.8, 0, 0, 0, 0, 5.4, 0.5, 0.06)];
  for (const x of [-2.1, 2.1]) for (const z of [-3.8, 3.8]) parts.push(P(Gx.box, 0x6c757d, x, 1.2, z, 0, 0, 0, 0.16, 2.4, 0.16));
  parts.push(P(Gx.ico0, 0xf77f00, 0.8, 2.65, 2, 0, 0, 0, 0.07), P(Gx.box, 0xd62828, -1.2, 2.6, -2.5, 0, 0.4, 0, 0.5, 0.06, 0.8));
  return merge(parts, 0.03);
}
const roombaGeo = () => merge([P(new THREE.CylinderGeometry(0.62, 0.65, 0.28, 16), 0x2b2d31, 0, 0.16, 0), P(Gx.cyl10, 0x6c757d, 0, 0.31, 0, 0, 0, 0, 0.5, 0.03, 0.5), P(Gx.cyl10, 0x52b788, 0.0, 0.33, -0.35, 0, 0, 0, 0.1, 0.02, 0.1)]);
const treadmillGeo = () => merge([P(new THREE.BoxGeometry(2.0, 0.5, 6, 1, 1, 6), (c, x, y) => c.setHex(y > 0.2 ? 0x2b2d31 : 0x495057), 0, 0.3, 0), ...[-0.95, 0.95].map(x => P(Gx.box, 0x8d99ae, x, 2.1, -2.5, 0, 0, 0, 0.12, 3.6, 0.12)), P(Gx.box, 0x8d99ae, 0, 3.8, -2.5, 0, 0, 0, 2.0, 0.12, 0.3), P(Gx.box, 0x1d1d22, 0, 4.1, -2.45, -0.5, 0, 0, 1.5, 0.7, 0.12), P(Gx.box, 0x52b788, 0, 4.12, -2.38, -0.5, 0, 0, 1.1, 0.4, 0.04)]);
const dehumidGeo = () => merge([P(new THREE.BoxGeometry(1.2, 2.0, 0.9, 1, 3, 1), (c, x, y) => c.setHex(y > 0.9 ? 0xe9ecef : 0xdee2e6), 0, 1.0, 0), P(Gx.box, 0x6c757d, 0, 1.6, 0.46, 0, 0, 0, 0.9, 0.5, 0.02), P(Gx.box, 0x5bc0eb, 0.35, 1.95, 0.46, 0, 0, 0, 0.15, 0.1, 0.02), ...[-0.45, 0.45].map(x => cylP(6, 0x1d1d22, 0.08, 0.08, 0.1, x, 0.06, 0.35, 0, 0, Math.PI / 2))]);
const toolchestGeo = () => merge([P(new THREE.BoxGeometry(2.4, 3.6, 1.5, 1, 6, 1), (c, x, y) => c.setHex(Math.floor(y * 1.7) % 2 ? 0xc1121f : 0xa4161a), 0, 1.85, 0), ...[0, 1, 2, 3, 4, 5].map(i => P(Gx.box, 0xced4da, 0, 0.5 + i * 0.6, 0.77, 0, 0, 0, 1.6, 0.06, 0.04)), ...[-1, 1].flatMap(x => [cylP(6, 0x1d1d22, 0.1, 0.1, 0.12, x, 0.1, 0.5, 0, 0, Math.PI / 2), cylP(6, 0x1d1d22, 0.1, 0.1, 0.12, x, 0.1, -0.5, 0, 0, Math.PI / 2)]), P(Gx.box, 0x6c757d, -0.6, 3.75, 0, 0, 0.3, 0, 0.9, 0.2, 0.3)]);
function boxTruckGeo() {
  const parts = [], glow = [], W1 = 0xeef0f2;
  parts.push(P(new THREE.BoxGeometry(3.3, 4.4, 8.9, 1, 1, 1), W1, 0, 3.1, -1.6));
  for (const y of [0.92, 5.28]) for (const s of [-1, 1]) parts.push(P(Gx.box, 0xb9bec5, s * 1.66, y, -1.6, 0, 0, 0, 0.12, 0.16, 9.02)); for (const s of [-1, 1]) for (const z of [-6.06, 2.86]) parts.push(P(Gx.box, 0xb9bec5, s * 1.66, 3.1, z, 0, 0, 0, 0.12, 4.4, 0.14));
  for (const s of [-1, 1]) { parts.push(P(Gx.box, 0x2a6fdb, s * 1.665, 3.0, -1.6, 0, 0, 0, 0.05, 0.7, 8.7), P(Gx.box, 0xffb703, s * 1.668, 2.5, -1.6, 0, 0, 0, 0.05, 0.16, 8.7)); for (let i = 0; i < 11; i++) parts.push(P(Gx.box, 0xdfe3e7, s * 1.655, 3.1, -5.8 + i * 0.84, 0, 0, 0, 0.05, 4.2, 0.05)); }
  for (let i = 0; i < 8; i++) parts.push(P(Gx.box, i % 2 ? 0xdde1e5 : 0xcfd4d9, 0, 1.25 + i * 0.52, -6.07, 0, 0, 0, 2.9, 0.48, 0.06)); parts.push(P(Gx.box, 0x5a5e66, 0, 1.35, -6.13, 0, 0, 0, 0.7, 0.1, 0.06));   // roll-up door
  parts.push(P(extrudeZ([[-5.38, 0.75], [-5.4, 2.1], [-5.05, 2.35], [-4.6, 3.5], [-2.95, 3.5], [-2.95, 0.75]], 3.1, 0.09), W1), P(Gx.box, 0x15191f, 0, 2.95, 4.86, -0.37, 0, 0, 2.7, 1.12, 0.06));
  for (const s of [-1, 1]) {
    parts.push(P(Gx.box, 0x15191f, s * 1.56, 2.85, 4.0, 0, 0, 0, 0.04, 0.85, 1.05), P(Gx.box, 0x9aa0a7, s * 1.57, 1.95, 3.6, 0, 0, 0, 0.06, 0.07, 0.3), P(Gx.box, 0x22252a, s * 1.8, 2.75, 4.65, 0, 0, 0, 0.14, 0.7, 0.3), P(Gx.box, 0x101216, s * 1.555, 2.0, 3.35, 0, 0, 0, 0.02, 2.4, 0.03));
    for (const z of [-4.5, -2.9, 4.05]) wheelParts(parts, s * 1.4, 0.7, z, 0.7, 0.46);
    glow.push(P(Gx.box, 0, s * 1.15, 1.45, 5.42, 0, 0, 0, 0.55, 0.3, 0.1)); parts.push(P(Gx.box, 0xc1121f, s * 1.4, 1.0, -6.1, 0, 0, 0, 0.4, 0.22, 0.08));
  }
  parts.push(P(Gx.box, 0x22252a, 0, 0.8, 5.42, 0, 0, 0, 3.15, 0.42, 0.22), P(Gx.box, 0x22252a, 0, 0.62, -1.4, 0, 0, 0, 1.3, 0.5, 9.2), P(Gx.box, 0x22252a, 0, 0.72, -6.15, 0, 0, 0, 3.0, 0.2, 0.3)); for (let i = 0; i < 4; i++) parts.push(P(Gx.box, 0x14161a, 0, 1.25 + i * 0.16, 5.42, 0, 0, 0, 1.4, 0.07, 0.08));
  return merge2(parts, glow);
}
const kiddiePoolGeo = () => merge([P(new THREE.TorusGeometry(1.45, 0.32, 6, 16), (c, x, y, z) => c.setHex(Math.floor((Math.atan2(z, x) + 4) * 2) % 2 ? 0x5bc0eb : 0xffd166), 0, 0.32, 0, Math.PI / 2, 0, 0), P(Gx.cyl10, 0x8ecae6, 0, 0.18, 0, 0, 0, 0, 1.45, 0.1, 1.45), P(Gx.ico1, 0xffd166, 0.5, 0.42, 0.3, 0, 0, 0, 0.22), P(Gx.ico0, 0xf77f00, 0.72, 0.5, 0.3, 0, 0, 0, 0.08)]);
const recycleGeo = () => merge([P(new THREE.BoxGeometry(1.6, 1.0, 1.1, 1, 1, 1), 0x2a9d8f, 0, 0.5, 0), P(Gx.box, 0x6c757d, -0.25, 1.1, 0, 0, 0.2, 0.2, 0.5, 0.35, 0.3), P(Gx.box, 0x8ecae6, 0.35, 1.05, 0.1, 0.4, 0, 0, 0.25, 0.4, 0.25), P(Gx.cyl8, 0xd62828, 0.1, 1.08, -0.2, 0, 0, Math.PI / 2, 0.14, 0.3, 0.14)]);
const snowFortGeo = () => { const parts = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) parts.push(P(Gx.box, (c, x, y, z) => jit(c, 0xf8f9fa, 0xe9ecef, Math.round(x * 2), Math.round(y * 2), z), -2.2 + i * 0.85 + r * 0.42, 0.4 + r * 0.75, 0, 0, hash3(i, r, 1) * 0.2, 0, 0.82, 0.72, 0.9)); parts.push(P(Gx.box, 0xd62828, 0, 2.6, 0, 0, 0, 0, 0.05, 0.6, 0.05), P(Gx.box, 0x2a6fdb, 0.25, 2.75, 0, 0, 0, 0, 0.5, 0.3, 0.02)); return merge(parts, 0.05); };

// ---------------- backyard extras: zero-turn mower, volleyball, cornhole, patio furniture ----------------
// zero-turn riding mower, black & red (generic — no brand marks). Front (casters, deck) faces +z, toward Sam.
function zeroTurnGeo() {
  const RED = 0xc8102e, RED_D = 0x9c0c22, BLK = 0x16171a, GRY = 0x3a3d42, STEEL = 0x8d939b;
  const tire = (c, x, y, z) => c.setHex(Math.abs(Math.sin(Math.atan2(y - 0.68, z + 1.15) * 9)) > 0.75 ? 0x0c0c0e : 0x1d1e22);
  const parts = [];
  // cutting deck: wide, low, dark steel with a red trim lip and discharge chute on the right
  parts.push(P(new THREE.CylinderGeometry(1.0, 1.05, 0.42, 12), GRY, -0.72, 0.5, 0.55, 0, 0, 0, 1, 1, 1.05), P(new THREE.CylinderGeometry(1.0, 1.05, 0.42, 12), GRY, 0.72, 0.5, 0.55, 0, 0, 0, 1, 1, 1.05));
  parts.push(P(Gx.box, GRY, 0, 0.5, 0.55, 0, 0, 0, 1.5, 0.42, 2.05), P(Gx.box, RED, 0, 0.74, 0.55, 0, 0, 0, 3.4, 0.06, 0.5));
  parts.push(P(Gx.box, BLK, 1.85, 0.42, 0.45, 0, 0, -0.25, 0.55, 0.22, 0.85));
  // frame rails + footplate up front, front caster forks & wheels
  parts.push(P(Gx.box, BLK, -0.62, 0.95, 0.4, 0, 0, 0, 0.16, 0.16, 3.4), P(Gx.box, BLK, 0.62, 0.95, 0.4, 0, 0, 0, 0.16, 0.16, 3.4));
  parts.push(P(Gx.box, BLK, 0, 1.08, 1.45, -0.12, 0, 0, 1.5, 0.1, 1.15), P(Gx.box, RED, 0, 1.0, 2.1, 0, 0, 0, 1.55, 0.3, 0.18));
  for (const x of [-1.18, 1.18]) {
    parts.push(P(Gx.box, BLK, x, 1.05, 1.95, 0, 0, 0, 0.5, 0.12, 0.22), cylP(6, STEEL, 0.06, 0.06, 0.7, x, 0.75, 2.0));
    parts.push(cylP(10, 0x1d1e22, 0.34, 0.34, 0.3, x, 0.34, 2.05, 0, 0, Math.PI / 2), cylP(8, STEEL, 0.14, 0.14, 0.32, x, 0.34, 2.05, 0, 0, Math.PI / 2));
  }
  // big rear drive tyres with black rims
  for (const x of [-1.28, 1.28]) {
    parts.push(P(new THREE.CylinderGeometry(0.68, 0.68, 0.62, 14, 1), tire, x, 0.68, -1.15, 0, 0, Math.PI / 2));
    parts.push(cylP(10, BLK, 0.36, 0.36, 0.64, x, 0.68, -1.15, 0, 0, Math.PI / 2), cylP(6, STEEL, 0.1, 0.1, 0.66, x, 0.68, -1.15, 0, 0, Math.PI / 2));
    // red fenders arching over the tyres
    for (let i = 0; i < 5; i++) { const a = -0.25 + i / 4 * (Math.PI * 0.75), r = 0.82; parts.push(P(Gx.box, i % 2 ? RED : RED_D, x, 0.68 + Math.sin(a + 0.6) * r, -1.15 + Math.cos(a + 0.6) * r, a + 0.6 - Math.PI / 2, 0, 0, 0.7, 0.07, 0.62)); }
  }
  // red body tub under the seat, black seat pan, high-back black seat with a red stripe
  parts.push(P(Gx.box, RED, 0, 1.4, -0.65, 0, 0, 0, 1.95, 0.55, 1.6), P(Gx.box, RED_D, 0, 1.12, -0.65, 0, 0, 0, 2.05, 0.08, 1.7));
  parts.push(P(Gx.box, BLK, 0, 1.82, -0.6, 0, 0, 0, 1.3, 0.3, 1.2), P(Gx.box, 0x232428, 0, 2.0, -0.55, 0, 0, 0, 1.15, 0.08, 1.0));
  parts.push(P(Gx.box, BLK, 0, 2.55, -1.22, -0.18, 0, 0, 1.25, 1.3, 0.28), P(Gx.box, RED, 0, 2.6, -1.08, -0.18, 0, 0, 0.16, 1.0, 0.04));
  for (const x of [-0.72, 0.72]) parts.push(P(Gx.box, BLK, x, 2.2, -0.65, 0, 0, 0, 0.12, 0.12, 1.0), P(Gx.box, BLK, x, 2.0, -0.2, 0, 0, 0, 0.1, 0.35, 0.1));   // armrests
  // twin lap-bar steering levers: up from the sides, then inward with black grips
  for (const sx of [-1, 1]) {
    parts.push(cylP(6, STEEL, 0.05, 0.05, 1.2, sx * 0.98, 2.05, 0.05, 0.25, 0, 0));
    parts.push(cylP(6, STEEL, 0.05, 0.05, 0.6, sx * 0.72, 2.62, 0.2, 0, 0, Math.PI / 2), cylP(6, BLK, 0.08, 0.08, 0.38, sx * 0.55, 2.62, 0.2, 0, 0, Math.PI / 2));
  }
  // engine behind the seat: black block, red shroud, air filter, muffler
  parts.push(P(Gx.box, BLK, 0, 1.75, -2.05, 0, 0, 0, 1.5, 1.0, 1.0), P(Gx.box, RED, 0, 2.38, -2.05, 0, 0, 0, 1.3, 0.3, 0.9));
  parts.push(cylP(8, BLK, 0.25, 0.25, 0.2, 0.35, 2.62, -2.05), cylP(6, STEEL, 0.12, 0.12, 0.7, -0.55, 1.6, -2.65, 0, 0, Math.PI / 2));
  parts.push(P(Gx.box, BLK, 0, 1.05, -2.45, 0, 0, 0, 2.1, 0.2, 0.3));   // rear bumper
  parts.push(P(Gx.box, GRY, 0.6, 1.62, -0.05, 0, 0, 0, 0.35, 0.05, 0.3), P(Gx.box, RED, -0.6, 1.62, -0.05, 0, 0, 0, 0.3, 0.05, 0.25));   // console: throttle / deck lift
  return merge(parts, 0.015);
}
// volleyball net across the middle three lanes (posts at ±4.1); net bottom 1.2, tape top 3.6
function volleyNetGeo() {
  const parts = [];
  for (const x of [-4.1, 4.1]) parts.push(cylP(8, 0xd9d9d9, 0.12, 0.14, 4.2, x, 2.1, 0), P(Gx.cyl8, 0x3a3d42, x, 0.06, 0, 0, 0, 0, 0.35, 0.12, 0.35), cylP(4, 0xc9c3b6, 0.015, 0.015, 3.6, x + Math.sign(x) * 1.1, 2.0, 0, 0, 0, Math.sign(x) * 0.33));
  parts.push(P(Gx.box, 0xffffff, 0, 3.52, 0, 0, 0, 0, 8.1, 0.16, 0.05), P(Gx.box, 0xffffff, 0, 1.19, 0, 0, 0, 0, 8.1, 0.06, 0.04));
  for (let i = 0; i <= 26; i++) parts.push(P(Gx.box, 0x26282c, -4.0 + i * 0.308, 2.36, 0, 0, 0, 0, 0.025, 2.3, 0.025));
  for (let j = 0; j < 7; j++) parts.push(P(Gx.box, 0x26282c, 0, 1.45 + j * 0.31, 0, 0, 0, 0, 8.0, 0.025, 0.025));
  return merge(parts, 0.0);
}
function volleyballGeo() {
  return merge([P(new THREE.IcosahedronGeometry(1, 1), (c, x, y, z) => { const a = Math.atan2(y, x) * 3 / Math.PI; c.setHex(Math.floor(a + 3) % 3 === 0 ? 0x2a6fdb : Math.floor(a + 3) % 3 === 1 ? 0xffd166 : 0xf6f4ee); }, 0, 0, 0, 0, 0, 0, 0.36)], 0);
}
// cornhole board: 2 x 4, low front edge 0.3 toward +z, back legs raise it to 1.0; hole near the back; a few bags
function cornholeGeo(col) {
  const parts = [], ang = Math.atan2(0.7, 4.0);
  const top = (c, x, y, z) => { const dz = z - -1.25, dx = x; c.setHex(dx * dx + dz * dz < 0.2 ? 0x111111 : Math.abs(x) > 0.85 ? col : 0xe2c79b); };
  const g = P(new THREE.BoxGeometry(2.0, 0.12, 4.0, 10, 1, 20), top, 0, 0, 0);
  g.rotateX(ang); g.translate(0, 0.65, 0); parts.push(g);
  parts.push(P(Gx.box, col, 0, 0.5, 0, ang, 0, 0, 2.1, 0.2, 4.06));
  for (const x of [-0.85, 0.85]) parts.push(P(Gx.box, WOOD_D, x, 0.42, -1.8, 0.1, 0, 0, 0.12, 0.84, 0.12));
  const bag = (x, z, y, c, r, t) => parts.push(P(Gx.box, c, x, y, z, -t, r, 0.02, 0.5, 0.14, 0.5));
  bag(-0.4, 1.0, 0.48 + 0.14, 0xd62828, 0.4, -ang); bag(0.35, 0.1, 0.63 + 0.14, 0x2a6fdb, -0.3, -ang);
  return merge(parts, 0.01);
}
const beanbagsGeo = () => merge([[-0.6, 0.3, 0xd62828, 0.3], [0.5, -0.4, 0x2a6fdb, 1.1], [0.1, 0.9, 0xd62828, -0.6], [-0.3, -1.0, 0x2a6fdb, 0.2]].map(([x, z, c, r]) => P(Gx.box, c, x, 0.08, z, 0.04, r, 0, 0.5, 0.14, 0.5)), 0.03);
// patio furniture
function bistroGeo() {   // round table, 4 chairs, market umbrella
  const parts = [P(Gx.cyl10, 0x2b2d31, 0, 2.3, 0, 0, 0, 0, 1.35, 0.1, 1.35), cylP(6, 0x2b2d31, 0.1, 0.1, 2.3, 0, 1.15, 0), P(Gx.cyl8, 0x2b2d31, 0, 0.05, 0, 0, 0, 0, 0.7, 0.1, 0.7)];
  parts.push(cylP(6, 0xe8e2d4, 0.06, 0.06, 4.0, 0, 4.2, 0));
  const can = new THREE.ConeGeometry(2.7, 1.1, 8, 1, true); can.rotateY(Math.PI / 8);
  parts.push(P(can, (c, x, y, z) => c.setHex(Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 4)) % 2 ? 0x2a9d8f : 0xf1e9d6), 0, 5.7, 0));
  parts.push(P(new THREE.ConeGeometry(2.72, 1.12, 8, 1, true), 0x1f7a6f, 0, 5.69, 0, Math.PI, Math.PI / 8, 0));
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * TAU + 0.4, x = Math.cos(a) * 1.85, z = Math.sin(a) * 1.85;
    const ch = [P(Gx.box, 0x2b2d31, 0, 1.3, 0, 0, 0, 0, 1.0, 0.1, 1.0), P(Gx.box, 0x2b2d31, 0, 2.05, 0.48, 0, 0, 0, 1.0, 1.4, 0.08), P(Gx.box, 0xe76f51, 0, 1.4, 0, 0, 0, 0, 0.9, 0.12, 0.9)];
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.42, 0.42]) ch.push(P(Gx.box, 0x2b2d31, lx, 0.65, lz, 0, 0, 0, 0.08, 1.3, 0.08));
    const g = merge(ch, 0.01); g.rotateY(-a - Math.PI / 2); g.translate(x, 0, z); parts.push(g);
  }
  return mergeKeep(parts);
}
function loungerGeo() {   // chaise longue: low foot end toward +z, raised back at -z
  const parts = [], col = 0xf4f1ea, cush = 0x2a6fdb;
  parts.push(P(Gx.box, 0x8a6a4a, 0, 0.75, 0.6, 0, 0, 0, 1.6, 0.14, 3.4), P(Gx.box, cush, 0, 0.9, 0.6, 0, 0, 0, 1.45, 0.16, 3.3));
  const bk = P(Gx.box, cush, 0, 0, 0, 0, 0, 0, 1.45, 0.16, 1.7); bk.rotateX(-0.6); bk.translate(0, 1.4, -1.6); parts.push(bk);
  const bf = P(Gx.box, 0x8a6a4a, 0, 0, 0, 0, 0, 0, 1.6, 0.12, 1.7); bf.rotateX(-0.6); bf.translate(0, 1.3, -1.64); parts.push(bf);
  for (const x of [-0.7, 0.7]) for (const z of [-1.0, 2.1]) parts.push(P(Gx.box, 0x8a6a4a, x, 0.36, z, 0, 0, 0, 0.12, 0.72, 0.12));
  parts.push(P(Gx.box, col, 0, 1.02, 1.8, 0, 0.3, 0, 0.7, 0.04, 0.5));   // a folded towel
  return merge(parts, 0.01);
}
function planterGeo(seed) {
  const pot = seed % 2 ? 0xb5651d : 0x5c6b73;
  return merge([P(new THREE.CylinderGeometry(0.85, 0.6, 1.3, 8), pot, 0, 0.65, 0), P(Gx.cyl8, 0x4a3324, 0, 1.28, 0, 0, 0, 0, 0.78, 0.04, 0.78),
    P(Gx.ico0, leafCol(1.8), 0, 1.9, 0, seed, 1, 0, 0.85, 0.75, 0.85), P(Gx.ico0, leafCol(1.8), 0.3, 2.3, 0.1, 1, seed, 0, 0.55),
    ...[0, 1, 2].map(i => P(Gx.ico0, [0xff5d8f, 0xffd166, 0xf4f1ea][(seed + i) % 3], Math.cos(i * 2.1) * 0.6, 2.0 + i * 0.12, Math.sin(i * 2.1) * 0.6, 0, 0, 0, 0.14))], 0.04);
}
function sofaGeo() {   // outdoor loveseat, back toward -z
  const fr = 0x6b6f76, cu = 0xe9e3d3;
  return merge([P(Gx.box, fr, 0, 0.55, 0, 0, 0, 0, 3.6, 0.8, 1.7), P(Gx.box, cu, -0.85, 1.08, 0.1, 0, 0, 0, 1.6, 0.26, 1.4), P(Gx.box, cu, 0.85, 1.08, 0.1, 0, 0, 0, 1.6, 0.26, 1.4),
    P(Gx.box, fr, 0, 1.5, -0.72, 0, 0, 0, 3.6, 1.9, 0.3), P(Gx.box, cu, -0.85, 1.75, -0.5, -0.15, 0, 0, 1.55, 0.9, 0.25), P(Gx.box, cu, 0.85, 1.75, -0.5, -0.15, 0, 0, 1.55, 0.9, 0.25),
    P(Gx.box, fr, -1.75, 1.2, 0, 0, 0, 0, 0.3, 0.9, 1.7), P(Gx.box, fr, 1.75, 1.2, 0, 0, 0, 0, 0.3, 0.9, 1.7), P(Gx.box, 0xe9c46a, -1.2, 1.5, -0.25, 0.3, 0.3, 0, 0.6, 0.6, 0.18)], 0.02);
}
// string-light posts at both sides of the patio, bulbs strung across overhead (bulbs glow at night)
function stringLightsGeo() {
  const parts = [], glow = [], W = HALF + 1.4;
  for (const x of [-W, W]) parts.push(P(Gx.box, WOOD_D, x, 3.6, 0, 0, 0, 0, 0.3, 7.2, 0.3), P(Gx.box, WOOD_D, x, 0.3, 0, 0, 0, 0, 0.7, 0.6, 0.7));
  const N = 22;
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = -W + t * 2 * W, y = 7.0 - Math.sin(t * Math.PI) * 1.1;
    if (i < N) { const x2 = -W + (i + 1) / N * 2 * W, y2 = 7.0 - Math.sin((i + 1) / N * Math.PI) * 1.1; parts.push(P(Gx.box, 0x1d1d22, (x + x2) / 2, (y + y2) / 2, 0, 0, 0, Math.atan2(y2 - y, x2 - x), Math.hypot(x2 - x, y2 - y), 0.03, 0.03)); }
    if (i % 2 === 1) glow.push(P(Gx.ico0, 0, x, y - 0.22, 0, 0, 0, 0, 0.12, 0.17, 0.12));
  }
  return merge2(parts, glow);
}

// ---------------- tiki torch (side decor at night) ----------------
function tikiGeo() {
  const parts = [], BAM = 0xc9a15e, BAMD = 0x8a6a3a;
  parts.push(cylP(6, (c, x, y) => c.setHex(Math.abs((y % 0.9) - 0.45) < 0.04 ? BAMD : BAM), 0.08, 0.1, 3.8, 0, 1.9, 0));
  parts.push(cylP(8, (c, x, y) => c.setHex(Math.sin(y * 40) > 0 ? 0x9b7444 : 0x7b5a32), 0.2, 0.15, 0.55, 0, 4.0, 0), cylP(8, 0x3a2a1a, 0.21, 0.21, 0.06, 0, 4.28, 0));
  const glow = [P(Gx.cone8, 0, 0, 4.7, 0, 0, 0, 0, 0.22, 0.8, 0.22), P(Gx.cone8, 0, 0.05, 4.56, 0.03, 0, 0.6, 0.15, 0.14, 0.55, 0.14)];
  return merge2(parts, glow);
}
// ---------------- Brio-style wooden toy railway (generic, no brand marks) ----------------
const BEECH = 0xe2c393, GROOVE = 0xa98350;
function trackPiece(len, alongX) {   // a flat beech plank with two grooves
  const parts = [P(Gx.box, BEECH, 0, 0.06, 0, 0, 0, 0, alongX ? len : 1.3, 0.12, alongX ? 1.3 : len)];
  for (const o of [-0.3, 0.3]) parts.push(P(Gx.box, GROOVE, alongX ? 0 : o, 0.122, alongX ? o : 0, 0, 0, 0, alongX ? len : 0.13, 0.01, alongX ? 0.13 : len));
  for (let k = -len / 2 + 2; k < len / 2; k += 4) parts.push(P(Gx.box, 0xc9a874, alongX ? k : 0, 0.123, alongX ? 0 : k, 0, 0, 0, alongX ? 0.05 : 1.3, 0.01, alongX ? 1.3 : 0.05));   // piece joints
  return merge(parts, 0.0);
}
function brioBridgeGeo() {   // up-and-over bridge, along z: low end toward +z
  const parts = [], L = 10, prof = u => u < 4 ? 0.12 + u / 4 * 1.28 : u < 6 ? 1.4 : 1.4 - (u - 6) / 4 * 1.28;
  for (let i = 0; i < 20; i++) {
    const u0 = i / 20 * L, u1 = (i + 1) / 20 * L, y0 = prof(u0), y1 = prof(u1), zc = L / 2 - (u0 + u1) / 2, ang = Math.atan2(y1 - y0, u1 - u0);
    const g = P(Gx.box, i % 4 === 0 ? 0xd8b886 : BEECH, 0, 0, 0, 0, 0, 0, 1.3, 0.14, Math.hypot(u1 - u0, y1 - y0) + 0.02); g.rotateX(ang); g.translate(0, (y0 + y1) / 2 - 0.07, zc); parts.push(g);
    for (const o of [-0.3, 0.3]) { const gg = P(Gx.box, GROOVE, o, 0, 0, 0, 0, 0, 0.13, 0.02, Math.hypot(u1 - u0, y1 - y0)); gg.rotateX(ang); gg.translate(0, (y0 + y1) / 2 + 0.005, zc); parts.push(gg); }
  }
  for (const zc of [-1, 1]) for (const xs of [-0.55, 0.55]) parts.push(P(Gx.box, 0xc9a874, xs, 0.66, zc, 0, 0, 0, 0.16, 1.32, 0.3));   // pillars under the deck
  parts.push(P(Gx.box, 0xd62828, 0, 1.36, 0, 0, 0, 0, 1.5, 0.1, 2.2));   // red deck plate
  return merge(parts, 0.0);
}
function brioTrainGeo() {   // engine + two wagons along x, engine at +x
  const parts = [], wheel = (x, z) => parts.push(cylP(10, 0x1d1d22, 0.17, 0.17, 0.08, x, 0.24, z, Math.PI / 2, 0, 0), cylP(6, 0xd62828, 0.06, 0.06, 0.09, x, 0.24, z, Math.PI / 2, 0, 0));
  // engine (red & black)
  parts.push(P(Gx.box, 0x1d1d22, 1.75, 0.42, 0, 0, 0, 0, 1.6, 0.2, 0.62), P(Gx.box, 0xc8102e, 1.4, 0.82, 0, 0, 0, 0, 0.6, 0.62, 0.64), P(Gx.box, 0x1d1d22, 1.4, 1.16, 0, 0, 0, 0, 0.7, 0.08, 0.72));
  parts.push(cylP(10, 0xc8102e, 0.27, 0.27, 0.9, 2.05, 0.78, 0, 0, 0, Math.PI / 2), cylP(8, 0x1d1d22, 0.09, 0.12, 0.34, 2.32, 1.18, 0), P(Gx.box, 0xffd166, 1.4, 0.86, 0.33, 0, 0, 0, 0.28, 0.22, 0.02));
  for (const x of [1.25, 2.2]) for (const z of [-0.34, 0.34]) wheel(x, z);
  // wagons: blue with logs, green with a load of cans
  parts.push(P(Gx.box, 0x1d1d22, 0.0, 0.42, 0, 0, 0, 0, 1.3, 0.2, 0.6), P(Gx.box, 0x2f6fd0, 0.0, 0.64, 0, 0, 0, 0, 1.25, 0.26, 0.62));
  for (const k of [-0.18, 0, 0.18]) parts.push(cylP(7, 0x8a5a33, 0.09, 0.09, 1.1, 0.0, 0.88 + (k === 0 ? 0.14 : 0), k * (k === 0 ? 0 : 1), 0, 0, Math.PI / 2));
  parts.push(P(Gx.box, 0x1d1d22, -1.55, 0.42, 0, 0, 0, 0, 1.3, 0.2, 0.6), P(Gx.box, 0x2b9348, -1.55, 0.64, 0, 0, 0, 0, 1.25, 0.26, 0.62), cylP(8, 0xdde3ea, 0.13, 0.13, 0.22, -1.75, 0.88, 0), cylP(8, 0xdde3ea, 0.13, 0.13, 0.22, -1.38, 0.88, 0));
  for (const x of [-0.4, 0.4, -1.95, -1.15]) for (const z of [-0.34, 0.34]) wheel(x, z);
  for (const x of [0.78, -0.78]) parts.push(P(Gx.box, 0x3a3d42, x, 0.42, 0, 0, 0, 0, 0.3, 0.1, 0.12));   // magnet couplers
  return merge(parts, 0.01);
}

// ======================= higher-detail rebuilds of the plainest obstacles =======================
function strawC(c, x, y, z) { return c.setHex([0xe9c46a, 0xe2b95c, 0xd9ad52, 0xf0d07a][Math.floor(hash3(x * 7.1, y * 5.3, z * 6.7) * 4) & 3]); }
// round hay bale lying along x: barrel-bulged 14-gon, spiral end faces, net-wrap twine bands, loose tufts
function bale1(r = 0.58, len = 1.3, seed = 0) {
  const parts = [];
  const prof = []; for (let i = 0; i <= 6; i++) { const t = i / 6; prof.push(new THREE.Vector2(r * (0.93 + 0.07 * Math.sin(t * Math.PI)), (t - 0.5) * len)); }
  const body = new THREE.LatheGeometry(prof, 14); body.rotateZ(Math.PI / 2);
  parts.push(P(body, (c, x, y, z) => { const a = Math.atan2(z, y); c.setHex([0xe9c46a, 0xe2b95c, 0xd9ad52, 0xf0d07a][Math.floor(hash3(Math.floor(a * 3), Math.floor(x * 6), seed) * 4) & 3]); if (Math.abs(Math.abs(x) - len * 0.28) < 0.05 || Math.abs(x) < 0.04) c.setHex(0xb98b3d); }));
  for (const s of [-1, 1]) {   // end faces: concentric spiral rings
    const end = new THREE.CircleGeometry(r * 0.93, 14, 0); end.rotateY(s * Math.PI / 2); end.translate(s * len / 2, 0, 0);
    parts.push(P(end, (c, x, y, z) => { const d = Math.hypot(y, z) + Math.atan2(z, y) * 0.02; c.setHex(Math.sin(d * 34) > 0.2 ? 0xd9ad52 : 0xf0d07a); if (d < 0.06) c.setHex(0xc49a45); }));
  }
  for (let i = 0; i < 9; i++) {   // loose straw tufts poking out of the rim
    const a = hash3(i, seed, 1) * Math.PI * 2, sx = (hash3(i, seed, 2) > 0.5 ? 1 : -1) * len * 0.5;
    parts.push(P(Gx.cone3, strawC, sx + Math.sign(sx) * 0.04, Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, a, 0, -Math.sign(sx) * 1.2, 0.05, 0.22, 0.04));
  }
  return parts;
}
function baleGeo2() { return merge(bale1(), 0.04); }
function haystackGeo2() {
  const mv = (ps, x, y, z, ry = 0) => ps.map(g => { g.rotateY(ry); g.translate(x, y, z); return g; });
  return merge([...mv(bale1(0.55, 1.3, 1), 0, 0.55, 0.35), ...mv(bale1(0.55, 1.3, 2), 0, 0.55, -0.75, 0.06), ...mv(bale1(0.55, 1.3, 3), 0, 1.5, -0.2, -0.05)], 0.04);
}
// slatted wooden crate: dark corner posts, edge rails, slats with gaps over a shadowed core, an X brace on the front
function crateGeo2(k) {
  const parts = [], W = 1.6, H = 1.25, wood = (base) => (c, x, y, z) => c.setHex(hash3(Math.floor(y * 4), Math.floor(x * 3 + z * 3), 7) > 0.5 ? base : base - 0x0a0806);
  for (let i = 0; i < k; i++) {
    const y0 = i * H, ry = (i % 2) * 0.12, grp = [];
    grp.push(P(Gx.box, 0x3d2614, 0, y0 + H / 2, 0, 0, 0, 0, W - 0.14, H - 0.1, W - 0.14));   // dark core seen through the gaps
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) grp.push(P(Gx.box, wood(0x8a5a2e), sx * (W / 2 - 0.07), y0 + H / 2, sz * (W / 2 - 0.07), 0, 0, 0, 0.15, H, 0.15));
    for (const yy of [0.07, H - 0.07]) for (const s of [-1, 1]) { grp.push(P(Gx.box, wood(0x9c6a38), 0, y0 + yy, s * (W / 2 - 0.05), 0, 0, 0, W - 0.08, 0.13, 0.1), P(Gx.box, wood(0x9c6a38), s * (W / 2 - 0.05), y0 + yy, 0, 0, 0, 0, 0.1, 0.13, W - 0.08)); }
    for (let j = 0; j < 3; j++) { const yy = y0 + 0.3 + j * 0.33;   // slats on all four faces
      for (const s of [-1, 1]) { grp.push(P(Gx.box, wood(0xc28e50), 0, yy, s * (W / 2 - 0.04), 0, 0, 0, W - 0.26, 0.24, 0.06), P(Gx.box, wood(0xc28e50), s * (W / 2 - 0.04), yy, 0, 0, 0, 0, 0.06, 0.24, W - 0.26)); } }
    const d = Math.hypot(W - 0.3, H - 0.3), ang = Math.atan2(H - 0.3, W - 0.3);
    grp.push(P(Gx.box, wood(0xa5733f), 0, y0 + H / 2, W / 2 + 0.01, 0, 0, ang, d, 0.13, 0.05), P(Gx.box, wood(0xa5733f), 0, y0 + H / 2, W / 2 + 0.01, 0, 0, -ang, d, 0.13, 0.05));
    grp.push(P(Gx.box, wood(0xb07a42), 0, y0 + H - 0.03, 0, 0, 0, 0, W - 0.1, 0.06, W - 0.1));   // lid boards
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) grp.push(P(Gx.ico0, 0x5c5f66, sx * (W / 2 + 0.005), y0 + 0.07, sz * (W / 2 - 0.07), 0, 0, 0, 0.025));   // nail heads
    for (const g of grp) { g.rotateY(ry); parts.push(g); }
  }
  return merge(parts, 0.03);
}
// wooden plank ramp: stringers, planks with gaps, a back frame and cross-brace
function rampGeo2() {
  const L = 3.4, Hh = 1.15, W = 2.6, ang = Math.atan2(Hh, L), len = Math.hypot(L, Hh), parts = [];
  const plankC = (c, x, y, z) => c.setHex(hash3(Math.floor(z * 2.2), 3, 1) > 0.5 ? 0xe9c46a : 0xdcb35c);
  for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, z = L / 2 - u * L, y = u * Hh;
    const g = P(Gx.box, plankC, 0, 0, 0, 0, 0, 0, W, 0.08, len / 9 - 0.05); g.rotateX(ang); g.translate(0, y + 0.01, z + (0)); parts.push(g); }
  for (const x of [-W / 2 + 0.12, 0, W / 2 - 0.12]) { const g = P(Gx.box, 0xa87a36, 0, 0, 0, 0, 0, 0, 0.12, 0.2, len); g.rotateX(ang); g.translate(x, Hh / 2 - 0.1, 0); parts.push(g); }   // stringers
  for (const x of [-W / 2 + 0.12, W / 2 - 0.12]) parts.push(P(Gx.box, 0x9a6d2e, x, Hh / 2 - 0.05, -L / 2 + 0.08, 0, 0, 0, 0.14, Hh - 0.1, 0.14));
  parts.push(P(Gx.box, 0x9a6d2e, 0, Hh - 0.15, -L / 2 + 0.08, 0, 0, 0, W - 0.1, 0.14, 0.12), P(Gx.box, 0x9a6d2e, 0, 0.35, -L / 2 + 0.08, 0, 0, 0.38, W - 0.3, 0.1, 0.08));
  parts.push(P(Gx.box, 0xffd166, 0, Hh + 0.02, -L / 2 + 0.12, 0, 0, 0, W, 0.03, 0.16));   // painted lip
  return merge(parts, 0.03);
}
// galvanized oval stock tank with a rolled rim, corrugation ribs and water
function troughGeo2() {
  const parts = [], sh = new THREE.Shape(); const rx = 0.7, rz = 1.7, s = 0.62;
  sh.absellipse(0, 0, rx, rz, 0, Math.PI * 2); const hole = new THREE.Path(); hole.absellipse(0, 0, rx - 0.07, rz - 0.07, 0, Math.PI * 2, true); sh.holes.push(hole);
  const wall = new THREE.ExtrudeGeometry(sh, { depth: 0.95, bevelEnabled: false, curveSegments: 22 }); wall.rotateX(-Math.PI / 2);
  const floor = new THREE.CircleGeometry(1, 22); floor.rotateX(-Math.PI / 2); parts.push(P(floor, 0x8d99ae, 0, 0.05, 0, 0, 0, 0, rx, 1, rz));
  parts.push(P(wall, (c, x, y) => c.setHex(Math.abs(((y * 6.5) % 1) - 0.5) < 0.12 ? 0x9aa4ae : 0xb7c0c8), 0, 0, 0));
  const rim = new THREE.TorusGeometry(1, 0.045, 5, 28); rim.rotateX(Math.PI / 2); parts.push(P(rim, 0xd5dbe0, 0, 0.97, 0, 0, 0, 0, rx, 1, rz));
  const water = new THREE.CircleGeometry(1, 28); water.rotateX(-Math.PI / 2);
  parts.push(P(water, (c, x, y, z) => c.setHex(Math.sin(x * 9 + z * 4) > 0.6 ? 0x8fd0ec : 0x5fb0d8), 0, 0.84, 0, 0, 0, 0, rx - 0.04, 1, rz - 0.04));
  parts.push(P(Gx.box, 0x6c757d, 0, 0.5, rz - 0.02, 0, 0, 0, 0.2, 0.12, 0.06), cylP(8, 0x6c757d, 0.07, 0.07, 0.14, 0, 0.12, rz + 0.04, Math.PI / 2, 0, 0));   // drain plug
  return merge(parts, 0.02);
}
// blue recycling bin: tapered open tub with a rolled lip, full of bottles, a tin, cardboard and newspaper
function recycleGeo2() {
  const parts = [];
  const tub = new THREE.CylinderGeometry(1, 0.86, 1, 4, 1, true); tub.rotateY(Math.PI / 4);
  parts.push(P(tub, 0x2a6fdb, 0, 0.55, 0, 0, 0, 0, 1.1, 1.1, 0.78), P(Gx.box, 0x1f5fbf, 0, 0.04, 0, 0, 0, 0, 1.2, 0.08, 0.84));
  parts.push(P(Gx.box, 0x2364c7, 0, 1.1, 0.76, 0, 0, 0, 1.62, 0.08, 0.1), P(Gx.box, 0x2364c7, 0, 1.1, -0.76, 0, 0, 0, 1.62, 0.08, 0.1), P(Gx.box, 0x2364c7, 0.79, 1.1, 0, 0, 0, 0, 0.1, 0.08, 1.5), P(Gx.box, 0x2364c7, -0.79, 1.1, 0, 0, 0, 0, 0.1, 0.08, 1.5));
  parts.push(P(Gx.box, 0xffffff, 0, 0.62, 0.62, -0.06, 0, 0, 0.6, 0.18, 0.02));   // label band
  parts.push(P(Gx.box, 0x3d2a1a, 0, 0.92, 0, 0, 0, 0, 1.4, 0.06, 1.0));   // contents floor
  parts.push(P(Gx.box, 0xc8a26a, -0.35, 1.22, 0.1, 0.15, 0.3, 0.35, 0.7, 0.04, 0.55), P(Gx.box, 0xdedcd6, 0.3, 1.05, -0.25, 0.1, -0.4, 0.05, 0.62, 0.12, 0.42));   // flattened box, newspaper
  for (const [x, z, a, col] of [[0.38, 0.2, 0.7, 0x2d6a4f], [0.15, 0.32, 1.2, 0x8ecae6], [-0.1, -0.25, 0.4, 0x2d6a4f]]) { parts.push(cylP(8, col, 0.07, 0.07, 0.42, x, 1.12, z, a, 0.3, 0), cylP(6, col, 0.03, 0.06, 0.12, x + Math.sin(0.3) * 0.25, 1.12 + Math.cos(a) * 0.26, z + Math.sin(a) * 0.26, a, 0.3, 0)); }
  parts.push(cylP(10, 0xc9ced4, 0.11, 0.11, 0.22, -0.45, 1.08, -0.3, 1.3, 0, 0.2), cylP(10, 0xd62828, 0.115, 0.115, 0.1, -0.45, 1.08, -0.3, 1.3, 0, 0.2));
  return merge(parts, 0.03);
}
// dehumidifier: soft-cornered cabinet, top grille, control strip with lights, a pull-out tank, casters
function dehumidGeo2() {
  const parts = [], W = 1.2, H = 2.0, D = 0.9;
  parts.push(P(Gx.box, 0xe9ecef, 0, H / 2 + 0.1, 0, 0, 0, 0, W - 0.1, H - 0.1, D), P(Gx.box, 0xe9ecef, 0, H / 2 + 0.1, 0, 0, 0, 0, W, H - 0.24, D - 0.1));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cylP(8, 0xe9ecef, 0.07, 0.07, H - 0.24, sx * (W / 2 - 0.07), H / 2 + 0.1, sz * (D / 2 - 0.07)));
  for (let i = 0; i < 7; i++) parts.push(P(Gx.box, 0x9aa1a8, 0, H + 0.06, -0.3 + i * 0.1, 0, 0, 0, W - 0.3, 0.03, 0.04));   // top grille
  parts.push(P(Gx.box, 0x2b2d31, 0, H - 0.1, D / 2 + 0.005, 0, 0, 0, W - 0.3, 0.22, 0.02), P(Gx.box, 0x5bc0eb, -0.2, H - 0.1, D / 2 + 0.02, 0, 0, 0, 0.26, 0.1, 0.01));
  for (const [x, c] of [[0.12, 0x52b788], [0.24, 0xffd166], [0.36, 0xadb5bd]]) parts.push(P(Gx.box, c, x - 0.05, H - 0.1, D / 2 + 0.02, 0, 0, 0, 0.06, 0.06, 0.01));
  for (let i = 0; i < 9; i++) parts.push(P(Gx.box, 0xced4da, 0, 1.0 + i * 0.07, D / 2 + 0.005, 0, 0, 0, W - 0.35, 0.025, 0.01));   // intake louvres
  parts.push(P(Gx.box, 0xdee2e6, 0, 0.45, D / 2 + 0.01, 0, 0, 0, W - 0.25, 0.55, 0.02), P(Gx.box, 0x868e96, 0, 0.62, D / 2 + 0.03, 0, 0, 0, 0.4, 0.06, 0.03), P(Gx.box, 0x5bc0eb, 0.4, 0.38, D / 2 + 0.025, 0, 0, 0, 0.05, 0.3, 0.01));   // tank + window
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(cylP(8, 0x1d1d22, 0.07, 0.07, 0.07, sx * 0.42, 0.07, sz * 0.3, 0, 0, Math.PI / 2));
  return merge(parts, 0.02);
}
// plastic toboggan: rounded hull with raised sides, curled nose, moulded handles, a tow rope
function sledGeo2() {
  const parts = [], L = 3.0, W = 1.3, red = 0xd62828, dk = 0xa81d1d;
  parts.push(P(Gx.box, red, 0, 0.16, 0.1, 0, 0, 0, W - 0.1, 0.08, L - 0.4));
  for (const s of [-1, 1]) parts.push(P(Gx.box, dk, s * (W / 2 - 0.05), 0.3, 0.1, 0, 0, 0, 0.1, 0.3, L - 0.4), P(Gx.box, red, s * (W / 2 - 0.05), 0.46, 0.1, 0, 0, 0, 0.14, 0.05, L - 0.4));
  for (let i = 0; i < 6; i++) { const a = i / 5 * Math.PI * 0.85, r = 0.38; parts.push(P(Gx.box, i % 2 ? red : dk, 0, 0.16 + r - Math.cos(a) * r, -L / 2 + 0.3 - Math.sin(a) * r, -a, 0, 0, W - 0.1, 0.08, 0.22)); }   // curled nose
  parts.push(P(Gx.box, dk, 0, 0.18, L / 2 - 0.12, 0, 0, 0, W - 0.1, 0.12, 0.12));
  for (const s of [-1, 1]) for (const z of [-0.6, 0.6]) parts.push(P(new THREE.TorusGeometry(0.1, 0.025, 4, 8, Math.PI), 0x1d1d22, s * (W / 2 - 0.02), 0.44, z, 0, s * Math.PI / 2, 0));
  for (const s of [-1, 1]) parts.push(cylP(4, 0xf2e8cf, 0.02, 0.02, 0.9, s * 0.3, 0.2, -L / 2 - 0.3, Math.PI / 2 - 0.2, s * 0.4, 0));   // rope
  for (let i = 0; i < 4; i++) parts.push(P(Gx.box, 0xb71c1c, 0, 0.115, -0.8 + i * 0.6, 0, 0, 0, W - 0.3, 0.02, 0.06));   // under-ribs
  return merge(parts, 0.02);
}
// bicycle lying on its side: spoked wheels, diamond frame, fork, bars, saddle, cranks and chainring
function bikeGeo2(col) {
  const parts = [], wheel = z => {
    parts.push(P(new THREE.TorusGeometry(0.55, 0.055, 6, 22), 0x1d1d22, 0, 0.6, z, 0, Math.PI / 2, 0), P(new THREE.TorusGeometry(0.49, 0.018, 4, 22), 0xadb5bd, 0, 0.6, z, 0, Math.PI / 2, 0), cylP(8, 0x868e96, 0.05, 0.05, 0.12, 0, 0.6, z, 0, 0, Math.PI / 2));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI; parts.push(P(Gx.box, 0xced4da, 0, 0.6, z, a, 0, 0, 0.008, 0.98, 0.008)); }
  };
  wheel(-0.85); wheel(0.85);
  const tube = (y1, z1, y2, z2, r = 0.04, c = col) => { const d = Math.hypot(y2 - y1, z2 - z1); parts.push(cylP(6, c, r, r, d, 0, (y1 + y2) / 2, (z1 + z2) / 2, Math.atan2(z2 - z1, y2 - y1), 0, 0)); };
  const BB = [0.55, 0.05], HT = [1.25, -0.6], ST = [1.3, 0.25];
  tube(BB[0], BB[1], HT[0] - 0.05, HT[1]); tube(ST[0] - 0.05, ST[1], HT[0], HT[1]); tube(BB[0], BB[1], ST[0], ST[1]);   // down, top, seat tubes
  tube(BB[0], BB[1], 0.6, 0.85, 0.028); tube(ST[0] - 0.05, ST[1], 0.6, 0.85, 0.028);   // chain & seat stays
  tube(HT[0] + 0.1, HT[1] - 0.04, 0.6, -0.85, 0.035, 0x6c757d);   // fork
  tube(HT[0] + 0.1, HT[1] - 0.04, HT[0] + 0.28, HT[1] - 0.02, 0.03, 0x6c757d);
  parts.push(cylP(6, 0x6c757d, 0.03, 0.03, 0.75, 0, HT[0] + 0.28, HT[1] - 0.02, 0, 0, Math.PI / 2));   // bars
  for (const s of [-1, 1]) parts.push(cylP(6, 0x1d1d22, 0.045, 0.045, 0.16, s * 0.34, HT[0] + 0.28, HT[1] - 0.02, 0, 0, Math.PI / 2));
  tube(ST[0], ST[1], ST[0] + 0.15, ST[1] + 0.04, 0.025, 0x6c757d); parts.push(P(Gx.box, 0x1d1d22, 0, ST[0] + 0.19, ST[1] + 0.02, 0, 0, 0, 0.16, 0.06, 0.34));
  parts.push(cylP(14, 0x868e96, 0.17, 0.17, 0.03, 0.06, BB[0], BB[1], 0, 0, Math.PI / 2), P(Gx.box, 0x495057, 0.1, BB[0] - 0.08, BB[1] + 0.05, 0.5, 0, 0, 0.03, 0.34, 0.04), P(Gx.box, 0x1d1d22, 0.18, BB[0] - 0.22, BB[1] + 0.14, 0, 0, 0, 0.18, 0.04, 0.08));
  tube(BB[0] + 0.17, BB[1], 0.6 + 0.07, 0.85, 0.012, 0x495057); tube(BB[0] - 0.17, BB[1], 0.6 - 0.07, 0.85, 0.012, 0x495057);   // chain
  const g = merge(parts, 0.02); g.rotateZ(1.42); g.translate(0.62, 0.06, 0); return g;
}
// front-loader washer & dryer pair: chrome door rings with tinted glass, control panels, drawers, feet
function washerGeo2() {
  const parts = [];
  for (const [x, body, glass] of [[-1.25, 0xf4f5f6, 0x23395b], [1.25, 0xeef0f2, 0x3a3f47]]) {
    parts.push(P(Gx.box, body, x, 1.82, 0, 0, 0, 0, 2.36, 3.36, 2.2), P(Gx.box, body, x, 1.82, 0.02, 0, 0, 0, 2.2, 3.5, 2.2));
    parts.push(P(Gx.box, 0xdfe3e7, x, 3.25, 1.11, 0, 0, 0, 2.2, 0.5, 0.04), cylP(14, 0xadb5bd, 0.16, 0.16, 0.08, x + 0.7, 3.25, 1.15, Math.PI / 2, 0, 0), P(Gx.box, 0x1d1d22, x - 0.2, 3.25, 1.14, 0, 0, 0, 0.6, 0.24, 0.02), P(Gx.box, 0x52b788, x - 0.32, 3.25, 1.155, 0, 0, 0, 0.22, 0.1, 0.01));
    if (x < 0) parts.push(P(Gx.box, 0xe9ecef, x - 0.7, 3.25, 1.14, 0, 0, 0, 0.55, 0.3, 0.04));
    parts.push(P(new THREE.TorusGeometry(0.74, 0.09, 6, 24), 0xc9ced4, x, 1.6, 1.14, 0, 0, 0), cylP(24, glass, 0.68, 0.68, 0.04, x, 1.6, 1.13, Math.PI / 2, 0, 0), P(Gx.box, 0x9aa1a8, x + 0.78, 1.6, 1.2, 0, 0, 0, 0.1, 0.5, 0.06));
    parts.push(P(Gx.box, 0x868e96, x, 0.28, 1.115, 0, 0, 0, 1.9, 0.05, 0.02));
    for (const s of [-1, 1]) parts.push(cylP(6, 0x495057, 0.08, 0.08, 0.1, x + s * 0.95, 0.05, 0.9));
  }
  parts.push(P(Gx.box, 0x5bc0eb, -0.6, 3.62, 0.3, 0, 0.3, 0, 0.5, 0.7, 0.4), P(Gx.box, 0xffffff, -0.6, 4.0, 0.3, 0, 0.3, 0, 0.22, 0.1, 0.22), P(Gx.box, 0xf4a261, 0.9, 3.6, -0.2, 0, -0.2, 0, 0.9, 0.12, 0.7));   // detergent, folded towel
  return merge(parts, 0.02);
}
// storage totes: ribbed walls, snap-latch lids with handle lips, labels
function totesGeo2(k) {
  const cols = [0x2a6fdb, 0x2a9d8f, 0x3a3f47, 0xe63946, 0x6a4c93], parts = [];
  for (let i = 0; i < k; i++) {
    const c = cols[(i * 2 + k) % 5], y = i * 1.3, ry = (i % 2) * 0.06, grp = [];
    grp.push(P(new THREE.CylinderGeometry(1, 0.9, 1.05, 4, 1), (cc, x, yy) => cc.setHex(0xdfe5e9), 0, y + 0.55, 0, 0, Math.PI / 4, 0, 1.4, 1, 1.05));
    for (let r = 0; r < 4; r++) for (const s of [-1, 1]) grp.push(P(Gx.box, 0xc9d1d8, -0.66 + r * 0.44, y + 0.55, s * 0.72, s * 0.05, 0, 0, 0.06, 0.95, 0.04));
    grp.push(P(Gx.box, c, 0, y + 1.12, 0, 0, 0, 0, 2.02, 0.1, 1.52), P(Gx.box, c, 0, y + 1.19, 0, 0, 0, 0, 1.76, 0.05, 1.26));
    for (const sx of [-1, 1]) grp.push(P(Gx.box, c, sx * 0.99, y + 1.0, 0, 0, 0, 0, 0.06, 0.16, 0.36));   // latches
    grp.push(P(Gx.box, 0xffffff, 0.45, y + 0.82, 0.73, -0.05, 0, 0, 0.5, 0.22, 0.01));   // label
    for (const g of grp) { g.rotateY(ry); parts.push(g); }
  }
  return merge(parts, 0.02);
}
// paint cans: rolled rims, wire bails, wrap labels with a paint colour swatch; one open with paint and a drip
function paintGeo2() {
  const parts = [], cols = [0x2a9d8f, 0xe9c46a, 0xd62828, 0x8ecae6];
  [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].forEach(([x, z], i) => {
    const pc = cols[i];
    parts.push(P(new THREE.CylinderGeometry(0.37, 0.37, 0.82, 16, 8), (c, xx, y) => c.setHex(y > 0.26 && y < 0.64 ? (y > 0.52 ? pc : 0xf8f9fa) : 0xc9ced4), x, 0.42, z));
    parts.push(P(new THREE.TorusGeometry(0.37, 0.025, 4, 16), 0xadb5bd, x, 0.83, z, Math.PI / 2, 0, 0), P(new THREE.TorusGeometry(0.37, 0.02, 4, 16), 0xadb5bd, x, 0.02, z, Math.PI / 2, 0, 0));
    if (i === 3) { parts.push(cylP(16, pc, 0.33, 0.33, 0.02, x, 0.8, z), cylP(6, pc, 0.04, 0.02, 0.35, x + 0.37, 0.62, z, 0, 0, 0)); parts.push(cylP(16, 0xc9ced4, 0.37, 0.37, 0.03, x + 0.75, 0.02, z + 0.2)); }
    else parts.push(cylP(16, 0xc9ced4, 0.35, 0.35, 0.03, x, 0.84, z), P(new THREE.TorusGeometry(0.2, 0.012, 4, 10), 0xe9ecef, x, 0.85, z, Math.PI / 2, 0, 0));
    parts.push(P(new THREE.TorusGeometry(0.37, 0.015, 3, 14, Math.PI), 0x6c757d, x, 0.82, z, 0.25 * (i % 2 ? 1 : -1), Math.PI / 2, 0));   // wire bail
  });
  return merge(parts, 0.02);
}
// wheelie bin: tapered body, overhanging lid on a hinge bar, handle, front lip and wheels on an axle
function binGeo2(s) {
  const body = s ? 0x2a6fdb : 0x2f3e46, lid = s ? 0x2364c7 : 0x263238, parts = [];
  const shell = new THREE.CylinderGeometry(1, 0.86, 1, 4, 1); shell.rotateY(Math.PI / 4);
  parts.push(P(shell, body, 0, 1.55, 0, 0, 0, 0, 1.3, 2.9, 1.3));
  for (let i = 0; i < 3; i++) parts.push(P(Gx.box, lid, 0, 0.9 + i * 0.8, 0.86 - i * 0.03, 0, 0, 0, 1.55, 0.06, 0.04));   // moulded ribs
  parts.push(P(Gx.box, lid, 0, 3.1, 0.02, 0, 0, 0, 1.95, 0.14, 1.95), P(Gx.box, lid, 0, 3.0, 0.98, 0, 0, 0, 1.9, 0.18, 0.08), P(Gx.box, lid, 0, 3.2, 0.2, 0, 0, 0, 1.6, 0.06, 1.4));
  parts.push(cylP(8, 0x1d1d22, 0.06, 0.06, 1.7, 0, 3.05, -0.98, 0, 0, Math.PI / 2), P(Gx.box, lid, 0, 2.85, -0.98, 0, 0, 0, 1.4, 0.3, 0.12));   // hinge bar + handle
  parts.push(cylP(6, 0x1d1d22, 0.04, 0.04, 1.8, 0, 0.28, -0.75, 0, 0, Math.PI / 2));
  for (const x of [-0.82, 0.82]) parts.push(cylP(12, 0x1d1d22, 0.28, 0.28, 0.2, x, 0.28, -0.75, 0, 0, Math.PI / 2), cylP(8, 0x6c757d, 0.12, 0.12, 0.22, x, 0.28, -0.75, 0, 0, Math.PI / 2));
  parts.push(P(Gx.box, 0xffffff, 0, 2.2, 0.85, -0.08, 0, 0, 0.6, 0.35, 0.02));   // address label
  return merge(parts, 0.03);
}
// traffic cone: smooth 16-sided cone with two reflective collars on a square rubber base
function coneGeo2() {
  return merge([
    P(new THREE.BoxGeometry(1, 0.1, 1), 0x1d1d22, 0, 0.05, 0), P(new THREE.BoxGeometry(0.86, 0.05, 0.86), 0xf77f00, 0, 0.12, 0),
    P(new THREE.CylinderGeometry(0.06, 0.4, 1.45, 16, 6), (c, x, y) => c.setHex((y > 0.62 && y < 0.86) || (y > 1.06 && y < 1.2) ? 0xf8f9fa : 0xf77f00), 0, 0.85, 0),
    cylP(16, 0xf77f00, 0.065, 0.065, 0.04, 0, 1.58, 0),
  ], 0.02);
}
// garden gnome: pointy hat, round nose, rosy cheeks, long beard, belt, arms holding a lantern, boots on a mossy base
function gnomeGeo2() {
  return merge([
    P(new THREE.CylinderGeometry(0.42, 0.45, 0.12, 10), 0x6b8e4e, 0, 0.06, 0),
    P(Gx.ico1, 0x3a2a1a, -0.11, 0.17, -0.06, 0, 0, 0, 0.1, 0.07, 0.15), P(Gx.ico1, 0x3a2a1a, 0.11, 0.17, -0.06, 0, 0, 0, 0.1, 0.07, 0.15),
    P(new THREE.CylinderGeometry(0.2, 0.27, 0.42, 10), 0x2a6fdb, 0, 0.4, 0), P(new THREE.CylinderGeometry(0.21, 0.21, 0.07, 10), 0x3a2a1a, 0, 0.57, 0), P(Gx.box, 0xffd166, 0, 0.57, -0.2, 0, 0, 0, 0.08, 0.06, 0.03),
    P(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 10), 0x2a9d8f, 0, 0.7, 0),
    P(Gx.ico1, 0xf1c9a5, 0, 0.9, 0, 0, 0, 0, 0.17), P(Gx.ico1, 0xe8967a, 0, 0.88, -0.17, 0, 0, 0, 0.055), P(Gx.ico0, 0xf28482, 0.09, 0.86, -0.13, 0, 0, 0, 0.035), P(Gx.ico0, 0xf28482, -0.09, 0.86, -0.13, 0, 0, 0, 0.035),
    P(Gx.ico0, 0x1d1d22, 0.06, 0.94, -0.15, 0, 0, 0, 0.02), P(Gx.ico0, 0x1d1d22, -0.06, 0.94, -0.15, 0, 0, 0, 0.02),
    P(new THREE.ConeGeometry(0.17, 0.42, 8), WHITE, 0, 0.66, -0.12, Math.PI + 0.25, 0, 0), P(Gx.ico1, WHITE, 0, 0.8, -0.13, 0, 0, 0, 0.13, 0.08, 0.06),
    P(new THREE.ConeGeometry(0.2, 0.62, 10), 0xd62828, 0, 1.28, 0.04, -0.18, 0, 0), P(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10), 0xb71c1c, 0, 1.0, 0.01),
    P(Gx.cyl6, 0x2a9d8f, 0.22, 0.65, -0.08, 0.6, 0, -0.4, 0.06, 0.28, 0.06), P(Gx.cyl6, 0x2a9d8f, -0.22, 0.65, -0.08, 0.6, 0, 0.4, 0.06, 0.28, 0.06),
    P(Gx.ico1, 0xf1c9a5, 0.15, 0.55, -0.2, 0, 0, 0, 0.05), P(Gx.ico1, 0xf1c9a5, -0.15, 0.55, -0.2, 0, 0, 0, 0.05),
    P(Gx.box, 0x1d1d22, 0, 0.45, -0.26, 0, 0, 0, 0.14, 0.16, 0.14), P(Gx.box, 0xffd166, 0, 0.45, -0.26, 0, 0, 0, 0.1, 0.11, 0.15),
  ], 0.03);
}
// ---------------- tiny whoop: ducted micro quad (generic, no brand marks) ----------------
// built about 3x real size so it reads on screen: 0.78 across. Props are separate (they spin).
function whoopFrameGeo(col) {
  const parts = [], D = 0.27;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const duct = new THREE.CylinderGeometry(0.16, 0.16, 0.09, 14, 1, true);
    parts.push(P(duct, 0x1d1d22, sx * D, 0, sz * D), P(new THREE.TorusGeometry(0.16, 0.014, 4, 14), 0x2b2d31, sx * D, 0.045, sz * D, Math.PI / 2, 0, 0), P(new THREE.TorusGeometry(0.16, 0.014, 4, 14), 0x2b2d31, sx * D, -0.045, sz * D, Math.PI / 2, 0, 0));
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5; parts.push(P(Gx.box, 0x2b2d31, sx * D + Math.cos(a) * 0.08, -0.04, sz * D + Math.sin(a) * 0.08, 0, -a, 0, 0.16, 0.012, 0.012)); }   // motor mount spokes
    parts.push(cylP(8, 0x868e96, 0.035, 0.035, 0.05, sx * D, -0.02, sz * D));   // motor bell
    parts.push(P(Gx.box, 0x2b2d31, sx * D * 0.5, -0.03, sz * D * 0.5, 0, sx * sz > 0 ? -Math.PI / 4 : Math.PI / 4, 0, 0.05, 0.02, 0.38));   // arm
  }
  parts.push(P(Gx.box, 0x2b2d31, 0, -0.02, 0, 0, 0, 0, 0.16, 0.03, 0.16), P(Gx.box, 0x2a9d8f, 0, 0.005, 0, 0, 0, 0, 0.12, 0.02, 0.12));   // flight controller
  parts.push(P(Gx.ico1, col, 0, 0.06, -0.02, 0, 0, 0, 0.1, 0.07, 0.12), P(Gx.box, col, 0, 0.03, 0.05, 0, 0, 0, 0.12, 0.05, 0.08));   // canopy
  parts.push(cylP(10, 0x1d1d22, 0.03, 0.035, 0.04, 0, 0.07, -0.12, -1.25, 0, 0), cylP(10, 0x5bc0eb, 0.018, 0.018, 0.01, 0, 0.078, -0.14, -1.25, 0, 0));   // FPV camera, tilted up
  parts.push(P(Gx.box, 0x3a3f47, 0, -0.075, 0.02, 0, 0, 0, 0.09, 0.05, 0.2), P(Gx.box, 0xffd166, 0, -0.075, 0.07, 0, 0, 0, 0.092, 0.052, 0.04));   // 1S battery strapped underneath
  parts.push(cylP(4, 0x1d1d22, 0.006, 0.006, 0.18, 0, 0.12, 0.12, -0.6, 0, 0));   // whip antenna
  return merge(parts, 0.0);
}
const whoopPropGeo = merge([P(Gx.box, 0x9aa1a8, 0, 0, 0, 0, 0, 0, 0.28, 0.008, 0.035), P(Gx.box, 0x9aa1a8, 0, 0, 0, 0, Math.PI / 2, 0, 0.28, 0.008, 0.035)], 0);
const whoopLedGeo = (() => { const g = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.push(P(Gx.box, 0, sx * 0.27, -0.05, sz * 0.27 + (sz < 0 ? 0.15 : -0.15), 0, 0, 0, 0.05, 0.015, 0.03)); return merge2([], g); })();
