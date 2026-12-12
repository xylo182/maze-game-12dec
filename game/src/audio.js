// audio.js — every sound is synthesised with WebAudio: soft footsteps on
// gravel, a brass key chime, the iron gate, moon-gem sparkle, a thorn
// sprite's hiss, and a slow plucked-string garden theme. No audio files.

let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.12, freq = 900, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  step() { noise(0.07, { gain: 0.05, freq: 620 + Math.random() * 240 }); },
  bump() { tone(120, 0.09, { type: 'triangle', gain: 0.12, slideTo: 80 }); },
  gem() { tone(1318, 0.16, { gain: 0.16 }); tone(1975, 0.22, { gain: 0.12, delay: 0.06 }); },
  key() { tone(880, 0.14, { type: 'triangle', gain: 0.2 }); tone(1174, 0.2, { type: 'triangle', gain: 0.18, delay: 0.09 }); tone(1568, 0.3, { gain: 0.14, delay: 0.18 }); },
  gate() { noise(0.5, { gain: 0.16, freq: 300 }); tone(98, 0.55, { type: 'sawtooth', gain: 0.05, slideTo: 65 }); tone(659, 0.3, { type: 'triangle', gain: 0.14, delay: 0.42 }); },
  oil() { tone(523, 0.18, { type: 'triangle', gain: 0.16, slideTo: 784 }); },
  hurt() { noise(0.25, { gain: 0.18, freq: 2400 }); tone(392, 0.3, { type: 'sawtooth', gain: 0.1, slideTo: 147 }); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.42, { type: 'triangle', gain: 0.18, delay: i * 0.13 })); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, { type: 'triangle', gain: 0.16, delay: i * 0.16 })); },
  click() { tone(740, 0.06, { type: 'triangle', gain: 0.1 }); },
};

// A slow, wandering plucked theme in D dorian — quiet enough to chart by.
const THEME = [293.7, 0, 349.2, 440, 0, 392, 349.2, 0, 293.7, 0, 261.6, 293.7, 0, 0, 220, 0,
               293.7, 0, 349.2, 440, 523.3, 0, 440, 392, 349.2, 0, 392, 440, 0, 0, 0, 0];

export function startMusic() {
  if (!ctx || musicTimer) return;
  musicTimer = setInterval(() => {
    const note = THEME[musicStep % THEME.length];
    musicStep++;
    if (note) tone(note, 0.9, { type: 'triangle', gain: 0.055 });
    if (musicStep % 16 === 0) tone(146.8, 2.4, { type: 'sine', gain: 0.05 });
  }, 340);
}
export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
