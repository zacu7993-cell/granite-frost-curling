// Synthesised rink sounds: granite rumble, stone clack, brush swish,
// delivery whoosh, score chimes. Everything is generated with WebAudio;
// the game ships no audio files. M toggles mute.
let ctx = null;
let master = null;
let slideGain = null;
let brushGain = null;
let noiseBuffer = null;
let muted = false;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.9;
  // A touch of arena reverb so clacks ring like a real rink.
  const verb = ctx.createConvolver();
  const verbLen = Math.floor(ctx.sampleRate * 0.7);
  const impulse = ctx.createBuffer(2, verbLen, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    for (let i = 0; i < verbLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / verbLen, 2.6);
  }
  verb.buffer = impulse;
  const wet = ctx.createGain();
  wet.gain.value = 0.22;
  master.connect(ctx.destination);
  master.connect(verb).connect(wet).connect(ctx.destination);
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const loop = (type, freq, q) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return gain;
  };
  slideGain = loop('lowpass', 420, 0.6); // granite on pebbled ice
  brushGain = loop('bandpass', 2600, 0.8); // brush on ice
  return ctx;
}

export function unlockAudio() { ensure(); }

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.03);
  return muted;
}

export function isMuted() { return muted; }

/** Rumble follows the fastest stone; swish follows the brush. */
export function setSlideLevel(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  slideGain.gain.setTargetAtTime(Math.min(0.16, speed / 2600), t, 0.08);
  brushGain.gain.setTargetAtTime(sweeping && speed > 25 ? 0.07 : 0, t, 0.05);
}

/** The delivery: a soft whoosh as the stone leaves the hand. */
export function whoosh(strength) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.1;
  filter.frequency.setValueAtTime(500, t);
  filter.frequency.exponentialRampToValueAtTime(1500 + strength * 900, t + 0.16);
  filter.frequency.exponentialRampToValueAtTime(420, t + 0.42);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.05 + strength * 0.09, t + 0.1);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  src.connect(filter).connect(gain).connect(master);
  src.start(t); src.stop(t + 0.5);
}

export function clack(strength) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  // Granite knock: a bright ping over a low thock.
  const ping = ctx.createOscillator();
  const pingGain = ctx.createGain();
  ping.type = 'triangle';
  ping.frequency.setValueAtTime(1900 + strength * 900, t);
  ping.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  pingGain.gain.setValueAtTime(0.05 + strength * 0.22, t);
  pingGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  ping.connect(pingGain).connect(master);
  ping.start(t); ping.stop(t + 0.14);
  const thock = ctx.createOscillator();
  const thockGain = ctx.createGain();
  thock.type = 'sine';
  thock.frequency.setValueAtTime(210 + strength * 90, t);
  thock.frequency.exponentialRampToValueAtTime(90, t + 0.09);
  thockGain.gain.setValueAtTime(0.04 + strength * 0.16, t);
  thockGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  thock.connect(thockGain).connect(master);
  thock.start(t); thock.stop(t + 0.13);
}

export function chime(good) {
  if (!ensure()) return;
  const notes = good ? [659, 880, 1318, 1760] : [392, 330, 262];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    for (const [type, level] of [['sine', 0.14], ['triangle', 0.05]]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(level, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(gain).connect(master);
      osc.start(t); osc.stop(t + 0.6);
    }
  });
}

/** Unlock fanfare: a rising major arpeggio with a soft bell on top. */
export function fanfare() {
  if (!ensure()) return;
  [523, 659, 784, 1046].forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.11;
    for (const [type, level] of [['triangle', 0.16], ['sine', 0.10]]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(level, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      osc.connect(gain).connect(master);
      osc.start(t); osc.stop(t + 0.85);
    }
  });
}

/** Crowd reaction: a warm swell for a counting stone, a groan when not. */
export function crowd(good) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.2;
    const base = good ? 900 + i * 260 : 420 - i * 60;
    filter.frequency.setValueAtTime(base * 0.8, t);
    filter.frequency.exponentialRampToValueAtTime(base * (good ? 1.35 : 0.75), t + 0.35);
    filter.frequency.exponentialRampToValueAtTime(base * 0.9, t + 1.1);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(good ? 0.045 : 0.03, t + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
    src.connect(filter).connect(gain).connect(master);
    src.start(t + i * 0.05); src.stop(t + 1.35);
  }
}
