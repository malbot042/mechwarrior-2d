'use strict';
// =====================================================================
//  Bucle principal y máquina de estados
// =====================================================================
function update(dt) {
  pollPad();
  G.t += dt; G.frame++; crtT += dt;
  G.shake = Math.max(0, G.shake - dt * 22); G.hurt = Math.max(0, G.hurt - dt * 0.8); G.msgT -= dt;
  if (pressed.m && G.state !== 'pause') toggleMute();
  if (AU.mus) AU.mus.gain.value = G.state === 'play' ? 0.16 : 0.1;
  switch (G.state) {
    case 'menu': updateMenu(); break;
    case 'hangar': updateHangar(); break;
    case 'play':
      if (pressed.escape || pressed.p) { G.state = 'pause'; G.pauseSel = 0; setJetSound(false); break; }
      updateMission(dt); break;
    case 'pause': updatePause(); break;
    case 'result': updateResult(dt); break;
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
  else {
    if (G.view === 'map' && G.strat) drawStrategyMap(); else { drawWorld(); drawHUD(); }
    if (G.state === 'pause') { ui(drawPause); drawCursor(); }
    if (G.state === 'result') { ui(drawResult); drawCursor(); }
  }
  if (TOUCH && innerHeight > innerWidth * 1.05) { ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, W, H); text('GIRA EL MOVIL', W / 2, H / 2 - 10, '#ffd23a', 3, 'center'); text('SE JUEGA EN HORIZONTAL', W / 2, H / 2 + 14, '#c8d0c0', 1, 'center'); }
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try { update(dt); render(); post(); }
  catch (err) { console.error(err); }
  pressed = {}; mouse.wheel = 0; mouse.moved = 0;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// acceso para depuración desde la consola
window.__MW = { G, get ents() { return ents; }, get player() { return player; }, get world() { return world; }, startMission, update, render };
