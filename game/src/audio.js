// Synthesised rink sounds: granite rumble, stone clack, brush swish, chime.
// Everything is generated with WebAudio; the game ships no audio files.
let ctx = null;
let slideGain = null;
let brushGain = null;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const loop = (type, freq, q) => {
    const src = ctx.createBufferSource();
    src.buffer = noise; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    return gain;
  };
  slideGain = loop('lowpass', 420, 0.6); // granite on pebbled ice
  brushGain = loop('bandpass', 2600, 0.8); // brush on ice
  return ctx;
}

export function unlockAudio() { ensure(); }

/** Rumble follows the fastest stone; swish follows the brush. */
export function setSlideLevel(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  slideGain.gain.setTargetAtTime(Math.min(0.16, speed / 2600), t, 0.08);
  brushGain.gain.setTargetAtTime(sweeping && speed > 25 ? 0.07 : 0, t, 0.05);
}

export function clack(strength) {
  if (!ensure()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  gain.gain.setValueAtTime(0.05 + strength * 0.22, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.14);
}

export function chime(good) {
  if (!ensure()) return;
  const notes = good ? [659, 880, 1318] : [392, 330, 262];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.55);
  });
}
