// Stone physics: ice friction, curl from rotation, sweeping, and collisions.
// A stone released with spin curls sideways, more as it slows; sweeping in
// front of it melts a film of water, so it runs farther and straighter.
import { BACK_LINE_X, HOUSE, SHEET, STONE_RADIUS } from './config.js';

const FRICTION = 46; // px/s^2 of deceleration on clean ice
const SWEEP_FRICTION = 0.55; // fraction of friction left while sweeping
const CURL = 13.5; // sideways acceleration at full curl, px/s^2
const RESTITUTION = 0.94;

// Ice conditions (I cycles): real sheets change through a bonspiel. Keen ice
// runs long and straight, heavy ice dies early, swingy ice curls hard late.
export const ICE_CONDITIONS = [
  { name: 'Standard ice', friction: 1, curl: 1, note: 'the sheet you know' },
  { name: 'Keen ice', friction: 0.82, curl: 0.8, note: 'runs long — ease off the weight' },
  { name: 'Heavy ice', friction: 1.22, curl: 1.05, note: 'dies early — throw it harder' },
  { name: 'Swingy ice', friction: 0.95, curl: 1.55, note: 'big late curl — aim wide' },
];
let ice = ICE_CONDITIONS[0];
export function setIce(index) {
  ice = ICE_CONDITIONS[((index % ICE_CONDITIONS.length) + ICE_CONDITIONS.length) % ICE_CONDITIONS.length];
  return ice;
}
export function currentIce() { return ice; }

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, out: false, trail: [] };
}

export function releaseStone(stone, angle, speed, curlDirection) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curlDirection; // +1 curls down-sheet right, -1 left
  stone.moving = true;
  stone.trail = [];
}

function collide(a, b, events) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = STONE_RADIUS * 2;
  if (dist === 0 || dist >= min) return;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (min - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  // Equal masses: swap the velocity components along the line of centres.
  const avn = a.vx * nx + a.vy * ny;
  const bvn = b.vx * nx + b.vy * ny;
  if (avn - bvn <= 0) return;
  const impulse = (avn - bvn) * RESTITUTION;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.moving = b.moving = true;
  events.push({ type: 'clack', strength: Math.min(1, (avn - bvn) / 260), x: a.x, y: a.y });
}

/**
 * Advance every stone by dt seconds. `sweeping` is true while the player's
 * brush is down in front of the moving stone. Returns sound/brush events.
 */
export function stepStones(stones, dt, sweeping, brush) {
  const events = [];
  const live = stones.filter((s) => !s.out);
  for (const s of live) {
    const speed = Math.hypot(s.vx, s.vy);
    if (speed <= 0.01) { s.moving = false; continue; }
    s.moving = true;
    const ux = s.vx / speed;
    const uy = s.vy / speed;
    const isSwept = sweeping && brush && Math.hypot(s.x - brush.x, s.y - brush.y) < 190 && speed > 30;
    // Curl: sideways push grows as the stone slows, sweeping straightens it.
    const curlAmount = CURL * ice.curl * s.spin * Math.min(1, 130 / (speed + 40)) * (isSwept ? 0.35 : 1);
    s.vx += -uy * curlAmount * dt;
    s.vy += ux * curlAmount * dt;
    const decel = FRICTION * ice.friction * (isSwept ? SWEEP_FRICTION : 1);
    const next = Math.max(0, speed - decel * dt);
    const scale = speed > 0 ? next / speed : 0;
    s.vx *= scale; s.vy *= scale;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * (0.6 + speed / 220);
    if (isSwept) events.push({ type: 'brush', x: s.x + ux * 34, y: s.y + uy * 34, vx: ux, vy: uy });
    if (s.trail.length === 0 || Math.hypot(s.x - s.trail[s.trail.length - 1].x, s.y - s.trail[s.trail.length - 1].y) > 9) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 90) s.trail.shift();
    }
    if (next === 0) s.moving = false;
  }
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) collide(live[i], live[j], events);
  }
  for (const s of live) {
    if (s.x - STONE_RADIUS > BACK_LINE_X || s.y < SHEET.top - 6 || s.y > SHEET.bottom + 6 || s.x < SHEET.left - 30) {
      if (!s.out) events.push({ type: 'out', team: s.team });
      s.out = true; s.moving = false; s.vx = s.vy = 0;
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => !s.out && Math.hypot(s.vx, s.vy) > 0.01);
}

/** Distance from a stone's centre to the button; Infinity when out of play. */
export function distanceToButton(s) {
  return s.out ? Infinity : Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y);
}

/**
 * Score a finished end: only the team with the closest stone scores, one
 * point per stone in the house closer than the opponent's best.
 */
export function scoreEnd(stones) {
  const inHouse = stones.filter((s) => distanceToButton(s) <= HOUSE.rings[0] + STONE_RADIUS);
  if (inHouse.length === 0) return { team: -1, points: 0, counting: [] };
  const sorted = [...inHouse].sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const winner = sorted[0].team;
  const counting = [];
  for (const s of sorted) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

/** Who is counting right now, for the live "shot stone" marker. */
export function shotStone(stones) {
  let best = null;
  for (const s of stones) {
    if (distanceToButton(s) <= HOUSE.rings[0] + STONE_RADIUS && (!best || distanceToButton(s) < distanceToButton(best))) best = s;
  }
  return best;
}
