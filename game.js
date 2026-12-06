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
const easeOutBack = p => { const c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };

function loadBest() {
  try { return Number(localStorage.getItem('chillymilly.best')) || 0; } catch (e) { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('chillymilly.best', String(v)); } catch (e) { /* egal */ }
}

// ---------- Störungen ----------
const TYPES = [
  { id: 'phone', e: '📱', label: 'Unbekannte Nummer', taps: 2, drain: 6, spot: 'table', from: 0, done: 'Tschüss, Callcenter.' },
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
  table: [62, 488], door: [46, 290], airM: [118, 264], shelf: [322, 284],
  airL: [118, 166], window: [260, 160], fly: [150, 330], robot: [-30, 598],
};
const RINGERS = { phone: 1, alarm: 1, ice: 1 };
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
const MARVIN_WANTS = [
  ['Schatz … Sexy Time? 😏', true], ['Na, Süße? 😏', true], ['Kuscheln? Nur ganz kurz!', true],
  ['Wo ist die Fernbedienung?', false], ['Was gibt’s zu essen?', false],
  ['Hast du meine Socken gesehen?', false], ['Guck mal dieses Video!', false],
];
const MARVIN_NO = ['Später, Marvin.', 'Mar-vin. Nein.', 'Sie schläft. Siehst du doch.', 'Pssst!'];
const MARVIN_POS = { x: 250, y: 286 };
const CONFETTI = ['#ffd166', '#ef476f', '#57cc99', '#58c2b8', '#ffb4c6', '#fff'];

// ---------- Zustand ----------
const S = {
  mode: 'menu', chill: 100, score: 0, time: 0, items: [], floats: [], hearts: [], parts: [],
  spawnT: 1.5, love: 0, dismissed: 0, shake: 0, quake: 0, overT: 0, scorePop: 0,
  muted: false, best: loadBest(),
  lupi: { state: 'sleep', t: 0, barkT: 12 },
  marvin: { state: 'away', t: 0, nextT: 20, left: 0, line: '', flirty: false },
};
window.__chilly = S;

function reset() {
  S.mode = 'play'; S.chill = 100; S.score = 0; S.time = 0; S.items = []; S.floats = [];
  S.hearts = []; S.parts = []; S.spawnT = 1.5; S.love = 0; S.dismissed = 0;
  S.shake = 0; S.quake = 0; S.overT = 0; S.scorePop = 0;
  S.lupi = { state: 'sleep', t: 0, barkT: 12 };
  S.marvin = { state: 'away', t: 0, nextT: 20, left: 0, line: '', flirty: false };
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

// ---------- Musik: Schlaflied, das mit Flippis Laune kippt ----------
const TUNE = [64, 67, 72, 0, 71, 69, 67, 0, 64, 62, 60, 0, 64, 67, 69, 67, 65, 69, 72, 0, 71, 67, 64, 0, 62, 65, 64, 62, 60, 0, 0, 0];
const BASS = [52, 57, 53, 55, 53, 52, 50, 48];
const MINOR = { 64: 63, 69: 68, 71: 70, 52: 51, 57: 56 };
let musicNext = 0, musicStep = 0;
function note(midi, at, dur, vol, type, cents) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(440 * Math.pow(2, (midi - 69) / 12), at);
  o.detune.setValueAtTime(cents || 0, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(ac.destination);
  o.start(at); o.stop(at + dur + 0.02);
}
// mood: 0 friedlich, 1 unruhig (Moll, schneller), 2 genervt (hektisch, schief), 4 Lupi-Kuscheln (hell, glitzernd)
function music(mood) {
  if (!ac || S.muted || S.mode !== 'play') { musicNext = 0; return; }
  try {
    const t = ac.currentTime;
    if (musicNext < t) musicNext = t + 0.06;
    while (musicNext < t + 0.25) {
      const cuddle = mood === 4, sour = mood === 1 || mood === 2;
      const step = cuddle ? 0.3 : mood === 0 ? 0.44 : mood === 1 ? 0.35 : 0.25;
      const i = musicStep % TUNE.length;
      let m = TUNE[i];
      if (m) {
        if (sour && MINOR[m]) m = MINOR[m];
        const wob = mood === 1 ? rand(-10, 10) : mood === 2 ? rand(-28, 28) : 0;
        note(m + (cuddle ? 12 : 0), musicNext, step * (mood === 2 ? 1.2 : 2.6), 0.045, mood === 2 ? 'triangle' : 'sine', wob);
        if (cuddle) note(m + 24, musicNext + step / 2, step, 0.018, 'sine', 0);
        if (mood === 2 && i % 4 === 2) note(m + 1, musicNext + step / 2, step * 0.8, 0.03, 'triangle', 0);
      }
      if (i % 4 === 0) {
        let b = BASS[(i / 4) % BASS.length];
        if (sour && MINOR[b]) b = MINOR[b];
        note(b, musicNext, step * 4.2, 0.05, 'triangle', 0);
        if (mood === 2) note(b, musicNext + step * 2, step * 1.5, 0.04, 'triangle', 0);
      }
      musicNext += step; musicStep++;
    }
  } catch (e) { /* ohne Musik geht es auch */ }
}

// ---------- Effekte ----------
function addFloat(x, y, text, color) {
  S.floats.push({ x: clamp(x, 70, W - 70), y, text, color: color || '#fff', t: 0 });
}
function addHearts(x, y, n) {
  for (let i = 0; i < n; i++) S.hearts.push({ x: x + rand(-14, 14), y: y + rand(-6, 6), vx: rand(-14, 14), vy: rand(-55, -30), t: 0, seed: rand(0, 6) });
}
function addPart(p) {
  if (S.parts.length < 220) S.parts.push({ t: 0, g: 0, vx: 0, vy: 0, spin: 0, rot: 0, shape: 'dot', ...p });
}
function burst(x, y, n, colors, speed) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), v = rand(0.4, 1) * (speed || 150);
    addPart({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 320, life: rand(0.45, 0.9),
      size: rand(3, 6), color: pick(colors), shape: i % 3 ? 'dot' : 'star', spin: rand(-8, 8) });
  }
}
function confetti() {
  for (let i = 0; i < 90; i++) {
    addPart({ x: rand(0, W), y: rand(-80, 40), vx: rand(-30, 30), vy: rand(60, 160), g: 60, life: rand(1.6, 2.8),
      size: rand(4, 7), color: pick(CONFETTI), shape: 'rect', spin: rand(-10, 10) });
  }
}

// ---------- Spiellogik ----------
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
  S.score += 5; S.dismissed++; S.scorePop = 1;
  addFloat(it.x, it.y - 34, it.done, '#ffe08a');
  burst(it.x, it.y, 14, ['#ffd166', '#ef476f', '#fff', '#58c2b8']);
  sfx.pop(); buzz(15);
  if (S.lupi.state === 'sleep' || S.lupi.state === 'bark' || S.lupi.state === 'pet') {
    S.love = Math.min(10, S.love + 1);
    if (S.love >= 10) startCuddle();
  }
}

function startCuddle() {
  S.lupi.state = 'cuddle'; S.lupi.t = 0; S.love = 10;
  addFloat(W / 2, 300, 'Lupi-Kuscheln! Alles egal.', '#ffb4c6');
  burst(LUPI_HOME.x, LUPI_HOME.y, 10, ['#ffb4c6', '#fff'], 110);
  sfx.cuddle();
}

function gameOver() {
  S.mode = 'over'; S.overT = 0; S.quake = 0.5;
  const pts = Math.floor(S.score);
  const isBest = pts > S.best;
  if (isBest) { S.best = pts; saveBest(pts); confetti(); }
  burst(110, 350, 18, ['#ef476f', '#ffd166', '#fff'], 190);
  sfx.over(); buzz([80, 60, 160]);
  const rank = RANKS.find(r => S.time < r[0])[1];
  document.getElementById('quote').textContent = S.marvin.state === 'in' ? '„MAAARVIN!!“' : pick(QUOTES);
  document.getElementById('stats').innerHTML =
    'Geschlafen: <b>' + fmtTime(S.time) + '</b><br>' +
    'Chill-Punkte: <b>' + pts + '</b>' + (isBest ? ' – neuer Rekord!' : '') + '<br>' +
    'Störungen abgewehrt: <b>' + S.dismissed + '</b><br>' +
    'Rang: <b>' + rank + '</b>';
  setTimeout(() => { if (S.mode === 'over') document.getElementById('over').hidden = false; }, 1300);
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
  for (const p of S.parts) { p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; }
  S.parts = S.parts.filter(p => p.t < p.life);
  S.shake = Math.max(0, S.shake - dt);
  S.quake = Math.max(0, S.quake - dt);
  S.scorePop = Math.max(0, S.scorePop - dt * 4);
  S.lupi.t += dt;
  if (S.mode === 'over') S.overT += dt;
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
      if (Math.random() < dt * 22) addPart({ x: it.x + rand(-4, 4), y: it.y + rand(-4, 4), life: 0.45, size: 2.2, color: 'rgba(60,60,60,.55)' });
    } else if (it.id === 'robot') {
      it.x += it.dir * 55 * dt;
      if (it.x > W - 34) it.dir = -1;
      if (it.x < 34 && it.dir < 0) it.dir = 1;
      if (Math.random() < dt * 14) addPart({ x: it.x - it.dir * 26, y: it.y + 22, vx: -it.dir * rand(10, 40), vy: rand(-30, -8), life: 0.6, size: rand(3, 6), color: 'rgba(255,255,255,.55)' });
    } else if (it.id === 'drill') {
      if (Math.random() < dt * 16) addPart({ x: it.x + rand(-34, 34), y: it.y + rand(20, 40), vx: rand(-20, 20), vy: rand(10, 40), g: 200, life: 0.7, size: rand(2, 4), color: 'rgba(120,90,70,.7)' });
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
    if (L.t > 0.5 && Math.random() < dt * 4) addHearts(286, 356, 1);
    if (L.t > 0.5 && Math.random() < dt * 7) addPart({ x: rand(90, 320), y: rand(330, 410), vy: -20, life: 0.8, size: rand(3, 6), color: '#fff6c9', shape: 'star', spin: 4 });
    if (L.t > 6) { L.state = 'return'; L.t = 0; S.love = 0; }
  } else if (L.state === 'return') {
    if (L.t > 0.5) { L.state = 'sleep'; L.t = 0; L.barkT = rand(8, 14); burst(LUPI_HOME.x, LUPI_HOME.y + 14, 6, ['rgba(255,255,255,.7)'], 70); }
  }

  // Marvin, der Ehemann, will irgendwas
  const M = S.marvin;
  M.t += dt;
  if (M.state === 'away') {
    M.nextT -= dt;
    if (M.nextT <= 0) {
      const w = pick(MARVIN_WANTS);
      M.state = 'in'; M.t = 0; M.left = 3; M.line = w[0]; M.flirty = w[1];
      beep(500, 0.28, 'sine', 0.05, 500);
    }
  } else if (M.state === 'in') {
    if (M.flirty && Math.random() < dt * 3) addHearts(MARVIN_POS.x + rand(-30, 30), MARVIN_POS.y - 20, 1);
  } else if (M.state === 'leave' && M.t > 0.45) {
    M.state = 'away'; M.nextT = Math.max(9, rand(18, 28) - S.time * 0.03);
  }

  // Chill-Bilanz
  const drain = S.items.reduce((a, i) => a + i.drain, 0) + (L.state === 'bark' ? 7 : 0) + (M.state === 'in' ? 8 : 0);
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
const LUPI_COUCH = { x: 286, y: 372 };

function tap(x, y) {
  if (Math.hypot(x - MUTE.x, y - MUTE.y) < MUTE.r + 6) { S.muted = !S.muted; return; }
  if (S.mode !== 'play') return;
  addPart({ x, y, life: 0.35, size: 6, color: 'rgba(255,255,255,.9)', shape: 'ring' });

  for (let i = S.items.length - 1; i >= 0; i--) {
    const it = S.items[i];
    if (Math.hypot(x - it.x, y - it.y) < 40) {
      it.left--; it.pop = 1;
      if (it.left <= 0) dismiss(it);
      else { sfx.tap(); buzz(8); burst(it.x, it.y, 5, ['#fff', '#ffd166'], 90); }
      return;
    }
  }

  const M = S.marvin;
  if (M.state === 'in' && M.t > 0.2 && Math.hypot(x - MARVIN_POS.x, y - MARVIN_POS.y) < 42) {
    M.left--;
    if (M.left <= 0) {
      M.state = 'leave'; M.t = 0;
      S.score += 5; S.dismissed++; S.scorePop = 1;
      addFloat(MARVIN_POS.x, MARVIN_POS.y - 50, '„Na gut …“', '#ffe08a');
      burst(MARVIN_POS.x, MARVIN_POS.y, 14, ['#ffd166', '#3d6fb6', '#fff']);
      sfx.pop(); buzz(15);
      if (S.lupi.state !== 'cuddle' && S.lupi.state !== 'return') {
        S.love = Math.min(10, S.love + 1);
        if (S.love >= 10) startCuddle();
      }
    } else {
      addFloat(MARVIN_POS.x, MARVIN_POS.y - 50, pick(MARVIN_NO), '#fff');
      burst(MARVIN_POS.x, MARVIN_POS.y, 5, ['#fff', '#ffd166'], 90);
      sfx.tap(); buzz(8);
    }
    return;
  }

  const L = S.lupi;
  const home = L.state === 'sleep' || L.state === 'bark' || L.state === 'pet';
  if (home && Math.hypot(x - LUPI_HOME.x, y - (LUPI_HOME.y - 6)) < 44) {
    addHearts(LUPI_HOME.x + 6, LUPI_HOME.y - 30, 3);
    sfx.pet();
    if (L.state === 'bark') {
      L.state = 'pet'; L.t = 0; L.barkT = Math.max(6, rand(11, 18) - S.time * 0.03);
      S.chill = Math.min(100, S.chill + 3); S.score += 5; S.dismissed++; S.scorePop = 1;
      addFloat(LUPI_HOME.x, LUPI_HOME.y - 52, 'Braver Lupi.', '#ffb4c6');
      S.love = Math.min(10, S.love + 2);
      if (S.love >= 10) startCuddle();
    } else if (L.state === 'sleep') {
      L.state = 'pet'; L.t = 0;
    }
    return;
  }

  // Flippi selbst getroffen? Ganz schlechte Idee.
  if (x > 80 && x < 320 && y > 340 && y < 408) {
    S.chill -= 6; S.shake = 0.35;
    addFloat(x, y - 30, pick(POKE), '#ff8a8a');
    burst(x, y, 6, ['#ff8a8a', '#fff'], 100);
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
  musicStep = 0;
  beep(440, 0.01, 'sine', 0.001); // Audio entsperren
}
document.getElementById('startBtn').addEventListener('click', start);
document.getElementById('againBtn').addEventListener('click', start);
if (S.best > 0) document.getElementById('bestLine').textContent = 'Rekord: ' + S.best + ' Chill-Punkte';

// ---------- Zeichnen ----------
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); }
function ell(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, Math.PI * 2); }
function text(s, x, y, size, color, weight, align) {
  ctx.font = (weight || '600') + ' ' + size + 'px ' + SANS;
  ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function star(x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + i * Math.PI / 4, d = i % 2 ? r * 0.4 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
}

// Himmel: Tag -> Abendrot -> Nacht -> Tag, alle 120 Spielsekunden
const SKY = [[0, [168, 220, 240]], [0.42, [168, 220, 240]], [0.58, [247, 178, 103]], [0.7, [43, 58, 103]], [0.9, [43, 58, 103]], [1, [168, 220, 240]]];
function skyAt(p) {
  for (let i = 1; i < SKY.length; i++) {
    if (p <= SKY[i][0]) {
      const a = SKY[i - 1], b = SKY[i], k = (p - a[0]) / (b[0] - a[0] || 1);
      return 'rgb(' + a[1].map((v, j) => Math.round(v + (b[1][j] - v) * k)).join(',') + ')';
    }
  }
  return 'rgb(168,220,240)';
}
function nightAt(p) { return clamp(Math.min((p - 0.6) / 0.1, (0.98 - p) / 0.08), 0, 1); }

function drawRoom(now, night, drilling) {
  // Wand
  ctx.fillStyle = '#f3d9c4'; ctx.fillRect(-10, -10, W + 20, 450);
  ctx.fillStyle = 'rgba(214, 150, 120, .18)';
  for (let x = 20; x < W; x += 48) ctx.fillRect(x, 60, 4, 380);
  // Boden
  ctx.fillStyle = '#b9825a'; ctx.fillRect(-10, 440, W + 20, H - 430);
  ctx.fillStyle = '#a57049';
  for (let y = 470; y < H; y += 34) ctx.fillRect(-10, y, W + 20, 2);
  ctx.fillStyle = '#8e5d3b'; ctx.fillRect(-10, 436, W + 20, 8);

  // Fenster
  const p = (S.time % 120) / 120;
  ctx.fillStyle = '#fff'; rr(196, 96, 128, 128, 8); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.rect(204, 104, 112, 112); ctx.clip();
  ctx.fillStyle = skyAt(p); ctx.fillRect(204, 104, 112, 112);
  // Sterne + Mond
  if (night > 0) {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 9; i++) {
      ctx.globalAlpha = night * (0.5 + 0.5 * Math.sin(now * 3 + i * 1.7));
      circ(212 + (i * 37) % 100, 110 + (i * 23) % 60, 1.2); ctx.fill();
    }
    ctx.globalAlpha = night;
    ctx.fillStyle = '#fdf6d8'; circ(290, 130, 12); ctx.fill();
    ctx.fillStyle = skyAt(p); circ(285, 126, 10); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Sonne mit Strahlen
  if (night < 1) {
    const sy = 128 + clamp((p - 0.4) / 0.25, 0, 1) * 80;
    ctx.globalAlpha = 1 - night;
    ctx.strokeStyle = 'rgba(255, 246, 201, .7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = now * 0.4 + i * Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(292 + Math.cos(a) * 16, sy + Math.sin(a) * 16);
      ctx.lineTo(292 + Math.cos(a) * 21, sy + Math.sin(a) * 21); ctx.stroke();
    }
    ctx.fillStyle = '#fff6c9'; circ(292, sy, 13 + Math.sin(now * 2) * 0.8); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Wolken
  ctx.fillStyle = 'rgba(255,255,255,' + (0.85 - night * 0.6) + ')';
  for (let i = 0; i < 2; i++) {
    const cx = 190 + ((now * (7 + i * 4) + i * 80) % 150);
    const cy = 148 + i * 34;
    ell(cx, cy, 18, 8); ctx.fill(); ell(cx + 14, cy - 6, 12, 8); ctx.fill(); ell(cx - 12, cy - 3, 10, 6); ctx.fill();
  }
  // Vogel
  const bp = (now * 0.09) % 1;
  if (bp < 0.3 && night < 0.5) {
    const bx = 198 + bp / 0.3 * 124, by = 122 + Math.sin(now * 2.4) * 6, fl = Math.sin(now * 16) * 4;
    ctx.strokeStyle = '#3a3a4a'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx - 6, by - fl); ctx.lineTo(bx, by); ctx.lineTo(bx + 6, by - fl); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.fillRect(257, 104, 6, 112); ctx.fillRect(204, 157, 112, 6);
  // Vorhänge, wehen leicht
  const sw = Math.sin(now * 1.3) * 3 + (drilling ? Math.sin(now * 40) * 1.5 : 0);
  ctx.fillStyle = '#e07a8b';
  ctx.beginPath(); ctx.moveTo(186, 88); ctx.lineTo(212, 88);
  ctx.quadraticCurveTo(214 + sw, 160, 210 + sw * 1.6, 230); ctx.lineTo(186 + sw, 230); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(334, 88); ctx.lineTo(308, 88);
  ctx.quadraticCurveTo(306 + sw, 160, 310 + sw * 1.6, 230); ctx.lineTo(334 + sw, 230); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8e5d3b'; rr(180, 84, 160, 6, 3); ctx.fill();

  // Tür
  ctx.fillStyle = '#8e5d3b'; rr(8, 196, 78, 244, 6); ctx.fill();
  ctx.fillStyle = '#a9734c'; rr(14, 202, 66, 238, 4); ctx.fill();
  ctx.fillStyle = '#8e5d3b'; rr(22, 212, 50, 90, 3); ctx.fill(); rr(22, 314, 50, 110, 3); ctx.fill();
  ctx.fillStyle = '#ffd166'; circ(72, 326, 4); ctx.fill();

  // Hängelampe, pendelt
  ctx.save();
  ctx.translate(52, 60);
  ctx.rotate(Math.sin(now * 1.1) * 0.07 + (drilling ? Math.sin(now * 33) * 0.05 : 0));
  ctx.strokeStyle = '#6b4a3a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 46); ctx.stroke();
  if (night > 0) { ctx.fillStyle = 'rgba(255, 220, 130, ' + (0.28 * night) + ')'; circ(0, 68, 44); ctx.fill(); }
  ctx.fillStyle = '#ef8a5a';
  ctx.beginPath(); ctx.moveTo(-8, 46); ctx.lineTo(8, 46); ctx.lineTo(20, 66); ctx.lineTo(-20, 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ell(0, 66, 9, 4); ctx.fill();
  ctx.restore();

  // Bild an der Wand: Lupi, natürlich (wackelt beim Bohren)
  ctx.save();
  ctx.translate(131, 96); ctx.rotate(drilling ? Math.sin(now * 28) * 0.06 : Math.sin(now * 0.8) * 0.01);
  ctx.fillStyle = '#6b4a3a'; rr(-31, 0, 62, 52, 4); ctx.fill();
  ctx.fillStyle = '#fff3e0'; ctx.fillRect(-25, 6, 50, 40);
  ctx.fillStyle = '#e59a45'; circ(0, 28, 12); ctx.fill();
  ctx.fillStyle = '#222'; circ(-4, 26, 1.6); ctx.fill(); circ(4, 26, 1.6); ctx.fill(); circ(0, 31, 2); ctx.fill();
  ctx.restore();

  // Regal mit Pflanze, die sich wiegt
  ctx.fillStyle = '#8e5d3b'; rr(292, 306, 62, 7, 3); ctx.fill();
  ctx.save(); ctx.translate(304, 300); ctx.rotate(Math.sin(now * 1.7) * 0.12);
  ctx.fillStyle = '#5fae7a'; ell(0, -8, 6, 11); ctx.fill(); ell(-6, -4, 4, 8); ctx.fill(); ell(6, -4, 4, 8); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#c96f4a'; rr(298, 298, 12, 9, 2); ctx.fill();

  // Lichtstrahl + Staubkörnchen
  if (night < 1) {
    ctx.fillStyle = 'rgba(255, 244, 200, ' + (0.13 * (1 - night)) + ')';
    ctx.beginPath(); ctx.moveTo(204, 216); ctx.lineTo(316, 216); ctx.lineTo(250, 470); ctx.lineTo(90, 470); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 225, ' + (0.8 * (1 - night)) + ')';
    for (let i = 0; i < 10; i++) {
      const k = ((now * 0.05 + i * 0.1) % 1);
      const mx = 280 - k * 150 + Math.sin(now * 0.9 + i * 2) * 12;
      const my = 225 + k * 230 + Math.cos(now * 0.7 + i) * 6;
      circ(mx, my, 1 + (i % 3) * 0.5); ctx.fill();
    }
  }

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

function drawTable(now) {
  ctx.fillStyle = '#6b4a3a'; ctx.fillRect(46, 520, 5, 46); ctx.fillRect(74, 520, 5, 46);
  rr(36, 512, 54, 10, 4); ctx.fill();
  ctx.fillStyle = '#fff'; rr(52, 500, 20, 13, 3); ctx.fill();
  ctx.fillStyle = '#c96f4a'; ell(62, 498, 7, 3); ctx.fill();
  // Dampf über der Tasse
  ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const k = (now * 0.6 + i * 0.5) % 1;
    ctx.globalAlpha = 1 - k;
    ctx.beginPath(); ctx.moveTo(58 + i * 8, 496 - k * 16);
    ctx.quadraticCurveTo(62 + i * 8 + Math.sin(now * 3 + i) * 3, 490 - k * 16, 58 + i * 8, 484 - k * 16); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// mood: 0 tief im Chill, 1 unruhig, 2 genervt, 3 wach
function drawFlippi(mood, now) {
  const breath = Math.sin(now * 1.6) * (mood === 0 ? 2.4 : 1.4);
  const skin = '#f3cfae', skinDark = '#e2b08c', hair = '#2a1a13', hairLight = '#4a2f22';
  const jx = S.shake > 0 ? Math.sin(now * 70) * 4 * (S.shake / 0.35) : 0;
  const rise = mood === 3 ? easeOutBack(Math.min(1, S.overT / 0.35)) * 12 : 0;
  ctx.save(); ctx.translate(jx, 0);

  // Kissen
  ctx.fillStyle = '#ffd9e0'; rr(60, 352, 78, 42, 16); ctx.fill();
  ctx.fillStyle = '#f4b6c2'; rr(60, 378, 78, 16, 8); ctx.fill();

  // Decke + Körper (atmet)
  ctx.fillStyle = '#2f9e98'; rr(126, 360 - breath, 180, 42 + breath, 20); ctx.fill();
  ctx.fillStyle = '#58c2b8';
  for (let i = 0; i < 7; i++) { circ(146 + i * 24, 372 + (i % 2) * 14 - breath * 0.5, 4); ctx.fill(); }
  ctx.fillStyle = '#278782'; rr(126, 392, 180, 10, 5); ctx.fill();

  // Socken: wackeln, je genervter desto schneller
  const wig = mood === 0 ? Math.sin(now * 1.6) * 0.8 : mood === 1 ? Math.sin(now * 6) * 1.6 : Math.sin(now * 16) * 2.6;
  ctx.fillStyle = '#ffd166'; ell(310, 374 + wig, 11, 8); ctx.fill(); ell(314, 388 - wig, 11, 8); ctx.fill();
  ctx.fillStyle = '#ef6f6c'; ctx.fillRect(301, 371 + wig, 4, 7); ctx.fillRect(305, 385 - wig, 4, 7);

  // Herabhängender Arm, pendelt
  if (mood < 3) {
    const sway = Math.sin(now * 1.2) * 4;
    ctx.strokeStyle = skin; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(156, 398); ctx.quadraticCurveTo(160 + sway * 0.5, 420, 154 + sway, 436); ctx.stroke();
    ctx.fillStyle = skin; circ(154 + sway, 438, 6.5); ctx.fill();
  } else {
    // Arme hochgerissen
    ctx.strokeStyle = skin; ctx.lineWidth = 10; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(150, 372); ctx.lineTo(160, 372 - rise * 2.6); ctx.stroke();
    ctx.fillStyle = skin; circ(160, 370 - rise * 2.6, 6.5); ctx.fill();
  }

  // Dunkle, lange Haare – fallen übers Kissen
  const hx = 106, hy = 366 - rise;
  const hb = mood === 3 ? Math.sin(S.overT * 26) * Math.max(0, 1 - S.overT * 2) * 3 : 0;
  // Glatte dunkle Haare, zum Dutt gebunden
  const bx = hx - 9 + hb * 1.6, by = hy - 25;
  ctx.fillStyle = hair;
  circ(bx, by, 11.5); ctx.fill();
  circ(hx + 1 + hb, hy + 1, 23.5); ctx.fill();
  ctx.fillStyle = '#ffd166'; ell(bx + 2, by + 10, 7, 2.6); ctx.fill();
  ctx.strokeStyle = hairLight; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(bx, by, 7.5, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
  ctx.beginPath(); ctx.arc(bx, by, 4, Math.PI * 0.1, Math.PI * 0.7); ctx.stroke();
  ctx.beginPath(); ctx.arc(hx + 1, hy + 1, 19.5, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
  ctx.beginPath(); ctx.arc(hx + 1, hy + 1, 15, Math.PI * 1.12, Math.PI * 1.36); ctx.stroke();

  // Gesicht
  ctx.fillStyle = skin; circ(hx + 3, hy + 5, 19); ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.moveTo(hx - 15, hy + 1); ctx.quadraticCurveTo(hx, hy - 20, hx + 21, hy - 3);
  ctx.quadraticCurveTo(hx + 6, hy - 9, hx - 15, hy + 1); ctx.fill();
  ctx.fillStyle = skinDark; circ(hx - 15, hy + 8, 3.6); ctx.fill();
  ctx.fillStyle = 'rgba(232, 120, 120, .4)'; circ(hx - 6, hy + 12, 4.5); ctx.fill(); circ(hx + 14, hy + 12, 4.5); ctx.fill();

  ctx.strokeStyle = '#2a1a13'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  const ex1 = hx - 4, ex2 = hx + 11, ey = hy + 3;
  if (mood === 0) {
    ctx.beginPath(); ctx.arc(ex1, ey, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(ex2, ey, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    const mo = 2 + (Math.sin(now * 1.6) + 1) * 1.6;
    ctx.fillStyle = '#a34a4a'; ell(hx + 4, hy + 14, 3, mo); ctx.fill();
    // Schnarchblase
    const sb = 3 + (Math.sin(now * 1.6) + 1) * 3.5;
    ctx.fillStyle = 'rgba(191, 233, 255, .55)'; circ(hx + 20 + sb * 0.6, hy + 9, sb); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.2; circ(hx + 20 + sb * 0.6, hy + 9, sb); ctx.stroke();
  } else if (mood === 1) {
    const tw = Math.sin(now * 14) > 0.6 ? 1.5 : 0;
    ctx.beginPath(); ctx.moveTo(ex1 - 4, ey + 1); ctx.lineTo(ex1 + 4, ey + 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex2 - 4, ey + 1 - tw); ctx.lineTo(ex2 + 4, ey + 1 + tw); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx, hy + 14); ctx.lineTo(hx + 8, hy + 14 + Math.sin(now * 5)); ctx.stroke();
    // Schweißtropfen
    const k = (now * 0.9) % 1;
    ctx.globalAlpha = 1 - k; ctx.fillStyle = '#bfe9ff'; ell(hx + 24, hy - 6 + k * 14, 2, 3.2); ctx.fill(); ctx.globalAlpha = 1;
  } else if (mood === 2) {
    ctx.fillStyle = '#fff'; ell(ex1, ey + 1, 4, 2.4); ctx.fill(); ell(ex2, ey + 1, 4, 2.4); ctx.fill();
    const look = Math.sin(now * 3) * 1.4;
    ctx.fillStyle = '#2a1a13'; circ(ex1 + look, ey + 1.4, 1.7); ctx.fill(); circ(ex2 + look, ey + 1.4, 1.7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ex1 - 5, ey - 6); ctx.lineTo(ex1 + 4, ey - 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex2 + 5, ey - 6); ctx.lineTo(ex2 - 4, ey - 3); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx + 4, hy + 18, 5, 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke();
    const as = 15 + Math.sin(now * 10) * 3;
    ctx.font = as + 'px ' + EMOJI; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ef476f';
    ctx.fillText('💢', hx + 28, hy - 22);
  } else {
    ctx.fillStyle = '#fff'; circ(ex1, ey, 5.5); ctx.fill(); circ(ex2, ey, 5.5); ctx.fill();
    ctx.fillStyle = '#2a1a13'; circ(ex1, ey, 2.2); ctx.fill(); circ(ex2, ey, 2.2); ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(ex1 - 6, ey - 10); ctx.lineTo(ex1 + 4, ey - 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex2 + 6, ey - 10); ctx.lineTo(ex2 - 4, ey - 6); ctx.stroke();
    ctx.fillStyle = '#5a1f1f'; ell(hx + 4, hy + 15, 4.5, 5 + Math.sin(now * 20)); ctx.fill();
    const ps = easeOutBack(Math.min(1, S.overT / 0.3));
    text('!!', hx + 34, hy - 30, 26 * ps, '#ef476f', '900');
  }
  ctx.restore();

  // Zzz
  if (mood <= 1) {
    const n = mood === 0 ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const p = ((now * 0.45 + i / 3) % 1);
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.save(); ctx.translate(140 + p * 30 + Math.sin(now * 2 + i) * 4, 338 - p * 52);
      ctx.rotate(Math.sin(now * 1.5 + i) * 0.25);
      text('z', 0, 0, 13 + p * 14, '#5a3d7a', '800');
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

// Marvin: junger Mann mit Glatze, taucht hinter der Couch auf
function marvinUp() {
  const M = S.marvin;
  if (M.state === 'in') return easeOutBack(Math.min(1, M.t / 0.4));
  if (M.state === 'leave') return clamp(1 - M.t / 0.4, 0, 1);
  return 0;
}
function drawMarvin(now) {
  const M = S.marvin;
  if (M.state === 'away') return;
  const sad = M.state === 'leave';
  const skin = '#f1c9a5', skinDark = '#dfae87';
  const x = MARVIN_POS.x + (sad ? 0 : Math.sin(now * 3) * 2.5);
  const y = MARVIN_POS.y + (1 - marvinUp()) * 80;

  // Schultern + Hals
  ctx.fillStyle = '#3d6fb6'; rr(x - 38, y + 20, 76, 50, 18); ctx.fill();
  ctx.fillStyle = skinDark; rr(x - 7, y + 12, 14, 14, 4); ctx.fill();

  ctx.save();
  ctx.translate(x, y); ctx.rotate(sad ? 0.12 : Math.sin(now * 2.5) * 0.09);
  // Ohren + Kopf
  ctx.fillStyle = skinDark; circ(-21, 3, 5); ctx.fill(); circ(21, 3, 5); ctx.fill();
  ctx.fillStyle = skin; ell(0, 0, 21, 23); ctx.fill();
  // Glatze glänzt
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-3, -4, 15, Math.PI * 1.15, Math.PI * 1.5); ctx.stroke();
  ctx.fillStyle = '#fff'; star(-13, -19, 5 * Math.abs(Math.sin(now * 3)), now * 2); ctx.fill();
  // Bartschatten
  ctx.fillStyle = 'rgba(90, 60, 45, .16)'; ell(0, 12, 15, 9); ctx.fill();
  ctx.fillStyle = skin; ell(0, 7, 12, 6); ctx.fill();

  // Augenbrauen: wackeln abwechselnd
  const b1 = sad ? 0 : Math.sin(now * 9) * 3, b2 = sad ? 0 : -Math.sin(now * 9) * 3;
  ctx.strokeStyle = '#4a3024'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-13, -8 + b1 + (sad ? -3 : 0)); ctx.lineTo(-4, -9 + b1 + (sad ? 1 : 0)); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -9 + b2 + (sad ? 1 : 0)); ctx.lineTo(13, -8 + b2 + (sad ? -3 : 0)); ctx.stroke();
  // Augen (zwinkert, wenn er flirtet)
  const wink = M.flirty && !sad && Math.sin(now * 4) > 0.5;
  ctx.fillStyle = '#2a1a13';
  circ(-8, -1, 2.4); ctx.fill();
  if (wink) { ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(8, -1, 3, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); }
  else { circ(8, -1, 2.4); ctx.fill(); }
  // Mund
  ctx.strokeStyle = '#7a3b34'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (sad) ctx.arc(0, 15, 6, 1.15 * Math.PI, 1.85 * Math.PI);
  else if (M.flirty) { ctx.moveTo(-6, 9); ctx.quadraticCurveTo(2, 14, 9, 7); }
  else ctx.arc(0, 7, 6, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.restore();

  // Rose für die romantischen Momente
  if (M.flirty && !sad) {
    ctx.save(); ctx.translate(x + 36, y + 10); ctx.rotate(Math.sin(now * 5) * 0.3);
    ctx.font = '22px ' + EMOJI; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ef476f';
    ctx.fillText('🌹', 0, 0); ctx.restore();
  }
}
function drawMarvinUi(now) {
  const M = S.marvin;
  if (M.state !== 'in') return;
  const a = Math.min(1, M.t * 4), s = easeOutBack(a) * (1 + Math.sin(now * 7) * 0.04);
  ctx.font = '800 11px ' + SANS;
  const tw = ctx.measureText(M.line).width + 20;
  const cx = W - tw / 2 - 6, cy = MARVIN_POS.y - 48, tail = MARVIN_POS.x - cx;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  ctx.fillStyle = '#fff'; rr(-tw / 2, -14, tw, 28, 13); ctx.fill();
  ctx.beginPath(); ctx.moveTo(tail - 7, 12); ctx.lineTo(tail, 24); ctx.lineTo(tail + 7, 12); ctx.fill();
  ctx.strokeStyle = '#3d6fb6'; ctx.lineWidth = 2.5; rr(-tw / 2, -14, tw, 28, 13); ctx.stroke();
  text(M.line, 0, 1, 11, '#2b2140', '800');
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < M.left ? '#ef476f' : '#ddd';
    circ((i - 1) * 11, -22, 4); ctx.fill();
  }
  ctx.restore();
  ctx.font = '700 11px ' + SANS;
  const lw = ctx.measureText('Marvin will was').width + 14;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(43, 33, 64, .88)'; rr(MARVIN_POS.x - lw / 2, MARVIN_POS.y + 30, lw, 19, 9); ctx.fill();
  text('Marvin will was', MARVIN_POS.x, MARVIN_POS.y + 40, 11, '#fff', '700');
  ctx.globalAlpha = 1;
}

function lupiPos() {
  const L = S.lupi, a = LUPI_HOME, b = LUPI_COUCH;
  let p;
  if (L.state === 'cuddle') { if (L.t >= 0.5) return { x: b.x, y: b.y, jump: false }; p = L.t / 0.5; }
  else if (L.state === 'return') p = 1 - L.t / 0.5;
  else return { x: a.x, y: a.y, jump: false };
  p = clamp(p, 0, 1);
  return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p - Math.sin(p * Math.PI) * 70, jump: true };
}

function drawLupi(x, y, state, t, now, jump) {
  const fur = '#e59a45', light = '#f8d9a6', dark = '#c97d2c';
  // Im Schlaf hebt er ab und zu den Kopf und schaut sich um
  const peek = state === 'sleep' && ((now + 3) % 11) < 1.6;
  const sleeping = !jump && !peek && (state === 'sleep' || state === 'cuddle');
  let by = 0;
  if (state === 'bark') by = -Math.abs(Math.sin(t * 11)) * 8;
  if (state === 'pet') by = -Math.abs(Math.sin(t * 9)) * 4;
  const br = sleeping ? Math.sin(now * 2.2) * 1.3 : 0;

  if (!jump) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ell(x, y + 17, 26 + by * 0.6, 6); ctx.fill(); }
  y += by;

  ctx.save();
  if (jump) { ctx.translate(x, y); ctx.rotate(Math.sin(now * 9) * 0.18); ctx.translate(-x, -y); }

  // Schwanz-Puschel
  const wag = sleeping ? Math.sin(now * 1.5) * 1.2 : Math.sin(now * 22) * 4.5;
  ctx.fillStyle = light;
  circ(x - 19 + wag, y - 12, 10); ctx.fill(); circ(x - 13 + wag * 1.3, y - 19, 8); ctx.fill();

  // Beinchen (zappeln beim Bellen und Springen)
  if (!sleeping) {
    const lg = state === 'bark' || jump ? Math.sin(now * 24) * 3 : 0;
    ctx.fillStyle = dark;
    rr(x - 12 + lg, y + 8, 6, 10, 3); ctx.fill(); rr(x + 6 - lg, y + 8, 6, 10, 3); ctx.fill();
  }

  // Fellkugel
  ctx.fillStyle = fur;
  circ(x, y, 17 + br); ctx.fill();
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * Math.PI * 2;
    const puff = state === 'bark' ? Math.sin(now * 30 + i) * 1.2 : 0;
    circ(x + Math.cos(a) * (15 + puff), y + Math.sin(a) * (13 + br + puff), 7.5); ctx.fill();
  }
  ctx.fillStyle = light; circ(x + 8, y + 5, 10); ctx.fill();

  // Kopf
  const tilt = peek ? Math.sin(now * 4) * 2 : 0;
  const kx = x + 14 + tilt, ky = y - 13 + (sleeping ? 8 : 0);
  const ear = Math.sin(now * 0.7) > 0.93 ? 3 : 0; // Ohrzucken
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(kx - 11, ky - 6); ctx.lineTo(kx - 8 - ear, ky - 19 + ear); ctx.lineTo(kx - 1, ky - 9); ctx.fill();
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
    const blink = Math.sin(now * 2.1) > 0.97;
    if (blink) {
      ctx.beginPath(); ctx.moveTo(kx - 7, ky - 3); ctx.lineTo(kx - 3, ky - 3); ctx.moveTo(kx + 4, ky - 3); ctx.lineTo(kx + 8, ky - 3); ctx.stroke();
    } else {
      ctx.fillStyle = '#1b0f0a'; circ(kx - 5, ky - 3, 2.2); ctx.fill(); circ(kx + 6, ky - 3, 2.2); ctx.fill();
      ctx.fillStyle = '#fff'; circ(kx - 4.3, ky - 3.7, 0.8); ctx.fill(); circ(kx + 6.7, ky - 3.7, 0.8); ctx.fill();
    }
    if (state === 'bark') { ctx.fillStyle = '#7a1f2b'; ell(kx + 1, ky + 7.5, 3.2, 2.4 + Math.abs(Math.sin(t * 11)) * 2.4); ctx.fill(); }
    else { ctx.fillStyle = '#ff8fa3'; ell(kx + 1, ky + 8 + Math.abs(Math.sin(now * 12)) * 1.2, 2.2, 3); ctx.fill(); } // hechelt
  }
  ctx.restore();

  if (state === 'bark') {
    const s = 1 + Math.sin(t * 11) * 0.1;
    // Schallwellen
    ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const k = (t * 1.6 + i * 0.5) % 1;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.arc(x + 20, y - 8, 16 + k * 22, -0.5, 0.5); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(x - 30, y - 50 - by); ctx.rotate(Math.sin(t * 11) * 0.06); ctx.scale(s, s);
    ctx.fillStyle = '#fff'; rr(-38, -16, 76, 32, 14); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, 14); ctx.lineTo(28, 26); ctx.lineTo(26, 10); ctx.fill();
    ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 2.5; rr(-38, -16, 76, 32, 14); ctx.stroke();
    text('WUFF!', 0, 1, 17, '#ef476f', '900');
    ctx.restore();
    text('Lupi kraulen!', x, y + 34 - by, 11, '#fff', '700');
  }
  if (sleeping && state === 'sleep') {
    const p = (now * 0.5) % 1;
    ctx.globalAlpha = 1 - p;
    text('z', x + 28 + p * 8, y - 18 - p * 14, 9 + p * 5, '#5a3d7a', '800');
    ctx.globalAlpha = 1;
  }
}

function drawItem(it, now) {
  const a = Math.min(1, it.t * 4);
  const appear = easeOutBack(a);
  const pulse = 1 + Math.sin(now * 7 + it.seed) * 0.06 + it.pop * 0.22;
  const drop = (1 - a) * -30; // fällt von oben rein
  const wob = it.id === 'fly' ? 0 : Math.sin(now * 18 + it.seed) * 2.2;

  ctx.save();
  ctx.translate(it.x + wob, it.y + drop);

  // Klingelwellen
  if (RINGERS[it.id]) {
    ctx.strokeStyle = '#ef476f'; ctx.lineWidth = 2.5;
    for (let i = 0; i < 2; i++) {
      const k = (now * 1.3 + i * 0.5 + it.seed) % 1;
      ctx.globalAlpha = (1 - k) * 0.8;
      circ(0, 0, 32 + k * 20); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  ctx.scale(pulse * appear, pulse * appear);
  ctx.strokeStyle = 'rgba(239, 71, 111, ' + (0.35 + 0.3 * Math.sin(now * 9 + it.seed)) + ')';
  ctx.lineWidth = 4; circ(0, 0, 33); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,.15)'; circ(1, 3, 28); ctx.fill();
  ctx.fillStyle = '#fff'; circ(0, 0, 28); ctx.fill();

  // Jede Störung zappelt auf ihre Art
  ctx.save();
  let ex = 0, ey = 2, rot = Math.sin(now * 9 + it.seed) * 0.16, sx = 1;
  if (it.id === 'drill') { rot = Math.sin(now * 45) * 0.28; ex = Math.sin(now * 60) * 2; }
  else if (it.id === 'truck') { ex = Math.sin(now * 5) * 5; ey = 2 + Math.abs(Math.sin(now * 14)) * -2; rot = 0; }
  else if (it.id === 'chat' || it.id === 'boss') { ey = 2 - Math.abs(Math.sin(now * 6 + it.seed)) * 5; }
  else if (it.id === 'phone' || it.id === 'alarm') { rot = Math.sin(now * 38) * 0.3; }
  else if (it.id === 'ice') { rot = Math.sin(now * 4) * 0.3; }
  else if (it.id === 'fly') { sx = 0.8 + Math.abs(Math.sin(now * 50)) * 0.35; rot = Math.sin(it.t * 2.7) * 0.5; }
  else if (it.id === 'robot') { rot = it.dir * 0.12 + Math.sin(now * 20) * 0.06; }
  ctx.translate(ex, ey); ctx.rotate(rot); ctx.scale(sx, 1);
  ctx.font = '30px ' + EMOJI;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#222';
  ctx.fillText(it.e, 0, 0);
  ctx.restore();

  if (it.taps > 1) {
    for (let i = 0; i < it.taps; i++) {
      ctx.fillStyle = i < it.left ? '#ef476f' : '#ddd';
      circ((i - (it.taps - 1) / 2) * 11, -36, 4); ctx.fill();
    }
  }
  ctx.restore();

  // Beschriftung, immer im Bild
  ctx.font = '700 11px ' + SANS;
  const tw = ctx.measureText(it.label).width + 14;
  const lx = clamp(it.x - tw / 2, 4, W - tw - 4);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(43, 33, 64, .88)'; rr(lx, it.y + 34, tw, 19, 9); ctx.fill();
  text(it.label, lx + tw / 2, it.y + 44, 11, '#fff', '700');
  ctx.globalAlpha = 1;
}

function drawParts() {
  for (const p of S.parts) {
    const k = p.t / p.life;
    ctx.globalAlpha = clamp(1 - k, 0, 1);
    ctx.fillStyle = p.color;
    if (p.shape === 'star') { star(p.x, p.y, p.size * (1 - k * 0.4), p.rot); ctx.fill(); }
    else if (p.shape === 'rect') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4 * Math.cos(p.rot * 2), p.size, p.size / 2); ctx.restore();
    } else if (p.shape === 'ring') {
      ctx.strokeStyle = p.color; ctx.lineWidth = 2.5; circ(p.x, p.y, p.size + k * 22); ctx.stroke();
    } else { circ(p.x, p.y, p.size * (1 - k * 0.6)); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

function drawHud(now) {
  ctx.fillStyle = 'rgba(43, 33, 64, .92)'; ctx.fillRect(0, 0, W, 60);

  // Chill-Balken (zittert, wenn es eng wird)
  const c = S.chill / 100;
  const low = S.mode === 'play' && c < 0.3;
  const bx = 14 + (low ? Math.sin(now * 50) * 1.5 : 0);
  ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(bx, 12, 230, 18, 9); ctx.fill();
  if (c > 0.02) {
    const bw = Math.max(18, 230 * c);
    ctx.fillStyle = c > 0.6 ? '#57cc99' : c > 0.3 ? '#ffd166' : '#ef476f';
    rr(bx, 12, bw, 18, 9); ctx.fill();
    const sh = ((now * 0.6) % 1) * (bw + 40) - 30;
    if (sh > 4 && sh + 26 < bw) { ctx.fillStyle = 'rgba(255,255,255,.3)'; rr(bx + sh, 14, 26, 14, 7); ctx.fill(); }
  }
  text('CHILL ' + Math.ceil(S.chill) + ' %', bx + 115, 21.5, 11, '#fff', '800');

  // Lupi-Liebe
  const full = S.lupi.state === 'cuddle';
  ctx.fillStyle = 'rgba(255,255,255,.18)'; rr(34, 38, 110, 10, 5); ctx.fill();
  if (S.love > 0) {
    ctx.fillStyle = full && Math.sin(now * 14) > 0 ? '#fff' : '#ffb4c6';
    rr(34, 38, Math.max(10, 110 * S.love / 10), 10, 5); ctx.fill();
  }
  ctx.font = (13 + (full ? Math.sin(now * 10) * 2 : 0)) + 'px ' + EMOJI;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText('🐾', 22, 43);

  text(fmtTime(S.time), 160, 43, 13, '#fff', '700', 'left');
  text(Math.floor(S.score) + ' Pkt', 300, 43, 13 + S.scorePop * 5, '#ffd166', '800', 'right');

  ctx.fillStyle = 'rgba(255,255,255,.15)'; circ(MUTE.x, MUTE.y, MUTE.r - 2); ctx.fill();
  ctx.font = '16px ' + EMOJI;
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(S.muted ? '🔇' : '🔊', MUTE.x, MUTE.y + 1);
}

function draw(now) {
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  const drilling = S.mode === 'play' && S.items.some(i => i.id === 'drill');
  const night = nightAt((S.time % 120) / 120);

  ctx.save();
  let ox = drilling ? Math.sin(now * 90) * 1.3 : 0, oy = 0;
  if (S.quake > 0) { ox += rand(-1, 1) * 12 * S.quake; oy += rand(-1, 1) * 12 * S.quake; }
  ctx.translate(ox, oy);

  drawRoom(now, night, drilling);
  drawTable(now);
  drawMarvin(now);
  drawCouch();

  const mood = S.mode === 'over' ? 3 : S.chill > 60 ? 0 : S.chill > 30 ? 1 : 2;
  drawFlippi(mood, now);

  const L = S.lupi, lp = lupiPos();
  drawLupi(lp.x, lp.y, lp.jump ? 'pet' : L.state === 'return' ? 'sleep' : L.state, L.t, now, lp.jump);

  // Abendstimmung
  if (night > 0) { ctx.fillStyle = 'rgba(30, 24, 70, ' + (0.22 * night) + ')'; ctx.fillRect(-10, 60, W + 20, H); }

  for (const it of S.items) drawItem(it, now);
  drawMarvinUi(now);
  drawParts();

  for (const h of S.hearts) {
    ctx.globalAlpha = clamp(1 - h.t / 1.1, 0, 1);
    text('♥', h.x + Math.sin(h.t * 8 + h.seed) * 4, h.y, 12 + Math.min(1, h.t * 5) * 6, '#ef476f', '900');
  }
  for (const f of S.floats) {
    ctx.globalAlpha = clamp(1.5 - f.t, 0, 1);
    const fs = 14 * easeOutBack(Math.min(1, f.t * 5));
    ctx.font = '800 ' + fs + 'px ' + SANS;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(43, 33, 64, .9)'; ctx.lineJoin = 'round';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Roter Rand, wenn es eng wird
  if (S.mode === 'play' && S.chill < 30) {
    ctx.strokeStyle = 'rgba(239, 71, 111, ' + (0.25 + 0.25 * Math.sin(now * 8)) + ')';
    ctx.lineWidth = 10; ctx.strokeRect(0, 60, W, H - 60);
  }
  drawHud(now);
}

// ---------- Schleife ----------
let last = 0;
function frame(ts) {
  const now = ts / 1000;
  const dt = Math.min(0.05, last ? now - last : 0);
  last = now;
  update(dt);
  music(S.lupi.state === 'cuddle' ? 4 : S.chill > 60 ? 0 : S.chill > 30 ? 1 : 2);
  draw(now);
  requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => { last = 0; });
requestAnimationFrame(frame);
})();
