'use strict';
// =====================================================================
//  Mundo: casillas, generación de mapas, pintado previo, línea de
//  visión, colisiones, búsqueda de caminos y daños al escenario
// =====================================================================
const T_G = 0, T_B = 1, T_R = 2, T_TR = 3, T_ST = 4, T_WA = 5, T_RD = 6, T_PZ = 7;
const MAP_PAL = {
  desierto: { g: ['#9c6b40', '#94643a', '#a3734a', '#8c5d36'], dune: '#b5814f', dip: '#7e5232', road: '#6e5a48', pz: '#7a6a58', rub: ['#6a5a4a', '#585048', '#7a6858'],
    rock: ['#5a4232', '#6e5242', '#82644f', '#3a2a20'], build: ['#7a6e62', '#8a7e70', '#6a5e52', '#80705c'], tree: 'dead', water: ['#2a5a6a', '#3a7484', '#5a9aa0'], shore: '#b08a5a', mini: [150, 100, 60], amb: 'dust' },
  valle: { g: ['#3f6b2f', '#477535', '#3a632b', '#4c7a38'], dune: '#55823e', dip: '#33592a', road: '#7a6a4a', pz: '#8a7a5a', rub: ['#6a6058', '#5a524a', '#7a7068'],
    rock: ['#5e5e58', '#73736c', '#868680', '#3e3e3a'], build: ['#8a4a3a', '#9a5a40', '#6a6a62', '#7a5a48'], tree: 'leaf', water: ['#2a5a8a', '#3a6a9a', '#7ab0d8'], shore: '#6a7a4a', mini: [60, 104, 46], amb: 'pollen' },
  bosque: { g: ['#2d4a25', '#33522a', '#294420', '#375a2d'], dune: '#3a5e30', dip: '#243c1e', road: '#5a4a34', pz: '#5a5040', rub: ['#4a4a44', '#3e3e38', '#5a5a52'],
    rock: ['#585a58', '#6a6c6a', '#7c7e7c', '#3a3c3a'], build: ['#5a4a3a', '#6a5a48', '#4e4e48'], tree: 'pine', water: ['#24506e', '#2e5e80', '#6a9ab8'], shore: '#4a5a3a', mini: [44, 72, 36], amb: 'fog' },
  ciudad: { g: ['#5a5a56', '#55554f', '#60605a', '#525250'], dune: '#5e5e58', dip: '#4e4e4a', road: '#2e2f31', pz: '#6a6862', rub: ['#4a4644', '#5a5450', '#3a3836'],
    rock: ['#585a58', '#6a6c6a', '#7c7e7c', '#3a3c3a'], build: ['#6a6a70', '#7a7468', '#5a5e66', '#80786a', '#4e525a', '#706660'], tree: 'park', water: ['#24506e', '#2e5e80', '#6a9ab8'], shore: '#5a5a56', mini: [86, 86, 82], amb: 'ash' },
};
let world = null;

function makeWorld(w, h, type, seed) {
  const cv = mk(w * TS, h * TS), dc = mk(w * TS, h * TS), mini = mk(w, h);
  return {
    w, h, type, seed, pal: MAP_PAL[type],
    t: new Uint8Array(w * h), ht: new Uint8Array(w * h), hp: new Float32Array(w * h), bid: new Int32Array(w * h), was: new Uint8Array(w * h),
    canvas: cv, cctx: cv.getContext('2d'), decal: dc, dctx: dc.getContext('2d'), mini, mctx: mini.getContext('2d'),
    bases: {}, points: [], route: null, extract: null, center: { x: w * TS / 2, y: h * TS / 2 },
  };
}
const tIdx = (tx, ty) => ty * world.w + tx;
const inMap = (tx, ty) => tx >= 0 && ty >= 0 && tx < world.w && ty < world.h;
function tget(tx, ty) { return inMap(tx, ty) ? world.t[ty * world.w + tx] : T_R; }
function htget(tx, ty) { return inMap(tx, ty) ? world.ht[ty * world.w + tx] : 255; }
const tAt = (x, y) => tget(Math.floor(x / TS), Math.floor(y / TS));
const blocksT = v => v === T_B || v === T_R;
// ¿la casilla bloquea a algo que está a altura z (m)?
function solidFor(tx, ty, z) { if (!inMap(tx, ty)) return true; const i = ty * world.w + tx, v = world.t[i]; return (v === T_B || v === T_R) && world.ht[i] > z + 1.5; }
// altura del suelo (azotea incluida) en un punto
function groundH(x, y) { const tx = Math.floor(x / TS), ty = Math.floor(y / TS); if (!inMap(tx, ty)) return 0; const i = ty * world.w + tx; return world.t[i] === T_B ? world.ht[i] : 0; }

// mueve un círculo contra las casillas (separando ejes)
function moveCircle(e, dx, dy) {
  const r = { hx: false, hy: false }, s = e.r * 0.72, z = e.z || 0;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4)), sx = dx / n, sy = dy / n;
  const hit = (x, y) => { const x0 = Math.floor((x - s) / TS), x1 = Math.floor((x + s) / TS), y0 = Math.floor((y - s) / TS), y1 = Math.floor((y + s) / TS); for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solidFor(tx, ty, z)) return true; return false; };
  for (let i = 0; i < n; i++) {
    if (sx) { if (hit(e.x + sx, e.y)) r.hx = true; else e.x += sx; }
    if (sy) { if (hit(e.x, e.y + sy)) r.hy = true; else e.y += sy; }
  }
  return r;
}
// línea de visión / de tiro a una altura dada (m)
function losClear(x0, y0, x1, y1, alt) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 5);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
    if (!inMap(tx, ty)) return false;
    const j = ty * world.w + tx, v = world.t[j];
    if ((v === T_B || v === T_R) && world.ht[j] > alt) return false;
    if (alt < 18 && typeof smokes !== 'undefined') {
      for (const s of smokes) { if (s.life > 0.5 && Math.hypot(x - s.x, y - s.y) < s.r) { return false; } }
    }
  }
  return true;
}

// ---------- A* sobre casillas (8 direcciones) ----------
let AS = null;
function astarInit() {
  const N = world.w * world.h;
  AS = { g: new Float32Array(N), from: new Int32Array(N), stamp: new Uint32Array(N), closed: new Uint32Array(N), gen: 1, heap: new Int32Array(N * 4), f: new Float32Array(N) };
}
function tileCost(i, carve) {
  const v = world.t[i];
  if (v === T_B || v === T_R) return carve ? 25 : -1;
  if (v === T_WA) return 3; if (v === T_TR) return 1.6; return 1;
}
function findPath(sx, sy, gx, gy, carve = false, maxN = 9000) {
  const w = world.w, h = world.h;
  let s0x = clamp(Math.floor(sx / TS), 0, w - 1), s0y = clamp(Math.floor(sy / TS), 0, h - 1);
  let g0x = clamp(Math.floor(gx / TS), 0, w - 1), g0y = clamp(Math.floor(gy / TS), 0, h - 1);
  // si el destino es sólido, busca la casilla libre más cercana
  if (!carve && tileCost(g0y * w + g0x) < 0) { let best = null, bd = 1e9; for (let r = 1; r < 6 && !best; r++) for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) { const x = g0x + ox, y = g0y + oy; if (!inMap(x, y) || tileCost(y * w + x) < 0) continue; const d = ox * ox + oy * oy; if (d < bd) { bd = d; best = [x, y]; } } if (best) [g0x, g0y] = best; else return null; }
  const A = AS, gen = ++A.gen, start = s0y * w + s0x, goal = g0y * w + g0x;
  const H = i => { const dx = Math.abs(i % w - g0x), dy = Math.abs((i / w | 0) - g0y); return (dx + dy) + (1.414 - 2) * Math.min(dx, dy); };
  let hn = 0; const heap = A.heap, f = A.f;
  const push = i => { let k = hn++; heap[k] = i; while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[heap[k]]) break; const t = heap[p]; heap[p] = heap[k]; heap[k] = t; k = p; } };
  const pop = () => { const top = heap[0]; heap[0] = heap[--hn]; let k = 0; for (; ;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < hn && f[heap[l]] < f[heap[m]]) m = l; if (r < hn && f[heap[r]] < f[heap[m]]) m = r; if (m === k) break; const t = heap[m]; heap[m] = heap[k]; heap[k] = t; k = m; } return top; };
  A.stamp[start] = gen; A.g[start] = 0; A.from[start] = -1; f[start] = H(start); push(start);
  let found = false, n = 0, bestI = start, bestH = H(start);
  while (hn > 0 && n++ < maxN) {
    const i = pop(); if (A.closed[i] === gen) continue; A.closed[i] = gen;
    if (i === goal) { found = true; break; }
    const hh = H(i); if (hh < bestH) { bestH = hh; bestI = i; }
    const x = i % w, y = i / w | 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if (!ox && !oy) continue; const nx = x + ox, ny = y + oy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx; if (A.closed[j] === gen) continue;
      const c = tileCost(j, carve); if (c < 0) continue;
      if (ox && oy && (tileCost(y * w + nx, carve) < 0 || tileCost(ny * w + x, carve) < 0)) continue;
      const ng = A.g[i] + c * (ox && oy ? 1.414 : 1);
      if (A.stamp[j] !== gen || ng < A.g[j]) { A.stamp[j] = gen; A.g[j] = ng; A.from[j] = i; f[j] = ng + H(j); push(j); }
    }
  }
  let i = found ? goal : bestI; const out = [];
  while (i >= 0 && i !== start) { out.push(i); i = A.from[i]; if (out.length > 2000) break; }
  out.reverse();
  return out;
}
// convierte índices de casilla en puntos y los suaviza con línea recta transitable
function pathPoints(sx, sy, idx, r) {
  if (!idx || !idx.length) return [];
  const w = world.w, pts = idx.map(i => ({ x: (i % w) * TS + 8, y: (i / w | 0) * TS + 8 }));
  const out = []; let cx = sx, cy = sy, k = 0;
  while (k < pts.length) {
    let far = k;
    for (let j = Math.min(pts.length - 1, k + 12); j > k; j--) if (walkLine(cx, cy, pts[j].x, pts[j].y, r)) { far = j; break; }
    out.push(pts[far]); cx = pts[far].x; cy = pts[far].y; k = far + 1;
  }
  return out;
}
function walkLine(x0, y0, x1, y1, r) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 6), nx = -(y1 - y0) / (d || 1) * r * 0.8, ny = (x1 - x0) / (d || 1) * r * 0.8;
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    for (const s of [-1, 0, 1]) { const v = tAt(x + nx * s, y + ny * s); if (v === T_B || v === T_R || v === T_WA) return false; } }
  return true;
}

// ---------- generación ----------
function genWorld(type, seed, opts) {
  // estrategia: mapa más grande para maniobrar con un ejército
  const big = opts.mode !== 'train', w = opts.mode === 'strat' ? 128 : big ? 100 : 72, h = w;
  world = makeWorld(w, h, type, seed); astarInit();
  const R = mulberry(seed), t = world.t, ht = world.ht, hp = world.hp, bid = world.bid;
  let nb = 1;
  const S = (x, y, v, hh = 0) => { if (!inMap(x, y)) return; const i = y * w + x; t[i] = v; ht[i] = v === T_R ? 99 : hh; hp[i] = v === T_B ? 18 + hh * 1.6 : 0; if (v !== T_B) bid[i] = 0; };
  const building = (x0, y0, bw, bh, hh, ruin = 0) => { const id = nb++; for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) { if (!inMap(x, y)) continue; if (ruin && R() < ruin) { S(x, y, T_ST); world.was[y * w + x] = 2; continue; } S(x, y, T_B, hh); bid[y * w + x] = id; } };
  const s1 = seed % 997;
  if (type === 'desierto') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (fbm(x * 0.09, y * 0.09, s1 + 3) > 0.66) S(x, y, T_R);
    for (let k = 0; k < (big ? 11 : 6); k++) { const cx = 4 + R() * (w - 8) | 0, cy = 4 + R() * (h - 8) | 0, n = 1 + R() * 3 | 0;
      for (let i = 0; i < n; i++) building(cx + (R() * 8 - 4 | 0), cy + (R() * 8 - 4 | 0), 2 + R() * 4 | 0, 2 + R() * 3 | 0, 8 + R() * 12 | 0, R() < 0.5 ? 0.25 : 0); }
    for (let i = 0; i < w * h * 0.012; i++) { const x = R() * w | 0, y = R() * h | 0; if (tget(x, y) === T_G) S(x, y, T_TR); }
  } else if (type === 'valle') {
    for (const yr of [0.3, 0.7]) { const ph = R() * 6, y0 = h * yr, wd = 1.3 + R() * 0.8;
      for (let x = 0; x < w; x++) { const yc = y0 + Math.sin(x * 0.08 + ph) * 4 + (fbm(x * 0.05, yr * 10, s1) - 0.5) * 10; for (let y = Math.floor(yc - wd); y <= Math.ceil(yc + wd); y++) S(x, y, T_WA); } }
    for (let k = 0; k < 2; k++) { const cx = 10 + R() * (w - 20), cy = h * (0.42 + R() * 0.16), rx = 4 + R() * 4, ry = 3 + R() * 3;
      for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) { const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (fbm(x * 0.3, y * 0.3, s1 + 9) - 0.5) * 0.6; if (d < 1) S(x, y, T_WA); } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (tget(x, y) !== T_G) continue; const f = fbm(x * 0.08, y * 0.08, s1 + 5); if (f > 0.6 && R() < 0.8) S(x, y, T_TR); else if (fbm(x * 0.1, y * 0.1, s1 + 11) > 0.76) S(x, y, T_R); }
    for (let k = 0; k < (big ? 6 : 3); k++) { const x = 3 + R() * (w - 8) | 0, y = 3 + R() * (h - 8) | 0; if (tget(x, y) === T_G) building(x, y, 2 + R() * 3 | 0, 2 + R() * 2 | 0, 8 + R() * 5 | 0); }
  } else if (type === 'bosque') {
    { const ph = R() * 6, wd = 1.2 + R() * 0.6; for (let y = 0; y < h; y++) { const xc = w * 0.5 + Math.sin(y * 0.06 + ph) * w * 0.28 + (fbm(y * 0.05, 3, s1) - 0.5) * 12; for (let x = Math.floor(xc - wd); x <= Math.ceil(xc + wd); x++) S(x, y, T_WA); } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (tget(x, y) !== T_G) continue; const f = fbm(x * 0.11, y * 0.11, s1 + 5); if ((f > 0.4 && R() < 0.86) || R() < 0.12) S(x, y, T_TR); else if (fbm(x * 0.13, y * 0.13, s1 + 21) > 0.8) S(x, y, T_R); }
    for (let k = 0; k < (big ? 4 : 2); k++) { const x = 3 + R() * (w - 8) | 0, y = 3 + R() * (h - 8) | 0; building(x, y, 2 + R() * 2 | 0, 2 + R() * 2 | 0, 8 + R() * 6 | 0, 0.2); }
  } else { // ciudad
    const P = 11;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const sx = x % P, sy = y % P; S(x, y, (sx < 3 || sy < 3) ? T_RD : T_PZ); }
    for (let by = 0; by * P < h; by++) for (let bx = 0; bx * P < w; bx++) {
      const x0 = bx * P + 4, y0 = by * P + 4, sz = P - 5; if (x0 + sz > w || y0 + sz > h) continue;
      const r = R(), cd = Math.hypot(x0 + sz / 2 - w / 2, y0 + sz / 2 - h / 2) / (w * 0.7), hb = 10 + (1 - cd) * 16;
      if (r < 0.1) { for (const [ox, oy] of [[0, 0], [sz - 1, 0], [0, sz - 1], [sz - 1, sz - 1]]) S(x0 + ox, y0 + oy, T_TR); continue; }           // plaza
      if (r < 0.2) { for (let y = y0; y < y0 + sz; y++) for (let x = x0; x < x0 + sz; x++) { S(x, y, R() < 0.55 ? T_TR : T_G); } continue; }       // parque
      const ruin = r < 0.34 ? 0.45 : r < 0.45 ? 0.12 : 0;
      if (R() < 0.5) building(x0, y0, sz, sz, clamp(hb + rand(-6, 12), 8, 38) | 0, ruin);
      else if (R() < 0.5) { const s = 2 + R() * (sz - 4) | 0; building(x0, y0, s, sz, clamp(hb + rand(-6, 12), 8, 38) | 0, ruin); building(x0 + s + 1, y0, sz - s - 1, sz, clamp(hb + rand(-6, 12), 8, 38) | 0, ruin); }
      else { const s = 2 + R() * (sz - 4) | 0; building(x0, y0, sz, s, clamp(hb + rand(-6, 12), 8, 38) | 0, ruin); building(x0, y0 + s + 1, sz, sz - s - 1, clamp(hb + rand(-6, 12), 8, 38) | 0, ruin); }
    }
  }
  // bordes del mapa: rocas
  for (let x = 0; x < w; x++) { S(x, 0, T_R); S(x, h - 1, T_R); } for (let y = 0; y < h; y++) { S(0, y, T_R); S(w - 1, y, T_R); }
  setupLayout(R, opts);
  paintAll(); buildMini();
  return world;
}
// despeja un círculo (plaza en la ciudad)
function clearCircle(cx, cy, r, keepWater) {
  const w = world.w;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    if (x < 1 || y < 1 || x >= w - 1 || y >= world.h - 1 || Math.hypot(x - cx, y - cy) > r) continue;
    const i = y * w + x; if (keepWater && world.t[i] === T_WA) continue;
    world.t[i] = world.type === 'ciudad' ? T_PZ : T_G; world.ht[i] = 0; world.bid[i] = 0;
  }
}
function carveRoad(ax, ay, bx, by, r, setRoad) {
  const p = findPath(ax * TS + 8, ay * TS + 8, bx * TS + 8, by * TS + 8, true, 20000); const w = world.w;
  for (const i of p) { const x = i % w, y = i / w | 0;
    for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) { const xx = x + ox, yy = y + oy; if (xx < 1 || yy < 1 || xx >= w - 1 || yy >= world.h - 1) continue; const j = yy * w + xx, v = world.t[j];
      if (setRoad) { world.t[j] = T_RD; world.ht[j] = 0; world.bid[j] = 0; }
      else if (v === T_B || v === T_R) { world.t[j] = v === T_B ? T_ST : T_G; world.was[j] = v === T_B ? 2 : 0; world.ht[j] = 0; world.bid[j] = 0; } } }
  return p;
}
function setupLayout(R, opts) {
  const w = world.w, h = world.h, P = 11, city = world.type === 'ciudad';
  const snap = v => city ? Math.round((v - 1) / P) * P + 1 : v; // centro de una calle
  const pt = (x, y) => ({ x: x * TS + 8, y: y * TS + 8, tx: x, ty: y });
  if (opts.mode === 'train') {
    const c = pt(w >> 1, h >> 1); world.bases.A = c; world.bases.B = pt(w >> 1, 8); clearCircle(c.tx, c.ty, 9); return;
  }
  // todo el mapa en juego: las bases no están en el centro (simétricas por un giro de 180°),
  // los objetivos se reparten y hay tres caminos (dos flancos y el centro)
  const obj = opts.obj, strat = opts.mode === 'strat', ax = Math.round(w * (0.22 + R() * 0.56)), X = f => Math.round(w * f), Y = f => Math.round(h * f);
  world.bases.A = pt(snap(ax), h - 8); world.bases.B = pt(snap(w - 1 - ax), 8);
  if (obj === 'escolta') world.bases.B = pt(w - 9, snap(h >> 1) + (city ? 0 : 0));
  const side = R() < 0.5 ? -1 : 1;
  if (obj === 'asalto') world.points = [{ ...pt(X(0.5 + side * (0.12 + R() * 0.22)), Y(0.3 + R() * 0.1)), name: 'ALFA' }];
  if (obj === 'defensa') world.points = [{ ...pt(X(0.5 + side * (0.12 + R() * 0.22)), Y(0.6 + R() * 0.1)), name: 'ALFA' }];
  if (obj === 'conquista') {
    const P = [[0.15, 0.6, 'ALFA'], [0.5, 0.5, 'BRAVO'], [0.85, 0.4, 'CHARLIE']];
    if (strat) P.push([0.28, 0.2, 'DELTA'], [0.72, 0.8, 'ECHO']);
    const flip = R() < 0.5;   // espejo horizontal (sigue siendo justo para los dos bandos)
    world.points = P.map(([x, y, name]) => ({ ...pt(X(flip ? 1 - x : x), Y(y)), name }));
  }
  if (city) for (const p of world.points) { p.tx = Math.round((p.tx - 6) / P) * P + 6; p.ty = Math.round((p.ty - 6) / P) * P + 6; p.x = p.tx * TS + 8; p.y = p.ty * TS + 8; }
  clearCircle(world.bases.A.tx, world.bases.A.ty, 8); clearCircle(world.bases.B.tx, world.bases.B.ty, 8);
  for (const p of world.points) clearCircle(p.tx, p.ty, 5);
  // conexiones garantizadas: a cada objetivo y tres caminos entre las bases (flanco izquierdo, centro y flanco derecho)
  for (const p of [...world.points, world.bases.B]) carveRoad(world.bases.A.tx, world.bases.A.ty, p.tx, p.ty, 1, false);
  if (obj !== 'escolta') for (const f of [0.1, 0.9]) { const mx = X(f), my = h >> 1; clearCircle(mx, my, 3, false); carveRoad(world.bases.A.tx, world.bases.A.ty, mx, my, 1, false); carveRoad(mx, my, world.bases.B.tx, world.bases.B.ty, 1, false); }
  if (obj === 'escolta') {
    const sx = world.bases.A.tx, ex = city ? snap(Math.round(w * 0.3)) : Math.round(w * 0.3);
    const way = city ? [[sx, h - 12], [sx, h >> 1], [ex, h >> 1], [ex, 9]] : [[sx, h - 12], [sx + rint(-10, 10), Math.round(h * 0.66)], [ex + rint(-6, 6), Math.round(h * 0.38)], [ex, 9]];
    const route = [];
    for (let i = 0; i < way.length - 1; i++) { const p = carveRoad(way[i][0], way[i][1], way[i + 1][0], way[i + 1][1], 1, true); for (const j of p) route.push({ x: (j % w) * TS + 8, y: (j / w | 0) * TS + 8 }); }
    // simplifica la ruta
    const simp = [route[0]]; for (let i = 1; i < route.length - 1; i++) { const a = simp[simp.length - 1], b = route[i + 1]; if (!walkLine(a.x, a.y, b.x, b.y, 10)) simp.push(route[i]); } simp.push(route[route.length - 1]);
    world.route = [{ x: way[0][0] * TS + 8, y: way[0][1] * TS + 8 }, ...simp];
    world.extract = { ...pt(ex, 9), name: 'EXTRACCIÓN' }; clearCircle(ex, 9, 4, false);
  }
}

// ---------- pintado previo del terreno ----------
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; if (k > 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; } return `rgb(${r | 0},${g | 0},${b | 0})`; }
function paintAll() { paintRegion(0, 0, world.w - 1, world.h - 1); }
function paintRegion(x0, y0, x1, y1) {
  const c = world.cctx, w = world.w, pal = world.pal, s1 = world.seed % 997;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w - 1, x1); y1 = Math.min(world.h - 1, y1);
  c.save(); c.beginPath(); c.rect(x0 * TS, y0 * TS, (x1 - x0 + 1) * TS, (y1 - y0 + 1) * TS); c.clip();
  const F = (col, x, y, ww, hh) => { c.fillStyle = col; c.fillRect(x, y, ww, hh); };
  const ex0 = Math.max(0, x0 - 2), ey0 = Math.max(0, y0 - 2), ex1 = Math.min(w - 1, x1 + 1), ey1 = Math.min(world.h - 1, y1 + 1);
  // 1) suelo
  for (let ty = ey0; ty <= ey1; ty++) for (let tx = ex0; tx <= ex1; tx++) {
    const i = ty * w + tx, v = world.t[i], X = tx * TS, Y = ty * TS, hh = hash(tx, ty), R = mulberry((tx * 7919 + ty * 104729) ^ world.seed);
    if (v === T_RD) {
      F(pal.road, X, Y, TS, TS); for (let k = 0; k < 6; k++) F(shade(pal.road, R() * 0.16 - 0.08), X + R() * 15 | 0, Y + R() * 15 | 0, 1, 1);
      if (world.type === 'ciudad') { const u = tget(tx, ty - 1), d = tget(tx, ty + 1), l = tget(tx - 1, ty), r = tget(tx + 1, ty);
        if (tx % 11 === 1 && u === T_RD && d === T_RD && ty % 2 === 0) F('#a09a70', X + 7, Y + 2, 2, 8);
        if (ty % 11 === 1 && l === T_RD && r === T_RD && tx % 2 === 0) F('#a09a70', X + 2, Y + 7, 8, 2); }
    } else if (v === T_PZ) {
      F(pal.pz, X, Y, TS, TS); c.fillStyle = shade(pal.pz, -0.12); c.fillRect(X, Y + 7, TS, 1); c.fillRect(X + (ty % 2 ? 4 : 12), Y, 1, 7); c.fillRect(X + (ty % 2 ? 12 : 4), Y + 8, 1, 8);
    } else if (v === T_WA) {
      F(pal.water[0], X, Y, TS, TS); for (let k = 0; k < 3; k++) F(pal.water[1], X + R() * 12 | 0, Y + R() * 15 | 0, 4, 1);
      c.fillStyle = pal.shore; if (tget(tx, ty - 1) !== T_WA) c.fillRect(X, Y, TS, 2); if (tget(tx, ty + 1) !== T_WA) c.fillRect(X, Y + 14, TS, 2); if (tget(tx - 1, ty) !== T_WA) c.fillRect(X, Y, 2, TS); if (tget(tx + 1, ty) !== T_WA) c.fillRect(X + 14, Y, 2, TS);
    } else {
      const f = fbm(tx * 0.15, ty * 0.15, s1 + 40);
      F(f > 0.62 ? pal.dune : f < 0.36 ? pal.dip : pal.g[hh * pal.g.length | 0], X, Y, TS, TS);
      for (let k = 0; k < 10; k++) F(pal.g[R() * pal.g.length | 0], X + R() * 15 | 0, Y + R() * 15 | 0, 1 + (R() < 0.3), 1);
      if (world.type === 'valle' || world.type === 'bosque') for (let k = 0; k < 4; k++) F(shade(pal.g[0], 0.15), X + R() * 15 | 0, Y + R() * 14 | 0, 1, 2);
      if (world.type === 'desierto' && hh < 0.08) { F('#6a5040', X + 5, Y + 6, 3, 2); F('#b89060', X + 5, Y + 5, 2, 1); }
      if (v === T_ST) {
        if (world.was[i] === 1) { F('rgba(0,0,0,0.3)', X + 3, Y + 7, 10, 3); F('#5a4028', X + 2, Y + 6, 11, 3); F('#7a5838', X + 2, Y + 6, 11, 1); F('#4a3420', X + 6, Y + 3, 3, 3); }
        else { for (let k = 0; k < 9; k++) { const col = pal.rub[R() * pal.rub.length | 0], a = R() * 13 | 0, b = R() * 13 | 0, s = 1 + R() * 3 | 0; F('rgba(0,0,0,0.35)', X + a + 1, Y + b + 1, s, s); F(col, X + a, Y + b, s, s); } }
      }
    }
  }
  // 2) sombras de edificios, rocas y árboles
  for (let ty = ey0; ty <= ey1; ty++) for (let tx = ex0; tx <= ex1; tx++) {
    const i = ty * w + tx, v = world.t[i], X = tx * TS, Y = ty * TS;
    if (v === T_B) { const k = Math.min(12, world.ht[i] * 0.32); F('rgba(0,0,0,0.38)', X + k * 0.6, Y + k, TS, TS); }
    else if (v === T_R) F('rgba(0,0,0,0.3)', X + 3, Y + 5, TS, TS);
    else if (v === T_TR) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(X + 10, Y + 12, 6, 0, 6.283); c.fill(); }
  }
  // 3) azoteas, rocas y copas
  for (let ty = ey0; ty <= ey1; ty++) for (let tx = ex0; tx <= ex1; tx++) {
    const i = ty * w + tx, v = world.t[i], X = tx * TS, Y = ty * TS, hh = hash(tx * 3, ty * 5), R = mulberry((tx * 31 + ty * 7717) ^ world.seed);
    if (v === T_B) {
      const id = world.bid[i], hk = (world.ht[i] - 8) / 30, base = shade(pal.build[id % pal.build.length], hk * 0.25 - 0.05);
      F(base, X, Y, TS, TS);
      const same = (x, y) => inMap(x, y) && world.t[y * w + x] === T_B && world.bid[y * w + x] === id;
      c.fillStyle = shade(pal.build[id % pal.build.length], 0.25 + hk * 0.2); if (!same(tx, ty - 1)) c.fillRect(X, Y, TS, 1); if (!same(tx - 1, ty)) c.fillRect(X, Y, 1, TS);
      c.fillStyle = shade(pal.build[id % pal.build.length], -0.45); if (!same(tx, ty + 1)) c.fillRect(X, Y + 15, TS, 1); if (!same(tx + 1, ty)) c.fillRect(X + 15, Y, 1, TS);
      c.fillStyle = shade(pal.build[id % pal.build.length], -0.15); if (!same(tx, ty - 1)) c.fillRect(X, Y + 2, TS, 1); if (!same(tx - 1, ty)) c.fillRect(X + 2, Y, 1, TS); if (!same(tx, ty + 1)) c.fillRect(X, Y + 13, TS, 1); if (!same(tx + 1, ty)) c.fillRect(X + 13, Y, 1, TS);
      if (hh < 0.25) { F('#2a2a2c', X + 4, Y + 4, 5, 5); F('#4a4a50', X + 4, Y + 4, 5, 1); }
      else if (hh < 0.4) { F('#8a8a88', X + 6, Y + 5, 6, 4); F('#5a5a58', X + 6, Y + 8, 6, 1); F('#3a3a38', X + 8, Y + 6, 2, 2); }
      else if (hh < 0.48 && world.ht[i] > 20) { F('#c03020', X + 7, Y + 7, 2, 2); }
      if (world.type === 'ciudad' && world.ht[i] > 24 && hh > 0.85) for (let k = 0; k < 3; k++) F('rgba(255,230,150,0.25)', X + 3 + k * 4, Y + 11, 2, 1);
    } else if (v === T_R) {
      F(pal.rock[0], X, Y, TS, TS);
      for (let k = 0; k < 8; k++) { const a = R() * 12 | 0, b = R() * 12 | 0, s = 2 + R() * 4 | 0; F(pal.rock[1 + (R() * 2 | 0)], X + a, Y + b, s, s); }
      c.fillStyle = pal.rock[3]; if (tget(tx, ty + 1) !== T_R) c.fillRect(X, Y + 13, TS, 3); if (tget(tx + 1, ty) !== T_R) c.fillRect(X + 14, Y, 2, TS);
      c.fillStyle = pal.rock[2]; if (tget(tx, ty - 1) !== T_R) c.fillRect(X, Y, TS, 2); if (tget(tx - 1, ty) !== T_R) c.fillRect(X, Y, 2, TS);
    } else if (v === T_TR) {
      const cx = X + 8 + (hh * 4 - 2 | 0), cy = Y + 8 + (hash(tx, ty * 3) * 4 - 2 | 0);
      const disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); };
      if (pal.tree === 'dead') { c.strokeStyle = '#4a3624'; c.lineWidth = 1.5; for (let k = 0; k < 5; k++) { const a = R() * 6.283, l = 4 + R() * 5; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); c.stroke(); } disc(cx, cy, 2, '#3a2818'); }
      else if (pal.tree === 'pine') { disc(cx, cy, 8, '#1a3418'); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + hh; disc(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 3, '#24461f'); } disc(cx, cy, 4, '#2e5a28'); disc(cx - 1, cy - 1, 2, '#3e7034'); }
      else { const g = pal.tree === 'park' ? ['#2a5a24', '#3a7430', '#4e8c3e'] : ['#2c5a22', '#3c7a2c', '#58983e']; disc(cx, cy, 8, g[0]); for (let k = 0; k < 4; k++) disc(cx + R() * 6 - 3, cy + R() * 6 - 3, 3 + R() * 2, g[1]); disc(cx - 2, cy - 2, 3, g[2]); }
    }
  }
  c.restore();
}
function miniColor(i) {
  const v = world.t[i], p = world.pal;
  if (v === T_B) { const k = 90 + world.ht[i] * 3; return [k, k, k + 6]; }
  if (v === T_R) return [110, 96, 84]; if (v === T_TR) return [30, 90, 34]; if (v === T_WA) return [40, 90, 140];
  if (v === T_RD) return [44, 44, 46]; if (v === T_PZ) return [100, 98, 92]; if (v === T_ST) return [80, 74, 66];
  return p.mini.map(v => v * 0.5 | 0);   // suelo oscuro: resaltan edificios, agua y unidades
}
function buildMini() {
  const w = world.w, h = world.h, id = world.mctx.createImageData(w, h), d = id.data;
  for (let i = 0; i < w * h; i++) { const c = miniColor(i); d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; }
  world.mctx.putImageData(id, 0, 0);
}
function miniTile(tx, ty) { const c = miniColor(ty * world.w + tx); world.mctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; world.mctx.fillRect(tx, ty, 1, 1); }

// ---------- daños al escenario ----------
function damageTile(tx, ty, amt) {
  if (!inMap(tx, ty)) return;
  const i = ty * world.w + tx, v = world.t[i];
  if (v === T_B) { world.hp[i] -= amt; if (world.hp[i] <= 0) collapseTile(tx, ty); }
  else if (v === T_TR && amt >= 4) knockTree(tx, ty);
}
function collapseTile(tx, ty) {
  const i = ty * world.w + tx, x = tx * TS + 8, y = ty * TS + 8, h0 = world.ht[i];
  world.t[i] = T_ST; world.was[i] = 2; world.ht[i] = 0; world.bid[i] = 0;
  SFX.crash(vol(x, y) * 0.8); G.shake = Math.max(G.shake, 3 * vol(x, y));
  for (let k = 0; k < 26; k++) { const a = rand(0, 6.283), s = rand(10, 60); parts.push({ x: x + rand(-8, 8), y: y + rand(-8, 8), vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.8, 2), max: 2, c: pick(['#8a8478', '#6a645a', '#9a9488', '#4a4640']), sz: rint(2, 5), drag: 2, fade: true }); }
  for (let k = 0; k < 8; k++) parts.push({ x: x + rand(-6, 6), y: y + rand(-6, 6), vx: rand(-8, 8), vy: rand(-14, -4), life: rand(1.5, 3), max: 3, c: '#7a7468', sz: rint(5, 8), drag: 1, fade: true, smoke: true });
  paintRegion(tx - 2, ty - 2, tx + 2, ty + 2); miniTile(tx, ty);
  if (h0 > 0 && typeof onTileCollapse === 'function') onTileCollapse(tx, ty);
}
function knockTree(tx, ty) {
  const i = ty * world.w + tx; if (world.t[i] !== T_TR) return;
  world.t[i] = T_ST; world.was[i] = 1;
  const x = tx * TS + 8, y = ty * TS + 8; SFX.tree(vol(x, y) * 0.7);
  const cols = world.pal.tree === 'dead' ? ['#4a3624', '#6a4a30'] : ['#2c5a22', '#3c7a2c', '#58983e', '#24461f'];
  for (let k = 0; k < 14; k++) { const a = rand(0, 6.283), s = rand(15, 70); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.5, 1.2), max: 1.2, c: pick(cols), sz: rint(1, 3), drag: 3, fade: true }); }
  paintRegion(tx - 1, ty - 1, tx + 1, ty + 1); miniTile(tx, ty);
  if (typeof onTreeDown === 'function') onTreeDown(x, y);
}
