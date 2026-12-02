'use strict';
// =====================================================================
//  Estrategia: mandas un ejército de 16 unidades (mechs, tanques,
//  infantería y aviación) organizado en grupos. Seleccionas grupos,
//  los mueves por el mapa y les ordenas atacar o defender en conjunto.
//  Niebla de guerra y pilotaje directo de cualquier unidad.
// =====================================================================
// ejército inicial: cada grupo es una tecla (1-4); se pueden rehacer con G + número
const ARMY = [
  { n: 'MECHS', u: ['player', 'centinela', 'titan', 'halcon'] },
  { n: 'BLINDADOS', u: ['tank', 'tank', 'tank', 'tank'] },
  { n: 'INFANTERIA', u: ['inf', 'inf', 'inf', 'inf'] },
  { n: 'AVIACION', u: ['heli', 'heli', 'plane', 'plane'] },
];
const STRAT_N = ARMY.reduce((a, g) => a + g.u.length, 0), MAX_GROUPS = 9;
// ejército enemigo según dificultad (además de sus 6 mechs y sus torretas)
const ENEMY_ARMY = [{ tank: 2, inf: 3, heli: 1, plane: 0 }, { tank: 3, inf: 4, heli: 1, plane: 1 }, { tank: 4, inf: 4, heli: 2, plane: 2 }];
const DEPLOY_R = 160, GHOST_TIME = 20, DEFEND_R = 100;
const GROUP_COL = ['#7dff3a', '#ffd23a', '#ff9a2a', '#7fe6ff', '#ff6ae0', '#b0a0ff', '#ffffff', '#ff5a5a', '#5affc0'];
const ROLE = { mech: 0, tank: 0, inf: 1, heli: 2, plane: 3 };   // orden en la formación: blindados delante, aviación detrás

// despliegue en rejilla alrededor de la base
function armySpot(team, i, n) {
  const b = world.bases[team], cols = 4, row = Math.floor(i / cols), col = i % cols, dir = team === 'A' ? 1 : -1;
  return freeSpot(b.x + (col - 1.5) * 30, b.y + dir * (row * 26 - 20), 14);
}
function startStrategy() {
  setupObjectiveState();
  G.tickets.A = 14; G.tickets.B += 4;
  const s = playerSpec(), groups = [];
  let sid = 0;
  ARMY.forEach((g, gi) => {
    const set = new Set();
    for (const c of g.u) {
      sid++;
      const spec = c === 'player' ? { chId: s.chId, cfg: s.cfg, upg: true } : VEH[c] ? { chId: c, cfg: null } : { chId: c, cfg: defaultConfig(chassisById(c)) };
      spec.name = (VEH[spec.chId] ? VEH[spec.chId].name : chassisById(spec.chId).name) + '-' + sid; spec.sid = sid; spec.slot = sid - 1; spec.pos = armySpot('A', sid - 1, STRAT_N);
      const e = spawnUnit('A', spec, sid - 1, STRAT_N); e.ai.cmd = { type: 'hold', x: e.x, y: e.y };
      set.add(sid);
    }
    groups[gi + 1] = { n: g.n, sids: set };
  });
  // enemigo: 6 mechs y su ejército (con refuerzos) más las torretas fijas
  const E = ENEMY_ARMY[G.campaign ? clamp(Math.floor((G.camp.sector - 1) / 2), 0, 2) : G.diffI], list = [...G.enemyRoster.slice(0, 6)];
  for (const k of ['tank', 'inf', 'heli', 'plane']) for (let i = 0; i < E[k]; i++) list.push(k);
  list.forEach((c, i) => spawnUnit('B', { chId: c, cfg: VEH[c] ? null : defaultConfig(chassisById(c)), name: (VEH[c] ? VEH[c].name : ENEMY_NAMES[c]) + ' ' + (i + 1), slot: i, pos: armySpot('B', i, list.length) }, i, list.length));
  G.support = { turret: G.support.turret }; spawnSupport('B');
  const fit = Math.min(W / (world.w * TS), H / (world.h * TS));
  const b = world.bases.A;
  G.strat = { phase: 'deploy', sel: new Set(units().map(u => u.sid)), groups, cam: { x: b.x, y: b.y - 100, s: Math.max(fit, 0.7) }, paused: false, help: true, drag: null, box: null, pan: null, lastKey: null, lastKeyT: 0, mode: null };
  G.view = 'map';
  msg('DESPLIEGUE', '#7fe6ff', 3.5, 'COLOCA TU EJERCITO Y PULSA ENTER');
}
const units = () => ents.filter(e => e.team === 'A' && e.alive && e.sid);
const unitBySid = sid => units().find(u => u.sid === sid);
const selUnits = () => units().filter(u => G.strat.sel.has(u.sid));
const groupOf = sid => { const g = G.strat.groups; for (let i = 1; i <= MAX_GROUPS; i++) if (g[i] && g[i].sids.has(sid)) return i; return 0; };
const groupUnits = i => { const g = G.strat.groups[i]; return g ? units().filter(u => g.sids.has(u.sid)) : []; };
// conversión mapa ↔ pantalla
const m2s = (x, y) => { const c = G.strat.cam; return { x: (x - c.x) * c.s + W / 2, y: (y - c.y) * c.s + H / 2 }; };
const s2m = (x, y) => { const c = G.strat.cam; return { x: (x - W / 2) / c.s + c.x, y: (y - H / 2) / c.s + c.y }; };
function clampMapCam() {
  // la vista no se sale del mapa (salvo con el zoom mínimo, que lo muestra entero)
  const c = G.strat.cam, M = world.w * TS, fit = Math.min(W / M, H / (world.h * TS)) * 0.95; c.s = clamp(c.s, fit, 1.6);
  const hw = W / (2 * c.s), hh = H / (2 * c.s), mh = world.h * TS;
  c.x = hw * 2 < M ? clamp(c.x, hw, M - hw) : M / 2; c.y = hh * 2 < mh ? clamp(c.y, hh - 30 / c.s, mh - hh + 30 / c.s) : mh / 2;
}
function zoomAt(f, sx, sy) { const c = G.strat.cam, before = s2m(sx, sy); c.s *= f; clampMapCam(); const after = s2m(sx, sy); c.x += before.x - after.x; c.y += before.y - after.y; clampMapCam(); }
function updateMapCamera(dt) {
  if (!G.strat) return;
  const c = G.strat.cam, sp = 420 / c.s * dt;
  let mx = (K('d') || K('arrowright') ? 1 : 0) - (K('a') || K('arrowleft') ? 1 : 0), my = (K('s') || K('arrowdown') ? 1 : 0) - (K('w') || K('arrowup') ? 1 : 0);
  // desplazamiento por el borde de la pantalla con el ratón
  if (!TOUCH && mouse.inside !== false && !G.strat.drag && !G.strat.box) { if (mouse.x < 3) mx--; else if (mouse.x > W - 4) mx++; if (mouse.y < 3) my--; else if (mouse.y > H - 4) my++; }
  if (pad) { mx += pad.mx; my += pad.my; }
  c.x += clamp(mx, -1, 1) * sp; c.y += clamp(my, -1, 1) * sp; clampMapCam();
}
function centerOn(list) { if (!list.length) return; const c = G.strat.cam; c.x = list.reduce((a, u) => a + u.x, 0) / list.length; c.y = list.reduce((a, u) => a + u.y, 0) / list.length; clampMapCam(); }

// ---------- grupos ----------
function selectGroup(i, add) {
  const S = G.strat, g = S.groups[i]; if (!g || !groupUnits(i).length) { SFX.deny(); return; }
  if (!add) S.sel = new Set();
  for (const sid of g.sids) if (unitBySid(sid)) S.sel.add(sid);
  if (S.lastKey === i && G.t - S.lastKeyT < 0.35) centerOn(groupUnits(i));
  S.lastKey = i; S.lastKeyT = G.t; SFX.sw();
}
function assignGroup(i) {
  const S = G.strat, list = selUnits(); if (!list.length) { SFX.deny(); return; }
  for (let k = 1; k <= MAX_GROUPS; k++) if (S.groups[k]) for (const u of list) S.groups[k].sids.delete(u.sid);
  const old = S.groups[i];
  S.groups[i] = { n: old && old.sids.size ? old.n : 'GRUPO ' + i, sids: new Set(list.map(u => u.sid)) };
  for (let k = 1; k <= MAX_GROUPS; k++) if (S.groups[k] && !S.groups[k].sids.size) S.groups[k] = null;
  SFX.ok(); msg('GRUPO ' + i + ': ' + list.length + ' UNIDADES', '#7fe6ff', 1.6, composition(list));
}
function composition(list) {
  const c = {}; for (const u of list) { const k = u.kind === 'mech' ? 'MECH' : VEH[u.kind].name; c[k] = (c[k] || 0) + 1; }
  return Object.entries(c).map(([k, n]) => n + ' ' + k).join(' · ');
}
// estado dominante de un grupo
function groupStatus(list) { const c = {}; for (const u of list) { const s = cmdName(u); c[s] = (c[s] || 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; }

// un refuerzo recién desplegado se une a la orden que tenga su grupo
function rejoinGroup(e) {
  // si no queda nadie del grupo, usa la última orden que recibió el grupo
  const gi = groupOf(e.sid), mate = gi && groupUnits(gi).find(u => u !== e && u.ai && u.ai.cmd && ['move', 'amove', 'defend'].includes(u.ai.cmd.type));
  const c = mate ? mate.ai.cmd : gi && G.strat.groups[gi].last; if (!c) return;
  const x = c.type === 'defend' ? c.x : c.fx, y = c.type === 'defend' ? c.y : c.fy, o = { x: rand(-20, 20), y: rand(-20, 20) };
  e.ai.cmd = c.type === 'defend' ? { type: 'defend', x, y, ox: o.x, oy: o.y, r: c.r } : { type: c.type, path: [{ x: x + o.x, y: y + o.y }], i: 0, cap: null, fx: x, fy: y, ox: o.x, oy: o.y };
  popup(e.x, e.y - 18, e.name + ': ME UNO AL GRUPO ' + gi, '#8ac8ff');
}

// ---------- órdenes ----------
function ack(u, txt) { SFX.radio(); if (u) popup(u.x, u.y - 22, u.name + ': ' + txt, '#8ac8ff'); }
// formación en filas perpendiculares a la marcha: blindados delante, infantería, aviación detrás
function formationOffsets(n, ang) {
  const out = [], c = Math.cos(ang), s = Math.sin(ang), cols = Math.max(3, Math.ceil(Math.sqrt(n * 1.6))), sp = 26;
  for (let i = 0; i < n; i++) { const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), col = (i % cols) - (inRow - 1) / 2, lx = -row * sp, ly = col * sp; out.push({ x: c * lx - s * ly, y: s * lx + c * ly }); }
  return out;
}
// la velocidad del grupo es la de su unidad de tierra más lenta (los aviones no pueden frenar tanto)
function groupCap(list) { const g = list.filter(u => u.kind !== 'plane'); return g.length > 1 ? Math.min(...g.map(u => u.maxSpd)) : null; }
function formationFor(list, x, y) {
  const cx = list.reduce((a, u) => a + u.x, 0) / list.length, cy = list.reduce((a, u) => a + u.y, 0) / list.length, ang = Math.atan2(y - cy, x - cx);
  const offs = formationOffsets(list.length, ang), side = u => (u.x - cx) * Math.cos(ang + 1.57) + (u.y - cy) * Math.sin(ang + 1.57);
  const sorted = [...list].sort((a, b) => (ROLE[a.kind] - ROLE[b.kind]) || (side(a) - side(b)));
  return sorted.map((u, i) => ({ u, o: offs[i] }));
}
function issue(list, type, x, y, add) {
  if (!list.length) return;
  const cap = groupCap(list);
  if (!add) for (const u of list) { const gi = groupOf(u.sid); if (gi) G.strat.groups[gi].last = { type, x, y, fx: x, fy: y, r: DEFEND_R }; }
  for (const { u, o } of formationFor(list, x, y)) {
    const p = { x: x + o.x, y: y + o.y };
    if (add && u.ai.cmd && (u.ai.cmd.type === 'move' || u.ai.cmd.type === 'amove')) { u.ai.cmd.path.push(p); u.ai.cmd.fx = x; u.ai.cmd.fy = y; }
    else if (type === 'defend') u.ai.cmd = { type: 'defend', x, y, ox: o.x, oy: o.y, r: DEFEND_R };
    else u.ai.cmd = { type, path: [p], i: 0, cap, fx: x, fy: y, ox: o.x, oy: o.y };
    u.ai.think = 0; u.ai.path = null;
  }
  const col = type === 'amove' ? '#ff9a3a' : type === 'defend' ? '#ffd23a' : '#7fe6ff';
  flashes.push({ x, y, r: 30, life: 0.3, max: 0.3, c: 'b' }); G.strat.ping = { x, y, t: 0.6, c: col };
  ack(list[0], add ? 'PUNTO DE RUTA' : type === 'amove' ? pick(['¡AL ATAQUE!', 'AVANZAMOS DISPARANDO', '¡A POR ELLOS!']) : type === 'defend' ? pick(['DEFENDEMOS LA ZONA', 'NADIE PASA', 'POSICION DEFENSIVA']) : pick(['EN MARCHA', 'MOVIENDO', 'RECIBIDO']));
}
const orderMove = (list, x, y, add) => issue(list, 'move', x, y, add);
function orderAttack(list, t) { for (const u of list) { u.ai.cmd = { type: 'attack', target: t }; u.ai.think = 0; u.ai.path = null; } G.strat.ping = { x: t.x, y: t.y, t: 0.6, c: '#ff5a3a' }; ack(list[0], 'ATACANDO ' + t.name); }
function orderHold(list) { for (const u of list) { u.ai.cmd = { type: 'hold', x: u.x, y: u.y }; u.ai.think = 0; } if (list.length) ack(list[0], 'MANTENEMOS POSICION'); }
function orderFree(list) { for (const u of list) { u.ai.cmd = null; u.ai.think = 0; } if (list.length) ack(list[0], 'LIBRE ACCION'); }
function cmdName(u) { const c = u.ai && u.ai.cmd; if (!c) return 'LIBRE'; return { move: 'MOVER', amove: 'ATACAR', hold: 'MANTENER', attack: 'ATACAR', defend: 'DEFENDER' }[c.type]; }

// ---------- pilotaje ----------
function pilot(u) {
  if (!u || !u.alive) return;
  player = u; u.isPlayer = true; G.view = 'pilot'; G.track = false; G.lock = null; aimMode = TOUCH ? 'touch' : 'mouse'; G.strat.mode = null;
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
function unitAtScreen(sx, sy, list) { let best = null, bd = Math.max(8, 10 * G.strat.cam.s); for (const u of list) { const p = m2s(u.x, u.y), d = Math.hypot(p.x - sx, p.y - sy); if (d < bd) { bd = d; best = u; } } return best; }
function knownEnemies() { return ents.filter(e => e.alive && e.team === 'B' && G.t - (e.visA || -9) < VIS_GRACE); }
function cardRects() { const n = MAX_GROUPS, cw = Math.min(72, (W - 8) / n - 2), y = H - 26; return Array.from({ length: n }, (_, i) => ({ x: 4 + i * (cw + 2), y, w: cw, h: 22, gi: i + 1 })); }
function updateStrategyInput(dt) {
  const S = G.strat; if (!S) return;
  if (S.ping) { S.ping.t -= dt; if (S.ping.t <= 0) S.ping = null; }
  if (G.view === 'pilot') { if (pressed.enter) leavePilot(false); return; }
  const m = s2m(mouse.x, mouse.y);
  // zoom y desplazamiento
  if (mouse.wheel) zoomAt(mouse.wheel > 0 ? 1 / 1.2 : 1.2, mouse.x, mouse.y);
  if (pressed['+'] || pressed['=']) zoomAt(1.2, W / 2, H / 2); if (pressed['-']) zoomAt(1 / 1.2, W / 2, H / 2);
  if (pressed.mmb) S.pan = { x: mouse.x, y: mouse.y }; if (S.pan) { if (!mouse.mdown) S.pan = null; else { S.cam.x -= (mouse.x - S.pan.x) / S.cam.s; S.cam.y -= (mouse.y - S.pan.y) / S.cam.s; S.pan = { x: mouse.x, y: mouse.y }; clampMapCam(); } }
  // botón derecho: arrastrar desplaza el campo de batalla; un clic sin arrastrar da la orden
  const mr = miniRect();
  if (pressed.rmb) S.rd = { x: mouse.x, y: mouse.y, lx: mouse.x, ly: mouse.y, moved: false, shift: K('shift') };
  if (S.rd) {
    if (mouse.rdown) {
      if (!S.rd.moved && Math.hypot(mouse.x - S.rd.x, mouse.y - S.rd.y) > 5) S.rd.moved = true;
      if (S.rd.moved) { S.cam.x -= (mouse.x - S.rd.lx) / S.cam.s; S.cam.y -= (mouse.y - S.rd.ly) / S.cam.s; clampMapCam(); }
      S.rd.lx = mouse.x; S.rd.ly = mouse.y;
    } else {
      const r = S.rd; S.rd = null;
      if (!r.moved) { if (S.mode) { S.mode = null; SFX.sw(); } else if (inMini(mr, r.x, r.y)) mapOrder(miniToMap(mr, r.x, r.y), r.shift); else if (r.y < H - 28) mapOrder(s2m(r.x, r.y), r.shift); }
    }
  }
  // minimapa: clic o arrastre con el izquierdo mueve la vista
  if (pressed.lmb && inMini(mr, mouse.x, mouse.y)) S.miniDrag = true;
  if (S.miniDrag) { if (!mouse.down) S.miniDrag = false; else { const q = miniToMap(mr, clamp(mouse.x, mr.x, mr.x + mr.w), clamp(mouse.y, mr.y, mr.y + mr.h)); S.cam.x = q.x; S.cam.y = q.y; clampMapCam(); } return; }
  // grupos: número selecciona (doble: centra) · G + número asigna la selección
  for (let i = 1; i <= MAX_GROUPS; i++) if (pressed['' + i]) { if (K('g')) assignGroup(i); else selectGroup(i, K('shift')); }
  if (pressed['0'] || pressed['º'] || pressed['`']) { S.sel = new Set(units().map(u => u.sid)); if (S.lastKey === 0 && G.t - S.lastKeyT < 0.35) centerOn(units()); S.lastKey = 0; S.lastKeyT = G.t; SFX.sw(); }
  if (pressed.c || pressed.f) centerOn(selUnits().length ? selUnits() : units());
  if (pressed.f1 || pressed['?'] || pressed.i) S.help = !S.help;
  if (S.phase === 'deploy') {
    if (pressed.enter) beginCombat();
  } else {
    if (pressed[' ']) { S.paused = !S.paused; SFX.sw(); msg(S.paused ? 'PAUSA TÁCTICA' : 'REANUDAR', '#7fe6ff', 1.2); }
    if (pressed.h) orderHold(selUnits()); if (pressed.l) orderFree(selUnits());
    if (pressed.q) setMode('amove'); if (pressed.e) setMode('defend');
    if (pressed.enter) { const u = selUnits()[0] || units()[0]; if (u) { pilot(u); return; } }
  }
  // botones en pantalla (ratón y táctil)
  if (pressed.lmb) {
    const b = mapButtons().find(b => mouse.x >= b.x && mouse.x < b.x + b.w && mouse.y >= b.y && mouse.y < b.y + b.h);
    if (b) { mapButton(b.id); return; }
  }
  // tarjetas de grupo
  const onCards = mouse.y > H - 28;
  if (pressed.lmb && onCards) {
    const c = cardRects().find(r => mouse.x >= r.x && mouse.x < r.x + r.w && mouse.y >= r.y && mouse.y < r.y + r.h);
    if (c) { if (mouse.dbl) centerOn(groupUnits(c.gi)); else selectGroup(c.gi, K('shift')); }
    return;
  }
  // orden pendiente (ATACAR / DEFENDER): el siguiente clic marca el destino; clic derecho cancela
  if (S.mode && S.phase === 'combat') {
    if (pressed.lmb) { mapOrder(m, K('shift'), S.mode); if (!K('shift')) S.mode = null; return; }
  }
  // ratón en el mapa
  if (pressed.lmb) {
    const u = unitAtScreen(mouse.x, mouse.y, units());
    if (u && mouse.dbl && S.phase === 'combat') { pilot(u); return; }
    if (u && S.phase === 'deploy') { S.drag = u; if (!S.sel.has(u.sid)) S.sel = new Set([u.sid]); }
    else if (u) {
      // clic en una unidad: selecciona su grupo entero (Alt o doble clic: sólo esa unidad)
      const gi = groupOf(u.sid);
      if (K('shift')) { S.sel.has(u.sid) ? S.sel.delete(u.sid) : S.sel.add(u.sid); }
      else if (gi && !K('alt') && !(S.sel.size === 1 && S.sel.has(u.sid))) { S.sel = new Set([...S.groups[gi].sids].filter(unitBySid)); }
      else S.sel = new Set([u.sid]);
      SFX.sw();
    }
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
}
function setMode(md) { const S = G.strat; if (!S.sel.size) { msg('SELECCIONA UNIDADES', '#ff9a3a', 1.2); SFX.deny(); return; } S.mode = S.mode === md ? null : md; SFX.sw(); }
function mapButtons() {
  const ids = G.strat.phase === 'deploy' ? [['go', 'COMBATE [ENTER]']]
    : [['amove', 'ATACAR [Q]'], ['defend', 'DEFENDER [E]'], ['hold', 'MANTENER [H]'], ['free', 'LIBRE [L]'], ['pilot', 'PILOTAR [ENTER]'], ['pause', G.strat.paused ? 'REANUDAR [ESP]' : 'PAUSA [ESP]'], ['all', 'TODAS [0]']];
  return ids.map((b, i) => ({ id: b[0], l: b[1], x: W - 76, y: 34 + i * 14, w: 72, h: 12 }));
}
function mapButton(id) {
  const S = G.strat; SFX.sw();
  if (id === 'go') beginCombat();
  else if (id === 'amove' || id === 'defend') setMode(id);
  else if (id === 'pause') { S.paused = !S.paused; msg(S.paused ? 'PAUSA TÁCTICA' : 'REANUDAR', '#7fe6ff', 1.2); }
  else if (id === 'pilot') { const u = selUnits()[0] || units()[0]; if (u) pilot(u); }
  else if (id === 'hold') orderHold(selUnits());
  else if (id === 'free') orderFree(selUnits());
  else if (id === 'all') S.sel = new Set(units().map(u => u.sid));
}
function drawMapButtons() {
  const hov = b => mouse.x >= b.x && mouse.x < b.x + b.w && mouse.y >= b.y && mouse.y < b.y + b.h;
  for (const b of mapButtons()) { const h = hov(b), on = (b.id === 'pause' && G.strat.paused) || b.id === G.strat.mode; box(b.x, b.y, b.w, b.h, on ? 'rgba(40,80,120,0.9)' : h ? 'rgba(20,60,30,0.95)' : 'rgba(0,10,4,0.82)', on ? '#7fe6ff' : h ? '#7dff3a' : '#1d3a1d'); text(b.l, b.x + b.w / 2, b.y + 3, h || on ? '#fff' : '#a8c0a8', 1, 'center', null); }
}
// orden en un punto del mapa: sobre un enemigo detectado, atacarlo; si no, mover (o la orden pendiente)
function mapOrder(m, add, mode) {
  const S = G.strat, list = selUnits(); if (!list.length) return;
  if (S.phase === 'deploy') {
    const b = world.bases.A;
    for (const { u, o } of formationFor(list, m.x, m.y - 1)) { let x = m.x + o.x, y = m.y + o.y, dx = x - b.x, dy = y - b.y; const d = Math.hypot(dx, dy); if (d > DEPLOY_R) { x = b.x + dx * DEPLOY_R / d; y = b.y + dy * DEPLOY_R / d; } const p = freeSpot(x, y, 10); u.x = p.x; u.y = p.y; u.ai.cmd = { type: 'hold', x: p.x, y: p.y }; }
    SFX.sw(); return;
  }
  const s = m2s(m.x, m.y); let t = null, bd = 10;
  for (const e of knownEnemies()) { const p = m2s(e.x, e.y), d = Math.hypot(p.x - s.x, p.y - s.y); if (d < bd) { bd = d; t = e; } }
  if (t && mode !== 'defend') orderAttack(list, t); else issue(list, mode || 'move', m.x, m.y, add);
}

// ---------- dibujo del mapa táctico ----------
// la misma vista cenital que al pilotar (mundo, sprites, luz y niebla de guerra), con zoom,
// y encima las marcas de mando: selección, grupos, órdenes y zonas
function drawStrategyMap() {
  const S = G.strat, c = S.cam;
  G.cam.x = c.x - W / (2 * c.s); G.cam.y = c.y - H / (2 * c.s);
  drawWorld(c.s);
  const circ = (x, y, r, col, dash, fill) => { const p = m2s(x, y); ctx.beginPath(); ctx.arc(p.x, p.y, r * c.s, 0, 6.283); if (fill) { ctx.fillStyle = fill; ctx.fill(); } ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]); };
  // zona de despliegue
  if (S.phase === 'deploy') { const b = world.bases.A; circ(b.x, b.y, DEPLOY_R, (G.t * 3 | 0) % 2 ? '#7fe6ff' : '#3a7a9a', [4, 3], 'rgba(90,180,255,0.08)'); const p = m2s(b.x, b.y - DEPLOY_R); text('ZONA DE DESPLIEGUE', p.x, p.y - 8, '#7fe6ff', 1, 'center'); }
  // nombres de los objetivos
  for (const q of world.points) { const p = m2s(q.x, q.y); text(q.name, p.x, p.y - CAP_R * c.s - 8, capColor(q), 1, 'center'); }
  if (world.extract) { const p = m2s(world.extract.x, world.extract.y); text('EXTRACCION', p.x, p.y - 14, '#6dff4a', 1, 'center'); }
  // zonas defendidas y alcances de una unidad seleccionada
  const sel = selUnits(), drawn = new Set();
  for (const u of sel) { const cm = u.ai.cmd; if (cm && cm.type === 'defend') { const k = Math.round(cm.x) + ',' + Math.round(cm.y); if (!drawn.has(k)) { drawn.add(k); circ(cm.x, cm.y, cm.r, 'rgba(255,210,58,0.8)', [4, 3], 'rgba(255,210,58,0.06)'); } } }
  if (sel.length === 1) { const u = sel[0]; circ(u.x, u.y, visRange(u), 'rgba(127,230,255,0.35)', [2, 3]); circ(u.x, u.y, u.maxRange, 'rgba(255,210,58,0.35)', [5, 3]); }
  // líneas de órdenes
  for (const u of sel) { const cm = u.ai.cmd, p0 = m2s(u.x, u.y); if (!cm) continue;
    if (cm.type === 'move' || cm.type === 'amove') { ctx.strokeStyle = cm.type === 'amove' ? '#ff9a3a' : '#7fe6ff'; ctx.globalAlpha = 0.6; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); for (let i = cm.i; i < cm.path.length; i++) { const q = m2s(cm.path[i].x, cm.path[i].y); ctx.lineTo(q.x, q.y); } ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; const q = m2s(cm.fx, cm.fy); ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, 3, 3); }
    else if (cm.type === 'attack' && cm.target && cm.target.alive) { const lk = G.t - (cm.target.visA || -9) < VIS_GRACE ? cm.target : (cm.target.lastKnown || cm.target), q = m2s(lk.x, lk.y); ctx.strokeStyle = '#ff5a3a'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.setLineDash([]); }
    else if (cm.type === 'hold') { const q = m2s(cm.x, cm.y); ctx.strokeStyle = '#ffd23a'; ctx.strokeRect(Math.round(q.x) - 3, Math.round(q.y) - 3, 6, 6); } }
  // enemigos: marca roja si se ven; fantasma en la última posición conocida
  for (const e of ents) {
    if (e.team !== 'B' || !e.alive) continue;
    const seen = G.t - (e.visA || -9) < VIS_GRACE;
    if (seen) { if (c.s < 0.7) drawDiamond(m2s(e.x, e.y - e.r - 6), e, false); }
    else if (e.lastKnown && G.t - e.lastKnown.t < GHOST_TIME) drawDiamond(m2s(e.lastKnown.x, e.lastKnown.y), e, true);
  }
  // unidades propias: selección, grupo y salud
  for (const u of units()) drawUnitMark(u, S.sel.has(u.sid));
  if (S.ping) { const p = m2s(S.ping.x, S.ping.y), r = (0.6 - S.ping.t) * 30; ctx.strokeStyle = S.ping.c; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.stroke(); }
  // caja de selección
  if (S.box) { const b = S.box; ctx.strokeStyle = '#7dff3a'; ctx.setLineDash([2, 2]); ctx.strokeRect(Math.min(b.x0, mouse.x) + 0.5, Math.min(b.y0, mouse.y) + 0.5, Math.abs(mouse.x - b.x0), Math.abs(mouse.y - b.y0)); ctx.setLineDash([]); }
  drawMissionBar(); drawCards(); drawMapButtons(); drawSelection();
  const mm = miniRect(); drawMinimap(mm.x, mm.y, mm.w, W / c.s, H / c.s);
  if (S.help) drawMapHelp();
  else text('F1 / I: AYUDA', 4, 24, '#4a7a5a');
  if (S.phase === 'deploy') { text('DESPLIEGUE', W / 2, H - 50, '#7fe6ff', 2, 'center'); text('ARRASTRA LAS UNIDADES O CLIC DERECHO. ENTER: COMBATE', W / 2, H - 38, '#c8d0c0', 1, 'center'); }
  else if (S.paused && (G.t * 2 | 0) % 2) text('PAUSA TÁCTICA', W / 2, 30, '#7fe6ff', 2, 'center');
  drawMsg();
  // cursor (con la orden pendiente)
  const mx = Math.round(mouse.x), my = Math.round(mouse.y), en = knownEnemies().find(e => { const p = m2s(e.x, e.y); return Math.hypot(p.x - mx, p.y - my) < Math.max(8, e.r * c.s * 1.3); });
  const cc = S.mode === 'amove' ? '#ff9a3a' : S.mode === 'defend' ? '#ffd23a' : en && S.sel.size ? '#ff5a3a' : '#7dff3a';
  if (S.rd && S.rd.moved) { ctx.fillStyle = '#7fe6ff'; ctx.fillRect(mx - 3, my - 3, 7, 1); ctx.fillRect(mx - 3, my + 3, 7, 1); ctx.fillRect(mx - 3, my - 3, 1, 7); ctx.fillRect(mx + 3, my - 3, 1, 7); return; }
  ctx.fillStyle = cc; ctx.fillRect(mx - 5, my, 4, 1); ctx.fillRect(mx + 2, my, 4, 1); ctx.fillRect(mx, my - 5, 1, 4); ctx.fillRect(mx, my + 2, 1, 4);
  if (S.mode) text(S.mode === 'amove' ? 'ATACAR AQUI' : 'DEFENDER AQUI', mx + 7, my + 4, cc);
  else if (en && S.sel.size) text('ATACAR ' + en.name, mx + 7, my + 4, cc);
}
// minimapa del mapa táctico (abajo a la derecha): clic izquierdo lleva la vista, clic derecho da la orden allí
function miniRect() { const w = Math.min(104, Math.round(H * 0.32)), h = Math.round(world.h * w / world.w); return { x: W - w - 6, y: H - 30 - h - 4, w, h }; }
const inMini = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const miniToMap = (r, x, y) => ({ x: (x - r.x) / r.w * world.w * TS, y: (y - r.y) / r.h * world.h * TS });
function drawDiamond(p, e, ghost) {
  const x = Math.round(p.x), y = Math.round(p.y), r = e.kind === 'mech' ? 5 : 4, L = unitLetter(e);
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
  if (ghost) { ctx.strokeStyle = 'rgba(255,90,60,0.6)'; ctx.setLineDash([2, 2]); ctx.stroke(); ctx.setLineDash([]); text('?', x, y - 2, '#ff8a6a', 1, 'center', null); return; }
  ctx.fillStyle = '#3a0a06'; ctx.fill(); ctx.strokeStyle = '#ff5a3a'; ctx.stroke();
  if (L) text(L, x, y - 2, '#ffb0a0', 1, 'center', null);
}
function drawUnitMark(u, sel) {
  const c = G.strat.cam, p = m2s(u.x, u.y - (u.fly ? (u.kind === 'plane' ? 10 : 6) : 0)), x = Math.round(p.x), y = Math.round(p.y), gi = groupOf(u.sid), gc = gi ? GROUP_COL[gi - 1] : '#8a8a8a';
  const r = Math.max(5, Math.round(u.r * c.s * 1.3));
  if (sel) { ctx.fillStyle = '#7dff3a'; for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.fillRect(x + dx * r - (dx > 0 ? 2 : 0), y + dy * r, 3, 1); ctx.fillRect(x + dx * r, y + dy * r - (dy > 0 ? 2 : 0), 1, 3); } }
  // con poco zoom, la letra del tipo; el número de grupo sólo si hay sitio o está seleccionada
  if (c.s < 0.45) text(unitLetter(u), x, y - r - 7, '#c8e8ff', 1, 'center');
  else if (gi && (c.s >= 0.8 || (sel && G.strat.sel.size <= 6))) text('' + gi, x + r + 2, y - r - 1, gc, 1, 'left');
  const a = hpFrac(u); if (sel || a < 0.99) bar(x - r, y + r + 2, r * 2, 1, a, a > 0.5 ? '#7dff3a' : a > 0.25 ? '#ffd23a' : '#ff3a3a', '#300');
  if (u.isPlayer) text('TU', x, y + r + 5, '#7dff3a', 1, 'center');
}
const unitLetter = u => u.kind === 'mech' ? u.ch.L : VEH[u.kind] ? VEH[u.kind].L : u.kind === 'turret' ? 'X' : '';
// salud de cualquier unidad (0-1)
const hpFrac = u => u.kind === 'mech' ? armorFrac(u) : u.hp / u.maxHp;
function armorFrac(u) { let a = 0, m = 0; for (const s of SECTIONS) { a += u.armor[s]; m += u.maxArmor[s]; } return Math.min(u.armor.CT / u.maxArmor.CT, u.armor.LEGS / u.maxArmor.LEGS, a / m * 1.2); }
// tarjetas de grupo: nombre, unidades vivas, salud media y orden
function drawCards() {
  const S = G.strat;
  for (const r of cardRects()) {
    const g = S.groups[r.gi]; if (!g) continue;
    const list = groupUnits(r.gi), sel = list.length && list.every(u => S.sel.has(u.sid)), gc = GROUP_COL[r.gi - 1];
    box(r.x, r.y, r.w, r.h, sel ? 'rgba(10,40,20,0.9)' : 'rgba(0,10,4,0.82)', sel ? '#7dff3a' : '#1d3a1d');
    text(r.gi + ' ' + g.n.slice(0, Math.floor((r.w - 30) / 4)), r.x + 3, r.y + 3, gc);
    if (!list.length) { const rs = G.respawns.filter(q => q.team === 'A' && g.sids.has(q.spec.sid)).length; text(rs ? 'REFUERZOS ' + rs : 'SIN UNIDADES', r.x + 3, r.y + 11, '#ff5a3a'); continue; }
    const a = list.reduce((s, u) => s + hpFrac(u), 0) / list.length;
    text(list.length + '/' + g.sids.size, r.x + r.w - 3, r.y + 3, '#a8c0a8', 1, 'right');
    bar(r.x + 3, r.y + 10, r.w - 6, 3, a, a > 0.5 ? '#7dff3a' : a > 0.25 ? '#ffd23a' : '#ff3a3a', '#200');
    text(groupStatus(list), r.x + 3, r.y + 15, '#7fe6ff');
  }
}
// resumen de la selección (arriba a la izquierda, bajo la ayuda)
function drawSelection() {
  const list = selUnits(); if (!list.length || G.strat.help) return;
  const t = 'SELECCION ' + list.length + ': ' + composition(list);
  box(4, 32, textW(t) + 8, 11); text(t, 8, 35, '#c8d0c0');
}
// filas para el panel lateral cuando pilotas
function stratGroupRows() {
  const S = G.strat, out = [];
  for (let i = 1; i <= MAX_GROUPS; i++) { const g = S.groups[i]; if (!g) continue; const list = groupUnits(i); out.push({ gi: i, n: g.n, list, total: g.sids.size }); }
  return out;
}
function drawMapHelp() {
  const L = G.strat.phase === 'deploy'
    ? [['ARRASTRAR', 'COLOCAR UNIDAD'], ['CLIC DER', 'COLOCAR SELECCION EN FORMACION'], ['CLIC / CAJA', 'SELECCIONAR'], ['1-9 · 0', 'GRUPO · TODAS'], ['G + 1-9', 'CREAR GRUPO CON LA SELECCION'], ['RUEDA · ARRASTRAR DER', 'ZOOM · MOVER VISTA'], ['ENTER', 'COMENZAR COMBATE']]
    : [['1-9 · 0', 'SELECCIONAR GRUPO (2 VECES: CENTRAR) · TODAS'], ['CLIC UNIDAD', 'SU GRUPO (OTRA VEZ / ALT: SOLO ELLA)'], ['CAJA · MAYUS', 'SELECCIONAR · AÑADIR'], ['G + 1-9', 'CREAR GRUPO CON LA SELECCION'], ['CLIC DER', 'MOVER EN FORMACION / ATACAR UN ENEMIGO'], ['Q + CLIC', 'ATACAR ZONA: AVANZAN COMBATIENDO'], ['E + CLIC', 'DEFENDER ZONA: LA PROTEGEN JUNTOS'], ['MAYUS+CLIC DER', 'PUNTO DE RUTA'], ['H · L', 'MANTENER · LIBRE ACCION'], ['ESPACIO', 'PAUSA TACTICA'], ['ENTER · DOBLE CLIC', 'PILOTAR'], ['ARRASTRAR CLIC DER', 'MOVER EL CAMPO DE BATALLA'], ['WASD · BORDES · MINIMAPA', 'MOVER LA VISTA (RUEDA: ZOOM)']];
  box(4, 22, 226, L.length * 8 + 8);
  L.forEach((l, i) => { text(l[0], 8, 27 + i * 8, '#7fe6ff'); text(l[1], 84, 27 + i * 8, '#c8d0c0'); });
}
