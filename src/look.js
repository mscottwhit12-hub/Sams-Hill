// =====================================================================
//  LOOK — everything that gives surfaces their matte, hand-made finish:
//  • one tiling 256² texture painted in code (plaster grain, wood streaks,
//    mottling, woven/fur strokes), laid on every model in object space and
//    along each part's own length, so no model needs UVs
//  • lighting baked into every model's vertex colours (ambient occlusion
//    traced through a small voxel grid when the model is built)
//  • soft light: gentle terminator, sky-coloured rim, light through leaves;
//    a separate glossy finish for paint, metal and glass
//  • bloom, sun rays, colour grade and vignette in one post pass
// =====================================================================
const LOOK = { uSurf: { value: null }, uSkyT: { value: new THREE.Color(0x4f9fe0) }, uSkyH: { value: new THREE.Color(0xd4ecf7) }, uWind: { value: 1 }, uCloud: { value: 1 }, uLT: { value: 0 } };
const surfTex = (() => {
  const N = 256, out = new Uint8Array(N * N * 4);
  let sd = 20261; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const layer = (fx, fy) => {   // tiling value noise with fx × fy cells
    const g = new Float32Array(fx * fy).map(() => rnd()), o = new Float32Array(N * N);
    for (let y = 0; y < N; y++) { const v = y / N * fy, y0 = Math.floor(v), ty = v - y0, sy = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < N; x++) { const u = x / N * fx, x0 = Math.floor(u), tx = u - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % fx, y1 = (y0 + 1) % fy;
        o[y * N + x] = (g[y0 * fx + x0] * (1 - sx) + g[y0 * fx + x1] * sx) * (1 - sy) + (g[y1 * fx + x0] * (1 - sx) + g[y1 * fx + x1] * sx) * sy; } }
    return o;
  };
  const sum = (...ls) => { const o = new Float32Array(N * N); for (const [k, fx, fy] of ls) { const l = layer(fx, fy); for (let i = 0; i < o.length; i++) o[i] += l[i] * k; } return o; };
  const height = sum([0.5, 24, 24], [0.6, 64, 64], [0.7, 128, 128]), wood = sum([1, 12, 2], [0.9, 40, 3], [0.6, 110, 6]), blot = sum([1, 4, 4], [0.7, 9, 9], [0.45, 20, 20], [0.25, 48, 48]), stroke = sum([0.8, 40, 7], [1, 90, 14], [0.4, 128, 40]);
  // the grain is stored already lit from the upper left, so flat paint reads as plaster or paper
  const grain = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) grain[y * N + x] = height[y * N + x] - height[((y + 1) % N) * N + (x + 1) % N] + 0.25 * height[y * N + x];
  [grain, wood, blot, stroke].forEach((l, ch) => {
    let m = 0, s = 0; for (const v of l) m += v; m /= l.length; for (const v of l) s += (v - m) * (v - m); s = Math.sqrt(s / l.length);
    for (let i = 0; i < l.length; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, 127.5 + (l[i] - m) / s * 42));
  });
  const t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
})();
LOOK.uSurf.value = surfTex;

// lay the finish on a Lambert material (on top of whatever hook it already has). kind: 'matte' | 'gloss' | 'fur' | 'leaf' | 'grass'
function finish(mat, kind = 'matte') {
  const prev = Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null, id = kind + '#' + (finish.n = (finish.n || 0) + 1);
  mat.customProgramCacheKey = () => id + (GFX.plain ? '-plain' : '');
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    if (GFX.plain) return;   // the self-check falls back to stock shading if a graphics card can't cope
    Object.assign(sh.uniforms, LOOK);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aDir; varying vec3 vOP; varying vec3 vPD; ${kind === 'leaf' ? 'uniform float uLT, uWind;' : ''}`)
      .replace('#include <project_vertex>', `vOP = position; vPD = aDir;
      ${kind === 'leaf' ? `{ vec2 ip = vec2(0.0);
        #ifdef USE_INSTANCING
          ip = instanceMatrix[3].xz;
        #endif
        float lf = smoothstep(0.6, 5.0, position.y) * uWind, ph = uLT * 1.5 + ip.x * 0.35 + position.x * 0.5;
        transformed.x += lf * (0.09 * sin(ph) + 0.035 * sin(ph * 2.7 + position.y * 1.9)); transformed.z += lf * 0.05 * cos(ph * 1.3 + position.y); }` : ''}
      #include <project_vertex>`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vOP; varying vec3 vPD; uniform sampler2D uSurf; uniform vec3 uSkyT, uSkyH; float lkLeaf = 0.0;
vec2 lkUV(vec3 p, vec3 n){   // across / along the part
  vec3 a = abs(n), d = vPD; float dl = length(d);
  if (dl > 0.3) { d /= dl; vec3 s = cross(n, d); float sl = length(s); if (sl > 0.35) return vec2(dot(p, s / sl), dot(p, d)); }
  return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy;
}`)
      .replace('#include <normal_fragment_begin>', `
      { vec3 on = cross(dFdx(vOP), dFdy(vOP)); float ol = length(on); on = ol > 1e-12 ? on / ol : vec3(0.0, 1.0, 0.0);
        vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), sat = (mx - mn) / (mx + 1e-3), gr = c.g / (c.r + 1e-3), bg = c.b / (c.g + 1e-3);
        ${kind === 'fur' ? `
        vec2 uv = lkUV(vOP, on); if (length(vPD) < 0.5) uv = abs(on.x) > abs(on.y) ? vOP.yz : vOP.xz;
        vec4 f1 = texture2D(uSurf, uv * vec2(3.2, 3.4)), f2 = texture2D(uSurf, uv * vec2(6.5, 7.0) + 0.37);
        float light = smoothstep(0.02, 0.3, mx);
        diffuseColor.rgb *= clamp(1.0 + light * ((f1.a - 0.5) * 0.2 + (f2.a - 0.5) * 0.34 + (f1.b - 0.5) * 0.16), 0.5, 1.5);`
      : `
        float wood = smoothstep(0.2, 0.32, gr) * smoothstep(0.98, 0.8, gr) * smoothstep(0.86, 0.6, bg) * smoothstep(0.3, 0.5, sat) * step(0.75, length(vPD));   // half-length direction = 'not timber' (card, skin, cloth)
        lkLeaf = smoothstep(1.12, 1.4, gr) * smoothstep(0.85, 0.6, bg);
        float grey = smoothstep(0.3, 0.12, sat) * smoothstep(0.85, 0.5, mx);
        vec2 uv = lkUV(vOP, on);
        vec4 t1 = texture2D(uSurf, uv * 0.33), t2 = texture2D(uSurf, uv * 1.45 + 0.37);
        float det = 1.0 + ${kind === 'gloss' ? '0.25 * ' : ''}((t1.b - 0.5) * 0.3 + (t2.r - 0.5) * 0.26 + wood * ((t1.g - 0.5) * 0.85 + (t2.g - 0.5) * 0.4) + lkLeaf * ((t2.b - 0.5) * 0.75 + (t1.b - 0.5) * 0.3) + grey * ((t2.r - 0.5) * 0.45 + (t2.b - 0.5) * 0.35));
        diffuseColor.rgb *= clamp(det, 0.4, 1.7);`}
      }
      #include <normal_fragment_begin>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 Vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(abs(dot(normal, Vd)), 0.0, 1.0), 3.0);
        vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); float up = dot(normal, upV);
        #if NUM_DIR_LIGHTS > 0
          vec3 Ld = directionalLights[0].direction, Lc = directionalLights[0].color; float nl = dot(normal, Ld);
          float term = smoothstep(-0.45, 0.05, nl) * (1.0 - smoothstep(0.05, 0.6, nl));
          reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI * Lc * vec3(1.0, 0.78, 0.6) * term * ${kind === 'gloss' ? '0.05' : '0.16'};
          reflectedLight.directDiffuse += diffuseColor.rgb * RECIPROCAL_PI * Lc * vec3(1.0, 1.0, 0.45) * max(0.0, -nl) * lkLeaf * 0.42;   // sun through leaves
          ${kind === 'gloss' ? `vec3 Hd = normalize(Ld + Vd); totalEmissiveRadiance += Lc * (0.32 * pow(max(dot(normal, Hd), 0.0), 90.0) + 0.05 * pow(max(dot(normal, Hd), 0.0), 14.0));` : ''}
        #endif
        ${kind === 'gloss' ? `vec3 Rd = reflect(-Vd, normal); float ry = dot(Rd, upV);
        vec3 env = mix(uSkyH * 0.55, mix(uSkyH, uSkyT, smoothstep(0.0, 0.7, ry)), smoothstep(-0.12, 0.05, ry)); totalEmissiveRadiance += env * (0.018 + 0.05 * smoothstep(0.05, 0.4, diffuseColor.r + diffuseColor.g + diffuseColor.b) + 0.32 * fr);`
      : `totalEmissiveRadiance += diffuseColor.rgb * mix(uSkyH, vec3(1.0), 0.25) * fr * (0.35 + 0.35 * up) * ${kind === 'fur' ? '1.15' : '0.55'};`}
      }`);
  };
  return mat;
}

// ---------------- baked light: ambient occlusion through a voxel grid ----------------
const BAKE = { grain: true, on: true, bevel: true, ms: 0 };
const AO_DIR = (() => { const o = []; const n = 26; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; o.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return o; })();
function bakeAO(pos, nor, col, k = 0.8) {
  const n = pos.length / 3; if (!BAKE.on || n < 36) return;
  const T0 = Date.now(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i++) { const a = i % 3, v = pos[i]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); if (ext > 90 || ext <= 0) return;
  const cell = Math.max(ext / 40, 0.004), nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1, vox = new Uint8Array(nx * ny * nz), ic = 1 / cell;
  const at = (x, y, z) => { const i = ((x - lo[0]) * ic + 0.5) | 0, j = ((y - lo[1]) * ic + 0.5) | 0, q = ((z - lo[2]) * ic + 0.5) | 0; return i < 0 || j < 0 || q < 0 || i >= nx || j >= ny || q >= nz ? -1 : (q * ny + j) * nx + i; };
  for (let f = 0; f < pos.length; f += 9) {
    const ax = pos[f], ay = pos[f + 1], az = pos[f + 2], ux = pos[f + 3] - ax, uy = pos[f + 4] - ay, uz = pos[f + 5] - az, wx = pos[f + 6] - ax, wy = pos[f + 7] - ay, wz = pos[f + 8] - az;
    const m = Math.min(60, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(wx, wy, wz)) * ic * 1.3) + 1);
    for (let a = 0; a <= m; a++) for (let b = 0; b <= m - a; b++) { const s = a / m, t = b / m, q = at(ax + ux * s + wx * t, ay + uy * s + wy * t, az + uz * s + wz * t); if (q >= 0) vox[q] = 1; }
  }
  const steps = 7, reach = steps * cell * 1.35, stands = lo[1] > -0.7 && lo[1] < 0.4 && ext > 0.45;
  for (let i = 0; i < n; i++) {
    const o = i * 3, f = o - o % 9, X = nor[o], Y = nor[o + 1], Z = nor[o + 2];
    // start just off the surface and a little toward the middle of the facet, so edges don't see themselves
    const cx = (pos[f] + pos[f + 3] + pos[f + 6]) / 3, cy = (pos[f + 1] + pos[f + 4] + pos[f + 7]) / 3, cz = (pos[f + 2] + pos[f + 5] + pos[f + 8]) / 3;
    const px0 = lerp(pos[o], cx, 0.1) + X * cell * 1.1, py0 = lerp(pos[o + 1], cy, 0.1) + Y * cell * 1.1, pz0 = lerp(pos[o + 2], cz, 0.1) + Z * cell * 1.1;
    let occ = 0, tot = 0;
    for (const d of AO_DIR) {
      const w = d[0] * X + d[1] * Y + d[2] * Z; if (w < 0.12) continue; tot += w;
      for (let s = 1; s <= steps; s++) {
        const t = s * cell * 1.35, q = at(px0 + d[0] * t, py0 + d[1] * t, pz0 + d[2] * t);
        if (stands && d[1] < 0 && py0 + d[1] * t < 0) { occ += w * 0.65 * (1 - t / reach * 0.7); break; }   // the ground it stands on
        if (q >= 0 && vox[q]) { occ += w * (1.05 - t / reach * 0.75); break; }
      }
    }
    const a = 1 - k * Math.min(1, occ / (tot || 1));
    col[o] *= a * (0.93 + 0.07 * a); col[o + 1] *= a * (0.96 + 0.04 * a); col[o + 2] *= Math.pow(a, 0.86);   // shade leans cool, never grey
  }
  BAKE.ms += Date.now() - T0;
}
// chamfered box: every plank, post and crate gets an edge that catches light
function chamferBox(sx, sy, sz) {
  const m = Math.min(sx, sy, sz), c = Math.min(0.05, m * 0.17), H = [sx / 2, sy / 2, sz / 2], v = [], pt = (s, a) => s.map((k, i) => k * (H[i] - (i === a ? 0 : c)));
  const tri = (a, b, d) => { const nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    if (nx * (a[0] + b[0] + d[0]) + ny * (a[1] + b[1] + d[1]) + nz * (a[2] + b[2] + d[2]) > 0) v.push(...a, ...b, ...d); else v.push(...a, ...d, ...b); };
  const S = [-1, 1];
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, d = (a + 2) % 3;
    for (const s of S) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const k = [0, 0, 0]; k[a] = s; k[b] = i; k[d] = j; return pt(k, a); }); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); }
    for (const i of S) for (const j of S) { const k1 = [0, 0, 0], k2 = [0, 0, 0]; k1[a] = -1; k2[a] = 1; k1[b] = k2[b] = i; k1[d] = k2[d] = j; const p = pt(k1, b), q = pt(k1, d), r = pt(k2, d), t = pt(k2, b); tri(p, q, r); tri(p, r, t); }
  }
  for (const i of S) for (const j of S) for (const k of S) tri(pt([i, j, k], 0), pt([i, j, k], 1), pt([i, j, k], 2));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
}

// ---------------- post: bloom + sun rays + motion blur + grade ----------------
const FX = { on: true, bloom: null, a: null, b: null, sun: new THREE.Vector3(0.5, 0.7, 0), ray: 0, pulse: 0, w: 0, h: 0 };
const FSQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const fxMat = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FSQ, fragmentShader: f, depthTest: false, depthWrite: false });
const brightMat = fxMat({ t: { value: null }, uSun: { value: FX.sun }, uAsp: { value: 1 }, uThr: { value: 0.78 }, uPx: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec3 uSun; uniform float uAsp, uThr; uniform vec2 uPx; varying vec2 vUv;
  void main(){ vec3 c = (texture2D(t, vUv + uPx).rgb + texture2D(t, vUv - uPx).rgb + texture2D(t, vUv + uPx * vec2(1.0, -1.0)).rgb + texture2D(t, vUv + uPx * vec2(-1.0, 1.0)).rgb) * 0.25;
    float l = max(c.r, max(c.g, c.b)), k = smoothstep(uThr, 1.0, l); float d = length((vUv - uSun.xy) * vec2(uAsp, 1.0));
    float ray = smoothstep(0.45, 0.95, dot(c, vec3(0.3, 0.5, 0.2))) * exp(-d * 3.2) * uSun.z;
    gl_FragColor = vec4(c * k * 0.55, ray); }`);
const rayMat = fxMat({ t: { value: null }, uSun: { value: FX.sun } }, `uniform sampler2D t; uniform vec3 uSun; varying vec2 vUv;
  void main(){ vec3 c = texture2D(t, vUv).rgb; vec2 s = (uSun.xy - vUv) * 0.052, p = vUv + s * fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.2))) * 43758.5); float r = 0.0, w = 1.0;
    if (uSun.z > 0.01) for (int i = 0; i < 16; i++) { r += texture2D(t, p).a * w; w *= 0.93; p += s; }
    gl_FragColor = vec4(c, r / 10.0); }`);
const blurMat2 = fxMat({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
  void main(){ gl_FragColor = texture2D(t, vUv) * 0.204 + (texture2D(t, vUv + d * 1.41) + texture2D(t, vUv - d * 1.41)) * 0.304 * 0.98 + (texture2D(t, vUv + d * 3.3) + texture2D(t, vUv - d * 3.3)) * 0.094; }`);
const fxScene = new THREE.Scene(), fxCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fxQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), brightMat); fxQuad.frustumCulled = false; fxScene.add(fxQuad);
function fxPass(mat, target) { fxQuad.material = mat; renderer.setRenderTarget(target); renderer.render(fxScene, fxCam); }
function fxBloom(src, w, h) {
  const bw = Math.max(2, Math.round(w / 4)), bh = Math.max(2, Math.round(h / 4));
  if (!FX.a || FX.w !== bw || FX.h !== bh) { if (FX.a) { FX.a.dispose(); FX.b.dispose(); } const o = { depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }; FX.a = new THREE.WebGLRenderTarget(bw, bh, o); FX.b = new THREE.WebGLRenderTarget(bw, bh, o); FX.w = bw; FX.h = bh; }
  brightMat.uniforms.t.value = src; brightMat.uniforms.uAsp.value = w / h; brightMat.uniforms.uPx.value.set(1 / w, 1 / h); fxPass(brightMat, FX.a);
  rayMat.uniforms.t.value = FX.a.texture; fxPass(rayMat, FX.b);
  for (const k of [1, 2.2]) { blurMat2.uniforms.t.value = FX.b.texture; blurMat2.uniforms.d.value.set(k / bw, 0); fxPass(blurMat2, FX.a); blurMat2.uniforms.t.value = FX.a.texture; blurMat2.uniforms.d.value.set(0, k / bh); fxPass(blurMat2, FX.b); }
  return FX.b.texture;
}
