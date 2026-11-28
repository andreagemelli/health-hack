// Tiny event bus for one-shot game effects (server 'fx' batches -> particles, banners, sounds),
// plus a dependency-free WebAudio synth so the game has juice without shipping audio files.

const listeners = new Set();

// Town cheers from the server: { id, text, gains, kind } when something real lands for a Hero (index.js cheer()).
const cheerListeners = new Set();
export const cheerBus = {
  on(fn) { cheerListeners.add(fn); return () => cheerListeners.delete(fn); },
  emit(m) { for (const fn of cheerListeners) fn(m); },
};

export const fxBus = {
  on(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  emit(events) {
    for (const fn of listeners) fn(events);
  },
};

let ctx = null;
let master = null;
let muted = (() => {
  try { return localStorage.getItem('hh_muted') === '1'; } catch { return false; }
})();
const last = new Map();

function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.35;
  master.connect(ctx.destination);
  return ctx;
}

// Browsers only start audio after a gesture: unlock on the first tap or key.
if (typeof window !== 'undefined') {
  const unlock = () => {
    const c = audio();
    if (c?.state === 'suspended') c.resume();
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
}

export function isMuted() {
  return muted;
}

export function setMuted(next) {
  muted = next;
  try { localStorage.setItem('hh_muted', next ? '1' : '0'); } catch {}
}

function tone({ freq, to = freq, dur = 0.12, type = 'sine', vol = 0.3, delay = 0 }) {
  const c = audio();
  if (!c || c.state !== 'running') return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.15, vol = 0.25, freq = 1200, delay = 0 }) {
  const c = audio();
  if (!c || c.state !== 'running') return;
  const t0 = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

const SOUNDS = {
  shot: [60, () => tone({ freq: 880, to: 520, dur: 0.06, type: 'triangle', vol: 0.06 })],
  hit: [45, () => tone({ freq: 320, to: 180, dur: 0.05, type: 'square', vol: 0.05 })],
  crit: [60, () => { tone({ freq: 1200, to: 700, dur: 0.08, type: 'square', vol: 0.07 }); noise({ dur: 0.05, vol: 0.06, freq: 4000 }); }],
  kill: [50, () => { tone({ freq: 520, to: 90, dur: 0.16, type: 'sawtooth', vol: 0.09 }); noise({ dur: 0.12, vol: 0.08, freq: 1800 }); }],
  bossKill: [200, () => { tone({ freq: 220, to: 40, dur: 0.7, type: 'sawtooth', vol: 0.2 }); noise({ dur: 0.6, vol: 0.25, freq: 900 }); }],
  hurt: [120, () => { tone({ freq: 160, to: 70, dur: 0.18, type: 'square', vol: 0.12 }); noise({ dur: 0.1, vol: 0.1, freq: 700 }); }],
  down: [300, () => [392, 330, 262].forEach((f, i) => tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.15, delay: i * 0.12 }))],
  revive: [300, () => [392, 523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.14, type: 'triangle', vol: 0.14, delay: i * 0.07 }))],
  loot: [80, () => { tone({ freq: 880, to: 1320, dur: 0.12, vol: 0.12 }); tone({ freq: 1320, to: 1760, dur: 0.12, vol: 0.1, delay: 0.06 }); }],
  nova: [200, () => { tone({ freq: 200, to: 900, dur: 0.3, type: 'sawtooth', vol: 0.1 }); noise({ dur: 0.3, vol: 0.12, freq: 2500 }); }],
  wave: [500, () => { tone({ freq: 330, dur: 0.18, type: 'triangle', vol: 0.16 }); tone({ freq: 494, dur: 0.3, type: 'triangle', vol: 0.16, delay: 0.16 }); }],
  boss: [500, () => { tone({ freq: 110, to: 82, dur: 0.6, type: 'sawtooth', vol: 0.18 }); tone({ freq: 116, to: 87, dur: 0.6, type: 'sawtooth', vol: 0.12 }); }],
  clear: [500, () => [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.18, type: 'triangle', vol: 0.15, delay: i * 0.09 }))],
  pick: [150, () => { tone({ freq: 784, dur: 0.1, vol: 0.15 }); tone({ freq: 1175, dur: 0.22, vol: 0.13, delay: 0.08 }); }],
  over: [800, () => [523, 440, 349, 262].forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.15, delay: i * 0.18 }))],
  ui: [50, () => tone({ freq: 660, to: 880, dur: 0.06, type: 'triangle', vol: 0.08 })],
  // Town cheers: real life landing on a Hero, heard by everyone in town
  cheer: [120, () => [523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.14, type: 'triangle', vol: 0.12, delay: i * 0.07 }))],
  stride: [120, () => tone({ freq: 587, to: 784, dur: 0.1, type: 'triangle', vol: 0.08 })],
  rep: [60, () => tone({ freq: 392, to: 523, dur: 0.07, type: 'square', vol: 0.06 })],
  together: [300, () => [392, 494, 587, 784].forEach((f) => tone({ freq: f, dur: 0.9, type: 'sine', vol: 0.07 }))],
};

export function sfx(name) {
  if (muted) return;
  const entry = SOUNDS[name];
  if (!entry) return;
  const [gap, play] = entry;
  const now = performance.now();
  if (now - (last.get(name) || 0) < gap) return;
  last.set(name, now);
  try { play(); } catch {}
}

// Map one server fx batch to sounds, from this player's point of view.
export function playFxSounds(events, myId) {
  for (const e of events) {
    switch (e.t) {
      case 'shot': if (e.id === myId) sfx('shot'); break;
      case 'hit': sfx(e.c ? 'crit' : 'hit'); break;
      case 'kill': sfx(e.k === 'boss' ? 'bossKill' : 'kill'); break;
      case 'hurt': if (e.id === myId) sfx('hurt'); break;
      case 'down': sfx('down'); break;
      case 'revive': sfx('revive'); break;
      case 'loot': if (e.id === myId) sfx('loot'); break;
      case 'nova': sfx('nova'); break;
      case 'wave': sfx(e.boss ? 'boss' : 'wave'); break;
      case 'clear': sfx('clear'); break;
      case 'pick': if (e.id === myId) sfx('pick'); break;
      case 'over': sfx('over'); break;
      default: break;
    }
  }
}
