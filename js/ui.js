'use strict';
// =====================================================================
//  Menús: portada, hangar, pausa y resultado
// =====================================================================
function loadHangar() {
  // el armamento es fijo para cada chasis: sólo se guarda el chasis elegido
  const h = store.get('hangar', null) || {};
  const ch = chassisById(h.ch || 'centinela');
  return { ch: ch.id, cfg: defaultConfig(ch), cfgs: {} };
}
function saveHangar(h) { h.cfgs[h.ch] = h.cfg; store.set('hangar', { ch: h.ch, cfgs: h.cfgs }); }
(function loadMission() { const m = store.get('mission', {}); G.mapI = clamp(m.mapI | 0, 0, 3); G.timeI = clamp(m.timeI | 0, 0, 2); G.objI = clamp(m.objI | 0, 0, 3); G.diffI = clamp(m.diffI == null ? 1 : m.diffI, 0, 2); G.modeI = clamp(m.modeI | 0, 0, 2); })();
function saveMission() { store.set('mission', { mapI: G.mapI, timeI: G.timeI, objI: G.objI, diffI: G.diffI, modeI: G.modeI }); }

// ---------- portada ----------
const menuItems = () => [...MODES, { id: 'opts', name: 'OPCIONES', d: 'VOLUMEN, EFECTO CRT, MINIMAPA Y TECLAS' }];
let _menuDemo = null;
function ensureMenuDemo() {
  if (_menuDemo && G._demoActive && world && ents && ents.length) return;
  // demo 5v5 de fondo
  world = buildWorld(Math.floor(rand(0, MAPS.length)));
  ents = []; projs = []; beams = []; parts = []; pops = []; flashes = []; smokes = []; pickups = []; wrecks = []; pods = [];
  player = null;
  G.lock = null; G.track = false; G.hover = null; G.thermal = false;
  G.msgT = 0; G.hitFlash = 0; G.shake = 0; G.hurt = 0; G.smokeCd = 0;
  G.mapZoom = 1; G.timeI = Math.floor(rand(0, 3)); G.objI = 0; G.objId = OBJECTIVES[0].id;
  G.squadOrder = 'free'; G.squadTarget = null; G.squadPoint = -1; G.respawns = []; G.trucks = [];
  G.cap = null; G.cq = null; G.missionT = 0; G.tickets = { A: 99, B: 99 };
  G.enemySkill = 0.55; G.enemyDmg = 1; G.trainArmed = true;
  const A = ALLY_ROSTER.slice(0, 4);
  const B = ENEMY_ROSTER[1].slice(0, 5);
  const spawnSide = (team, roster, base) => {
    roster.forEach((chId, i) => {
      const row = Math.floor(i / 3), col = i % 3 - 1;
      const p = freeSpot(base.x + col * 34, base.y + (team === 'A' ? 1 : -1) * (30 + row * 28), 18);
      const e = makeUnit(chId, defaultConfig(chassisById(chId)), team, p.x, p.y, { name: (team === 'A' ? 'A-' : 'B-') + (i + 1), h: team === 'A' ? -Math.PI / 2 : Math.PI / 2 });
      makeAI(e, { slot: i, home: base }); ents.push(e);
    });
  };
  spawnSide('A', ['centinela', ...A], world.bases.A);
  spawnSide('B', B, world.bases.B);
  G.cam = { x: world.center.x - VPW / 2, y: world.center.y - VPH / 2 };
  _menuDemo = { t: 0 };
  G._demoActive = true;
}
function updateMenuDemo(dt) {
  ensureMenuDemo();
  _menuDemo.t += dt;
  pathBudget = 18;
  updateVisibility(dt);
  updateLanes(dt);
  for (const e of ents) {
    if (!e.alive) continue;
    for (const w of (e.weapons || [])) w.cd -= dt;
    e.flash = Math.max(0, (e.flash || 0) - dt);
    if (e.kind === 'truck') updateTruck(e, dt);
    else if (e.kind === 'target') updateTarget(e, dt);
    else if (e.kind === 'heli') updateHeli(e, dt);
    else if (e.kind === 'plane') updatePlane(e, dt);
    else if (e.ai) updateAI(e, dt);
    else driveMech(e, dt, null);
    if (typeof updateHeat === 'function') updateHeat(e, dt);
    if (e.kind !== 'target' && e.kind !== 'turret' && typeof damageSmoke === 'function') damageSmoke(e, dt);
  }
  if (typeof separate === 'function') separate();
  if (typeof updateProjs === 'function') updateProjs(dt);
  if (typeof updateFx === 'function') updateFx(dt);
  for (let i = smokes.length - 1; i >= 0; i--) { const s = smokes[i]; s.life -= dt; s.r = Math.min(s.maxR, s.r + dt * 8); if (s.life <= 0) smokes.splice(i, 1); }
  // cámara lenta panorámica
  const cx = world.center.x + Math.cos(_menuDemo.t * 0.08) * world.w * TS * 0.12;
  const cy = world.center.y + Math.sin(_menuDemo.t * 0.06) * world.h * TS * 0.10;
  const tx = clamp(cx - VPW / 2, 0, Math.max(0, world.w * TS - VPW));
  const ty = clamp(cy - VPH / 2, 0, Math.max(0, world.h * TS - VPH));
  G.cam.x += (tx - G.cam.x) * Math.min(1, dt * 1.5);
  G.cam.y += (ty - G.cam.y) * Math.min(1, dt * 1.5);
  // reponer bajas para que la demo siga viva
  for (const team of ['A', 'B']) {
    const alive = ents.filter(e => e.alive && e.team === team && e.kind === 'mech').length;
    if (alive < 5) {
      const roster = team === 'A' ? ['centinela', ...ALLY_ROSTER] : ENEMY_ROSTER[1];
      const chId = roster[Math.floor(rand(0, roster.length))];
      const base = world.bases[team];
      const p = freeSpot(base.x + rand(-50, 50), base.y + (team === 'A' ? 60 : -60), 18);
      const e = makeUnit(chId, defaultConfig(chassisById(chId)), team, p.x, p.y, { name: (team === 'A' ? 'A' : 'B') + (1 + Math.floor(rand(0, 9))), h: team === 'A' ? -Math.PI / 2 : Math.PI / 2 });
      makeAI(e, { slot: Math.floor(rand(0, 5)), home: base }); ents.push(e);
    }
  }
  if (ents.length > 80) ents = ents.filter(e => e.alive || e.wreck).slice(-60);
}
function menuAct(i) { if (menuItems()[i].id === 'opts') return openOptions('menu'); G.modeI = i; enterHangar(); }
function updateMenu(dt) {
  updateMenuDemo(dt || 0.016);
  const n = menuItems().length; G.menuSel = clamp(G.menuSel == null ? G.modeI : G.menuSel, 0, n - 1);
  if (pressed.arrowup || pressed.w || pressed.padu) { G.menuSel = (G.menuSel + n - 1) % n; SFX.sw(); }
  if (pressed.arrowdown || pressed.s || pressed.padd) { G.menuSel = (G.menuSel + 1) % n; SFX.sw(); }
  for (let i = 0; i < MODES.length; i++) if (pressed['' + (i + 1)]) { G.menuSel = i; return menuAct(i); }
  if (pressed.o) { G.menuSel = n - 1; return menuAct(n - 1); }
  const mx = umx(), my = umy();
  for (let i = 0; i < n; i++) { const y = 74 + i * 19; if (mx > 140 && mx < 340 && my > y - 3 && my < y + 15) { if (mouse.moved > 0) G.menuSel = i; if (pressed.lmb) { G.menuSel = i; return menuAct(i); } } }
  if (pressed.enter || pressed[' ']) menuAct(G.menuSel);
}
function enterHangar() { auInit(); G.state = 'hangar'; G.hSel = G.hSel || 0; G.hMsg = ''; saveMission(); SFX.ok(); }
function drawTitleBG() {
  ensureMenuDemo();
  // batalla 5v5 simulada como fondo, sombreada
  if (world && world.canvas) {
    try { drawWorld(); } catch (e) { ctx.fillStyle = '#05080a'; ctx.fillRect(0, 0, W, H); }
  } else {
    ctx.fillStyle = '#05080a'; ctx.fillRect(0, 0, W, H);
  }
  // velo oscuro para que el menú sea legible
  ctx.fillStyle = 'rgba(0,0,0,0.58)';
  ctx.fillRect(0, 0, W, H);
  // leve tinte verde HUD
  ctx.fillStyle = 'rgba(10,30,12,0.18)';
  ctx.fillRect(0, 0, W, H);
}
function drawMenu() {
  text('STEEL HORIZON', W / 2, 18, '#7dff3a', 5, 'center', '#0a3a0a');
  text('COMBATE MECH CENITAL 2D', W / 2, 50, '#ffd23a', 1, 'center');
  text('CREDITOS ' + credits(), W - 6, 4, '#5aa0ff', 1, 'right');
  menuItems().forEach((m, i) => {
    const y = 74 + i * 19, sel = i === G.menuSel;
    ctx.fillStyle = sel ? 'rgba(20,60,30,0.9)' : 'rgba(0,10,4,0.7)'; ctx.fillRect(140, y - 3, 200, 17); if (sel) { ctx.fillStyle = '#7dff3a'; ctx.fillRect(140, y - 3, 2, 17); }
    text((m.id === 'opts' ? '[O] ' : '[' + (i + 1) + '] ') + m.name, 148, y, sel ? '#fff' : '#a8c0a8'); text(m.d, 148, y + 7, sel ? '#7fe6ff' : '#4a6a5a');
  });
  const showLB = lbLoad().length && (G.t - (G.lbHiT || -99) < 20 || ((G.t / 7) | 0) % 2 === 1);
  if (showLB) drawLB(W / 2, 172, 8);
  else {
    const L = [['WASD', 'MOVER'], ['RATON', 'APUNTAR EL TORSO (OPCIONAL)'], ['J · K · L', 'AMETRALLADORA · CAÑON · MISILES'], ['ESPACIO', 'MODO AUTO: DISPARA TODO AL BLANCO'], ['Q / E · R', 'BLANCO SIG./ANT. · SEGUIMIENTO'], ['1 · 2 · 3 · 4', 'ESCUADRA: SEGUIR / ATACAR / OBJETIVO / LIBRE'], ['SHIFT · C', 'SALTO · CORTINA DE HUMO'], ['V · T · B · Z', 'TERMICA · PALETA · MAPA/RADAR · ZOOM'], ['ESC / P / O', 'PAUSA / OPCIONES']];
    L.forEach((l, i) => { text(l[0], W / 2 - 6, 172 + i * 7, '#7fe6ff', 1, 'right'); text(l[1], W / 2 + 6, 172 + i * 7, '#c8d0c0'); });
  }
  if ((G.t * 2 | 0) % 2) text(TOUCH ? 'TOCA UN MODO' : 'ENTER O CLIC PARA ENTRAR', W / 2, H - 9, '#fff', 1, 'center');
}

// ---------- hangar ----------
let HG = null;
const isCamp = () => MODES[G.modeI].id === 'camp';
function hangarRows() {
  if (isCamp()) { if (!G.camp || G.camp.over) newCampaign(); return [{ id: 'ch', n: 'CHASIS' }, { id: 'arm', n: 'ARMERIA' }, { id: 'go', n: '>> DESPLEGAR EN EL SECTOR ' + G.camp.sector }]; }
  const mode = MODES[G.modeI].id;
  const r = [{ id: 'ch', n: 'CHASIS' }, { id: 'arm', n: 'ARMERIA' }, { id: 'map', n: 'MAPA' }, { id: 'time', n: 'HORA' }];
  if (mode !== 'train') r.push({ id: 'obj', n: 'OBJETIVO' }, { id: 'diff', n: 'DIFICULTAD' });
  else {
    r.push({ id: 'trainT', n: 'BLANCOS' });
    if (trainPreset().kinds.includes('mech')) r.push({ id: 'trainMech', n: 'MODELO MECH' });
  }
  r.push({ id: 'go', n: '>> DESPLEGAR' }); return r;
}
function hangarChange(row, d) {
  const h = HG;
  if (row.id === 'ch') { const ids = HANGAR_IDS(), i = ids.indexOf(h.ch); h.ch = ids[(i + d + ids.length) % ids.length]; h.cfg = VEH[h.ch] ? null : defaultConfig(chassisById(h.ch)); }
  else if (row.id === 'arm') { G.state = 'armory'; G.armSel = 0; G.armMsg = ''; SFX.ok(); return; }
  else if (row.id === 'map') G.mapI = (G.mapI + d + MAPS.length) % MAPS.length;
  else if (row.id === 'time') G.timeI = (G.timeI + d + TIMES.length) % TIMES.length;
  else if (row.id === 'obj') G.objI = (G.objI + d + OBJECTIVES.length) % OBJECTIVES.length;
  else if (row.id === 'diff') G.diffI = (G.diffI + d + DIFFS.length) % DIFFS.length;
  else if (row.id === 'trainT') { const c = trainCfg(); c.preset = (c.preset + d + TRAIN_PRESETS.length) % TRAIN_PRESETS.length; G.trainCfg = c; saveTrainCfg(c); }
  else if (row.id === 'trainMech') { const c = trainCfg(); const i = TRAIN_MECH_IDS.indexOf(c.mechId); c.mechId = TRAIN_MECH_IDS[(i + d + TRAIN_MECH_IDS.length) % TRAIN_MECH_IDS.length]; G.trainCfg = c; saveTrainCfg(c); }
  else return;
  SFX.sw(); saveHangar(h); saveMission();
}
const HX = 196, HY = 26, HR = 13;
const HANGAR_IDS = () => CHASSIS.map(c => c.id);
function updateHangar() {
  if (!HG) HG = loadHangar();
  const rows = hangarRows(); G.hSel = clamp(G.hSel | 0, 0, rows.length - 1);
  if (pressed.arrowup || pressed.w || pressed.padu) { G.hSel = (G.hSel + rows.length - 1) % rows.length; SFX.sw(); }
  if (pressed.arrowdown || pressed.s || pressed.padd) { G.hSel = (G.hSel + 1) % rows.length; SFX.sw(); }
  const row = rows[G.hSel];
  if (pressed.arrowleft || pressed.a || pressed.padl) hangarChange(row, -1);
  if (pressed.arrowright || pressed.d || pressed.padr) hangarChange(row, 1);
  if (pressed.escape) { G.state = 'menu'; SFX.sw(); return; }
  if (row.id === 'arm' && (pressed.enter || pressed[' '])) return hangarChange(row, 1);
  if (pressed.enter || (pressed[' '] && row.id === 'go')) return deploy();
  // ratón
  const mx = umx(), my = umy(), ri = Math.floor((my - HY + 2) / HR);
  if (mx > HX && mx < UW - 4 && ri >= 0 && ri < rows.length) {
    if (mouse.moved > 0 && !TOUCH) G.hSel = ri;
    if (pressed.lmb) { G.hSel = ri; const r = rows[ri]; if (r.id === 'go') return deploy(); hangarChange(r, mx < HX + 84 ? -1 : 1); }
  }
}
function deploy() { saveHangar(HG); saveMission(); SFX.ok(); startMission(); }
function drawHangar() {
  if (!HG) HG = loadHangar();
  const veh = VEH[HG.ch], ch = veh ? null : chassisById(HG.ch), st = veh ? null : stats(ch, HG.cfg), rows = hangarRows(), mode = MODES[G.modeI]; G.hSel = clamp(G.hSel | 0, 0, rows.length - 1);
  ctx.fillStyle = 'rgba(0,6,2,0.9)'; fullRect();
  text('HANGAR · ' + mode.name, W / 2, 6, '#7dff3a', 2, 'center');
  // vista del mech
  box(4, 24, 186, 168, 'rgba(0,14,6,0.85)');
  ctx.fillStyle = 'rgba(80,255,140,0.07)'; for (let x = 8; x < 190; x += 12) ctx.fillRect(x, 26, 1, 164); for (let y = 30; y < 190; y += 12) ctx.fillRect(6, y, 182, 1);
  const pv = { ch, cfg: HG.cfg, team: 'A', h: -Math.PI / 2 + Math.sin(G.t * 0.4) * 0.5, ta: -Math.PI / 2 + Math.sin(G.t * 0.7) * 0.9, phase: G.t * 3, armor: null, hp: 1, maxHp: 1, spd: 0, thr: 1, bank: Math.sin(G.t * 0.4) * 0.4 };
  if (veh) drawVehPreview(HG.ch, pv, 97, 104);
  else { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(100, 116, 46 * ch.scale, 36 * ch.scale, 0, 0, 6.283); ctx.fill(); drawMech(pv, 97, 108, 4.6); }
  text(veh ? veh.name : ch.name, 97, 168, '#fff', 2, 'center'); text(veh ? veh.cls : ch.cls + ' · ' + ch.tons + ' T', 97, 182, '#a8c0a8', 1, 'center');
  // filas
  rows.forEach((r, i) => {
    const y = HY + i * HR, sel = i === G.hSel;
    ctx.fillStyle = sel ? 'rgba(20,60,30,0.95)' : 'rgba(0,12,4,0.7)'; ctx.fillRect(HX, y - 2, UW - HX - 4, HR - 2); if (sel) { ctx.fillStyle = '#7dff3a'; ctx.fillRect(HX, y - 2, 2, HR - 2); }
    if (r.id === 'go') { text(r.n, HX + (UW - HX) / 2, y + 1, (G.t * 3 | 0) % 2 || !sel ? '#7fe6ff' : '#fff', 1, 'center'); return; }
    let val = '', vc = '#fff';
    if (r.id === 'ch') val = veh ? veh.name + ' (' + veh.cls + ')' : ch.name + ' (' + ch.cls + ')';
    else if (r.id === 'arm') { val = 'CREDITOS ' + credits(); vc = '#5aa0ff'; }
    else if (r.id === 'map') val = MAPS[G.mapI].name; else if (r.id === 'time') val = TIMES[G.timeI].name;
    else if (r.id === 'obj') val = OBJECTIVES[G.objI].name; else if (r.id === 'diff') { val = DIFFS[G.diffI].n; vc = DIFFS[G.diffI].c; }
    else if (r.id === 'trainT') { val = trainPreset().name; vc = '#ffd23a'; }
    else if (r.id === 'trainMech') { const id = trainCfg().mechId; val = id === 'random' ? 'ALEATORIO' : chassisById(id).name; vc = '#ffd23a'; }
    text(r.n, HX + 5, y + 1, sel ? '#7fe6ff' : '#6a9a7a');
    text('<', HX + 92, y + 1, sel ? '#7dff3a' : '#3a5a3a'); text(val, HX + 100, y + 1, vc); text('>', UW - 30, y + 1, sel ? '#7dff3a' : '#3a5a3a');
  });
  // armamento (depende del tamaño del chasis)
  let y0 = HY + rows.length * HR + 4;
  box(HX, y0, UW - HX - 4, 44, 'rgba(0,14,6,0.85)');
  text('ARMAMENTO', HX + 5, y0 + 4, '#7fe6ff'); text('DAÑO', HX + 150, y0 + 4, '#6a9a7a', 1, 'right'); text('ALCANCE', HX + 200, y0 + 4, '#6a9a7a', 1, 'right'); text('RECARGA', HX + 248, y0 + 4, '#6a9a7a', 1, 'right');
  const wl = veh ? veh.weapons.map(([k, g]) => ['G' + (g + 1), WEAPONS[k], WEAPONS[k].name, 1, g])
    : [['G1', WEAPONS['mg_' + ch.id], 'AMETRALLADORA', 1, 0], ['G2', WEAPONS['cn_' + ch.id], 'CAÑON', 1, 1], ['G3', WEAPONS['rkl_' + ch.id], 'MISILES GUIADOS X2', 2, 2]];
  wl.forEach(([g, w, n, m, gi], i) => { const y = y0 + 13 + i * 9, gc = ['#7dff3a', '#ffd23a', '#ff9a2a'][gi];
    text(g, HX + 5, y, gc); text(n, HX + 19, y, '#e8f0d0');
    text(w.count > 1 ? (m > 1 ? m + 'X' : '') + w.count + 'X' + w.dmg : '' + w.dmg, HX + 150, y, '#e8f0d0', 1, 'right'); text(w.range + ' M', HX + 200, y, '#e8f0d0', 1, 'right'); text(w.cd + 'S', HX + 248, y, '#e8f0d0', 1, 'right'); });
  // estadísticas
  y0 += 48;
  box(HX, y0, UW - HX - 4, 26, 'rgba(0,14,6,0.85)');
  const S = veh ? [['VELOCIDAD', Math.round(veh.maxSpd / SPD * 4.5) + ' KPH'], ['BLINDAJE', '' + veh.hp], ['DPS', veh.weapons.reduce((a, [k]) => a + WEAPONS[k].dmg * (WEAPONS[k].count || 1) / WEAPONS[k].cd, 0).toFixed(1)], ['ALTURA', veh.z ? veh.z + ' M' : 'SUELO'], ['CAPTURA', CAPTURERS.includes(HG.ch) ? 'SI' : 'NO'], ['ALCANCE MAX', Math.max(...veh.weapons.map(([k]) => WEAPONS[k].range)) + ' M']]
    : [['VELOCIDAD', st.kph + ' KPH'], ['BLINDAJE', '' + Math.round(st.armor * ARMOR_MUL)], ['DPS', st.dps.toFixed(1)], ['DISIPACION', st.dissip.toFixed(1) + '/S'], ['SALTO', st.jumpH + ' M'], ['ALCANCE MAX', st.maxRange + ' M']];
  S.forEach((s, i) => { const x = HX + 5 + (i % 3) * 93, y = y0 + 4 + Math.floor(i / 3) * 10; text(s[0], x, y, '#6a9a7a'); text(s[1], x + 89, y, '#e8f0d0', 1, 'right'); });
  // descripción de la fila
  const r = rows[G.hSel]; let d = '';
  if (r.id === 'ch') d = veh ? veh.d : 'CUANTO MAS GRANDE EL MECH, MAS DAÑO Y ALCANCE, PERO MAS LENTO';
  else if (r.id === 'arm') d = 'GASTA CREDITOS EN MEJORAS PERMANENTES PARA TU MECH (ENTER)';
  else if (r.id === 'map') d = MAPS[G.mapI].d; else if (r.id === 'time') d = 'ALCANCE VISUAL ' + TIMES[G.timeI].m + ' M' + (G.timeI === 2 ? ' · USA LA TERMICA (V)' : '');
  else if (r.id === 'obj') d = OBJECTIVES[G.objI].d + ' · ' + fmtT(OBJECTIVES[G.objI].time);
  else if (r.id === 'diff') d = DIFFS[G.diffI].d;
  else if (r.id === 'trainT') d = 'ELIGE QUÉ BLANCOS APARECEN: DIANAS, TANQUES, HELICÓPTEROS, MECHS O MIXTO';
  else if (r.id === 'trainMech') d = 'MODELO DEL MECH ENEMIGO (O ALEATORIO). EN MISIÓN: [N] NUEVO BLANCO · [O] ARMADOS';
  else d = mode.d;
  if (isCamp() && r.id === 'go') { const nx = G.camp.next; d = 'SECTOR ' + G.camp.sector + ': ' + OBJECTIVES[nx.objI].name + ' · ' + MAPS[nx.mapI].name + ' · ' + TIMES[nx.timeI].name; }
  text(d, W / 2, 212, '#c8d0c0', 1, 'center');
  if (isCamp()) text('PUNTOS DE CAMPAÑA ' + G.camp.score + (G.camp.sector > 1 ? ' · SECTORES SUPERADOS ' + (G.camp.sector - 1) : ''), W / 2, 222, '#ffd23a', 1, 'center');
  const rec = store.get('rec_' + mode.id + '_' + (mode.id === 'train' ? null : OBJECTIVES[G.objI].id), 0);
  if (mode.id !== 'train' && rec) text('RECORD ' + OBJECTIVES[G.objI].name + ': ' + rec, W / 2, 234, '#7a8a7a', 1, 'center');
  text(TOUCH ? 'TOCA < > PARA CAMBIAR' : 'ARRIBA/ABAJO FILA · IZQ/DER CAMBIAR · ENTER DESPLEGAR · ESC MENU', W / 2, H - 10, '#7a8a7a', 1, 'center');
}

// vista grande de un vehículo en el hangar
function drawVehPreview(id, pv, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + (VEH[id].fly ? 14 : 3), y + (VEH[id].fly ? 22 : 8), 40, 30, 0, 0, 6.283); ctx.fill();
  ctx.save(); ctx.translate(x, y);
  if (id === 'inf') { pv.spd = 10; pv.phase = G.t * 4; drawInf(pv, 0, 0, { k: 5 }); }
  else if (id === 'plane') { ctx.scale(3.4, 3.4); drawPlane(pv, 0, 0, { k: 1 }); }
  else if (id === 'heli') { pv.phase = G.t * 30; ctx.scale(3.6, 3.6); drawHeli(pv, 0, 0); }
  else { ctx.scale(4.6, 4.6); drawTank(pv, 0, 0); }
  ctx.restore();
}

// ---------- pausa ----------
const PAUSE_OPTS = ['CONTINUAR', 'HANGAR', 'MENU PRINCIPAL', 'OPCIONES / TECLAS', 'SONIDO'];
function pauseAction(i) {
  if (i === 0) G.state = 'play';
  else if (i === 1) { restoreSettings(); G.state = 'hangar'; setJetSound(false); }
  else if (i === 2) { restoreSettings(); G.state = 'menu'; setJetSound(false); }
  else if (i === 3) return openOptions('pause');
  else if (i === 4) toggleMute();
  SFX.sw();
}
function updatePause() {
  const n = PAUSE_OPTS.length; G.pauseSel = G.pauseSel || 0;
  if (pressed.escape || pressed.p) { G.state = 'play'; return; }
  if (pressed.arrowup || pressed.w || pressed.padu) G.pauseSel = (G.pauseSel + n - 1) % n;
  if (pressed.arrowdown || pressed.s || pressed.padd) G.pauseSel = (G.pauseSel + 1) % n;
  if (pressed.h) return pauseAction(1); if (pressed.m) return pauseAction(2); if (pressed.o) return pauseAction(3);
  if (pressed.enter || pressed[' ']) return pauseAction(G.pauseSel);
  const mx = umx(), my = umy();
  PAUSE_OPTS.forEach((o, i) => { const y = 90 + i * 14; if (mx > 170 && mx < 310 && my > y - 3 && my < y + 10) { if (mouse.moved > 0) G.pauseSel = i; if (pressed.lmb) pauseAction(i); } });
}
function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; fullRect();
  text('PAUSA', W / 2, 50, '#7fe6ff', 4, 'center');
  PAUSE_OPTS.forEach((o, i) => {
    const y = 90 + i * 14, sel = i === G.pauseSel;
    let v = o; if (i === 4) v += ': ' + (AU.on ? 'SI' : 'NO');
    ctx.fillStyle = sel ? 'rgba(20,60,30,0.95)' : 'rgba(0,12,4,0.7)'; ctx.fillRect(170, y - 3, 140, 12);
    text(v, W / 2, y, sel ? '#fff' : '#a8c0a8', 1, 'center');
  });
  text('ENTER ELEGIR · ESC CONTINUAR · H HANGAR · M MENU · O TECLAS', W / 2, H - 20, '#7a8a7a', 1, 'center');
}

// ---------- resultado ----------
function updateResult(dt) {
  G.resultT += dt; updateFx(dt);
  if (G.resultT < 1) return;
  const r = G.result, go = st => { restoreSettings(); SFX.sw(); if (r.campOver && r.qualifies) startInitials(); else G.state = st; };
  if (pressed.enter || pressed.lmb || pressed[' ']) go('hangar');
  else if (pressed.escape) go('menu');
}
function drawResult() {
  const r = G.result, a = Math.min(1, G.resultT * 1.5);
  ctx.fillStyle = `rgba(0,0,0,${0.75 * a})`; fullRect();
  text(r.win ? 'VICTORIA' : 'DERROTA', W / 2, 30, r.win ? '#7dff3a' : '#ff3a3a', 5, 'center');
  if (r.sector) text(r.campOver ? 'CAMPAÑA TERMINADA EN EL SECTOR ' + r.sector + ' · TOTAL ' + r.campScore + ' PUNTOS' : 'SECTOR ' + r.sector + ' SUPERADO · SIGUIENTE: SECTOR ' + r.next, W / 2, 88, r.campOver ? '#ff9a3a' : '#7fe6ff', 1, 'center');
  text(r.reason, W / 2, 76, '#e8f0d0', 1, 'center');
  const L = [
    ['OBJETIVO', OBJECTIVES[G.objI].name + ' · ' + MAPS[G.mapI].name],
    ['TIEMPO', fmtT(r.time)],
    ['DERRIBOS PROPIOS', '' + r.kills],
    ['BAJAS ENEMIGAS / ALIADAS', (r.enemyLosses || 0) + ' / ' + (r.alliedLosses || 0)],
    ['DAÑO HECHO / RECIBIDO', (r.dmgDealt || 0) + ' / ' + (r.dmgTaken || 0)],
    ['BONUS', '' + Math.round(r.bonus)],
    ['PUNTOS', '' + Math.round(r.score)],
    ['RECORD', '' + Math.round(r.rec)],
    ['CREDITOS', '+' + r.earn + ' (TOTAL ' + credits() + ')'],
  ];
  L.forEach((l, i) => { text(l[0], W / 2 - 8, 98 + i * 10, '#6a9a7a', 1, 'right'); text(l[1], W / 2 + 8, 98 + i * 10, i === 8 ? '#5aa0ff' : '#fff'); });
  if ((r.newRec || (r.campOver && r.qualifies)) && (G.t * 3 | 0) % 2) text('¡NUEVO RECORD!', W / 2, 186, '#ffd23a', 2, 'center');
  if (G.resultT > 1 && (G.t * 2 | 0) % 2) text(TOUCH ? 'TOCA PARA VOLVER AL HANGAR' : 'ENTER: HANGAR · ESC: MENU', W / 2, H - 14, '#fff', 1, 'center');
}
