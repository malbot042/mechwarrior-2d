'use strict';
// =====================================================================
//  Entidades: mechs, tanques, camiones y dianas. Movimiento, salto,
//  calor, torso, armas, proyectiles, daño por secciones y efectos
// =====================================================================
const G = {
  state: 'menu', mode: 'train', t: 0, frame: 0, cam: { x: 0, y: 0 }, shake: 0, hurt: 0, kx: 0, ky: 0,
  msg: '', msgSub: '', msgC: '#ffd23a', msgT: 0, inten: 0, thermal: false, track: false, target: null, keyAim: -Math.PI / 2,
  diffI: 1, mapI: 0, timeI: 0, objI: 0, score: 0, kills: 0, menuSel: 0,
};
let ents = [], projs = [], beams = [], parts = [], flashes = [], popups = [], wrecks = [], pods = [], pickups = [], smokes = [];
let player = null;
let EID = 0;

function msg(s, c = '#ffd23a', t = 2.4, sub = '') { G.msg = s; G.msgC = c; G.msgT = t; G.msgSub = sub; }
function popup(x, y, txt, c) { popups.push({ x, y, txt, c, life: 1.2 }); }

function makeMech(chId, cfg, team, x, y, o = {}) {
  const ch = chassisById(chId), st = stats(ch, cfg);
  const e = {
    kind: 'mech', id: ++EID, team, ch, cfg, x, y, z: 0, vz: 0, vx: 0, vy: 0, r: 9 * ch.scale,
    h: o.h != null ? o.h : (team === 'A' ? -Math.PI / 2 : Math.PI / 2), ta: 0, spd: 0, maxSpd: ch.maxSpeed * SPD, turn: ch.turnRate, torso: ch.torso,
    armor: {}, maxArmor: {}, heat: 0, dissip: st.dissip, shutdown: 0, alive: true,
    weapons: [], jump: ch.jump, fuel: 1, jet: false, air: false, landT: 9, phase: 0, flash: 0, step: 0,
    name: o.name || ch.name, isPlayer: false, ai: null, value: ch.tons * 10, sid: o.sid, seenT: -9, intelT: -9, lastHitT: -9,
    inWater: false, inTrees: false, skill: o.skill != null ? o.skill : 0.55, maxRange: st.maxRange * PXM, coolT: 0,
  };
  for (const k in ch.armor) e.armor[k] = e.maxArmor[k] = Math.round(ch.armor[k] * ARMOR_MUL);
  e.ta = e.h;
  for (const m of MOUNTS) { const s = cfg[m]; if (s && s.w) e.weapons.push({ key: s.w, def: WEAPONS[s.w], mount: m, g: s.g, cd: rand(0, 0.4) }); }
  return e;
}
// infantería, tanques, helicópteros y aviones: mismas reglas para la IA y para el jugador
function makeVehicle(kind, team, x, y, o = {}) {
  const v = VEH[kind], h = o.h != null ? o.h : (team === 'A' ? -Math.PI / 2 : Math.PI / 2);
  const e = { kind, id: ++EID, team, x, y, z: v.z, vz: 0, vx: 0, vy: 0, r: v.r, h, ta: h, spd: kind === 'plane' ? v.minSpd : 0, maxSpd: v.maxSpd, minSpd: v.minSpd || 0, turn: v.turn, torso: v.torso,
    hp: v.hp, maxHp: v.hp, heat: 0, dissip: 99, shutdown: 0, alive: true, weapons: [], jump: 0, fuel: 0, jet: false, air: !!v.fly, fly: !!v.fly, landT: 9, phase: rand(0, 6), flash: 0,
    name: o.name || v.name, isPlayer: false, ai: null, value: v.value, sid: o.sid, seenT: -9, intelT: -9, lastHitT: -9, skill: o.skill != null ? o.skill : 0.45, orbit: pick([-1, 1]), thr: 0.6 };
  for (const [k, g] of v.weapons) { const d = WEAPONS[k]; e.weapons.push({ key: k, def: d, mount: 'T', g, cd: rand(0.3, 1.2) }); }
  e.maxRange = Math.max(...e.weapons.map(w => w.def.range)) * PXM;
  return e;
}
function makeUnit(chId, cfg, team, x, y, o = {}) { return VEH[chId] ? makeVehicle(chId, team, x, y, o) : makeMech(chId, cfg, team, x, y, o); }
function makeTank(team, x, y, o = {}) { return makeVehicle('tank', team, x, y, o); }
function makeTruck(team, x, y, i) {
  return { kind: 'truck', id: ++EID, team, x, y, z: 0, vz: 0, vx: 0, vy: 0, r: 7, h: -Math.PI / 2, ta: -Math.PI / 2, spd: 0, maxSpd: 22, turn: 1.6, torso: 0,
    hp: 450, maxHp: 450, heat: 0, dissip: 99, shutdown: 0, alive: true, weapons: [], jump: 0, fuel: 0, jet: false, air: false, landT: 9, phase: 0, flash: 0,
    name: 'CAMIÓN ' + (i + 1), idx: i, ai: null, value: 0, seenT: -9, intelT: -9, lastHitT: -9, wp: 1, done: false };
}
function makeTurret(team, x, y) {
  return { kind: 'turret', id: ++EID, team, x, y, z: 0, vz: 0, vx: 0, vy: 0, r: 8, h: Math.PI / 2, ta: Math.PI / 2, spd: 0, maxSpd: 0, turn: 0, torso: 2.2,
    hp: 130, maxHp: 130, heat: 0, dissip: 99, shutdown: 0, alive: true, weapons: [{ key: 'cannon', def: WEAPONS.cannon, mount: 'T', g: 0, cd: rand(0.5, 1.5) }, { key: 'tmg', def: WEAPONS.tmg, mount: 'T', g: 0, cd: 0 }],
    jump: 0, fuel: 0, jet: false, air: false, landT: 9, phase: 0, flash: 0, name: 'TORRETA', ai: null, value: 70, seenT: -9, intelT: -9, lastHitT: -9, skill: 0.5, maxRange: 140 };
}
function makeHeli(team, x, y) { return makeVehicle('heli', team, x, y); }
function makeTarget(x, y, o = {}) {
  return { kind: 'target', id: ++EID, team: 'B', x, y, z: 0, vz: 0, vx: 0, vy: 0, r: 6, h: 0, ta: 0, spd: 0, maxSpd: o.moving ? 30 : 0, turn: 3, torso: 3,
    hp: 30, maxHp: 30, heat: 0, dissip: 99, shutdown: 0, alive: true, weapons: [{ key: 'tlaser', def: WEAPONS.tlaser, mount: 'T', g: 0, cd: rand(1, 2) }],
    jump: 0, fuel: 0, jet: false, air: false, landT: 9, phase: rand(0, 6), flash: 0, name: o.moving ? 'DIANA MOVIL' : 'DIANA', ai: null, value: 0, seenT: -9, intelT: -9, lastHitT: -9,
    moving: !!o.moving, ox: x, oy: y, mdir: o.mdir || 0, skill: 0.35, maxRange: 90 };
}
const isMech = e => e && e.kind === 'mech';
const mountOk = (e, w) => e.kind !== 'mech' || w.mount === 'T' || e.armor[w.mount] > 0;
const enemyOf = (a, b) => a.team !== b.team;
function armorFrac(u) { let a = 0, m = 0; for (const s of SECTIONS) { a += u.armor[s]; m += u.maxArmor[s]; } return Math.min(u.armor.CT / u.maxArmor.CT, u.armor.LEGS / u.maxArmor.LEGS, a / m * 1.2); }
const hpFrac = u => u.kind === 'mech' ? armorFrac(u) : u.hp / u.maxHp;

// boca del arma (montura respecto al torso)
const MOUNT_OFF = { LA: [0.5, -0.98], LT: [0.25, -0.56], RT: [0.25, 0.56], RA: [0.5, 0.98], T: [0.9, 0] };
function muzzle(e, w) {
  const o = MOUNT_OFF[w.mount] || MOUNT_OFF.T, c = Math.cos(e.ta), s = Math.sin(e.ta), f = o[0] * e.r, l = o[1] * e.r;
  return { x: e.x + c * f - s * l, y: e.y + s * f + c * l };
}

// ---------- movimiento ----------
function driveMech(e, dt, want, mag = 1) {
  if (e.fly) return;   // helicópteros y aviones: flyHeli / flyPlane
  const powered = e.shutdown <= 0, gh = groundH(e.x, e.y), inf = e.kind === 'inf';
  e.air = e.z > gh + 0.05 || e.vz > 0;
  if (!e.air && (e.kind === 'mech' || inf)) {
    // movimiento directo: el mech (o la escuadra) va hacia donde se pide; la inercia depende del tonelaje
    const legF = inf ? 1 : 0.45 + 0.55 * clamp(e.armor.LEGS / e.maxArmor.LEGS, 0, 1);
    const vmax = e.maxSpd * legF * (e.inWater ? (inf ? 0.4 : 0.6) : 1) * (e.inTrees ? (inf ? 1 : 0.85) : 1);
    let tvx = 0, tvy = 0;
    const moving = want != null && powered && mag > 0.05;
    if (moving) { tvx = Math.cos(want) * vmax * clamp(mag, 0, 1); tvy = Math.sin(want) * vmax * clamp(mag, 0, 1); }
    const acc = (moving ? 4.5 : 7) * e.maxSpd * (55 / ((inf ? 10 : e.ch.tons) + 20)) * dt;
    const dx = tvx - e.vx, dy = tvy - e.vy, dl = Math.hypot(dx, dy);
    if (dl <= acc || dl < 1e-6) { e.vx = tvx; e.vy = tvy; } else { e.vx += dx / dl * acc; e.vy += dy / dl * acc; }
    e.spd = Math.hypot(e.vx, e.vy);
    // piernas: miran hacia el movimiento, o caminan de espaldas si el torso apunta hacia atrás
    let face = null, rate = e.turn * 4;
    if (e.spd > 4) { face = Math.atan2(e.vy, e.vx); if (Math.abs(wrap(face - e.ta)) > 1.75) face = wrap(face + Math.PI); }
    else if (want != null && powered) { face = want; rate = e.turn * 2; }   // girar en el sitio
    if (face != null) e.h += clamp(wrap(face - e.h), -rate * dt, rate * dt);
  } else if (!e.air) {
    let thr = 0;
    if (want != null && powered) {
      // los tanques van marcha atrás si se pide la dirección contraria a la que miran
      let err = wrap(want - e.h); const rev = e.kind === 'tank' && Math.abs(err) > 2.1;
      if (rev) err = wrap(want + Math.PI - e.h);
      const tr = e.turn * 1.8 * dt;
      e.h += clamp(err, -tr, tr);
      thr = mag > 0.05 ? (Math.abs(err) < 1.3 ? Math.max(0.25, Math.cos(err)) : 0.1) * clamp(mag, 0, 1) * (rev ? -0.55 : 1) : 0;
    }
    const legF = e.kind === 'mech' ? 0.45 + 0.55 * clamp(e.armor.LEGS / e.maxArmor.LEGS, 0, 1) : 1;
    const tgt = thr * e.maxSpd * legF * (e.inWater ? 0.6 : 1) * (e.inTrees ? 0.85 : 1);
    e.spd = approach(e.spd, tgt, (Math.abs(tgt) > Math.abs(e.spd) ? e.maxSpd * 1.4 : e.maxSpd * 3) * dt);
    e.vx = Math.cos(e.h) * e.spd; e.vy = Math.sin(e.h) * e.spd;
  }
  const jetOn = e.kind === 'mech' && e.jet && e.fuel > 0 && powered && e.jump > 0;
  if (jetOn) {
    if (!e.air) {
      e.vz = 8; // despegue más decidido para salvar obstáculos
      const imp = e.maxSpd * 0.85, ia = e.spd > 4 ? Math.atan2(e.vy, e.vx) : e.h;
      e.vx += Math.cos(ia) * imp; e.vy += Math.sin(ia) * imp;
      e.air = true; e.landT = 0;
    }
    e.vz = Math.min(18, e.vz + (34 + 12 * e.jump - GRAV) * dt);
    // impulso horizontal sostenido en salto (escape/avance), controlable con WASD
    const ia = want != null ? want : (e.spd > 2 ? Math.atan2(e.vy, e.vx) : e.h);
    const boost = e.maxSpd * (want != null ? 1.05 : 0.85);
    e.vx = approach(e.vx, Math.cos(ia) * boost, 22 * dt);
    e.vy = approach(e.vy, Math.sin(ia) * boost, 22 * dt);
    e.fuel = Math.max(0, e.fuel - dt / ((1.4 + 0.8 * e.jump) * (e.fuelMul || 1))); e.heat += 12 * dt; e.landT = 0;
    if (Math.random() < dt * 40) for (const s of [-1, 1]) { const bx = e.x - Math.cos(e.ta) * e.r * 0.5 - Math.sin(e.ta) * s * e.r * 0.4, by = e.y - Math.sin(e.ta) * e.r * 0.5 + Math.cos(e.ta) * s * e.r * 0.4; parts.push({ x: bx, y: by, vx: rand(-10, 10), vy: rand(-10, 10), life: rand(0.2, 0.4), max: 0.4, c: pick(['#fff3b0', '#ffc040', '#ff7a20']), sz: 2, drag: 3, glow: true, z: e.z }); }
  }
  e.jetVis = jetOn;
  if (e.air) {
    if (!jetOn) e.vz -= GRAV * dt;
    e.z += e.vz * dt;
    const g2 = groundH(e.x, e.y);
    if (e.z <= g2) {
      const v = e.vz; e.z = g2; e.vz = 0; e.air = false; e.vx *= 0.5; e.vy *= 0.5; e.spd = Math.hypot(e.vx, e.vy);
      if (v < -6) { SFX.land(vol(e.x, e.y) * clamp(-v / 25, 0.3, 1)); dust(e.x, e.y, 14, e.r); if (e.isPlayer) G.shake = Math.max(G.shake, clamp(-v / 6, 1, 6)); }
      if (v < -26 && e.kind === 'mech') { applyDamage(e, (-v - 26) * 1.5, e.x, e.y + 5, null, 'LEGS'); if (e.isPlayer) msg('¡ATERRIZAJE BRUSCO!', '#ff6a3a', 1.6); }
    }
  } else if (e.z > gh) e.z = gh;
  if (!e.air) e.z = gh;
  e.landT += dt; if (!e.air && e.landT > 0.8) e.fuel = Math.min(1, e.fuel + 0.45 * dt);
  const r = moveCircle(e, e.vx * dt, e.vy * dt);
  e.blocked = r.hx || r.hy;
  if (e.air) {
    // en el aire mantiene impulso para poder saltar por encima de edificios/obstáculos
    if (r.hx) e.vx *= 0.75;
    if (r.hy) e.vy *= 0.75;
  } else if (e.kind === 'mech') {
    // en suelo desliza por paredes, pero si está activando salto no mata el avance
    if (r.hx) e.vx = jetOn ? e.vx * 0.85 : 0;
    if (r.hy) e.vy = jetOn ? e.vy * 0.85 : 0;
    e.spd = Math.hypot(e.vx, e.vy);
  } else if (e.blocked) e.spd *= 0.6;
  const tt = tAt(e.x, e.y); const wasWater = e.inWater;
  e.inWater = tt === T_WA && e.z < 1; e.inTrees = tt === T_TR;
  if (e.inWater && !wasWater) { SFX.splash(vol(e.x, e.y)); splash(e.x, e.y, 10); }
  // derriba árboles al pasar
  if (e.z < 9 && e.kind !== 'target') { const s = e.r * 0.6, x0 = Math.floor((e.x - s) / TS), x1 = Math.floor((e.x + s) / TS), y0 = Math.floor((e.y - s) / TS), y1 = Math.floor((e.y + s) / TS); for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (tget(tx, ty) === T_TR && Math.hypot(tx * TS + 8 - e.x, ty * TS + 8 - e.y) < e.r + 2) knockTree(tx, ty); }
  // pasos
  if (!e.air && e.spd > 2) {
    const ph0 = e.phase; e.phase += e.spd * dt * 0.11 / Math.max(0.6, e.r / 9);
    if (Math.floor(ph0 / Math.PI) !== Math.floor(e.phase / Math.PI)) {
      if (e.kind === 'mech') { const v = vol(e.x, e.y) * (0.35 + e.ch.tons / 120); SFX.step(v * (e.isPlayer ? 1 : 0.6)); if (e.isPlayer) G.shake = Math.max(G.shake, e.ch.tons / 60); }
      footprint(e, Math.floor(e.phase / Math.PI) % 2 ? 1 : -1);
      if (e.inWater) splash(e.x, e.y, 4);
    }
  }
}
function footprint(e, side) {
  if (e.z > 0.5 || !world) return;
  const d = world.dctx, c = Math.cos(e.h), s = Math.sin(e.h), l = side * e.r * 0.45, x = e.x - s * l, y = e.y + c * l, k = e.kind === 'mech' ? e.r * 0.28 : 2;
  d.fillStyle = e.inWater ? 'rgba(200,230,255,0.08)' : 'rgba(0,0,0,0.13)'; d.fillRect(x - k, y - k, k * 2, k * 2);
}
function aimTorso(e, dt, ang) {
  if (e.shutdown > 0) return;
  e.ta += clamp(wrap(ang - e.ta), -e.torso * dt, e.torso * dt);
  const lim = e.kind === 'mech' ? TORSO_LIMIT : Math.PI * 2, rel = wrap(e.ta - e.h);
  if (Math.abs(rel) > lim) e.ta = e.h + Math.sign(rel) * lim;
}
// ---------- vuelo ----------
const mapW = () => world.w * TS, mapH = () => world.h * TS;
// helicóptero: velocidad deseada (tvx, tvy) con inercia; el morro mira a 'face'
function flyHeli(e, dt, tvx, tvy, face) {
  const k = Math.min(1, dt * 1.6); e.vx += (tvx - e.vx) * k; e.vy += (tvy - e.vy) * k;
  e.x = clamp(e.x + e.vx * dt, 8, mapW() - 8); e.y = clamp(e.y + e.vy * dt, 8, mapH() - 8);
  e.spd = Math.hypot(e.vx, e.vy);
  const f = face != null ? face : e.spd > 5 ? Math.atan2(e.vy, e.vx) : null;
  if (f != null) e.h += clamp(wrap(f - e.h), -e.turn * dt, e.turn * dt);
  e.phase += dt * 30; e.inTrees = false; e.inWater = false; e.z = VEH.heli.z;
}
// avión: siempre avanza; gira hacia 'want' y acelera según 'thr' (0 = mínima, 1 = máxima)
function flyPlane(e, dt, want, thr) {
  const M = 50, W2 = mapW(), H2 = mapH();
  // en el borde del mapa da media vuelta (durante 1,5 s no obedece al piloto)
  if (e.x < M || e.x > W2 - M || e.y < M || e.y > H2 - M) { if (!(e.edgeT > 0)) { e.edgeT = 1.5; if (e.isPlayer) msg('LIMITE DEL AREA', '#ffd23a', 1); } }
  if (e.edgeT > 0) { e.edgeT -= dt; want = Math.atan2(H2 / 2 - e.y, W2 / 2 - e.x); }
  const err = want != null ? wrap(want - e.h) : 0, tr = e.turn * dt;
  e.h += clamp(err, -tr, tr); e.bank = approach(e.bank || 0, clamp(err * 2, -1, 1), dt * 4);
  e.thr = clamp(thr, 0, 1);
  e.spd = approach(e.spd, lerp(e.minSpd, e.maxSpd, e.thr), 70 * dt);
  e.vx = Math.cos(e.h) * e.spd; e.vy = Math.sin(e.h) * e.spd;
  e.x = clamp(e.x + e.vx * dt, 4, W2 - 4); e.y = clamp(e.y + e.vy * dt, 4, H2 - 4);
  e.ta = e.h; e.phase += dt * 20; e.inTrees = false; e.inWater = false; e.z = VEH.plane.z;
  if (Math.random() < dt * 30) parts.push({ x: e.x - Math.cos(e.h) * 9, y: e.y - Math.sin(e.h) * 9 - 10, vx: 0, vy: 0, life: 0.35, max: 0.35, c: '#c8c8c0', sz: 1, drag: 1, fade: true, smoke: true });
}
function updateHeat(e, dt) {
  if (e.kind !== 'mech') return;
  if (e.coolT > 0) e.coolT -= dt;
  e.heat = Math.max(0, e.heat - e.dissip * dt * (e.coolT > 0 ? 2 : 1) * (e.shutdown > 0 ? 2.5 : 1) * (e.spd > e.maxSpd * 0.7 ? 0.8 : 1) * (e.inWater ? 1.7 : 1));
  if (e.shutdown > 0) { e.shutdown -= dt; if (e.shutdown <= 0 && e.isPlayer) { SFX.powerup(); msg('REACTOR EN LÍNEA', '#7dff3a', 2); } }
  else if (e.heat >= 100) { e.shutdown = 4; e.jet = false; if (e.isPlayer) { SFX.shutdown(); msg('¡APAGADO POR SOBRECALENTAMIENTO!', '#ff3a3a', 4); } }
  if (e.isPlayer && e.heat > 85 && e.shutdown <= 0 && (G.frame % 40) === 0) SFX.alarm();
}

// ---------- armas ----------
function fireWeapon(e, w, tgt, ax, ay, spread = 0) {
  const d = w.def, m = muzzle(e, w), rng = d.range * PXM, alt = e.fly ? 12 : e.z + 7;
  const tx = tgt ? tgt.x : ax, ty = tgt ? tgt.y : ay;
  if (d.type === 'bomb') {
    // cae desde el avión conservando parte de su velocidad
    w.cd = d.cd; projs.push({ type: 'bomb', x: e.x, y: e.y, vx: e.vx * 0.75, vy: e.vy * 0.75, fall: 0.55, life: 9, dmg: d.dmg, splash: d.splash, team: e.team, owner: e, alt: 30 });
    SFX.missile(vol(e.x, e.y) * 0.5); return;
  }
  spread = Math.max(spread, d.spread || 0);
  const a = Math.atan2(ty - m.y, tx - m.x) + (spread ? rand(-spread, spread) : 0), c = Math.cos(a), s = Math.sin(a);
  w.cd = d.cd * (e.kind === 'target' ? 1.5 : 1); e.heat += d.heat;
  const v = vol(m.x, m.y) * (e.isPlayer ? 1 : 0.7);
  flashes.push({ x: m.x, y: m.y, r: d.snd === 'mg' ? 14 : 26, life: 0.08, max: 0.08, c: d.glow || 'y' });
  if (e.isPlayer) { const k = d.snd === 'mg' ? 0.4 : d.type === 'shell' ? 1 + d.size : 1.5; G.kx -= c * k; G.ky -= s * k; if (d.snd === 'ac') G.shake = Math.max(G.shake, d.size); }
  if (d.snd === 'mg') {
    const sp = d.speed * PSPD;
    projs.push({ type: 'shell', x: m.x, y: m.y, vx: c * sp, vy: s * sp, life: rng / sp, dmg: d.dmg, team: e.team, owner: e, alt, col: d.color, glow: d.glow, size: 1, mg: true });
    SFX.mg(v);
    if (Math.random() < 0.5) parts.push({ x: m.x, y: m.y, vx: -s * rand(20, 50), vy: c * rand(20, 50), life: 0.4, max: 0.4, c: '#d4a017', sz: 1, drag: 5 });
    return;
  }
  if (d.type === 'beam') {
    const hit = traceBeam(e, m.x, m.y, a, rng, alt, d.dmg);
    beams.push({ x0: m.x, y0: m.y, x1: hit.x, y1: hit.y, col: d.color, w: d.width, glow: d.glow, life: 0.16, max: 0.16 });
    if (w.key === 'laserL') SFX.laserL(v); else SFX.laser(v);
  } else if (d.type === 'bolt' || d.type === 'shell') {
    const sp = d.speed * PSPD;
    projs.push({ type: d.type, x: m.x, y: m.y, vx: c * sp, vy: s * sp, life: rng / sp, dmg: d.dmg, team: e.team, owner: e, alt, col: d.color, glow: d.glow, size: d.size || 1, splash: d.splash || 0 });
    if (d.type === 'bolt') SFX.ppc(v); else { SFX.ac(v); if (e.kind === 'mech' && !e.air) { e.vx -= c * d.size * 9; e.vy -= s * d.size * 9; } parts.push({ x: e.x, y: e.y, vx: -s * rand(25, 45), vy: c * rand(25, 45), life: 0.6, max: 0.6, c: '#c8a040', sz: 2, drag: 5 }); for (let i = 0; i < 4; i++) parts.push({ x: m.x, y: m.y, vx: c * rand(20, 60) + rand(-15, 15), vy: s * rand(20, 60) + rand(-15, 15), life: 0.4, max: 0.4, c: '#8a8a80', sz: 2, drag: 3, fade: true, smoke: true }); }
  } else if (d.type === 'missile') {
    const sp = d.speed * PSPD, dl = Math.hypot(tx - m.x, ty - m.y);
    for (let i = 0; i < d.count; i++) {
      const aa = a + (d.guided ? rand(-0.55, 0.55) : rand(-0.09, 0.09));
      projs.push({ type: 'missile', delay: i * 0.07, x: m.x + rand(-2, 2), y: m.y + rand(-2, 2), a: aa, sp: sp * (d.guided ? 0.7 : 1), spMax: sp, life: (d.guided ? rng * 1.35 : rng) / sp + i * 0.07, dmg: d.dmg, team: e.team, owner: e,
        alt: d.guided ? 9 : alt, lrm: d.guided, splash: d.splash || 0, homing: d.guided && tgt ? tgt : null, tx: d.guided ? m.x + Math.cos(a) * Math.min(dl, rng) : null, ty: d.guided ? m.y + Math.sin(a) * Math.min(dl, rng) : null, t: 0 });
    }
    SFX.missile(v);
  }
}
function traceBeam(e, x, y, a, len, alt, dmg) {
  const c = Math.cos(a), s = Math.sin(a), n = Math.ceil(len / 3);
  for (let i = 1; i <= n; i++) {
    const px = x + c * i * 3, py = y + s * i * 3, tx = Math.floor(px / TS), ty = Math.floor(py / TS);
    if (!inMap(tx, ty)) return { x: px, y: py };
    const j = ty * world.w + tx, v = world.t[j];
    if ((v === T_B || v === T_R) && world.ht[j] > alt) { if (v === T_B) damageTile(tx, ty, dmg); sparks(px, py, 4, '#ffe0a0'); return { x: px, y: py }; }
    for (const o of ents) {
      if (!o.alive || o === e || o.team === e.team) continue;
      if (Math.abs(o.x - px) > o.r || Math.abs(o.y - py) > o.r) continue;
      if (Math.hypot(o.x - px, o.y - py) < o.r * 0.95 && (o.fly || Math.abs((o.z || 0) - (e.z || 0)) < 16)) { applyDamage(o, dmg, x, y, e); sparks(px, py, 5, '#fff3b0'); return { x: px, y: py }; }
    }
  }
  return { x: x + c * len, y: y + s * len };
}
function updateProjs(dt) {
  for (const p of projs) {
    if (p.delay > 0) { p.delay -= dt; continue; }
    p.life -= dt; p.t = (p.t || 0) + dt;
    if (p.type === 'bomb') {
      p.fall -= dt; p.alt = Math.max(0, 30 * p.fall / 0.55); p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.fall <= 0) { p.dead = true; impact(p, true); }
      continue;
    }
    if (p.type === 'missile') {
      p.sp = Math.min(p.spMax, p.sp + p.spMax * dt * 1.5);
      let goal = null;
      if (p.homing && p.homing.alive) goal = p.homing; else if (p.lrm && p.tx != null) goal = { x: p.tx, y: p.ty };
      if (goal) { const da = wrap(Math.atan2(goal.y - p.y, goal.x - p.x) - p.a); p.a += clamp(da, -3.2 * dt, 3.2 * dt); }
      p.vx = Math.cos(p.a) * p.sp; p.vy = Math.sin(p.a) * p.sp;
      if (p.lrm) { const dg = goal ? Math.hypot(goal.x - p.x, goal.y - p.y) : 99; p.alt = dg < 26 ? Math.max(4, dg * 1.2) : Math.min(42, p.alt + 60 * dt); if (!p.homing && dg < 6) p.life = 0; }
      if (Math.random() < dt * 50) parts.push({ x: p.x, y: p.y, vx: rand(-6, 6), vy: rand(-6, 6), life: rand(0.3, 0.6), max: 0.6, c: pick(['#9a9a90', '#7a7a72', '#b0b0a8']), sz: 2, drag: 2, fade: true, smoke: true });
    }
    let dead = false;
    for (let k = 0; k < 3 && !dead; k++) {
      p.x += p.vx * dt / 3; p.y += p.vy * dt / 3;
      const tx = Math.floor(p.x / TS), ty = Math.floor(p.y / TS);
      if (!inMap(tx, ty)) { dead = true; break; }
      const j = ty * world.w + tx, v = world.t[j];
      if ((v === T_B || v === T_R) && world.ht[j] > p.alt) { if (v === T_B) damageTile(tx, ty, p.dmg); impact(p); dead = true; break; }
      for (const o of ents) {
        if (!o.alive || o.team === p.team) continue;
        if (Math.abs(o.x - p.x) > o.r + 2 || Math.abs(o.y - p.y) > o.r + 2) continue;
        if (Math.hypot(o.x - p.x, o.y - p.y) < o.r + 1 && (o.fly || (p.alt < (o.z || 0) + 18 && p.alt > (o.z || 0) - 6))) { applyDamage(o, p.dmg, p.x - p.vx * 0.1, p.y - p.vy * 0.1, p.owner); impact(p, false, o); dead = true; break; }
      }
    }
    if (!dead && p.life <= 0) { dead = true; if (p.type === 'missile') impact(p, true); }
    if (dead) p.dead = true;
  }
  projs = projs.filter(p => !p.dead);
  for (const b of beams) b.life -= dt; beams = beams.filter(b => b.life > 0);
}
function impact(p, ground, hitEnt) {
  const v = vol(p.x, p.y);
  if (p.type === 'bomb') {
    SFX.boom(v * 0.8); explodeFx(p.x, p.y, 14); splashDamage(p.x, p.y, p.splash, p.dmg, p.owner); decalScorch(p.x, p.y, 10); G.shake = Math.max(G.shake, 4 * v);
    const tx = Math.floor(p.x / TS), ty = Math.floor(p.y / TS); for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (tget(tx + ox, ty + oy) === T_B) damageTile(tx + ox, ty + oy, p.dmg * 0.5);
    return;
  }
  if (p.type === 'missile') { SFX.small(v * 0.6); explodeFx(p.x, p.y, 8); if (p.splash) splashDamage(p.x, p.y, p.splash, p.dmg * 0.4, p.owner, hitEnt); else if (ground && p.lrm) splashDamage(p.x, p.y, 10, p.dmg * 0.5, p.owner); if (!hitEnt) decalScorch(p.x, p.y, 5); }
  else if (p.type === 'bolt') { sparks(p.x, p.y, 10, '#9ae0ff'); flashes.push({ x: p.x, y: p.y, r: 40, life: 0.15, max: 0.15, c: 'b' }); SFX.hit(v); }
  else if (p.mg) { sparks(p.x, p.y, 2, '#ffe9a0'); if (Math.random() < 0.3) SFX.hit(v * 0.5); }
  else if (p.size >= 2) { SFX.small(v * 0.8); explodeFx(p.x, p.y, 4 + p.size * 2); if (p.splash) splashDamage(p.x, p.y, p.splash, p.dmg * 0.4, p.owner, hitEnt); if (!hitEnt) decalScorch(p.x, p.y, 3 + p.size); }
  else { sparks(p.x, p.y, 6, '#ffe9a0'); flashes.push({ x: p.x, y: p.y, r: 24, life: 0.1, max: 0.1, c: 'y' }); SFX.hit(v); }
}
function splashDamage(x, y, r, dmg, owner, skip) {
  for (const o of ents) { if (!o.alive || o === skip || o.fly || (owner && o.team === owner.team)) continue; const d = Math.hypot(o.x - x, o.y - y); if (d < r + o.r) applyDamage(o, dmg * (1 - d / (r + o.r) * 0.5), x, y, owner); }
  const tx = Math.floor(x / TS), ty = Math.floor(y / TS); if (tget(tx, ty) === T_TR) knockTree(tx, ty);
}

// ---------- daño ----------
function applyDamage(e, amt, sx, sy, attacker, forceSec) {
  if (!e.alive || amt <= 0) return;
  if (attacker && attacker.team === 'B' && e.team === 'A') amt *= G.enemyDmg || 1;
  e.flash = 0.08; e.lastHitT = G.t; e.lastAttacker = attacker;
  if (attacker && attacker.isPlayer && e.team !== attacker.team) { G.hitMark = Math.max(G.hitMark || 0, 0.12); G.dmgDealt = (G.dmgDealt || 0) + amt; }
  if (e.ai && attacker && attacker.alive && attacker.team !== e.team) e.ai.hitBy = attacker;
  if (e.isPlayer) {
    G.hurt = Math.min(0.35, G.hurt + amt * 0.02);
    G.shake = Math.max(G.shake, Math.min(6, 1 + amt * 0.3));
    G.hitDir = Math.atan2(sy - e.y, sx - e.x); // dirección desde donde llega el impacto
    G.hitFlash = 0.35;
    G.hitAmt = amt;
    G.dmgTaken = (G.dmgTaken || 0) + amt;
    SFX.armor();
  }
  if (e.kind === 'mech') {
    let sec = forceSec;
    if (!sec) {
      const rel = wrap(Math.atan2(sy - e.y, sx - e.x) - e.ta), r = Math.random();
      if (Math.abs(rel) < 0.7 || Math.abs(rel) > 2.5) sec = r < 0.34 ? 'CT' : r < 0.5 ? 'LT' : r < 0.66 ? 'RT' : r < 0.76 ? 'LA' : r < 0.86 ? 'RA' : 'LEGS';
      else if (rel < 0) sec = r < 0.35 ? 'LT' : r < 0.65 ? 'LA' : r < 0.8 ? 'CT' : r < 0.9 ? 'LEGS' : 'RT';
      else sec = r < 0.35 ? 'RT' : r < 0.65 ? 'RA' : r < 0.8 ? 'CT' : r < 0.9 ? 'LEGS' : 'LT';
    }
    const redirect = { LA: 'LT', RA: 'RT', LT: 'CT', RT: 'CT', LEGS: 'CT', CT: 'CT' };
    while (e.armor[sec] <= 0 && sec !== 'CT') sec = redirect[sec];
    e.armor[sec] -= amt;
    if (e.isPlayer) { G.hitPart = sec; G.hitPartT = 1.2; }
    if (e.armor[sec] <= 0) { e.armor[sec] = 0; sectionLost(e, sec); }
    if (e.armor.CT <= 0 || e.armor.LEGS <= 0) {
      if (G.mode === 'train' && e.isPlayer) { e.armor = { ...e.maxArmor }; e.heat = 0; msg('BLINDAJE RESTAURADO', '#7fe6ff', 2, 'EN ENTRENAMIENTO NO SE MUERE'); return; }
      kill(e, attacker);
    }
  } else {
    e.hp -= amt;
    if (e.isPlayer) { G.hitPart = 'CASCO'; G.hitPartT = 1.2; }
    if (e.hp <= 0) { if (G.mode === 'train' && e.isPlayer) { e.hp = e.maxHp; msg('BLINDAJE RESTAURADO', '#7fe6ff', 2, 'EN ENTRENAMIENTO NO SE MUERE'); return; } kill(e, attacker); }
  }
}
function sectionLost(e, sec) {
  const extra = sec === 'LT' ? 'LA' : sec === 'RT' ? 'RA' : null;
  if (extra && e.armor[extra] > 0) e.armor[extra] = 0;
  if (sec === 'CT' || sec === 'LEGS') return;
  explodeFx(e.x, e.y, 10); SFX.small(vol(e.x, e.y));
  for (let i = 0; i < 12; i++) { const a = rand(0, 6.283), s = rand(30, 90); parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.5, 1), max: 1, c: pick([e.ch.colors.base, e.ch.colors.dark, '#555']), sz: rint(1, 3), drag: 3, fade: true }); }
  if (e.isPlayer) msg((MOUNT_NAME[sec] || sec) + ' DESTRUIDO' + (extra ? ' (Y ' + MOUNT_NAME[extra] + ')' : ''), '#ff6a3a', 2.4, 'SUS ARMAS ESTAN FUERA DE COMBATE');
}
function kill(e, attacker) {
  if (!e.alive) return;
  e.alive = false; e.deadT = 0; e.jet = false;
  const big = e.kind === 'mech', v = vol(e.x, e.y);
  explodeFx(e.x, e.y, big ? e.r * 2.4 : e.r * 1.6); SFX.boom(v); if (big) setTimeout(() => SFX.boom(v * 0.6), 180);
  G.shake = Math.max(G.shake, (big ? 9 : 5) * v);
  decalScorch(e.x, e.y, e.r * 1.6);
  if (e.kind === 'inf') for (let i = 0; i < 4; i++) parts.push({ x: e.x + rand(-5, 5), y: e.y + rand(-5, 5), vx: 0, vy: 0, life: 12, max: 12, c: '#3a3226', sz: 2, fade: true });
  if (e.fly && e.isPlayer) G.shake = 8;
  if (e.kind !== 'target' && e.kind !== 'inf') wrecks.push({ x: e.x, y: e.y, r: e.r, kind: e.kind, ch: e.ch, h: e.h, ta: e.ta, team: e.team, t: 0, burn: big ? 30 : 14, armor: e.armor ? { ...e.armor } : null, cfg: e.cfg });
  if (wrecks.length > 40) wrecks.shift();
  if (big) { pods.push({ x: e.x, y: e.y, z: e.z + 8, vz: 34, vx: rand(-14, 14), vy: rand(-14, 14), team: e.team, t: 0, player: e.isPlayer }); SFX.eject(); }
  if (attacker && attacker.isPlayer) G.hitMark = 0.35;
  // recompensas en el campo
  const dropP = e.kind === 'mech' ? 0.75 : e.kind === 'truck' ? 0 : e.kind === 'inf' ? 0.2 : 0.35;
  if (e.team !== 'A' && Math.random() < dropP) { const r = Math.random(); pickups.push({ type: r < 0.6 ? 'rep' : 'cool', x: e.x, y: e.y, t: 0, ttl: 25 }); }
  if (typeof onKill === 'function') onKill(e, attacker);
}

// ---------- efectos ----------
function sparks(x, y, n, c) { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), s = rand(30, 110); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.08, 0.25), max: 0.25, c, sz: 1, drag: 4, glow: true }); } }
function dust(x, y, n, r) { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), s = rand(10, 40); parts.push({ x: x + Math.cos(a) * r * 0.6, y: y + Math.sin(a) * r * 0.6, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.5, 1), max: 1, c: world.pal.dune, sz: rint(2, 4), drag: 2.5, fade: true, smoke: true }); } }
function splash(x, y, n) { for (let i = 0; i < n; i++) { const a = rand(0, 6.283), s = rand(15, 50); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.6), max: 0.6, c: pick(['#cfe8ff', '#8ac0e8', '#ffffff']), sz: rint(1, 2), drag: 3, fade: true }); } }
function explodeFx(x, y, r) {
  flashes.push({ x, y, r: r * 4, life: 0.35, max: 0.35, c: 'o' });
  const n = Math.min(60, 10 + r * 2);
  for (let i = 0; i < n; i++) { const a = rand(0, 6.283), s = rand(20, 40 + r * 6); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.2, 0.55), max: 0.55, c: pick(['#fff3b0', '#ffc040', '#ff7a20', '#ff4a10']), sz: rint(1, 3), drag: 3, glow: true }); }
  for (let i = 0; i < n / 3; i++) { const a = rand(0, 6.283), s = rand(8, 30); parts.push({ x: x + rand(-r / 2, r / 2), y: y + rand(-r / 2, r / 2), vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.8, 1.6), max: 1.6, c: pick(['#2a2a2a', '#3a3a3a', '#4a4440']), sz: rint(3, 6), drag: 2, fade: true, smoke: true }); }
}
function decalScorch(x, y, r) { const d = world.dctx; d.globalAlpha = 0.55; d.drawImage(SCORCH, x - r, y - r, r * 2, r * 2); d.globalAlpha = 1; }
// cajas: reparación, misiles y refrigerante (sólo las recoge el jugador)
const PICK_INFO = { rep: ['REPARACION', '#7dff3a'], cool: ['REFRIGERANTE', '#7fe6ff'] };
function updatePickups(dt) {
  for (const p of pickups) {
    p.t += dt; p.ttl -= dt; if (p.ttl <= 0) { p.dead = true; continue; }
    const pl = player; if (!pl || !pl.alive || pl.z > 4 || Math.hypot(pl.x - p.x, pl.y - p.y) > pl.r + 7) continue;
    p.dead = true; SFX.ok(); popup(p.x, p.y - 10, PICK_INFO[p.type][0], PICK_INFO[p.type][1]);
    const mech = pl.kind === 'mech';
    if (p.type === 'rep') { if (mech) { for (const s of SECTIONS) if (pl.armor[s] > 0 || s === 'CT' || s === 'LEGS') pl.armor[s] = Math.min(pl.maxArmor[s], pl.armor[s] + pl.maxArmor[s] * 0.3); } else pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.3); }
    else { pl.heat = 0; pl.coolT = 8; for (const w of pl.weapons) w.cd = 0; }
  }
  pickups = pickups.filter(p => !p.dead);
}
// humo y chispas de las secciones dañadas
const SEC_OFF = { LA: [0.1, -0.95], RA: [0.1, 0.95], LT: [0, -0.55], RT: [0, 0.55], CT: [0, 0] };
function damageSmoke(e, dt) {
  if (e.kind !== 'mech') {
    // vehículos: humo negro por debajo del 40 %
    const f = e.hp / e.maxHp; if (e.kind === 'inf' || f > 0.4 || Math.random() > dt * (f < 0.2 ? 10 : 5)) return;
    parts.push({ x: e.x + rand(-3, 3), y: e.y - (e.fly ? (e.kind === 'plane' ? 10 : 6) : 0), vx: rand(-5, 5), vy: rand(-16, -6), life: rand(0.6, 1.2), max: 1.2, c: pick(['#3a3a3a', '#2a2a2a']), sz: rint(2, 3), drag: 0.6, fade: true, smoke: true });
    return;
  }
  for (const s in SEC_OFF) {
    const f = e.armor[s] / e.maxArmor[s]; if (f > 0.35 || Math.random() > dt * (f <= 0 ? 7 : 4)) continue;
    const o = SEC_OFF[s], c = Math.cos(e.ta), sn = Math.sin(e.ta), x = e.x + c * o[0] * e.r - sn * o[1] * e.r, y = e.y + sn * o[0] * e.r + c * o[1] * e.r;
    parts.push({ x, y, vx: rand(-5, 5) + 5, vy: rand(-16, -6), life: rand(0.8, 1.6), max: 1.6, c: pick(['#3a3a3a', '#4a4a48', '#2a2a2a']), sz: rint(2, 4), drag: 0.6, fade: true, smoke: true });
    if (s === 'CT' && Math.random() < 0.3) sparks(x, y, 2, '#ffb040');
  }
}
function updateFx(dt) {
  updatePickups(dt);
  for (const p of parts) { p.life -= dt; if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; } p.x += p.vx * dt; p.y += p.vy * dt; if (p.smoke) p.sz += dt * 2; }
  parts = parts.filter(p => p.life > 0); if (parts.length > 1400) parts.splice(0, parts.length - 1400);
  for (const f of flashes) f.life -= dt; flashes = flashes.filter(f => f.life > 0);
  for (const p of popups) { p.life -= dt; p.y -= 14 * dt; } popups = popups.filter(p => p.life > 0);
  for (const w of wrecks) { w.t += dt; if (w.t < w.burn && Math.random() < dt * 6) parts.push({ x: w.x + rand(-w.r / 2, w.r / 2), y: w.y + rand(-w.r / 2, w.r / 2), vx: rand(-4, 4) + 6, vy: rand(-14, -6), life: rand(1.5, 2.5), max: 2.5, c: pick(['#2a2a2a', '#3a3632', '#4a4440']), sz: rint(3, 5), drag: 0.5, fade: true, smoke: true }); }
  for (const p of pods) { p.t += dt; if (p.t < 0.8) { p.vz -= 10 * dt; } else { p.vz = Math.max(-6, p.vz - 30 * dt); p.vx *= 0.99; } p.z = Math.max(0, p.z + p.vz * dt); p.x += p.vx * dt + 4 * dt; p.y += p.vy * dt; if (p.t < 1 && Math.random() < dt * 30) parts.push({ x: p.x, y: p.y - p.z * 0.5, vx: rand(-5, 5), vy: rand(-5, 5), life: 0.6, max: 0.6, c: '#9a9a90', sz: 2, drag: 1, fade: true, smoke: true }); }
  pods = pods.filter(p => p.z > 0 || p.t < 2); if (pods.length > 20) pods.shift();
}
