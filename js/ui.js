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
const TITLE_MECHS = [0, 1, 2, 3].map(i => ({ ch: CHASSIS[i], cfg: defaultConfig(CHASSIS[i]), team: i % 2 ? 'B' : 'A', h: 0, ta: 0, phase: i, x: 0, y: 0, armor: null }));
function updateMenu() {
  const n = MODES.length;
  if (pressed.arrowup || pressed.w || pressed.padu) { G.modeI = (G.modeI + n - 1) % n; SFX.sw(); }
  if (pressed.arrowdown || pressed.s || pressed.padd) { G.modeI = (G.modeI + 1) % n; SFX.sw(); }
  for (let i = 0; i < n; i++) if (pressed['' + (i + 1)]) { G.modeI = i; enterHangar(); return; }
  const mx = umx(), my = umy();
  MODES.forEach((m, i) => { const y = 108 + i * 22; if (mx > 140 && mx < 340 && my > y - 3 && my < y + 15) { if (mouse.moved > 0) G.modeI = i; if (pressed.lmb) { G.modeI = i; enterHangar(); } } });
  if (pressed.enter || pressed[' ']) enterHangar();
}
function enterHangar() { auInit(); G.state = 'hangar'; G.hSel = G.hSel || 0; G.hMsg = ''; saveMission(); SFX.ok(); }
function drawTitleBG() {
  ctx.fillStyle = '#05080a'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(80,255,140,0.06)'; const o = (G.t * 12) % 24;
  for (let x = -24 + o; x < W; x += 24) ctx.fillRect(Math.round(x), 0, 1, H); for (let y = -24 + o; y < H; y += 24) ctx.fillRect(0, Math.round(y), W, 1);
  TITLE_MECHS.forEach((m, i) => { const a = G.t * 0.25 + i * 1.57; m.x = W / 2 + Math.cos(a) * (W * 0.42); m.y = H / 2 + Math.sin(a) * (H * 0.36); m.h = a + Math.PI / 2; m.ta = m.h + Math.sin(G.t + i) * 0.8; m.phase += 0.08; ctx.globalAlpha = 0.5; drawMech(m, m.x, m.y, 1.6); ctx.globalAlpha = 1; });
}
function drawMenu() {
  text('STEEL HORIZON', W / 2, 18, '#7dff3a', 5, 'center', '#0a3a0a');
  text('COMBATE MECH CENITAL 2D', W / 2, 50, '#ffd23a', 1, 'center');
  text('ELIGE MODO', W / 2, 92, '#9a9a9a', 1, 'center');
  MODES.forEach((m, i) => {
    const y = 108 + i * 22, sel = i === G.modeI;
    ctx.fillStyle = sel ? 'rgba(20,60,30,0.9)' : 'rgba(0,10,4,0.7)'; ctx.fillRect(140, y - 3, 200, 18); if (sel) { ctx.fillStyle = '#7dff3a'; ctx.fillRect(140, y - 3, 2, 18); }
    text('[' + (i + 1) + '] ' + m.name, 148, y, sel ? '#fff' : '#a8c0a8'); text(m.d, 148, y + 8, sel ? '#7fe6ff' : '#4a6a5a');
  });
  const L = [['WASD', 'MOVER (EJES DE PANTALLA)'], ['RATON', 'APUNTAR EL TORSO'], ['CLIC IZQ · CLIC DER', 'AMETRALLADORA · CAÑON (AL RECARGAR)'], ['ESPACIO', 'MISILES AL PUNTO APUNTADO'], ['FLECHAS', 'SIN RATON: APUNTAR Y DISPARAR'], ['Q / TAB · R', 'FIJAR BLANCO · SEGUIMIENTO'], ['SHIFT', 'PROPULSORES DE SALTO'], ['V · T · RUEDA', 'TERMICA · PALETA · ZOOM'], ['ESC / P', 'PAUSA'], ['MANDO Y TACTIL', 'COMPATIBLES']];
  L.forEach((l, i) => { text(l[0], W / 2 - 6, 180 + i * 7, '#7fe6ff', 1, 'right'); text(l[1], W / 2 + 6, 180 + i * 7, '#c8d0c0'); });
  if ((G.t * 2 | 0) % 2) text(TOUCH ? 'TOCA UN MODO' : 'ENTER O CLIC PARA ENTRAR EN EL HANGAR', W / 2, H - 9, '#fff', 1, 'center');
}

// ---------- hangar ----------
let HG = null;
function hangarRows() {
  const r = [{ id: 'ch', n: 'CHASIS' }, { id: 'map', n: 'MAPA' }, { id: 'time', n: 'HORA' }];
  if (MODES[G.modeI].id !== 'train') r.push({ id: 'obj', n: 'OBJETIVO' }, { id: 'diff', n: 'DIFICULTAD' });
  r.push({ id: 'go', n: '>> DESPLEGAR' }); return r;
}
function hangarChange(row, d) {
  const h = HG;
  if (row.id === 'ch') { const i = CHASSIS.findIndex(c => c.id === h.ch); h.ch = CHASSIS[(i + d + CHASSIS.length) % CHASSIS.length].id; h.cfg = defaultConfig(chassisById(h.ch)); }
  else if (row.id === 'map') G.mapI = (G.mapI + d + MAPS.length) % MAPS.length;
  else if (row.id === 'time') G.timeI = (G.timeI + d + TIMES.length) % TIMES.length;
  else if (row.id === 'obj') G.objI = (G.objI + d + OBJECTIVES.length) % OBJECTIVES.length;
  else if (row.id === 'diff') G.diffI = (G.diffI + d + DIFFS.length) % DIFFS.length;
  else return;
  SFX.sw(); saveHangar(h); saveMission();
}
const HX = 196, HY = 26, HR = 13;
function updateHangar() {
  if (!HG) HG = loadHangar();
  const rows = hangarRows(); G.hSel = clamp(G.hSel | 0, 0, rows.length - 1);
  if (pressed.arrowup || pressed.w || pressed.padu) { G.hSel = (G.hSel + rows.length - 1) % rows.length; SFX.sw(); }
  if (pressed.arrowdown || pressed.s || pressed.padd) { G.hSel = (G.hSel + 1) % rows.length; SFX.sw(); }
  const row = rows[G.hSel];
  if (pressed.arrowleft || pressed.a || pressed.padl) hangarChange(row, -1);
  if (pressed.arrowright || pressed.d || pressed.padr) hangarChange(row, 1);
  if (pressed.escape) { G.state = 'menu'; SFX.sw(); return; }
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
  const ch = chassisById(HG.ch), st = stats(ch, HG.cfg), rows = hangarRows(), mode = MODES[G.modeI]; G.hSel = clamp(G.hSel | 0, 0, rows.length - 1);
  ctx.fillStyle = 'rgba(0,6,2,0.9)'; fullRect();
  text('HANGAR · ' + mode.name, W / 2, 6, '#7dff3a', 2, 'center');
  // vista del mech
  box(4, 24, 186, 168, 'rgba(0,14,6,0.85)');
  ctx.fillStyle = 'rgba(80,255,140,0.07)'; for (let x = 8; x < 190; x += 12) ctx.fillRect(x, 26, 1, 164); for (let y = 30; y < 190; y += 12) ctx.fillRect(6, y, 182, 1);
  const pv = { ch, cfg: HG.cfg, team: 'A', h: -Math.PI / 2 + Math.sin(G.t * 0.4) * 0.5, ta: -Math.PI / 2 + Math.sin(G.t * 0.7) * 0.9, phase: G.t * 3, armor: null };
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(100, 116, 46 * ch.scale, 36 * ch.scale, 0, 0, 6.283); ctx.fill();
  drawMech(pv, 97, 108, 4.6);
  text(ch.name, 97, 168, '#fff', 2, 'center'); text(ch.cls + ' · ' + ch.tons + ' T', 97, 182, '#a8c0a8', 1, 'center');
  // filas
  rows.forEach((r, i) => {
    const y = HY + i * HR, sel = i === G.hSel;
    ctx.fillStyle = sel ? 'rgba(20,60,30,0.95)' : 'rgba(0,12,4,0.7)'; ctx.fillRect(HX, y - 2, UW - HX - 4, HR - 2); if (sel) { ctx.fillStyle = '#7dff3a'; ctx.fillRect(HX, y - 2, 2, HR - 2); }
    if (r.id === 'go') { text(r.n, HX + (UW - HX) / 2, y + 1, (G.t * 3 | 0) % 2 || !sel ? '#7fe6ff' : '#fff', 1, 'center'); return; }
    let val = '', vc = '#fff';
    if (r.id === 'ch') val = ch.name + ' (' + ch.cls + ')';
    else if (r.id === 'map') val = MAPS[G.mapI].name; else if (r.id === 'time') val = TIMES[G.timeI].name;
    else if (r.id === 'obj') val = OBJECTIVES[G.objI].name; else if (r.id === 'diff') { val = DIFFS[G.diffI].n; vc = DIFFS[G.diffI].c; }
    text(r.n, HX + 5, y + 1, sel ? '#7fe6ff' : '#6a9a7a');
    text('<', HX + 92, y + 1, sel ? '#7dff3a' : '#3a5a3a'); text(val, HX + 100, y + 1, vc); text('>', UW - 30, y + 1, sel ? '#7dff3a' : '#3a5a3a');
  });
  // armamento (depende del tamaño del chasis)
  let y0 = HY + rows.length * HR + 4;
  box(HX, y0, UW - HX - 4, 44, 'rgba(0,14,6,0.85)');
  text('ARMAMENTO', HX + 5, y0 + 4, '#7fe6ff'); text('DAÑO', HX + 150, y0 + 4, '#6a9a7a', 1, 'right'); text('ALCANCE', HX + 200, y0 + 4, '#6a9a7a', 1, 'right'); text('RECARGA', HX + 248, y0 + 4, '#6a9a7a', 1, 'right');
  const wl = [['G1', 'mg_', 'AMETRALLADORA'], ['G2', 'cn_', 'CAÑON'], ['G3', 'rkl_', 'MISILES GUIADOS X2']];
  wl.forEach(([g, k, n], i) => { const w = WEAPONS[k + ch.id], y = y0 + 13 + i * 9, gc = ['#7dff3a', '#ffd23a', '#ff9a2a'][i];
    text(g, HX + 5, y, gc); text(n, HX + 19, y, '#e8f0d0');
    text(w.count ? '2X' + w.count + 'X' + w.dmg : '' + w.dmg, HX + 150, y, '#e8f0d0', 1, 'right'); text(w.range + ' M', HX + 200, y, '#e8f0d0', 1, 'right'); text(w.cd + 'S', HX + 248, y, '#e8f0d0', 1, 'right'); });
  // estadísticas
  y0 += 48;
  box(HX, y0, UW - HX - 4, 26, 'rgba(0,14,6,0.85)');
  const S = [['VELOCIDAD', st.kph + ' KPH'], ['BLINDAJE', '' + Math.round(st.armor * ARMOR_MUL)], ['DPS', st.dps.toFixed(1)], ['DISIPACION', st.dissip.toFixed(1) + '/S'], ['SALTO', st.jumpH + ' M'], ['ALCANCE MAX', st.maxRange + ' M']];
  S.forEach((s, i) => { const x = HX + 5 + (i % 3) * 93, y = y0 + 4 + Math.floor(i / 3) * 10; text(s[0], x, y, '#6a9a7a'); text(s[1], x + 89, y, '#e8f0d0', 1, 'right'); });
  // descripción de la fila
  const r = rows[G.hSel]; let d = '';
  if (r.id === 'ch') d = 'CUANTO MAS GRANDE EL MECH, MAS DAÑO Y ALCANCE, PERO MAS LENTO';
  else if (r.id === 'map') d = MAPS[G.mapI].d; else if (r.id === 'time') d = 'ALCANCE VISUAL ' + TIMES[G.timeI].m + ' M' + (G.timeI === 2 ? ' · USA LA TERMICA (V)' : '');
  else if (r.id === 'obj') d = OBJECTIVES[G.objI].d + ' · ' + fmtT(OBJECTIVES[G.objI].time);
  else if (r.id === 'diff') d = DIFFS[G.diffI].d; else d = mode.d;
  text(d, W / 2, 212, '#c8d0c0', 1, 'center');
  const rec = store.get('rec_' + mode.id + '_' + (mode.id === 'train' ? null : OBJECTIVES[G.objI].id), 0);
  if (mode.id !== 'train' && rec) text('RECORD ' + OBJECTIVES[G.objI].name + ': ' + rec, W / 2, 234, '#7a8a7a', 1, 'center');
  text(TOUCH ? 'TOCA < > PARA CAMBIAR' : 'ARRIBA/ABAJO FILA · IZQ/DER CAMBIAR · ENTER DESPLEGAR · ESC MENU', W / 2, H - 10, '#7a8a7a', 1, 'center');
}

// ---------- pausa ----------
const PAUSE_OPTS = ['CONTINUAR', 'HANGAR', 'MENU PRINCIPAL', 'SONIDO', 'PALETA CRT', 'ZOOM'];
function pauseAction(i) {
  if (i === 0) { G.state = 'play'; } else if (i === 1) { G.state = 'hangar'; setJetSound(false); } else if (i === 2) { G.state = 'menu'; setJetSound(false); }
  else if (i === 3) toggleMute(); else if (i === 4) { PALI = (PALI + 1) % PALETTES.length; store.set('pal', PALI); } else if (i === 5) setZoom(ZI + 1);
  SFX.sw();
}
function updatePause() {
  const n = PAUSE_OPTS.length; G.pauseSel = G.pauseSel || 0;
  if (pressed.escape || pressed.p) { G.state = 'play'; return; }
  if (pressed.arrowup || pressed.w || pressed.padu) G.pauseSel = (G.pauseSel + n - 1) % n;
  if (pressed.arrowdown || pressed.s || pressed.padd) G.pauseSel = (G.pauseSel + 1) % n;
  if (pressed.h) return pauseAction(1); if (pressed.m) return pauseAction(2);
  if (pressed.enter || pressed[' ']) return pauseAction(G.pauseSel);
  const mx = umx(), my = umy();
  PAUSE_OPTS.forEach((o, i) => { const y = 90 + i * 14; if (mx > 170 && mx < 310 && my > y - 3 && my < y + 10) { if (mouse.moved > 0) G.pauseSel = i; if (pressed.lmb) pauseAction(i); } });
}
function drawPause() {
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; fullRect();
  text('PAUSA', W / 2, 50, '#7fe6ff', 4, 'center');
  PAUSE_OPTS.forEach((o, i) => {
    const y = 90 + i * 14, sel = i === G.pauseSel;
    let v = o; if (i === 3) v += ': ' + (AU.on ? 'SI' : 'NO'); if (i === 4) v += ': ' + PALETTES[PALI][0]; if (i === 5) v += ': ' + ZOOMS[ZI][2];
    ctx.fillStyle = sel ? 'rgba(20,60,30,0.95)' : 'rgba(0,12,4,0.7)'; ctx.fillRect(170, y - 3, 140, 12);
    text(v, W / 2, y, sel ? '#fff' : '#a8c0a8', 1, 'center');
  });
  text('ENTER ELEGIR · ESC CONTINUAR · H HANGAR · M MENU', W / 2, H - 20, '#7a8a7a', 1, 'center');
}

// ---------- resultado ----------
function updateResult(dt) {
  G.resultT += dt; updateFx(dt);
  if (G.resultT < 1) return;
  if (pressed.enter || pressed.lmb || pressed[' ']) { G.state = 'hangar'; SFX.sw(); }
  else if (pressed.escape) { G.state = 'menu'; SFX.sw(); }
}
function drawResult() {
  const r = G.result, a = Math.min(1, G.resultT * 1.5);
  ctx.fillStyle = `rgba(0,0,0,${0.75 * a})`; fullRect();
  text(r.win ? 'VICTORIA' : 'DERROTA', W / 2, 40, r.win ? '#7dff3a' : '#ff3a3a', 5, 'center');
  text(r.reason, W / 2, 76, '#e8f0d0', 1, 'center');
  const L = [['OBJETIVO', OBJECTIVES[G.objI].name + ' · ' + MAPS[G.mapI].name], ['TIEMPO', fmtT(r.time)], ['DERRIBOS PROPIOS', '' + r.kills], ['BONUS', '' + Math.round(r.bonus)], ['PUNTOS', '' + Math.round(r.score)], ['RECORD', '' + Math.round(r.rec)]];
  L.forEach((l, i) => { text(l[0], W / 2 - 8, 100 + i * 12, '#6a9a7a', 1, 'right'); text(l[1], W / 2 + 8, 100 + i * 12, '#fff'); });
  if (r.newRec && (G.t * 3 | 0) % 2) text('¡NUEVO RECORD!', W / 2, 178, '#ffd23a', 2, 'center');
  if (G.resultT > 1 && (G.t * 2 | 0) % 2) text(TOUCH ? 'TOCA PARA VOLVER AL HANGAR' : 'ENTER: HANGAR · ESC: MENU', W / 2, H - 14, '#fff', 1, 'center');
}
