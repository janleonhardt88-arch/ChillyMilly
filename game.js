(() => {
'use strict';

// ---------- Grundgerüst ----------
const W = 360;
let H = 640;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
let scale = 1, dpr = 1;

function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  scale = Math.min(vw / W, vh / 640);
  H = Math.min(Math.max(640, vh / scale), 820);
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  cv.width = Math.round(W * scale * dpr);
  cv.height = Math.round(H * scale * dpr);
  cv.style.width = (W * scale) + 'px';
  cv.style.height = (H * scale) + 'px';
}
window.addEventListener('resize', resize);
resize();

const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function loadBest() {
  try { return Number(localStorage.getItem('chillymilly.best')) || 0; } catch (e) { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('chillymilly.best', String(v)); } catch (e) { /* egal */ }
}

// ---------- Störungen ----------
const TYPES = [
  { id: 'phone', e: '📱', label: 'Mama ruft an', taps: 2, drain: 6, spot: 'table', from: 0, done: 'Weggedrückt. Sorry, Mama.' },
  { id: 'door', e: '📦', label: 'Paket für die Nachbarn', taps: 1, drain: 5, spot: 'door', from: 0, done: 'Keiner da!' },
  { id: 'chat', e: '💬', label: 'Gruppenchat: 147 neue', taps: 1, drain: 4, spot: 'airM', from: 0, done: 'Stumm. Für immer.' },
  { id: 'alarm', e: '⏰', label: 'Wecker. Am Sonntag.', taps: 1, drain: 7, spot: 'shelf', from: 8, done: 'Snooze deluxe.' },
  { id: 'fly', e: '🪰', label: 'Bsssss', taps: 1, drain: 5, spot: 'fly', from: 15, done: 'Erwischt!' },
  { id: 'boss', e: '📧', label: 'Chef: „Kurze Frage …“', taps: 2, drain: 6, spot: 'airL', from: 22, done: 'Abwesenheitsnotiz!' },
  { id: 'drill', e: '🛠️', label: 'Nachbar bohrt', taps: 3, drain: 8, spot: 'window', from: 30, done: 'RUHE DA DRÜBEN!' },
  { id: 'robot', e: '🤖', label: 'Saugroboter dreht durch', taps: 2, drain: 5, spot: 'robot', from: 40, done: 'Akku leer. Schade.' },
  { id: 'truck', e: '🚛', label: 'Müllabfuhr', taps: 2, drain: 6, spot: 'window', from: 50, done: 'Tschüss, Tonne.' },
  { id: 'ice', e: '🍦', label: 'Eiswagen-Gedudel', taps: 2, drain: 6, spot: 'door', from: 65, done: 'Später. Vielleicht.' },
];
const SPOTS = {
  table: [62, 488], door: [46, 290], airM: [176, 262], shelf: [322, 284],
  airL: [120, 182], window: [260, 160], fly: [150, 330], robot: [-30, 598],
};
const POKE = ['Nicht Flippi anstupsen!', 'Finger weg von Flippi!', 'Sie SCHLÄFT.', 'Autsch. Schlechte Idee.'];
const QUOTES = [
  '„Wer. Hat. Mich. Geweckt?!“',
  '„Ich hatte gerade vom Schlafen geträumt.“',
  '„Lupi, pack die Sachen. Wir ziehen um.“',
  '„Fünf Minuten. Ich wollte nur fünf Minuten.“',
  '„Das war mein bestes Nickerchen seit gestern.“',
  '„Okay. Dann chille ich eben wütend.“',
];
const RANKS = [
  [30, 'Powernap-Azubi'], [60, 'Sofa-Praktikantin'], [120, 'Couch-Kommissarin'],
  [200, 'Chill-Meisterin'], [Infinity, 'Legende der Liegefläche'],
];

// ---------- Zustand ----------
const S = {
  mode: 'menu', chill: 100, score: 0, time: 0, items: [], floats: [], hearts: [],
  spawnT: 1.5, love: 0, dismissed: 0, shake: 0, muted: false, best: loadBest(),
  lupi: { state: 'sleep', t: 0, barkT: 12 },
};
window.__chilly = S;

function reset() {
  S.mode = 'play'; S.chill = 100; S.score = 0; S.time = 0; S.items = []; S.floats = [];
  S.hearts = []; S.spawnT = 1.5; S.love = 0; S.dismissed = 0; S.shake = 0;
  S.lupi = { state: 'sleep', t: 0, barkT: 12 };
}

// ---------- Ton ----------
let ac = null;
function beep(f, d, type, v, slide) {
  if (S.muted) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = ac || new AC();
    if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(v || 0.07, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + d);
  } catch (e) { /* kein Ton, kein Drama */ }
}
const sfx = {
  pop: () => beep(520, 0.12, 'triangle', 0.09, 400),
  tap: () => beep(330, 0.07, 'triangle', 0.07, 80),
  bark: () => { beep(420, 0.08, 'square', 0.05, -150); setTimeout(() => beep(470, 0.09, 'square', 0.05, -180), 110); },
  pet: () => beep(660, 0.18, 'sine', 0.07, 300),
  ouch: () => beep(160, 0.2, 'sawtooth', 0.06, -80),
  cuddle: () => { beep(520, 0.15, 'sine', 0.07); setTimeout(() => beep(660, 0.15, 'sine', 0.07), 130); setTimeout(() => beep(780, 0.25, 'sine', 0.07), 260); },
  over: () => { beep(300, 0.25, 'sawtooth', 0.07, -100); setTimeout(() => beep(200, 0.5, 'sawtooth', 0.07, -120), 240); },
};
function buzz(ms) { try { if (!S.muted && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* egal */ } }

// ---------- Spiellogik ----------
function addFloat(x, y, text, color) {
  S.floats.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fff', t: 0 });
}
function addHearts(x, y, n) {
  for (let i = 0; i < n; i++) S.hearts.push({ x: x + rand(-14, 14), y: y + rand(-6, 6), vx: rand(-14, 14), vy: rand(-55, -30), t: 0 });
}

function spawn() {
  const used = new Set(S.items.map(i => i.spot));
  const pool = TYPES.filter(t => t.from <= S.time && !used.has(t.spot));
  if (!pool.length) return;
  const t = pick(pool);
  const [x, y] = SPOTS[t.spot];
  S.items.push({ ...t, x, y, left: t.taps, t: 0, pop: 0, seed: rand(0, 10), dir: 1 });
  if (t.id === 'alarm' || t.id === 'phone') beep(880, 0.09, 'square', 0.03);
}

function dismiss(it) {
  S.items.splice(S.items.indexOf(it), 1);
  S.score += 5; S.dismissed++;
  addFloat(it.x, it.y - 34, it.done, '#ffe08a');
  sfx.pop(); buzz(15);
  if (S.lupi.state !== 'cuddle') {
    S.love = Math.min(10, S.love + 1);
    if (S.love >= 10) startCuddle();
  }
}

function startCuddle() {
  S.lupi.state = 'cuddle'; S.lupi.t = 0; S.love = 10;
  addFloat(W / 2, 300, 'Lupi-Kuscheln! Alles egal.', '#ffb4c6');
  sfx.cuddle();
}

function gameOver() {
  S.mode = 'over';
  const pts = Math.floor(S.score);
  const isBest = pts > S.best;
  if (isBest) { S.best = pts; saveBest(pts); }
  sfx.over(); buzz([80, 60, 160]);
  const rank = RANKS.find(r => S.time < r[0])[1];
  document.getElementById('quote').textContent = pick(QUOTES);
  document.getElementById('stats').innerHTML =
    'Geschlafen: <b>' + fmtTime(S.time) + '</b><br>' +
    'Chill-Punkte: <b>' + pts + '</b>' + (isBest ? ' – neuer Rekord!' : '') + '<br>' +
    'Störungen abgewehrt: <b>' + S.dismissed + '</b><br>' +
    'Rang: <b>' + rank + '</b>';
  setTimeout(() => { if (S.mode === 'over') document.getElementById('over').hidden = false; }, 900);
}

function fmtTime(s) {
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return m + ':' + String(r).padStart(2, '0');
}

function update(dt) {
  S.floats.forEach(f => { f.t += dt; f.y -= 26 * dt; });
  S.floats = S.floats.filter(f => f.t < 1.5);
  S.hearts.forEach(h => { h.t += dt; h.x += h.vx * dt; h.y += h.vy * dt; });
  S.hearts = S.hearts.filter(h => h.t < 1.1);
  S.shake = Math.max(0, S.shake - dt);
  S.lupi.t += dt;
  if (S.mode !== 'play') return;

  S.time += dt;
  const L = S.lupi;

  // Neue Störungen
  S.spawnT -= dt;
  const maxItems = Math.min(6, 2 + Math.floor(S.time / 25));
  if (S.spawnT <= 0) {
    if (S.items.length < maxItems) spawn();
    S.spawnT = Math.max(0.6, 2.6 - S.time * 0.013) * rand(0.7, 1.3);
  }

  // Bewegliche Störungen
  for (const it of S.items) {
    it.t += dt; it.pop = Math.max(0, it.pop - dt * 4);
    if (it.id === 'fly') {
      it.x = 170 + Math.sin(it.t * 1.9 + it.seed) * 95;
      it.y = 300 + Math.sin(it.t * 2.7 + it.seed * 2) * 45;
    } else if (it.id === 'robot') {
      it.x += it.dir * 55 * dt;
      if (it.x > W - 34) it.dir = -1;
      if (it.x < 34 && it.dir < 0) it.dir = 1;
    }
  }

  // Lupi
  if (L.state === 'sleep') {
    L.barkT -= dt;
    if (L.barkT <= 0) { L.state = 'bark'; L.t = 0; sfx.bark(); }
  } else if (L.state === 'bark') {
    if (Math.floor(L.t / 0.9) !== Math.floor((L.t - dt) / 0.9)) sfx.bark();
  } else if (L.state === 'pet') {
    if (L.t > 0.9) { L.state = 'sleep'; L.t = 0; }
  } else if (L.state === 'cuddle') {
    if (Math.random() < dt * 4) addHearts(286, 356, 1);
    if (L.t > 6) { L.state = 'sleep'; L.t = 0; S.love = 0; L.barkT = rand(8, 14); }
  }

  // Chill-Bilanz
  let drain = S.items.reduce((a, i) => a + i.drain, 0) + (L.state === 'bark' ? 7 : 0);
  if (L.state === 'cuddle') S.chill += 10 * dt;
  else if (drain > 0) S.chill -= drain * (1 + S.time / 240) * dt;
  else S.chill += 4 * dt;
  S.chill = Math.min(100, S.chill);
  S.score += dt * 10 * Math.max(0, S.chill) / 100;

  if (S.chill <= 0) { S.chill = 0; gameOver(); }
}

// ---------- Eingabe ----------
const MUTE = { x: 334, y: 26, r: 18 };
const LUPI_HOME = { x: 252, y: 536 };

function tap(x, y) {
  if (Math.hypot(x - MUTE.x, y - MUTE.y) < MUTE.r + 6) { S.muted = !S.muted; return; }
  if (S.mode !== 'play') return;

  for (let i = S.items.length - 1; i >= 0; i--) {
    const it = S.items[i];
    if (Math.hypot(x - it.x, y - it.y) < 40) {
      it.left--; it.pop = 1;
      if (it.left <= 0) dismiss(it); else { sfx.tap(); buzz(8); }
      return;
    }
  }

  const L = S.lupi;
  if (L.state !== 'cuddle' && Math.hypot(x - LUPI_HOME.x, y - (LUPI_HOME.y - 6)) < 44) {
    addHearts(LUPI_HOME.x + 6, LUPI_HOME.y - 30, 3);
    sfx.pet();
    if (L.state === 'bark') {
      L.state = 'pet'; L.t = 0; L.barkT = Math.max(6, rand(11, 18) - S.time * 0.03);
      S.chill = Math.min(100, S.chill + 3); S.score += 5; S.dismissed++;
      addFloat(LUPI_HOME.x, LUPI_HOME.y - 52, 'Braver Lupi.', '#ffb4c6');
      S.love = Math.min(10, S.love + 2);
      if (S.love >= 10) startCuddle();
    }
    return;
  }

  // Flippi selbst getroffen? Ganz schlechte Idee.
  if (x > 80 && x < 320 && y > 340 && y < 408) {
    S.chill -= 6; S.shake = 0.3;
    addFloat(x, y - 30, pick(POKE), '#ff8a8a');
    sfx.ouch(); buzz(40);
    if (S.chill <= 0) { S.chill = 0; gameOver(); }
  }
}

cv.addEventListener('pointerdown', ev => {
  ev.preventDefault();
  const r = cv.getBoundingClientRect();
  tap((ev.clientX - r.left) / scale, (ev.clientY - r.top) / scale);
});
function start() {
  document.getElementById('menu').hidden = true;
  document.getElementById('over').hidden = true;
  reset();
  beep(440, 0.01, 'sine', 0.001); // Audio entsperren
}
document.getElementById('startBtn').addEventListener('click', start);
document.getElementById('againBtn').addEventListener('click', start);
if (S.best > 0) document.getElementById('bestLine').textContent = 'Rekord: ' + S.best + ' Chill-Punkte';

// ---------- Zeichnen ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function ell(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function text(s, x, y, size, color, weight, align) {
  ctx.font = (weight || '600') + ' ' + size + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}

function drawRoom(now) {
  // Wand
  ctx.fillStyle = '#f3d9c4'; ctx.fillRect(0, 0, W, 440);
  ctx.fillStyle = 'rgba(214, 150, 120, .18)';
  for (let x = 20; x < W; x += 48) ctx.fillRect(x, 60, 4, 380);
  // Boden
  ctx.fillStyle = '#b9825a'; ctx.fillRect(0, 440, W, H - 440);
  ctx.fillStyle = '#a57049';
  for (let y = 470; y < H; y += 34) ctx.fillRect(0, y, W, 2);
  ctx.fillStyle = '#8e5d3b'; ctx.fillRect(0, 436, W, 8);

  // Fenster
  ctx.fillStyle = '#fff'; rr(196, 96, 128, 128, 8); ctx.fill();
  const stressed = S.chill < 35 && S.mode === 'play';
  ctx.fillStyle = stressed ? '#f7b267' : '#a8dcf0'; ctx.fillRect(204, 104, 112, 112);
  ctx.fillStyle = '#fff6c9'; circ(292, 128, 13); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  const cx = 222 + Math.sin(now * 0.2) * 12;
  ell(cx, 150, 18, 8); ctx.fill(); ell(cx + 14, 144, 12, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(257, 104, 6, 112); ctx.fillRect(204, 157, 112, 6);
  ctx.fillStyle = '#e07a8b'; rr(188, 88, 22, 140, 8); ctx.fill(); rr(310, 88, 22, 140, 8); ctx.fill();

  // Tür
  ctx.fillStyle = '#8e5d3b'; rr(8, 196, 78, 244, 6); ctx.fill();
  ctx.fillStyle = '#a9734c'; rr(14, 202, 66, 238, 4); ctx.fill();
  ctx.fillStyle = '#8e5d3b'; rr(22, 212, 50, 90, 3); ctx.fill(); rr(22, 314, 50, 110, 3); ctx.fill();
  ctx.fillStyle = '#ffd166'; circ(72, 326, 4); ctx.fill();

  // Bild an der Wand: Lupi, natürlich
  ctx.fillStyle = '#6b4a3a'; rr(100, 96, 62, 52, 4); ctx.fill();
  ctx.fillStyle = '#fff3e0'; ctx.fillRect(106, 102, 50, 40);
  ctx.fillStyle = '#e59a45'; circ(131, 124, 12); ctx.fill();
  ctx.fillStyle = '#222'; circ(127, 122, 1.6); ctx.fill(); circ(135, 122, 1.6); ctx.fill(); circ(131, 127, 2); ctx.fill();

  // Regal mit Wecker-Platz
  ctx.fillStyle = '#8e5d3b'; rr(292, 306, 62, 7, 3); ctx.fill();
  ctx.fillStyle = '#5fae7a'; ell(304, 296, 7, 10); ctx.fill();
  ctx.fillStyle = '#c96f4a'; rr(298, 298, 12, 9, 2); ctx.fill();

  // Teppich
  ctx.fillStyle = '#d96c7a'; ell(196, 548, 150, 44); ctx.fill();
  ctx.fillStyle = '#f4b6c2'; ell(196, 548, 128, 34); ctx.fill();
  ctx.fillStyle = '#d96c7a'; ell(196, 548, 96, 22); ctx.fill();
}

function drawCouch() {
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ell(186, 462, 160, 12); ctx.fill();
  ctx.fillStyle = '#5a3d7a';
  rr(52, 452, 14, 14, 3); ctx.fill(); rr(306, 452, 14, 14, 3); ctx.fill();
  ctx.fillStyle = '#7b55a6'; rr(40, 312, 292, 110, 26); ctx.fill();
  ctx.fillStyle = '#6a4792'; ctx.fillRect(186, 322, 2, 70);
  ctx.fillStyle = '#9670c2'; rr(40, 392, 292, 58, 14); ctx.fill();
  ctx.fillStyle = '#8862b4'; rr(40, 430, 292, 22, 10); ctx.fill();
  ctx.fillStyle = '#6a4792'; rr(24, 352, 36, 102, 16); ctx.fill(); rr(312, 352, 36, 102, 16); ctx.fill();
}

function drawTable() {
  ctx.fillStyle = '#6b4a3a'; ctx.fillRect(46, 520, 5, 46); ctx.fillRect(74, 520, 5, 46);
  rr(36, 512, 54, 10, 4); ctx.fill();
  ctx.fillStyle = '#fff'; rr(52, 500, 20, 13, 3); ctx.fill();
  ctx.fillStyle = '#c96f4a'; ell(62, 498, 7, 3); ctx.fill();
}

// mood: 0 tief im Chill, 1 unruhig, 2 genervt, 3 wach
function drawFlippi(mood, now) {
  const breath = Math.sin(now * 1.6) * 1.5;
  const skin = '#8b5a3c', skinDark = '#6f452c', hair = '#22140f';
  const jx = S.shake > 0 ? Math.sin(now * 70) * 3 : 0;
  ctx.save(); ctx.translate(jx, 0);

  // Kissen
  ctx.fillStyle = '#ffd9e0'; rr(60, 352, 78, 42, 16); ctx.fill();
  ctx.fillStyle = '#f4b6c2'; rr(60, 378, 78, 16, 8); ctx.fill();

  // Decke + Körper
  ctx.fillStyle = '#2f9e98'; rr(126, 360 - breath, 180, 42 + breath, 20); ctx.fill();
  ctx.fillStyle = '#58c2b8';
  for (let i = 0; i < 7; i++) { circ(146 + i * 24, 372 + (i % 2) * 14, 4); ctx.fill(); }
  ctx.fillStyle = '#278782'; rr(126, 392, 180, 10, 5); ctx.fill();

  // Socken
  ctx.fillStyle = '#ffd166'; ell(310, 374, 11, 8); ctx.fill(); ell(314, 388, 11, 8); ctx.fill();
  ctx.fillStyle = '#ef6f6c'; ctx.fillRect(301, 371, 4, 7); ctx.fillRect(305, 385, 4, 7);

  // Herabhängender Arm
  if (mood < 3) {
    ctx.strokeStyle = skin; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(156, 398); ctx.quadraticCurveTo(160, 420, 154, 436 + breath); ctx.stroke();
    ctx.fillStyle = skin; circ(154, 438 + breath, 6.5); ctx.fill();
  }

  // Haare: große Locken
  const hx = 106, hy = 366 - (mood === 3 ? 6 : 0);
  ctx.fillStyle = hair;
  circ(hx - 2, hy - 4, 27); ctx.fill();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    circ(hx - 2 + Math.cos(a) * 24, hy - 5 + Math.sin(a) * 22, 10.5); ctx.fill();
  }
  // Haarband
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(hx + 2, hy + 3, 21, Math.PI * 1.12, Math.PI * 1.9); ctx.stroke();

  // Gesicht
  ctx.fillStyle = skin; circ(hx + 3, hy + 5, 19); ctx.fill();
  ctx.fillStyle = skinDark; circ(hx - 15, hy + 7, 4); ctx.fill();
  ctx.fillStyle = 'rgba(214, 90, 90, .35)'; circ(hx - 6, hy + 12, 4.5); ctx.fill(); circ(hx + 14, hy + 12, 4.5); ctx.fill();

  ctx.strokeStyle = '#1b0f0a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  const ex1 = hx - 4, ex2 = hx + 11, ey = hy + 3;
  if (mood === 0) {
    ctx.beginPath(); ctx.arc(ex1, ey, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(ex2, ey, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx + 4, hy + 12, 5, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    ctx.fillStyle = '#bfe9ff'; ell(hx + 10, hy + 18 + (now % 2) * 2, 1.8, 2.8); ctx.fill();
  } else if (mood === 1) {
    const tw = Math.sin(now * 14) > 0.6 ? 1.5 : 0;
    ctx.beginPath(); ctx.moveTo(ex1 - 4, ey + 1); ctx.lineTo(ex1 + 4, ey + 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex2 - 4, ey + 1 - tw); ctx.lineTo(ex2 + 4, ey + 1 + tw); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx, hy + 14); ctx.lineTo(hx + 8, hy + 14); ctx.stroke();
  } else if (mood === 2) {
    ctx.fillStyle = '#fff'; ell(ex1, ey + 1, 4, 2.4); ctx.fill(); ell(ex2, ey + 1, 4, 2.4); ctx.fill();
    ctx.fillStyle = '#1b0f0a'; circ(ex1, ey + 1.4, 1.7); ctx.fill(); circ(ex2, ey + 1.4, 1.7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ex1 - 5, ey - 6); ctx.lineTo(ex1 + 4, ey - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex2 + 5, ey - 6); ctx.lineTo(ex2 - 4, ey - 3); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx + 4, hy + 18, 5, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke();
  } else {
    ctx.fillStyle = '#fff'; circ(ex1, ey, 5); ctx.fill(); circ(ex2, ey, 5); ctx.fill();
    ctx.fillStyle = '#1b0f0a'; circ(ex1, ey, 2.2); ctx.fill(); circ(ex2, ey, 2.2); ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(ex1 - 6, ey - 10); ctx.lineTo(ex1 + 4, ey - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex2 + 6, ey - 10); ctx.lineTo(ex2 - 4, ey - 6); ctx.stroke();
    ctx.fillStyle = '#5a1f1f'; ell(hx + 4, hy + 15, 4.5, 5); ctx.fill();
  }
  ctx.restore();

  // Zzz
  if (mood <= 1 && S.mode !== 'over') {
    const n = mood === 0 ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const p = ((now * 0.45 + i / 3) % 1);
      ctx.globalAlpha = (1 - p) * 0.9;
      text('z', 134 + p * 26 + i * 4, 344 - p * 46, 13 + p * 12, '#5a3d7a', '800');
    }
    ctx.globalAlpha = 1;
  }
}

function drawLupi(x, y, state, t, now) {
  const fur = '#e59a45', light = '#f8d9a6', dark = '#c97d2c';
  let by = 0;
  if (state === 'bark') by = -Math.abs(Math.sin(t * 11)) * 7;
  if (state === 'pet') by = -Math.abs(Math.sin(t * 9)) * 3;
  const sleeping = state === 'sleep' || state === 'cuddle';
  const br = sleeping ? Math.sin(now * 2.2) * 1 : 0;

  ctx.fillStyle = 'rgba(0,0,0,.18)'; ell(x, y + 17, 26, 6); ctx.fill();
  y += by;

  // Schwanz-Puschel
  const wag = state === 'pet' || state === 'bark' ? Math.sin(t * 22) * 4 : 0;
  ctx.fillStyle = light;
  circ(x - 19 + wag, y - 12, 10); ctx.fill(); circ(x - 13 + wag, y - 19, 8); ctx.fill();

  // Beinchen
  if (!sleeping) {
    ctx.fillStyle = dark;
    rr(x - 12, y + 8, 6, 10, 3); ctx.fill(); rr(x + 6, y + 8, 6, 10, 3); ctx.fill();
  }

  // Fellkugel
  ctx.fillStyle = fur;
  circ(x, y, 17 + br); ctx.fill();
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * Math.PI * 2;
    circ(x + Math.cos(a) * 15, y + Math.sin(a) * (13 + br), 7.5); ctx.fill();
  }
  ctx.fillStyle = light; circ(x + 8, y + 5, 10); ctx.fill();

  // Kopf
  const kx = x + 14, ky = y - 13 + (sleeping ? 8 : 0);
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(kx - 11, ky - 6); ctx.lineTo(kx - 8, ky - 19); ctx.lineTo(kx - 1, ky - 9); ctx.fill();
  ctx.beginPath(); ctx.moveTo(kx + 11, ky - 6); ctx.lineTo(kx + 8, ky - 19); ctx.lineTo(kx + 1, ky - 9); ctx.fill();
  ctx.fillStyle = fur;
  circ(kx, ky, 12); ctx.fill();
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    circ(kx + Math.cos(a) * 11, ky + Math.sin(a) * 10, 5.5); ctx.fill();
  }
  ctx.fillStyle = light; ell(kx + 1, ky + 5, 7, 5.5); ctx.fill();
  ctx.fillStyle = '#1b0f0a'; ell(kx + 1, ky + 2.5, 2.4, 1.8); ctx.fill();

  ctx.strokeStyle = '#1b0f0a'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  if (sleeping) {
    ctx.beginPath(); ctx.arc(kx - 5, ky - 2, 2.6, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(kx + 6, ky - 2, 2.6, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  } else {
    ctx.fillStyle = '#1b0f0a'; circ(kx - 5, ky - 3, 2.2); ctx.fill(); circ(kx + 6, ky - 3, 2.2); ctx.fill();
    ctx.fillStyle = '#fff'; circ(kx - 4.3, ky - 3.7, 0.8); ctx.fill(); circ(kx + 6.7, ky - 3.7, 0.8); ctx.fill();
    if (state === 'bark') { ctx.fillStyle = '#7a1f2b'; ell(kx + 1, ky + 7.5, 3.2, 3.6); ctx.fill(); }
    else { ctx.fillStyle = '#ff8fa3'; ell(kx + 1, ky + 8, 2.2, 3); ctx.fill(); }
  }

  if (state === 'bark') {
    const s = 1 + Math.sin(t * 11) * 0.08;
    ctx.save(); ctx.translate(x - 30, y - 50 - by); ctx.scale(s, s);
    ctx.fillStyle = '#fff'; rr(-38, -16, 76, 32, 14); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, 14); ctx.lineTo(28, 26); ctx.lineTo(26, 10); ctx.fill();
    ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 2.5; rr(-38, -16, 76, 32, 14); ctx.stroke();
    text('WUFF!', 0, 1, 17, '#ef476f', '900');
    ctx.restore();
    text('Lupi kraulen!', x, y + 34 - by, 11, '#fff', '700');
  }
  if (state === 'sleep') {
    const p = (now * 0.5) % 1;
    ctx.globalAlpha = 1 - p;
    text('z', kx + 14 + p * 8, ky - 14 - p * 14, 9 + p * 5, '#5a3d7a', '800');
    ctx.globalAlpha = 1;
  }
}

function drawItem(it, now) {
  const wob = Math.sin(now * 18 + it.seed) * 2.2;
  const pulse = 1 + Math.sin(now * 7 + it.seed) * 0.06 + it.pop * 0.18;
  const appear = Math.min(1, it.t * 5);
  ctx.save();
  ctx.translate(it.x + (it.id === 'fly' ? 0 : wob), it.y);
  ctx.scale(pulse * appear, pulse * appear);

  ctx.strokeStyle = 'rgba(239, 71, 111, ' + (0.35 + 0.3 * Math.sin(now * 9 + it.seed)) + ')';
  ctx.lineWidth = 4; circ(0, 0, 33); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,.15)'; circ(1, 3, 28); ctx.fill();
  ctx.fillStyle = '#fff'; circ(0, 0, 28); ctx.fill();
  ctx.font = '30px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#222';
  ctx.fillText(it.e, 0, 2);

  if (it.taps > 1) {
    for (let i = 0; i < it.taps; i++) {
      ctx.fillStyle = i < it.left ? '#ef476f' : '#ddd';
      circ((i - (it.taps - 1) / 2) * 11, -36, 4); ctx.fill();
    }
  }
  ctx.restore();

  // Beschriftung, immer im Bild
  ctx.font = '700 11px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const tw = ctx.measureText(it.label).width + 14;
  const lx = clamp(it.x - tw / 2, 4, W - tw - 4);
  ctx.globalAlpha = appear;
  ctx.fillStyle = 'rgba(43, 33, 64, .88)'; rr(lx, it.y + 34, tw, 19, 9); ctx.fill();
  text(it.label, lx + tw / 2, it.y + 44, 11, '#fff', '700');
  ctx.globalAlpha = 1;
}

function drawHud() {
  ctx.fillStyle = 'rgba(43, 33, 64, .92)'; ctx.fillRect(0, 0, W, 60);

  // Chill-Balken
  const c = S.chill / 100;
  ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(14, 12, 230, 18, 9); ctx.fill();
  if (c > 0.02) {
    ctx.fillStyle = c > 0.6 ? '#57cc99' : c > 0.3 ? '#ffd166' : '#ef476f';
    rr(14, 12, Math.max(18, 230 * c), 18, 9); ctx.fill();
  }
  text('CHILL ' + Math.ceil(S.chill) + ' %', 129, 21.5, 11, '#fff', '800');

  // Lupi-Liebe
  ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(34, 38, 110, 10, 5); ctx.fill();
  if (S.love > 0) { ctx.fillStyle = '#ffb4c6'; rr(34, 38, Math.max(10, 110 * S.love / 10), 10, 5); ctx.fill(); }
  ctx.font = '13px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText('🐾', 22, 43);

  text(fmtTime(S.time), 160, 43, 13, '#fff', '700', 'left');
  text(Math.floor(S.score) + ' Pkt', 300, 43, 13, '#ffd166', '800', 'right');

  ctx.fillStyle = 'rgba(255,255,255,.15)'; circ(MUTE.x, MUTE.y, MUTE.r - 2); ctx.fill();
  ctx.font = '16px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(S.muted ? '🔇' : '🔊', MUTE.x, MUTE.y + 1);
}

function draw(now) {
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  drawRoom(now);
  drawTable();
  drawCouch();

  const mood = S.mode === 'over' ? 3 : S.chill > 60 ? 0 : S.chill > 30 ? 1 : 2;
  drawFlippi(mood, now);

  const L = S.lupi;
  if (L.state === 'cuddle') drawLupi(286, 372, 'cuddle', L.t, now);
  else drawLupi(LUPI_HOME.x, LUPI_HOME.y, L.state, L.t, now);

  for (const it of S.items) drawItem(it, now);

  for (const h of S.hearts) {
    ctx.globalAlpha = clamp(1 - h.t / 1.1, 0, 1);
    text('♥', h.x, h.y, 16, '#ef476f', '900');
  }
  for (const f of S.floats) {
    ctx.globalAlpha = clamp(1.5 - f.t, 0, 1);
    ctx.font = '800 14px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(43, 33, 64, .9)'; ctx.lineJoin = 'round';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Roter Rand, wenn es eng wird
  if (S.mode === 'play' && S.chill < 30) {
    ctx.strokeStyle = 'rgba(239, 71, 111, ' + (0.25 + 0.25 * Math.sin(now * 8)) + ')';
    ctx.lineWidth = 10; ctx.strokeRect(0, 60, W, H - 60);
  }
  drawHud();
}

// ---------- Schleife ----------
let last = 0;
function frame(ts) {
  const now = ts / 1000;
  const dt = Math.min(0.05, last ? now - last : 0);
  last = now;
  update(dt);
  draw(now);
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => { last = 0; });
requestAnimationFrame(frame);
})();
