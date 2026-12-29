// Granite & Frost: game loop, mouse/keyboard/touch input, CPU turns.
// Aim with the mouse, hold to charge the weight, release to throw, then
// hold again to sweep your stone home.
import { HACK, VIEW } from './config.js';
import { Match } from './match.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import { chime, clack, setSlideLevel, unlockAudio } from './audio.js';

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
  match.throwCurrent(aimAngle, speed, curl);
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event);
  aimAngle = Math.max(-0.16, Math.min(0.16, Math.atan2(p.y - HACK.y, Math.max(60, p.x - HACK.x))));
});
canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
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
    for (const e of events) if (e.type === 'clack') clack(e.strength);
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
    g.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    drawGame(g, match, { screen, paused, aim, sweeping, brush, time: now / 1000 });
  } else {
    g.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    drawGame(g, match, { screen, paused, aim: null, sweeping: false, brush: null, time: now / 1000 });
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
  drawGame(g, scene.match, { screen: scene.screen, paused: false, aim: scene.aim, sweeping: scene.sweeping, brush: scene.brush, time: 2 });
} else {
  requestAnimationFrame(frame);
}
