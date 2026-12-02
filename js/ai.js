'use strict';
// =====================================================================
//  Visibilidad e IA (mismas reglas para todos los mechs)
// =====================================================================
const eyesOf = e => e.kind !== 'truck' && e.kind !== 'target';
function visRange(a) { return (a.isPlayer && G.thermal) ? THERMAL_VIS : TIMES[G.timeI].vis; }
function canSee(a, b) {
  if (!b.alive) return false;
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d > visRange(a)) return false;
  const thermal = a.isPlayer && G.thermal;
  if (b.inTrees && d > 75 && !thermal) return false;            // oculto en el bosque a más de 150 m
  const eye = (a.z || 0) + (a.kind === 'mech' ? 11 : 4), tg = (b.z || 0) + (b.kind === 'mech' ? 8 : 3);
  return losClear(a.x, a.y, b.x, b.y, (eye + tg) / 2);
}
function onScreen(b, m = 0) { return b.x > G.cam.x - m && b.x < G.cam.x + W + m && b.y > G.cam.y - m && b.y < G.cam.y + H + m; }
const visToA = b => G.t - (b.visA || -9) < VIS_GRACE;
const visToPlayer = b => G.t - (b.seenT || -9) < VIS_GRACE;
let visTimer = 0;
function updateVisibility(dt) {
  visTimer -= dt; if (visTimer > 0) return; visTimer = 0.12;
  for (const b of ents) {
    if (!b.alive) continue;
    for (const a of ents) {
      if (!a.alive || a.team === b.team || !eyesOf(a)) continue;
      const key = a.team === 'A' ? 'visA' : 'visB';
      if (G.t - (b[key] || -9) < 0.05) continue;
      if (canSee(a, b)) b[key] = G.t;
    }
    if (player && player.alive && player.team !== b.team && G.view === 'pilot' && onScreen(b, 4) && canSee(player, b)) b.seenT = G.t;
  }
}

// ---------- IA ----------
function makeAI(e, o = {}) {
  const rs = e.weapons.map(w => w.def.range * PXM).sort((a, b) => a - b);
  e.ai = { think: rand(0, 0.3), target: null, seenT: -9, goal: null, path: null, pathI: 0, pathT: 0, pgx: 0, pgy: 0,
    strafe: pick([-1, 1]), strafeT: rand(1, 3), jumpT: 0, stuckT: 0, chkT: 1, lx: e.x, ly: e.y, sideT: 0, side: 0,
    status: '', cmd: null, point: -1, pointT: 0, hitBy: null, slot: o.slot || 0, engage: true, leash: null, search: null,
    prefR: rs.length ? clamp(rs[rs.length >> 1] * 0.8, 50, 190) : 80, wander: null, home: o.home || { x: e.x, y: e.y } };
  return e.ai;
}
let pathBudget = 0;
function steerTo(e, gx, gy) {
  const ai = e.ai, d = Math.hypot(gx - e.x, gy - e.y);
  if (d < 90 && walkLine(e.x, e.y, gx, gy, e.r)) { ai.path = null; return Math.atan2(gy - e.y, gx - e.x); }
  if ((!ai.path || ai.pathT <= 0 || Math.hypot(gx - ai.pgx, gy - ai.pgy) > 40) && pathBudget > 0) {
    pathBudget--; ai.path = pathPoints(e.x, e.y, findPath(e.x, e.y, gx, gy), e.r); ai.pathI = 0; ai.pathT = rand(1.5, 2.5); ai.pgx = gx; ai.pgy = gy;
  }
  if (ai.path) { while (ai.pathI < ai.path.length && Math.hypot(ai.path[ai.pathI].x - e.x, ai.path[ai.pathI].y - e.y) < 12) ai.pathI++; if (ai.pathI < ai.path.length) { const p = ai.path[ai.pathI]; return Math.atan2(p.y - e.y, p.x - e.x); } }
  return Math.atan2(gy - e.y, gx - e.x);
}
function nearestPoint(e, filter) { let best = -1, bd = 1e9; world.points.forEach((p, i) => { if (filter && !filter(p, i)) return; const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < bd) { bd = d; best = i; } }); return best; }
function aroundPoint(p, r, seed) { const a = seed * 6.283, k = 0.3 + 0.7 * ((seed * 7.13) % 1); return { x: p.x + Math.cos(a) * r * k, y: p.y + Math.sin(a) * r * k }; }

// decide blanco y meta (cada ~0,3 s)
function aiThink(e) {
  const ai = e.ai;
  // blanco: se mantiene mientras se vea
  if (ai.target && (!ai.target.alive)) ai.target = null;
  if (ai.target && canSee(e, ai.target)) ai.seenT = G.t;
  const forced = ai.cmd && ai.cmd.type === 'attack' && ai.cmd.target && ai.cmd.target.alive ? ai.cmd.target : (e.team === 'A' && G.mode === 'battle' && G.squadOrder === 'attack' && G.squadTarget && G.squadTarget.alive ? G.squadTarget : null);
  if (forced && forced !== ai.target && canSee(e, forced)) { ai.target = forced; ai.seenT = G.t; }
  if (!ai.target || G.t - ai.seenT > VIS_GRACE) {
    let best = null, bs = 1e9;
    for (const o of ents) {
      if (!o.alive || o.team === e.team || o.done) continue;
      const d = Math.hypot(o.x - e.x, o.y - e.y); if (d > visRange(e)) continue;
      let s = d * (o.kind === 'truck' && e.team === 'B' ? 0.5 : 1) * (o.kind === 'mech' || o.kind === 'truck' ? 1 : 1.6) * (o === ai.hitBy ? 0.7 : 1) * (o.kind === 'target' ? 1.2 : 1);
      if (s < bs && canSee(e, o)) { bs = s; best = o; }
    }
    if (best) { ai.target = best; ai.seenT = G.t; } else if (G.t - ai.seenT > VIS_GRACE) ai.target = null;
  }
  // meta según órdenes / misión
  ai.goal = null; ai.engage = true; ai.leash = null; ai.search = null;
  const P = world.points, obj = G.objId;
  const def = () => defaultGoal(e);
  if (G.mode === 'strat' && e.team === 'A' && ai.cmd) {
    const c = ai.cmd;
    if (c.type === 'move' || c.type === 'amove') {
      // los aviones no pueden detenerse en el punto: basta con pasar cerca
      const p = c.path[c.i], near = e.kind === 'plane' ? 90 : 14 + e.r;
      if (Math.hypot(p.x - e.x, p.y - e.y) < near) { c.i++; if (c.i >= c.path.length) { ai.cmd = c.type === 'amove' ? { type: 'defend', x: c.fx, y: c.fy, ox: c.ox, oy: c.oy, r: 100 } : { type: 'hold', x: p.x, y: p.y }; } }
      if (ai.cmd.type === 'move') { const q = c.path[c.i]; ai.goal = { x: q.x, y: q.y, r: 6 }; ai.engage = false; ai.status = 'AVANZANDO'; return; }
      // atacar zona: avanza y combate todo lo que encuentra por el camino
      if (ai.cmd.type === 'amove') { const q = c.path[c.i]; ai.goal = { x: q.x, y: q.y, r: 8 }; ai.engage = true; ai.status = ai.target && G.t - ai.seenT < VIS_GRACE ? 'COMBATE' : 'AL ATAQUE'; return; }
    }
    if (ai.cmd.type === 'defend') {
      // defender zona: cada unidad en su puesto; sale a combatir dentro del radio y vuelve
      const d = ai.cmd; ai.goal = { x: d.x + (d.ox || 0) * 0.8, y: d.y + (d.oy || 0) * 0.8, r: 10 }; ai.leash = { x: d.x, y: d.y, r: d.r };
      ai.engage = !!(ai.target && Math.hypot(ai.target.x - d.x, ai.target.y - d.y) < d.r * 1.6);
      ai.status = ai.target && G.t - ai.seenT < VIS_GRACE ? 'COMBATE' : 'DEFENDIENDO'; return;
    }
    if (ai.cmd.type === 'hold') { ai.goal = { x: ai.cmd.x, y: ai.cmd.y, r: 16 }; ai.engage = false; ai.status = ai.target && G.t - ai.seenT < VIS_GRACE ? 'COMBATE' : 'MANTENIENDO'; return; }
    if (ai.cmd.type === 'attack') {
      const t = ai.cmd.target; if (!t || !t.alive) { ai.cmd = null; return def(); }
      if (ai.target !== t || G.t - ai.seenT > VIS_GRACE) { const lk = t.lastKnown || t; ai.goal = { x: lk.x, y: lk.y, r: 30 }; }
      ai.status = 'ATACANDO'; return;
    }
  }
  if (G.mode === 'battle' && e.team === 'A' && !e.isPlayer) {
    const o = G.squadOrder;
    if (o === 'follow' && player && player.alive) {
      const slots = [[-30, -26], [-30, 26], [-58, -50], [-58, 50]], s = slots[ai.slot % 4], c = Math.cos(player.h), sn = Math.sin(player.h);
      ai.goal = { x: player.x + c * s[0] - sn * s[1], y: player.y + sn * s[0] + c * s[1], r: 10 }; ai.engage = false; ai.status = 'SIGUIENDO'; return;
    }
    if (o === 'attack') { const t = G.squadTarget; if (t && t.alive) { if (ai.target !== t || G.t - ai.seenT > VIS_GRACE) ai.goal = { x: t.x, y: t.y, r: 40 }; ai.status = 'ATACANDO'; return; } G.squadOrder = 'free'; }
    if (o === 'objective') {
      if ((obj === 'asalto' || obj === 'defensa') && P[0]) { const q = aroundPoint(P[0], 34, ai.slot * 0.27 + 0.1); ai.goal = { x: q.x, y: q.y, r: 10 }; ai.leash = { x: P[0].x, y: P[0].y, r: 60 }; ai.status = 'AL PUNTO'; return; }
      if (obj === 'conquista' && G.squadPoint >= 0) { const p = P[G.squadPoint], q = aroundPoint(p, 30, ai.slot * 0.27 + 0.1); ai.goal = { x: q.x, y: q.y, r: 10 }; ai.leash = { x: p.x, y: p.y, r: 60 }; ai.status = 'AL PUNTO'; return; }
      if (obj === 'escolta') { const lead = G.trucks.find(t => t.alive && !t.done); if (lead) { const q = aroundPoint(lead, 30, ai.slot * 0.27 + 0.1); ai.goal = { x: q.x, y: q.y, r: 12 }; ai.leash = { x: lead.x, y: lead.y, r: 70 }; ai.status = 'ESCOLTANDO'; return; } }
    }
  }
  def();
}
// comportamiento por defecto según el objetivo de la misión
function defaultGoal(e) {
  const ai = e.ai, P = world.points, obj = G.objId, seed = (e.id * 0.618) % 1;
  if (G.mode === 'train') {
    if (!ai.wander || Math.hypot(ai.wander.x - e.x, ai.wander.y - e.y) < 20 || Math.random() < 0.01) { const c = world.bases.A, a = rand(0, 6.283), r = rand(60, 140); ai.wander = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }; }
    ai.goal = { x: ai.wander.x, y: ai.wander.y, r: 10 }; ai.engage = G.trainArmed; ai.status = 'PATRULLA'; return;
  }
  const attacker = (obj === 'asalto' && e.team === 'A') || (obj === 'defensa' && e.team === 'B');
  if ((obj === 'asalto' || obj === 'defensa') && P[0]) {
    if (attacker) { const q = aroundPoint(P[0], 26, seed); ai.goal = { x: q.x, y: q.y, r: 10 }; ai.status = 'AVANZANDO'; }
    else { const q = aroundPoint(P[0], 42, seed); ai.goal = { x: q.x, y: q.y, r: 12 }; ai.leash = { x: P[0].x, y: P[0].y, r: 110 }; ai.status = 'DEFENDIENDO'; }
  } else if (obj === 'conquista') {
    ai.pointT -= 0.3;
    const mine = i => G.cq && G.cq.owner[i] === e.team;
    if (ai.point < 0 || ai.pointT <= 0 || (mine(ai.point) && Math.random() < 0.3)) {
      ai.pointT = rand(12, 20);
      // cada unidad tiene un punto preferido (el bando lo rota con su eje de ataque): el ejército se reparta por el mapa
      const pref = ((ai.slot | 0) + laneShift[e.team] * 2 + (e.team === 'B' ? 1 : 0)) % P.length;
      let i = !mine(pref) || Math.random() < 0.5 ? pref : nearestPoint(e, (p, k) => !mine(k));
      if (i < 0 || Math.random() < 0.1) i = Math.random() * P.length | 0;
      ai.point = i;
    }
    const q = aroundPoint(P[ai.point], 30, seed); ai.goal = { x: q.x, y: q.y, r: 10 }; ai.leash = { x: P[ai.point].x, y: P[ai.point].y, r: 130 }; ai.status = 'AL PUNTO';
  } else if (obj === 'escolta') {
    const live = G.trucks.filter(t => t.alive && !t.done);
    if (e.team === 'A' && live.length) { const q = aroundPoint(live[0], 40, seed); ai.goal = { x: q.x, y: q.y, r: 14 }; ai.leash = { x: live[0].x, y: live[0].y, r: 110 }; ai.status = 'ESCOLTANDO'; }
    else if (live.length) { let best = live[0], bd = 1e9; for (const t of live) { const d = Math.hypot(t.x - e.x, t.y - e.y); if (d < bd) { bd = d; best = t; } } if (G.missionT > G.ambushT) { ai.goal = { x: best.x, y: best.y, r: 60 }; ai.status = 'EMBOSCADA'; } else { ai.goal = { x: e.ai.home.x, y: e.ai.home.y, r: 30 }; ai.status = 'AL ACECHO'; } }
  }
  // búsqueda: enemigo conocido por radar
  if (!(ai.target && G.t - ai.seenT < VIS_GRACE)) {
    let k = null, kd = RADAR_R;
    for (const o of ents) { if (!o.alive || o.team === e.team || o.kind === 'target' || o.done) continue; const d = Math.hypot(o.x - e.x, o.y - e.y); if (d < kd) { kd = d; k = o; } }
    if (k && !ai.leash && ai.status !== 'AL PUNTO') { ai.goal = { x: k.x, y: k.y, r: 40 }; ai.status = 'BUSCANDO'; }
  }
  laneRoute(e);
}
// ---------- flancos: cada unidad se acerca por un carril (izquierda, centro o derecha) ----------
// así los combates se reparten por todo el mapa en lugar de concentrarse en el centro.
// Cada bando cambia su eje de ataque de vez en cuando.
const laneShift = { A: 0, B: 0 }; let laneT = 0;
function updateLanes(dt) { laneT -= dt; if (laneT <= 0) { laneT = rand(50, 80); laneShift.A = rint(0, 2); laneShift.B = rint(0, 2); } }
function laneRoute(e) {
  const ai = e.ai, g = ai.goal;
  if (!g || e.kind === 'plane' || e.kind === 'turret' || (ai.target && G.t - ai.seenT < VIS_GRACE)) return;
  if (ai.leash && Math.hypot(e.x - ai.leash.x, e.y - ai.leash.y) < ai.leash.r * 1.6) return;   // ya está en su zona
  const key = Math.round(g.x / 96) + ',' + Math.round(g.y / 96);
  if (ai.laneKey !== key) {
    ai.laneKey = key; ai.laneWp = null;
    const lane = ((ai.slot + laneShift[e.team]) % 3) - 1, dx = g.x - e.x, dy = g.y - e.y, d = Math.hypot(dx, dy);
    if (lane && d > 260) {
      const off = lane * Math.min(world.w * TS * 0.32, d * 0.5), mx = (e.x + g.x) / 2 - dy / d * off, my = (e.y + g.y) / 2 + dx / d * off, M = world.w * TS;
      ai.laneWp = { x: clamp(mx, M * 0.07, M * 0.93), y: clamp(my, M * 0.07, M * 0.93) };
    }
  }
  const w = ai.laneWp; if (!w) return;
  if (Math.hypot(w.x - e.x, w.y - e.y) < 60) { ai.laneWp = null; return; }
  ai.goal = { x: w.x, y: w.y, r: 40 }; ai.status = 'FLANQUEANDO';
}

function updateAI(e, dt) {
  const ai = e.ai; ai.pathT -= dt;
  if (e.shutdown > 0) { e.jet = false; driveMech(e, dt, null); ai.status = 'APAGADO'; return; }
  ai.think -= dt; if (ai.think <= 0) { ai.think = rand(0.28, 0.38); aiThink(e); }
  const tgt = ai.target && ai.target.alive ? ai.target : null, vis = tgt && G.t - ai.seenT < VIS_GRACE;
  let want = null, mag = 1;
  if (e.maxSpd === 0) { ai.goal = null; ai.engage = false; }   // torretas fijas
  if (vis && ai.engage) {
    const d = Math.hypot(tgt.x - e.x, tgt.y - e.y);
    if (ai.leash && Math.hypot(e.x - ai.leash.x, e.y - ai.leash.y) > ai.leash.r) want = steerTo(e, ai.leash.x, ai.leash.y);
    else if (d > ai.prefR) want = steerTo(e, tgt.x, tgt.y);
    else if (d < ai.prefR * 0.55) { want = Math.atan2(e.y - tgt.y, e.x - tgt.x); mag = 0.8; }
    else { ai.strafeT -= dt; if (ai.strafeT <= 0 || e.blocked) { ai.strafe *= -1; ai.strafeT = rand(1.5, 3.5); } want = Math.atan2(tgt.y - e.y, tgt.x - e.x) + ai.strafe * 1.4; mag = 0.55; }
    if (!['ATACANDO', 'ESCOLTANDO', 'AL PUNTO', 'EMBOSCADA'].includes(ai.status)) ai.status = 'COMBATE';
  } else if (ai.goal) {
    const d = Math.hypot(ai.goal.x - e.x, ai.goal.y - e.y);
    if (d > ai.goal.r) { want = steerTo(e, ai.goal.x, ai.goal.y); if (ai.status === 'SIGUIENDO') mag = clamp(d / 30, 0.3, 1); }
  }
  // el grupo marcha a la velocidad de su unidad más lenta
  if (ai.cmd && ai.cmd.cap && want != null && !(vis && ai.engage)) mag = Math.min(mag, ai.cmd.cap / e.maxSpd);
  // atasco: salto o paso lateral
  ai.chkT -= dt;
  if (ai.chkT <= 0) { ai.chkT = 1; const moved = Math.hypot(e.x - ai.lx, e.y - ai.ly); ai.lx = e.x; ai.ly = e.y; if (want != null && mag > 0.4 && moved < 5 && !e.air) { ai.stuckT++; if (ai.stuckT >= 2) { ai.stuckT = 0; if (e.jump > 0 && e.fuel > 0.6) ai.jumpT = 1.1; else { ai.sideT = 0.9; ai.side = want + pick([-1.6, 1.6]); } ai.path = null; } } else ai.stuckT = 0; }
  if (ai.sideT > 0) { ai.sideT -= dt; want = ai.side; mag = 1; }
  if (ai.hitBy && e.kind === 'mech' && e.jump > 0 && e.fuel > 0.8 && !e.air && Math.random() < 0.15) ai.jumpT = 0.7;
  ai.hitBy = null;
  if (ai.jumpT > 0) { ai.jumpT -= dt; e.jet = e.heat < 80; if (want == null) want = e.h; } else e.jet = false;
  // torso y disparo
  let aimA = want != null ? want : e.ta, ax = 0, ay = 0, d = 0;
  if (vis) {
    d = Math.hypot(tgt.x - e.x, tgt.y - e.y); const lead = d / 240;
    ax = tgt.x + (tgt.vx || 0) * lead * 0.7; ay = tgt.y + (tgt.vy || 0) * lead * 0.7; aimA = Math.atan2(ay - e.y, ax - e.x);
    if (want == null && e.kind === 'mech' && Math.abs(wrap(aimA - e.h)) > TORSO_LIMIT * 0.8) { want = aimA; mag = 0.01; }
  }
  driveMech(e, dt, want, mag);
  aimTorso(e, dt, aimA);
  if (vis && e.weapons.length) aiFire(e, tgt, ax, ay, d);
}
function aiFire(e, tgt, ax, ay, d) {
  if (Math.abs(wrap(Math.atan2(ay - e.y, ax - e.x) - e.ta)) > (e.kind === 'plane' ? 0.3 : FIRE_ARC * 1.4)) return;
  if (G.mode === 'train' && !G.trainArmed && e.team === 'B') return;
  // línea de tiro libre de compañeros
  const dx = ax - e.x, dy = ay - e.y, L = Math.hypot(dx, dy) || 1;
  let friend = false;
  for (const o of ents) { if (!o.alive || o === e || o.team !== e.team) continue; const t = ((o.x - e.x) * dx + (o.y - e.y) * dy) / (L * L); if (t <= 0 || t >= 1) continue; const px = e.x + dx * t, py = e.y + dy * t; if (Math.hypot(o.x - px, o.y - py) < o.r + 3) { friend = true; break; } }
  const moving = Math.hypot(tgt.vx || 0, tgt.vy || 0) > 8;
  const spread = (0.02 + 0.13 * (1 - e.skill)) * (0.6 + d / 300) * (moving ? 1.4 : 1) * (tgt.inTrees ? 1.5 : 1);
  for (const w of e.weapons) {
    if (w.cd > 0 || !mountOk(e, w)) continue;
    if (d > w.def.range * PXM) continue;
    if (w.def.type === 'bomb' && tgt.fly) continue;
    if (friend && !(w.def.type === 'missile' && w.def.guided)) continue;
    if (e.kind === 'mech' && (e.heat > 88 || (e.heat > 70 && w.def.heat > 2))) continue;
    fireWeapon(e, w, tgt, ax, ay, spread);
  }
}

// ---------- helicópteros: vuelan por encima de todo y rodean a su blanco ----------
function updateHeli(e, dt) {
  const ai = e.ai; ai.think -= dt; if (ai.think <= 0) { ai.think = rand(0.28, 0.38); aiThink(e); }
  const tgt = ai.target && ai.target.alive ? ai.target : null, vis = tgt && G.t - ai.seenT < VIS_GRACE;
  let gx = null, gy = null;
  const leashed = ai.leash && Math.hypot(e.x - ai.leash.x, e.y - ai.leash.y) > ai.leash.r * 1.3;
  if (vis && ai.engage && !leashed) { const a = Math.atan2(e.y - tgt.y, e.x - tgt.x) + e.orbit * 0.6; gx = tgt.x + Math.cos(a) * 85; gy = tgt.y + Math.sin(a) * 85; }
  else if (ai.goal) { gx = ai.goal.x; gy = ai.goal.y; }
  let tvx = 0, tvy = 0;
  const vmax = ai.cmd && ai.cmd.cap && !(vis && ai.engage) ? Math.min(e.maxSpd, ai.cmd.cap) : e.maxSpd;
  if (gx != null) { const dx = gx - e.x, dy = gy - e.y, d = Math.hypot(dx, dy); if (d > 8) { const k = Math.min(1, d / 60); tvx = dx / d * vmax * k; tvy = dy / d * vmax * k; } }
  flyHeli(e, dt, tvx, tvy, vis ? Math.atan2(tgt.y - e.y, tgt.x - e.x) : null);
  if (vis) { const d = Math.hypot(tgt.x - e.x, tgt.y - e.y); e.ta = Math.atan2(tgt.y - e.y, tgt.x - e.x); aiFire(e, tgt, tgt.x, tgt.y, d); } else e.ta = e.h;
  if (!['AVANZANDO', 'MANTENIENDO', 'ATACANDO', 'SIGUIENDO', 'AL ATAQUE', 'DEFENDIENDO'].includes(ai.status) || vis) ai.status = vis ? 'COMBATE' : 'PATRULLA';
}
// ---------- aviones: pasadas de ataque y círculos de espera ----------
function updatePlane(e, dt) {
  const ai = e.ai; ai.think -= dt; if (ai.think <= 0) { ai.think = rand(0.28, 0.38); aiThink(e); }
  const tgt = ai.target && ai.target.alive ? ai.target : null, vis = tgt && G.t - ai.seenT < VIS_GRACE;
  let gx, gy, thr = 0.55;
  if (vis && (ai.engage || G.mode !== 'strat')) { gx = tgt.x; gy = tgt.y; thr = 0.8; }
  else if (ai.goal) { gx = ai.goal.x; gy = ai.goal.y; }
  else { gx = ai.home.x; gy = ai.home.y; }
  const d = Math.hypot(gx - e.x, gy - e.y);
  let want = Math.atan2(gy - e.y, gx - e.x);
  if (vis && gx === tgt.x && d < 45) ai.passT = 1.4;                  // pasa por encima y sigue
  if (!(vis && gx === tgt.x) && d < 80) want += e.orbit * 1.35;          // espera dando vueltas
  if (ai.passT > 0) { ai.passT -= dt; want = e.h; thr = 1; }
  flyPlane(e, dt, want, thr);
  if (vis) { const dd = Math.hypot(tgt.x - e.x, tgt.y - e.y); aiFire(e, tgt, tgt.x + (tgt.vx || 0) * dd / 400, tgt.y + (tgt.vy || 0) * dd / 400, dd); }
  if (!['AVANZANDO', 'MANTENIENDO', 'ATACANDO', 'SIGUIENDO', 'AL ATAQUE', 'DEFENDIENDO'].includes(ai.status) || vis) ai.status = vis ? 'COMBATE' : 'PATRULLA';
}

// ---------- vehículos sin piloto ----------
function updateTruck(e, dt) {
  const R = world.route;
  if (G.missionT < G.convoyT || !R) { driveMech(e, dt, null); return; }
  const prev = G.trucks[e.idx - 1];
  let stop = prev && prev.alive && !prev.done && Math.hypot(prev.x - e.x, prev.y - e.y) < 34;
  const wp = R[Math.min(e.wp, R.length - 1)];
  const want = Math.atan2(wp.y - e.y, wp.x - e.x);
  for (const o of ents) { if (o === e || !o.alive || o.kind === 'truck' || o.z > 6) continue; const dx = o.x - e.x, dy = o.y - e.y, dd = Math.hypot(dx, dy); if (dd < o.r + 16 && Math.cos(Math.atan2(dy, dx) - e.h) > 0.5) stop = true; }
  driveMech(e, dt, stop ? null : want, 1);
  if (Math.hypot(wp.x - e.x, wp.y - e.y) < 12) { e.wp++; if (e.wp >= R.length) { e.done = true; e.alive = false; if (typeof onTruckArrive === 'function') onTruckArrive(e); } }
}
function updateTarget(e, dt) {
  if (e.moving) { e.phase += dt * 0.7; const nx = e.ox + Math.cos(e.mdir) * Math.sin(e.phase) * 70, ny = e.oy + Math.sin(e.mdir) * Math.sin(e.phase) * 70; e.vx = (nx - e.x) / dt; e.vy = (ny - e.y) / dt; e.x = nx; e.y = ny; }
  if (!G.trainArmed || !player || !player.alive) return;
  const d = Math.hypot(player.x - e.x, player.y - e.y), w = e.weapons[0];
  e.ta = Math.atan2(player.y - e.y, player.x - e.x);
  if (w.cd <= 0 && d < w.def.range * PXM && canSee(e, player)) fireWeapon(e, w, player, player.x, player.y, 0.12);
}
// empuje entre vehículos
function separate() {
  for (let i = 0; i < ents.length; i++) {
    const a = ents[i]; if (!a.alive || a.kind === 'target') continue;
    for (let j = i + 1; j < ents.length; j++) {
      const b = ents[j]; if (!b.alive || b.kind === 'target' || Math.abs(a.z - b.z) > 10) continue;
      const dx = b.x - a.x, dy = b.y - a.y, mn = (a.r + b.r) * 0.85, d2 = dx * dx + dy * dy;
      if (d2 < mn * mn && d2 > 0.01) { const d = Math.sqrt(d2), p = (mn - d) * 0.5, nx = dx / d, ny = dy / d; const ma = a.kind === 'truck' ? 0.2 : 1, mb = b.kind === 'truck' ? 0.2 : 1; moveCircle(a, -nx * p * ma, -ny * p * ma); moveCircle(b, nx * p * mb, ny * p * mb); }
    }
  }
}
