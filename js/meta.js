'use strict';
// =====================================================================
//  Progresión: créditos y armería, campaña de sectores con récords,
//  y menú de opciones (volumen, CRT, minimapa, teclas)
// =====================================================================

// ---------- créditos y mejoras ----------
const credits = () => store.get('credits', 0);
function addCredits(n) { store.set('credits', credits() + Math.max(0, Math.round(n))); }
const UPGRADES = [
  { id: 'arm', n: 'BLINDAJE REFORZADO', d: '+12% DE BLINDAJE EN TODAS LAS SECCIONES', base: 120, max: 3 },
  { id: 'mg', n: 'AMETRALLADORA RAPIDA', d: '+12% DE CADENCIA DEL ARMA G1 (AMETRALLADORA, FUSILES)', base: 100, max: 3 },
  { id: 'cn', n: 'CAÑON DE ALTO CALIBRE', d: '+15% DE DAÑO DEL ARMA G2 (CAÑON, COHETES, BOMBAS)', base: 120, max: 3 },
  { id: 'msl', n: 'LANZADORES AMPLIADOS', d: '+1 MISIL POR LANZADOR EN CADA ANDANADA', base: 150, max: 2 },
  { id: 'heat', n: 'DISIPADORES', d: '+1.2 DE DISIPACION DE CALOR POR SEGUNDO', base: 100, max: 3 },
  { id: 'spd', n: 'SERVOMOTORES', d: '+6% DE VELOCIDAD', base: 110, max: 3 },
  { id: 'jump', n: 'PROPULSORES', d: '+25% DE COMBUSTIBLE DE SALTO', base: 90, max: 2 },
];
const upg = () => store.get('upg', {});
const upgCost = (u, lv) => u.base * (lv + 1);
// las mejoras se aplican al mech del jugador (en estrategia, a la unidad 1)
function applyUpgrades(e) {
  // también a los vehículos: blindaje, cadencia de G1, daño de G2, misiles, munición y velocidad
  const u = upg(), L = k => u[k] || 0, mech = e.kind === 'mech';
  if (mech) for (const s in e.armor) { e.maxArmor[s] = Math.round(e.maxArmor[s] * (1 + 0.12 * L('arm'))); e.armor[s] = e.maxArmor[s]; }
  else { e.maxHp = Math.round(e.maxHp * (1 + 0.12 * L('arm'))); e.hp = e.maxHp; }
  for (const w of e.weapons) {
    const d = { ...w.def };
    if (w.g === 0) d.cd = d.cd / (1 + 0.12 * L('mg'));
    if (w.g === 1) d.dmg = Math.round(d.dmg * (1 + 0.15 * L('cn')) * 10) / 10;
    if (d.type === 'missile' && d.count > 1) d.count += L('msl');
    w.def = d;
  }
  e.maxSpd *= 1 + 0.06 * L('spd');
  if (!mech) return;
  e.dissip += 1.2 * L('heat'); e.fuelMul = 1 + 0.25 * L('jump');
}
function updateArmory() {
  const n = UPGRADES.length + 1; G.armSel = clamp(G.armSel | 0, 0, n - 1);
  if (pressed.arrowup || pressed.w || pressed.padu) { G.armSel = (G.armSel + n - 1) % n; SFX.sw(); }
  if (pressed.arrowdown || pressed.s || pressed.padd) { G.armSel = (G.armSel + 1) % n; SFX.sw(); }
  if (pressed.escape) { G.state = 'hangar'; SFX.sw(); return; }
  const mx = umx(), my = umy(), ri = Math.floor((my - 40) / 15);
  if (mx > 40 && mx < UW - 40 && ri >= 0 && ri < n) { if (mouse.moved > 0 && !TOUCH) G.armSel = ri; if (pressed.lmb) { G.armSel = ri; armoryBuy(ri); return; } }
  if (pressed.enter || pressed[' ']) armoryBuy(G.armSel);
}
function armoryBuy(i) {
  if (i >= UPGRADES.length) { G.state = 'hangar'; SFX.sw(); return; }
  const u = UPGRADES[i], all = upg(), lv = all[u.id] || 0;
  if (lv >= u.max) { G.armMsg = 'NIVEL MAXIMO'; SFX.deny(); return; }
  const c = upgCost(u, lv); if (credits() < c) { G.armMsg = 'CREDITOS INSUFICIENTES'; SFX.deny(); return; }
  store.set('credits', credits() - c); all[u.id] = lv + 1; store.set('upg', all); G.armMsg = 'INSTALADO: ' + u.n; SFX.ok();
}
function drawArmory() {
  ctx.fillStyle = 'rgba(0,6,2,0.92)'; fullRect();
  text('ARMERIA', W / 2, 8, '#7dff3a', 2, 'center'); text('CREDITOS: ' + credits(), W / 2, 26, '#5aa0ff', 1, 'center');
  const all = upg();
  [...UPGRADES, { n: '<< VOLVER AL HANGAR' }].forEach((u, i) => {
    const y = 40 + i * 15, sel = i === G.armSel;
    ctx.fillStyle = sel ? 'rgba(20,60,30,0.95)' : 'rgba(0,12,4,0.7)'; ctx.fillRect(40, y, UW - 80, 13); if (sel) { ctx.fillStyle = '#7dff3a'; ctx.fillRect(40, y, 2, 13); }
    if (!u.id) { text(u.n, W / 2, y + 4, '#7fe6ff', 1, 'center'); return; }
    const lv = all[u.id] || 0, c = upgCost(u, lv), mx = lv >= u.max;
    text(u.n, 48, y + 4, sel ? '#fff' : '#a8c0a8');
    for (let k = 0; k < u.max; k++) { ctx.fillStyle = k < lv ? '#7dff3a' : '#2a3a2a'; ctx.fillRect(250 + k * 7, y + 4, 5, 5); }
    text(mx ? 'MAX' : c + ' CR', UW - 46, y + 4, mx ? '#777' : credits() >= c ? '#ffd23a' : '#7a4a3a', 1, 'right');
  });
  const u = UPGRADES[G.armSel]; if (u) text(u.d, W / 2, 40 + (UPGRADES.length + 1) * 15 + 6, '#c8d0c0', 1, 'center');
  if (G.armMsg) text(G.armMsg, W / 2, 40 + (UPGRADES.length + 1) * 15 + 18, '#ffd23a', 1, 'center');
  text('LAS MEJORAS SE APLICAN A LO QUE PILOTES EN TODOS LOS MODOS · LOS CREDITOS SE GANAN EN COMBATE', W / 2, H - 22, '#7a8a7a', 1, 'center');
  text('ENTER COMPRAR · ESC VOLVER', W / 2, H - 12, '#7a8a7a', 1, 'center');
}

// ---------- campaña ----------
function newCampaign() { G.camp = { sector: 1, score: 0, kills: 0, over: false }; rollSector(); }
function rollSector() { G.camp.next = { mapI: rint(0, MAPS.length - 1), timeI: Math.random() < 0.55 ? 0 : rint(1, 2), objI: rint(0, OBJECTIVES.length - 1) }; }
function campaignSetup() {
  if (!G.camp || G.camp.over) newCampaign();
  if (!G.campBackup) G.campBackup = { mapI: G.mapI, timeI: G.timeI, objI: G.objI };
  Object.assign(G, G.camp.next); G.mode = 'battle';
}
// al salir de una misión de campaña se recuperan los ajustes del jugador
function restoreSettings() { if (G.campBackup) { Object.assign(G, G.campBackup); G.campBackup = null; } }
function campaignResult(win) {
  const c = G.camp, r = G.result; c.score += G.score; c.kills += G.kills; r.campScore = c.score; r.sector = c.sector;
  if (win) { c.sector++; rollSector(); r.next = c.sector; }
  else { c.over = true; r.campOver = true; r.qualifies = qualifiesLB(c.score); }
}
const lbLoad = () => { const v = store.get('camp_lb', []); return Array.isArray(v) ? v.slice(0, 10) : []; };
function qualifiesLB(s) { const lb = lbLoad(); return s > 0 && (lb.length < 10 || s > lb[lb.length - 1].s); }
const INI_CH = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789-';
function startInitials() { const nm = String(store.get('name', 'AAA')).slice(0, 3).padEnd(3, 'A'); G.ini = nm.split(''); G.iniPos = 0; G.state = 'initials'; }
function confirmIni() {
  const n = G.ini.join(''); store.set('name', n);
  const r = { n, s: G.camp.score, sec: G.camp.sector }, lb = lbLoad(); lb.push(r); lb.sort((a, b) => b.s - a.s);
  store.set('camp_lb', lb.slice(0, 10)); G.lbHi = lb.indexOf(r); G.lbHiT = G.t; G.state = 'menu'; SFX.ok();
}
function iniBoxes() { return [0, 1, 2].map(i => ({ x: UW / 2 - 30 + i * 22, y: 100 })); }
function updateInitials() {
  const ch = d => { const i = INI_CH.indexOf(G.ini[G.iniPos]); G.ini[G.iniPos] = INI_CH[(i + d + INI_CH.length) % INI_CH.length]; SFX.sw(); };
  if (pressed.arrowup || pressed.padu) ch(1); if (pressed.arrowdown || pressed.padd) ch(-1);
  if (pressed.arrowleft || pressed.padl || pressed.backspace) G.iniPos = Math.max(0, G.iniPos - 1); if (pressed.arrowright || pressed.padr) G.iniPos = Math.min(2, G.iniPos + 1);
  for (const k in pressed) if (k.length === 1 && /[a-zñ0-9-]/.test(k)) { G.ini[G.iniPos] = k.toUpperCase(); G.iniPos = Math.min(2, G.iniPos + 1); SFX.sw(); }
  const mx = umx(), my = umy();
  if (pressed.lmb) {
    iniBoxes().forEach((b, i) => { if (Math.abs(mx - (b.x + 8)) < 10) { if (my > b.y - 18 && my < b.y - 2) { G.iniPos = i; ch(1); } else if (my > b.y + 16 && my < b.y + 32) { G.iniPos = i; ch(-1); } else if (my >= b.y - 2 && my <= b.y + 16) G.iniPos = i; } });
    if (mx > UW / 2 - 24 && mx < UW / 2 + 24 && my > 150 && my < 166) confirmIni();
  }
  if (pressed.enter) confirmIni();
}
function drawInitials() {
  ctx.fillStyle = 'rgba(0,0,0,0.85)'; fullRect();
  text('¡NUEVO RECORD DE CAMPAÑA!', W / 2, 30, (G.t * 4 | 0) % 2 ? '#7dff3a' : '#ffd23a', 2, 'center');
  text('PUNTOS ' + G.camp.score + '   SECTOR ' + G.camp.sector, W / 2, 56, '#e8f0d0', 1, 'center');
  text('INTRODUCE TUS INICIALES', W / 2, 72, '#7fe6ff', 1, 'center');
  iniBoxes().forEach((b, i) => { const sel = i === G.iniPos; ctx.fillStyle = sel ? '#7dff3a' : '#2a3a2a'; ctx.fillRect(b.x - 2, b.y - 2, 20, 20); ctx.fillStyle = '#000'; ctx.fillRect(b.x - 1, b.y - 1, 18, 18);
    text(G.ini[i], b.x + 3, b.y + 2, sel ? '#7dff3a' : '#c8d0c0', 3); text('+', b.x + 8, b.y - 12, sel ? '#ffd23a' : '#556', 1, 'center'); text('-', b.x + 8, b.y + 22, sel ? '#ffd23a' : '#556', 1, 'center'); });
  ctx.fillStyle = '#1d3a1d'; ctx.fillRect(W / 2 - 24, 150, 48, 16); ctx.fillStyle = '#7dff3a'; ctx.fillRect(W / 2 - 24, 150, 48, 1); text('OK', W / 2, 155, '#7dff3a', 1, 'center');
  text(TOUCH ? 'TOCA + / - Y LUEGO OK' : 'ESCRIBE O USA LAS FLECHAS · ENTER CONFIRMAR', W / 2, H - 16, '#7a8a7a', 1, 'center');
}
function drawLB(x, y, n) {
  const lb = lbLoad(), hl = G.t - (G.lbHiT || -99) < 20 ? G.lbHi : -1;
  text('RECORDS DE CAMPAÑA', x, y, '#ffd23a', 1, 'center');
  if (!lb.length) { text('SIN RECORDS TODAVIA', x, y + 12, '#556', 1, 'center'); return; }
  lb.slice(0, n).forEach((r, i) => { const yy = y + 10 + i * 7, c = i === hl ? ((G.t * 6 | 0) % 2 ? '#7dff3a' : '#fff') : i === 0 ? '#ffd23a' : '#a8c0a8';
    text((i + 1 + '.').padStart(3, ' '), x - 70, yy, c); text(r.n, x - 50, yy, c); text('S' + r.sec, x - 14, yy, c); text(String(r.s).padStart(7, '0'), x + 70, yy, c, 1, 'right'); });
}

// ---------- opciones ----------
function optRows() {
  return [{ id: 'vol', n: 'VOLUMEN' }, { id: 'mus', n: 'MUSICA' }, { id: 'crt', n: 'EFECTO CRT' }, { id: 'pal', n: 'PALETA' }, { id: 'zoom', n: 'ZOOM' }, { id: 'mini', n: 'MINIMAPA' },
    { id: 'pointer', n: 'PUNTERO RATON' }, { id: 'autoFire', n: 'MODO AUTO (ESPACIO=TODO)' },
    ...KEY_ACTIONS.map(a => ({ id: 'key', a: a[0], n: a[1] })), { id: 'reset', n: 'RESTABLECER TECLAS' }, { id: 'back', n: '<< VOLVER' }];
}
function openOptions(from) { G.optFrom = from; G.optSel = 0; G.rebind = null; G.state = 'options'; SFX.sw(); }
function closeOptions() { G.state = G.optFrom === 'pause' ? 'pause' : 'menu'; G.rebind = null; SFX.sw(); }
function optChange(r, d) {
  if (r.id === 'vol' || r.id === 'mus' || r.id === 'crt') { OPTS[r.id] = clamp(OPTS[r.id] + d, 0, 10); saveOpts(); }
  else if (r.id === 'pal') { PALI = (PALI + d + PALETTES.length) % PALETTES.length; store.set('pal', PALI); }
  else if (r.id === 'zoom') setZoom(clamp(ZI + d, 0, ZOOMS.length - 1));
  else if (r.id === 'mini') { OPTS.mini = !OPTS.mini; saveOpts(); }
  else if (r.id === 'pointer') { OPTS.pointer = !OPTS.pointer; saveOpts(); }
  else if (r.id === 'autoFire') { OPTS.autoFire = !OPTS.autoFire; saveOpts(); }
  else return;
  SFX.sw();
}
function optActivate(r) {
  if (r.id === 'key') { G.rebind = r.a; SFX.sw(); }
  else if (r.id === 'reset') { for (const a of KEY_ACTIONS) KEYMAP[a[0]] = a[2]; store.set('keys', {}); SFX.ok(); }
  else if (r.id === 'back') closeOptions();
  else optChange(r, 1);
}
const NOT_KEYS = ['lmb', 'rmb', 'mmb', 'lmbup', 'tg2', 'escape', 'padg1', 'padg2', 'padg3', 'padl', 'padr', 'padu', 'padd'];
function updateOptions() {
  const rows = optRows(), n = rows.length;
  if (G.rebind) {
    if (pressed.escape) { G.rebind = null; return; }
    const k = Object.keys(pressed).find(k => !NOT_KEYS.includes(k));
    if (k) { KEYMAP[G.rebind] = k; const diff = {}; for (const a of KEY_ACTIONS) if (KEYMAP[a[0]] !== a[2]) diff[a[0]] = KEYMAP[a[0]]; store.set('keys', diff); G.rebind = null; SFX.ok(); }
    return;
  }
  G.optSel = clamp(G.optSel | 0, 0, n - 1);
  if (pressed.arrowup || pressed.padu) G.optSel = (G.optSel + n - 1) % n;
  if (pressed.arrowdown || pressed.padd) G.optSel = (G.optSel + 1) % n;
  if (pressed.arrowleft || pressed.padl) optChange(rows[G.optSel], -1);
  if (pressed.arrowright || pressed.padr) optChange(rows[G.optSel], 1);
  if (pressed.escape) return closeOptions();
  if (pressed.enter) return optActivate(rows[G.optSel]);
  const mx = umx(), my = umy(), ri = Math.floor((my - 24) / 10);
  if (mx > 90 && mx < UW - 90 && ri >= 0 && ri < n) {
    if (mouse.moved > 0 && !TOUCH) G.optSel = ri;
    if (pressed.lmb) { G.optSel = ri; const r = rows[ri]; if (['vol', 'mus', 'crt', 'zoom', 'pal'].includes(r.id)) optChange(r, mx < 240 ? -1 : 1); else if (r.id === 'mini' || r.id === 'pointer' || r.id === 'autoFire') optChange(r, 1); else optActivate(r); }
  }
}
function drawOptions() {
  ctx.fillStyle = 'rgba(0,6,2,0.92)'; fullRect();
  text('OPCIONES', W / 2, 6, '#7dff3a', 2, 'center');
  optRows().forEach((r, i) => {
    const y = 24 + i * 10, sel = i === G.optSel;
    ctx.fillStyle = sel ? 'rgba(20,60,30,0.95)' : (r.id === 'key' ? 'rgba(0,10,4,0.5)' : 'rgba(0,12,4,0.7)'); ctx.fillRect(90, y, UW - 180, 9);
    let v = '';
    if (r.id === 'vol' || r.id === 'mus' || r.id === 'crt') { v = '< ' + '#'.repeat(OPTS[r.id]) + '-'.repeat(10 - OPTS[r.id]) + ' >'; }
    else if (r.id === 'pal') v = '< ' + PALETTES[PALI][0] + ' >'; else if (r.id === 'zoom') v = '< ' + ZOOMS[ZI][2] + ' >'; else if (r.id === 'mini') v = OPTS.mini ? 'SI' : 'NO';
    else if (r.id === 'pointer') v = OPTS.pointer ? 'ON' : 'OFF';
    else if (r.id === 'autoFire') v = OPTS.autoFire ? 'ON (ESPACIO)' : 'OFF';
    else if (r.id === 'key') v = G.rebind === r.a ? ((G.t * 4 | 0) % 2 ? 'PULSA UNA TECLA...' : '') : keyName(KEYMAP[r.a]);
    text(r.n, 96, y + 2, r.id === 'back' || r.id === 'reset' ? '#7fe6ff' : sel ? '#fff' : '#a8c0a8');
    if (v) text(v, UW - 96, y + 2, r.id === 'key' ? '#ffd23a' : '#e8f0d0', 1, 'right');
  });
  text(G.rebind ? 'PULSA LA NUEVA TECLA · ESC CANCELA' : 'ARRIBA/ABAJO · IZQ/DER CAMBIAR · ENTER ASIGNAR TECLA · ESC VOLVER', W / 2, H - 10, '#7a8a7a', 1, 'center');
}
