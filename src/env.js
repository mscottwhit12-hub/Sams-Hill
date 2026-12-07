// =====================================================================
//  WORLD SHAPE — downhill outdoors, flat indoors, with an optional gentle
//  side-to-side road bend (the neighbourhood "peanut"). Height is integrated
//  analytically relative to Sam so it stays precise however far he runs.
//  Every stage sets ENV; the GPU mirrors it through uniforms.
// =====================================================================
const C = 0.0004, HALF = 7, LIM = HALF - 0.6, FAR = -170, NEAR = 14, RANGE = NEAR - FAR, SPAWN_Z = -155;
const LANES = [-5.2, -2.6, 0, 2.6, 5.2];
const DB = 0.17, DA = [0.08, 0.05, 0.06], DF = [0.004, 0.011, 0.0023], DP = [0, 1, 2];
const DK = DA.map((a, i) => a / DF[i]);
const dC = [0, 0, 0], dS = [0, 0, 0];
const ENV = { desc: 1, hill: 1, wave: 1, curv: 1, bend: 0, bendTarget: 0, style: 0, snow: 0, indoor: false };
let scroll = 0, slopeNow = DB, slopeRaw = DB;
function updateHill() {
  for (let i = 0; i < 3; i++) { const a = DF[i] * scroll + DP[i]; dC[i] = Math.cos(a); dS[i] = Math.sin(a); }
  slopeRaw = DB + DA[0] * dS[0] + DA[1] * dS[1] + DA[2] * dS[2]; slopeNow = slopeRaw * ENV.desc;
}
updateHill();
const descent = z => { let y = DB * z; for (let i = 0; i < 3; i++) y += DK[i] * (dC[i] * Math.cos(DF[i] * z) + dS[i] * Math.sin(DF[i] * z) - dC[i]); return y; };
const wave = zw => 0.5 * Math.sin(zw * 0.031) + 0.3 * Math.sin(zw * 0.083 + 1.3);
function hillH(x, zw) {
  const e = Math.abs(x) - HALF - 1; if (e <= 0) return 0;
  const r = Math.min(1, e / 8);
  const n = 2.4 + 1.6 * Math.sin(zw * 0.045 + x * 0.09) + 1.1 * Math.sin(zw * 0.12 - x * 0.17) + 0.8 * Math.sin(x * 0.23 + zw * 0.021);
  return r * Math.max(0.2, n) * (1 + e * 0.04) + e * 0.06;
}
const surfY = (x, z) => { const zw = z - scroll; return ENV.desc * descent(z) - C * ENV.curv * z * z + ENV.wave * wave(zw) + ENV.hill * hillH(x, zw); };
const slopeAt = (x, z) => -Math.atan(surfY(x, z + 0.5) - surfY(x, z - 0.5));
const bendX = z => ENV.bend * z * z;                       // sideways road curve (render only; gameplay lanes stay straight)
const bendYaw = z => Math.atan(2 * ENV.bend * z);
const f1 = v => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const v3s = a => `vec3(${a.map(f1).join(',')})`;
const GLSL_TERRAIN = `
uniform float uScroll; uniform vec3 uDC; uniform vec3 uDS; uniform vec4 uEnv; uniform float uBend;
float descent(float z){ vec3 f = ${v3s(DF)}*z; return ${f1(DB)}*z + dot(${v3s(DK)}, uDC*cos(f) + uDS*sin(f) - uDC); }
float wv(float zw){ return 0.5*sin(zw*0.031) + 0.3*sin(zw*0.083+1.3); }
float hl(float x, float zw){
  float e = abs(x) - ${f1(HALF + 1)}; if (e <= 0.0) return 0.0;
  float r = min(1.0, e/8.0);
  float n = 2.4 + 1.6*sin(zw*0.045 + x*0.09) + 1.1*sin(zw*0.12 - x*0.17) + 0.8*sin(x*0.23 + zw*0.021);
  return r*max(0.2, n)*(1.0 + e*0.04) + e*0.06;
}
float surf(float x, float z){ float zw = z - uScroll; return uEnv.x*descent(z) - ${f1(C)}*uEnv.w*z*z + uEnv.z*wv(zw) + uEnv.y*hl(x, zw); }
float bendX(float z){ return uBend * z * z; }
`;
const U = { uScroll: { value: 0 }, uTime: { value: 0 }, uDC: { value: new V3() }, uDS: { value: new V3() }, uSnap: { value: 0 }, uBaseK: { value: 0 },
  uEnv: { value: new THREE.Vector4(1, 1, 1, 1) }, uBend: { value: 0 }, uNight: { value: 0 }, uPatio: { value: new THREE.Vector2(1e7, 1e7) } };
function syncUniforms() {
  U.uScroll.value = scroll; U.uDC.value.set(dC[0], dC[1], dC[2]); U.uDS.value.set(dS[0], dS[1], dS[2]);
  const k = Math.floor(scroll); U.uSnap.value = scroll - k; U.uBaseK.value = k;
  U.uEnv.value.set(ENV.desc, ENV.hill, ENV.wave, ENV.curv); U.uBend.value = ENV.bend;
}
// basement alternates finished / unfinished every 60 m of hallway
const ZONE_LEN = 60;
const zoneAt = z => { const k = Math.round(z - scroll); return (((k / ZONE_LEN) % 2) + 2) % 2 >= 1 ? 1 : 0; };

// ---------------- faceted ground: one shader, several looks (meadow, lawn, basement, road), snow overlay ----------------
const GW = 110;
const GU = {
  uTA: { value: new THREE.Color() }, uTB: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() },
  uTA2: { value: new THREE.Color() }, uTB2: { value: new THREE.Color() }, uEdge2: { value: new THREE.Color() },
  uO1: { value: new THREE.Color() }, uO2: { value: new THREE.Color() }, uWalk: { value: new THREE.Color() },
  uStyle: { value: 0 }, uSnow: { value: 0 }
};
const groundMat = new THREE.MeshLambertMaterial({ flatShading: true });
groundMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, U, GU);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
${GLSL_TERRAIN}
uniform float uSnap, uBaseK, uStyle, uSnow; uniform vec2 uPatio; uniform vec3 uTA, uTB, uEdge, uTA2, uTB2, uEdge2, uO1, uO2, uWalk;
flat varying vec3 vGC;
float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
    .replace('#include <begin_vertex>', `
      float gx = position.x, gz = position.z + uSnap;
      float ki = floor(position.z + 0.5) - uBaseK;
      float ax = abs(gx);
      float rnd = h21(vec2(floor(gx + 0.5), mod(ki, 1013.0)));
      float pat = step(uPatio.x, ki) * step(ki, uPatio.y) * step(ax, ${f1(HALF + 2.0)});   // paved patio section (world range in uPatio)
      float off = pat > 0.5 ? 0.0 : ax > ${f1(HALF + 1.4)} ? (rnd - 0.5) * 0.5 * uEnv.y : (rnd - 0.5) * 0.05 * uEnv.z;
      vec3 transformed = vec3(gx + bendX(gz), surf(gx, gz) + off, gz);
      float zone = (uStyle > 1.5 && uStyle < 2.5) ? step(1.0, mod(floor(ki / ${f1(ZONE_LEN)}), 2.0)) : 0.0;
      vec3 tA = mix(uTA, uTA2, zone), tB = mix(uTB, uTB2, zone), ed = mix(uEdge, uEdge2, zone);
      vec3 col; float onTrack = 0.0;
      if (ax < ${f1(HALF - 0.45)}) {
        onTrack = 1.0;
        if (uStyle < 0.5) col = mod(floor(ki / 5.0), 2.0) > 0.5 ? tA : tB;                       // meadow: mown stripes
        else if (uStyle < 1.5) col = mix(tA, tB, step(0.5, fract(ki / 8.0 + floor(gx / 3.5) * 0.5)));  // lawn: checker mowing
        else if (uStyle < 2.5) {                                                                    // carpet / concrete (+ rugs, floor drains)
          col = mix(tA, tB, rnd * (zone > 0.5 ? 1.0 : 0.6));
          float kz = mod(ki, ${f1(ZONE_LEN)});
          if (zone < 0.5 && kz > 18.0 && kz < 31.0 && ax < 4.6) col = (ax > 3.8 || kz < 19.0 || kz > 30.0) ? uWalk * 0.7 : mix(uWalk, uO2, step(0.5, fract((gx + ki) / 4.0)));
          if (zone > 0.5 && abs(kz - 40.0) < 0.6 && abs(gx + 2.0) < 0.6) col = vec3(0.3, 0.3, 0.3);
          if (zone > 0.5 && mod(ki, 12.0) < 1.0) col *= 0.82;                                     // slab joints
        }
        else {                                                                                      // asphalt: dashed centre line, crosswalks
          col = mix(tA, tB, rnd * 0.7);
          if (mod(ki, 170.0) < 4.0 && mod(floor(gx + 0.5), 2.0) < 0.5) col = vec3(0.9, 0.9, 0.88);
          if (mod(ki, 47.0) < 1.0 && abs(gx - 2.0) < 0.6) col = vec3(0.25, 0.26, 0.28);
        }
      } else if (ax < ${f1(HALF + 0.9)}) col = ed;                                                 // dirt path / mulch / baseboard / curb
      else if (uStyle > 2.5 && ax < ${f1(HALF + 3.0)}) col = uWalk * (0.95 + rnd * 0.1);          // sidewalk
      else { float n = 0.5 + 0.5 * sin(gx * 0.31 + ki * 0.05) * sin(ki * 0.13 - gx * 0.07); col = mix(uO1, uO2, n); }
      if (pat > 0.5) {   // 2x2 flagstone pavers in three warm tones, a brick soldier course round the edge
        float pv = h21(vec2(floor(gx / 2.0 + 0.5), floor(ki / 2.0)));
        col = pv < 0.33 ? vec3(0.72, 0.66, 0.57) : pv < 0.66 ? vec3(0.64, 0.58, 0.50) : vec3(0.78, 0.73, 0.64);
        if (ax > ${f1(HALF + 0.5)} || ki < uPatio.x + 1.0 || ki > uPatio.y - 1.0) col = vec3(0.55, 0.30, 0.22) * (0.92 + rnd * 0.12);
        onTrack = 1.0;
      }
      vec3 snowC = vec3(0.93, 0.95, 1.0) * (0.95 + rnd * 0.05);
      float sk = uSnow * (onTrack > 0.5 ? (uStyle > 2.5 ? 0.22 : 0.85) : 1.0);
      col = mix(col, snowC, sk);
      vGC = col * (0.9 + rnd * 0.2);`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nflat varying vec3 vGC;')
    .replace('#include <color_fragment>', 'diffuseColor.rgb *= vGC;');
};
const gGeo = new THREE.PlaneGeometry(GW, RANGE, GW, RANGE);
gGeo.rotateX(-Math.PI / 2); gGeo.translate(0, 0, (NEAR + FAR) / 2);
const ground = new THREE.Mesh(gGeo, groundMat);
ground.receiveShadow = true; ground.frustumCulled = false;
scene.add(ground);
