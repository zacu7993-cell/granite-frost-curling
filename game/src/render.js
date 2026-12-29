// All drawing: the sheet from above, house rings, stones with handles,
// brush trails, aim line with predicted curl, and the scoreboard HUD.
import { BACK_LINE_X, ENDS, HACK, HOG_LINE_X, HOUSE, SHEET, STONE_RADIUS, STONES_PER_END, TEAMS, VIEW, weightName } from './config.js';
import { shotStone } from './physics.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawSheet(g, time) {
  const grad = g.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  grad.addColorStop(0, '#dceef7');
  grad.addColorStop(0.5, '#eef7fb');
  grad.addColorStop(1, '#d4e8f2');
  g.fillStyle = '#0b1622';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  // Boards and advertising hoardings around the sheet.
  g.fillStyle = '#12314d';
  roundRect(g, SHEET.left - 26, SHEET.top - 26, SHEET.right - SHEET.left + 52, SHEET.bottom - SHEET.top + 52, 26);
  g.fill();
  g.fillStyle = grad;
  roundRect(g, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  g.fill();
  // Pebbled ice speckle (deterministic so screenshots are stable).
  g.fillStyle = 'rgba(140,180,205,0.35)';
  let seed = 42;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 420; i++) {
    g.fillRect(SHEET.left + rand() * (SHEET.right - SHEET.left), SHEET.top + rand() * (SHEET.bottom - SHEET.top), 2, 2);
  }
  // Centre line, hog line, back line, tee line.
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
  // The house: 12-foot, 8-foot, 4-foot rings and the button.
  const ringColors = ['#2b6cb0', '#ffffff', '#c53030', '#ffffff'];
  HOUSE.rings.forEach((r, i) => {
    g.beginPath();
    g.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    g.fillStyle = ringColors[i];
    g.fill();
    g.strokeStyle = 'rgba(20,50,80,0.35)';
    g.lineWidth = 1.5;
    g.stroke();
  });
  g.beginPath(); g.arc(HOUSE.x, HOUSE.y, 4, 0, Math.PI * 2); g.fillStyle = '#c53030'; g.fill();
  // Hack.
  g.fillStyle = '#33475b';
  roundRect(g, HACK.x - 26, HACK.y - 30, 12, 60, 5); g.fill();
  g.fillStyle = 'rgba(30,70,105,0.75)';
  g.fillText('HACK', HACK.x - 22, HACK.y + 58);
  // Hoarding text.
  g.fillStyle = 'rgba(190,220,240,0.8)';
  g.font = `700 17px ${FONT}`;
  g.fillText('GRANITE & FROST CURLING CLUB', SHEET.left + 6, SHEET.top - 34 + 26);
  g.textAlign = 'right';
  g.fillText('EST. 2026 · SHEET 1', SHEET.right - 6, SHEET.top - 8);
  g.textAlign = 'left';
  void time;
}

function drawStone(g, s, isShot, isCurrent) {
  if (s.out) return;
  const team = TEAMS[s.team];
  // Trail the stone carved through the frost.
  if (s.trail.length > 1) {
    g.beginPath();
    g.moveTo(s.trail[0].x, s.trail[0].y);
    for (const p of s.trail) g.lineTo(p.x, p.y);
    g.strokeStyle = 'rgba(120,165,195,0.45)';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.stroke();
  }
  g.beginPath();
  g.ellipse(s.x + 3, s.y + 5, STONE_RADIUS, STONE_RADIUS * 0.92, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(30,60,90,0.30)';
  g.fill();
  const body = g.createRadialGradient(s.x - 5, s.y - 6, 3, s.x, s.y, STONE_RADIUS + 2);
  body.addColorStop(0, '#f4f6f8');
  body.addColorStop(0.65, '#c9d2da');
  body.addColorStop(1, '#8d9aa6');
  g.beginPath(); g.arc(s.x, s.y, STONE_RADIUS, 0, Math.PI * 2);
  g.fillStyle = body; g.fill();
  g.strokeStyle = '#5d6b77'; g.lineWidth = 1.5; g.stroke();
  // Running band and coloured handle, rotating with the stone's spin.
  g.beginPath(); g.arc(s.x, s.y, STONE_RADIUS - 4.5, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(90,105,120,0.6)'; g.lineWidth = 2; g.stroke();
  g.save();
  g.translate(s.x, s.y);
  g.rotate(s.angle);
  g.fillStyle = team.color;
  roundRect(g, -9, -3.4, 18, 6.8, 3.4); g.fill();
  g.fillStyle = team.light;
  roundRect(g, -9, -3.4, 18, 2.6, 1.3); g.fill();
  g.beginPath(); g.arc(0, 0, 3.2, 0, Math.PI * 2);
  g.fillStyle = team.dark; g.fill();
  g.restore();
  if (isShot) {
    g.beginPath(); g.arc(s.x, s.y, STONE_RADIUS + 6, 0, Math.PI * 2);
    g.strokeStyle = '#f6c453'; g.lineWidth = 3;
    g.setLineDash([6, 5]); g.stroke(); g.setLineDash([]);
  }
  if (isCurrent) {
    g.beginPath(); g.arc(s.x, s.y, STONE_RADIUS + 5, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.stroke();
  }
}

function drawBrushMarks(g, marks) {
  for (const m of marks) {
    g.beginPath();
    g.ellipse(m.x, m.y, 26, 11, 0.5, 0, Math.PI * 2);
    g.fillStyle = `rgba(255,255,255,${0.5 * m.life})`;
    g.fill();
  }
}

function drawAim(g, match, aim) {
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
  g.strokeStyle = 'rgba(215,38,61,0.75)';
  g.lineWidth = 3;
  g.setLineDash([9, 8]); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.arc(x, y, STONE_RADIUS, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(215,38,61,0.9)'; g.lineWidth = 2.5; g.stroke();
  // Broom target where the skip holds the brush.
  const bx = HACK.x + Math.cos(angle) * 880;
  const by = HACK.y + Math.sin(angle) * 880;
  g.strokeStyle = '#8a5a2b'; g.lineWidth = 5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(bx, by - 26); g.lineTo(bx, by + 8); g.stroke();
  g.fillStyle = '#e0a458';
  roundRect(g, bx - 15, by + 6, 30, 12, 4); g.fill();
  // Weight meter.
  const speed = 150 + power * 330;
  g.fillStyle = 'rgba(8,22,36,0.78)';
  roundRect(g, 70, 636, 420, 52, 12); g.fill();
  g.fillStyle = '#274b66';
  roundRect(g, 88, 656, 300, 14, 7); g.fill();
  const zone = g.createLinearGradient(88, 0, 388, 0);
  zone.addColorStop(0, '#57b6e8'); zone.addColorStop(0.45, '#57d977');
  zone.addColorStop(0.72, '#f6c453'); zone.addColorStop(1, '#e5484d');
  g.fillStyle = zone;
  roundRect(g, 88, 656, 300 * power, 14, 7); g.fill();
  g.fillStyle = '#eaf4fb';
  g.font = `700 17px ${FONT}`;
  g.fillText(weightName(speed), 400, 670);
  g.font = `600 14px ${FONT}`;
  g.fillStyle = '#b9d4e6';
  g.fillText(curl > 0 ? 'In-turn ↷ (Q/E to flip)' : 'Out-turn ↶ (Q/E to flip)', 88, 650);
}

function drawScoreboard(g, match) {
  g.fillStyle = 'rgba(8,22,36,0.88)';
  roundRect(g, 70, 14, 1140, 76, 14); g.fill();
  g.strokeStyle = 'rgba(140,190,225,0.4)'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = '#eaf4fb';
  g.font = `800 26px ${FONT}`;
  g.fillText(`END ${Math.min(match.end, ENDS)}${match.end > ENDS ? ' (extra)' : ''} / ${ENDS}`, 94, 48);
  g.font = `600 16px ${FONT}`;
  g.fillStyle = '#b9d4e6';
  const hammerTeam = TEAMS[match.hammer];
  g.fillText(`🔨 Hammer: ${match.hammer === 0 ? 'YOU' : 'CPU'} (${hammerTeam.label})`, 94, 76);
  // End-by-end table.
  const tx = 430; const tw = 62;
  g.font = `700 15px ${FONT}`;
  g.fillStyle = '#8fb8d4';
  for (let e = 0; e < ENDS; e++) g.fillText(String(e + 1), tx + e * tw + 22, 38);
  g.fillText('TOTAL', tx + ENDS * tw + 8, 38);
  TEAMS.forEach((team, t) => {
    const y = 60 + t * 24;
    g.beginPath(); g.arc(tx - 52, y - 5, 9, 0, Math.PI * 2);
    g.fillStyle = team.color; g.fill();
    g.fillStyle = '#eaf4fb';
    g.font = `700 16px ${FONT}`;
    g.fillText(team.name, tx - 38, y);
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
  // Stones remaining this end, as pips.
  TEAMS.forEach((team, t) => {
    const left = STONES_PER_END - match.thrown[t];
    for (let i = 0; i < STONES_PER_END; i++) {
      g.beginPath();
      g.arc(1010 + i * 30, 40 + t * 30, 10, 0, Math.PI * 2);
      g.fillStyle = i < left ? team.color : 'rgba(120,150,175,0.35)';
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1; g.stroke();
    }
  });
  g.fillStyle = '#8fb8d4';
  g.font = `600 13px ${FONT}`;
  g.fillText('stones left', 1010, 24);
}

function drawBanner(g, title, lines, accent) {
  g.fillStyle = 'rgba(6,16,28,0.72)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.fillStyle = 'rgba(10,28,45,0.95)';
  roundRect(g, 290, 150, 700, 420, 22); g.fill();
  g.strokeStyle = accent; g.lineWidth = 3; g.stroke();
  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = `800 54px ${FONT}`;
  g.fillText(title, VIEW.width / 2, 238);
  g.font = `500 21px ${FONT}`;
  g.fillStyle = '#cfe6f5';
  lines.forEach((line, i) => g.fillText(line, VIEW.width / 2, 296 + i * 34));
  g.textAlign = 'left';
}

export function drawGame(g, match, ui) {
  drawSheet(g, ui.time);
  drawBrushMarks(g, match.brushMarks);
  const shot = shotStone(match.stones);
  for (const s of match.stones) drawStone(g, s, s === shot, s === match.current);
  drawAim(g, match, ui.aim);
  // Sweeper brush beside the moving stone while sweeping.
  if (ui.sweeping && ui.brush) {
    g.save();
    g.translate(ui.brush.x, ui.brush.y);
    g.rotate(Math.sin(ui.time * 26) * 0.5);
    g.strokeStyle = '#8a5a2b'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, -52); g.lineTo(0, 6); g.stroke();
    g.fillStyle = '#e0a458';
    roundRect(g, -24, 4, 48, 16, 6); g.fill();
    g.restore();
  }
  drawScoreboard(g, match);
  // Message strip.
  if (match.message) {
    g.font = `700 22px ${FONT}`;
    const w = g.measureText(match.message).width + 48;
    g.fillStyle = 'rgba(8,22,36,0.85)';
    roundRect(g, (VIEW.width - w) / 2, 626, w, 44, 12); g.fill();
    g.fillStyle = '#ffe9a8';
    g.textAlign = 'center';
    g.fillText(match.message, VIEW.width / 2, 655);
    g.textAlign = 'left';
  }
  g.fillStyle = 'rgba(185,212,230,0.9)';
  g.font = `600 15px ${FONT}`;
  g.fillText('Mouse aim · hold SPACE/click for weight, release to throw · hold again to SWEEP · Q/E curl · R restart', 70, 706);
  if (ui.screen === 'title') {
    drawBanner(g, 'GRANITE & FROST', [
      'A complete curling match: 4 ends, 6 stones each, hammer and all.',
      'Aim with the mouse. Hold SPACE to set the weight, release to throw.',
      'Q / E flips the curl. While it slides, hold to SWEEP —',
      'sweeping makes the stone run farther and straighter.',
      'Closest stone to the button scores. Takeouts welcome.',
      '',
      'Press 1 Club · 2 Provincial · 3 Worlds, or click to start',
    ], '#57b6e8');
  } else if (ui.screen === 'over') {
    drawBanner(g, match.scores[0] > match.scores[1] ? '🏆 YOU WIN!' : 'CPU WINS', [
      match.message,
      `Final score — Ruby ${match.scores[0]} : ${match.scores[1]} Sapphire`,
      '',
      'Press R or click for a rematch',
    ], '#f6c453');
  } else if (ui.paused) {
    drawBanner(g, 'PAUSED', ['Press P to keep curling'], '#57b6e8');
  }
}
