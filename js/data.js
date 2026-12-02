'use strict';
// =====================================================================
//  Catálogo: armas, chasis, mapas, horas, objetivos y dificultad
//  (mismos valores que STEEL HORIZON 3D; escala 2D: 1 px = 2 m)
// =====================================================================
const TS = 16;          // tamaño de casilla en px
const PXM = 0.5;        // px por metro
const SPD = 3.5;        // px/s por cada m/s de velocidad del chasis
const PSPD = 1.2;       // px/s por cada m/s de velocidad de proyectil
const TORSO_LIMIT = 1.9;  // ±109° de giro del torso respecto a las piernas
const FIRE_ARC = 0.12;    // ±7° para disparar
const RADAR_R = 210;      // 420 m
const VIS_GRACE = 0.6;
const GRAV = 24;          // m/s² (salto)
const ARMOR_MUL = 2.1;    // en 2D casi todo impacta: más blindaje para que los combates duren

// slot: E energía · B balística · M misiles
const WEAPONS = {
  laserS: { name: 'LÁSER L', slot: 'E', tons: 1, heat: 2, cd: 0.45, dmg: 3, range: 160, type: 'beam', color: '#30ff60', glow: 'g', width: 1 },
  laser: { name: 'LÁSER M', slot: 'E', tons: 2, heat: 3.5, cd: 0.55, dmg: 5, range: 240, type: 'beam', color: '#ff3020', glow: 'r', width: 1.5 },
  laserL: { name: 'LÁSER G', slot: 'E', tons: 5, heat: 8, cd: 1.1, dmg: 10, range: 320, type: 'beam', color: '#ff40d0', glow: 'p', width: 2.4 },
  ppc: { name: 'PPC', slot: 'E', tons: 7, heat: 10, cd: 2.4, dmg: 14, range: 320, type: 'bolt', speed: 280, color: '#70d0ff', glow: 'b' },
  ac5: { name: 'AC/5', slot: 'B', tons: 6, heat: 1, cd: 1.3, dmg: 5, range: 280, type: 'shell', speed: 230, color: '#ffcc66', glow: 'y', size: 1 },
  ac10: { name: 'AC/10', slot: 'B', tons: 10, heat: 3, cd: 2.0, dmg: 10, range: 250, type: 'shell', speed: 210, color: '#ffaa40', glow: 'o', size: 2 },
  srm4: { name: 'SRM-4', slot: 'M', tons: 2, heat: 4, cd: 2.8, dmg: 2.5, range: 180, type: 'missile', count: 4, speed: 140, guided: false },
  lrm6: { name: 'LRM-6', slot: 'M', tons: 3, heat: 5, cd: 4.0, dmg: 2.6, range: 450, type: 'missile', count: 6, speed: 95, guided: true },
  lrm10: { name: 'LRM-10', slot: 'M', tons: 5, heat: 7, cd: 4.5, dmg: 2.6, range: 450, type: 'missile', count: 10, speed: 95, guided: true },
  // sólo vehículos
  cannon: { name: 'CAÑÓN', slot: null, tons: 0, heat: 1, cd: 1.8, dmg: 5, range: 260, type: 'shell', speed: 210, color: '#ffcc66', glow: 'y', size: 1 },
  // vehículos de apoyo
  tmg: { name: 'AMETRALLADORA', slot: null, tons: 0, heat: 0, cd: 0.14, dmg: 0.9, range: 170, type: 'shell', speed: 330, color: '#ffe080', glow: 'y', size: 1, spread: 0.05, snd: 'mg' },
  hrk: { name: 'COHETES', slot: null, tons: 0, heat: 0, cd: 3.2, dmg: 2.5, count: 4, range: 200, type: 'missile', speed: 160, guided: false, splash: 6 },
  tlaser: { name: 'LÁSER', slot: null, tons: 0, heat: 0, cd: 1.6, dmg: 3, range: 180, type: 'beam', color: '#30ff60', glow: 'g', width: 1 },
  // infantería, blindados y aviación (pilotables)
  rifle: { name: 'FUSILES', slot: null, tons: 0, heat: 0, cd: 0.16, dmg: 0.45, range: 150, type: 'shell', speed: 300, color: '#fff0b0', glow: 'y', size: 1, spread: 0.07, snd: 'mg' },
  atr: { name: 'LANZACOHETES', slot: null, tons: 0, heat: 0, cd: 4, dmg: 8, count: 1, range: 190, type: 'missile', speed: 150, guided: false, splash: 5, ammo: 8 },
  tcn: { name: 'CAÑÓN', slot: null, tons: 0, heat: 0, cd: 2.2, dmg: 9, range: 300, type: 'shell', speed: 250, color: '#ffaa40', glow: 'o', size: 2, splash: 6, snd: 'ac' },
  hmsl: { name: 'MISILES GUIADOS', slot: null, tons: 0, heat: 0, cd: 4, dmg: 3, count: 4, range: 260, type: 'missile', speed: 150, guided: true, splash: 6, ammo: 8 },
  pgun: { name: 'CAÑONES', slot: null, tons: 0, heat: 0, cd: 0.08, dmg: 0.9, range: 190, type: 'shell', speed: 420, color: '#ffe080', glow: 'y', size: 1, spread: 0.03, snd: 'mg' },
  bomb: { name: 'BOMBAS', slot: null, tons: 0, heat: 0, cd: 1.2, dmg: 16, range: 110, type: 'bomb', splash: 16, ammo: 6 },
  pmsl: { name: 'MISILES AIRE', slot: null, tons: 0, heat: 0, cd: 3, dmg: 4, count: 2, range: 300, type: 'missile', speed: 190, guided: true, splash: 6, ammo: 6 },
};
// vehículos y unidades sin chasis de mech: [arma, grupo] (G1 clic izq, G2 clic der, G3 espacio)
const VEH = {
  inf: { name: 'INFANTERIA', cls: 'ESCUADRA DE 4', L: 'I', hp: 40, r: 6, maxSpd: 24, turn: 6, torso: 6, z: 0, value: 30,
    weapons: [['rifle', 0], ['atr', 1]], d: 'LENTA Y FRAGIL, PERO SE ESCONDE EN EL BOSQUE Y CAPTURA PUNTOS' },
  tank: { name: 'TANQUE', cls: 'BLINDADO', L: 'T', hp: 95, r: 7, maxSpd: 40, turn: 1.5, torso: 2.2, z: 0, value: 60,
    weapons: [['tmg', 0], ['tcn', 1]], d: 'TORRETA DE 360 GRADOS Y CAÑON PESADO. RETROCEDE SI VAS HACIA ATRAS' },
  heli: { name: 'HELICOPTERO', cls: 'ATAQUE', L: 'H', hp: 70, r: 8, maxSpd: 76, turn: 3, torso: 4, z: 22, fly: true, value: 80,
    weapons: [['tmg', 0], ['hrk', 1], ['hmsl', 2]], d: 'VUELA SOBRE LOS EDIFICIOS Y SE MUEVE EN CUALQUIER DIRECCION' },
  plane: { name: 'AVION', cls: 'CAZABOMBARDERO', L: 'V', hp: 55, r: 8, maxSpd: 150, minSpd: 70, turn: 1.6, torso: 9, z: 40, fly: true, value: 90,
    weapons: [['pgun', 0], ['bomb', 1], ['pmsl', 2]], d: 'MUY RAPIDO, NO PUEDE PARARSE: VUELA HACIA EL RATON. W ACELERA, S FRENA' },
};
const VEH_IDS = Object.keys(VEH);
// nombre de cualquier tipo de unidad (chasis de mech o vehículo)
const unitName = id => VEH[id] ? VEH[id].name : chassisById(id).name;
const SLOT_NAME = { E: 'ENERGÍA', B: 'BALÍSTICA', M: 'MISILES' };
const MOUNTS = ['LA', 'LT', 'RT', 'RA'];
const MOUNT_NAME = { LA: 'BRAZO IZQ', LT: 'TORSO IZQ', RT: 'TORSO DER', RA: 'BRAZO DER' };
const SECTIONS = ['LA', 'LT', 'CT', 'RT', 'RA', 'LEGS'];
const HEATSINK_PER_TON = 0.8;

const CHASSIS = [
  { id: 'halcon', name: 'HALCÓN', cls: 'LIGERO', L: 'L', tons: 35, scale: 0.82, maxSpeed: 21, turnRate: 1.5, torso: 3.2, dissip: 6, weaponTons: 9, jump: 1.0,
    armor: { CT: 48, LT: 32, RT: 32, LA: 22, RA: 22, LEGS: 40 }, hard: { LA: 'E', LT: 'M', RT: 'E', RA: 'E' },
    loadout: { LA: 'laser', LT: 'srm4', RT: 'laserS', RA: 'laser' }, colors: { base: '#8a8a70', dark: '#30332c', accent: '#3a90c0' } },
  { id: 'centinela', name: 'CENTINELA', cls: 'MEDIO', L: 'M', tons: 55, scale: 1, maxSpeed: 16, turnRate: 1.15, torso: 2.8, dissip: 7, weaponTons: 15, jump: 0.85,
    armor: { CT: 70, LT: 45, RT: 45, LA: 32, RA: 32, LEGS: 55 }, hard: { LA: 'E', LT: 'M', RT: 'E', RA: 'EB' },
    loadout: { LA: 'laser', LT: 'lrm6', RT: 'laser', RA: 'ppc' }, colors: { base: '#7d8068', dark: '#30332c', accent: '#c4561e' } },
  { id: 'titan', name: 'TITÁN', cls: 'PESADO', L: 'P', tons: 75, scale: 1.15, maxSpeed: 12.5, turnRate: 0.9, torso: 2.4, dissip: 8, weaponTons: 24, jump: 0.65,
    armor: { CT: 95, LT: 62, RT: 62, LA: 45, RA: 45, LEGS: 75 }, hard: { LA: 'EB', LT: 'M', RT: 'ME', RA: 'EB' },
    loadout: { LA: 'laserL', LT: 'lrm10', RT: 'srm4', RA: 'ac10' }, colors: { base: '#6a7060', dark: '#262822', accent: '#b0a030' } },
  { id: 'goliat', name: 'GOLIAT', cls: 'ASALTO', L: 'A', tons: 95, scale: 1.3, maxSpeed: 9.5, turnRate: 0.7, torso: 2.0, dissip: 9, weaponTons: 34, jump: 0.45,
    armor: { CT: 125, LT: 85, RT: 85, LA: 60, RA: 60, LEGS: 100 }, hard: { LA: 'EB', LT: 'M', RT: 'M', RA: 'EB' },
    loadout: { LA: 'ppc', LT: 'lrm10', RT: 'lrm10', RA: 'ac10' }, colors: { base: '#5c5a58', dark: '#222020', accent: '#a02820' } },
];
const chassisById = id => CHASSIS.find(c => c.id === id) || CHASSIS[1];
// tipos estándar para la IA y la compañía de estrategia
const CLASS_CH = { light: 'halcon', medium: 'centinela', heavy: 'titan', assault: 'goliat' };

// ---------- armamento básico de todos los mechs ----------
// Ametralladora (brazo izq, G1), cañón (brazo der, G2) y dos lanzacohetes (torsos, G3).
// Daño, alcance, cadencia y calor crecen con el tamaño del chasis (0 ligero … 3 asalto).
CHASSIS.forEach((ch, k) => {
  const id = ch.id;
  WEAPONS['mg_' + id] = { name: 'AMETRALLADORA', slot: null, tons: 0, heat: 0.4, cd: 0.1, dmg: [0.8, 1, 1.25, 1.5][k], range: [150, 170, 190, 210][k],
    type: 'shell', speed: 330, color: '#ffe080', glow: 'y', size: 1, spread: 0.035, snd: 'mg', look: [0.55, 1.2, 'g'] };
  WEAPONS['cn_' + id] = { name: 'CAÑÓN', slot: null, tons: 0, heat: [3, 4, 5, 6][k], cd: [1.4, 1.6, 1.8, 2][k], dmg: [6, 9, 12, 16][k], range: [260, 300, 340, 380][k],
    type: 'shell', speed: 250, color: '#ffaa40', glow: 'o', size: [1.5, 2, 2.5, 3][k], splash: [0, 0, 6, 8][k], snd: 'ac', look: [0.85 + 0.1 * k, 1.6 + 0.4 * k, 'a'] };
  for (const [s, n] of [['l', 'IZQ'], ['r', 'DER']])
    WEAPONS['rk' + s + '_' + id] = { name: 'MISILES ' + n, slot: null, tons: 0, heat: [2, 2.5, 3, 3.5][k], cd: [3.5, 4, 4.5, 5][k], dmg: [2.4, 2.7, 3, 3.3][k], count: [2, 3, 4, 5][k],
      range: [200, 230, 260, 290][k], type: 'missile', speed: 150, guided: true, splash: 6, look: [0, 0, 'm'] };
  ch.loadout = { LA: 'mg_' + id, RA: 'cn_' + id, LT: 'rkl_' + id, RT: 'rkr_' + id };
});
// G1 (botón izquierdo): ametralladora · G2 (botón derecho): cañón, dispara solo al recargar · G3 (espacio): andanada de misiles
function defaultGroup(key) { return !key ? 0 : key.startsWith('mg_') ? 0 : key.startsWith('cn_') ? 1 : 2; }
function optionsFor(ch, mount) { const allowed = ch.hard[mount]; return [null, ...Object.keys(WEAPONS).filter(k => WEAPONS[k].slot && allowed.includes(WEAPONS[k].slot))]; }
function usedTons(cfg) { return Object.values(cfg).reduce((t, s) => t + (s.w ? WEAPONS[s.w].tons : 0), 0); }
function defaultConfig(ch) { const cfg = {}; for (const m of MOUNTS) cfg[m] = { w: ch.loadout[m] || null, g: defaultGroup(ch.loadout[m]) }; return cfg; }
function jumpHeight(j) {
  const burn = 1.4 + 0.8 * j, acc = 30 + 10 * j - GRAV;
  const vmax = Math.min(15, 4 + acc * burn), t1 = Math.max(0, (15 - 4) / acc);
  return Math.round(t1 < burn ? (4 + 15) / 2 * t1 + 15 * (burn - t1) + 15 * 15 / 48 : (4 + vmax) / 2 * burn + vmax * vmax / 48);
}
function stats(ch, cfg) {
  const tons = usedTons(cfg), free = 0, dissip = ch.dissip;
  let alpha = 0, heat = 0, dps = 0, maxRange = 0;
  for (const s of Object.values(cfg)) { if (!s.w) continue; const w = WEAPONS[s.w], d = w.dmg * (w.count || 1); alpha += d; heat += w.heat; dps += d / w.cd; maxRange = Math.max(maxRange, w.range); }
  const armor = Object.values(ch.armor).reduce((a, b) => a + b, 0);
  return { tons, free, dissip, alpha, heat, dps, armor, maxRange, kph: Math.round(ch.maxSpeed * 4.5), jumpH: jumpHeight(ch.jump) };
}

const MAPS = [
  { id: 'desierto', name: 'DESIERTO ROJO', d: 'DUNAS, RUINAS INDUSTRIALES Y ARBOLES MUERTOS' },
  { id: 'valle', name: 'VALLE FLUVIAL', d: 'DOS RIOS, LAGOS Y ARBOLEDAS' },
  { id: 'bosque', name: 'BOSQUE BOREAL', d: 'BOSQUE MUY DENSO CRUZADO POR UN RIO' },
  { id: 'ciudad', name: 'CIUDAD EN RUINAS', d: 'CALLES, PLAZAS Y EDIFICIOS DE 8 A 38 M' },
];
const TIMES = [
  { id: 'dia', name: 'DÍA', vis: 340, dark: 0, m: 680 },
  { id: 'tarde', name: 'ATARDECER', vis: 295, dark: 0.32, m: 590 },
  { id: 'noche', name: 'NOCHE', vis: 180, dark: 0.8, m: 360 },
];
const THERMAL_VIS = 325;
const OBJECTIVES = [
  { id: 'asalto', name: 'ASALTO', time: 360, d: 'CAPTURA EL PUNTO ALFA' },
  { id: 'defensa', name: 'DEFENSA', time: 360, d: 'IMPIDE QUE EL ENEMIGO CAPTURE ALFA' },
  { id: 'conquista', name: 'CONQUISTA', time: 420, d: 'CONTROLA ALFA, BRAVO Y CHARLIE: 250 PUNTOS' },
  { id: 'escolta', name: 'ESCOLTA', time: 480, d: 'LLEVA 2 DE 3 CAMIONES A LA EXTRACCION' },
];
const DIFFS = [
  { n: 'FÁCIL', c: '#7dff3a', skill: 0.3, dmg: 0.7, d: 'ENEMIGOS DE PUNTERIA POBRE' },
  { n: 'MEDIO', c: '#ffd23a', skill: 0.55, dmg: 1, d: 'LA EXPERIENCIA EQUILIBRADA' },
  { n: 'DIFÍCIL', c: '#ff3a3a', skill: 0.85, dmg: 1.25, d: 'PILOTOS VETERANOS. PUNTOS X1.5' },
];
const MODES = [
  { id: 'camp', name: 'CAMPAÑA', d: 'SECTORES CADA VEZ MAS DUROS · MEJORA TU MECH ENTRE MISIONES' },
  { id: 'train', name: 'ENTRENAMIENTO', d: 'PRACTICA LIBRE: DIANAS, LECCIONES Y SIN MUERTE' },
  { id: 'battle', name: 'BATALLA 5 VS 5', d: 'TU ESCUADRA CONTRA OTRA: ASALTO, DEFENSA, CONQUISTA O ESCOLTA' },
  { id: 'strat', name: 'ESTRATEGIA', d: 'DIRIGE MECHS, TANQUES, AVIONES E INFANTERIA Y PILOTA CUALQUIERA' },
];
const TEAMCOL = {
  A: { acc: '#3a8ae0', lt: '#8ac8ff', glass: '#50ffd8', name: 'AZUL' },
  B: { acc: '#d03a2a', lt: '#ff9a80', glass: '#ffd040', name: 'ROJO' },
};
const ENEMY_NAMES = { halcon: 'CHACAL', centinela: 'MERODEADOR', titan: 'COLOSO', goliat: 'BEHEMOT' };
