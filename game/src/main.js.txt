// Granite & Frost: game loop, mouse/keyboard/touch input, CPU turns.
// Aim with the mouse, hold to charge the weight, release to throw, then
// hold again to sweep your stone home.
import { HACK, VIEW } from './config.js';
import { Match } from './match.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import { chime, clack, isMuted, setSlideLevel, toggleMute, unlockAudio, whoosh } from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);

let match = new Match(1);
let screen = 'title';
let paused = false;
let aimAngle = 0;
let curl = 1;
let charging = false;
let chargeStart = 0;
let power = 0.4;
let holding = false;
let cpuTimer = 0;
let endTimer = 0;
let announced = '';
let particles = [];
let shake = 0;
let helpReturn = 'title';

function burst(x, y, strength) {
  const count = Math.round(6 + strength * 22);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 30 + Math.random() * (70 + strength * 160);
    particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 26,
      size: 1.4 + Math.random() * 2.6,
      life: 0.45 + Math.random() * 0.5,
      color: Math.random() > 0.35 ? '235,246,252' : '150,200,232',
    });
  }
  if (particles.length > 320) particles.splice(0, particles.length - 320);
}

function stepParticles(dt) {
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt; // ice chips arc and settle
    p.vx *= 1 - 2.4 * dt;
    p.life -= dt;
  }
  particles = particles.filter((p) => p.life > 0);
}

function resize() {
  const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale * devicePixelRatio);
  canvas.height = Math.round(VIEW.height * scale * devicePixelRatio);
  canvas.style.width = `${VIEW.width * scale}px`;
  canvas.style.height = `${VIEW.height * scale}px`;
  canvas.style.left = `${(innerWidth - VIEW.width * scale) / 2}px`;
  canvas.style.top = `${(innerHeight - VIEW.height * scale) / 2}px`;
  canvas.style.position = 'fixed';
}
addEventListener('resize', resize);
resize();

function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * VIEW.width,
    y: (event.clientY - rect.top) / rect.height * VIEW.height,
  };
}

function startMatch(difficulty) {
  match = new Match(difficulty);
  screen = 'play';
  cpuTimer = 0;
  announced = match.message;
}

function playerThrow() {
  const speed = 150 + power * 330;
  whoosh(power);
  match.throwCurrent(aimAngle, speed, curl);
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event);
  aimAngle = Math.max(-0.16, Math.min(0.16, Math.atan2(p.y - HACK.y, Math.max(60, p.x - HACK.x))));
});
canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
  if (screen === 'help') { screen = helpReturn; return; }
  if (screen === 'title') return startMatch(1);
  if (screen === 'over') return startMatch(match.difficulty);
  holding = true;
  if (match.phase === 'aim' && match.turn === 0 && !charging) {
    charging = true;
    chargeStart = performance.now();
  }
  event.preventDefault();
});
addEventListener('pointerup', () => {
  if (charging && screen === 'play' && match.phase === 'aim' && match.turn === 0) playerThrow();
  charging = false;
  holding = false;
});
addEventListener('keydown', (event) => {
  unlockAudio();
  const key = event.key.toLowerCase();
  if (screen === 'title' && ['1', '2', '3'].includes(key)) return startMatch(Number(key) - 1);
  if (key === 'h') {
    if (screen === 'help') screen = helpReturn;
    else { helpReturn = screen; screen = 'help'; }
    return;
  }
  if (key === 'm') { toggleMute(); return; }
  if (screen === 'help') return;
  if (key === 'r') return startMatch(match.difficulty);
  if (key === 'p') paused = !paused;
  if (key === 'q' || key === 'e' || key === 'a' || key === 'd') curl = -curl;
  if (key === 'arrowup') aimAngle = Math.max(-0.16, aimAngle - 0.004);
  if (key === 'arrowdown') aimAngle = Math.min(0.16, aimAngle + 0.004);
  if (key === ' ' && !event.repeat) {
    holding = true;
    if (screen === 'title') startMatch(1);
    else if (screen === 'over') startMatch(match.difficulty);
    else if (match.phase === 'aim' && match.turn === 0 && !charging) {
      charging = true;
      chargeStart = performance.now();
    }
    event.preventDefault();
  }
});
addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    if (charging && screen === 'play' && match.phase === 'aim' && match.turn === 0) playerThrow();
    charging = false;
    holding = false;
  }
});

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (params.has('shot')) return; // staged scene drawn once below
  if (!paused && screen === 'play') {
    if (charging) power = Math.min(1, (now - chargeStart) / 1400);
    // CPU takes its turn after a beat, calling its shot.
    if (match.phase === 'aim' && match.turn === 1) {
      cpuTimer += dt;
      match.readyStone();
      if (cpuTimer > 1.15) {
        const plan = match.planCpuShot();
        match.message = `CPU skip calls: ${plan.call}`;
        whoosh(Math.min(1, plan.speed / 480));
        match.throwCurrent(plan.angle, plan.speed, plan.curl);
        cpuTimer = 0;
      }
    } else if (match.phase === 'aim' && match.turn === 0) {
      match.readyStone();
    }
    const moving = match.stones[match.stones.length - 1];
    const sweeping = holding && match.phase === 'sliding' && moving && moving.team === 0;
    const brush = moving ? { x: moving.x + 46, y: moving.y - 8 } : null;
    const events = match.step(dt, sweeping, brush);
    for (const e of events) {
      if (e.type === 'clack') {
        clack(e.strength);
        burst(e.x, e.y, e.strength);
        if (e.strength > 0.55) shake = Math.min(7, e.strength * 8);
      }
    }
    const fastest = Math.max(0, ...match.stones.map((s) => Math.hypot(s.vx, s.vy)));
    setSlideLevel(fastest, sweeping);
    if (match.phase === 'endDone' || match.phase === 'matchDone') {
      if (announced !== match.message) {
        announced = match.message;
        chime(match.lastResult && match.lastResult.team === 0);
      }
      endTimer += dt;
      if (match.phase === 'matchDone' && endTimer > 1.6) { screen = 'over'; endTimer = 0; }
      if (match.phase === 'endDone' && endTimer > 3.2) { match.nextEnd(); endTimer = 0; }
    } else {
      endTimer = 0;
      if (match.message && match.message !== announced) announced = match.message;
    }
    status.textContent = match.message;
    const aim = match.phase === 'aim' && match.turn === 0 ? { angle: aimAngle, curl, power } : null;
    stepParticles(dt);
    shake = Math.max(0, shake - dt * 26);
    g.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    drawGame(g, match, { screen, paused, aim, sweeping, brush, particles, shake, muted: isMuted(), time: now / 1000 });
  } else {
    stepParticles(dt);
    g.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    drawGame(g, match, { screen, paused, aim: null, sweeping: false, brush: null, particles, shake: 0, muted: isMuted(), time: now / 1000 });
  }
}

if (params.has('shot')) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${VIEW.width}px`;
  canvas.style.height = `${VIEW.height}px`;
  canvas.style.left = '0px';
  canvas.style.top = '0px';
  const scene = stageShot(params.get('shot'));
  const chips = [];
  let seed = 99;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 46; i++) {
    chips.push({
      x: 880 + rand() * 300, y: 250 + rand() * 220,
      vx: 0, vy: 0, size: 1.4 + rand() * 2.4,
      life: 0.5 + rand() * 0.5,
      color: rand() > 0.35 ? '235,246,252' : '150,200,232',
    });
  }
  drawGame(g, scene.match, { screen: scene.screen, paused: false, aim: scene.aim, sweeping: scene.sweeping, brush: scene.brush, particles: scene.screen === 'play' ? chips : [], shake: 0, muted: false, time: 2 });
} else {
  requestAnimationFrame(frame);
}
