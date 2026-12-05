'use strict';
// =====================================================================
//  STEEL HORIZON 2D — núcleo: utilidades, pantalla, fuente, audio,
//  entrada (teclado, ratón, mando, táctil) y post-proceso CRT plano
// =====================================================================

// ---------- utilidades ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rand = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.random() * a.length | 0];
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(x, y) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi + s * 31, yi), b = hash(xi + 1 + s * 31, yi), c = hash(xi + s * 31, yi + 1), d = hash(xi + 1 + s * 31, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, y, s, oct = 4) { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { v += vnoise(x * f, y * f, s + i * 17) * a; n += a; a *= 0.5; f *= 2; } return v / n; }
const store = {
  get(k, d) { try { const v = localStorage.getItem('mw2d_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mw2d_' + k, JSON.stringify(v)); } catch (e) { } },
};

// ---------- pantalla ----------
const ZOOMS = [[480, 270, 'CERCA'], [576, 324, 'NORMAL'], [672, 378, 'LEJOS'], [768, 432, 'MUY LEJOS']];
let ZI = clamp(store.get('zoom', 1) | 0, 0, ZOOMS.length - 1);
let W = ZOOMS[ZI][0], H = ZOOMS[ZI][1];
let VPX = 0, VPY = 0, VPW = W, VPH = H; // viewport de juego (centro, entre marcos de cabina)
function layoutVP() {
  const inGame = (typeof G !== 'undefined' && G) && (G.state === 'play' || G.state === 'pause' || G.state === 'result' || (G.state === 'options' && G.optFrom === 'pause'));
  const side = inGame ? Math.round(clamp(W * 0.18, 128, 172)) : 0;
  VPX = side; VPY = 0; VPW = W - side * 2; VPH = H;
}
const UW = 480, UH = 270;           // caja fija para menús y hangar
const scr = document.getElementById('screen');
const dctx = scr.getContext('2d');
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const game = mk(W, H), ctx = game.getContext('2d');
const lightC = mk(W, H), lctx = lightC.getContext('2d');
const bloomC = mk(W / 2, H / 2), bctx = bloomC.getContext('2d');
const chR = mk(W, H), chG = mk(W, H), chB = mk(W, H);
const noiseC = mk(128, 128), nctx = noiseC.getContext('2d');
let overlay = null, SC = 1;
let FILTER_OK = false; try { bctx.filter = 'blur(1px)'; FILTER_OK = bctx.filter === 'blur(1px)'; bctx.filter = 'none'; } catch (e) { }
function setZoom(i) {
  ZI = (i + ZOOMS.length) % ZOOMS.length; W = ZOOMS[ZI][0]; H = ZOOMS[ZI][1];
  for (const c of [game, lightC, chR, chG, chB]) { c.width = W; c.height = H; }
  bloomC.width = W / 2; bloomC.height = H / 2;
  ctx.imageSmoothingEnabled = false;
  layoutVP();
  store.set('zoom', ZI); resize();
}
let UIX = 0, UIY = 0;
// dibuja en la caja fija UW×UH centrada en pantalla
function ui(fn) { const sw = W, sh = H; UIX = (sw - UW) >> 1; UIY = (sh - UH) >> 1; ctx.save(); ctx.translate(UIX, UIY); W = UW; H = UH; try { fn(); } finally { W = sw; H = sh; ctx.restore(); UIX = 0; UIY = 0; } }
function fullRect() { ctx.fillRect(-UIX, -UIY, game.width, game.height); }
const umx = () => mouse.x - ((W - UW) >> 1), umy = () => mouse.y - ((H - UH) >> 1);

// ---------- fuente pixel 3x5 ----------
const FONT = {};
"A010101111101101|B110101110101110|C011100100100011|D110101101101110|E111100110100111|F111100110100100|G011100101101011|H101101111101101|I111010010010111|J001001001101010|K101101110101101|L100100100100111|M101111111101101|N110101101101101|O010101101101010|P110101110100100|Q010101101110011|R110101110101101|S011100010001110|T111010010010010|U101101101101111|V101101101101010|W101101111111101|X101101010101101|Y101101010010010|Z111001010100111|0111101101101111|1010110010010111|2110001010100111|3110001010001110|4101101111001001|5111100110001110|6011100111101111|7111001010010010|8111101111101111|9111101111001110|.000000000000010|,000000000010100|:000010000010000|!010010010000010|?110001010000010|-000000111000000|/001001010100100|%101001010100101|'010010000000000|(010100100100010|)010001001001010|+000010111010000|>100010001010100|<001010100010001|_000000000000111|[110100100100110|]011001001001011|=000111000111000|¡010000010010010|¿010000010100011|*000101010101000|#101111101111101|^010101000000000|v000000101101010|·000000010000000|&010101010101011"
  .split('|').forEach(s => FONT[s[0]] = s.slice(1));
function norm(s) { return String(s).toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'Ñ'); }
function drawStr(s, x, y, col, sc) {
  ctx.fillStyle = col;
  for (let i = 0; i < s.length; i++) {
    let g = FONT[s[i]];
    if (s[i] === 'Ñ') { g = FONT.N; ctx.fillRect(x + i * 4 * sc, y - 2 * sc, 3 * sc, sc); }
    if (!g) continue;
    for (let k = 0; k < 15; k++) if (g.charCodeAt(k) === 49) ctx.fillRect(x + i * 4 * sc + (k % 3) * sc, y + ((k / 3) | 0) * sc, sc, sc);
  }
}
function text(s, x, y, col = '#fff', sc = 1, al = 'left', sh = '#000') {
  s = norm(s); const w = s.length * 4 * sc - sc;
  if (al === 'center') x -= w / 2; else if (al === 'right') x -= w;
  x = Math.round(x); y = Math.round(y);
  if (sh) drawStr(s, x + sc, y + sc, sh, sc);
  drawStr(s, x, y, col, sc);
  return w;
}
const textW = (s, sc = 1) => norm(s).length * 4 * sc - sc;
function box(x, y, w, h, bg = 'rgba(0,12,4,0.78)', line = '#1d3a1d') { ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.fillStyle = line; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h); }
function bar(x, y, w, h, f, col, bg = '#102010') { ctx.fillStyle = bg; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, Math.round(w * clamp(f, 0, 1)), h); }

function radial(col, inner) { const c = mk(64, 64), x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(inner, `rgba(${col},.55)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; }
const LS = radial('255,255,255', 0.45);
const GL = { b: radial('90,200,255', .3), o: radial('255,140,40', .3), g: radial('110,255,90', .3), p: radial('255,80,220', .3), y: radial('255,230,140', .3), r: radial('255,60,40', .3), w: radial('255,255,255', .3) };
const SCORCH = radial('0,0,0', 0.4);

// ---------- audio (sintetizado, sin ficheros) ----------
// opciones persistentes: volumen general y de música (0-10), intensidad del CRT (0-10), minimapa
const OPTS = Object.assign({ vol: 8, mus: 6, crt: 10, mini: true, pointer: true, autoFire: true }, store.get('opts', {}));
function saveOpts() { store.set('opts', OPTS); applyVolume(); }
const AU = { ctx: null, on: store.get('sound', true), jetG: null, hitT: 0 };
function applyVolume() { if (AU.master) AU.master.gain.value = AU.on ? 0.55 * OPTS.vol / 8 : 0; }
function auInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  const a = AU.ctx = new C();
  AU.master = a.createGain(); AU.master.gain.value = AU.on ? 0.55 * OPTS.vol / 8 : 0; AU.master.connect(a.destination);
  const comp = a.createDynamicsCompressor(); comp.connect(AU.master);
  AU.sfx = a.createGain(); AU.sfx.gain.value = 0.9; AU.sfx.connect(comp);
  AU.mus = a.createGain(); AU.mus.gain.value = 0.16; AU.mus.connect(comp);
  const len = a.sampleRate; AU.nb = a.createBuffer(1, len, a.sampleRate); const d = AU.nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  // ruido continuo de los propulsores
  const s = a.createBufferSource(); s.buffer = AU.nb; s.loop = true; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.5; const g = a.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(AU.sfx); s.start(); AU.jetG = g;
  startMusic();
}
function nz(dur, f0, f1, type, vol, q = 1, delay = 0) { const a = AU.ctx; if (!a || vol < 0.003) return; const t = a.currentTime + delay; const s = a.createBufferSource(); s.buffer = AU.nb; const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(AU.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05); }
function tn(type, f0, f1, dur, vol, delay = 0) { const a = AU.ctx; if (!a || vol < 0.003) return; const t = a.currentTime + delay; const o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(AU.sfx); o.start(t); o.stop(t + dur + 0.05); }
const SFX = {
  laser(v = 1) { tn('sawtooth', 1700, 380, 0.13, 0.05 * v); tn('sine', 2600, 900, 0.1, 0.04 * v); },
  laserL(v = 1) { tn('sawtooth', 900, 120, 0.3, 0.07 * v); tn('sine', 1800, 400, 0.25, 0.05 * v); nz(0.2, 3000, 800, 'bandpass', 0.12 * v, 2); },
  ppc(v = 1) { nz(0.35, 5000, 500, 'bandpass', 0.35 * v, 1); tn('sawtooth', 1100, 70, 0.4, 0.08 * v); tn('square', 60, 30, 0.3, 0.08 * v); },
  mg(v = 1) { const n = performance.now(); if (n - (AU.mgT || 0) < 55) return; AU.mgT = n; nz(0.06, 3200, 700, 'bandpass', 0.28 * v, 0.9); tn('square', 170, 60, 0.04, 0.05 * v); },
  ac(v = 1) { nz(0.2, 1800, 160, 'lowpass', 0.6 * v, 0.7); tn('square', 120, 40, 0.15, 0.1 * v); },
  missile(v = 1) { nz(0.4, 1100, 250, 'bandpass', 0.22 * v, 0.8); },
  boom(v = 1) { nz(0.8, 1300, 50, 'lowpass', 0.9 * v, 0.7); tn('sine', 100, 28, 0.55, 0.5 * v); },
  small(v = 1) { nz(0.25, 1800, 200, 'lowpass', 0.35 * v, 0.8); },
  hit(v = 1) { const n = performance.now(); if (n - AU.hitT < 40) return; AU.hitT = n; nz(0.06, 3800, 1200, 'highpass', 0.14 * v, 1); tn('square', 300, 120, 0.05, 0.03 * v); },
  armor() { tn('square', 220, 70, 0.18, 0.12); nz(0.12, 1200, 300, 'lowpass', 0.25); },
  step(v = 1) { tn('sine', 70, 34, 0.13, 0.12 * v); nz(0.08, 320, 80, 'lowpass', 0.12 * v); },
  tree(v = 1) { nz(0.5, 2200, 300, 'bandpass', 0.2 * v, 0.7); tn('triangle', 180, 60, 0.3, 0.04 * v); },
  crash(v = 1) { nz(1.0, 900, 60, 'lowpass', 0.6 * v, 0.6); nz(0.6, 3000, 600, 'bandpass', 0.15 * v, 0.6, 0.1); },
  splash(v = 1) { nz(0.25, 2400, 600, 'bandpass', 0.12 * v, 0.7); },
  alarm() { tn('square', 880, 880, 0.08, 0.05); tn('square', 660, 660, 0.08, 0.05, 0.1); },
  shutdown() { tn('sawtooth', 600, 40, 1.2, 0.12); nz(1, 800, 60, 'lowpass', 0.3); },
  powerup() { tn('sawtooth', 60, 600, 0.9, 0.08); tn('square', 120, 900, 0.7, 0.03, 0.15); },
  lock() { tn('square', 1400, 1400, 0.04, 0.05); tn('square', 1800, 1800, 0.05, 0.05, 0.06); },
  sw() { tn('square', 400, 600, 0.05, 0.06); },
  deny() { tn('square', 160, 120, 0.15, 0.08); },
  ok() { tn('square', 523, 523, 0.06, 0.08); tn('square', 784, 784, 0.1, 0.08, 0.07); },
  radio() { nz(0.12, 3000, 2000, 'bandpass', 0.08, 3); tn('square', 1200, 1200, 0.03, 0.04, 0.02); tn('square', 900, 900, 0.03, 0.04, 0.08); },
  capture() { tn('square', 523, 523, 0.08, 0.07); tn('square', 659, 659, 0.08, 0.07, 0.09); tn('square', 784, 784, 0.16, 0.07, 0.18); },
  eject() { tn('sawtooth', 200, 1200, 0.4, 0.08); nz(0.5, 2000, 400, 'bandpass', 0.3, 0.8); },
  land(v = 1) { tn('sine', 90, 30, 0.25, 0.3 * v); nz(0.3, 600, 60, 'lowpass', 0.35 * v); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tn('square', f, f, 0.18, 0.07, i * 0.12)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tn('square', f, f * 0.98, 0.22, 0.07, i * 0.16)); },
};
function setJetSound(on) { if (AU.jetG) AU.jetG.gain.setTargetAtTime(on ? 0.28 : 0, AU.ctx.currentTime, 0.04); }
function toggleMute() { AU.on = !AU.on; store.set('sound', AU.on); applyVolume(); }
// volumen según la distancia a la cámara
function vol(x, y) {
  if (typeof G === 'undefined' || !G.cam) return 1;
  const d = Math.hypot(x - (G.cam.x + W / 2), y - (G.cam.y + H / 2)); return clamp(1.15 - d / 420, 0, 1);
}

const SONGS = [
  { bpm: 96, root: 33, bass: [0, -1, -1, -1, 0, -1, 7, -1, 0, -1, -1, -1, 3, -1, 5, -1], prog: [0, -4, -2, -5], chord: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 3, 7]], wave: 'triangle', lead: 'sine', drum: 'calm' },
  { bpm: 128, root: 31, bass: [0, 0, 12, 0, 3, 0, 10, -1, 0, 0, 12, 0, 7, 5, 3, 2], prog: [0, -2, -4, -5], chord: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 3, 7]], wave: 'sawtooth', lead: 'square', drum: 'march' },
  { bpm: 146, root: 28, bass: [0, 0, 0, 12, 0, 0, 13, 0, 0, 0, 0, 12, 0, 15, 13, 12], prog: [0, 1, 0, -2], chord: [[0, 3, 6], [0, 3, 7], [0, 3, 6], [0, 3, 7]], wave: 'sawtooth', lead: 'square', drum: 'heavy' },
];
function curSong() { if (typeof G === 'undefined' || G.state !== 'play') return SONGS[0]; return (G.inten || 0) > 0.55 ? SONGS[2] : SONGS[1]; }
function startMusic() {
  const a = AU.ctx, mf = m => 440 * Math.pow(2, (m - 69) / 12); let step = 0, next = a.currentTime + 0.2;
  const note = (type, f, t, dur, v, lp) => { const o = a.createOscillator(); o.type = type; o.frequency.value = f; const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; const g = a.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(fl); fl.connect(g); g.connect(AU.mus); o.start(t); o.stop(t + dur + 0.02); };
  const noise = (t, dur, v, hp) => { const s = a.createBufferSource(); s.buffer = AU.nb; const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; const g = a.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(AU.mus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02); };
  const drop = (t, f0, f1, dur, v) => { const o = a.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = a.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.03); o.connect(g); g.connect(AU.mus); o.start(t); o.stop(t + dur + 0.05); };
  const kick = t => drop(t, 130, 40, 0.15, 0.7);
  setInterval(() => {
    if (a.state !== 'running') return; if (next < a.currentTime) next = a.currentTime + 0.05;
    while (next < a.currentTime + 0.25) {
      const S = curSong(), spb = 60 / S.bpm / 2, t = next, s = step % 16, bar = (step >> 4) % 4, I = (typeof G !== 'undefined' && G.state === 'play') ? (G.inten || 0) : 0, root = S.root + S.prog[bar];
      const bn = S.bass[s]; if (bn >= 0) note(S.wave, mf(root + bn), t, spb * 0.9, 0.15, S.wave === 'sawtooth' ? 520 : 650);
      if (S.drum === 'calm') { if (s === 0 || s === 10) kick(t); if (s % 4 === 2) noise(t, 0.03, 0.04, 7000); }
      else if (S.drum === 'march') { if (s % 4 === 0) kick(t); if (s % 8 === 4) noise(t, 0.12, 0.22, 1500); if (s % 2 === 0) noise(t, 0.03, 0.06, 7000); }
      else { if (s % 2 === 0) kick(t); if (s % 8 === 4) noise(t, 0.12, 0.28, 1500); noise(t, 0.03, 0.06, 7000); }
      if (((step % 64) >= 32 || I > 0.5) && step % 2 === 0) { const ch = S.chord[bar]; note(S.lead, mf(root + 24 + ch[(step >> 1) % 3]), t, spb * 1.8, 0.05 + I * 0.03, 3000); }
      step++; next += spb;
    }
  }, 50);
}

// ---------- entrada ----------
const keys = {}; let pressed = {};
const mouse = { x: 240, y: 135, down: false, rdown: false, mdown: false, moved: 0, wheel: 0, lastClick: 0, dbl: false };
let aimMode = 'mouse';
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if (!keys[k]) pressed[k] = true; keys[k] = true;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab', 'enter'].includes(k)) e.preventDefault();
  auInit();
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
function mpos(e) { const r = scr.getBoundingClientRect(); mouse.x = clamp((e.clientX - r.left) / r.width * W, 0, W - 1); mouse.y = clamp((e.clientY - r.top) / r.height * H, 0, H - 1); }
addEventListener('mousemove', e => { const mv = Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); mouse.moved += mv; mpos(e); });
scr.addEventListener('mousedown', e => {
  mpos(e); auInit();
  if (e.button === 0) { mouse.down = true; pressed.lmb = true; const n = performance.now(); mouse.dbl = n - mouse.lastClick < 320; mouse.lastClick = n; }
  else if (e.button === 2) { mouse.rdown = true; pressed.rmb = true; }
  else if (e.button === 1) { mouse.mdown = true; pressed.mmb = true; }
  e.preventDefault();
});
addEventListener('mouseup', e => { if (e.button === 0) { mouse.down = false; pressed.lmbup = true; } else if (e.button === 2) mouse.rdown = false; else if (e.button === 1) mouse.mdown = false; });
scr.addEventListener('contextmenu', e => e.preventDefault());
scr.addEventListener('wheel', e => { mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
addEventListener('blur', () => { mouse.down = mouse.rdown = mouse.mdown = false; for (const k in keys) keys[k] = false; if (typeof onBlur === 'function') onBlur(); });
const K = k => !!(keys[k] || padKeys[k]);
// teclas configurables (menú de opciones)
const KEY_ACTIONS = [['up', 'ARRIBA', 'w'], ['down', 'ABAJO', 's'], ['left', 'IZQUIERDA', 'a'], ['right', 'DERECHA', 'd'], ['mg', 'AMETRALLADORA', 'j'], ['cannon', 'CAÑON', 'k'], ['missiles', 'MISILES', 'l'],
  ['jump', 'SALTO', 'shift'], ['lock', 'BLANCO SIGUIENTE', 'q'], ['lockPrev', 'BLANCO ANTERIOR', 'e'], ['track', 'SEGUIMIENTO', 'r'], ['thermal', 'VISION TERMICA', 'v'], ['palette', 'PALETA CRT', 't'], ['eject', 'EYECCION', 'x'], ['minimap', 'MINIMAPA', 'b']];
const KEYMAP = Object.assign(Object.fromEntries(KEY_ACTIONS.map(a => [a[0], a[2]])), store.get('keys', {}));
const KA = a => K(KEYMAP[a]), PA = a => !!pressed[KEYMAP[a]];
function keyName(k) { return ({ ' ': 'ESPACIO', shift: 'MAYUS', control: 'CTRL', alt: 'ALT', arrowup: 'FLECHA ARRIBA', arrowdown: 'FLECHA ABAJO', arrowleft: 'FLECHA IZQ', arrowright: 'FLECHA DER', enter: 'ENTER', tab: 'TAB', backspace: 'RETROCESO' })[k] || String(k).toUpperCase(); }

// ---------- mando ----------
let pad = null; const padKeys = {};
function pollPad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : []; let g = null; for (const p of gps) if (p && p.connected) { g = p; break; }
  if (!g) { pad = null; for (const k in padKeys) padKeys[k] = false; return; }
  const dz = v => Math.abs(v || 0) < 0.2 ? 0 : v, b = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5));
  pad = { mx: dz(g.axes[0]), my: dz(g.axes[1]), ax: dz(g.axes[2]), ay: dz(g.axes[3]) };
  pad.aimMag = Math.hypot(pad.ax, pad.ay);
  // RT G1 · RB G2 · LB G3 · A salto · X blanco · Y seguimiento · B térmica · Start pausa · cruceta órdenes
  const map = { padg1: b(7), padg2: b(5), padg3: b(4), shift: b(0), q: b(2), r: b(3), v: b(1), escape: b(9), enter: b(9) || b(8), padl: b(14), padr: b(15), padu: b(12), padd: b(13) };
  for (const k in map) { if (map[k] && !padKeys[k]) pressed[k] = true; padKeys[k] = map[k]; }
}

// ---------- táctil ----------
let TOUCH = false; const TCH = { mx: 0, my: 0, fire: false, aim: 0, ids: {}, jet: false };
const TBTN = [
  { id: 'g2', dx: 26, dy: 30, r: 13, l: 'CAÑ', c: '#ffd23a' },
  { id: 'g3', dx: 58, dy: 22, r: 11, l: 'MIS', c: '#ff9a2a' },
  { id: 'jet', dx: 26, dy: 64, r: 12, l: 'SALTO', c: '#7fe6ff' },
  { id: 'lock', dx: 60, dy: 52, r: 10, l: 'Q', c: '#7dff3a' },
  { id: 'v', dx: 86, dy: 18, r: 9, l: 'V', c: '#ff6ae0' },
  { id: 'pause', dx: -1, dy: 9, r: 8, l: 'II', c: '#c8d0c0' },
  { id: 'zoom', dx: -2, dy: 9, r: 8, l: 'Z', c: '#7fe6ff' },
];
const btnOn = b => true;
function placeBtns() { for (const b of TBTN) { b.x = b.dx === -1 ? W / 2 - 12 : b.dx === -2 ? W / 2 + 12 : b.dx === -3 ? W / 2 + 42 : W - b.dx; b.y = H - b.dy; } }
function tpos(t) { const r = scr.getBoundingClientRect(); return [clamp((t.clientX - r.left) / r.width * W, 0, W - 1), clamp((t.clientY - r.top) / r.height * H, 0, H - 1)]; }
function recomputeTouch() {
  TCH.mx = TCH.my = 0; TCH.fire = false; TCH.jet = false; TCH.g2 = false; TCH.g3 = false;
  for (const id in TCH.ids) {
    const o = TCH.ids[id];
    if (o.k === 'btn' && o.b === 'jet') TCH.jet = true;
    if (o.k === 'btn' && o.b === 'g2') TCH.g2 = true;
    if (o.k === 'btn' && o.b === 'g3') TCH.g3 = true;
    if (o.k === 'move' || o.k === 'aim') {
      let dx = o.x - o.ox, dy = o.y - o.oy, d = Math.hypot(dx, dy);
      if (d > 28) { o.ox = o.x - dx / d * 28; o.oy = o.y - dy / d * 28; dx = o.x - o.ox; dy = o.y - o.oy; d = 28; }
      if (o.k === 'move' && d > 3) { const m = Math.min(1, d / 20); TCH.mx = dx / d * m; TCH.my = dy / d * m; }
      if (o.k === 'aim' && d > 5) { TCH.aim = Math.atan2(dy, dx); TCH.fire = true; }
    }
  }
}
scr.addEventListener('touchstart', e => {
  e.preventDefault();
  if (!TOUCH) { TOUCH = true; try { const de = document.documentElement; (de.requestFullscreen || de.webkitRequestFullscreen || (() => { })).call(de); } catch (err) { } }
  auInit();
  for (const t of e.changedTouches) {
    const [x, y] = tpos(t);
    const playing = typeof touchPlaying === 'function' && touchPlaying();
    if (!playing) {
      mouse.x = x; mouse.y = y; aimMode = 'mouse'; pressed.lmb = true; mouse.down = true;
      const n = performance.now(); mouse.dbl = n - mouse.lastClick < 380; mouse.lastClick = n;
      TCH.ids[t.identifier] = { k: 'ui' }; continue;
    }
    placeBtns(); const b = TBTN.find(b => btnOn(b) && Math.hypot(x - b.x, y - b.y) < b.r + 5);
    if (b) {
      TCH.ids[t.identifier] = { k: 'btn', b: b.id }; b.on = 0.15;
      if (b.id === 'lock') pressed.q = true; else if (b.id === 'map') pressed.enter = true;
      else if (b.id === 'v') pressed.v = true; else if (b.id === 'zoom') setZoom(ZI + 1); else if (b.id === 'pause') pressed.p = true;
      continue;
    }
    TCH.ids[t.identifier] = { k: x < W * 0.45 ? 'move' : 'aim', ox: x, oy: y, x, y };
  }
  recomputeTouch();
}, { passive: false });
scr.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { const o = TCH.ids[t.identifier]; if (!o) continue; const [x, y] = tpos(t); o.x = x; o.y = y; if (o.k === 'ui') { mouse.x = x; mouse.y = y; } } recomputeTouch(); }, { passive: false });
const tend = e => { e.preventDefault(); for (const t of e.changedTouches) { const o = TCH.ids[t.identifier]; if (o && o.k === 'ui') { mouse.down = false; pressed.lmbup = true; } delete TCH.ids[t.identifier]; } recomputeTouch(); };
scr.addEventListener('touchend', tend, { passive: false }); scr.addEventListener('touchcancel', tend, { passive: false });
function drawTouch() {
  for (const id in TCH.ids) {
    const o = TCH.ids[id]; if (o.k !== 'move' && o.k !== 'aim') continue; const c = o.k === 'move' ? 'rgba(127,230,255,' : 'rgba(255,120,80,';
    ctx.strokeStyle = c + '0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(Math.round(o.ox), Math.round(o.oy), 28, 0, 6.283); ctx.stroke(); ctx.fillStyle = c + '0.45)'; ctx.beginPath(); ctx.arc(Math.round(o.x), Math.round(o.y), 9, 0, 6.283); ctx.fill();
  }
  if (!Object.values(TCH.ids).some(o => o.k === 'move')) { ctx.strokeStyle = 'rgba(127,230,255,0.18)'; ctx.beginPath(); ctx.arc(50, H - 64, 24, 0, 6.283); ctx.stroke(); text('MOVER', 50, H - 67, 'rgba(127,230,255,0.35)', 1, 'center', null); }
  if (!Object.values(TCH.ids).some(o => o.k === 'aim')) { ctx.strokeStyle = 'rgba(255,120,80,0.18)'; ctx.beginPath(); ctx.arc(W - 130, H - 70, 24, 0, 6.283); ctx.stroke(); text('APUNTAR G1', W - 130, H - 73, 'rgba(255,120,80,0.35)', 1, 'center', null); }
  placeBtns();
  for (const b of TBTN) {
    if (!btnOn(b)) continue;
    b.on = (b.on || 0) - 1 / 60; const act = b.on > 0 || (b.id === 'jet' && TCH.jet) || (b.id === 'g2' && TCH.g2) || (b.id === 'g3' && TCH.g3);
    ctx.fillStyle = act ? b.c : 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = b.c; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.283); ctx.stroke();
    text(b.l, b.x, b.y - 2, act ? '#000' : b.c, 1, 'center', null);
  }
}

// ---------- CRT plano ----------
const PALETTES = [['COLOR', null], ['AMBAR', '#ffb000'], ['FOSFORO VERDE', '#33ff66']];
let PALI = clamp(store.get('pal', 0) | 0, 0, 2);
function buildOverlay(cw, ch, s) {
  overlay = mk(cw, ch); const o = overlay.getContext('2d');
  if (s >= 2) { const sl = mk(1, s), x = sl.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0.42)'; x.fillRect(0, s - 1, 1, 1); if (s >= 4) { x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(0, s - 2, 1, 1); x.fillRect(0, 0, 1, 1); } o.fillStyle = o.createPattern(sl, 'repeat'); o.fillRect(0, 0, cw, ch); }
  if (s >= 3) { const ap = mk(3, 1), x = ap.getContext('2d'); x.fillStyle = 'rgba(255,40,40,0.05)'; x.fillRect(0, 0, 1, 1); x.fillStyle = 'rgba(40,255,40,0.05)'; x.fillRect(1, 0, 1, 1); x.fillStyle = 'rgba(40,40,255,0.05)'; x.fillRect(2, 0, 1, 1); o.fillStyle = o.createPattern(ap, 'repeat'); o.fillRect(0, 0, cw, ch); }
  const vg = o.createRadialGradient(cw / 2, ch / 2, ch * 0.4, cw / 2, ch / 2, Math.hypot(cw, ch) / 2); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); o.fillStyle = vg; o.fillRect(0, 0, cw, ch);
}
function regenNoise() { const id = nctx.createImageData(128, 128), d = id.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } nctx.putImageData(id, 0, 0); }
let crtStatic = 0, crtT = 0, crtFrame = 0;
function post() {
  crtFrame++;
  const cw = scr.width, ch = scr.height, tint = PALETTES[PALI][1];
  [[chR, '#f00'], [chG, '#0f0'], [chB, '#00f']].forEach(([cv, col]) => { const c = cv.getContext('2d'); c.globalCompositeOperation = 'copy'; c.drawImage(game, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = col; c.fillRect(0, 0, W, H); });
  dctx.globalCompositeOperation = 'source-over'; dctx.globalAlpha = 1; dctx.fillStyle = '#000'; dctx.fillRect(0, 0, cw, ch);
  dctx.imageSmoothingEnabled = false; dctx.globalCompositeOperation = 'lighter';
  const crt = OPTS.crt / 10, o = crt > 0 ? Math.max(1, Math.round(SC * 0.35 * crt)) : 0;
  dctx.drawImage(chR, o, 0, cw, ch); dctx.drawImage(chG, 0, 0, cw, ch); dctx.drawImage(chB, -o, 0, cw, ch);
  bctx.globalCompositeOperation = 'copy'; if (FILTER_OK) bctx.filter = 'brightness(0.75) contrast(2.2) blur(2px)'; bctx.drawImage(game, 0, 0, W / 2, H / 2); if (FILTER_OK) bctx.filter = 'none';
  dctx.imageSmoothingEnabled = true; dctx.globalAlpha = (FILTER_OK ? 0.55 : 0.12) * crt; if (crt > 0) dctx.drawImage(bloomC, 0, 0, cw, ch);
  dctx.globalAlpha = 1;
  // paleta monocroma (ámbar / fósforo verde): conserva la luminancia y aplica el tono
  if (tint) { dctx.globalCompositeOperation = 'color'; dctx.fillStyle = tint; dctx.fillRect(0, 0, cw, ch); }
  dctx.globalCompositeOperation = 'source-over';
  dctx.globalAlpha = crt; dctx.drawImage(overlay, 0, 0); dctx.globalAlpha = 1;
  if ((crtFrame & 1) === 0) regenNoise();
  dctx.globalAlpha = 0.045 * crt + crtStatic; dctx.fillStyle = dctx.createPattern(noiseC, 'repeat'); dctx.fillRect(0, 0, cw, ch);
  const by = ((crtT * 0.18) % 1.4 - 0.2) * ch, gr = dctx.createLinearGradient(0, by, 0, by + ch * 0.18); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  dctx.globalAlpha = 0.05; dctx.fillStyle = gr; dctx.fillRect(0, by, cw, ch * 0.18);
  dctx.globalAlpha = Math.random() * 0.025; dctx.fillStyle = '#fff'; dctx.fillRect(0, 0, cw, ch); dctx.globalAlpha = 1;
}
function resize() {
  const dpr = window.devicePixelRatio || 1, aw = innerWidth * dpr, ah = innerHeight * dpr;
  let s = Math.floor(Math.min(aw / W, ah / H)); if (s < 1) s = 1; SC = s;
  scr.width = W * s; scr.height = H * s; let cw = W * s / dpr; const fit = Math.min(innerWidth / W, innerHeight / H) * W; if (cw < fit * 0.86) cw = fit;
  scr.style.width = cw + 'px'; scr.style.height = (cw * H / W) + 'px';
  buildOverlay(scr.width, scr.height, s);
}
addEventListener('resize', resize); resize();
