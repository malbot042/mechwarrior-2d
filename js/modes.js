'use strict';
// =====================================================================
//  Control del jugador, entrenamiento y reglas de batalla
//  (batalla 5 vs 5 y estrategia comparten objetivos y refuerzos)
// =====================================================================
const CAP_R = 48;            // radio de un punto de captura (96 m)
const ALLY_ROSTER = ['centinela', 'halcon', 'titan', 'centinela'];
// enemigos por dificultad (los 5 primeros en batalla, los 6 en estrategia)
const ENEMY_ROSTER = [['halcon', 'halcon', 'centinela', 'centinela', 'halcon', 'centinela'], ['halcon', 'centinela', 'centinela', 'halcon', 'titan', 'centinela'], ['centinela', 'titan', 'titan', 'goliat', 'centinela', 'titan']];
const touchPlaying = () => G.state === 'play' && G.view === 'pilot' && player && player.alive;
function onBlur() { if (G.state === 'play') { G.state = 'pause'; G.pauseSel = 0; setJetSound(false); } }

// ---------- jugador ----------
function visibleEnemies() {
  return ents.filter(o => o.alive && o.team !== player.team && !o.done && o.kind !== 'truck' && visToPlayer(o))
    .sort((a, b) => targetScore(a) - targetScore(b));
}
function targetScore(o) {
  // prioriza: enemigo cercano y peligroso (mech/vehículo armado), y el que te está atacando
  const d = dist(o, player);
  const threat = o.kind === 'mech' ? 0 : o.kind === 'tank' ? 40 : o.kind === 'heli' || o.kind === 'plane' ? 60 : 80;
  const aggro = (o.ai && o.ai.target === player) ? -120 : 0;
  const damaged = (o.lastHitT && G.t - o.lastHitT < 3) ? -30 : 0;
  return d + threat + aggro + damaged;
}
function lockNearest() {
  const v = visibleEnemies();
  if (!v.length) { msg('SIN BLANCOS VISIBLES', '#ff9a3a', 1.2); SFX.deny(); G.nextLock = null; return; }
  G.lock = v[0]; G.track = true; G.nextLock = v[1] || null; SFX.lock(); lesson('lock');
}
function cycleTarget(d) {
  const v = visibleEnemies();
  if (!v.length) { msg('SIN BLANCOS VISIBLES', '#ff9a3a', 1.2); SFX.deny(); G.nextLock = null; return; }
  const i = Math.max(0, v.indexOf(G.lock));
  const ni = G.lock ? (i + d + v.length) % v.length : 0;
  G.lock = v[ni]; G.track = true; G.nextLock = v[(ni + 1) % v.length] || null; SFX.lock(); lesson('lock');
}
function ensureLockFresh() {
  const v = visibleEnemies();
  if (G.lock && (!G.lock.alive || !onScreen(G.lock, 0))) { G.lock = null; G.track = false; }
  if (!G.lock) G.nextLock = v[0] || null;
  else {
    // si está fuera de pantalla no debería estar, pero por seguridad
    const i = v.indexOf(G.lock);
    G.nextLock = v[(i >= 0 ? i + 1 : 0) % Math.max(1, v.length)] || v[0] || null;
    if (G.nextLock === G.lock) G.nextLock = v.find(o => o !== G.lock) || null;
  }
}
function deploySmoke(p) {
  if (!p || !p.alive) return;
  if ((G.smokeCd || 0) > 0) { msg('HUMO RECARGANDO ' + Math.ceil(G.smokeCd) + 'S', '#8a8a7a', 0.8); SFX.deny(); return; }
  G.smokeCd = 18;
  for (let i = 0; i < 4; i++) {
    const a = rand(0, 6.283), d = rand(6, 18);
    smokes.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: 6, maxR: rand(22, 34), life: rand(9, 12), max: 12 });
  }
  for (let i = 0; i < 18; i++) parts.push({ x: p.x + rand(-10, 10), y: p.y + rand(-10, 10), vx: rand(-20, 20), vy: rand(-20, 20), life: rand(0.6, 1.2), max: 1.2, c: pick(['#b8b8b8', '#8a8a8a', '#d0d0d0']), sz: rand(3, 5), drag: 1.5, z: 2 });
  try { SFX.land(0.5); } catch (e) {}
  msg('CORTINA DE HUMO', '#b8c0b8', 1.4, 'BLOQUEA LA VISIÓN ENEMIGA');
}
function fireGroup(p, g, tgt, ax, ay) {
  let n = 0;
  for (const w of p.weapons) {
    if (w.g !== g || w.cd > 0 || !mountOk(p, w)) continue;
    const d = tgt ? Math.hypot(tgt.x - p.x, tgt.y - p.y) : Infinity;
    const inRange = !tgt || w.def.type === 'bomb' || d <= w.def.range * PXM;
    // misiles: solo con blanco válido y en alcance (evita vaciar andanadas al aire)
    if (w.def.type === 'missile' && (!tgt || !inRange)) continue;
    if (!inRange) continue;
    fireWeapon(p, w, w.def.type === 'bomb' ? null : tgt, ax, ay, 0); n++;
  }
  if (n) lesson('g' + (g + 1));
}
function updatePlayer(dt) {
  const p = player;
  let mx = (KA('right') ? 1 : 0) - (KA('left') ? 1 : 0);
  let my = (KA('down') ? 1 : 0) - (KA('up') ? 1 : 0);
  if (pad) { mx += pad.mx; my += pad.my; } if (TOUCH) { mx += TCH.mx; my += TCH.my; }
  const mm = Math.min(1, Math.hypot(mx, my)), want = mm > 0.15 ? Math.atan2(my, mx) : null;
  // apuntado (sin ratón: Q fija blanco, R seguimiento, ESPACIO dispara todo en auto)
  const keyFire = false;
  if (pad && pad.aimMag > 0.35) { aimMode = 'pad'; G.keyAim = Math.atan2(pad.ay, pad.ax); G.track = false; }
  if (TOUCH && TCH.fire) { aimMode = 'touch'; G.keyAim = TCH.aim; keyFire = true; G.track = false; }
  const mouseAiming = OPTS.pointer && (mouse.moved > 6 || mouse.down || mouse.rdown) && !TOUCH;
  if (mouseAiming) { aimMode = 'mouse'; G.mouseT = G.t; if (G.track && mouse.moved > 6) { G.track = false; G.lock = null; } }
  // sin ratón activo: WASD orienta también el torso/apuntado en la dirección de marcha
  if (!G.track && aimMode !== 'pad' && aimMode !== 'touch' && !mouseAiming && want != null) {
    const mouseRecent = OPTS.pointer && (G.t - (G.mouseT || -9) < 1.5);
    if (!mouseRecent) { G.keyAim = want; if (aimMode === 'mouse') aimMode = 'keys'; }
  }
  // flechas: giran la cabina/torso del mech (y orientan las piernas si no hay WASD)
  const arx = (K('arrowright') ? 1 : 0) - (K('arrowleft') ? 1 : 0);
  const ary = (K('arrowdown') ? 1 : 0) - (K('arrowup') ? 1 : 0);
  let arrowWant = null;
  if ((arx || ary) && !G.track) {
    arrowWant = Math.atan2(ary, arx);
    G.keyAim = arrowWant;
    if (aimMode !== 'pad' && aimMode !== 'touch') aimMode = 'keys';
    G.mouseT = -9;
  }
  if (PA('lock') || pressed.tab) { if (G.lock) cycleTarget(1); else lockNearest(); }
  if (PA('lockPrev')) { if (G.lock) cycleTarget(-1); else { const v = visibleEnemies(); if (v.length) { G.lock = v[v.length - 1]; G.track = true; G.nextLock = v[0] || null; SFX.lock(); lesson('lock'); } else { msg('SIN BLANCOS VISIBLES', '#ff9a3a', 1.2); SFX.deny(); G.nextLock = null; } } }
  if (PA('track')) { if (G.track) { G.track = false; G.lock = null; msg('SEGUIMIENTO DESACTIVADO', '#7fe6ff', 1); } else lockNearest(); }
  if (pressed.c) deploySmoke(p);
  if (G.lock && (!G.lock.alive || !onScreen(G.lock, 0))) { G.track = false; G.lock = null; msg('BLANCO PERDIDO', '#ff9a3a', 1.2); }
  ensureLockFresh();
  let tgt = null, ax, ay;
  G.tgtCovered = false;
  if (G.track && G.lock) {
    tgt = G.lock; ax = tgt.x; ay = tgt.y;
    // oculto tras cobertura: se mantiene el blanco, pero es más difícil disparar
    if (tgt.alive && player && !canSee(player, tgt)) {
      G.tgtCovered = true;
      const err = 16 + dist(tgt, player) * 0.025;
      ax += Math.sin(G.t * 1.7 + tgt.id) * err;
      ay += Math.cos(G.t * 2.1 + tgt.id * 0.7) * err;
    }
  }
  else if (aimMode === 'mouse' && OPTS.pointer) {
    ax = (mouse.x - VPX) + G.cam.x; ay = (mouse.y - VPY) + G.cam.y;
    let bd = 1e9; for (const o of ents) { if (!o.alive || o.team === p.team || o.done || o.kind === 'truck' && o.team === p.team) continue; const d = Math.hypot(o.x - ax, o.y - ay); if (d < o.r + 6 && d < bd && visToPlayer(o)) { bd = d; tgt = o; } }
  } else {
    const c = Math.cos(G.keyAim), s = Math.sin(G.keyAim); ax = p.x + c * 140; ay = p.y + s * 140;
    let bs = 1e9; for (const o of visibleEnemies()) { const a = Math.abs(wrap(Math.atan2(o.y - p.y, o.x - p.x) - G.keyAim)), d = dist(o, p); if (a < 0.32 && d * (1 + a * 2) < bs) { bs = d * (1 + a * 2); tgt = o; } }
    if (tgt) { ax = tgt.x; ay = tgt.y; }
  }
  if (tgt && tgt !== G.hover) G.hoverT = G.t;
  G.hover = tgt; G.aimX = ax; G.aimY = ay;
  const aimA = Math.atan2(ay - p.y, ax - p.x);
  const h0 = p.h;
  let gunTgt = tgt, gx = ax, gy = ay;
  if (p.kind === 'mech') {
    // piernas: WASD en ejes de pantalla (WASD manda siempre); parado o sin WASD, auto-giro hacia la mira si hace falta
    let legW = want, mag = mm;
    const outArc = Math.abs(wrap(aimA - p.h)) > TORSO_LIMIT * 0.85;
    const fireIntent = (OPTS.pointer && (mouse.down || mouse.rdown) && !TOUCH) || KA('mg') || KA('cannon') || KA('missiles') || K('padg1') || K('padg2') || K('padg3') || TCH.g2 || TCH.g3 || (OPTS.autoFire && (K(' ') || K('padg3') || TCH.g3));
    const autoTurn = (G.track && tgt) || (tgt && (G.lock || G.hover) && fireIntent);
    if (want == null && (outArc || autoTurn)) { legW = aimA; mag = 0.01; }
    p.jet = KA('jump') || TCH.jet;
    driveMech(p, dt, legW, mag);
    aimTorso(p, dt, aimA);
    setJetSound(p.jetVis);
  } else if (p.kind === 'heli') {
    // helicóptero: WASD lo desplaza en cualquier dirección, el morro mira a la mira
    const s = want != null ? p.maxSpd * mm : 0;
    flyHeli(p, dt, want != null ? Math.cos(want) * s : 0, want != null ? Math.sin(want) * s : 0, aimA);
    aimTorso(p, dt, aimA);
  } else if (p.kind === 'plane') {
    // avión: vuela hacia la mira; W acelera y S frena (con mando o táctil, el stick dirige)
    const mouseFly = aimMode === 'mouse' || G.track;
    const mdx = mouse.x - W / 2, mdy = mouse.y - H / 2;   // dirección del ratón respecto al centro de la pantalla (no depende del retraso de la cámara)
    const dir = mouseFly ? (G.track ? aimA : Math.hypot(mdx, mdy) > 18 ? Math.atan2(mdy, mdx) : p.h) : (want != null ? want : p.h);
    const thr = mouseFly ? (KA('up') ? 1 : KA('down') ? 0 : 0.5) : (want != null ? 0.5 + mm * 0.5 : 0.4);
    flyPlane(p, dt, dir, KA('jump') ? 1 : thr);
    // los cañones disparan hacia delante; el blanco sólo cuenta si está en el morro
    const inNose = o => o && Math.abs(wrap(Math.atan2(o.y - p.y, o.x - p.x) - p.h)) < 0.3;
    if (!inNose(tgt)) { gunTgt = null; gx = p.x + Math.cos(p.h) * 120; gy = p.y + Math.sin(p.h) * 120; }
  } else {
    // infantería y tanques: WASD mueve, la torreta (o los fusiles) apunta a la mira
    const legWant = (want == null && arrowWant != null) ? arrowWant : want;
    const legMag = (want == null && arrowWant != null) ? 0 : mm;
    driveMech(p, dt, legWant, legMag);
    aimTorso(p, dt, aimA);
  }
  // lecciones de movimiento
  if (G.mode === 'train') { G.walked += Math.hypot(p.vx, p.vy) * dt; G.turned += Math.abs(wrap(p.h - h0)); if (G.walked > 60) lesson('walk'); if (G.turned > 2.6) lesson('turn'); if (Math.abs(wrap(p.ta - p.h)) > 0.8) lesson('torso'); if (p.kind === 'mech' && p.z > 8) lesson('jump'); if (p.heat > 70) lesson('heat'); if (p.inWater) lesson('water'); }
  const off = p.kind === 'plane' ? 0 : Math.abs(wrap(aimA - p.ta)), outArc = p.kind === 'mech' && Math.abs(wrap(aimA - p.h)) > TORSO_LIMIT + FIRE_ARC * 0.5;
  G.fireState = p.shutdown > 0 ? 'OFF' : outArc ? 'ARC' : off > FIRE_ARC ? 'TURNING' : tgt ? 'READY' : 'FREE';
  if (G.tgtCovered && (G.fireState === 'READY' || G.fireState === 'FREE')) G.fireState = 'COVER';
  if (p.shutdown > 0) return;
  // disparo: modo automático = barra espaciadora dispara todo lo disponible según blanco seleccionado
  const spaceHeld = K(' ') || K('padg3') || TCH.g3;
  const spaceAll = OPTS.autoFire && spaceHeld;
  if (spaceAll && !G.lock && !G.hover && (pressed[' '] || pressed.padg3)) {
    const v = visibleEnemies().sort((a, b) => dist(a, player) - dist(b, player));
    if (v.length) { G.lock = v[0]; G.track = true; SFX.lock(); tgt = G.lock; ax = tgt.x; ay = tgt.y; G.hover = tgt; G.aimX = ax; G.aimY = ay; }
  }
  const g1 = (OPTS.pointer && mouse.down && !TOUCH) || KA('mg') || K('padg1') || spaceAll;
  const g2 = (OPTS.pointer && mouse.rdown) || KA('cannon') || K('padg2') || TCH.g2 || spaceAll;
  const g3 = KA('missiles') || spaceAll;
  if ((g1 || g2 || g3) && (G.fireState === 'READY' || G.fireState === 'FREE')) {
    if (g1) fireGroup(p, 0, gunTgt, gx, gy);
    if (g2) fireGroup(p, 1, p.kind === 'plane' ? null : tgt, ax, ay);
    if (g3) fireGroup(p, 2, tgt, ax, ay);
  }
}
function updateCamera(dt, snap) {
  let fx, fy;
  if (player && player.alive) {
    fx = player.x; fy = player.y;
    if (player.kind === 'plane') { fx += Math.cos(player.h) * 70; fy += Math.sin(player.h) * 70; }   // el avión ve lo que tiene delante
    else if (aimMode === 'mouse' && !G.track) { fx += ((mouse.x - VPX) - VPW / 2) * 0.28; fy += ((mouse.y - VPY) - VPH / 2) * 0.28; }
    else if (G.track && G.lock) { fx += (G.lock.x - player.x) * 0.3; fy += (G.lock.y - player.y) * 0.3; }
    else { fx += Math.cos(G.keyAim) * 50; fy += Math.sin(G.keyAim) * 50; }
  } else {
    const pd = pods.find(p => p.player), ally = ents.find(e => e.alive && e.team === 'A' && e.spec);
    if (pd) { fx = pd.x; fy = pd.y; }
    else if (G.respawns.some(r => r.spec && r.spec.isPlayer) || !ally) { const b = world.bases.A; fx = b.x; fy = b.y; }
    else { fx = ally.x; fy = ally.y; }   // sin refuerzos: sigue a un aliado
  }
  const tx = clamp(fx - VPW / 2, 0, Math.max(0, world.w * TS - VPW)), ty = clamp(fy - VPH / 2, 0, Math.max(0, world.h * TS - VPH));
  const k = snap ? 1 : Math.min(1, dt * 6); G.cam.x += (tx - G.cam.x) * k; G.cam.y += (ty - G.cam.y) * k;
}

// ---------- arranque común ----------
function resetWorldState() {
  ents = []; projs = []; beams = []; parts = []; flashes = []; popups = []; wrecks = []; pods = []; smokes = [];
  G._demoActive = false; if (typeof _menuDemo !== 'undefined') _menuDemo = null;
  player = null; G.lock = null; G.track = false; G.hover = null; G.thermal = false; G.score = 0; G.kills = 0; G.missionT = 0; G.respawns = [];
  G.msgT = 0; G.ejectT = 0; G.squadOrder = 'free'; G.squadTarget = null; G.squadPoint = -1; G.trucks = []; G.cap = null; G.cq = null; G.view = 'pilot';
  G.delivered = 0; G.lost = 0; G.result = null; G.inten = 0; aimMode = TOUCH ? 'touch' : 'keys';
  G.hitFlash = 0; G.hitDir = 0; G.hitPart = null; G.hitPartT = 0; G.nextLock = null; G.mapZoom = G.mapZoom || 1;
  G.dmgDealt = 0; G.dmgTaken = 0; G.smokeCd = 0;
}
function playerSpec() { const h = loadHangar(); return { chId: h.ch, cfg: h.cfg, upg: true }; }
function freeSpot(cx, cy, r, R) {
  for (let i = 0; i < 40; i++) { const a = R ? R() * 6.283 : rand(0, 6.283), d = (R ? R() : Math.random()) * r, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    let ok = true; for (let oy = -1; oy <= 1 && ok; oy++) for (let ox = -1; ox <= 1 && ok; ox++) { const v = tget(tx + ox, ty + oy); if (v === T_B || v === T_R || v === T_WA) ok = false; }
    if (ok && !ents.some(e => e.alive && Math.hypot(e.x - x, e.y - y) < 22)) return { x, y }; }
  return { x: cx, y: cy };
}
function startMission() {
  auInit(); resetWorldState();
  G.mode = MODES[G.modeI].id; G.campaign = G.mode === 'camp';
  if (G.campaign) campaignSetup();         // sector de campaña: mapa, hora y objetivo al azar
  setupEnemy();
  G.earn = 0; G.objId = G.mode === 'train' ? null : OBJECTIVES[G.objI].id;
  const seed = Math.random() * 1e9 | 0;
  genWorld(MAPS[G.mapI].id, seed, { mode: G.mode, obj: G.objId });
  if (G.mode === 'train') startTraining(); else startBattle();
  G.state = 'play';
  updateCamera(0, true);
}

// ---------- entrenamiento ----------
const LESSONS = [
  ['walk', 'CAMINA (WASD)'], ['turn', 'CAMBIA DE DIRECCION'], ['torso', 'APUNTA EL TORSO (RATON)'], ['lock', 'FIJA UN BLANCO (Q / E)'],
  ['g1', 'AMETRALLADORA (CLIC IZQ)'], ['g2', 'CAÑON (CLIC DER)'], ['g3', 'MISILES (ESPACIO)'], ['kill', 'DESTRUYE UNA DIANA'],
  ['jump', 'SALTA CON PROPULSORES (SHIFT)'], ['heat', 'SUPERA EL 70% DE CALOR'], ['water', 'REFRIGERATE EN EL AGUA'], ['tree', 'DERRIBA UN ARBOL'], ['thermal', 'VISION TERMICA (V)'],
];
const TRAIN_PRESETS = [
  { id: 'dianas', name: 'DIANAS', kinds: ['static', 'moving'] },
  { id: 'dianas_tank', name: 'DIANAS + TANQUE', kinds: ['static', 'moving', 'tank'] },
  { id: 'tank', name: 'TANQUES', kinds: ['tank'] },
  { id: 'heli', name: 'HELICOPTEROS', kinds: ['heli'] },
  { id: 'mech', name: 'MECHS', kinds: ['mech'] },
  { id: 'mixto', name: 'MIXTO', kinds: ['static', 'tank', 'heli', 'mech'] },
];
const TRAIN_MECH_IDS = ['random', 'halcon', 'centinela', 'titan', 'goliat'];
function loadTrainCfg() {
  const d = store.get('trainCfg', {}) || {};
  return { preset: clamp(d.preset | 0, 0, TRAIN_PRESETS.length - 1), mechId: TRAIN_MECH_IDS.includes(d.mechId) ? d.mechId : 'random' };
}
function saveTrainCfg(c) { store.set('trainCfg', { preset: c.preset | 0, mechId: c.mechId || 'random' }); }
function trainCfg() { return G.trainCfg || (G.trainCfg = loadTrainCfg()); }
function trainPreset() { return TRAIN_PRESETS[trainCfg().preset] || TRAIN_PRESETS[0]; }
function trainMechId() { const id = trainCfg().mechId; return id === 'random' ? CHASSIS[rint(0, CHASSIS.length - 1)].id : id; }
function trainKinds() { return trainPreset().kinds; }

function startTraining() {
  const c = world.bases.A, s = playerSpec();
  player = makeUnit(s.chId, s.cfg, 'A', c.x, c.y + 40, { name: 'LANZA-1' }); player.isPlayer = true; applyUpgrades(player); ents.push(player);
  // escuadra aliada de entrenamiento
  ALLY_ROSTER.slice(0, 3).forEach((chId, i) => {
    const p = freeSpot(c.x + (i - 1) * 28, c.y + 70 + (i % 2) * 18, 14);
    const a = makeUnit(chId, defaultConfig(chassisById(chId)), 'A', p.x, p.y, { name: 'LANZA-' + (i + 2), h: -Math.PI / 2 });
    a.spec = { slot: i }; makeAI(a, { slot: i, home: c }); ents.push(a);
  });
  G.trainArmed = false; G.trainQ = []; G.walked = 0; G.turned = 0; G.showLessons = true;
  const hasW = world.t.some(v => v === T_WA), hasT = world.t.some(v => v === T_TR);
  const mechOnly = ['torso', 'jump', 'heat'], groundOnly = ['water', 'tree'];
  G.lessons = LESSONS.filter(([id]) => (id !== 'water' || hasW) && (id !== 'tree' || hasT) && (player.kind === 'mech' || !mechOnly.includes(id)) && (!player.fly || !groundOnly.includes(id)) && (!/^g\d$/.test(id) || player.weapons.some(w => w.g === +id[1] - 1))).map(([id, n]) => ({ id, n, done: false }));
  // objetivos distribuidos por el mapa en zonas aleatorias (equilibrio de bandos)
  const kinds = trainKinds();
  const friendly = ents.filter(e => e.alive && e.team === 'A' && (e.kind === 'mech' || e.kind === 'tank' || e.kind === 'heli' || e.kind === 'inf')).length;
  const total = Math.min(friendly, Math.max(2, kinds.length ? kinds.length * 2 : 4));
  for (let i = 0; i < total; i++) {
    const kind = kinds.length ? kinds[i % kinds.length] : 'static';
    spawnTrainTarget(kind, i);
  }
  msg('ENTRENAMIENTO', '#7fe6ff', 3, 'ESCUADRA + BLANCOS EN ZONAS ALEATORIAS · [N] NUEVO BLANCO');
}
function trainSpot(r = 18, minDist = 120) {
  const Wm = world.w * TS, Hm = world.h * TS;
  for (let i = 0; i < 40; i++) {
    const x = rand(Wm * 0.12, Wm * 0.88), y = rand(Hm * 0.12, Hm * 0.88);
    if (player && Math.hypot(x - player.x, y - player.y) < minDist) continue;
    const p = freeSpot(x, y, r);
    if (Math.hypot(p.x - x, p.y - y) < 80) return p;
  }
  const a = rand(0, 6.283), d = rand(minDist, minDist + 160);
  return freeSpot((player ? player.x : world.bases.A.x) + Math.cos(a) * d, (player ? player.y : world.bases.A.y) + Math.sin(a) * d, r);
}
function spawnTrainTarget(kind, i) {
  if (kind === 'static') { const p = trainSpot(12, 90); ents.push(makeTarget(p.x, p.y)); }
  else if (kind === 'moving') { const p = trainSpot(12, 90), a = rand(0, 6.283); ents.push(makeTarget(p.x, p.y, { moving: true, mdir: a })); }
  else if (kind === 'tank') { const p = trainSpot(40, 120); const t = makeTank('B', p.x, p.y); if (G.trainArmed) makeAI(t); ents.push(t); }
  else if (kind === 'heli') { const p = trainSpot(50, 140); const h = makeHeli('B', p.x, p.y); if (G.trainArmed) makeAI(h); ents.push(h); }
  else if (kind === 'mech') {
    const p = trainSpot(40, 120);
    const chId = trainMechId(), ch = chassisById(chId);
    const e = makeMech(chId, defaultConfig(ch), 'B', p.x, p.y, { name: ch.name }); e.value = 0;
    if (G.trainArmed) makeAI(e); ents.push(e);
  }
}
function trainBalanceOk() {
  const a = ents.filter(e => e.alive && e.team === 'A' && (e.kind === 'mech' || e.kind === 'tank' || e.kind === 'heli' || e.kind === 'inf')).length;
  const b = ents.filter(e => e.alive && e.team === 'B').length;
  return b < a;
}
function spawnNextTrainTarget() {
  if (!trainBalanceOk()) { msg('EQUILIBRIO DE BANDOS: NO HAY MÁS BLANCOS QUE TU ESCUADRA', '#ff9a3a', 1.4); SFX.deny(); return; }
  const kinds = trainKinds();
  const kind = kinds[rint(0, kinds.length - 1)] || 'static';
  spawnTrainTarget(kind, rint(0, 3));
}
function lesson(id) {
  if (G.mode !== 'train' || !G.lessons) return;
  const l = G.lessons.find(l => l.id === id); if (!l || l.done) return;
  l.done = true; SFX.ok(); popup(player.x, player.y - 20, 'LECCION: ' + l.n.replace(/ \(.*\)/, ''), '#7dff3a');
  if (G.lessons.every(l => l.done)) msg('¡ENTRENAMIENTO COMPLETADO!', '#7dff3a', 3.5, 'YA DOMINAS EL MECH. PRUEBA UNA BATALLA');
}
function onTreeDown(x, y) { if (player && player.alive && G.mode === 'train' && Math.hypot(player.x - x, player.y - y) < player.r + 24) lesson('tree'); }
function repairAtBase(dt) {
  if (!world || !world.bases) return;
  for (const e of ents) {
    if (!e.alive || e.kind === 'target' || e.kind === 'truck') continue;
    const b = world.bases[e.team]; if (!b) continue;
    if (Math.hypot(e.x - b.x, e.y - b.y) > 80) continue;
    if (G.t - (e.lastHitT || 0) < 4) continue;
    if (e.kind === 'mech') {
      for (const s of SECTIONS) e.armor[s] = Math.min(e.maxArmor[s], (e.armor[s] || 0) + 10 * dt);
      e.heat = Math.max(0, e.heat - 18 * dt);
      e.shutdown = 0;
    } else if (e.maxHp) e.hp = Math.min(e.maxHp, e.hp + 10 * dt);
  }
}

function updateTraining(dt) {
  const p = player;
  if (pressed.n) { spawnNextTrainTarget(); SFX.sw(); }
  if (pressed.o) { G.trainArmed = !G.trainArmed; msg(G.trainArmed ? 'BLANCOS ARMADOS' : 'BLANCOS DESARMADOS', G.trainArmed ? '#ff6a3a' : '#7dff3a', 1.6); SFX.sw(); }
  if (pressed.i) G.showLessons = !G.showLessons;
  // órdenes a la escuadra
  if (G.view === 'pilot') {
    if (pressed['1']) squadOrder('follow');
    if (pressed['2']) squadOrder('attack');
    if (pressed['3']) squadOrder('objective');
    if (pressed['4']) squadOrder('free');
  }
  // reparación lenta
  if (p.alive && G.t - p.lastHitT > 3) { if (p.kind === 'mech') for (const s of SECTIONS) p.armor[s] = Math.min(p.maxArmor[s], p.armor[s] + 2 * dt); else p.hp = Math.min(p.maxHp, p.hp + 2 * dt); }
  for (let i = G.trainQ.length - 1; i >= 0; i--) if (G.t >= G.trainQ[i].t) { if (trainBalanceOk()) { spawnTrainTarget(G.trainQ[i].kind, 1); G.trainQ.splice(i, 1); } else { G.trainQ[i].t = G.t + 2; } }
  // reponer escuadra aliada caída
  G.trainAllyT = (G.trainAllyT || 0) - dt;
  if (G.trainAllyT <= 0) {
    G.trainAllyT = 6;
    for (let i = 0; i < 3; i++) {
      const name = 'LANZA-' + (i + 2);
      if (ents.some(e => e.alive && e.team === 'A' && e.name === name)) continue;
      const c = world.bases.A, chId = ALLY_ROSTER[i] || 'centinela';
      const sp = freeSpot(c.x + (i - 1) * 28, c.y + 70 + (i % 2) * 18, 14);
      const a = makeUnit(chId, defaultConfig(chassisById(chId)), 'A', sp.x, sp.y, { name, h: -Math.PI / 2 });
      a.spec = { slot: i }; makeAI(a, { slot: i, home: c }); ents.push(a);
    }
  }
  repairAtBase(dt);
}

// ---------- batalla (y estrategia) ----------
function teamSpawn(team, i, n) {
  const b = world.bases[team], dir = team === 'A' ? -1 : 1, row = i < 3 ? 0 : 1, col = i < 3 ? i - 1 : i - 4 + (n > 5 ? 0.5 : 0);
  let x = b.x + col * 36, y = b.y + row * 30 * -dir;
  if (G.objId === 'escolta' && team === 'B') { x = b.x - row * 30; y = b.y + col * 36; }
  return freeSpot(x, y, 14);
}
function spawnUnit(team, spec, i, n) {
  const p = spec.pos || teamSpawn(team, i, n);
  const e = makeUnit(spec.chId, spec.cfg, team, p.x, p.y, { name: spec.name, sid: spec.sid, skill: team === 'B' ? G.enemySkill : 0.6, h: team === 'A' ? -Math.PI / 2 : (G.objId === 'escolta' ? Math.PI : Math.PI / 2) });
  e.spec = spec; ents.push(e); if (spec.upg) applyUpgrades(e);
  if (spec.isPlayer) { e.isPlayer = true; player = e; } else makeAI(e, { slot: spec.slot, home: world.bases[team] });
  return e;
}
function startBattle() {
  setupObjectiveState();
  const s = playerSpec();
  spawnUnit('A', { chId: s.chId, cfg: s.cfg, upg: true, name: 'LANZA-1', isPlayer: true, slot: -1 }, 0, 5);
  ALLY_ROSTER.forEach((c, i) => spawnUnit('A', { chId: c, cfg: defaultConfig(chassisById(c)), name: 'LANZA-' + (i + 2), slot: i }, i + 1, 5));
  spawnSupport('B'); spawnSupport('A');
  G.enemyRoster.slice(0, G.enemyN).forEach((c, i) => spawnUnit('B', { chId: c, cfg: defaultConfig(chassisById(c)), name: ENEMY_NAMES[c] + ' ' + (i + 1), slot: i }, i, 5));
  const o = OBJECTIVES[G.objI];
  msg((G.campaign ? 'SECTOR ' + G.camp.sector + ': ' : 'BATALLA: ') + o.name, '#ffd23a', 3.5, o.d);
}
function setupObjectiveState() {
  // en asalto el enemigo defiende con torretas: tiene un 20 % menos de refuerzos
  G.tickets = { A: 10, B: G.objId === 'asalto' ? Math.round(G.enemyTickets * 0.8) : G.enemyTickets }; G.timeLimit = OBJECTIVES[G.objI].time;
  if (G.objId === 'asalto' || G.objId === 'defensa') G.cap = { prog: 0, contested: false, att: 0, def: 0 };
  // más puntos en el mapa (estrategia) => más puntos para ganar
  if (G.objId === 'conquista') { const n = world.points.length; G.cq = { bar: Array(n).fill(0), owner: Array(n).fill(null), score: { A: 0, B: 0 }, acc: 0, goal: Math.round(250 * n / 3 / 10) * 10 }; }
  if (G.objId === 'escolta' && world.route) {
    const r0 = world.route[0];
    for (let i = 0; i < 3; i++) { const t = makeTruck('A', r0.x, r0.y + i * 34, i); ents.push(t); G.trucks.push(t); }
    G.convoyT = 8; G.ambushT = 35;
  }
}
// ---------- enemigo: dificultad normal o progresión de campaña ----------
function setupEnemy() {
  if (G.campaign) {
    const s = G.camp.sector;
    G.enemySkill = clamp(0.3 + 0.06 * (s - 1), 0.3, 0.95); G.enemyDmg = Math.min(1.6, 0.75 + 0.07 * (s - 1));
    G.enemyRoster = ENEMY_ROSTER[s <= 2 ? 0 : s <= 4 ? 1 : 2].concat(s >= 7 ? ['goliat', 'titan'] : ['titan', 'centinela']);
    G.enemyN = Math.min(7, 5 + Math.floor((s - 1) / 3)); G.enemyTickets = Math.min(16, 8 + s);
    G.support = { tank: Math.min(3, Math.ceil(s / 2)), heli: Math.min(2, Math.floor(s / 3)), turret: Math.min(3, Math.floor(s / 2)), inf: Math.min(4, 1 + Math.floor(s / 2)), plane: Math.min(2, Math.floor((s - 1) / 3)) };
  } else {
    const d = DIFFS[G.diffI];
    G.enemySkill = d.skill; G.enemyDmg = d.dmg; G.enemyRoster = ENEMY_ROSTER[G.diffI]; G.enemyN = 5; G.enemyTickets = 10;
    G.support = [{ tank: 1, heli: 0, turret: 0, inf: 1, plane: 0 }, { tank: 1, heli: 1, turret: 1, inf: 1, plane: 0 }, { tank: 2, heli: 1, turret: 2, inf: 2, plane: 1 }][G.diffI];
  }
  // apoyo aliado en batalla: un tanque, dos escuadras de infantería y un helicóptero
  G.supportA = { tank: 1, heli: 1, turret: 0, inf: 2, plane: 0 };
  G.supportT = 0;
}
// vehículos de apoyo: tanques, helicópteros, aviones, infantería y torretas (el enemigo, y algo de apoyo aliado en batalla)
const SUPPORT_KINDS = ['tank', 'heli', 'plane', 'inf'];
function spawnVehicle(kind, team = 'B') {
  const b = world.bases[team], dir = team === 'A' ? 1 : -1, p = freeSpot(b.x + rand(-60, 60), b.y + dir * rand(10, 50), 30);
  const v = makeVehicle(kind, team, p.x, p.y, { skill: team === 'B' ? G.enemySkill : 0.55 });
  if (kind === 'plane') { v.x = clamp(b.x + rand(-80, 80), 60, world.w * TS - 60); v.y = clamp(b.y + dir * 60, 60, world.h * TS - 60); }
  v.support = kind; makeAI(v, { home: b, slot: rint(0, 3) }); ents.push(v); return v;
}
const supportOf = team => team === 'A' ? (G.mode === 'battle' ? G.supportA : null) : G.support;
function spawnSupport(team = 'B') {
  const S = supportOf(team); if (!S) return;
  for (const k of SUPPORT_KINDS) for (let i = 0; i < (S[k] || 0); i++) spawnVehicle(k, team);
  // torretas: junto a la base enemiga y, si el enemigo defiende un punto, junto a él
  for (let i = 0; i < (S.turret || 0); i++) {
    const def = G.objId === 'asalto' && world.points[0] && i === 0 ? world.points[0] : world.bases[team], a = rand(0, 6.283), d = def === world.bases[team] ? rand(40, 90) : rand(30, 60);
    const p = freeSpot(def.x + Math.cos(a) * d, def.y + Math.sin(a) * d, 20), t = makeTurret(team, p.x, p.y); t.support = 'turret'; makeAI(t); ents.push(t);
  }
}
function updateSupport(dt) {
  G.supportT += dt; if (G.supportT < 90) return; G.supportT = 0;
  for (const team of ['A', 'B']) {
    const S = supportOf(team); if (!S) continue;
    for (const k of SUPPORT_KINDS) { const n = ents.filter(e => e.alive && e.team === team && e.support === k).length; for (let i = n; i < (S[k] || 0); i++) spawnVehicle(k, team); }
  }
}
// ¿cuántas unidades de tierra de cada bando hay en el radio de un punto? (los aviones y helicópteros no capturan)
const CAPTURERS = ['mech', 'inf', 'tank'];
function countIn(p, r) { let a = 0, b = 0; for (const e of ents) { if (!e.alive || !CAPTURERS.includes(e.kind)) continue; if (Math.hypot(e.x - p.x, e.y - p.y) < r) e.team === 'A' ? a++ : b++; } return [a, b]; }
function updateBattle(dt) {
  const o = G.objId;
  repairAtBase(dt);
  // órdenes a la escuadra
  if ((G.mode === 'battle' || G.mode === 'camp' || G.mode === 'train') && G.view === 'pilot') {
    if (pressed['1']) squadOrder('follow');
    if (pressed['2']) squadOrder('attack');
    if (pressed['3']) squadOrder('objective');
    if (pressed['4']) squadOrder('free');
    // eyección voluntaria (solo en batalla)
    if (G.mode !== 'train' && player && player.alive && KA('eject')) { G.ejectT += dt; if (G.ejectT >= 1.2) { G.ejectT = 0; msg('¡EYECCIÓN!', '#ff6a3a', 2); kill(player, null); } } else if (G.mode !== 'train') G.ejectT = 0;
  }
  // objetivos
  if (G.cap) {
    const p = world.points[0], [a, b] = countIn(p, CAP_R), atk = o === 'asalto' ? a : b, def = o === 'asalto' ? b : a;
    const rate = [0, 1 / 60, 1 / 42, 1 / 32][Math.min(atk, 3)];
    const before = G.cap.prog;
    if (atk > 0 && def === 0) G.cap.prog = Math.min(1, G.cap.prog + rate * dt);
    else if (def > 0 && atk === 0) G.cap.prog = Math.max(0, G.cap.prog - dt / 40);
    G.cap.contested = atk > 0 && def > 0; G.cap.att = atk; G.cap.def = def;
    if (Math.floor(before * 4) < Math.floor(G.cap.prog * 4) && G.cap.prog < 1) { SFX.radio(); msg('CAPTURA ' + Math.round(G.cap.prog * 100) + '%', o === 'asalto' ? '#7fe6ff' : '#ff6a3a', 1.5); }
    if (G.cap.prog >= 1) return endMission(o === 'asalto', o === 'asalto' ? 'PUNTO ALFA CAPTURADO' : 'EL ENEMIGO HA CAPTURADO ALFA');
  }
  if (G.cq) {
    world.points.forEach((p, i) => {
      const [a, b] = countIn(p, CAP_R), q = G.cq;
      if (a > 0 && b === 0) q.bar[i] = Math.min(100, q.bar[i] + 10 * Math.pow(Math.min(a, 3), 0.6) * dt);
      else if (b > 0 && a === 0) q.bar[i] = Math.max(-100, q.bar[i] - 10 * Math.pow(Math.min(b, 3), 0.6) * dt);
      const prev = q.owner[i];
      if (q.bar[i] >= 100) q.owner[i] = 'A'; else if (q.bar[i] <= -100) q.owner[i] = 'B';
      else if ((prev === 'A' && q.bar[i] < 0) || (prev === 'B' && q.bar[i] > 0)) q.owner[i] = null;
      if (prev !== q.owner[i]) { if (q.owner[i] === 'A') { SFX.capture(); msg(p.name + ' CAPTURADO', '#7fe6ff', 2); } else if (q.owner[i] === 'B') { SFX.radio(); msg('EL ENEMIGO TOMA ' + p.name, '#ff6a3a', 2); } else msg(p.name + ' NEUTRAL', '#c8d0c0', 1.5); }
    });
    G.cq.acc += dt; while (G.cq.acc >= 1) { G.cq.acc--; for (const ow of G.cq.owner) if (ow) G.cq.score[ow]++; }
    if (G.cq.score.A >= G.cq.goal) return endMission(true, 'LLEGÁIS A ' + G.cq.goal + ' PUNTOS');
    if (G.cq.score.B >= G.cq.goal) return endMission(false, 'EL ENEMIGO LLEGA A ' + G.cq.goal + ' PUNTOS');
  }
  if (o === 'escolta') {
    if (G.missionT >= G.convoyT && !G.convoyMsg) { G.convoyMsg = true; msg('EL CONVOY SE PONE EN MARCHA', '#7fe6ff', 2.2); SFX.radio(); }
    if (G.delivered >= 2) return endMission(true, 'DOS CAMIONES HAN LLEGADO A LA EXTRACCIÓN');
    if (G.lost >= 2) return endMission(false, 'SE HAN PERDIDO DOS CAMIONES');
  }
  // tiempo
  if (G.missionT >= G.timeLimit) {
    if (o === 'asalto') return endMission(false, 'SE ACABÓ EL TIEMPO');
    if (o === 'defensa') return endMission(true, 'HABÉIS RESISTIDO HASTA EL FINAL');
    if (o === 'conquista') return endMission(G.cq.score.A > G.cq.score.B, G.cq.score.A > G.cq.score.B ? 'MÁS PUNTOS AL ACABAR EL TIEMPO' : 'EL ENEMIGO TIENE MÁS PUNTOS');
    if (o === 'escolta') return endMission(false, 'EL CONVOY NO LLEGÓ A TIEMPO');
  }
  // refuerzos
  for (let i = G.respawns.length - 1; i >= 0; i--) {
    const r = G.respawns[i]; if (G.missionT < r.t) continue;
    G.respawns.splice(i, 1);
    const e = spawnUnit(r.team, r.spec, rint(0, 4), 5);
    if (r.spec.isPlayer) { msg(VEH[r.spec.chId] ? 'NUEVO ' + VEH[r.spec.chId].name + ' DESPLEGADO' : 'NUEVO MECH DESPLEGADO', '#7dff3a', 2); G.view = 'pilot'; }
    if (G.mode === 'strat' && r.team === 'A') { e.isPlayer = false; makeAI(e, { slot: r.spec.slot }); e.ai.cmd = { type: 'hold', x: e.x, y: e.y - 30 }; rejoinGroup(e); }
  }
  // sin refuerzos y sin unidades de línea (el apoyo no cuenta)
  for (const t of ['A', 'B']) {
    if (G.tickets[t] <= 0 && !ents.some(e => e.alive && e.team === t && e.spec) && !G.respawns.some(r => r.team === t))
      return endMission(t === 'B', t === 'B' ? 'EL ENEMIGO SE HA QUEDADO SIN UNIDADES' : 'OS HABÉIS QUEDADO SIN UNIDADES');
  }
}
function squadOrder(o) {
  const names = { follow: 'SEGUIDME', attack: 'ATACAD MI BLANCO', objective: G.objId === 'escolta' ? 'PROTEGED EL CONVOY' : 'AL OBJETIVO', free: 'LIBRE ACCIÓN' };
  if (o === 'attack') { const t = (G.track && G.lock) || G.hover; if (!t || !t.alive) { msg('FIJA ANTES UN BLANCO (Q)', '#ff9a3a', 1.6); SFX.deny(); return; } G.squadTarget = t; }
  if (o === 'objective' && G.objId === 'conquista') { let i = nearestPoint(player, (p, k) => G.cq.owner[k] !== 'A'); if (i < 0) i = nearestPoint(player); G.squadPoint = i; }
  G.squadOrder = o;
  for (const e of ents) if (e.ai && e.team === 'A') { e.ai.think = 0; e.ai.path = null; }
  const ally = ents.filter(e => e.alive && e.team === 'A' && !e.isPlayer && e.ai);
  SFX.radio(); msg('ORDEN: ' + names[o], '#7fe6ff', 1.8);
  if (ally.length) { const a = pick(ally); popup(a.x, a.y - 20, a.name + ': ' + pick(['¡RECIBIDO!', '¡ENTENDIDO!', '¡A LA ORDEN!', '¡VAMOS!']), '#8ac8ff'); }
}
function onKill(e, attacker) {
  if (G.mode === 'train') {
    const trainKind = (e.kind === 'target') ? (e.moving ? 'moving' : 'static') : (e.kind === 'tank' || e.kind === 'heli' || e.kind === 'mech') ? e.kind : null;
    if (trainKind) {
      G.trainQ.push({ t: G.t + 4, kind: trainKind });
      if (attacker && attacker.isPlayer) { lesson('kill'); popup(e.x, e.y - 12, (e.name || 'BLANCO') + ' DESTRUIDO', '#7dff3a'); }
    }
    return;
  }
  const mult = scoreMult();
  if (e.team === 'B' && attacker && attacker.team === 'A') {
    const pts = Math.round(e.value * mult * (attacker.isPlayer ? 1 : 0.25));
    G.score += pts; G.earn += Math.round(e.value / 5 * (attacker.isPlayer ? 1 : 0.2));
    if (attacker.isPlayer) { G.kills++; popup(e.x, e.y - 14, '+' + pts, '#ffd23a'); }
  }
  if (e.kind === 'truck') { G.lost++; msg('¡' + e.name + ' DESTRUIDO!', '#ff3a3a', 2.4, 'QUEDAN ' + G.trucks.filter(t => t.alive).length); SFX.radio(); return; }
  if (!e.spec) { if (e.team === 'B') popup(e.x, e.y - 16, e.name + ' DESTRUIDO', '#7dff3a'); return; }
  if (G.tickets[e.team] > 0) { G.tickets[e.team]--; G.respawns.push({ team: e.team, t: G.missionT + (e.isPlayer ? 8 : 10), spec: e.spec }); }
  if (e.isPlayer) {
    G.lock = null; G.track = false; setJetSound(false);
    msg(e.kind === 'mech' ? 'MECH DESTRUIDO: EYECCIÓN' : e.name + ' DESTRUIDO', '#ff3a3a', 3, G.tickets.A > 0 || G.respawns.some(r => r.spec.isPlayer) ? 'REAPARECES EN LA BASE' : 'SIN REFUERZOS');
  } else if (e.team === 'A') popup(e.x, e.y - 16, e.name + ' CAÍDO', '#ff6a3a');
  else popup(e.x, e.y - 16, 'ENEMIGO DESTRUIDO', '#7dff3a');
  if (G.squadTarget === e) { G.squadOrder = 'free'; G.squadTarget = null; }
}
function onTruckArrive(t) { G.delivered++; SFX.capture(); msg(t.name + ' EN LA EXTRACCIÓN', '#7dff3a', 2.4, G.delivered + ' DE 2'); }
function onTileCollapse() { }
function scoreMult() { return G.campaign ? 1 + 0.15 * (G.camp.sector - 1) : G.diffI === 2 ? 1.5 : 1; }
function endMission(win, reason) {
  if (G.state !== 'play') return;
  const bonus = win ? Math.round(500 * scoreMult()) : 0; G.score += bonus;
  // créditos para la armería
  G.earn += win ? 150 + (G.campaign ? 50 * G.camp.sector : 0) : 40;
  addCredits(G.earn);
  const key = 'rec_' + (G.campaign ? 'camp' : G.mode) + '_' + G.objId, rec = store.get(key, 0), newRec = !G.campaign && G.score > rec;
  if (newRec) store.set(key, G.score);
  const alliedLosses = G.respawns.filter(r => r.team === 'A').length + ents.filter(e => !e.alive && e.team === 'A' && e.spec && !e.isPlayer).length;
  const enemyLosses = G.respawns.filter(r => r.team === 'B').length + ents.filter(e => !e.alive && e.team === 'B' && (e.spec || e.support)).length;
  G.result = { win, reason, score: G.score, kills: G.kills, time: G.missionT, bonus, newRec, rec: Math.max(rec, G.score), earn: G.earn,
    dmgDealt: Math.round(G.dmgDealt || 0), dmgTaken: Math.round(G.dmgTaken || 0), alliedLosses, enemyLosses };
  if (G.campaign) campaignResult(win);
  G.state = 'result'; G.resultT = 0; setJetSound(false);
  if (win) SFX.win(); else SFX.lose();
}

// ---------- actualización de la misión ----------
function updateMission(dt) {
  pathBudget = 3;
  if (PA('minimap') && G.mode !== 'train') { OPTS.mini = !OPTS.mini; saveOpts(); }
  if (pressed.z) { G.mapZoom = ((G.mapZoom || 1) % 3) + 1; msg('MAPA ZOOM x' + G.mapZoom, '#7fe6ff', 0.8); SFX.sw(); }
  if (PA('thermal') && G.view === 'pilot') { G.thermal = !G.thermal; SFX.sw(); lesson('thermal'); }
  if (PA('palette')) { PALI = (PALI + 1) % PALETTES.length; store.set('pal', PALI); msg('PALETA CRT: ' + PALETTES[PALI][0], '#c8d0c0', 1.2); }
  if (mouse.wheel && G.view === 'pilot') { setZoom(clamp(ZI + Math.sign(mouse.wheel), 0, ZOOMS.length - 1)); }
  if ((pressed['+'] || pressed['=']) && G.view === 'pilot') setZoom(Math.max(0, ZI - 1));
  if (pressed['-'] && G.view === 'pilot') setZoom(Math.min(ZOOMS.length - 1, ZI + 1));
  {
    G.missionT += dt;
    for (const e of ents) {
      if (!e.alive) continue;
      for (const w of e.weapons) w.cd -= dt;
      e.flash -= dt;
      if (e === player && G.view === 'pilot') updatePlayer(dt);
      else if (e.kind === 'truck') updateTruck(e, dt);
      else if (e.kind === 'target') updateTarget(e, dt);
      else if (e.kind === 'heli') updateHeli(e, dt);
      else if (e.kind === 'plane') updatePlane(e, dt);
      else if (e.ai) updateAI(e, dt);
      else driveMech(e, dt, null);
      updateHeat(e, dt);
      if (e.kind !== 'target' && e.kind !== 'turret') damageSmoke(e, dt);
      if (e.visA && G.t - e.visA < VIS_GRACE) e.lastKnown = { x: e.x, y: e.y, t: G.t };
    }
    if (!player || !player.alive || G.view !== 'pilot') setJetSound(false);
    separate(); updateProjs(dt); updateVisibility(dt); updateFx(dt); updateLanes(dt);
    for (let i = smokes.length - 1; i >= 0; i--) { const s = smokes[i]; s.life -= dt; s.r = Math.min(s.maxR, s.r + dt * 8); if (s.life <= 0) smokes.splice(i, 1); }
    if (G.smokeCd > 0) G.smokeCd = Math.max(0, G.smokeCd - dt);
    if (G.hitFlash > 0) G.hitFlash = Math.max(0, G.hitFlash - dt);
    if (G.hitPartT > 0) G.hitPartT = Math.max(0, G.hitPartT - dt);
    if (G.mode === 'train') updateTraining(dt); else { updateBattle(dt); updateSupport(dt); }
    let n = 0; if (player && player.alive) for (const e of ents) if (e.alive && e.team !== 'A' && e.kind === 'mech' && Math.hypot(e.x - player.x, e.y - player.y) < 260) n++;
    G.inten += (clamp(n / 4, 0, 1) - G.inten) * Math.min(1, dt * 1.5);
  }
  if (G.view === 'pilot') updateCamera(dt); else updateMapCamera(dt);
}
