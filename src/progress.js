// =====================================================================
//  PROGRESSION — three missions per level (Minion Rush style). Finish all
//  three to level up; levels unlock stages, power-ups and gear.
// =====================================================================
const MDEF = {
  dist_run: { h: "Distance counts up in the top-left", t: 'Run {n} m in one run', k: 'dist', run: true, ic: '🏃' },
  cans_run: { h: "Cans 🥫 float along the course — run through them", t: 'Grab {n} cans in one run', k: 'cans', run: true, ic: '🥫' },
  cans_tot: { h: "Every can you grab counts, across all runs", t: 'Collect {n} cans', k: 'cans', ic: '🥫' },
  jumps: { h: "↑ / Space / swipe up / Ⓐ", t: 'Jump {n} times', k: 'jumps', ic: '⤴️' },
  pounces: { h: "Fill the paw meter with close calls and cans, then press E / tap the paw", t: 'Pounce {n} times', k: 'pounces', ic: '🐾' },
  pounceHits: { h: "Aim a pounce straight at obstacles", t: 'Smash {n} things by pouncing', k: 'pounceHits', ic: '💢' },
  twists: { h: "Jump, then press jump again in mid-air", t: 'Twist-jump {n} times', k: 'twists', ic: '🌀' },
  slideT: { h: "Hold ↓ / swipe down / Ⓑ while running", t: 'Slide for {n} seconds', k: 'slideT', ic: '🛷' },
  glideT: { h: "Hold jump while falling", t: 'Glide for {n} seconds', k: 'glideT', ic: '🪂' },
  climbs: { h: "Run into boxes, tables, cars — Sam scrambles up", t: 'Scramble up {n} things', k: 'climbs', ic: '🧗' },
  near: { h: "Pass right next to an obstacle without touching it", t: 'Pull off {n} close calls', k: 'near', ic: '😼' },
  bigair: { h: "Hit a ramp or run off a high ledge at speed", t: 'Catch big air {n} times', k: 'bigair', ic: '🚀' },
  reach_backyard: { h: "Survive 20 s in the Grassy Fields", t: 'Make it to the Backyard', k: 'reach_backyard', run: true, ic: '🏡', fixed: 1 },
  reach_basement: { h: "Keep going through the Backyard", t: 'Make it to the Basement', k: 'reach_basement', run: true, ic: '🛋️', fixed: 1 },
  reach_hood: { h: "Keep going through the Basement", t: "Escape to Houghton's Mill Rd", k: 'reach_hood', run: true, ic: '🏘️', fixed: 1 },
  d_backyard: { h: "Distance run while in the Backyard", t: 'Run {n} m in the Backyard', k: 'd_backyard', ic: '🏡', need: 'backyard' },
  d_basement: { h: "Distance run while in the Basement", t: 'Run {n} m in the Basement', k: 'd_basement', ic: '🛋️', need: 'basement' },
  d_hood: { h: "Distance run on Houghton's Mill Rd", t: 'Run {n} m in the neighbourhood', k: 'd_hood', ic: '🏘️', need: 'hood' },
  kicks: { h: "Run into croquet balls or basketballs", t: 'Kick {n} balls', k: 'kicks', ic: '⚽', need: 'backyard' },
  wickets: { h: "Run straight through a white croquet hoop", t: 'Run through {n} croquet wickets', k: 'wickets', ic: '🏑', need: 'backyard' },
  bounces: { h: "Land on a bed, bean bag or trampoline", t: 'Bounce {n} times on beds & bean bags', k: 'bounces', ic: '🛏️', need: 'basement' },
  cars: { h: "Run up and over a parked car", t: 'Run over {n} parked cars', k: 'cars', ic: '🚗', need: 'hood' },
  rare: { h: "A gold sports car very rarely drives down the street", t: 'Spot the super rare car', k: 'rare', ic: '🏎️', need: 'hood', fixed: 1 },
  fish: { h: "Glowing golden fish appear once in a while", t: 'Find {n} golden fish', k: 'fish', ic: '🐟' },
  pu: { h: "Grab the glowing power-ups on the course", t: 'Use {n} power-ups', k: 'pu', ic: '⚡', lvl: 3 },
  smash: { h: "Hit things while a power-up protects you", t: 'Smash {n} things with power-ups', k: 'smash', ic: '💥', lvl: 7 },
  mariachi: { h: "Grab the 🌶️ chili power-up", t: 'Go mariachi {n} times', k: 'mariachi', ic: '🌶️', lvl: 3 },
  nightD: { h: "Distance run after dark", t: 'Run {n} m under the stars', k: 'nightD', ic: '🌙' },
};
const LEVELS = [
  null,
  { m: [['dist_run', 250], ['cans_run', 15], ['jumps', 8]], reward: { cans: 50, stage: 'backyard' } },
  { m: [['reach_backyard'], ['slideT', 4], ['near', 3]], reward: { cans: 75 } },
  { m: [['kicks', 3], ['cans_tot', 150], ['twists', 5]], reward: { cans: 100, stage: 'basement' } },
  { m: [['reach_basement'], ['glideT', 6], ['climbs', 8]], reward: { cans: 125 } },
  { m: [['bounces', 3], ['dist_run', 1100], ['fish', 1]], reward: { cans: 150, stage: 'hood' } },
  { m: [['reach_hood'], ['cars', 2], ['mariachi', 1]], reward: { cans: 200 } },
];
const RANKS = ['Kitten', 'Yard Cat', 'Fence Hopper', 'Basement Prowler', 'Night Stalker', 'Street Cat', 'Alley Boss', 'Top Cat', 'Legend of the Hill', 'Sam the Great'];
const STAGE_LVL = { fields: 1, backyard: 2, basement: 4, hood: 6 };
const PU_LVL = { mariachi: 3, magnet: 5, shield: 7, catnip: 9 };   // power-ups join the course at these levels
const PROG = Object.assign({ level: 1, missions: null, stages: ['fields'], total: {}, seed: 1 }, store.get('prog', {}));
function saveProg() { store.set('prog', { level: PROG.level, missions: PROG.missions, stages: PROG.stages, total: PROG.total, seed: PROG.seed }); }
function genMissions(lvl) {
  const r = 20 + lvl * 10;   // every mission pays out cans when it's done
  if (LEVELS[lvl]) return LEVELS[lvl].m.map(([id, n]) => ({ id, n: n || MDEF[id].fixed || 1, p: 0, done: false, r }));
  // beyond the story levels: three fresh missions, scaling with level
  let rs = PROG.seed * 9301 + lvl * 49297; const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  const k = 1 + (lvl - 6) * 0.22;
  const base = { mariachi: 2, dist_run: 900, cans_run: 60, cans_tot: 300, jumps: 30, twists: 12, pounces: 5, pounceHits: 6, slideT: 10, glideT: 12, climbs: 15, near: 10, bigair: 6, d_backyard: 500, d_basement: 500, d_hood: 500, kicks: 6, wickets: 5, bounces: 6, cars: 5, fish: 2, pu: 4, smash: 6, nightD: 600, rare: 1 };
  const pool = Object.keys(base).filter(id => (!MDEF[id].need || PROG.stages.includes(MDEF[id].need)) && (!MDEF[id].lvl || lvl >= MDEF[id].lvl));
  const out = [];
  while (out.length < 3) { const id = pool[Math.floor(rnd() * pool.length)]; if (out.some(m => m.id === id || MDEF[m.id].k === MDEF[id].k)) continue; const n = MDEF[id].fixed || Math.round(base[id] * k / (base[id] > 50 ? 10 : 1)) * (base[id] > 50 ? 10 : 1); out.push({ id, n, p: 0, done: false, r }); }
  return out;
}
if (!PROG.missions) PROG.missions = genMissions(PROG.level);
const mText = m => MDEF[m.id].t.replace('{n}', m.n);
const mVal = (m, s) => { const v = s[MDEF[m.id].k] || 0; return MDEF[m.id].run ? Math.max(m.p, v) : m.p + v; };
let runMissionDone = [];
function checkMissionsLive() {   // pop a banner the moment a mission completes mid-run
  if (!statsRun || statsRun.dev) return;
  PROG.missions.forEach((m, i) => {
    if (m.done || runMissionDone[i]) return;
    if (mVal(m, statsRun) >= m.n) { runMissionDone[i] = true; missionBanner('✓ ' + mText(m)); sfx.milestone(); }
  });
}
let trackT = 0, trackSig = '';
function trackerUpdate(dt) {
  const el = $('mTrack'); if (!el) return;
  if (!statsRun || statsRun.dev || state !== 'play') { el.classList.remove('show'); return; }
  const rows = PROG.missions.map((m, i) => ({ m, v: Math.min(m.n, mVal(m, statsRun)), done: m.done || runMissionDone[i] }));
  const sig = rows.map(r => Math.floor(r.v)).join('|');
  if (sig !== trackSig) { trackSig = sig; trackT = 3; el.innerHTML = rows.map(r => `<div class="${r.done ? 'done' : ''}"><span>${r.done ? '✓' : MDEF[r.m.id].ic}</span><i><b style="width:${Math.round(100 * r.v / r.m.n)}%"></b></i><em>${r.done ? 'done' : Math.floor(r.v) + '/' + r.m.n}</em></div>`).join(''); }
  trackT -= dt; el.classList.toggle('show', trackT > 0 || tAlive < 6);
}
function missionBanner(text) { const b = $('mBanner'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function endRunProgress(s) {
  const newly = []; let paid = 0;
  if (s.dev) return { newly, lvlUp: false, paid: 0 };   // dev-mode jumps don't count toward missions
  PROG.missions.forEach((m, i) => {
    if (m.done) return;
    const v = mVal(m, s); m.p = Math.min(m.n, MDEF[m.id].run ? Math.max(m.p, s[MDEF[m.id].k] || 0) : v);
    if (m.p >= m.n) { m.done = true; newly.push(i); paid += m.r || 30; }
  });
  if (paid) { wallet += paid; store.set('wallet', wallet); }
  for (const k in s) if (typeof s[k] === 'number') PROG.total[k] = (PROG.total[k] || 0) + s[k];
  const lvlUp = PROG.missions.every(m => m.done);
  saveProg();
  return { newly, lvlUp, paid };
}
function levelUp() {
  const R = (LEVELS[PROG.level + 1] ? LEVELS[PROG.level] : null) || LEVELS[PROG.level] || null;
  const reward = (LEVELS[PROG.level] && LEVELS[PROG.level].reward) || { cans: 100 + PROG.level * 25 };
  void R;
  PROG.level++;
  const lines = [];
  if (reward.cans) { wallet += reward.cans; store.set('wallet', wallet); lines.push(`<div class="rw"><span>🥫</span><b>+${reward.cans} cans</b></div>`); }
  if (reward.stage && !PROG.stages.includes(reward.stage)) { PROG.stages.push(reward.stage); const S = STAGES[reward.stage]; lines.push(`<div class="rw big"><span>${S.icon}</span><b>${S.name} unlocked!</b><small>It joins every run, after ${STAGES[STAGE_ORDER[STAGE_ORDER.indexOf(reward.stage) - 1]].name}</small></div>`); }
  for (const k in PU_LVL) if (PU_LVL[k] === PROG.level) { const pu = PU[k]; lines.push(`<div class="rw big"><span>${pu.icon}</span><b>New power-up: ${pu.name}</b><small>${pu.desc}</small></div>`); }
  const gear = allItems().filter(it => it.lvl === PROG.level); gear.forEach(it => lines.push(`<div class="rw"><span>${it.icon}</span><b>${it.name}</b><small>now in the shop</small></div>`));
  PROG.missions = genMissions(PROG.level); PROG.seed++;
  saveProg();
  $('luLevel').textContent = 'Level ' + PROG.level; $('luRank').textContent = RANKS[Math.min(RANKS.length - 1, PROG.level - 1)];
  $('luRewards').innerHTML = lines.join('');
  sfx2.levelup(); meow('happy', 0.5);
}
const allItems = () => [].concat(...Object.values(SHOP));
function renderMissions(el, opts = {}) {
  el.innerHTML = PROG.missions.map((m, i) => {
    const v = opts.live ? Math.min(m.n, mVal(m, statsRun || {})) : m.p, pct = Math.round(100 * Math.min(1, v / m.n));
    const fresh = opts.newly && opts.newly.includes(i);
    const skip = !m.done && opts.skip ? `<button class="skip" data-skip="${i}">skip ${skipCost()}</button>` : '';
    return `<div class="mis ${m.done ? 'done' : ''} ${fresh ? 'fresh' : ''}"><span class="mi">${m.done ? '✓' : MDEF[m.id].ic}</span><div class="mt"><b>${mText(m)}</b>${opts.hints && !m.done ? `<small class="hint">${MDEF[m.id].h || ''}</small>` : ''}<div class="bar"><i style="width:${pct}%"></i></div></div><div class="mr"><em>${m.done ? (fresh ? '+' + (m.r || 30) + ' 🥫' : 'Done') : Math.floor(v) + '/' + m.n}</em>${!m.done ? `<span class="rchip">+🥫${m.r || 30}</span>` : ''}${skip}</div></div>`;
  }).join('');
}
const skipCost = () => 40 + PROG.level * 20;
function nextUnlock() {   // what reaching the next level gives — the thing missions are for
  const L = PROG.level, out = [], rw = (LEVELS[L] && LEVELS[L].reward) || { cans: 100 + L * 25 };
  for (const id of STAGE_ORDER) if (STAGE_LVL[id] === L + 1) out.push({ ic: STAGES[id].icon, t: STAGES[id].name, d: 'A whole new place to run', big: true });
  for (const k in PU_LVL) if (PU_LVL[k] === L + 1) out.push({ ic: PU[k].icon, t: PU[k].name + ' power-up', d: PU[k].desc, big: true });
  for (const it of allItems()) if (it.lvl === L + 1) out.push({ ic: it.icon, t: it.name, d: 'New gear in the shop' });
  if (rw.cans) out.push({ ic: '🥫', t: '+' + rw.cans + ' cans', d: 'Level-up bonus' });
  return out;
}
function renderHome() {
  $('lvlNum').textContent = PROG.level; $('lvlRank').textContent = RANKS[Math.min(RANKS.length - 1, PROG.level - 1)];
  const done = PROG.missions.filter(m => m.done).length, nu = nextUnlock(), hero = nu.find(u => u.big) || nu[0];
  $('lvlDone').textContent = done + '/3 missions done';
  $('nextCard').innerHTML = `<div class="nc-ic">${hero.ic}</div><div class="nc-t"><small>LEVEL ${PROG.level + 1} UNLOCKS</small><b>${hero.t}</b><span>${hero.d}${nu.length > 1 ? ' · plus ' + nu.filter(u => u !== hero).map(u => u.ic + ' ' + u.t).join(', ') : ''}</span>
    <div class="pips">${[0, 1, 2].map(i => `<i class="${i < done ? 'on' : ''}"></i>`).join('')}<em>${3 - done === 0 ? 'Ready!' : 'Finish ' + (3 - done) + ' more mission' + (3 - done > 1 ? 's' : '')}</em></div></div>`;
  renderMissions($('homeMissions'), { skip: true, hints: true });
  const nextStage = STAGE_ORDER.find(id => !PROG.stages.includes(id));
  $('stageStrip').innerHTML = STAGE_ORDER.map(id => { const S = STAGES[id], on = PROG.stages.includes(id); return `<div class="st ${on ? '' : 'locked'} ${id === nextStage ? 'next' : ''}"><span>${on ? S.icon : '🔒'}</span><small>${on ? S.name : id === nextStage ? 'NEXT · Lv ' + STAGE_LVL[id] : 'Level ' + STAGE_LVL[id]}</small></div>`; }).join('<i class="arrow">›</i>');
}
$('homeMissions').addEventListener('click', e => {
  const b = e.target.closest('[data-skip]'); if (!b) return;
  const m = PROG.missions[+b.dataset.skip], c = skipCost();
  if (wallet < c) { toast('Need ' + c + ' cans'); return; }
  wallet -= c; store.set('wallet', wallet); m.done = true; m.p = m.n; saveProg(); sfx.buy();
  if (PROG.missions.every(q => q.done)) { levelUp(); renderHome(); state = 'levelup'; show('levelup'); return; }
  renderHome();
});

// ---------------- settings ----------------
const SETTINGS = Object.assign({ q: 'auto', blur: true, fx: true, music: true, fps: false }, store.get('settings', {}));
function applySettings() {
  FX.on = SETTINGS.fx && qLevel < 4 && !GFX.plain; post.on = (SETTINGS.blur || FX.on) && qLevel < 4;
  if (SETTINGS.q === 'low') while (qLevel < 3) lowerQuality();
  showFps = SETTINGS.fps; $('fps').classList.toggle('hidden', !showFps);
  document.querySelectorAll('#settings [data-set]').forEach(b => { const [k, v] = b.dataset.set.split(':'); b.classList.toggle('on', String(SETTINGS[k]) === v || (k === 'cam' && camMode === v) || (k === 'snd' && String(!muted) === v)); });
  store.set('settings', SETTINGS);
}
$('settings').addEventListener('click', e => {
  const b = e.target.closest('[data-set]'); if (!b) return;
  const [k, v] = b.dataset.set.split(':');
  if (k === 'cam') setCam(v); else if (k === 'snd') { initAudio(); setMute(v !== 'true'); } else SETTINGS[k] = v === 'true' ? true : v === 'false' ? false : v;
  if (k === 'q' && v === 'high') { qLevel = 0; pixelRatio = Math.min(window.devicePixelRatio || 1, 2); renderer.setPixelRatio(pixelRatio); renderer.setSize(innerWidth, innerHeight); sun.castShadow = true; }
  applySettings();
});
$('resetBtn').onclick = () => {
  const b = $('resetBtn'); if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Tap again to erase everything'; setTimeout(() => { delete b.dataset.arm; b.textContent = 'Reset progress'; }, 2500); return; }
  for (const k of ['prog', 'wallet', 'items', 'equip', 'best', 'pu']) { delete SAVE[k]; try { localStorage.removeItem('ss_' + k); } catch (e) {} }
  wwFlush(); setTimeout(() => location.reload(), 600);   // give the cleared save a moment to reach Wispwoods
};

// ---------------- gamepad (Xbox layout) ----------------
const pad = { prev: [], steer: 0, up: false, down: false, any: false };
function pollPad() {
  let gps = []; try { gps = navigator.getGamepads ? navigator.getGamepads() || [] : []; } catch (e) {}   // blocked in some frames: just no gamepad
  let g = null;
  for (const p of gps) if (p && p.connected) { g = p; break; }
  pad.any = !!g; if (!g) { pad.steer = 0; pad.up = pad.down = false; return; }
  const B = i => !!(g.buttons[i] && g.buttons[i].pressed), edge = i => B(i) && !pad.prev[i];
  let s = Math.abs(g.axes[0]) > 0.22 ? g.axes[0] : 0; if (B(14)) s = -1; if (B(15)) s = 1;
  pad.steer = s; pad.up = B(0) || B(12); pad.down = B(1) || B(13) || B(7) || (g.axes[1] > 0.6);
  if (edge(0) || edge(12)) { if (state === 'play') upEdge = true; else if (state === 'menu' || state === 'over') { initAudio(); start(); } else if (state === 'levelup') $('luBtn').click(); }
  if (edge(9)) { if (state === 'play' || state === 'paused') togglePause(); }
  if (edge(3)) setCam(camMode === 'head' ? 'chase' : 'head');
  if (edge(2) || edge(5)) tryPounce();
  if (edge(1) && state === 'over') toMenu();
  if (edge(2) && state === 'menu') $('shopBtn').click();
  pad.prev = g.buttons.map(b => b.pressed);
}

// ---------------- first-run tutorial & field guide ----------------
const TUT = [
  { ic: '🐈', t: 'Run down Sam\'s Hill', d: 'Steer around obstacles, jump over them, slide under them, or climb right on top. Grab cans 🥫 as you go.' },
  { ic: '🐾', t: 'Pounce!', d: 'Close calls, cans and tricks fill the paw meter. When it glows, press E (or tap it): Sam leaps and smashes through everything in his way.' },
  { ic: '🎯', t: 'Do 3 missions', d: 'You always have 3 missions. Each one pays cans when it\'s done. Finish all 3 to level up.' },
  { ic: '🔓', t: 'Level up to unlock places', d: 'Levels unlock new stages — the Backyard, the Basement and the neighbourhood — plus power-ups and gear. Your first goal: reach Level 2 to unlock the Backyard!' },
];
let tutI = 0;
function showTutorial() { tutI = 0; renderTut(); show('tutorial'); }
function renderTut() {
  const s = TUT[tutI]; $('tutBody').innerHTML = `<div class="tut-ic">${s.ic}</div><h2>${s.t}</h2><p>${s.d}</p><div class="pips">${TUT.map((_, i) => `<i class="${i <= tutI ? 'on' : ''}"></i>`).join('')}</div>`;
  $('tutNext').textContent = tutI < TUT.length - 1 ? 'Next' : 'Let\'s go!';
}
$('tutNext').onclick = () => { if (tutI < TUT.length - 1) { tutI++; renderTut(); return; } store.set('tutDone', 1); state = 'menu'; refreshMenu(); show('menu'); };
function renderGuide() {
  const lvl = PROG.level, row = (ic, t, d, lock) => `<div class="item ${lock ? 'lock' : ''}"><span class="ic">${ic}</span><div class="nm"><b>${t}</b><small>${d}</small></div></div>`;
  let h = '<h3>Pick-ups</h3>' + row('🥫', 'Can of wet food', 'Money for the shop. Missions and level-ups pay extra cans.') + row('🐟', 'Golden fish', 'Rare and glowing — worth 25 cans.');
  h += '<h3>Ability</h3>' + row('🐾', 'Pounce', 'Fill the paw with close calls, cans and tricks, then press E, X or Shift (Ⓧ on a controller, or tap the paw). Every obstacle smashed in one pounce is worth more than the last.');
  h += '<h3>Power-ups</h3>' + Object.keys(PU_LVL).map(k => row(PU[k].icon, PU[k].name, lvl >= PU_LVL[k] ? PU[k].desc : 'Unlocks at level ' + PU_LVL[k], lvl < PU_LVL[k])).join('');
  h += '<h3>Obstacles</h3>' + row('🧱', 'Hard things', 'Trees, walls, bins, people… hitting them ends the run.') + row('📦', 'Things to climb', 'Boxes, crates, tables, cars, the Crack Shack — run into them and Sam scrambles on top.') +
    row('⤵️', 'Things to slide under', 'Bars, swings, hammocks, tables, sawhorses — hold slide to duck under.') + row('🛏️', 'Bouncy things', 'Beds, bean bags and trampolines launch Sam into the air.');
  h += '<h3>Stages</h3>' + STAGE_ORDER.map(id => row(STAGES[id].icon, STAGES[id].name, PROG.stages.includes(id) ? STAGES[id].sub : 'Unlocks at level ' + STAGE_LVL[id], !PROG.stages.includes(id))).join('');
  $('guideBody').innerHTML = h;
}
$('guideBtn').onclick = () => { state = 'guide'; renderGuide(); show('guide'); };
$('guideBack').onclick = () => { state = 'menu'; refreshMenu(); show('menu'); };
$('tutAgain').onclick = () => { state = 'tutorial'; showTutorial(); };
