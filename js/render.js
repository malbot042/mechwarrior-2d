'use strict';
// =====================================================================
//  Render: sprites cenitales, mundo, luz nocturna, visión térmica, HUD
// =====================================================================
const LIT = [];
const IRON = [[0, [0, 0, 0]], [0.25, [58, 10, 106]], [0.5, [192, 32, 90]], [0.7, [255, 122, 16]], [0.9, [255, 224, 96]], [1, [255, 255, 255]]];
function ironbow(t) { t = clamp(t, 0, 1); for (let i = 1; i < IRON.length; i++) if (t <= IRON[i][0]) { const a = IRON[i - 1], b = IRON[i], k = (t - a[0]) / (b[0] - a[0]); return `rgb(${lerp(a[1][0], b[1][0], k) | 0},${lerp(a[1][1], b[1][1], k) | 0},${lerp(a[1][2], b[1][2], k) | 0})`; } return '#fff'; }

// ---------- sprites ----------
const WPN_LOOK = { laserS: [0.45, 1, 'l'], laser: [0.55, 1.2, 'l'], laserL: [0.75, 1.6, 'l'], ppc: [0.8, 1.8, 'p'], ac5: [0.9, 1.6, 'a'], ac10: [1.0, 2.4, 'a'], srm4: [0, 0, 'm'], lrm6: [0, 0, 'm'], lrm10: [0, 0, 'm'] };
function mechParts(m) {
  const r = 9 * m.ch.scale, C = m.ch.colors, tc = TEAMCOL[m.team] || TEAMCOL.A, arm = m.armor || m.ch.armor, legs = [], tor = [];
  const P = (list, c, x, y, w, h) => list.push([c, x * r, y * r, w * r, h * r]);
  const st = Math.sin(m.phase || 0) * 0.42;
  P(legs, C.dark, -0.42 + st, -0.66, 0.84, 0.34); P(legs, C.dark, -0.42 - st, 0.32, 0.84, 0.34);
  P(legs, shade(C.base, -0.25), -0.22 + st * 0.6, -0.58, 0.42, 0.2); P(legs, shade(C.base, -0.25), -0.22 - st * 0.6, 0.38, 0.42, 0.2);
  P(legs, C.dark, -0.3, -0.42, 0.6, 0.84);
  for (const s of [-1, 1]) {
    const T = s < 0 ? 'LT' : 'RT', A = s < 0 ? 'LA' : 'RA';
    if (arm[T] > 0) { P(tor, C.base, -0.42, s < 0 ? -0.74 : 0.36, 0.82, 0.38); P(tor, shade(C.base, 0.18), -0.42, s < 0 ? -0.74 : 0.36, 0.82, 0.07); }
    if (arm[A] > 0) { P(tor, shade(C.base, -0.12), -0.3, s < 0 ? -1.1 : 0.76, 0.85, 0.34); P(tor, C.accent, -0.3, s < 0 ? -1.1 : 0.76, 0.2, 0.34); }
  }
  P(tor, C.base, -0.52, -0.38, 1.06, 0.76); P(tor, shade(C.base, 0.22), -0.52, -0.38, 1.06, 0.08);
  P(tor, tc.acc, -0.36, -0.3, 0.2, 0.6); P(tor, tc.glass, 0.3, -0.17, 0.24, 0.34); P(tor, '#ffffff', 0.44, -0.12, 0.06, 0.1);
  // armas visibles
  const cfg = m.cfg || {};
  for (const mt of MOUNTS) {
    const s = cfg[mt]; if (!s || !s.w || arm[mt] <= 0 || ((mt === 'LA' && arm.LT <= 0) || (mt === 'RA' && arm.RT <= 0))) continue;
    const L = (WEAPONS[s.w] && WEAPONS[s.w].look) || WPN_LOOK[s.w]; if (!L) continue;
    const yc = mt === 'LA' ? -0.93 : mt === 'RA' ? 0.93 : mt === 'LT' ? -0.55 : 0.55, x0 = mt === 'LA' || mt === 'RA' ? 0.55 : 0.4;
    if (L[2] === 'm') { const n = WEAPONS[s.w].count, cols = n > 6 ? 3 : 2, rows = Math.ceil(n / cols / 1.5); P(tor, '#3a3a36', x0 - 0.42, yc - 0.17, 0.44, 0.34); for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) P(tor, '#141414', x0 - 0.36 + i * 0.13, yc - 0.12 + j * 0.14, 0.08, 0.08); P(tor, '#d03a2a', x0 - 0.06, yc - 0.17, 0.05, 0.34); }
    else { const len = L[0], w = L[1] / r; P(tor, '#2a2a28', x0, yc - w / 2, len, w); P(tor, L[2] === 'l' ? WEAPONS[s.w].color : L[2] === 'p' ? '#70d0ff' : '#8a8a80', x0 + len - 0.08, yc - w / 2, 0.08, w);
      if (L[2] === 'p') { P(tor, '#70d0ff', x0 + 0.15, yc - w / 2 - 0.05, 0.08, w + 0.1); P(tor, '#70d0ff', x0 + 0.35, yc - w / 2 - 0.05, 0.08, w + 0.1); }
      if (L[2] === 'a') P(tor, '#5a5a54', x0 + len - 0.16, yc - w / 2 - 0.04, 0.12, w + 0.08);
      if (L[2] === 'g') { P(tor, '#2a2a28', x0, yc + w / 2 + 0.03, len * 0.9, w * 0.8); P(tor, '#6a6a60', x0 - 0.05, yc - 0.12, 0.18, 0.24); } }
  }
  return { legs, tor };
}
function drawParts(list, col, sil) {
  if (!sil) { ctx.fillStyle = 'rgba(0,0,0,0.9)'; for (const p of list) ctx.fillRect(p[1] - 0.8, p[2] - 0.8, p[3] + 1.6, p[4] + 1.6); }
  for (const p of list) { ctx.fillStyle = col(p[0]); ctx.fillRect(p[1], p[2], p[3], p[4]); }
}
function drawMech(m, x, y, s = 1, opt = {}) {
  const parts = mechParts(m), fl = m.flash > 0;
  const col = c => opt.sil || (fl ? '#ffffff' : opt.dead ? shade(c, -0.6) : c);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.save(); ctx.rotate(m.h); drawParts(parts.legs, col, opt.sil); ctx.restore();
  ctx.save(); ctx.rotate(m.ta); drawParts(parts.tor, col, opt.sil); ctx.restore();
  ctx.restore();
}
function drawTank(e, x, y, opt = {}) {
  const tc = TEAMCOL[e.team], fl = e.flash > 0, col = c => opt.sil || (fl ? '#fff' : opt.dead ? shade(c, -0.6) : c);
  ctx.save(); ctx.translate(x, y); ctx.rotate(e.h);
  ctx.fillStyle = col('#1a1a16'); ctx.fillRect(-8, -7, 16, 3); ctx.fillRect(-8, 4, 16, 3);
  ctx.fillStyle = col('#5a5e44'); ctx.fillRect(-7, -5, 14, 10); ctx.fillStyle = col(tc.acc); ctx.fillRect(-6, -1, 3, 2);
  ctx.rotate(e.ta - e.h); ctx.fillStyle = col('#3a3e2c'); ctx.fillRect(-3, -3, 7, 6); ctx.fillStyle = col('#2a2a24'); ctx.fillRect(3, -1, 8, 2);
  ctx.restore();
}
function drawTruck(e, x, y, opt = {}) {
  const fl = e.flash > 0, col = c => opt.sil || (fl ? '#fff' : opt.dead ? shade(c, -0.6) : c);
  ctx.save(); ctx.translate(x, y); ctx.rotate(e.h);
  ctx.fillStyle = col('#000'); ctx.fillRect(-9, -5, 18, 10);
  ctx.fillStyle = col('#5a6a7a'); ctx.fillRect(-8, -4, 11, 8); ctx.fillStyle = col('#8ac8ff'); ctx.fillRect(-7, -3, 9, 1);
  ctx.fillStyle = col('#3a8ae0'); ctx.fillRect(4, -4, 4, 8); ctx.fillStyle = col('#50ffd8'); ctx.fillRect(7, -3, 1, 6);
  ctx.restore();
}
function drawTurret(e, x, y, opt = {}) {
  const fl = e.flash > 0, col = c => opt.sil || (fl ? '#fff' : opt.dead ? shade(c, -0.6) : c), tc = TEAMCOL[e.team];
  ctx.fillStyle = col('#000'); ctx.fillRect(x - 8, y - 8, 16, 16); ctx.fillStyle = col('#4a4a44'); ctx.fillRect(x - 7, y - 7, 14, 14);
  ctx.fillStyle = col('#5e5e56'); ctx.fillRect(x - 7, y - 7, 14, 2); ctx.fillStyle = col(tc.acc); ctx.fillRect(x - 7, y + 5, 14, 2);
  ctx.save(); ctx.translate(x, y); ctx.rotate(e.ta); ctx.fillStyle = col('#2e2e2a'); ctx.beginPath(); ctx.arc(0, 0, 5, 0, 6.283); ctx.fill();
  ctx.fillStyle = col('#1a1a18'); ctx.fillRect(3, -2, 10, 2); ctx.fillRect(3, 1, 8, 1); ctx.restore();
  if (!opt.dead && !opt.sil && e.hp < e.maxHp) bar(x - 8, y - 12, 16, 2, e.hp / e.maxHp, '#ff5a3a', '#300');
}
function drawHeli(e, x, y, opt = {}) {
  const fl = e.flash > 0, col = c => opt.sil || (fl ? '#fff' : opt.dead ? shade(c, -0.6) : c), tc = TEAMCOL[e.team];
  const k = opt.dead ? 1 : 1.15;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(e.h);
  ctx.fillStyle = col('#000'); ctx.fillRect(-12, -1.5, 10, 3); ctx.beginPath(); ctx.ellipse(1, 0, 7, 4.5, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = col('#4a5a3a'); ctx.fillRect(-12, -1, 10, 2); ctx.beginPath(); ctx.ellipse(1, 0, 6, 3.6, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = col('#8ad0ff'); ctx.fillRect(4, -2, 2, 4); ctx.fillStyle = col(tc.acc); ctx.fillRect(-11, -3, 2, 6);
  if (!opt.dead) { ctx.strokeStyle = opt.sil || 'rgba(200,200,190,0.55)'; ctx.lineWidth = 1; const a = e.phase; for (let i = 0; i < 2; i++) { const b = a + i * Math.PI / 2; ctx.beginPath(); ctx.moveTo(1 - Math.cos(b) * 11, -Math.sin(b) * 11); ctx.lineTo(1 + Math.cos(b) * 11, Math.sin(b) * 11); ctx.stroke(); } }
  ctx.restore();
}
// escuadra de infantería: hasta 4 soldados (desaparecen según pierde salud)
const INF_F = [[3, 0], [-1, -3.5], [-1, 3.5], [-5, 0]];
function drawInf(e, x, y, opt = {}) {
  const n = opt.n != null ? opt.n : Math.max(1, Math.ceil(e.hp / e.maxHp * 4 - 0.01)), tc = TEAMCOL[e.team] || TEAMCOL.A, fl = e.flash > 0;
  const col = c => opt.sil || (fl ? '#fff' : c), c = Math.cos(e.h), s = Math.sin(e.h), ca = Math.cos(e.ta), sa = Math.sin(e.ta), k = opt.k || 1;
  for (let i = 0; i < n; i++) {
    const b = e.spd > 2 ? Math.sin((e.phase || 0) * 2 + i * 1.7) * 0.7 : 0, fx = (INF_F[i][0] + b) * k, fy = INF_F[i][1] * k;
    const sx = Math.round(x + c * fx - s * fy), sy = Math.round(y + s * fx + c * fy);
    ctx.fillStyle = col('#1a1a14'); ctx.fillRect(sx + Math.round(ca * 2 * k), sy + Math.round(sa * 2 * k), k, k); ctx.fillRect(sx + Math.round(ca * 3 * k), sy + Math.round(sa * 3 * k), k, k);
    ctx.fillStyle = col('#000'); ctx.fillRect(sx - k, sy - k, 3 * k, 3 * k);
    ctx.fillStyle = col('#5a6040'); ctx.fillRect(sx - k + (k > 1 ? 1 : 0), sy - k + (k > 1 ? 1 : 0), 2 * k, 2 * k);
    ctx.fillStyle = col(tc.lt); ctx.fillRect(sx, sy, k, k);
  }
}
// avión: ala delta, se inclina al girar
function drawPlane(e, x, y, opt = {}) {
  const fl = e.flash > 0, col = c => opt.sil || (fl ? '#fff' : opt.dead ? shade(c, -0.6) : c), tc = TEAMCOL[e.team] || TEAMCOL.A, k = opt.k || 1.15;
  ctx.save(); ctx.translate(x, y); ctx.rotate(e.h); ctx.scale(k, k * (1 - Math.abs(e.bank || 0) * 0.25));
  const poly = (pts, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fill(); };
  poly([[11, 0], [-5, -10], [-8, -10], [-6, -3], [-10, -5], [-10, 5], [-6, 3], [-8, 10], [-5, 10]], col('#000'));
  poly([[9, 0], [-5, -9], [-7, -9], [-5, -2], [-9, -4], [-9, 4], [-5, 2], [-7, 9], [-5, 9]], col('#62685e'));
  ctx.fillStyle = col('#7a8076'); ctx.fillRect(-8, -1.5, 16, 3);
  ctx.fillStyle = col(tc.acc); ctx.fillRect(-7, -9, 2, 2); ctx.fillRect(-7, 7, 2, 2);
  ctx.fillStyle = col('#8ad0ff'); ctx.fillRect(3, -1, 3, 2);
  if (!opt.dead && !opt.sil && (e.thr || 0) > 0.8) { ctx.fillStyle = (G.t * 20 | 0) % 2 ? '#ffd040' : '#ff7a20'; ctx.fillRect(-11, -1, 2, 2); }
  ctx.restore();
}
function drawPickup(p) {
  if (p.ttl < 4 && (G.t * 8 | 0) % 2) return;
  const x = Math.round(p.x), y = Math.round(p.y - 2 + Math.sin(p.t * 4) * 1.5), c = PICK_INFO[p.type][1];
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x - 4, y + 5, 9, 2);
  ctx.fillStyle = '#000'; ctx.fillRect(x - 5, y - 5, 11, 11); ctx.fillStyle = '#3a3a30'; ctx.fillRect(x - 4, y - 4, 9, 9); ctx.fillStyle = c;
  if (p.type === 'rep') { ctx.fillRect(x - 1, y - 3, 3, 7); ctx.fillRect(x - 3, y - 1, 7, 3); }
  else { ctx.fillRect(x, y - 3, 1, 7); ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x - 2, y - 2, 1, 1); ctx.fillRect(x + 2, y - 2, 1, 1); ctx.fillRect(x - 2, y + 2, 1, 1); ctx.fillRect(x + 2, y + 2, 1, 1); }
  LIT.push({ x: p.x, y: p.y, r: 22, i: 0.5, c: p.type === 'rep' ? 'g' : 'b', ci: 0.2 });
}
function drawMinimap(x, y, mw = 72, vw = W, vh = H) {
  const k = mw / world.w, mh = Math.round(world.h * k);
  box(x - 2, y - 2, mw + 4, mh + 4, 'rgba(0,10,4,0.85)');
  ctx.globalAlpha = 0.85; ctx.imageSmoothingEnabled = false; ctx.drawImage(world.mini, x, y, mw, mh); ctx.globalAlpha = 1;
  const dot = (wx, wy, c, s = 2) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + wx / TS * k - s / 2), Math.round(y + wy / TS * k - s / 2), s, s); };
  for (const q of world.points) dot(q.x, q.y, capColor(q), 4);
  if (world.extract) dot(world.extract.x, world.extract.y, (G.t * 3 | 0) % 2 ? '#6dff4a' : '#2a7d14', 4);
  for (const p of pickups) dot(p.x, p.y, '#ffd23a', 1);
  for (const e of ents) { if (!e.alive || e === player) continue; if (e.team === 'A') dot(e.x, e.y, e.kind === 'truck' ? '#c8e8ff' : '#5aa0ff'); else if (shouldDraw(e)) dot(e.x, e.y, (G.t * 6 | 0) % 2 ? '#ff3a3a' : '#a01010'); }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.strokeRect(Math.round(x + G.cam.x / TS * k) + 0.5, Math.round(y + G.cam.y / TS * k) + 0.5, Math.round(vw / TS * k), Math.round(vh / TS * k));
  if (player && player.alive && (G.t * 4 | 0) % 2) dot(player.x, player.y, '#ffffff', 3);
}
function drawTargetEnt(e, x, y, opt = {}) {
  const fl = e.flash > 0, col = c => opt.sil || (fl ? '#fff' : c);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x + 2, y + 3, 6, 0, 6.283); ctx.fill();
  for (const [r, c] of [[6, '#e8e8e0'], [4.5, '#d02020'], [3, '#e8e8e0'], [1.5, '#d02020']]) { ctx.fillStyle = col(c); ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }
  if (G.trainArmed) { ctx.fillStyle = (G.t * 4 | 0) % 2 ? '#ff3a1a' : '#5a1a10'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 9, 2, 2); }
}
function drawEnt(e, opt = {}) {
  const k = 1 + (e.z || 0) / 70;
  if (e.kind === 'mech') drawMech(e, e.x, e.y, k, opt);
  else if (e.kind === 'tank') drawTank(e, e.x, e.y, opt);
  else if (e.kind === 'truck') drawTruck(e, e.x, e.y, opt);
  else if (e.kind === 'turret') drawTurret(e, e.x, e.y, opt);
  else if (e.kind === 'heli') drawHeli(e, e.x, e.y - 6, opt);
  else if (e.kind === 'plane') drawPlane(e, e.x, e.y - 10, opt);
  else if (e.kind === 'inf') drawInf(e, e.x, e.y, opt);
  else drawTargetEnt(e, e.x, e.y, opt);
}
function drawShadow(e) {
  if (e.kind === 'target') return;
  const z = e.z || 0, gh = groundH(e.x, e.y), dz = Math.max(0, z - gh), ox = 2 + dz * 0.4, oy = 3 + dz * 0.6, r = e.r * (1 + dz / 90);
  ctx.fillStyle = `rgba(0,0,0,${clamp(0.4 - dz / 120, 0.12, 0.4)})`; ctx.beginPath(); ctx.ellipse(e.x + ox, e.y + oy, r, r * 0.8, 0, 0, 6.283); ctx.fill();
}

// ---------- mundo ----------
function shouldDraw(o) {
  if (o.team === 'A' || G.mode === 'train') return true;
  return visToA(o);
}
// dibuja el mundo
function drawWorld(scale = 1) {
  if (scale === 1) return drawWorldView();
  const sW = W, sH = H; W = sW / scale; H = sH / scale;
  if (lightC.width < Math.ceil(W) || lightC.height < Math.ceil(H)) { lightC.width = Math.ceil(W); lightC.height = Math.ceil(H); }
  ctx.save(); ctx.scale(scale, scale);
  try { return drawWorldView(true); } finally { ctx.restore(); W = sW; H = sH; }
}
function drawWorldView(map) {
  LIT.length = 0;
  const sh = map ? 0 : G.shake, sx = (Math.random() - 0.5) * sh * 2, sy = (Math.random() - 0.5) * sh * 2;
  G.kx *= 0.8; G.ky *= 0.8;
  const cx = map ? G.cam.x : Math.round(G.cam.x + sx + G.kx), cy = map ? G.cam.y : Math.round(G.cam.y + sy + G.ky);
  const th = G.thermal;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath(); ctx.rect(VPX, VPY, VPW, VPH); ctx.clip();
  ctx.translate(VPX - cx, VPY - cy);
  const x0 = Math.max(0, cx), y0 = Math.max(0, cy), x1 = Math.min(world.canvas.width, cx + VPW), y1 = Math.min(world.canvas.height, cy + VPH);
  if (x1 > x0 && y1 > y0) { ctx.drawImage(world.canvas, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); ctx.drawImage(world.decal, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); }
  // agua viva
  const tx0 = Math.floor(cx / TS), tx1 = Math.floor((cx + VPW) / TS), ty0 = Math.floor(cy / TS), ty1 = Math.floor((cy + VPH) / TS);
  ctx.fillStyle = world.pal.water[2];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (tget(tx, ty) !== T_WA) continue; const X = tx * TS, Y = ty * TS;
    for (let j = 3; j < 14; j += 5) { const o = (Math.sin(G.t * 1.6 + tx * 1.3 + ty * 0.7 + j) * 5 + 6) | 0; ctx.globalAlpha = 0.35; ctx.fillRect(X + o, Y + j, 4, 1); }
    ctx.globalAlpha = 1;
  }
  drawObjectivesWorld();
  for (const p of pickups) drawPickup(p);
  // restos
  for (const w of wrecks) { if (w.kind === 'mech') drawMech({ ch: w.ch, cfg: w.cfg, team: w.team, h: w.h, ta: w.ta, armor: w.armor, phase: 0 }, w.x, w.y, 0.95, { dead: true }); else if (w.kind === 'tank') drawTank({ team: w.team, h: w.h, ta: w.ta }, w.x, w.y, { dead: true }); else if (w.kind === 'turret') drawTurret({ team: w.team, ta: w.ta }, w.x, w.y, { dead: true }); else if (w.kind === 'heli') drawHeli({ team: w.team, h: w.h }, w.x, w.y, { dead: true }); else if (w.kind === 'plane') drawPlane({ team: w.team, h: w.h }, w.x, w.y, { dead: true, k: 1 }); else drawTruck({ h: w.h }, w.x, w.y, { dead: true }); if (w.t < w.burn) LIT.push({ x: w.x, y: w.y, r: 26, i: 0.5, c: 'o', ci: 0.18 * (1 - w.t / w.burn) }); }
  // sombras y vehículos
  const vis = ents.filter(e => e.alive && shouldDraw(e) && e.x > cx - 40 && e.x < cx + W + 40 && e.y > cy - 40 && e.y < cy + H + 40).sort((a, b) => (a.z || 0) - (b.z || 0));
  for (const e of vis) drawShadow(e);
  for (const e of vis) {
    drawEnt(e);
    if ((e.kind === 'mech' || e.sid) && e.team === 'A' && !e.isPlayer) { const k = 1 + (e.z || 0) / 70; ctx.fillStyle = '#5aa0ff'; const yy = Math.round(e.y - e.r * 1.4 * k - 4); ctx.fillRect(Math.round(e.x) - 2, yy, 5, 1); ctx.fillRect(Math.round(e.x) - 1, yy + 1, 3, 1); ctx.fillRect(Math.round(e.x), yy + 2, 1, 1); }
    if (e.isPlayer) { ctx.strokeStyle = 'rgba(125,255,58,0.35)'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 1.45, 0, 6.283); ctx.stroke(); }
  }
  // contactos de radar no visibles (recuadro punteado)
  if (player && player.alive) for (const e of ents) {
    if (!e.alive || e.team === 'A' || shouldDraw(e) || e.kind === 'target') continue;
    if (Math.hypot(e.x - player.x, e.y - player.y) > RADAR_R || e.x < cx || e.x > cx + W || e.y < cy || e.y > cy + H) continue;
    ctx.strokeStyle = 'rgba(255,90,60,0.45)'; ctx.setLineDash([2, 3]); ctx.strokeRect(Math.round(e.x - e.r) + 0.5, Math.round(e.y - e.r) + 0.5, e.r * 2, e.r * 2); ctx.setLineDash([]);
  }
  // cápsulas de eyección
  for (const p of pods) { const yy = p.y - p.z * 0.5; ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) + 1, 5, 2); if (p.t > 0.8 && p.z > 0) { ctx.fillStyle = p.team === 'A' ? '#e8e8e0' : '#ffb070'; ctx.beginPath(); ctx.arc(p.x, yy - 6, 6, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#888'; ctx.beginPath(); ctx.moveTo(p.x - 6, yy - 6); ctx.lineTo(p.x, yy); ctx.lineTo(p.x + 6, yy - 6); ctx.stroke(); } ctx.fillStyle = '#c8c8c0'; ctx.fillRect(Math.round(p.x) - 1, Math.round(yy) - 1, 3, 4); ctx.fillStyle = TEAMCOL[p.team].acc; ctx.fillRect(Math.round(p.x) - 1, Math.round(yy), 3, 1); }
  // cortina de humo (bloquea visión)
  for (const s of smokes) {
    const k = clamp(s.life / 2, 0, 1) * clamp((s.max - s.life) / 0.8, 0, 1);
    ctx.globalAlpha = 0.26 * k; ctx.fillStyle = '#9a9a92';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 0.16 * k; ctx.fillStyle = '#cfcfc6';
    ctx.beginPath(); ctx.arc(s.x - s.r * 0.2, s.y - s.r * 0.15, s.r * 0.68, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const p of parts) { if (p.glow) continue; ctx.globalAlpha = p.fade ? clamp(p.life / p.max * 1.5, 0, 1) * (p.smoke ? 0.55 : 1) : 1; ctx.fillStyle = p.c; const s = p.sz; ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s); }
  ctx.globalAlpha = 1;
  ctx.restore();
  // luces
  const dark = TIMES[G.timeI].dark;
  for (const e of vis) {
    if (e.kind === 'target') continue;
    const ca = Math.cos(e.ta), sa = Math.sin(e.ta), main = e.isPlayer ? 1 : 0.5;
    LIT.push({ x: e.x, y: e.y, r: e.r * 3, i: 0.5 * main });
    if (e.kind === 'mech' || e.kind === 'tank') { LIT.push({ x: e.x + ca * 40, y: e.y + sa * 40, r: 36, i: 0.6 * main }); LIT.push({ x: e.x + ca * 90, y: e.y + sa * 90, r: 50, i: 0.5 * main }); if (e.isPlayer) LIT.push({ x: e.x + ca * 150, y: e.y + sa * 150, r: 60, i: 0.35 }); }
    if (e.jetVis) LIT.push({ x: e.x, y: e.y, r: 40, i: 0.8, c: 'o', ci: 0.3 });
  }
  if (player && player.alive) LIT.push({ x: player.x, y: player.y, r: 120, i: 0.55 });
  for (const f of flashes) { const k = f.life / f.max; LIT.push({ x: f.x, y: f.y, r: f.r, i: k, c: f.c, ci: 0.5 * k }); }
  for (const b of beams) { const k = b.life / b.max; LIT.push({ x: b.x1, y: b.y1, r: 26, i: k, c: b.glow, ci: 0.35 * k }); LIT.push({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, r: 30, i: 0.5 * k, c: b.glow, ci: 0.15 * k }); }
  for (const q of projs) if (!(q.delay > 0)) LIT.push(q.type === 'missile' ? { x: q.x, y: q.y, r: 14, i: 0.5, c: 'o', ci: 0.12 } : { x: q.x, y: q.y, r: q.type === 'bolt' ? 30 : 14, i: 0.6, c: q.glow, ci: q.type === 'bolt' ? 0.35 : 0.15 });
  for (const p of world.points) LIT.push({ x: p.x, y: p.y, r: 60, i: 0.5, c: capColor(p, true), ci: 0.12 });
  if (th) drawThermal(cx, cy, vis);
  else if (dark > 0) {
    lctx.globalCompositeOperation = 'source-over'; lctx.globalAlpha = 1; lctx.clearRect(0, 0, W, H);
    lctx.fillStyle = G.timeI === 1 ? `rgba(40,12,0,${dark})` : `rgba(2,4,14,${dark})`; lctx.fillRect(VPX, VPY, VPW, VPH);
    lctx.globalCompositeOperation = 'destination-out';
    for (const l of LIT) { lctx.globalAlpha = Math.min(1, l.i); lctx.drawImage(LS, VPX + l.x - cx - l.r, VPY + l.y - cy - l.r, l.r * 2, l.r * 2); }
    lctx.globalAlpha = 1; ctx.drawImage(lightC, 0, 0);
    if (G.timeI === 1) { ctx.fillStyle = 'rgba(255,110,30,0.08)'; ctx.fillRect(VPX, VPY, VPW, VPH); }
  }
  ctx.globalCompositeOperation = 'lighter';
  if (!th) for (const l of LIT) { if (!l.c) continue; ctx.globalAlpha = Math.min(1, l.ci || 0.2) * (dark > 0 ? 1 : 0.5); ctx.drawImage(GL[l.c], VPX + l.x - cx - l.r, VPY + l.y - cy - l.r, l.r * 2, l.r * 2); }
  ctx.globalAlpha = 1;
  // pasada emisiva
  ctx.save(); ctx.translate(VPX - cx, VPY - cy);
  for (const b of beams) { const k = b.life / b.max; ctx.globalAlpha = k; ctx.strokeStyle = b.col; ctx.lineWidth = b.w + 1.5; ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(0.6, b.w * 0.5); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
  for (const q of projs) {
    if (q.delay > 0) continue;
    if (q.type === 'bolt') { ctx.fillStyle = '#2a8ad0'; ctx.fillRect(Math.round(q.x - 3), Math.round(q.y - 3), 6, 6); ctx.fillStyle = '#dffaff'; ctx.fillRect(Math.round(q.x - 1.5), Math.round(q.y - 1.5), 3, 3); }
    else if (q.type === 'shell') { ctx.strokeStyle = q.col; ctx.lineWidth = q.size; ctx.beginPath(); ctx.moveTo(q.x - q.vx * 0.02, q.y - q.vy * 0.02); ctx.lineTo(q.x, q.y); ctx.stroke(); ctx.lineWidth = 1; }
    else { const k = q.lrm ? 1 + q.alt / 40 : 1, yy = q.y - (q.lrm ? q.alt * 0.25 : 0); ctx.fillStyle = '#ffc040'; ctx.fillRect(Math.round(q.x - 1), Math.round(yy - 1), 2 * k, 2 * k); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(q.x), Math.round(yy), 1, 1); }
  }
  for (const p of parts) { if (!p.glow) continue; ctx.globalAlpha = clamp(p.life / p.max * 1.4, 0, 1); ctx.fillStyle = p.c; const s = p.sz; ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s); }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawAmbient(cx, cy);
  for (const p of popups) { ctx.globalAlpha = clamp(p.life * 2, 0, 1); text(p.txt, VPX + p.x - cx, VPY + p.y - cy, p.c, 1, 'center'); }
  ctx.globalAlpha = 1;
  if (G.hurt > 0) { ctx.fillStyle = `rgba(255,0,0,${G.hurt})`; ctx.fillRect(VPX, VPY, VPW, VPH); }
  if (player && player.alive && (player.kind === 'mech' ? player.armor.CT / player.maxArmor.CT : player.hp / player.maxHp) < 0.3) { const a = 0.12 + Math.sin(G.t * 6) * 0.08; ctx.fillStyle = `rgba(200,0,0,${a})`; ctx.fillRect(VPX, VPY, VPW, 4); ctx.fillRect(VPX, VPY + VPH - 4, VPW, 4); ctx.fillRect(VPX, VPY, 4, VPH); ctx.fillRect(VPX + VPW - 4, VPY, 4, VPH); }
  return { cx, cy };
}
function drawThermal(cx, cy, vis) {
  ctx.fillStyle = 'rgba(8,0,26,0.84)'; ctx.fillRect(VPX, VPY, VPW, VPH);
  ctx.save(); ctx.translate(VPX - cx, VPY - cy);
  for (const w of wrecks) { const k = clamp(1 - w.t / (w.burn * 2), 0, 1); if (k <= 0) continue; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 * k; ctx.drawImage(GL.o, w.x - 24, w.y - 24, 48, 48); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
  for (const e of vis) {
    if (e.kind === 'target') { drawEnt(e, { sil: ironbow(0.35) }); continue; }
    const h = e.kind === 'mech' ? 0.45 + e.heat / 180 + (e.jetVis ? 0.2 : 0) : 0.5;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(GL.o, e.x - e.r * 2.5, e.y - e.r * 2.5, e.r * 5, e.r * 5); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    drawEnt(e, { sil: ironbow(h) });
  }
  // a través del follaje: también los ocultos en el bosque que ve la térmica
  if (player && player.alive) for (const e of ents) { if (!e.alive || vis.includes(e) || e.team === 'A' || !visToPlayer(e)) continue; drawEnt(e, { sil: ironbow(0.5 + (e.heat || 0) / 200) }); }
  for (const f of flashes) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = f.life / f.max; ctx.drawImage(GL.w, f.x - f.r / 2, f.y - f.r / 2, f.r, f.r); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
}
const AMB = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: 0.5 + Math.random() * 0.8, s: Math.random() }));
function drawAmbient(cx, cy) {
  const a = world.pal.amb, t = G.t, md = (v, m) => ((v % m) + m) % m;
  const cfg = { dust: [18, 4, ['#d8a070', '#b08050']], pollen: [4, -3, ['#e8e8a0', '#ffffff']], fog: [3, 1, ['#a0b0a0']], ash: [-4, 8, ['#8a8a8a', '#c06030']] }[a]; if (!cfg) return;
  for (const m of AMB) { const x = VPX + md(m.x * VPW + cfg[0] * t * m.z + Math.sin(t + m.s * 9) * 4 - cx * m.z * 0.3, VPW), y = VPY + md(m.y * VPH + cfg[1] * t * m.z - cy * m.z * 0.3, VPH); ctx.globalAlpha = (a === 'fog' ? 0.08 : 0.25) + 0.2 * Math.sin(t * 2 + m.s * 9); ctx.fillStyle = cfg[2][(m.s * cfg[2].length) | 0]; const s = a === 'fog' ? 6 : 1; ctx.fillRect(x | 0, y | 0, s, s); }
  ctx.globalAlpha = 1;
}

// ---------- objetivos ----------
function capColor(p, glow) {
  const i = world.points.indexOf(p);
  if (G.cap) { if (G.cap.contested) return glow ? 'o' : '#ff9a2a'; return G.cap.prog > 0 ? (G.objId === 'asalto' ? (glow ? 'b' : '#5aa0ff') : (glow ? 'r' : '#ff5a3a')) : (glow ? 'w' : '#c8d0c0'); }
  if (G.cq) { const o = G.cq.owner[i], [a, b] = countIn(p, CAP_R); if (a && b) return glow ? 'o' : '#ff9a2a'; return o === 'A' ? (glow ? 'b' : '#5aa0ff') : o === 'B' ? (glow ? 'r' : '#ff5a3a') : (glow ? 'w' : '#c8d0c0'); }
  return glow ? 'w' : '#c8d0c0';
}
function drawObjectivesWorld() {
  for (const p of world.points) {
    const c = capColor(p), pulse = 0.5 + 0.5 * Math.sin(G.t * 3);
    ctx.globalAlpha = 0.12 + pulse * 0.06; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p.x, p.y, CAP_R, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = c; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.arc(p.x, p.y, CAP_R, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    let f = 0, fc = c; if (G.cap) { f = G.cap.prog; fc = G.objId === 'asalto' ? '#5aa0ff' : '#ff5a3a'; } else if (G.cq) { const v = G.cq.bar[world.points.indexOf(p)]; f = Math.abs(v) / 100; fc = v > 0 ? '#5aa0ff' : '#ff5a3a'; }
    if (f > 0) { ctx.strokeStyle = fc; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, CAP_R + 3, -Math.PI / 2, -Math.PI / 2 + f * 6.283); ctx.stroke(); ctx.lineWidth = 1; }
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; ctx.fillStyle = '#222'; ctx.fillRect(Math.round(p.x + Math.cos(a) * CAP_R) - 1, Math.round(p.y + Math.sin(a) * CAP_R) - 1, 3, 3); ctx.fillStyle = c; ctx.fillRect(Math.round(p.x + Math.cos(a) * CAP_R), Math.round(p.y + Math.sin(a) * CAP_R), 1, 1); }
    ctx.fillStyle = c; ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4);
    text(p.name, p.x, p.y - 14, c, 1, 'center');
  }
  if (world.route && G.objId === 'escolta') {
    ctx.strokeStyle = 'rgba(138,200,255,0.25)'; ctx.setLineDash([4, 6]); ctx.beginPath(); world.route.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); ctx.setLineDash([]);
    const e = world.extract; ctx.fillStyle = '#d4a017'; ctx.fillRect(e.x - 22, e.y - 22, 44, 44); ctx.fillStyle = '#141414'; ctx.fillRect(e.x - 19, e.y - 19, 38, 38);
    for (let k = 0; k < 3; k++) { const ph = (G.t * 1.2 + k / 3) % 1; ctx.fillStyle = `rgba(109,255,74,${(1 - ph) * 0.9})`; for (let i = 0; i < 4; i++) { const yy = e.y + 12 - ph * 26 - i; ctx.fillRect(e.x - 4 + i, yy, 2, 1); ctx.fillRect(e.x + 2 - i, yy, 2, 1); } }
    text('EXTRACCION', e.x, e.y - 30, '#6dff4a', 1, 'center'); LIT.push({ x: e.x, y: e.y, r: 60, i: 0.6, c: 'g', ci: 0.15 });
  }
}

// ---------- HUD ----------
const fmtT = s => { s = Math.max(0, Math.ceil(s)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };
function secCol(f) { return f <= 0 ? '#2a2a2a' : f > 0.6 ? '#3aff6a' : f > 0.3 ? '#ffd23a' : '#ff3a3a'; }
function drawMsg() {
  if (G.msgT <= 0) return;
  ctx.globalAlpha = clamp(G.msgT * 2, 0, 1);
  text(G.msg, VPX + VPW / 2, VPH * 0.24, G.msgC, 2, 'center'); if (G.msgSub) text(G.msgSub, VPX + VPW / 2, VPH * 0.24 + 14, '#e8f0d0', 1, 'center');
  ctx.globalAlpha = 1;
}
function drawMissionBar() {
  const baseY = H - 58 - (G.telH || 28) - 28; // above bottom panel
  if (G.mode === 'train') { box(W / 2 - 170, baseY, 340, 14); text('ENTRENAMIENTO · ' + MAPS[G.mapI].name + ' · ' + TIMES[G.timeI].name + '  ·  ' + (G.trainArmed ? 'ARMADOS [O]' : 'DESARMADOS [O]') + '  [N] DIANA  [I] LECCIONES', W / 2, baseY + 4, '#7fe6ff', 1, 'center'); return; }
  const o = OBJECTIVES[G.objI], left = G.timeLimit - G.missionT;
  box(W / 2 - 120, baseY, 240, 26);
  text(o.name, W / 2 - 116, baseY + 3, '#ffd23a'); text(fmtT(left), W / 2 + 116, baseY + 3, left < 30 && (G.t * 2 | 0) % 2 ? '#ff3a3a' : '#e8f0d0', 1, 'right');
  const aliveA = ents.filter(e => e.alive && e.team === 'A' && e.spec).length, aliveB = ents.filter(e => e.alive && e.team === 'B' && e.spec).length;
  text('REF ' + G.tickets.A + ' · ' + aliveA, W / 2 - 116, baseY + 19, '#8ac8ff'); text(aliveB + ' · ' + G.tickets.B + ' REF', W / 2 + 116, baseY + 19, '#ff9a80', 1, 'right');
  if (G.cap) { const c = G.cap.contested ? ((G.t * 4 | 0) % 2 ? '#ff9a2a' : '#7a4a10') : G.objId === 'asalto' ? '#5aa0ff' : '#ff5a3a'; bar(W / 2 - 40, baseY + 11, 80, 5, G.cap.prog, c, '#1a1a1a'); text(G.cap.contested ? 'DISPUTADO' : 'ALFA ' + Math.round(G.cap.prog * 100) + '%', W / 2, baseY + 18, c, 1, 'center'); }
  if (G.cq) { const n = world.points.length, x0 = W / 2 - (n * 18 - 2) / 2; world.points.forEach((p, i) => { const x = x0 + i * 18, ow = G.cq.owner[i], c = ow === 'A' ? '#5aa0ff' : ow === 'B' ? '#ff5a3a' : '#8a8a8a'; ctx.fillStyle = c; ctx.fillRect(x, baseY + 10, 16, 8); ctx.fillStyle = '#000'; ctx.fillRect(x + 1, baseY + 11, 14, 6); text(p.name[0], x + 8, baseY + 11, c, 1, 'center', null); }); text('' + G.cq.score.A, x0 - 4, baseY + 11, '#8ac8ff', 1, 'right'); text('' + G.cq.score.B, x0 + n * 18 + 2, baseY + 11, '#ff9a80'); }
  if (G.objId === 'escolta') { const R = world.route, live = G.trucks.filter(t => t.alive && !t.done), lead = live[0]; const prog = lead ? lead.wp / R.length : G.delivered ? 1 : 0; bar(W / 2 - 40, baseY + 11, 80, 4, prog, '#8ac8ff', '#1a1a1a'); text('LLEGAN ' + G.delivered + '/2  PERDIDOS ' + G.lost, W / 2, baseY + 17, '#c8d0c0', 1, 'center');
    G.trucks.forEach((t, i) => { const x = W / 2 + 122, y = baseY + 2 + i * 8; text('C' + (i + 1), x, y, t.done ? '#7dff3a' : t.alive ? '#8ac8ff' : '#5a2a2a'); if (t.alive) bar(x + 10, y + 1, 24, 3, t.hp / t.maxHp, '#8ac8ff', '#200'); else text(t.done ? 'OK' : 'X', x + 12, y, t.done ? '#7dff3a' : '#ff3a3a'); }); }
}
function drawRadar() {
  const R = 34, cx = W - R - 6, cy = R + 6, p = player;
  ctx.fillStyle = 'rgba(0,16,6,0.78)'; ctx.beginPath(); ctx.arc(cx, cy, R + 2, 0, 6.283); ctx.fill();
  ctx.strokeStyle = '#1d5a2d'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, R / 2, 0, 6.283); ctx.stroke();
  const sweep = G.t * 2.4; ctx.strokeStyle = 'rgba(125,255,58,0.25)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R); ctx.stroke();
  const k = R / RADAR_R, dot = (x, y, c, s = 2) => { const dx = (x - p.x) * k, dy = (y - p.y) * k; if (dx * dx + dy * dy > R * R) return; ctx.fillStyle = c; ctx.fillRect(Math.round(cx + dx - s / 2), Math.round(cy + dy - s / 2), s, s); };
  for (const q of world.points) dot(q.x, q.y, capColor(q), 3);
  if (world.extract) dot(world.extract.x, world.extract.y, '#6dff4a', 3);
  for (const e of ents) { if (!e.alive || e === p) continue; if (e.team === 'A') dot(e.x, e.y, e.kind === 'truck' ? '#c8e8ff' : '#5aa0ff'); else dot(e.x, e.y, shouldDraw(e) ? '#ff3a3a' : 'rgba(255,90,60,0.35)'); }
  ctx.strokeStyle = '#7dff3a'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(p.ta) * 6, cy + Math.sin(p.ta) * 6); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(cx - 1, cy - 1, 2, 2);
  text('RADAR 420M', cx, cy + R + 4, '#3a7a4a', 1, 'center');
}
function drawDoll(x, y) {
  const p = player, a = p.armor, m = p.maxArmor, f = s => a[s] / m[s];
  box(x, y, 58, 100);
  const S = (s, bx, by, bw, bh) => { ctx.fillStyle = secCol(f(s)); ctx.fillRect(x + bx, y + by, bw, bh); if (f(s) <= 0) { ctx.fillStyle = '#ff3a3a'; ctx.fillRect(x + bx + bw / 2 - 1, y + by + bh / 2 - 1, 2, 2); } };
  S('LA', 4, 6, 8, 18); S('LT', 13, 4, 9, 18); S('CT', 23, 2, 12, 22); S('RT', 36, 4, 9, 18); S('RA', 46, 6, 8, 18); S('LEGS', 15, 26, 28, 10);
  text('BLINDAJE', x + 29, y + 39, '#6a8a6a', 1, 'center');
  // calor
  const hcol = p.heat > 85 ? ((G.t * 6 | 0) % 2 ? '#ff3a3a' : '#a01010') : p.heat > 70 ? '#ff9a2a' : '#ffd23a';
  text('CALOR ' + Math.round(p.heat) + '%', x + 4, y + 48, hcol); bar(x + 4, y + 55, 50, 4, p.heat / 100, hcol, '#201000'); ctx.fillStyle = '#fff'; ctx.fillRect(x + 4 + 35, y + 54, 1, 6);
  text('SALTO', x + 4, y + 63, p.fuel > 0.2 ? '#7fe6ff' : '#4a6a7a'); bar(x + 26, y + 64, 28, 3, p.fuel, '#7fe6ff', '#0a2030');
  text('ALT ' + Math.round(p.z) + 'M', x + 4, y + 71, p.z > 0.5 ? '#7fe6ff' : '#4a6a7a');
  text(Math.round(p.spd / SPD * 4.5) + ' KPH', x + 4, y + 80, '#a8c0a8');
  if (p.inWater) text('AGUA', x + 54, y + 80, '#7ab0d8', 1, 'right');
  if (p.coolT > 0) text('FRIO', x + 54, y + 63, '#7fe6ff', 1, 'right');
}
// estado de un vehículo pilotado (en lugar del esquema de daños del mech)
function drawVehStatus(x, y) {
  const p = player, f = p.hp / p.maxHp, v = VEH[p.kind];
  box(x, y, 58, 100);
  text(v.name, x + 29, y + 4, '#7fe6ff', 1, 'center');
  ctx.save(); ctx.beginPath(); ctx.rect(x + 2, y + 10, 54, 30); ctx.clip();
  const pv = { ...p, h: -Math.PI / 2, ta: -Math.PI / 2 + (p.ta - p.h), flash: 0, bank: 0 };
  ctx.save(); ctx.translate(x + 29, y + 25);
  if (p.kind === 'inf') drawInf(pv, 0, 1, { k: 2 }); else if (p.kind === 'plane') drawPlane(pv, 0, 0, { k: 1.25 }); else if (p.kind === 'heli') drawHeli(pv, 0, 0); else { ctx.scale(1.6, 1.6); drawTank(pv, 0, 0); }
  ctx.restore(); ctx.restore();
  text('BLINDAJE ' + Math.round(f * 100) + '%', x + 4, y + 42, secCol(f)); bar(x + 4, y + 49, 50, 4, f, secCol(f), '#200');
  text(Math.round(Math.abs(p.spd) / SPD * 4.5) + ' KPH', x + 4, y + 57, '#a8c0a8');
  if (p.fly) text('ALT ' + Math.round(p.z) + 'M', x + 4, y + 65, '#7fe6ff');
  else if (p.kind === 'tank' && p.spd < -1) text('MARCHA ATRAS', x + 4, y + 65, '#ffd23a');
  else if (p.inTrees && p.kind === 'inf') text('A CUBIERTO', x + 4, y + 65, '#7dff3a');
  if (p.kind === 'plane') { text('MOTOR', x + 4, y + 73, '#7fe6ff'); bar(x + 28, y + 74, 26, 3, p.thr, p.thr > 0.8 ? '#ffd040' : '#7fe6ff', '#0a2030'); }
}
function drawWeapons(x, y) {
  const p = player, ws = [...p.weapons].sort((a, b) => a.g - b.g);
  box(x, y, 132, ws.length * 8 + 6);
  ws.forEach((w, i) => {
    const yy = y + 3 + i * 8, ok = mountOk(p, w), rd = w.cd <= 0, far = G.hover && Math.hypot(G.hover.x - p.x, G.hover.y - p.y) > w.def.range * PXM && !(G.track && G.lock !== G.hover);
    const tgt = (G.track && G.lock) || G.hover, tooFar = tgt && Math.hypot(tgt.x - p.x, tgt.y - p.y) > w.def.range * PXM;
    const c = !ok ? '#4a2a2a' : tooFar ? '#8a6a3a' : rd ? '#7dff3a' : '#5a8a5a';
    text('G' + (w.g + 1), x + 3, yy, ['#7dff3a', '#ffd23a', '#ff9a2a'][w.g]); text(w.def.name, x + 15, yy, c);
    if (!ok) text('DESTRUIDA', x + 129, yy, '#ff3a3a', 1, 'right');
    else if (tooFar) text('LEJOS', x + 129, yy, '#c08a3a', 1, 'right');
    else bar(x + 92, yy + 1, 36, 3, 1 - Math.max(0, w.cd) / w.def.cd, rd ? '#7dff3a' : '#3a6a3a', '#102010');
  });
}
function drawReticle() {
  const p = player; if (!p || !p.alive) return;
  const ax = VPX + (G.aimX - G.cam.x), ay = VPY + (G.aimY - G.cam.y);
  const col = { READY: '#7dff3a', FREE: '#7fe6ff', TURNING: '#ffb030', ARC: '#ff3a3a', OFF: '#ff3a3a', COVER: '#ffb030' }[G.fireState] || '#7dff3a';
  // línea de apuntado del torso
  const sx = VPX + (p.x - G.cam.x), sy = VPY + (p.y - G.cam.y), L = Math.min(Math.hypot(ax - sx, ay - sy), p.maxRange || 160);
  ctx.strokeStyle = col; ctx.globalAlpha = 0.4; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(sx + Math.cos(p.ta) * p.r * 1.3, sy + Math.sin(p.ta) * p.r * 1.3); ctx.lineTo(sx + Math.cos(p.ta) * L, sy + Math.sin(p.ta) * L); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  if (p.air && p.kind === 'mech') { const vx = p.vx, vy = p.vy, t = (p.vz + Math.sqrt(Math.max(0, p.vz * p.vz + 2 * GRAV * (p.z - 0)))) / GRAV; const lx = sx + vx * t, ly = sy + vy * t; ctx.strokeStyle = '#7fe6ff'; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(lx, ly); ctx.stroke(); ctx.setLineDash([]); ctx.strokeRect(Math.round(lx) - 3.5, Math.round(ly) - 3.5, 7, 7); }
  const tgt = (G.track && G.lock) || G.hover;
  if (tgt && tgt.alive) {
    const tx = Math.round(VPX + (tgt.x - G.cam.x)), ty = Math.round(VPY + (tgt.y - G.cam.y)), r = Math.round(tgt.r * 1.5), c2 = G.track ? '#ff3a3a' : '#ffd23a';
    ctx.fillStyle = c2; for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.fillRect(tx + dx * r - (dx > 0 ? 3 : 0), ty + dy * r, 4, 1); ctx.fillRect(tx + dx * r, ty + dy * r - (dy > 0 ? 3 : 0), 1, 4); }
    const d = Math.round(Math.hypot(tgt.x - p.x, tgt.y - p.y) / PXM);
    text(tgt.name, tx, ty - r - 9, c2, 1, 'center'); text(d + 'M', tx, ty + r + 3, c2, 1, 'center');
    const hp = hpFrac(tgt); bar(tx - 12, ty + r + 10, 24, 2, hp, '#ff5a3a', '#300');
    if (G.track) text('SEGUIMIENTO', tx, ty + r + 15, '#ff3a3a', 1, 'center');
  }
  if (TOUCH && aimMode === 'touch' && !TCH.fire) return;
  const g = 3 + (G.fireState === 'TURNING' ? 2 : 0); ctx.fillStyle = col;
  const mx = Math.round(ax), my = Math.round(ay);
  ctx.fillRect(mx - g - 4, my, 4, 1); ctx.fillRect(mx + g + 1, my, 4, 1); ctx.fillRect(mx, my - g - 4, 1, 4); ctx.fillRect(mx, my + g + 1, 1, 4); ctx.fillRect(mx, my, 1, 1);
  if (G.hitMark > 0) { const k = G.hitMark > 0.2 ? 7 : 5, c = G.hitMark > 0.2 ? '#ff3a3a' : '#ffffff'; ctx.fillStyle = c; for (let i = 3; i < k; i++) { ctx.fillRect(mx - i, my - i, 1, 1); ctx.fillRect(mx + i, my - i, 1, 1); ctx.fillRect(mx - i, my + i, 1, 1); ctx.fillRect(mx + i, my + i, 1, 1); } }
  const lab = { READY: 'FUEGO', FREE: 'LIBRE', TURNING: 'GIRANDO TORSO', ARC: 'FUERA DE ARCO DEL TORSO', OFF: 'APAGADO', COVER: 'CUBIERTO (DIFÍCIL)' }[G.fireState];
  if (lab) text(lab, mx, my + 9, col, 1, 'center');
}
function edgeMarker(x, y, label, col) {
  const sx = VPX + (x - G.cam.x), sy = VPY + (y - G.cam.y);
  if (sx > VPX && sx < VPX + VPW && sy > VPY && sy < VPY + VPH) return;
  let ax = clamp(sx, VPX + 14, VPX + VPW - 14), ay = clamp(sy, VPY + 18, VPY + VPH - 18);
  const a = Math.atan2(sy - ay, sx - ax);
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ax + Math.cos(a) * 6, ay + Math.sin(a) * 6); ctx.lineTo(ax + Math.cos(a + 2.4) * 4, ay + Math.sin(a + 2.4) * 4); ctx.lineTo(ax + Math.cos(a - 2.4) * 4, ay + Math.sin(a - 2.4) * 4); ctx.fill();
  const d = player ? Math.round(Math.hypot(x - player.x, y - player.y) / PXM) : 0;
  const lb = label + (d ? ' ' + d + 'M' : ''), hw = textW(lb) / 2 + 2;
  text(lb, clamp(ax, VPX + hw, VPX + VPW - hw), ay + 6, col, 1, 'center');
}
function mfdBox(x, y, w, h, title, tint = '#7dff6a') {
  // marco tipo MFD A-10/Apache
  ctx.fillStyle = '#1a2118'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#0a120b'; ctx.fillRect(x + 1, y + 8, w - 2, h - 9);
  ctx.strokeStyle = '#5f7a58'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  // pestaña título
  ctx.fillStyle = '#223322'; ctx.fillRect(x + 1, y + 1, Math.min(w - 2, title.length * 4 + 6), 7);
  text(title, x + 3, y + 2, tint);
  // corchetes de esquina (estilo OSB/MFD)
  ctx.strokeStyle = 'rgba(140,220,120,0.55)'; ctx.lineWidth = 1;
  const c = 4;
  ctx.beginPath(); ctx.moveTo(x + 2, y + 10 + c); ctx.lineTo(x + 2, y + 10); ctx.lineTo(x + 2 + c, y + 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w - 3 - c, y + 10); ctx.lineTo(x + w - 3, y + 10); ctx.lineTo(x + w - 3, y + 10 + c); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 2, y + h - 3 - c); ctx.lineTo(x + 2, y + h - 3); ctx.lineTo(x + 2 + c, y + h - 3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w - 3 - c, y + h - 3); ctx.lineTo(x + w - 3, y + h - 3); ctx.lineTo(x + w - 3, y + h - 3 - c); ctx.stroke();
}

function drawMechSchematic(x, y, w, h, ent, label, opts = {}) {
  mfdBox(x, y, w, h, label, '#9fd8a8');
  if (!ent) { text('NO DATA', x + w / 2, y + h / 2 - 2, '#5a6a5a', 1, 'center'); return; }
  if (ent.kind !== 'mech') {
    const f = clamp((ent.hp || 0) / Math.max(1, ent.maxHp || 1), 0, 1);
    const name = ((VEH[ent.kind] && VEH[ent.kind].name) || ent.kind || '').slice(0, 8);
    text(name, x + w / 2, y + 11, '#8ac8ff', 1, 'center');
    const cx = x + Math.floor(w / 2), ty = y + 19;
    ctx.fillStyle = secCol(f);
    if (ent.kind === 'tank') {
      ctx.fillRect(cx - 10, ty + 8, 20, 4); ctx.fillRect(cx - 9, ty + 2, 18, 8); ctx.fillRect(cx - 5, ty - 1, 10, 5); ctx.fillRect(cx + 2, ty, 10, 2);
    } else if (ent.kind === 'heli') {
      ctx.fillRect(cx - 14, ty - 1, 28, 2); ctx.fillRect(cx - 4, ty + 2, 8, 8); ctx.fillRect(cx - 2, ty + 10, 4, 4); ctx.fillRect(cx + 4, ty + 4, 8, 2);
    } else if (ent.kind === 'plane') {
      ctx.fillRect(cx - 1, ty - 1, 3, 16); ctx.fillRect(cx - 12, ty + 5, 24, 3); ctx.fillRect(cx - 5, ty + 12, 10, 2);
    } else {
      ctx.fillRect(cx - 8, ty + 2, 16, 10); ctx.fillRect(cx - 6, ty - 1, 12, 5);
    }
    bar(x + 4, y + h - 7, w - 8, 3, f, secCol(f), '#201010');
    text(Math.round(f * 100) + '%', x + w / 2, y + h - 13, secCol(f), 1, 'center');
    return;
  }
  const a = ent.armor, m = ent.maxArmor, f = s => clamp((a[s] || 0) / Math.max(1, m[s] || 1), 0, 1);
  const hit = opts.hitPart && opts.hitT > 0 ? opts.hitPart : null;
  const cx = x + Math.floor(w / 2), top = y + 12;
  const R = (s, bx, by, bw, bh) => {
    ctx.fillStyle = secCol(f(s));
    ctx.fillRect(cx + bx, top + by, bw, bh);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.strokeRect(cx + bx + 0.5, top + by + 0.5, bw - 1, bh - 1);
    if (hit === s && ((G.t * 10 | 0) % 2)) { ctx.strokeStyle = '#ff6a3a'; ctx.strokeRect(cx + bx - 0.5, top + by - 0.5, bw + 1, bh + 1); }
    if (f(s) <= 0) { ctx.fillStyle = '#ff3a3a'; ctx.fillRect(cx + bx + Math.floor(bw / 2) - 1, top + by + Math.floor(bh / 2) - 1, 2, 2); }
  };
  // silueta mech realista (cabeza, hombros, torso, brazos, cadera, piernas, pies)
  R('CT', -2, -2, 4, 3);
  R('RT', 3, 1, 4, 3);
  R('LT', -7, 1, 4, 3);
  R('CT', -4, 1, 8, 9);
  R('LT', -8, 4, 4, 6);
  R('RT', 4, 4, 4, 6);
  R('RA', 8, 4, 4, 10);
  R('LA', -12, 4, 4, 10);
  R('RA', 9, 14, 3, 3);
  R('LA', -12, 14, 3, 3);
  R('CT', -5, 10, 10, 3);
  R('LEGS', -7, 13, 5, 6);
  R('LEGS', 2, 13, 5, 6);
  R('LEGS', -8, 19, 5, 5);
  R('LEGS', 3, 19, 5, 5);
  ctx.fillStyle = secCol(f('LEGS'));
  ctx.fillRect(cx - 10, top + 24, 7, 2);
  ctx.fillRect(cx + 3, top + 24, 7, 2);

  // indicador torso respecto a piernas
  const rel = wrap((ent.ta || 0) - (ent.h || 0));
  const relDeg = Math.round(rel * 180 / Math.PI);
  ctx.strokeStyle = 'rgba(159,216,168,0.75)'; ctx.beginPath(); ctx.moveTo(cx, top + 10); ctx.lineTo(cx + Math.sin(rel) * 8, top + 10 - Math.cos(rel) * 8); ctx.stroke();
  text((relDeg > 0 ? '+' : '') + relDeg + '\u00B0', x + w - 3, y + 2, '#7fa88a', 1, 'right');

  const armPct = Math.round(Object.values(a).reduce((s, v) => s + v, 0) / Math.max(1, Object.values(m).reduce((s, v) => s + v, 0)) * 100);
  bar(x + 4, y + h - 7, w - 8, 3, armPct / 100, armPct < 30 ? '#ff5a3a' : '#7dff3a', '#201010');
  if (hit && opts.hitT > 0) text((MOUNT_NAME[hit] || hit).slice(0, 6), x + w / 2, y + h - 13, '#ff8a5a', 1, 'center');
  else text(armPct + '%', x + w / 2, y + h - 13, armPct < 30 ? '#ff5a3a' : '#9fe8a0', 1, 'center');
}
function drawArmorCompact(x, y, w, h) {
  const p = player;
  drawMechSchematic(x, y, w, h, p, 'TU MECH', { hitPart: G.hitPart, hitT: G.hitPartT });
}

function drawStatusCompact(x, y, w, h) {
  const p = player;
  mfdBox(x, y, w, h, 'ENG/FLT', '#9fd8a8');
  const spd = Math.round(Math.abs(p.spd) / SPD * 4.5);
  const hdg = ((Math.round((p.h * 180 / Math.PI) % 360) + 360) % 360);
  text('SPD', x + 4, y + 11, '#6f9a72'); text(String(spd).padStart(3, ' ') + ' KPH', x + 24, y + 11, '#b8f0c0');
  text('HDG', x + 4, y + 19, '#6f9a72'); text(String(hdg).padStart(3, '0') + '°', x + 24, y + 19, '#b8f0c0');
  const sc = (G.smokeCd || 0) > 0;
  if (p.kind === 'mech') {
    const hcol = p.heat > 85 ? ((G.t * 6 | 0) % 2 ? '#ff3a3a' : '#a01010') : p.heat > 70 ? '#ff9a2a' : '#7dff6a';
    text('HT', x + 4, y + 27, '#6f9a72'); bar(x + 18, y + 28, w - 36, 3, p.heat / 100, hcol, '#201000'); text(Math.round(p.heat) + '%', x + w - 4, y + 27, hcol, 1, 'right');
    text('JMP', x + 4, y + 35, '#6f9a72'); bar(x + 24, y + 36, w - 28, 3, p.fuel, '#7fe6ff', '#0a2030');
    text('SMK', x + 4, y + 43, '#6f9a72'); text(sc ? 'WAIT ' + Math.ceil(G.smokeCd) + 'S' : 'RDY [C]', x + 24, y + 43, sc ? '#8a8a72' : '#7dff6a');
  } else {
    if (p.fly) { text('ALT', x + 4, y + 27, '#6f9a72'); text(Math.round(p.z) + 'M', x + 24, y + 27, '#7fe6ff'); }
    else { text('ALT', x + 4, y + 27, '#6f9a72'); text('0M', x + 24, y + 27, '#6a8a7a'); }
    if (p.kind === 'plane') { text('THR', x + 4, y + 35, '#6f9a72'); bar(x + 24, y + 36, w - 28, 3, p.thr, p.thr > 0.8 ? '#ffd040' : '#7fe6ff', '#0a2030'); }
    text('SMK', x + 4, y + 43, '#6f9a72'); text(sc ? 'WAIT ' + Math.ceil(G.smokeCd) + 'S' : 'RDY [C]', x + 24, y + 43, sc ? '#8a8a72' : '#7dff6a');
  }
}

function drawTeamCompact(x, y, w, h) {
  const title = G.mode === 'battle'
    ? ({ follow: 'SQD FOLLOW', attack: 'SQD ATTACK', objective: 'SQD OBJ', free: 'SQD FREE' }[G.squadOrder] || 'SQUAD')
    : 'SQUAD';
  mfdBox(x, y, w, h, title, '#9fd8c8');
  const rows = [2, 3, 4, 5].map(n => ({ name: 'LANZA-' + n, u: ents.find(e => e.alive && e.team === 'A' && e.name === 'LANZA-' + n) }));
  rows.forEach((r, i) => {
    const yy = y + 12 + i * 8, nm = r.u ? r.u.name : r.name;
    if (r.u && r.u.isPlayer) { text(nm + ' (YOU)', x + 4, yy, '#7dff3a'); return; }
    if (!r.u) { const rs = (G.respawns||[]).find(q => q.team === 'A' && (q.spec.name === nm)); text(nm, x + 4, yy, '#6a5a5a'); text(rs ? 'RTB ' + Math.ceil(rs.t - (G.missionT||0)) + 'S' : 'KIA', x + w - 4, yy, '#ff5a3a', 1, 'right'); return; }
    text(nm, x + 4, yy, '#a8c8a8'); bar(x + 52, yy + 1, 22, 3, hpFrac(r.u), '#7dff3a', '#200'); text(((r.u.ai && r.u.ai.status) || '').slice(0, 6).toUpperCase(), x + w - 4, yy, '#8ac8ff', 1, 'right');
  });
}

function drawOrdersCompact(x, y, w, h) {
  mfdBox(x, y, w, h, 'ORDENES SQD', '#9fd8c8');
  if (G.mode !== 'battle' && G.mode !== 'train' && G.mode !== 'camp') { text('SIN ESCUADRA', x + 4, y + 14, '#7a8a7a'); return; }
  const orders = [
    { k: '1', id: 'follow', label: 'SEGUIR' },
    { k: '2', id: 'attack', label: 'ATACAR' },
    { k: '3', id: 'objective', label: 'OBJETIVO' },
    { k: '4', id: 'free', label: 'LIBRE' },
  ];
  const cur = G.squadOrder || 'free';
  const colW = Math.floor((w - 6) / 2);
  orders.forEach((o, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    const bx = x + 3 + col * colW, by = y + 11 + row * 10;
    const active = cur === o.id;
    if (active) { ctx.fillStyle = '#1a3a1a'; ctx.fillRect(bx, by - 1, colW - 2, 9); ctx.strokeStyle = '#7dff6a'; ctx.strokeRect(bx + 0.5, by - 0.5, colW - 3, 8); }
    text('[' + o.k + ']', bx + 2, by, active ? '#7dff6a' : '#8a9a8a');
    text(o.label, bx + 16, by, active ? '#d8ffd0' : (active ? '#d8ffd0' : '#9aaa96'));
  });
}

function drawWeaponsCompact(x, y, w, h) {
  const p = player;
  mfdBox(x, y, w, h, 'WPN/STS', '#9fd8a8');
  const ws = [...p.weapons].sort((a, b) => a.g - b.g);
  const tgt = (G.track && G.lock) || G.hover;
  ws.forEach((wep, i) => {
    const yy = y + 12 + i * 8;
    if (yy > y + h - 8) return;
    const ok = mountOk(p, wep), rd = wep.cd <= 0;
    const d = tgt ? Math.hypot(tgt.x - p.x, tgt.y - p.y) : Infinity;
    const tooFar = tgt && d > wep.def.range * PXM;
    const needTgt = wep.def.type === 'missile' && (!tgt || tooFar);
    const c = !ok ? '#5a3a3a' : (tooFar || needTgt) ? '#b08a3a' : rd ? '#7dff6a' : '#6a9a6a';
    // estado tipo A-10: caja ARM/RDY
    ctx.fillStyle = !ok ? '#3a1a1a' : rd ? '#163816' : '#1a2a18';
    ctx.fillRect(x + 3, yy - 1, 12, 7);
    ctx.strokeStyle = !ok ? '#7a3a3a' : rd ? '#5fa85a' : '#4a6a4a';
    ctx.strokeRect(x + 3.5, yy - 0.5, 11, 6);
    text('G' + (wep.g + 1), x + 5, yy, ['#9fffa0', '#ffe07a', '#ffb06a'][wep.g] || '#9fffa0');
    text(wep.def.name.slice(0, 9).toUpperCase(), x + 18, yy, c);
    const rangeM = Math.round(wep.def.range);
    if (!ok) text('OFF', x + w - 4, yy, '#ff5a5a', 1, 'right');
    else if (needTgt && !tgt) text('NO TGT', x + w - 4, yy, '#c09a4a', 1, 'right');
    else if (tooFar) text('RNG ' + rangeM, x + w - 4, yy, '#d0a04a', 1, 'right');
    else if (rd) text('RDY', x + w - 4, yy, '#7dff6a', 1, 'right');
    else { const f = 1 - wep.cd / wep.def.cd; bar(x + w - 38, yy + 1, 20, 3, f, '#6aaa60', '#102010'); text(wep.cd.toFixed(1) + 's', x + w - 4, yy, '#9ab09a', 1, 'right'); }
  });
}

function drawTargetTelemetry(x, y, w, h, tgt) {
  mfdBox(x, y, w, h, 'TGT DATA', '#9fd8a8');
  const p = player; if (!p) return;
  if (!tgt) {
    text('NO TARGET', x + 4, y + 14, '#8ea88a');
    text('[Q] SIG   [E] ANT', x + 4, y + 24, '#7a9a7a');
    text('[R] SEGUIMIENTO', x + 4, y + 34, '#6f8a6a');
    return;
  }
  const tName = (tgt.name || tgt.kind || 'TGT').slice(0, 10).toUpperCase();
  const distM = Math.round(Math.hypot(tgt.x - p.x, tgt.y - p.y) / PXM);
  const brg = ((Math.round((Math.atan2(tgt.y - p.y, tgt.x - p.x) * 180 / Math.PI) % 360) + 360) % 360);
  const frac = tgt.kind === 'mech' ? (Object.values(tgt.armor).reduce((s, v) => s + v, 0) / Math.max(1, Object.values(tgt.maxArmor).reduce((s, v) => s + v, 0))) : (tgt.hp / Math.max(1, tgt.maxHp));
  const pct = Math.round(clamp(frac, 0, 1) * 100);
  const covered = !canSee(player, tgt);
  const offScreen = !onScreen(tgt, 0);
  const st = !tgt.alive ? 'KILL' : offScreen ? 'OFFSCRN' : covered ? 'COVERED' : 'TRACK';
  const stC = st === 'TRACK' ? '#7dff6a' : st === 'COVERED' ? '#ffd23a' : '#ff8a5a';
  text(tName, x + 4, y + 12, G.track ? '#ffb08a' : '#ffd86a');
  text('RNG ' + distM + 'M', x + 4, y + 20, '#d8f0d8');
  text('BRG ' + String(brg).padStart(3, '0') + '\u00B0', x + 4, y + 28, '#d8f0d8');
  text('ARM', x + 4, y + 36, '#76a07a'); bar(x + 22, y + 37, Math.max(18, w - 50), 4, pct / 100, pct < 30 ? '#ff5a3a' : '#7dff3a', '#201a10'); text(pct + '%', x + w - 4, y + 36, '#d8f0d8', 1, 'right');
  ctx.fillStyle = stC; ctx.fillRect(x + 4, y + 45, 4, 4);
  text(st, x + 11, y + 44, stC);
}

function drawMapMFD(x, y, w, h) {
  const p = player; if (!p || !world || !world.mini) { mfdBox(x,y,w,h,'TAD/RDR','#9fd8a8'); return; }
  const mz = G.mapZoom || 1;
  mfdBox(x, y, w, h, 'TAD/RDR x' + mz, '#9fd8a8');
  const mapX = x + 2, mapTop = y + 10, mmW = w - 4, mmH = h - 12;
  const baseK = Math.min(mmW / world.w, mmH / world.h);
  const k = baseK * mz;
  const viewW = mmW / k, viewH = mmH / k;
  let vx0 = 0, vy0 = 0;
  if (mz > 1) {
    vx0 = clamp(p.x / TS - viewW / 2, 0, Math.max(0, world.w - viewW));
    vy0 = clamp(p.y / TS - viewH / 2, 0, Math.max(0, world.h - viewH));
  }
  const ox = mapX - vx0 * k, oy = mapTop - vy0 * k;
  ctx.save(); ctx.beginPath(); ctx.rect(x + 2, y + 9, w - 4, h - 11); ctx.clip();
  ctx.fillStyle = '#041208'; ctx.fillRect(mapX, mapTop, mmW, mmH);
  ctx.globalAlpha = 0.22; ctx.imageSmoothingEnabled = false; ctx.drawImage(world.mini, ox, oy, world.w * k, world.h * k); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(30,90,40,0.14)'; ctx.fillRect(mapX, mapTop, mmW, mmH);
  const dot = (wx, wy, c, s = 2) => { const px = Math.round(ox + wx / TS * k - s / 2), py = Math.round(oy + wy / TS * k - s / 2); if (px < mapX || px > mapX + mmW - 1 || py < mapTop || py > mapTop + mmH - 1) return; ctx.fillStyle = c; ctx.fillRect(px, py, s, s); };
  for (const q of world.points) dot(q.x, q.y, capColor(q), 3);
  if (world.extract) dot(world.extract.x, world.extract.y, (G.t * 3 | 0) % 2 ? '#6dff4a' : '#2a7d14', 3);
  for (const e of ents) { if (!e.alive || e === p) continue; if (e.team === 'A') dot(e.x, e.y, e.kind === 'truck' ? '#c8e8ff' : '#5aa0ff'); else if (shouldDraw(e)) dot(e.x, e.y, '#ff3a3a'); }
  const pcx = ox + p.x / TS * k, pcy = oy + p.y / TS * k;
  const rr = (RADAR_R / TS) * k;
  const fullR = Math.max(world.w, world.h) * k;
  ctx.strokeStyle = 'rgba(80,255,120,0.22)'; ctx.lineWidth = 1;
  for (let gx = mapX; gx < mapX + mmW; gx += 14) { ctx.beginPath(); ctx.moveTo(gx, mapTop); ctx.lineTo(gx, mapTop + mmH); ctx.stroke(); }
  for (let gy = mapTop; gy < mapTop + mmH; gy += 14) { ctx.beginPath(); ctx.moveTo(mapX, gy); ctx.lineTo(mapX + mmW, gy); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(80,255,120,0.34)';
  ctx.beginPath(); ctx.arc(pcx, pcy, rr * 0.5, 0, 6.283); ctx.stroke();
  ctx.beginPath(); ctx.arc(pcx, pcy, rr, 0, 6.283); ctx.stroke();
  ctx.strokeStyle = 'rgba(80,255,120,0.20)';
  ctx.beginPath(); ctx.arc(pcx, pcy, fullR, 0, 6.283); ctx.stroke();
  const sw = G.t * 2.4;
  ctx.strokeStyle = 'rgba(125,255,58,0.55)'; ctx.beginPath(); ctx.moveTo(pcx, pcy); ctx.lineTo(pcx + Math.cos(sw) * fullR, pcy + Math.sin(sw) * fullR); ctx.stroke();
  ctx.fillStyle = 'rgba(125,255,58,0.10)'; ctx.beginPath(); ctx.moveTo(pcx, pcy); ctx.arc(pcx, pcy, fullR, sw - 0.35, sw); ctx.closePath(); ctx.fill();
  const objPt = (G.objId === 'escolta' ? (G.trucks.find(t => t.alive && !t.done) || world.extract) : world.points[0]) || world.extract;
  if (objPt) {
    const ang = Math.atan2(objPt.y - p.y, objPt.x - p.x);
    ctx.strokeStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(pcx + Math.cos(ang) * 6, pcy + Math.sin(ang) * 6); ctx.lineTo(pcx + Math.cos(ang) * Math.min(rr, 40), pcy + Math.sin(ang) * Math.min(rr, 40)); ctx.stroke();
  }
  if ((G.t * 4 | 0) % 2) dot(p.x, p.y, '#ffffff', 3);
  ctx.strokeStyle = '#7dff3a'; ctx.beginPath(); ctx.moveTo(pcx, pcy); ctx.lineTo(pcx + Math.cos(p.ta) * 6, pcy + Math.sin(p.ta) * 6); ctx.stroke();
  ctx.restore();
}

function drawMissionMFD(x, y, w, h) {
  mfdBox(x, y, w, h, 'MISION', '#9fd8a8');
  if (G.mode === 'train') {
    const mn = (MAPS[G.mapI] && MAPS[G.mapI].name) || '';
    text('ENTRENAMIENTO', x + 4, y + 12, '#7fe6ff');
    text(mn.slice(0, 12), x + 4, y + 20, '#a8c0a8');
    text((G.trainArmed ? 'ARMADOS' : 'DESARMADOS') + ' [O]', x + 4, y + 28, G.trainArmed ? '#ff9a6a' : '#8ac8ff');
    text('[N] BLANCO', x + 4, y + 36, '#8aa090');
    return;
  }
  const o = OBJECTIVES[G.objI] || { name: 'MISION' };
  const left = Math.max(0, (G.timeLimit || 0) - (G.missionT || 0));
  text((o.name || '').slice(0, 16), x + 4, y + 12, '#ffd23a');
  text('T-' + fmtT(left), x + w - 4, y + 12, left < 30 && (G.t * 2 | 0) % 2 ? '#ff3a3a' : '#e8f0d0', 1, 'right');
  const aliveA = ents.filter(e => e.alive && e.team === 'A' && e.spec).length, aliveB = ents.filter(e => e.alive && e.team === 'B' && e.spec).length;
  const tA = (G.tickets && G.tickets.A != null) ? G.tickets.A : 0;
  const tB = (G.tickets && G.tickets.B != null) ? G.tickets.B : 0;
  text('AZUL ' + tA + ' /' + aliveA, x + 4, y + 21, '#8ac8ff');
  text('ROJO ' + aliveB + '/' + tB, x + 4, y + 29, '#ff9a80');
  if (G.cap) {
    const c = G.cap.contested ? ((G.t * 4 | 0) % 2 ? '#ff9a2a' : '#7a4a10') : G.objId === 'asalto' ? '#5aa0ff' : '#ff5a3a';
    bar(x + 4, y + 37, w - 8, 4, G.cap.prog || 0, c, '#1a1a1a');
    text(G.cap.contested ? 'DISPUTADO' : 'ALFA ' + Math.round((G.cap.prog || 0) * 100) + '%', x + 4, y + 43, c);
  } else if (G.cq && world.points) {
    let xx = x + 4;
    world.points.forEach((pt) => { const ow = G.cq.owner[world.points.indexOf(pt)], c = ow === 'A' ? '#5aa0ff' : ow === 'B' ? '#ff5a3a' : '#8a8a8a'; ctx.fillStyle = c; ctx.fillRect(xx, y + 37, 14, 7); ctx.fillStyle = '#000'; ctx.fillRect(xx + 1, y + 38, 12, 5); text(pt.name[0], xx + 7, y + 38, c, 1, 'center', null); xx += 16; });
    const sA = (G.cq.score && G.cq.score.A) || 0, sB = (G.cq.score && G.cq.score.B) || 0;
    text(sA + '-' + sB, x + w - 4, y + 38, '#c8d0c0', 1, 'right');
  } else if (G.objId === 'escolta' && world.route) {
    const R = world.route, live = G.trucks.filter(t => t.alive && !t.done), lead = live[0]; const prog = lead ? lead.wp / R.length : (G.delivered ? 1 : 0);
    bar(x + 4, y + 37, w - 8, 4, prog, '#8ac8ff', '#1a1a1a');
    text('OK ' + (G.delivered||0) + '/2  KO ' + (G.lost||0), x + 4, y + 43, '#c8d0c0');
  }
}

function drawLeftCockpit() {
  const p = player;
  const w = VPX, h = H, x = 0, y = 0;
  if (w <= 0) return;
  ctx.fillStyle = '#1f2620'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#0b120d'; ctx.fillRect(x + 2, y + 2, w - 3, h - 4);
  ctx.strokeStyle = '#5a6a58'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#2a3a2a'; ctx.fillRect(w - 2, y, 2, h);
  ctx.fillStyle = '#98a890';
  for (let ry = 14; ry < h; ry += 46) { ctx.fillRect(x + 3, ry, 2, 2); ctx.fillRect(w - 7, ry, 2, 2); }
  ctx.fillStyle = '#2a3a2c'; ctx.fillRect(x + 4, y + 3, w - 10, 10);
  ctx.strokeStyle = '#7ea07a'; ctx.strokeRect(x + 4.5, y + 3.5, w - 11, 9);
  text('PILOTO / MFD-L', x + 7, y + 5, '#b8f0c0');
  const blink = (G.t * 2 | 0) % 2;
  ctx.fillStyle = blink ? '#7dff3a' : '#244a1a'; ctx.fillRect(w - 20, y + 6, 4, 4);
  ctx.fillStyle = (p && p.heat > 85) ? (blink ? '#ff5a3a' : '#601a10') : '#3a2a10'; ctx.fillRect(w - 14, y + 6, 4, 4);

  const pad = 4, gap = 3, innerW = w - pad * 2 - 2;
  let yy = y + 16;
  const schematicH = clamp(Math.floor(h * 0.26), 60, 84);
  const statusH = clamp(Math.floor(h * 0.22), 54, 72);
  const ordersH = 34;
  const weapH = Math.max(52, h - yy - schematicH - statusH - ordersH - gap * 4 - 4);
  if (p && p.alive) {
    drawMechSchematic(x + pad, yy, innerW, schematicH, p, 'TU MECH', { hitPart: G.hitPart, hitT: G.hitPartT });
    yy += schematicH + gap;
    drawStatusCompact(x + pad, yy, innerW, statusH);
    yy += statusH + gap;
    drawOrdersCompact(x + pad, yy, innerW, ordersH);
    yy += ordersH + gap;
    drawWeaponsCompact(x + pad, yy, innerW, weapH);
  } else {
    mfdBox(x + pad, yy, innerW, schematicH, 'TU MECH', '#9fd8a8'); text('SIN SEÑAL', x + pad + innerW/2, yy + schematicH/2, '#8a6a5a', 1, 'center');
    yy += schematicH + gap;
    mfdBox(x + pad, yy, innerW, statusH, 'ENG/FLT', '#9fd8a8'); text('OFFLINE', x + pad + 6, yy + 16, '#8a6a5a');
    yy += statusH + gap;
    drawOrdersCompact(x + pad, yy, innerW, ordersH);
    yy += ordersH + gap;
    mfdBox(x + pad, yy, innerW, weapH, 'WPN/STS', '#9fd8a8'); text('OFFLINE', x + pad + 6, yy + 16, '#8a6a5a');
  }
}

function drawRightCockpit() {
  const p = player;
  const w = W - (VPX + VPW), h = H, x = VPX + VPW, y = 0;
  if (w <= 0) return;
  ctx.fillStyle = '#1f2620'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#0b120d'; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  ctx.strokeStyle = '#5a6a58'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = '#2a3a2a'; ctx.fillRect(x, y, 2, h);
  ctx.fillStyle = '#98a890';
  for (let ry = 14; ry < h; ry += 46) { ctx.fillRect(x + 4, ry, 2, 2); ctx.fillRect(x + w - 6, ry, 2, 2); }
  ctx.fillStyle = '#2a3a2c'; ctx.fillRect(x + 4, y + 3, w - 10, 10);
  ctx.strokeStyle = '#7ea07a'; ctx.strokeRect(x + 4.5, y + 3.5, w - 11, 9);
  text('BATALLA / MFD-R', x + 7, y + 5, '#b8f0c0');

  const pad = 4, gap = 3, innerW = w - pad * 2 - 2;
  let yy = y + 16;
  const tgt = (G.track && G.lock) || G.hover || null;
  const missionH = clamp(Math.floor(h * 0.18), 52, 62);
  const tgtH = clamp(Math.floor(h * 0.24), 58, 80);
  const telH = 52;
  const mapH = clamp(Math.floor(h * 0.24), 62, 92);
  const squadH = Math.max(46, h - yy - missionH - tgtH - telH - mapH - gap * 5 - 4);
  drawMissionMFD(x + pad, yy, innerW, missionH); yy += missionH + gap;
  drawMechSchematic(x + pad, yy, innerW, tgtH, tgt, 'TGT/DMG', { hitPart: null, hitT: 0 }); yy += tgtH + gap;
  drawTargetTelemetry(x + pad, yy, innerW, telH, tgt); yy += telH + gap;
  drawMapMFD(x + pad, yy, innerW, mapH); yy += mapH + gap;
  drawTeamCompact(x + pad, yy, innerW, squadH);
}

function drawHitIndicator() {
  if (!G.hitFlash || G.hitFlash <= 0 || !player) return;
  const a = G.hitDir - (player.ta || player.h); // relativo a la dirección del torso
  const cx = VPX + VPW / 2, cy = VPY + VPH / 2 - 10, r = 34;
  ctx.save();
  ctx.globalAlpha = Math.min(0.9, G.hitFlash * 3);
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.fillStyle = '#ff3a2a';
  ctx.beginPath(); ctx.moveTo(r + 12, 0); ctx.lineTo(r, -7); ctx.lineTo(r, 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff7a5a';
  ctx.beginPath(); ctx.moveTo(r + 8, 0); ctx.lineTo(r + 2, -4); ctx.lineTo(r + 2, 4); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawHUD() {
  const p = player;
  // HUD de juego en viewport, cabina en bordes laterales
  if (G.mode !== 'train' && p && p.alive && world) { for (const q of (world.points||[])) edgeMarker(q.x, q.y, q.name, capColor(q)); if (world.extract) edgeMarker(world.extract.x, world.extract.y, 'EXTRACCION', '#6dff4a'); const lead = (G.trucks||[]).find(t => t.alive && !t.done); if (lead) edgeMarker(lead.x, lead.y, 'CONVOY', '#8ac8ff'); }
  if (G.track && G.lock) edgeMarker(G.lock.x, G.lock.y, 'BLANCO', '#ff3a3a');
  drawReticle();
  drawHitIndicator();
  // marcos de cabina (izq: mech propio, der: batalla/rivales)
  drawLeftCockpit();
  drawRightCockpit();
  if (!p || !p.alive) {
    if (G.mode === 'battle') { const r = (G.respawns||[]).find(q => q.spec && q.spec.isPlayer); text(r ? 'EYECTADO · NUEVO MECH EN ' + Math.ceil(r.t - (G.missionT||0)) + 'S' : 'SIN REFUERZOS', VPX + VPW / 2, VPH / 2 + 30, '#ff6a3a', 1, 'center'); }
    drawMsg(); return;
  }
  if (G.ejectT > 0) { text('EYECCION', VPX + VPW / 2, VPH * 0.62, '#ff6a3a', 1, 'center'); bar(VPX + VPW / 2 - 30, VPH * 0.62 + 8, 60, 4, G.ejectT / 1.2, '#ff6a3a', '#300'); }
  if (p.shutdown > 0) { text('APAGADO · REINICIO EN ' + p.shutdown.toFixed(1) + 'S', VPX + VPW / 2, VPH * 0.6, '#ff3a3a', 2, 'center'); crtStatic = 0.18; }
  else if (p.heat > 85 && (G.t * 3 | 0) % 2) text('¡CALOR CRITICO!', VPX + VPW / 2, VPH * 0.6, '#ff3a3a', 1, 'center');
  drawMsg();
  if (TOUCH) drawTouch();
}
