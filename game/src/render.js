// All drawing: the sheet from above with a living sheen, glossy house
// rings, speckled granite stones with motion ghosts, animated aim line,
// ice-chip particles, sweepers, scoreboard HUD, title / tutorial /
// result banners. Pure canvas, no image assets.
import { BACK_LINE_X, ENDS, HACK, HOG_LINE_X, HOUSE, OPPONENTS, SHEET, STONE_RADIUS, STONES_PER_END, TEAMS, THEMES, VIEW, weightName } from './config.js';
import { shotStone } from './physics.js';

const FONT = '"Segoe UI", system-ui, sans-serif';
const DISPLAY = '"Segoe UI", system-ui, sans-serif';
let THEME = THEMES[0]; // set per frame from ui.theme

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Deterministic pseudo-random stream so screenshots are stable frame to frame.
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}

function drawBackdrop(g, time) {
  const bg = g.createRadialGradient(VIEW.width / 2, 300, 120, VIEW.width / 2, 360, 900);
  bg.addColorStop(0, THEME.sky[0]);
  bg.addColorStop(0.55, THEME.sky[1]);
  bg.addColorStop(1, THEME.sky[2]);
  g.fillStyle = bg;
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  // Arena light glow drifting very slowly overhead.
  const glowX = VIEW.width / 2 + Math.sin(time * 0.11) * 160;
  const glow = g.createRadialGradient(glowX, -80, 40, glowX, -80, 620);
  glow.addColorStop(0, `rgba(${THEME.glow},0.20)`);
  glow.addColorStop(1, 'rgba(150,205,245,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  if (THEME.aurora) {
    // Northern lights rippling over the rink.
    for (let band = 0; band < 3; band++) {
      g.beginPath();
      for (let x = 0; x <= VIEW.width; x += 32) {
        const y = 26 + band * 30 + Math.sin(x / 190 + time * 0.6 + band * 1.7) * 16;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.strokeStyle = `rgba(${band === 1 ? '150,120,255' : '80,255,195'},${0.20 - band * 0.05})`;
      g.lineWidth = 15 - band * 3;
      g.lineCap = 'round';
      g.stroke();
    }
  }
}

function drawSheet(g, time) {
  drawBackdrop(g, time);
  // Boards with a subtle top-light gradient.
  const board = g.createLinearGradient(0, SHEET.top - 26, 0, SHEET.bottom + 26);
  board.addColorStop(0, THEME.board[0]);
  board.addColorStop(0.5, THEME.board[1]);
  board.addColorStop(1, THEME.board[2]);
  g.fillStyle = board;
  roundRect(g, SHEET.left - 26, SHEET.top - 26, SHEET.right - SHEET.left + 52, SHEET.bottom - SHEET.top + 52, 26);
  g.fill();
  g.strokeStyle = 'rgba(150,205,245,0.35)';
  g.lineWidth = 1.5;
  g.stroke();
  // Ice.
  const grad = g.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  grad.addColorStop(0, THEME.ice[0]);
  grad.addColorStop(0.5, THEME.ice[1]);
  grad.addColorStop(1, THEME.ice[2]);
  g.fillStyle = grad;
  roundRect(g, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  g.fill();
  g.save();
  roundRect(g, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  g.clip();
  // Long skate scuffs and frost patches baked into the ice.
  const rand = seeded(42);
  for (let i = 0; i < 46; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    const len = 60 + rand() * 190;
    g.strokeStyle = `rgba(150,190,215,${0.10 + rand() * 0.13})`;
    g.lineWidth = 1 + rand() * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + len / 2, y + (rand() - 0.5) * 26, x + len, y + (rand() - 0.5) * 12);
    g.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    const r = 34 + rand() * 80;
    const frost = g.createRadialGradient(x, y, 2, x, y, r);
    frost.addColorStop(0, 'rgba(255,255,255,0.30)');
    frost.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = frost;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // Pebbled ice speckle, a few grains twinkling as the light moves.
  for (let i = 0; i < 620; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    const twinkle = i % 37 === 0 ? 0.35 + 0.35 * Math.sin(time * 2.4 + i) : 0;
    g.fillStyle = `rgba(130,175,205,${0.30 + twinkle})`;
    g.fillRect(x, y, 2, 2);
  }
  // A slow sheen band sweeping the sheet, like arena lights on fresh ice.
  const sheenX = SHEET.left - 320 + ((time * 46) % (SHEET.right - SHEET.left + 640));
  const sheen = g.createLinearGradient(sheenX, 0, sheenX + 300, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.13)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen;
  g.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  g.restore();
  // Lines.
  g.strokeStyle = 'rgba(70,120,160,0.55)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(SHEET.left, HOUSE.y); g.lineTo(SHEET.right, HOUSE.y); g.stroke();
  g.strokeStyle = '#c33';
  g.lineWidth = 7;
  g.beginPath(); g.moveTo(HOG_LINE_X, SHEET.top + 4); g.lineTo(HOG_LINE_X, SHEET.bottom - 4); g.stroke();
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(BACK_LINE_X, SHEET.top + 4); g.lineTo(BACK_LINE_X, SHEET.bottom - 4); g.stroke();
  g.strokeStyle = 'rgba(70,120,160,0.8)';
  g.beginPath(); g.moveTo(HOUSE.x, SHEET.top + 4); g.lineTo(HOUSE.x, SHEET.bottom - 4); g.stroke();
  g.fillStyle = 'rgba(30,70,105,0.75)';
  g.font = `600 15px ${FONT}`;
  g.fillText('HOG LINE', HOG_LINE_X - 38, SHEET.top + 24);
  g.fillText('BACK LINE', BACK_LINE_X - 42, SHEET.top + 24);
  drawHouse(g, time);
  // Hack.
  g.fillStyle = 'rgba(30,60,90,0.25)';
  roundRect(g, HACK.x - 23, HACK.y - 26, 12, 60, 5); g.fill();
  const hackGrad = g.createLinearGradient(HACK.x - 26, 0, HACK.x - 14, 0);
  hackGrad.addColorStop(0, '#4a6076');
  hackGrad.addColorStop(1, '#26394c');
  g.fillStyle = hackGrad;
  roundRect(g, HACK.x - 26, HACK.y - 30, 12, 60, 5); g.fill();
  g.fillStyle = 'rgba(30,70,105,0.75)';
  g.font = `600 15px ${FONT}`;
  g.fillText('HACK', HACK.x - 22, HACK.y + 58);
  // Hoarding text.
  g.fillStyle = 'rgba(190,220,240,0.85)';
  g.font = `700 17px ${FONT}`;
  g.fillText(THEME.hoarding, SHEET.left + 6, SHEET.top - 8);
  g.textAlign = 'right';
  g.fillText(`EST. 2026 · ${THEME.name.toUpperCase()}`, SHEET.right - 6, SHEET.top - 8);
  g.textAlign = 'left';
}

function drawHouse(g, time) {
  // Soft shadow the painted rings sit in.
  g.beginPath();
  g.ellipse(HOUSE.x + 4, HOUSE.y + 7, HOUSE.rings[0] + 3, HOUSE.rings[0] * 0.98, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(40,90,130,0.16)';
  g.fill();
  const ringColors = THEME.rings;
  HOUSE.rings.forEach((r, i) => {
    const grad = g.createRadialGradient(HOUSE.x - r * 0.35, HOUSE.y - r * 0.4, r * 0.1, HOUSE.x, HOUSE.y, r);
    grad.addColorStop(0, ringColors[i][0]);
    grad.addColorStop(1, ringColors[i][1]);
    g.beginPath();
    g.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(20,50,80,0.35)';
    g.lineWidth = 1.5;
    g.stroke();
  });
  // Button with a gentle pulse so the target always reads.
  const pulse = 4 + Math.sin(time * 2.6) * 0.9;
  g.beginPath(); g.arc(HOUSE.x, HOUSE.y, pulse + 3.5, 0, Math.PI * 2);
  g.fillStyle = 'rgba(197,48,48,0.22)'; g.fill();
  g.beginPath(); g.arc(HOUSE.x, HOUSE.y, 4, 0, Math.PI * 2);
  g.fillStyle = '#c53030'; g.fill();
}

function drawStone(g, s, isShot, isCurrent, time, index) {
  if (s.out) return;
  const team = TEAMS[s.team];
  const speed = Math.hypot(s.vx, s.vy);
  // Trail the stone carved through the frost, fading along its length.
  if (s.trail.length > 1) {
    g.lineCap = 'round';
    for (let i = 1; i < s.trail.length; i++) {
      g.beginPath();
      g.moveTo(s.trail[i - 1].x, s.trail[i - 1].y);
      g.lineTo(s.trail[i].x, s.trail[i].y);
      g.strokeStyle = `rgba(115,160,195,${0.08 + 0.4 * (i / s.trail.length)})`;
      g.lineWidth = 7;
      g.stroke();
    }
  }
  // Motion ghosts behind a fast stone.
  if (speed > 130) {
    for (let i = 3; i >= 1; i--) {
      const gx = s.x - s.vx * 0.016 * i;
      const gy = s.y - s.vy * 0.016 * i;
      g.beginPath(); g.arc(gx, gy, STONE_RADIUS - i, 0, Math.PI * 2);
      g.fillStyle = `rgba(190,215,232,${0.16 - i * 0.04})`;
      g.fill();
    }
  }
  // Contact shadow.
  g.beginPath();
  g.ellipse(s.x + 3, s.y + 5, STONE_RADIUS, STONE_RADIUS * 0.92, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(30,60,90,0.30)';
  g.fill();
  // Speckled granite body.
  const body = g.createRadialGradient(s.x - 5, s.y - 6, 3, s.x, s.y, STONE_RADIUS + 2);
  body.addColorStop(0, '#f7f9fb');
  body.addColorStop(0.6, '#ccd6df');
  body.addColorStop(1, '#8795a3');
  g.beginPath(); g.arc(s.x, s.y, STONE_RADIUS, 0, Math.PI * 2);
  g.fillStyle = body; g.fill();
  g.save();
  g.beginPath(); g.arc(s.x, s.y, STONE_RADIUS, 0, Math.PI * 2); g.clip();
  const rand = seeded(1000 + index * 131 + s.team * 17);
  for (let i = 0; i < 34; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * (STONE_RADIUS - 2);
    g.fillStyle = rand() > 0.5 ? 'rgba(90,105,120,0.5)' : 'rgba(255,255,255,0.65)';
    g.fillRect(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 1.6, 1.6);
  }
  // Specular highlight.
  const spec = g.createRadialGradient(s.x - 6, s.y - 7, 1, s.x - 6, s.y - 7, 9);
  spec.addColorStop(0, 'rgba(255,255,255,0.85)');
  spec.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = spec;
  g.fillRect(s.x - STONE_RADIUS, s.y - STONE_RADIUS, STONE_RADIUS * 2, STONE_RADIUS * 2);
  g.restore();
  g.beginPath(); g.arc(s.x, s.y, STONE_RADIUS, 0, Math.PI * 2);
  g.strokeStyle = '#5d6b77'; g.lineWidth = 1.5; g.stroke();
  // Running band and coloured handle, rotating with the stone's spin.
  g.beginPath(); g.arc(s.x, s.y, STONE_RADIUS - 4.5, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(90,105,120,0.6)'; g.lineWidth = 2; g.stroke();
  g.save();
  g.translate(s.x, s.y);
  g.rotate(s.angle);
  const handle = g.createLinearGradient(0, -3.4, 0, 3.4);
  handle.addColorStop(0, team.light);
  handle.addColorStop(0.45, team.color);
  handle.addColorStop(1, team.dark);
  g.fillStyle = handle;
  roundRect(g, -9, -3.4, 18, 6.8, 3.4); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.stroke();
  g.beginPath(); g.arc(0, 0, 3.2, 0, Math.PI * 2);
  g.fillStyle = team.dark; g.fill();
  g.beginPath(); g.arc(-1, -1, 1.2, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill();
  g.restore();
  if (isShot) {
    // Shot stone: rotating gold dashes with a soft halo.
    g.beginPath(); g.arc(s.x, s.y, STONE_RADIUS + 7, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(246,196,83,0.30)'; g.lineWidth = 7; g.stroke();
    g.beginPath(); g.arc(s.x, s.y, STONE_RADIUS + 6, 0, Math.PI * 2);
    g.strokeStyle = '#f6c453'; g.lineWidth = 3;
    g.setLineDash([6, 5]);
    g.lineDashOffset = -time * 26;
    g.stroke(); g.setLineDash([]);
  }
  if (isCurrent) {
    const r = STONE_RADIUS + 5 + Math.sin(time * 4) * 1.4;
    g.beginPath(); g.arc(s.x, s.y, r, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.stroke();
  }
}

function drawBrushMarks(g, marks) {
  for (const m of marks) {
    const grad = g.createRadialGradient(m.x, m.y, 2, m.x, m.y, 26);
    grad.addColorStop(0, `rgba(255,255,255,${0.55 * m.life})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.beginPath();
    g.ellipse(m.x, m.y, 26, 11, 0.5, 0, Math.PI * 2);
    g.fillStyle = grad;
    g.fill();
  }
}

function drawParticles(g, particles) {
  if (!particles) return;
  for (const p of particles) {
    g.beginPath();
    g.arc(p.x, p.y, p.size * Math.min(1, p.life * 2), 0, Math.PI * 2);
    g.fillStyle = `rgba(${p.color},${Math.max(0, Math.min(0.9, p.life))})`;
    g.fill();
  }
}

function drawSweepers(g, brush, time) {
  // Two brushes working either side of the line, alternating strokes,
  // exactly like a real front end sweeping a stone home.
  for (const side of [-1, 1]) {
    const phase = time * 24 + (side > 0 ? Math.PI : 0);
    g.save();
    g.translate(brush.x + Math.sin(phase) * 7, brush.y + side * 21 + Math.cos(phase) * 3);
    g.rotate(Math.sin(phase) * 0.55);
    g.strokeStyle = 'rgba(30,60,90,0.25)';
    g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(3, -46); g.lineTo(3, 10); g.stroke();
    g.strokeStyle = '#8a5a2b';
    g.beginPath(); g.moveTo(0, -52); g.lineTo(0, 6); g.stroke();
    const head = g.createLinearGradient(0, 4, 0, 20);
    head.addColorStop(0, '#f0bc72');
    head.addColorStop(1, '#c97f33');
    g.fillStyle = head;
    roundRect(g, -24, 4, 48, 16, 6); g.fill();
    g.strokeStyle = 'rgba(90,50,10,0.5)'; g.lineWidth = 1.2; g.stroke();
    g.restore();
  }
  // "SWEEP!" callout bobbing over the brushes.
  const bob = Math.sin(time * 10) * 3;
  g.font = `800 19px ${FONT}`;
  const label = 'SWEEP!';
  const w = g.measureText(label).width + 26;
  g.fillStyle = 'rgba(215,38,61,0.92)';
  roundRect(g, brush.x - w / 2, brush.y - 96 + bob, w, 32, 16); g.fill();
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.fillText(label, brush.x, brush.y - 74 + bob);
  g.textAlign = 'left';
}

function drawAim(g, match, aim, time) {
  if (!aim || match.phase !== 'aim' || match.turn !== 0) return;
  const { angle, curl, power } = aim;
  // Predicted line: integrate the same curl the physics will apply.
  let x = HACK.x; let y = HACK.y;
  let vx = Math.cos(angle) * 285; let vy = Math.sin(angle) * 285;
  g.beginPath(); g.moveTo(x, y);
  for (let i = 0; i < 150; i++) {
    const speed = Math.hypot(vx, vy);
    if (speed < 4) break;
    const curlAmount = 13.5 * curl * Math.min(1, 130 / (speed + 40));
    vx += (-vy / speed) * curlAmount * 0.045;
    vy += (vx / speed) * curlAmount * 0.045;
    const next = Math.max(0, speed - 46 * 0.045);
    vx *= next / speed; vy *= next / speed;
    x += vx * 0.045; y += vy * 0.045;
    g.lineTo(x, y);
  }
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 6;
  g.setLineDash([9, 8]); g.lineDashOffset = -time * 60; g.stroke();
  g.strokeStyle = 'rgba(215,38,61,0.85)';
  g.lineWidth = 3;
  g.stroke(); g.setLineDash([]);
  // Pulsing ghost where a draw-weight stone would come to rest.
  const ghostR = STONE_RADIUS + Math.sin(time * 5) * 1.6;
  g.beginPath(); g.arc(x, y, ghostR, 0, Math.PI * 2);
  g.fillStyle = 'rgba(215,38,61,0.14)'; g.fill();
  g.strokeStyle = 'rgba(215,38,61,0.9)'; g.lineWidth = 2.5; g.stroke();
  g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2);
  g.fillStyle = 'rgba(215,38,61,0.9)'; g.fill();
  // Broom target where the skip holds the brush.
  const bx = HACK.x + Math.cos(angle) * 880;
  const by = HACK.y + Math.sin(angle) * 880;
  g.strokeStyle = 'rgba(30,60,90,0.25)'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(bx + 3, by - 22); g.lineTo(bx + 3, by + 12); g.stroke();
  g.strokeStyle = '#8a5a2b';
  g.beginPath(); g.moveTo(bx, by - 26); g.lineTo(bx, by + 8); g.stroke();
  const broomHead = g.createLinearGradient(0, by + 6, 0, by + 18);
  broomHead.addColorStop(0, '#f0bc72');
  broomHead.addColorStop(1, '#c97f33');
  g.fillStyle = broomHead;
  roundRect(g, bx - 15, by + 6, 30, 12, 4); g.fill();
  drawWeightMeter(g, power, curl, time);
}

function drawWeightMeter(g, power, curl, time) {
  const speed = 150 + power * 330;
  g.fillStyle = 'rgba(8,22,36,0.82)';
  roundRect(g, 70, 632, 440, 56, 12); g.fill();
  g.strokeStyle = 'rgba(140,190,225,0.35)'; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = '#274b66';
  roundRect(g, 88, 658, 300, 14, 7); g.fill();
  const zone = g.createLinearGradient(88, 0, 388, 0);
  zone.addColorStop(0, '#57b6e8'); zone.addColorStop(0.45, '#57d977');
  zone.addColorStop(0.72, '#f6c453'); zone.addColorStop(1, '#e5484d');
  g.save();
  if (power > 0.02) {
    g.shadowColor = 'rgba(87,217,119,0.8)';
    g.shadowBlur = 10 + Math.sin(time * 8) * 3;
  }
  g.fillStyle = zone;
  roundRect(g, 88, 658, Math.max(10, 300 * power), 14, 7); g.fill();
  g.restore();
  // Tick marks where the called weight changes: guard/draw/hack/takeout.
  g.fillStyle = 'rgba(255,255,255,0.75)';
  for (const boundary of [235, 292, 348, 430]) {
    const tx = 88 + 300 * ((boundary - 150) / 330);
    g.fillRect(tx, 655, 2, 20);
  }
  g.fillStyle = '#eaf4fb';
  g.font = `700 17px ${FONT}`;
  g.fillText(weightName(speed), 400, 672);
  g.font = `600 14px ${FONT}`;
  g.fillStyle = '#b9d4e6';
  g.fillText(curl > 0 ? 'In-turn ↷ (Q/E to flip)' : 'Out-turn ↶ (Q/E to flip)', 88, 650);
}

function drawScoreboard(g, match, ui = {}) {
  const panel = g.createLinearGradient(0, 14, 0, 90);
  panel.addColorStop(0, 'rgba(16,42,66,0.94)');
  panel.addColorStop(1, 'rgba(8,22,36,0.94)');
  g.fillStyle = panel;
  roundRect(g, 70, 14, 1140, 76, 14); g.fill();
  g.strokeStyle = 'rgba(140,190,225,0.4)'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#eaf4fb';
  g.font = `800 26px ${DISPLAY}`;
  g.fillText(`END ${Math.min(match.end, ENDS)}${match.end > ENDS ? ' (extra)' : ''} / ${ENDS}`, 94, 48);
  // Hammer badge.
  const hammerTeam = TEAMS[match.hammer];
  g.fillStyle = hammerTeam.dark;
  roundRect(g, 94, 58, 196, 24, 12); g.fill();
  g.strokeStyle = hammerTeam.light; g.lineWidth = 1; g.stroke();
  g.fillStyle = '#ffffff';
  g.font = `700 14px ${FONT}`;
  g.fillText(`🔨 Hammer: ${ui.lab ? 'SHOT LAB' : match.hammer === 0 ? (ui.twoPlayer ? 'RUBY' : 'YOU') : (ui.twoPlayer ? 'SAPPHIRE' : 'CPU')} (${hammerTeam.label})`, 106, 75);
  // End-by-end table.
  const tx = 430; const tw = 62;
  g.font = `700 15px ${FONT}`;
  g.fillStyle = '#8fb8d4';
  for (let e = 0; e < ENDS; e++) g.fillText(String(e + 1), tx + e * tw + 22, 38);
  g.fillText('TOTAL', tx + ENDS * tw + 8, 38);
  TEAMS.forEach((team, t) => {
    const y = 60 + t * 24;
    const chip = g.createRadialGradient(tx - 55, y - 8, 2, tx - 52, y - 5, 10);
    chip.addColorStop(0, team.light);
    chip.addColorStop(1, team.dark);
    g.beginPath(); g.arc(tx - 52, y - 5, 9, 0, Math.PI * 2);
    g.fillStyle = chip; g.fill();
    g.fillStyle = '#eaf4fb';
    g.font = `700 16px ${FONT}`;
    g.fillText(ui.lab && t === 0 ? 'STARS' : t === 1 && match.opponent ? match.opponent.name.split(' ')[0].toUpperCase() : ui.twoPlayer ? team.label.toUpperCase() : team.name, tx - 38, y);
    g.font = `600 16px ${FONT}`;
    for (let e = 0; e < ENDS; e++) {
      const row = match.endScores[e];
      g.fillStyle = row && row[t] > 0 ? '#f6c453' : '#7fa6c0';
      g.fillText(row ? String(row[t]) : '·', tx + e * tw + 22, y);
    }
    g.fillStyle = '#ffffff';
    g.font = `800 20px ${FONT}`;
    g.fillText(String(match.scores[t]), tx + ENDS * tw + 26, y);
  });
  // Stones remaining this end, as glossy pips.
  TEAMS.forEach((team, t) => {
    const left = STONES_PER_END - match.thrown[t];
    for (let i = 0; i < STONES_PER_END; i++) {
      const px = 1010 + i * 30; const py = 40 + t * 30;
      if (i < left) {
        const pip = g.createRadialGradient(px - 3, py - 4, 2, px, py, 11);
        pip.addColorStop(0, team.light);
        pip.addColorStop(0.55, team.color);
        pip.addColorStop(1, team.dark);
        g.fillStyle = pip;
      } else {
        g.fillStyle = 'rgba(120,150,175,0.30)';
      }
      g.beginPath();
      g.arc(px, py, 10, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1; g.stroke();
    }
  });
  g.fillStyle = '#8fb8d4';
  g.font = `600 13px ${FONT}`;
  g.fillText('stones left', 1010, 24);
}

function drawBannerShell(g, accent, time) {
  g.fillStyle = 'rgba(6,16,28,0.72)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  // Falling snow over the dimmed rink.
  const rand = seeded(7);
  g.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    const x = (rand() * VIEW.width + Math.sin(time * 0.7 + i) * 14 + VIEW.width) % VIEW.width;
    const y = (rand() * VIEW.height + time * (16 + (i % 5) * 7)) % VIEW.height;
    g.beginPath();
    g.arc(x, y, 1 + (i % 3) * 0.7, 0, Math.PI * 2);
    g.fill();
  }
  const panel = g.createLinearGradient(0, 130, 0, 600);
  panel.addColorStop(0, 'rgba(18,48,76,0.97)');
  panel.addColorStop(1, 'rgba(9,26,44,0.97)');
  g.fillStyle = panel;
  roundRect(g, 270, 130, 740, 460, 24); g.fill();
  g.strokeStyle = accent; g.lineWidth = 3; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1;
  roundRect(g, 278, 138, 724, 444, 20); g.stroke();
}

function drawMiniStone(g, x, y, team, r) {
  const body = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 2, x, y, r + 2);
  body.addColorStop(0, '#f7f9fb');
  body.addColorStop(1, '#8795a3');
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = body; g.fill();
  g.strokeStyle = '#5d6b77'; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = team.color;
  roundRect(g, x - r * 0.6, y - r * 0.22, r * 1.2, r * 0.44, r * 0.22); g.fill();
}

function drawTitle(g, time) {
  drawBannerShell(g, '#57b6e8', time);
  g.textAlign = 'center';
  drawMiniStone(g, 326, 196, TEAMS[0], 19);
  drawMiniStone(g, 954, 196, TEAMS[1], 19);
  g.fillStyle = '#ffffff';
  g.font = `800 54px ${DISPLAY}`;
  g.fillText('GRANITE & FROST', VIEW.width / 2, 212);
  g.font = `600 19px ${FONT}`;
  g.fillStyle = '#9fd0f2';
  g.fillText('❄  C U R L I N G   C L U B  ❄', VIEW.width / 2, 244);
  g.font = `500 20px ${FONT}`;
  g.fillStyle = '#cfe6f5';
  const lines = [
    'A complete curling match: 4 ends, 6 stones each, hammer and all.',
    'Aim with the mouse. Hold SPACE to set the weight, release to throw.',
    'While it slides, hold again to SWEEP it farther and straighter.',
    'Closest stone to the button scores. Takeouts welcome.',
  ];
  lines.forEach((line, i) => g.fillText(line, VIEW.width / 2, 292 + i * 32));
  // Difficulty cards.
  const cards = [
    ['1', 'Club', 'a friendly skip'],
    ['2', 'Provincial', 'a real match'],
    ['3', 'Worlds', 'no mercy'],
  ];
  cards.forEach(([key, name, note], i) => {
    const x = 356 + i * 196;
    const lift = Math.sin(time * 2 + i * 1.3) * 2.5;
    g.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(g, x, 438 + lift, 176, 92, 14); g.fill();
    g.strokeStyle = 'rgba(140,190,225,0.55)'; g.lineWidth = 1.5; g.stroke();
    g.beginPath(); g.arc(x + 88, 466 + lift, 15, 0, Math.PI * 2);
    g.fillStyle = '#57b6e8'; g.fill();
    g.fillStyle = '#08263f';
    g.font = `800 17px ${FONT}`;
    g.fillText(key, x + 88, 472 + lift);
    g.fillStyle = '#ffffff';
    g.font = `700 19px ${FONT}`;
    g.fillText(name, x + 88, 502 + lift);
    g.fillStyle = '#9fc3dd';
    g.font = `500 14px ${FONT}`;
    g.fillText(note, x + 88, 522 + lift);
  });
  g.font = `600 16px ${FONT}`;
  g.fillStyle = '#b9d4e6';
  g.fillText('1/2/3 match · T tournament · K clubhouse · G daily · L lab · D duel', VIEW.width / 2, 560);
  g.font = `500 15px ${FONT}`;
  g.fillText('H tutorial · S statistics · C arena theme · I ice conditions · V replay last throw', VIEW.width / 2, 584);
  g.textAlign = 'left';
}

function drawTutorial(g, time) {
  drawBannerShell(g, '#57d977', time);
  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = `800 42px ${DISPLAY}`;
  g.fillText('HOW TO CURL IN 30 SECONDS', VIEW.width / 2, 196);
  g.textAlign = 'left';
  const steps = [
    ['Aim', 'Move the mouse — the dashed line predicts the curl.', 'Q / E flips in-turn / out-turn.'],
    ['Throw', 'Hold SPACE or click to charge the weight, release', 'to let the stone go. Draw weight stops in the house.'],
    ['Sweep', 'Hold again while it slides: sweeping melts the ice', 'so the stone runs farther and straighter.'],
    ['Score', 'Only the closest stone to the button counts — one', 'point per stone nearer than the CPU\'s best.'],
  ];
  steps.forEach(([title, a, b], i) => {
    const y = 248 + i * 76;
    g.beginPath(); g.arc(392, y - 8, 19, 0, Math.PI * 2);
    g.fillStyle = '#57d977'; g.fill();
    g.fillStyle = '#07301a';
    g.font = `800 19px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(String(i + 1), 392, y - 1);
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = `700 22px ${FONT}`;
    g.fillText(title, 432, y - 14);
    g.fillStyle = '#cfe6f5';
    g.font = `500 18px ${FONT}`;
    g.fillText(a, 432, y + 12);
    g.fillText(b, 432, y + 36);
  });
  g.textAlign = 'center';
  g.font = `600 16px ${FONT}`;
  g.fillStyle = '#b9d4e6';
  g.fillText('Guards block the way · takeouts clear it · the hammer throws last', VIEW.width / 2, 560);
  g.fillText('Press H or click to go back', VIEW.width / 2, 584);
  g.textAlign = 'left';
}

function drawResult(g, match, time, ui = {}) {
  drawBannerShell(g, '#f6c453', time);
  g.textAlign = 'center';
  const won = match.scores[0] > match.scores[1];
  g.font = `800 56px ${DISPLAY}`;
  g.fillStyle = won ? '#ffe9a8' : '#ffffff';
  g.fillText(ui.twoPlayer ? (won ? '🏆 RUBY WINS THE DUEL!' : '🏆 SAPPHIRE WINS THE DUEL!') : won ? '🏆 YOU WIN!' : 'CPU WINS', VIEW.width / 2, 232);
  drawMiniStone(g, 470, 320, TEAMS[0], 30);
  drawMiniStone(g, 810, 320, TEAMS[1], 30);
  g.font = `800 72px ${DISPLAY}`;
  g.fillStyle = '#ffffff';
  g.fillText(`${match.scores[0]} : ${match.scores[1]}`, VIEW.width / 2, 346);
  g.font = `600 19px ${FONT}`;
  g.fillStyle = '#cfe6f5';
  g.fillText('Ruby            Sapphire', VIEW.width / 2, 382);
  g.font = `500 20px ${FONT}`;
  g.fillText(match.message, VIEW.width / 2, 434);
  g.font = `600 17px ${FONT}`;
  g.fillStyle = '#b9d4e6';
  if (ui.resultNote) { g.fillStyle = '#ffe9a8'; g.font = `700 19px ${FONT}`; g.fillText(ui.resultNote, VIEW.width / 2, 472); }
  g.fillStyle = '#b9d4e6'; g.font = `600 17px ${FONT}`;
  g.fillText(ui.tournament ? 'Press SPACE to continue the tournament' : 'Press R or click for a rematch', VIEW.width / 2, 510);
  g.textAlign = 'left';
}


function drawBracket(g, tour, time) {
  drawBannerShell(g, '#f6c453', time);
  g.textAlign = 'center';
  g.fillStyle = '#ffe9a8';
  g.font = `800 44px ${DISPLAY}`;
  g.fillText('🏆 GRANITE & FROST TOURNAMENT', VIEW.width / 2, 196);
  g.font = `500 18px ${FONT}`;
  g.fillStyle = '#cfe6f5';
  g.fillText('Three skips stand between you and the trophy. Win to advance — lose and you go home.', VIEW.width / 2, 230);
  OPPONENTS.forEach((opp, i) => {
    const x = 330 + i * 10; const y = 262 + i * 92; const w = 620;
    const state = tour.results[i]; // 'won' | 'lost' | undefined
    const current = i === tour.round && !state;
    g.fillStyle = current ? 'rgba(246,196,83,0.16)' : 'rgba(255,255,255,0.06)';
    roundRect(g, x, y, w, 76, 14); g.fill();
    g.strokeStyle = current ? '#f6c453' : 'rgba(140,190,225,0.45)';
    g.lineWidth = current ? 2.5 : 1.2; g.stroke();
    drawMiniStone(g, x + 44, y + 38, TEAMS[1], 17);
    g.textAlign = 'left';
    g.fillStyle = '#8fb8d4'; g.font = `700 14px ${FONT}`;
    g.fillText(opp.round.toUpperCase(), x + 78, y + 26);
    g.fillStyle = '#ffffff'; g.font = `800 23px ${FONT}`;
    g.fillText(opp.name, x + 78, y + 50);
    g.fillStyle = '#9fc3dd'; g.font = `italic 500 14px ${FONT}`;
    g.fillText(`“${opp.taunt}”`, x + 78, y + 69);
    g.textAlign = 'right';
    g.font = `800 20px ${FONT}`;
    if (state === 'won') { g.fillStyle = '#57d977'; g.fillText('✓ WON', x + w - 22, y + 46); }
    else if (state === 'lost') { g.fillStyle = '#e5484d'; g.fillText('✗ OUT', x + w - 22, y + 46); }
    else if (current) { g.fillStyle = '#f6c453'; g.fillText('▶ NEXT', x + w - 22, y + 46); }
    else { g.fillStyle = '#7fa6c0'; g.fillText('· · ·', x + w - 22, y + 46); }
    g.textAlign = 'left';
    if (i < OPPONENTS.length - 1) {
      g.strokeStyle = 'rgba(246,196,83,0.6)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x + 44, y + 76); g.lineTo(x + 44, y + 92); g.stroke();
    }
  });
  g.textAlign = 'center';
  g.font = `700 18px ${FONT}`; g.fillStyle = '#ffe9a8';
  g.fillText(tour.champion ? '👑 CHAMPION OF THE SHEET! Press SPACE for the trophy screen'
    : tour.eliminated ? 'Knocked out. Press SPACE to return to the clubhouse'
    : `Press SPACE to play the ${OPPONENTS[tour.round].round.toLowerCase()}`, VIEW.width / 2, 566);
  g.textAlign = 'left';
}

function drawStats(g, lines, time) {
  drawBannerShell(g, '#57d977', time);
  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = `800 42px ${DISPLAY}`;
  g.fillText('📊 YOUR CURLING RECORD', VIEW.width / 2, 192);
  g.textAlign = 'left';
  lines.forEach(([label, value], i) => {
    const col = i % 2; const row = Math.floor(i / 2);
    const x = 330 + col * 330; const y = 248 + row * 52;
    g.fillStyle = '#9fc3dd'; g.font = `500 15px ${FONT}`;
    g.fillText(label, x, y);
    g.fillStyle = '#ffffff'; g.font = `800 24px ${FONT}`;
    g.fillText(value, x, y + 30);
  });
  g.textAlign = 'center';
  g.font = `600 16px ${FONT}`; g.fillStyle = '#b9d4e6';
  g.fillText('Saved on this device · press S or click to go back', VIEW.width / 2, 584);
  g.textAlign = 'left';
}

function drawReplayBanner(g, replay) {
  g.fillStyle = 'rgba(6,16,28,0.88)';
  roundRect(g, 340, 104, 600, 58, 14); g.fill();
  g.strokeStyle = '#e5484d'; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.arc(378, 133, 9, 0, Math.PI * 2);
  g.fillStyle = '#e5484d'; g.fill();
  g.fillStyle = '#ffffff'; g.font = `800 21px ${FONT}`;
  g.fillText(`REPLAY — ${replay.label}`, 398, 141);
  g.fillStyle = '#274b66';
  roundRect(g, 356, 150, 568, 6, 3); g.fill();
  g.fillStyle = '#e5484d';
  roundRect(g, 356, 150, Math.max(6, 568 * replay.progress), 6, 3); g.fill();
  g.fillStyle = '#b9d4e6'; g.font = `600 14px ${FONT}`;
  g.textAlign = 'right';
  g.fillText('slow motion · click to skip', 924, 141);
  g.textAlign = 'left';
}

function drawLabBanner(g, lab, time) {
  const pulse = 0.75 + Math.sin(time * 3) * 0.25;
  g.fillStyle = 'rgba(8,22,36,0.92)';
  roundRect(g, 240, 100, 800, lab.result ? 118 : 92, 16); g.fill();
  g.strokeStyle = `rgba(87,217,119,${pulse})`; g.lineWidth = 2; g.stroke();
  g.textAlign = 'center';
  g.fillStyle = '#57d977'; g.font = `800 15px ${FONT}`;
  g.fillText(lab.daily ? `📅 DAILY CHALLENGE · ATTEMPT ${lab.attempt}/3 · BEST TODAY ${lab.stars[0]}★` : `🎯 SHOT LAB · CHALLENGE ${lab.idx + 1} OF ${lab.total} · ${lab.stars.reduce((a, b) => a + b, 0)}★ EARNED`, VIEW.width / 2, 126);
  g.fillStyle = '#ffffff'; g.font = `800 26px ${DISPLAY}`;
  g.fillText(lab.challenge.name, VIEW.width / 2, 156);
  g.fillStyle = '#cfe6f5'; g.font = `500 17px ${FONT}`;
  g.fillText(lab.challenge.goal, VIEW.width / 2, 180);
  if (lab.result) {
    g.fillStyle = '#ffe9a8'; g.font = `700 17px ${FONT}`;
    g.fillText(lab.daily ? (lab.attempt < 3 ? 'Click / SPACE for the next attempt' : 'Click / SPACE for the clubhouse') : lab.idx + 1 < lab.total ? 'Click / SPACE for the next challenge · R to retry for more stars' : 'Click / SPACE to finish the Lab · R to retry', VIEW.width / 2, 206);
  }
  g.textAlign = 'left';
}


function drawCareer(g, career, time) {
  drawBannerShell(g, '#f6c453', time);
  g.textAlign = 'center';
  g.fillStyle = '#ffe9a8';
  g.font = `800 40px ${DISPLAY}`;
  g.fillText('🏠 THE CLUBHOUSE', VIEW.width / 2, 188);
  g.font = `600 16px ${FONT}`;
  g.fillStyle = '#cfe6f5';
  const seasonLine = career.season
    ? (career.season.next
      ? `Season fixture ${career.season.played + 1} of ${career.season.total}: you vs ${career.season.next}`
      : 'Season complete — SPACE starts a new season')
    : 'No season yet — SPACE kicks off a six-fixture league';
  g.fillText(`${seasonLine} · 📅 ${career.daily.name.replace('Daily · ', 'Daily: ')}${career.daily.best === null ? '' : ` · best today ${career.daily.best}★`} · streak ${career.daily.streak}🔥 · Lab best ${career.labBest}/15★`, VIEW.width / 2, 216);
  // Season table, left.
  g.textAlign = 'left';
  g.fillStyle = '#f6c453'; g.font = `800 17px ${FONT}`;
  g.fillText('SEASON LEAGUE', 316, 248);
  g.fillStyle = '#8fb8d4'; g.font = `700 13px ${FONT}`;
  g.fillText('#  CLUB', 316, 270);
  g.textAlign = 'right';
  g.fillText('P  W-L  PF:PA  PTS', 640, 270);
  g.textAlign = 'left';
  career.table.forEach((row, i) => {
    const y = 294 + i * 27;
    if (row.you) {
      g.fillStyle = 'rgba(246,196,83,0.18)';
      roundRect(g, 308, y - 19, 340, 25, 8); g.fill();
    }
    g.fillStyle = row.you ? '#ffe9a8' : '#eaf4fb';
    g.font = `${row.you ? '800' : '600'} 15px ${FONT}`;
    g.fillText(`${i + 1}. ${row.name}`, 316, y);
    g.textAlign = 'right';
    g.fillText(`${row.p}  ${row.w}-${row.l}  ${row.pf}:${row.pa}  ${row.pts}`, 640, y);
    g.textAlign = 'left';
  });
  // Unlocks, right.
  g.fillStyle = '#57d977'; g.font = `800 17px ${FONT}`;
  g.fillText(`UNLOCKS ${career.unlocked}/${career.achievements.length}`, 676, 248);
  career.achievements.forEach((a, i) => {
    const col = i % 2; const rowI = Math.floor(i / 2);
    const x = 676 + col * 150; const y = 276 + rowI * 42;
    g.globalAlpha = a.earned ? 1 : 0.38;
    g.font = `20px ${FONT}`;
    g.fillText(a.earned ? a.icon : '🔒', x, y);
    g.fillStyle = a.earned ? '#ffffff' : '#9fc3dd';
    g.font = `700 12.5px ${FONT}`;
    const words = a.name.split(' ');
    g.fillText(words.slice(0, 2).join(' '), x + 30, y - 2);
    if (words.length > 2) g.fillText(words.slice(2).join(' '), x + 30, y + 13);
    g.globalAlpha = 1;
  });
  // Local leaderboard, bottom.
  g.fillStyle = '#57b6e8'; g.font = `800 17px ${FONT}`;
  g.fillText('🏅 YOUR BEST RESULTS (THIS DEVICE)', 316, 512);
  g.font = `600 15px ${FONT}`;
  if (!career.board.length) {
    g.fillStyle = '#9fc3dd';
    g.fillText('No matches recorded yet — win one and it lands here.', 316, 538);
  } else {
    career.board.slice(0, 4).forEach((b, i) => {
      const x = 316 + (i % 2) * 330; const y = 538 + Math.floor(i / 2) * 26;
      g.fillStyle = '#eaf4fb';
      g.fillText(`${i + 1}. ${b.mode} ${b.pf}:${b.pa}  (${b.date})`, x, y);
    });
  }
  g.textAlign = 'center';
  g.font = `700 16px ${FONT}`; g.fillStyle = '#ffe9a8';
  g.fillText('SPACE / click: play next fixture · G: Daily Challenge · K: back', VIEW.width / 2, 584);
  g.textAlign = 'left';
}

function drawToast(g, text, time) {
  g.font = `800 18px ${FONT}`;
  const w = Math.min(980, g.measureText(text).width + 70);
  const bob = Math.sin(time * 6) * 2;
  g.fillStyle = 'rgba(8,34,22,0.94)';
  roundRect(g, VIEW.width / 2 - w / 2, 96 + bob, w, 46, 23); g.fill();
  g.strokeStyle = '#57d977'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#d9ffe6';
  g.font = `800 18px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(text, VIEW.width / 2, 125 + bob);
  g.textAlign = 'left';
}

export function drawGame(g, match, ui) {
  THEME = THEMES[ui.theme || 0] || THEMES[0];
  const time = ui.time || 0;
  g.save();
  if (ui.shake > 0.2) {
    g.translate((Math.random() - 0.5) * ui.shake, (Math.random() - 0.5) * ui.shake);
  }
  drawSheet(g, time);
  drawBrushMarks(g, match.brushMarks);
  const shown = ui.replay ? ui.replay.stones : match.stones;
  const shot = shotStone(shown);
  shown.forEach((s, i) => drawStone(g, s, s === shot, !ui.replay && s === match.current, time, i));
  drawAim(g, match, ui.aim, time);
  if (ui.sweeping && ui.brush) drawSweepers(g, ui.brush, time);
  drawParticles(g, ui.particles);
  g.restore();
  drawScoreboard(g, match, ui);
  if (match.message && ui.screen === 'play' && !ui.replay) {
    g.font = `700 22px ${FONT}`;
    const w = g.measureText(match.message).width + 48;
    const cx = ui.aim ? 880 : VIEW.width / 2; // keep clear of the weight meter
    g.fillStyle = 'rgba(8,22,36,0.88)';
    roundRect(g, cx - w / 2, 626, w, 44, 12); g.fill();
    g.strokeStyle = 'rgba(246,196,83,0.55)'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = '#ffe9a8';
    g.textAlign = 'center';
    g.fillText(match.message, cx, 655);
    g.textAlign = 'left';
  }
  g.fillStyle = 'rgba(185,212,230,0.9)';
  g.font = `600 15px ${FONT}`;
  g.fillText(`Mouse aim · hold SPACE/click weight, release throw · hold SWEEP · Q/E curl · K clubhouse · G daily · L lab · D duel · I ${ui.ice ? ui.ice.name.toLowerCase() : 'ice'} · V replay · T tournament · S stats · C theme · H help · M ${ui.muted ? 'off' : 'on'}`, 70, 706);
  if (ui.toast) drawToast(g, ui.toast, time);
  if (ui.replay) drawReplayBanner(g, ui.replay);
  if (ui.lab && ui.screen === 'play') drawLabBanner(g, ui.lab, time);
  if (ui.screen === 'title') drawTitle(g, time);
  else if (ui.screen === 'bracket' && ui.tournament) drawBracket(g, ui.tournament, time);
  else if (ui.screen === 'stats' && ui.statLines) drawStats(g, ui.statLines, time);
  else if (ui.screen === 'career' && ui.career) drawCareer(g, ui.career, time);
  else if (ui.screen === 'help') drawTutorial(g, time);
  else if (ui.screen === 'over') drawResult(g, match, time, ui);
  else if (ui.paused) {
    drawBannerShell(g, '#57b6e8', time);
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.font = `800 48px ${DISPLAY}`;
    g.fillText('PAUSED', VIEW.width / 2, 348);
    g.font = `500 20px ${FONT}`;
    g.fillStyle = '#cfe6f5';
    g.fillText('Press P to keep curling', VIEW.width / 2, 392);
    g.textAlign = 'left';
  }
}
