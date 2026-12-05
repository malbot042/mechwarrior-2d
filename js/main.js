'use strict';
// =====================================================================
//  Bucle principal y máquina de estados
// =====================================================================
function update(dt) {
  pollPad();
  G.t += dt; G.frame++; crtT += dt;
  G.shake = Math.max(0, G.shake - dt * 22); G.hitMark = Math.max(0, (G.hitMark || 0) - dt); G.hurt = Math.max(0, G.hurt - dt * 0.8); G.msgT -= dt;
  if (pressed.m && !['pause', 'options', 'initials'].includes(G.state) && !(G.state === 'play' && KEYMAP.minimap === 'm')) toggleMute();
  if (AU.mus) AU.mus.gain.value = (G.state === 'play' ? 0.16 : 0.1) * OPTS.mus / 6;
  switch (G.state) {
    case 'menu': updateMenu(dt); break;
    case 'hangar': if (typeof updateMenuDemo==='function') updateMenuDemo(dt); updateHangar(); break;
    case 'play':
      if (pressed.escape || pressed.p) { G.state = 'pause'; G.pauseSel = 0; setJetSound(false); break; }
      updateMission(dt); break;
    case 'pause': updatePause(); break;
    case 'result': updateResult(dt); break;
    case 'options': if (G.optFrom !== 'pause' && typeof updateMenuDemo==='function') updateMenuDemo(dt); updateOptions(); break;
    case 'armory': if (typeof updateMenuDemo==='function') updateMenuDemo(dt); updateArmory(); break;
    case 'initials': if (typeof updateMenuDemo==='function') updateMenuDemo(dt); updateInitials(); break;
  }
}
function drawCursor() {
  if (TOUCH) return;
  const x = Math.round(mouse.x), y = Math.round(mouse.y);
  ctx.fillStyle = '#000'; ctx.fillRect(x - 1, y - 1, 3, 9); ctx.fillRect(x - 1, y - 1, 7, 3);
  ctx.fillStyle = '#7dff3a'; ctx.fillRect(x, y, 1, 7); ctx.fillRect(x, y, 5, 1); ctx.fillRect(x + 1, y + 1, 2, 2);
}
function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  crtStatic = 0;
  if (G.state === 'menu') { drawTitleBG(); ui(drawMenu); drawCursor(); }
  else if (G.state === 'hangar') { drawTitleBG(); ui(drawHangar); drawCursor(); }
  else if (G.state === 'armory') { drawTitleBG(); ui(drawArmory); drawCursor(); }
  else if (G.state === 'initials') { drawTitleBG(); ui(drawInitials); drawCursor(); }
  else if (G.state === 'options' && G.optFrom !== 'pause') { drawTitleBG(); ui(drawOptions); drawCursor(); }
  else {
    drawWorld(); drawHUD();
    if (G.state === 'pause') { ui(drawPause); drawCursor(); }
    if (G.state === 'options') { ui(drawOptions); drawCursor(); }
    if (G.state === 'result') { ui(drawResult); drawCursor(); }
  }
  if (TOUCH && innerHeight > innerWidth * 1.05) { ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, W, H); text('GIRA EL MOVIL', W / 2, H / 2 - 10, '#ffd23a', 3, 'center'); text('SE JUEGA EN HORIZONTAL', W / 2, H / 2 + 14, '#c8d0c0', 1, 'center'); }
}
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;   // el primer fotograma puede llegar con marca anterior
  try { layoutVP(); update(dt); render(); post(); }
  catch (err) { console.error(err); }
  pressed = {}; mouse.wheel = 0; mouse.moved = 0;
  requestAnimationFrame(frame);
}
// arranque directo para pruebas: index.html?demo=battle&obj=1&map=3&time=2&combat=1&thermal=1  ·  ?screen=hangar|armory|options
(function demo() {
  if (typeof location === 'undefined') return;
  const q = new URLSearchParams(location.search), num = (k, f) => { if (q.has(k)) G[f] = +q.get(k); };
  num('map', 'mapI'); num('time', 'timeI'); num('obj', 'objI'); num('diff', 'diffI');
  // ch: chasis o vehículo del jugador (halcon … goliat, inf, tank, heli, plane)
  if (q.get('ch') && (VEH[q.get('ch')] || CHASSIS.some(c => c.id === q.get('ch')))) { store.set('hangar', { ch: q.get('ch') }); HG = null; }
  const scr = q.get('screen'); if (scr === 'hangar' || scr === 'armory' || scr === 'options' || scr === 'menu') { const i = MODES.findIndex(x => x.id === q.get('mode')); if (i >= 0) G.modeI = i; G.state = scr; if (scr === 'options') G.optFrom = 'menu'; return; }
  const i = MODES.findIndex(x => x.id === q.get('demo')); if (i < 0) return;
  G.modeI = i; startMission();
  if (q.get('thermal')) G.thermal = true;
  for (let i = 0, n = +(q.get('warp') || 0); i < n && G.state === 'play'; i++) { update(1 / 60); pressed = {}; mouse.moved = 0; }
  if (q.get('dbg')) setInterval(() => { const p = player; document.title = p ? JSON.stringify({ spd: p.spd, vx: p.vx, vy: p.vy, x: p.x, y: p.y, z: p.z, h: p.h, ta: p.ta, air: p.air, mx: mouse.x, my: mouse.y }) : 'no player'; }, 300);
})();
requestAnimationFrame(frame);
// acceso para depuración desde la consola
window.__MW = { G, get ents() { return ents; }, get player() { return player; }, get world() { return world; }, startMission, update, render };
