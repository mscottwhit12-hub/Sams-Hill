// =====================================================================
//  SKY & TIME OF DAY — one full day every 4 stages (≈2 minutes).
//  Low-poly faceted dome with twinkling stars, sun & moon, tinted clouds,
//  window/lamp glow at night, fireflies, snowfall. Indoors swaps to room light.
// =====================================================================
const SKYU = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uNight: U.uNight, uTime: U.uTime, uSurf: LOOK.uSurf, uSunD: { value: new V3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 0.9, 0.7) }, uGlow: { value: 1 } };
const skyMat = new THREE.ShaderMaterial({
  uniforms: SKYU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uNight, uTime, uGlow; uniform vec3 uTop, uHor, uSunD, uSunC; uniform sampler2D uSurf; varying vec3 vDir;
    float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    void main(){ vec3 vD = normalize(vDir); float y = max(vD.y, 0.0), sd = max(dot(vD, uSunD), 0.0);
      vec3 col = mix(uHor, uTop, pow(clamp(y * 1.35, 0.0, 1.0), 0.62));
      vec2 cp = vD.xz / (y + 0.16);                                                     // brushed high cloud
      float ci = texture2D(uSurf, cp * vec2(0.05, 0.12) + uTime * 0.0006).b * 0.6 + texture2D(uSurf, cp * vec2(0.11, 0.32) - uTime * 0.0004).a * 0.4;
      col = mix(col, mix(uHor, uSunC, 0.45), smoothstep(0.52, 0.8, ci) * 0.5 * smoothstep(0.03, 0.22, y) * (1.0 - uNight * 0.85));
      col = mix(col, uSunC, clamp(uGlow * (0.55 * pow(sd, 26.0) + 0.28 * pow(sd, 5.0) * (1.0 - y * 0.7)), 0.0, 0.85));
      col *= 1.0 + (texture2D(uSurf, gl_FragCoord.xy / 256.0).r - 0.5) * 0.012;           // a breath of grain, so gradients never band
      if (uNight > 0.01 && vD.y > 0.02) {
        vec3 c = floor(vD * 160.0); float r = h(c);
        if (r > 0.9965) { vec3 f = fract(vD * 160.0) - 0.5; float d = length(f);
          float tw = 0.6 + 0.4 * sin(uTime * (2.0 + r * 5.0) + r * 40.0);
          col += vec3(1.0, 0.97, 0.9) * smoothstep(0.38, 0.0, d) * uNight * tw * smoothstep(0.02, 0.25, vD.y); }
      }
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`
});
const skyDome = new THREE.Mesh(new THREE.IcosahedronGeometry(700, 3), skyMat);
skyDome.renderOrder = -10; skyDome.frustumCulled = false; scene.add(skyDome);
const sunDisc = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshBasicMaterial({ color: 0xfff7dc, fog: false }));
sunDisc.scale.set(30, 30, 6); scene.add(sunDisc);
const moonDisc = new THREE.Mesh(merge([P(Gx.ico1, (c, x, y, z) => c.setHex(hash3(x, y, z) > 0.7 ? 0xc9cfdf : 0xeef1fa), 0, 0, 0)], 0.04), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
moonDisc.scale.set(18, 18, 4); scene.add(moonDisc);
const cloudMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false, emissive: 0xa9b6c4 });
const clouds = (() => {
  const parts = [];
  for (let i = 0; i < 16; i++) {
    const cx = rand(-420, 420), cy = rand(70, 150), cz = rand(-320, -600), n = 6 + randInt(5);
    for (let j = 0; j < n; j++) { const r = rand(7, 14) * (1 - 0.45 * Math.abs(j / (n - 1) - 0.5) * 2); parts.push(P(Gx.ico1, 0xffffff, cx + (j - n / 2) * 7.5 + rand(-3, 3), cy + rand(0, 5), cz + rand(-5, 5), rand(0, 3), rand(0, 3), 0, r * 1.3, r * 0.85, r)); }
  }
  const m = new THREE.Mesh(merge(parts, 0.06), cloudMat); m.frustumCulled = false; scene.add(m); return m;
})();
function farHills(pal, n, yScale) {
  const hp = [];
  for (let i = 0; i < n; i++) hp.push(P(Gx.ico1, pal[i % pal.length], rand(-520, 520), -78, -340 - rand(0, 220), rand(0, 0.4), rand(0, 3), 0, rand(90, 180), rand(28, 55) * yScale, rand(60, 100)));
  const m = new THREE.Mesh(merge(hp, 0.1), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false })); m.frustumCulled = false; scene.add(m); return m;
}
const farSummer = farHills([0x8dc47a, 0x9fd08a, 0x7fb96c], 22, 1);
const farForest = farHills([0x3f7a4a, 0x356b40, 0x4c8a52], 26, 1.25);   // New England tree line
const farWinter = farHills([0xe8eef6, 0xdbe4ef, 0xcfd9e6], 22, 1);
// glow materials: windows, lamps, fire. Driven by night factor.
const glowMat = new THREE.MeshBasicMaterial({ color: 0x3a4a5c });
const haloMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const fireMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a });
// fireflies & snow (CPU points near the camera)
function makePts(n, color, size, additive) {
  const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: dotTex, transparent: true, depthWrite: false, opacity: 0.9, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  m.frustumCulled = false; m.visible = false; scene.add(m);
  return { m, pos, vel, n };
}
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
const dotTex = dotTexture();
const flies = makePts(140, 0xd9ff7a, 0.16, true);
const snowPts = makePts(1100, 0xffffff, 0.12, false);
for (let i = 0; i < flies.n; i++) flies.pos.set([rand(-30, 30), rand(0.3, 3.5), rand(-70, 10)], i * 3);
for (let i = 0; i < snowPts.n; i++) snowPts.pos.set([rand(-40, 40), rand(0, 22), rand(-90, 12)], i * 3);
function updateParticles(dt, dz) {
  if (flies.m.visible) {
    const p = flies.pos, t = animTime;
    for (let i = 0; i < flies.n; i++) {
      const k = i * 3; p[k] += Math.sin(t * 0.9 + i) * dt * 0.6; p[k + 1] += Math.sin(t * 1.3 + i * 1.7) * dt * 0.3; p[k + 2] += dz + Math.cos(t * 0.7 + i) * dt * 0.5;
      if (p[k + 2] > 12) { p[k + 2] -= 80; p[k] = rand(-30, 30); p[k + 1] = rand(0.3, 3.5) + surfY(p[k], p[k + 2]); }
      if (p[k + 1] < surfY(p[k], p[k + 2]) + 0.2) p[k + 1] += dt * 2;
    }
    flies.m.material.opacity = 0.55 + 0.45 * Math.sin(t * 3.1);
    flies.m.geometry.attributes.position.needsUpdate = true;
  }
  if (snowPts.m.visible) {
    const p = snowPts.pos, t = animTime;
    for (let i = 0; i < snowPts.n; i++) {
      const k = i * 3; p[k] += Math.sin(t * 0.8 + i) * dt * 0.7; p[k + 1] -= dt * (1.6 + (i % 7) * 0.25); p[k + 2] += dz * 0.92;
      if (p[k + 1] < surfY(p[k], p[k + 2]) - 0.5 || p[k + 2] > 12) { p[k] = rand(-40, 40); p[k + 2] = rand(-90, 8); p[k + 1] = surfY(p[k], p[k + 2]) + rand(10, 22); }
    }
    snowPts.m.geometry.attributes.position.needsUpdate = true;
  }
}
const TOD = {
  day: { top: 0x4f9fe0, hor: 0xd4ecf7, hs: 0xfff6e8, hg: 0x6b8f3a, hi: 1.75, sun: 0xfff0d2, si: 2.7, cl: 0xffffff, ce: 0xa9b6c4 },
  dusk: { top: 0x34518f, hor: 0xf4a06a, hs: 0xffd2b0, hg: 0x5a5a3a, hi: 1.3, sun: 0xff9356, si: 1.9, cl: 0xffc7a0, ce: 0x7a5a6a },
  night: { top: 0x060c22, hor: 0x1a2646, hs: 0x7d8fc4, hg: 0x1b2433, hi: 1.0, sun: 0xa9bcff, si: 1.05, cl: 0x4a5878, ce: 0x161d30 },
  basementF: { hs: 0xfff1dc, hg: 0x7b6450, hi: 1.55, sun: 0xffe9c8, si: 1.7, bg: 0x2a2118 },
};
const _ca = new THREE.Color(), _cb = new THREE.Color(), _cc = new THREE.Color();
function mix3(out, a, b, c, wa, wb, wc) { out.setHex(a).multiplyScalar(wa).add(_ca.setHex(b).multiplyScalar(wb)).add(_cb.setHex(c).multiplyScalar(wc)); return out; }
let dayT = 0.12, nightK = 0;
const sunDir = new V3(), hemi = scene.children.find(o => o.isHemisphereLight);
const lightDir = new V3(0.4, 1, 0.3);
const wellMat = new THREE.MeshBasicMaterial({ color: 0xd4ecf7, fog: false });
function applyTimeOfDay(t, indoor) {
  dayT = ((t % 1) + 1) % 1;
  const th = TAU * dayT, e = Math.sin(th) + 0.12;
  const wd = smooth(0.05, 0.35, e), wn = smooth(0.0, -0.28, e), wk = Math.max(0, 1 - wd - wn);
  nightK = wn;
  U.uNight.value = indoor ? 0 : wn;
  sunDir.set(-0.55 * Math.cos(th), e, -0.75).normalize();
  mix3(SKYU.uTop.value, TOD.day.top, TOD.dusk.top, TOD.night.top, wd, wk, wn);
  mix3(SKYU.uHor.value, TOD.day.hor, TOD.dusk.hor, TOD.night.hor, wd, wk, wn);
  wellMat.color.copy(SKYU.uHor.value).lerp(_cc.setHex(0xffffff), 0.25 * (1 - wn));
  if (indoor) {
    const B = TOD.basementF;
    hemi.color.setHex(B.hs); hemi.groundColor.setHex(B.hg); hemi.intensity = B.hi;
    sun.color.setHex(B.sun); sun.intensity = B.si;
    scene.background.setHex(B.bg); scene.fog.color.setHex(B.bg);
    lightDir.set(0.25, 1, 0.35).normalize();
  } else {
    mix3(hemi.color, TOD.day.hs, TOD.dusk.hs, TOD.night.hs, wd, wk, wn);
    mix3(hemi.groundColor, TOD.day.hg, TOD.dusk.hg, TOD.night.hg, wd, wk, wn);
    hemi.intensity = TOD.day.hi * wd + TOD.dusk.hi * wk + TOD.night.hi * wn;
    mix3(sun.color, TOD.day.sun, TOD.dusk.sun, TOD.night.sun, wd, wk, wn);
    sun.intensity = TOD.day.si * wd + TOD.dusk.si * wk + TOD.night.si * wn;
    scene.background.copy(SKYU.uHor.value); scene.fog.color.copy(SKYU.uHor.value);
    mix3(cloudMat.color, TOD.day.cl, TOD.dusk.cl, TOD.night.cl, wd, wk, wn);
    mix3(cloudMat.emissive, TOD.day.ce, TOD.dusk.ce, TOD.night.ce, wd, wk, wn);
    if (ENV.snow > 0.5) { scene.fog.color.lerp(_cc.setHex(0xe7edf5), 0.35 * (1 - wn)); }
    // shadows follow the sun by day and the moon by night, never too low (keeps them readable)
    if (sunDir.y > 0) lightDir.copy(sunDir); else lightDir.copy(sunDir).negate().setY(Math.abs(sunDir.y) + 0.15);
    lightDir.y = Math.max(lightDir.y, 0.55); lightDir.normalize();
  }
  SKYU.uSunD.value.copy(sunDir); SKYU.uSunC.value.copy(sun.color).lerp(_cc.setHex(0xffffff), 0.25 * wd); SKYU.uGlow.value = 1 - wn;
  LOOK.uSkyT.value.copy(indoor ? _cc.setHex(0xe8c89a) : SKYU.uTop.value); LOOK.uSkyH.value.copy(indoor ? _cc.setHex(0x6b5540) : SKYU.uHor.value);
  LOOK.uCloud.value = indoor ? 0 : 1 - wn; LOOK.uWind.value = 1;
  // grade: noon is clean, dusk leans amber, night leans blue, the basement glows like tungsten
  postMat.uniforms.uSunC.value.copy(indoor ? _cc.setHex(0xffc27a) : SKYU.uSunC.value);
  if (indoor) { postMat.uniforms.uLow.value.setRGB(1.0, 0.95, 0.92); postMat.uniforms.uHigh.value.setRGB(1.06, 1.0, 0.9); }
  else { postMat.uniforms.uLow.value.setRGB(0.95 - 0.07 * wn + 0.03 * wk, 1.0, 1.05 + 0.12 * wn); postMat.uniforms.uHigh.value.setRGB(1.03 + 0.05 * wk, 1.0, 0.96 - 0.05 * wk + 0.1 * wn); }
  // windows & lamps glow as it gets dark (indoors: always a little warm light from lamps)
  const g = indoor ? 0.75 : wn * 0.9 + wk * 0.45;
  glowMat.color.setHex(0x3a4a5c).lerp(_cc.setHex(0xffd27a), g);
  haloMat.opacity = indoor ? 0.18 : g * 0.55;
  fireMat.color.setHSL(0.07 + 0.02 * Math.sin(animTime * 13), 1, 0.55 + 0.08 * Math.sin(animTime * 21));
}
function placeSky(camPos, indoor, stage) {
  skyDome.visible = clouds.visible = !indoor;
  sunDisc.visible = !indoor && sunDir.y > -0.05; moonDisc.visible = !indoor && sunDir.y < 0.1;
  skyDome.position.copy(camPos);
  sunDisc.position.copy(camPos).addScaledVector(sunDir, 600); sunDisc.lookAt(camPos);
  moonDisc.position.copy(camPos).addScaledVector(_v.copy(sunDir).negate().setY(Math.abs(sunDir.y) + 0.15).normalize(), 600); moonDisc.lookAt(camPos);
  farSummer.visible = !indoor && (stage === 'fields' || (stage === 'hood' && ENV.snow < 0.5));
  farForest.visible = !indoor && stage === 'backyard';
  farWinter.visible = !indoor && stage === 'hood' && ENV.snow > 0.5;
  flies.m.visible = !indoor && nightK > 0.25 && ENV.snow < 0.5;
  snowPts.m.visible = !indoor && ENV.snow > 0.5;
}
