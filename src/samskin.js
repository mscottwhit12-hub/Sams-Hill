// =====================================================================
//  SAM'S BODY — one continuous, medium-poly skinned mesh (torso, neck, four
//  legs, paws and tail) instead of separate tubes that interpenetrate.
//  • Weights come from each vertex's distance to the actual bones (envelope
//    skinning) and are then diffused across the surface, so the legs blend
//    into the shoulders and hips, the shoulder blades slide under the skin,
//    and the belly skin moves on its own bone.
//  • Smooth shading with per-vertex colour.
//  • Corrective shapes keep joints from collapsing (elbow/knee/hock/wrist
//    fills) and muscles bulge when they work (triceps, thigh, calf).
// =====================================================================
const matSamSmooth = finish(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 'fur');   // faceted, like the reference
const SAM_FLAT = true;   // keep each facet's own colour (no welding of colours)
// a smooth loft: stations resampled with Catmull-Rom so the silhouette is round, not stepped
function loftSmooth(st, sides, sub, jit, seed) {
  const S = [];
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[Math.max(0, i - 1)], b = st[i], c = st[i + 1], d = st[Math.min(st.length - 1, i + 2)];
    for (let k = 0; k < sub; k++) { const t = k / sub, t2 = t * t, t3 = t2 * t; S.push(b.map((_, j) => 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3))); }
  }
  S.push(st[st.length - 1]);
  let rs = seed * 9301 + 49297; const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  const pos = [], idx = [], n = S.length;
  for (let i = 0; i < n; i++) { const [z, cx, cy, rx, ry] = S[i]; for (let j = 0; j < sides; j++) { const a = j / sides * TAU + Math.PI / 2, k = 1 + (rnd() - 0.5) * jit * 2; pos.push(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, z); } }
  const c0 = pos.length / 3; pos.push(S[0][1], S[0][2], S[0][0] - 0.004); const c1 = c0 + 1; pos.push(S[n - 1][1], S[n - 1][2], S[n - 1][0] + 0.004);
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = (i + 1) * sides + j, d = (i + 1) * sides + (j + 1) % sides; idx.push(a, b, c, b, d, c); }
  for (let j = 0; j < sides; j++) { idx.push(c0, (j + 1) % sides, j); idx.push(c1, (n - 1) * sides + j, (n - 1) * sides + (j + 1) % sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return g;
}
// smooth normals for a non-indexed mesh by welding coincident positions
function smoothNormals(g) {
  const p = g.attributes.position.array, n = new Float32Array(p.length), acc = new Map(), keys = [];
  g.computeVertexNormals(); const fn = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) { const k = Math.round(p[i] * 2000) + ',' + Math.round(p[i + 1] * 2000) + ',' + Math.round(p[i + 2] * 2000); keys.push(k); const a = acc.get(k) || [0, 0, 0]; a[0] += fn[i]; a[1] += fn[i + 1]; a[2] += fn[i + 2]; acc.set(k, a); }
  keys.forEach((k, v) => { const a = acc.get(k), l = Math.hypot(a[0], a[1], a[2]) || 1; n[v * 3] = a[0] / l; n[v * 3 + 1] = a[1] / l; n[v * 3 + 2] = a[2] / l; });
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  if (g.attributes.color && !SAM_FLAT) {   // shared colour at shared points, so smooth shading isn't broken up into facets by colour
    const c = g.attributes.color.array, ca = new Map();
    keys.forEach((k, v) => { const a = ca.get(k) || [0, 0, 0, 0]; a[0] += c[v * 3]; a[1] += c[v * 3 + 1]; a[2] += c[v * 3 + 2]; a[3]++; ca.set(k, a); });
    keys.forEach((k, v) => { const a = ca.get(k); c[v * 3] = a[0] / a[3]; c[v * 3 + 1] = a[1] / a[3]; c[v * 3 + 2] = a[2] / a[3]; });
  }
  return g;
}
// build the single body mesh. parts: { geo (indexed or not), paint, xf (Matrix4 into body space), cand: [bones], aff: [affinity per cand], id }
function buildBodyMesh(body, parts, bones, extraWeights) {
  const _m = new THREE.Matrix4().copy(body.matrixWorld).invert(), bpos = new Map();
  // each bone as a segment (joint → its child joint), in body space
  const seg = bones.map(b => {
    const a = new V3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(_m);
    const ch = b.userData.tip ? b.userData.tip.clone().applyMatrix4(b.matrixWorld).applyMatrix4(_m) : (() => { const c = b.children.find(x => x.isBone && !x.userData.side); return c ? new V3().setFromMatrixPosition(c.matrixWorld).applyMatrix4(_m) : a.clone().add(new V3(0, -0.04, 0)); })();
    bpos.set(b, a); return { a, b: ch };
  });
  const P = [], C = [], partId = [], cand = [];
  for (const pt of parts) {
    const g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo, pa = g.attributes.position.array;
    const col = new Float32Array(pa.length); paintInto(col, pa, 0, pa.length / 3, pt.paint, 0.02);
    const v = new V3();
    for (let i = 0; i < pa.length; i += 3) { v.set(pa[i], pa[i + 1], pa[i + 2]).applyMatrix4(pt.xf); P.push(v.x, v.y, v.z); C.push(col[i], col[i + 1], col[i + 2]); partId.push(pt.id); }
    cand.push(...new Array(pa.length / 3).fill(pt));
  }
  const N = P.length / 3;
  // weld coincident vertices so weights, colours and normals are shared (no seams within a part)
  const key = i => Math.round(P[i * 3] * 4000) + ',' + Math.round(P[i * 3 + 1] * 4000) + ',' + Math.round(P[i * 3 + 2] * 4000) + ',' + partId[i];
  const uidOf = new Int32Array(N), uids = new Map(), rep = [];
  for (let i = 0; i < N; i++) { const k = key(i); let u = uids.get(k); if (u == null) { u = rep.length; uids.set(k, u); rep.push(i); } uidOf[i] = u; }
  const U = rep.length;
  // envelope weights per unique vertex
  const W = new Array(U), v = new V3(), q = new V3();
  for (let u = 0; u < U; u++) {
    const i = rep[u], pt = cand[i]; v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    const w = new Map();
    pt.cand.forEach((b, k) => {
      const s = seg[bones.indexOf(b)], ab = q.subVectors(s.b, s.a), t = clamp(v.clone().sub(s.a).dot(ab) / Math.max(1e-6, ab.lengthSq()), 0, 1);
      const d = v.distanceTo(s.a.clone().addScaledVector(ab, t));
      w.set(bones.indexOf(b), (pt.aff[k] || 1) / Math.pow(d + 0.025, 4));
    });
    if (extraWeights) extraWeights(v, pt, w, bones);
    W[u] = w;
  }
  // diffuse weights over the surface (edge neighbours) so transitions are wide and soft
  const nb = Array.from({ length: U }, () => new Set());
  for (let t = 0; t < N; t += 3) { const a = uidOf[t], b = uidOf[t + 1], c = uidOf[t + 2]; nb[a].add(b).add(c); nb[b].add(a).add(c); nb[c].add(a).add(b); }
  const norm = w => { let s = 0; for (const x of w.values()) s += x; for (const [k, x] of w) w.set(k, x / s); return w; };
  W.forEach(norm);
  for (let it = 0; it < 3; it++) {
    const W2 = W.map((w, u) => { const o = new Map(); for (const [k, x] of w) o.set(k, x * 0.5); const s = 0.5 / Math.max(1, nb[u].size); for (const n2 of nb[u]) for (const [k, x] of W[n2]) o.set(k, (o.get(k) || 0) + x * s); return o; });
    for (let u = 0; u < U; u++) W[u] = W2[u];
  }
  const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
  for (let u = 0; u < U; u++) {
    const top = [...W[u].entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, x) => a + x[1], 0);
    W[u] = top.map(([k, x]) => [k, x / s]);
  }
  for (let i = 0; i < N; i++) { const t = W[uidOf[i]]; for (let k = 0; k < 4; k++) { si[i * 4 + k] = t[k] ? t[k][0] : 0; sw[i * 4 + k] = t[k] ? t[k][1] : 0; } }
  // shared colour per welded vertex (smooth shading reads better with smooth colour)
  const cAcc = new Float32Array(U * 3), cN = new Float32Array(U);
  for (let i = 0; i < N; i++) { const u = uidOf[i]; cAcc[u * 3] += C[i * 3]; cAcc[u * 3 + 1] += C[i * 3 + 1]; cAcc[u * 3 + 2] += C[i * 3 + 2]; cN[u]++; }
  const col = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const u = uidOf[i]; for (let k = 0; k < 3; k++) col[i * 3 + k] = SAM_FLAT ? C[i * 3 + k] : cAcc[u * 3 + k] / cN[u]; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.userData.partId = partId; g.userData.bpos = bpos;
  smoothNormals(g);
  return g;
}
// corrective / muscle shapes: push vertices of one part outward from a limb axis around a centre
function addShape(g, spec) {
  const p = g.attributes.position.array, N = p.length / 3, d = new Float32Array(N * 3), v = new V3(), r = new V3();
  for (let i = 0; i < N; i++) {
    if (g.userData.partId[i] !== spec.part) continue;
    v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).sub(spec.c);
    const along = v.dot(spec.axis); r.copy(v).addScaledVector(spec.axis, -along); const rl = r.length(); if (rl < 1e-5) continue; r.divideScalar(rl);
    const k = Math.exp(-(along * along) / (2 * spec.w * spec.w)), dir = spec.pref ? 0.35 + 0.65 * Math.max(0, r.dot(spec.pref)) : 1;
    const amt = spec.amt * k * dir * rl;
    d[i * 3] = r.x * amt; d[i * 3 + 1] = r.y * amt; d[i * 3 + 2] = r.z * amt;
  }
  g.morphTargetsRelative = true;   // shapes are offsets from the rest pose
  (g.morphAttributes.position = g.morphAttributes.position || []).push(new THREE.BufferAttribute(d, 3));
  return g.morphAttributes.position.length - 1;
}

// drive the corrective & muscle shapes from the joint angles and the load on each leg
function driveShapes(dt, wRun) {
  const inf = cat.bodyMesh.morphTargetInfluences; if (!inf) return;
  const set = (i, v) => { if (i == null) return; v = DEBUG.noMorph ? 0 : clamp(v, 0, 1); inf[i] += (v - inf[i]) * damp(22, dt); };
  for (const L of cat.legs) {
    const S = L.shapes, j = L.j, load = L.lw * wRun;
    if (L.front) {
      const el = clamp(-j[1].rotation.x / 1.4, 0, 1);
      set(S.elbow, el); set(S.wrist, -j[2].rotation.x / 1.5); set(S.triceps, load * 0.9 + el * 0.3); set(S.shoulder, Math.abs(j[0].rotation.x) / 1.2 * 0.8);
    } else {
      const kf = clamp((-j[1].rotation.x - 0.5) / 1.3, 0, 1);
      set(S.knee, kf); set(S.hock, (j[2].rotation.x - 0.4) / 1.1); set(S.thigh, load + kf * 0.3); set(S.calf, load * (0.4 + 0.6 * clamp((L.roll || 0) / 0.6, 0, 1))); set(S.hip, (j[0].rotation.x - 0.3) / 0.8);
    }
  }
}
