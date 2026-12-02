'use strict';
// =====================================================================
//  Estrategia: compañía mixta de 8 unidades (mechs, tanque, helicóptero,
//  avión e infantería) contra 6 mechs enemigos y su apoyo. Despliegue,
//  mapa táctico, órdenes por unidad, niebla de guerra y pilotaje directo
// =====================================================================
const STRAT_ROSTER = ['player', 'centinela', 'titan', 'tank', 'heli', 'plane', 'inf', 'inf'];
const STRAT_N = STRAT_ROSTER.length;
const DEPLOY_R = 120, GHOST_TIME = 20;

function startStrategy() {
  setupObjectiveState();
  const s = playerSpec();
  STRAT_ROSTER.forEach((c, i) => {
    const spec = c === 'player' ? { chId: s.chId, cfg: s.cfg, upg: true } : VEH[c] ? { chId: c, cfg: null } : { chId: c, cfg: defaultConfig(chassisById(c)) };
    spec.name = (VEH[spec.chId] ? VEH[spec.chId].name : 'LANZA') + '-' + (i + 1); spec.sid = i + 1; spec.slot = i;
    const e = spawnUnit('A', spec, i, STRAT_N); e.ai.cmd = { type: 'hold', x: e.x, y: e.y };
  });
  spawnSupport('B');
  G.enemyRoster.slice(0, 6).forEach((c, i) => spawnUnit('B', { chId: c, cfg: defaultConfig(chassisById(c)), name: ENEMY_NAMES[c] + ' ' + (i + 1), slot: i }, i, 6));
  const fit = Math.min(W / (world.w * TS), H / (world.h * TS));
  const b = world.bases.A;
  G.strat = { phase: 'deploy', sel: new Set(units().map(u => u.sid)), cam: { x: b.x, y: b.y - 120, s: Math.max(fit, 0.42) }, paused: false, help: true, drag: null, box: null, pan: null, lastKey: null, lastKeyT: 0 };
  G.view = 'map';
  msg('DESPLIEGUE', '#7fe6ff', 3.5, 'COLOCA TU COMPAÑIA Y PULSA ENTER');
}
const units = () => ents.filter(e => e.team === 'A' && e.alive && e.sid);
const unitBySid = sid => units().find(u => u.sid === sid);
const selUnits = () => units().filter(u => G.strat.sel.has(u.sid));
// conversión mapa ↔ pantalla
const m2s = (x, y) => { const c = G.strat.cam; return { x: (x - c.x) * c.s + W / 2, y: (y - c.y) * c.s + H / 2 }; };
const s2m = (x, y) => { const c = G.strat.cam; return { x: (x - W / 2) / c.s + c.x, y: (y - H / 2) / c.s + c.y }; };
function clampMapCam() { const c = G.strat.cam, fit = Math.min(W / (world.w * TS), H / (world.h * TS)) * 0.95; c.s = clamp(c.s, fit, 1.6); c.x = clamp(c.x, 0, world.w * TS); c.y = clamp(c.y, 0, world.h * TS); }
function zoomAt(f, sx, sy) { const c = G.strat.cam, before = s2m(sx, sy); c.s *= f; clampMapCam(); const after = s2m(sx, sy); c.x += before.x - after.x; c.y += before.y - after.y; clampMapCam(); }
function updateMapCamera(dt) {
  if (!G.strat) return;
  const c = G.strat.cam, sp = 420 / c.s * dt;
  let mx = (K('d') || K('arrowright') ? 1 : 0) - (K('a') || K('arrowleft') ? 1 : 0), my = (K('s') || K('arrowdown') ? 1 : 0) - (K('w') || K('arrowup') ? 1 : 0);
  if (pad) { mx += pad.mx; my += pad.my; }
  c.x += mx * sp; c.y += my * sp; clampMapCam();
}
function centerOn(list) { if (!list.length) return; const c = G.strat.cam; c.x = list.reduce((a, u) => a + u.x, 0) / list.length; c.y = list.reduce((a, u) => a + u.y, 0) / list.length; clampMapCam(); }

// ---------- órdenes ----------
function ack(u, txt) { SFX.radio(); if (u) popup(u.x, u.y - 22, u.name + ': ' + txt, '#8ac8ff'); }
function formationOffsets(n, ang) {
  const out = [], c = Math.cos(ang), s = Math.sin(ang);
  for (let i = 0; i < n; i++) { const row = Math.floor(i / 3), col = (i % 3) - (Math.min(3, n - row * 3) - 1) / 2, lx = -row * 30, ly = col * 30; out.push({ x: c * lx - s * ly, y: s * lx + c * ly }); }
  return out;
}
function orderMove(list, x, y, add) {
  if (!list.length) return;
  const cx = list.reduce((a, u) => a + u.x, 0) / list.length, cy = list.reduce((a, u) => a + u.y, 0) / list.length, ang = Math.atan2(y - cy, x - cx);
  const offs = formationOffsets(list.length, ang);
  // orden estable: el más cercano a cada hueco
  const sorted = [...list].sort((a, b) => ((a.x - cx) * Math.cos(ang + 1.57) + (a.y - cy) * Math.sin(ang + 1.57)) - ((b.x - cx) * Math.cos(ang + 1.57) + (b.y - cy) * Math.sin(ang + 1.57)));
  sorted.forEach((u, i) => {
    const p = { x: x + offs[i].x, y: y + offs[i].y };
    if (add && u.ai.cmd && u.ai.cmd.type === 'move') u.ai.cmd.path.push(p);
    else u.ai.cmd = { type: 'move', path: [p], i: 0 };
    u.ai.think = 0; u.ai.path = null;
  });
  flashes.push({ x, y, r: 30, life: 0.3, max: 0.3, c: 'b' }); G.strat.ping = { x, y, t: 0.6, c: '#7fe6ff' };
  ack(list[0], add ? 'PUNTO DE RUTA' : pick(['EN MARCHA', 'MOVIENDO', 'RECIBIDO']));
}
function orderAttack(list, t) { for (const u of list) { u.ai.cmd = { type: 'attack', target: t }; u.ai.think = 0; u.ai.path = null; } G.strat.ping = { x: t.x, y: t.y, t: 0.6, c: '#ff5a3a' }; ack(list[0], 'ATACANDO'); }
function orderHold(list) { for (const u of list) { u.ai.cmd = { type: 'hold', x: u.x, y: u.y }; u.ai.think = 0; } if (list.length) ack(list[0], 'MANTENEMOS POSICION'); }
function orderFree(list) { for (const u of list) { u.ai.cmd = null; u.ai.think = 0; } if (list.length) ack(list[0], 'LIBRE ACCION'); }
function cmdName(u) { const c = u.ai && u.ai.cmd; if (!c) return 'LIBRE'; return { move: 'MOVER', hold: 'MANTENER', attack: 'ATACAR' }[c.type]; }

// ---------- pilotaje ----------
function pilot(u) {
  if (!u || !u.alive) return;
  player = u; u.isPlayer = true; G.view = 'pilot'; G.track = false; G.lock = null; aimMode = TOUCH ? 'touch' : 'mouse';
  G.strat.sel = new Set([u.sid]); updateCamera(0, true);
  msg('PILOTANDO ' + u.name, '#7fe6ff', 2, 'ENTER: VOLVER AL MAPA');
}
function leavePilot(dead) {
  const u = player;
  if (u) { u.isPlayer = false; u.jet = false; if (u.alive) { u.ai.cmd = { type: 'hold', x: u.x, y: u.y }; u.ai.think = 0; } }
  player = null; G.view = 'map'; G.track = false; G.lock = null; setJetSound(false);
  if (u) { G.strat.cam.x = u.x; G.strat.cam.y = u.y; clampMapCam(); }
  if (dead) msg((u ? u.name : 'UNIDAD') + ' DESTRUIDO', '#ff3a3a', 2.5, 'VUELVES AL MAPA TÁCTICO');
}
function beginCombat() { G.strat.phase = 'combat'; G.strat.help = false; for (const u of units()) u.ai.cmd = { type: 'hold', x: u.x, y: u.y }; msg('¡COMBATE!', '#ffd23a', 2.5, OBJECTIVES[G.objI].d); SFX.ok(); }

// ---------- entrada del mapa ----------
function unitAtScreen(sx, sy, list) { let best = null, bd = 12; for (const u of list) { const p = m2s(u.x, u.y), d = Math.hypot(p.x - sx, p.y - sy); if (d < bd) { bd = d; best = u; } } return best; }
function knownEnemies() { return ents.filter(e => e.alive && e.team === 'B' && G.t - (e.visA || -9) < VIS_GRACE); }
function cardRects() { const n = STRAT_N, cw = Math.min(92, (W - 8) / n - 2), y = H - 34; return Array.from({ length: n }, (_, i) => ({ x: 4 + i * (cw + 2), y, w: cw, h: 30, sid: i + 1 })); }
function updateStrategyInput(dt) {
  const S = G.strat; if (!S) return;
  if (S.ping) { S.ping.t -= dt; if (S.ping.t <= 0) S.ping = null; }
  if (G.view === 'pilot') { if (pressed.enter) leavePilot(false); return; }
  const m = s2m(mouse.x, mouse.y);
  // zoom y desplazamiento
  if (mouse.wheel) zoomAt(mouse.wheel > 0 ? 1 / 1.2 : 1.2, mouse.x, mouse.y);
  if (pressed['+'] || pressed['=']) zoomAt(1.2, W / 2, H / 2); if (pressed['-']) zoomAt(1 / 1.2, W / 2, H / 2);
  if (pressed.mmb) S.pan = { x: mouse.x, y: mouse.y }; if (S.pan) { if (!mouse.mdown) S.pan = null; else { S.cam.x -= (mouse.x - S.pan.x) / S.cam.s; S.cam.y -= (mouse.y - S.pan.y) / S.cam.s; S.pan = { x: mouse.x, y: mouse.y }; clampMapCam(); } }
  // teclas
  for (let i = 1; i <= STRAT_N; i++) if (pressed['' + i]) { const u = unitBySid(i); if (u) { if (S.lastKey === i && G.t - S.lastKeyT < 0.35) centerOn([u]); S.sel = new Set([i]); S.lastKey = i; S.lastKeyT = G.t; SFX.sw(); } }
  if (pressed['0'] || pressed['º'] || pressed['`']) { S.sel = new Set(units().map(u => u.sid)); if (S.lastKey === 0 && G.t - S.lastKeyT < 0.35) centerOn(units()); S.lastKey = 0; S.lastKeyT = G.t; SFX.sw(); }
  if (pressed.c || pressed.f) centerOn(selUnits().length ? selUnits() : units());
  if (pressed.f1 || pressed['?'] || pressed.i) S.help = !S.help;
  if (S.phase === 'deploy') {
    if (pressed.enter) beginCombat();
  } else {
    if (pressed[' ']) { S.paused = !S.paused; SFX.sw(); msg(S.paused ? 'PAUSA TÁCTICA' : 'REANUDAR', '#7fe6ff', 1.2); }
    if (pressed.h) orderHold(selUnits()); if (pressed.l) orderFree(selUnits());
    if (pressed.enter) { const u = selUnits()[0] || units()[0]; if (u) { pilot(u); return; } }
  }
  // botones en pantalla (ratón y táctil)
  if (pressed.lmb) {
    const b = mapButtons().find(b => mouse.x >= b.x && mouse.x < b.x + b.w && mouse.y >= b.y && mouse.y < b.y + b.h);
    if (b) { mapButton(b.id); return; }
  }
  // tarjetas
  const onCards = mouse.y > H - 36;
  if (pressed.lmb && onCards) {
    const c = cardRects().find(r => mouse.x >= r.x && mouse.x < r.x + r.w && mouse.y >= r.y && mouse.y < r.y + r.h);
    if (c) { const u = unitBySid(c.sid); if (u) { if (mouse.dbl && S.phase === 'combat') { pilot(u); return; } if (K('shift')) { S.sel.has(c.sid) ? S.sel.delete(c.sid) : S.sel.add(c.sid); } else S.sel = new Set([c.sid]); SFX.sw(); } }
    return;
  }
  // ratón en el mapa
  if (pressed.lmb) {
    const u = unitAtScreen(mouse.x, mouse.y, units());
    if (u && mouse.dbl && S.phase === 'combat') { pilot(u); return; }
    if (u && S.phase === 'deploy') { S.drag = u; if (!S.sel.has(u.sid)) S.sel = new Set([u.sid]); }
    else if (u) { if (K('shift')) { S.sel.has(u.sid) ? S.sel.delete(u.sid) : S.sel.add(u.sid); } else S.sel = new Set([u.sid]); SFX.sw(); }
    else S.box = { x0: mouse.x, y0: mouse.y };
  }
  if (S.drag) {
    if (!mouse.down) S.drag = null;
    else { const b = world.bases.A; let dx = m.x - b.x, dy = m.y - b.y; const d = Math.hypot(dx, dy); if (d > DEPLOY_R) { dx *= DEPLOY_R / d; dy *= DEPLOY_R / d; } const p = { x: b.x + dx, y: b.y + dy }; if (!blocksT(tAt(p.x, p.y)) && tAt(p.x, p.y) !== T_WA) { S.drag.x = p.x; S.drag.y = p.y; S.drag.ai.cmd = { type: 'hold', x: p.x, y: p.y }; } }
  }
  if (S.box && !mouse.down) {
    const b = S.box, x0 = Math.min(b.x0, mouse.x), x1 = Math.max(b.x0, mouse.x), y0 = Math.min(b.y0, mouse.y), y1 = Math.max(b.y0, mouse.y);
    if (x1 - x0 > 4 || y1 - y0 > 4) { const inBox = units().filter(u => { const p = m2s(u.x, u.y); return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1; }); if (!K('shift')) S.sel = new Set(); inBox.forEach(u => S.sel.add(u.sid)); if (inBox.length) SFX.sw(); }
    else if (!K('shift')) {
      // toque en el suelo con unidades seleccionadas (táctil): mover / atacar
      if (TOUCH && S.sel.size) mapOrder(m, false); else S.sel = new Set();
    }
    S.box = null;
  }
  if (pressed.rmb) mapOrder(m, K('shift'));
}
function mapButtons() {
  const ids = G.strat.phase === 'deploy' ? [['go', 'COMBATE [ENTER]']] : [['pause', G.strat.paused ? 'REANUDAR [ESP]' : 'PAUSA [ESP]'], ['pilot', 'PILOTAR [ENTER]'], ['hold', 'MANTENER [H]'], ['free', 'LIBRE [L]'], ['all', 'TODAS [0]']];
  return ids.map((b, i) => ({ id: b[0], l: b[1], x: W - 76, y: 34 + i * 14, w: 72, h: 12 }));
}
function mapButton(id) {
  const S = G.strat; SFX.sw();
  if (id === 'go') beginCombat();
  else if (id === 'pause') { S.paused = !S.paused; msg(S.paused ? 'PAUSA TÁCTICA' : 'REANUDAR', '#7fe6ff', 1.2); }
  else if (id === 'pilot') { const u = selUnits()[0] || units()[0]; if (u) pilot(u); }
  else if (id === 'hold') orderHold(selUnits());
  else if (id === 'free') orderFree(selUnits());
  else if (id === 'all') S.sel = new Set(units().map(u => u.sid));
}
function drawMapButtons() {
  const hov = b => mouse.x >= b.x && mouse.x < b.x + b.w && mouse.y >= b.y && mouse.y < b.y + b.h;
  for (const b of mapButtons()) { const h = hov(b), on = b.id === 'pause' && G.strat.paused; box(b.x, b.y, b.w, b.h, on ? 'rgba(40,80,120,0.9)' : h ? 'rgba(20,60,30,0.95)' : 'rgba(0,10,4,0.82)', h ? '#7dff3a' : '#1d3a1d'); text(b.l, b.x + b.w / 2, b.y + 3, h ? '#fff' : '#a8c0a8', 1, 'center', null); }
}
function mapOrder(m, add) {
  const S = G.strat, list = selUnits(); if (!list.length) return;
  if (S.phase === 'deploy') {
    const b = world.bases.A, offs = formationOffsets(list.length, -Math.PI / 2);
    list.forEach((u, i) => { let x = m.x + offs[i].x, y = m.y + offs[i].y, dx = x - b.x, dy = y - b.y; const d = Math.hypot(dx, dy); if (d > DEPLOY_R) { x = b.x + dx * DEPLOY_R / d; y = b.y + dy * DEPLOY_R / d; } const p = freeSpot(x, y, 10); u.x = p.x; u.y = p.y; u.ai.cmd = { type: 'hold', x: p.x, y: p.y }; });
    SFX.sw(); return;
  }
  const s = m2s(m.x, m.y); let t = null, bd = 12;
  for (const e of knownEnemies()) { const p = m2s(e.x, e.y), d = Math.hypot(p.x - s.x, p.y - s.y); if (d < bd) { bd = d; t = e; } }
  if (t) orderAttack(list, t); else orderMove(list, m.x, m.y, add);
}

// ---------- dibujo del mapa táctico ----------
function drawStrategyMap() {
  const S = G.strat, c = S.cam;
  ctx.fillStyle = '#05080a'; ctx.fillRect(0, 0, W, H);
  const tl = m2s(0, 0), sw = world.w * TS * c.s, sh = world.h * TS * c.s;
  ctx.imageSmoothingEnabled = c.s < 0.9; ctx.drawImage(world.canvas, tl.x, tl.y, sw, sh); ctx.drawImage(world.decal, tl.x, tl.y, sw, sh); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(0,20,10,0.35)'; ctx.fillRect(tl.x, tl.y, sw, sh);
  if (TIMES[G.timeI].dark > 0.5) { ctx.fillStyle = 'rgba(0,0,20,0.35)'; ctx.fillRect(tl.x, tl.y, sw, sh); }
  // rejilla táctica (cada 200 m)
  ctx.fillStyle = 'rgba(120,255,160,0.07)';
  for (let x = 0; x <= world.w * TS; x += 100) { const p = m2s(x, 0); ctx.fillRect(Math.round(p.x), tl.y, 1, sh); }
  for (let y = 0; y <= world.h * TS; y += 100) { const p = m2s(0, y); ctx.fillRect(tl.x, Math.round(p.y), sw, 1); }
  const circ = (x, y, r, col, dash, fill) => { const p = m2s(x, y); ctx.beginPath(); ctx.arc(p.x, p.y, r * c.s, 0, 6.283); if (fill) { ctx.fillStyle = fill; ctx.fill(); } ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); };
  // zona de despliegue
  if (S.phase === 'deploy') { const b = world.bases.A; circ(b.x, b.y, DEPLOY_R, (G.t * 3 | 0) % 2 ? '#7fe6ff' : '#3a7a9a', [4, 3], 'rgba(90,180,255,0.08)'); const p = m2s(b.x, b.y - DEPLOY_R); text('ZONA DE DESPLIEGUE', p.x, p.y - 8, '#7fe6ff', 1, 'center'); }
  // objetivos
  drawObjectivesMap(circ);
  // restos
  for (const w of wrecks) { const p = m2s(w.x, w.y); ctx.fillStyle = '#3a3a3a'; ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4); }
  // disparos
  for (const b of beams) { const a = m2s(b.x0, b.y0), z = m2s(b.x1, b.y1); ctx.strokeStyle = b.col; ctx.globalAlpha = b.life / b.max; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(z.x, z.y); ctx.stroke(); } ctx.globalAlpha = 1;
  for (const q of projs) { if (q.delay > 0) continue; const p = m2s(q.x, q.y); ctx.fillStyle = q.type === 'missile' ? '#ffd0a0' : q.col; ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
  // unidad seleccionada: alcances
  const sel = selUnits();
  if (sel.length === 1) { const u = sel[0]; circ(u.x, u.y, visRange(u), 'rgba(127,230,255,0.35)', [2, 3]); circ(u.x, u.y, u.maxRange, 'rgba(255,210,58,0.35)', [5, 3]); }
  // líneas de órdenes
  for (const u of sel) { const cm = u.ai.cmd, p0 = m2s(u.x, u.y); if (!cm) continue;
    if (cm.type === 'move') { ctx.strokeStyle = '#7fe6ff'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); for (let i = cm.i; i < cm.path.length; i++) { const q = m2s(cm.path[i].x, cm.path[i].y); ctx.lineTo(q.x, q.y); } ctx.stroke(); ctx.setLineDash([]); for (let i = cm.i; i < cm.path.length; i++) { const q = m2s(cm.path[i].x, cm.path[i].y); ctx.fillStyle = '#7fe6ff'; ctx.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, 3, 3); } }
    else if (cm.type === 'attack' && cm.target && cm.target.alive) { const lk = G.t - (cm.target.visA || -9) < VIS_GRACE ? cm.target : (cm.target.lastKnown || cm.target), q = m2s(lk.x, lk.y); ctx.strokeStyle = '#ff5a3a'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.setLineDash([]); }
    else if (cm.type === 'hold') { const q = m2s(cm.x, cm.y); ctx.strokeStyle = '#ffd23a'; ctx.strokeRect(Math.round(q.x) - 3, Math.round(q.y) - 3, 6, 6); } }
  // camiones
  for (const t of G.trucks) { if (!t.alive) continue; const p = m2s(t.x, t.y); ctx.fillStyle = '#000'; ctx.fillRect(Math.round(p.x) - 4, Math.round(p.y) - 3, 8, 6); ctx.fillStyle = '#8ac8ff'; ctx.fillRect(Math.round(p.x) - 3, Math.round(p.y) - 2, 6, 4); }
  // enemigos: detectados o fantasma en la última posición conocida
  for (const e of ents) {
    if (e.team !== 'B' || !e.alive) continue;
    const seen = G.t - (e.visA || -9) < VIS_GRACE;
    if (seen) drawDiamond(m2s(e.x, e.y), e, false);
    else if (e.lastKnown && G.t - e.lastKnown.t < GHOST_TIME) drawDiamond(m2s(e.lastKnown.x, e.lastKnown.y), e, true);
  }
  // unidades propias
  for (const u of units()) drawUnitIcon(u, S.sel.has(u.sid));
  if (S.ping) { const p = m2s(S.ping.x, S.ping.y), r = (0.6 - S.ping.t) * 30; ctx.strokeStyle = S.ping.c; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.stroke(); }
  // caja de selección
  if (S.box) { const b = S.box; ctx.strokeStyle = '#7dff3a'; ctx.setLineDash([2, 2]); ctx.strokeRect(Math.min(b.x0, mouse.x) + 0.5, Math.min(b.y0, mouse.y) + 0.5, Math.abs(mouse.x - b.x0), Math.abs(mouse.y - b.y0)); ctx.setLineDash([]); }
  drawMissionBar(); drawCards(); drawMapButtons();
  if (S.help) drawMapHelp();
  else text('F1 / I: AYUDA', 4, 24, '#4a7a5a');
  if (S.phase === 'deploy') { text('DESPLIEGUE', W / 2, H - 58, '#7fe6ff', 2, 'center'); text('ARRASTRA LAS UNIDADES O CLIC DERECHO. ENTER: COMBATE', W / 2, H - 46, '#c8d0c0', 1, 'center'); }
  else if (S.paused && (G.t * 2 | 0) % 2) text('PAUSA TÁCTICA', W / 2, 30, '#7fe6ff', 2, 'center');
  drawMsg();
  // cursor
  const mx = Math.round(mouse.x), my = Math.round(mouse.y), en = knownEnemies().find(e => { const p = m2s(e.x, e.y); return Math.hypot(p.x - mx, p.y - my) < 12; });
  ctx.fillStyle = en && S.sel.size ? '#ff5a3a' : '#7dff3a'; ctx.fillRect(mx - 5, my, 4, 1); ctx.fillRect(mx + 2, my, 4, 1); ctx.fillRect(mx, my - 5, 1, 4); ctx.fillRect(mx, my + 2, 1, 4);
}
function drawDiamond(p, e, ghost) {
  const x = Math.round(p.x), y = Math.round(p.y), r = e.kind === 'mech' ? 5 : 4, L = unitLetter(e);
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
  if (ghost) { ctx.strokeStyle = 'rgba(255,90,60,0.6)'; ctx.setLineDash([2, 2]); ctx.stroke(); ctx.setLineDash([]); text('?', x, y - 2, '#ff8a6a', 1, 'center', null); return; }
  ctx.fillStyle = '#3a0a06'; ctx.fill(); ctx.strokeStyle = '#ff5a3a'; ctx.stroke();
  if (L) text(L, x, y - 2, '#ffb0a0', 1, 'center', null);
}
function drawUnitIcon(u, sel) {
  const p = m2s(u.x, u.y), x = Math.round(p.x), y = Math.round(p.y);
  if (sel) { ctx.strokeStyle = '#7dff3a'; ctx.strokeRect(x - 8.5, y - 6.5, 17, 13); }
  ctx.fillStyle = '#04121e'; ctx.fillRect(x - 7, y - 5, 14, 10); ctx.fillStyle = sel ? '#5ab0ff' : u.fly ? '#3a6ab0' : '#3a8ae0'; ctx.fillRect(x - 6, y - 4, 12, 8);
  if (u.fly) { ctx.fillStyle = '#8ac8ff'; ctx.fillRect(x - 6, y - 6, 12, 1); }
  text(unitLetter(u) + u.sid, x, y - 2, '#fff', 1, 'center', null);
  ctx.strokeStyle = '#8ac8ff'; ctx.beginPath(); ctx.moveTo(x + Math.cos(u.ta) * 7, y + Math.sin(u.ta) * 7); ctx.lineTo(x + Math.cos(u.ta) * 11, y + Math.sin(u.ta) * 11); ctx.stroke();
  const a = hpFrac(u); bar(x - 7, y + 6, 14, 2, a, a > 0.5 ? '#7dff3a' : a > 0.25 ? '#ffd23a' : '#ff3a3a', '#300');
  if (u.shutdown > 0) text('APAGADO', x, y - 12, '#ff3a3a', 1, 'center');
}
const unitLetter = u => u.kind === 'mech' ? u.ch.L : VEH[u.kind] ? VEH[u.kind].L : u.kind === 'turret' ? 'X' : '';
// salud de cualquier unidad (0-1)
const hpFrac = u => u.kind === 'mech' ? armorFrac(u) : u.hp / u.maxHp;
function armorFrac(u) { let a = 0, m = 0; for (const s of SECTIONS) { a += u.armor[s]; m += u.maxArmor[s]; } return Math.min(u.armor.CT / u.maxArmor.CT, u.armor.LEGS / u.maxArmor.LEGS, a / m * 1.2); }
function drawCards() {
  for (const r of cardRects()) {
    const u = unitBySid(r.sid), sel = G.strat.sel.has(r.sid);
    box(r.x, r.y, r.w, r.h, sel ? 'rgba(10,40,20,0.9)' : 'rgba(0,10,4,0.82)', sel ? '#7dff3a' : '#1d3a1d');
    if (!u) { const rs = G.respawns.find(q => q.team === 'A' && q.spec.sid === r.sid); text(r.sid + ' ' + unitName(STRAT_ROSTER[r.sid - 1] === 'player' ? playerSpec().chId : STRAT_ROSTER[r.sid - 1]), r.x + 3, r.y + 3, '#7a5a5a'); text(rs ? 'REFUERZO ' + Math.ceil(rs.t - G.missionT) + 'S' : 'DESTRUIDO', r.x + 3, r.y + 12, '#ff5a3a'); continue; }
    text(r.sid + ' ' + unitName(u.kind === 'mech' ? u.ch.id : u.kind), r.x + 3, r.y + 3, sel ? '#fff' : '#a8c0a8');
    const a = hpFrac(u); text('BL', r.x + 3, r.y + 11, '#6a8a6a'); bar(r.x + 13, r.y + 11, r.w - 17, 4, a, a > 0.5 ? '#7dff3a' : a > 0.25 ? '#ffd23a' : '#ff3a3a', '#200');
    if (u.kind === 'mech') { text('CA', r.x + 3, r.y + 17, '#6a8a6a'); bar(r.x + 13, r.y + 17, r.w - 17, 4, u.heat / 100, u.heat > 80 ? '#ff3a3a' : '#ff9a2a', '#201000'); }
    else { const am = u.weapons.filter(w => w.ammoMax), f = am.length ? am.reduce((s, w) => s + w.ammo / w.ammoMax, 0) / am.length : 1; text('MU', r.x + 3, r.y + 17, '#6a8a6a'); bar(r.x + 13, r.y + 17, r.w - 17, 4, f, '#ff9a2a', '#201000'); }
    const st = cmdName(u) + (u.ai.status && u.ai.status !== 'MANTENIENDO' ? ' ' + u.ai.status : ''); text(st.slice(0, Math.floor((r.w - 4) / 4)), r.x + 3, r.y + 23, '#7fe6ff');
  }
}
function drawMapHelp() {
  const L = G.strat.phase === 'deploy'
    ? [['ARRASTRAR', 'COLOCAR UNIDAD'], ['CLIC DER', 'COLOCAR SELECCION'], ['CLIC / CAJA', 'SELECCIONAR'], ['1-8 · 0', 'UNIDAD · TODAS'], ['RUEDA · WASD', 'ZOOM · MOVER VISTA'], ['ENTER', 'COMENZAR COMBATE']]
    : [['CLIC / CAJA', 'SELECCIONAR (MAYUS AÑADE)'], ['CLIC DER', 'MOVER / ATACAR'], ['MAYUS+CLIC DER', 'PUNTO DE RUTA'], ['H · L', 'MANTENER · LIBRE'], ['ESPACIO', 'PAUSA TACTICA'], ['ENTER · DOBLE CLIC', 'PILOTAR'], ['1-8 · 0 · C', 'UNIDAD · TODAS · CENTRAR'], ['RUEDA · WASD', 'ZOOM · MOVER VISTA']];
  box(4, 22, 186, L.length * 8 + 8);
  L.forEach((l, i) => { text(l[0], 8, 27 + i * 8, '#7fe6ff'); text(l[1], 84, 27 + i * 8, '#c8d0c0'); });
}
