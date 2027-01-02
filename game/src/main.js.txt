// Granite & Frost: game loop, mouse/keyboard/touch input, CPU turns.
// Aim with the mouse, hold to charge the weight, release to throw, then
// hold again to sweep your stone home.
import { HACK, HOUSE, OPPONENTS, THEMES, VIEW } from './config.js';
import { currentIce, distanceToButton, setIce } from './physics.js';
import { CHALLENGES, challengeStones, gradeChallenge, starLine } from './lab.js';
import { recordEnd, recordMatch, recordThrow, statLines, stats } from './stats.js';
import { careerView, checkUnlocks, dailyChallenge, nextFixture, recordBoard, recordDaily, recordLabRun, recordSeasonResult, startSeason } from './career.js';
import { ReplayRecorder } from './replay.js';
import { Match } from './match.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import { chime, clack, crowd, fanfare, isMuted, setSlideLevel, toggleMute, unlockAudio, whoosh } from './audio.js';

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
let theme = 0;
let tournament = null; // { round, results: [], champion, eliminated }
let statsReturn = 'title';
const recorder = new ReplayRecorder();
let lastReplay = null;
let replayT = -1; // >=0 while the slow-motion replay plays
let throwInfo = null; // { team, swept, oppOutBefore, label }
let prevPhase = 'aim';
let recordedEnds = 0;
let matchRecorded = false;
let twoPlayer = false; // D: hotseat duel, Ruby vs Sapphire on one keyboard
let iceIndex = 0;
let lab = null; // { idx, stars: [], result, custom?, daily?, attempt? }
let careerReturn = 'title';
let seasonMatch = false;
let seasonNote = null;
let toast = null; // { text, until } unlock announcements

function toastUnlocks() {
  const fresh = checkUnlocks(stats);
  if (fresh.length) {
    toast = { text: `${fresh[0].icon} UNLOCKED: ${fresh[0].name} — ${fresh[0].note}`, until: performance.now() + 4200 };
    fanfare();
  }
}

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

function startMatch(difficulty, opponent = null) {
  if (!opponent) lab = null;
  seasonMatch = false;
  seasonNote = null;
  match = new Match(difficulty, Math.random, opponent);
  screen = 'play';
  cpuTimer = 0;
  announced = match.message;
  recordedEnds = 0;
  matchRecorded = false;
  lastReplay = null;
  replayT = -1;
  if (opponent) match.message = `${opponent.round}: you vs ${opponent.name}. “${opponent.taunt}”`;
}

function startTournament() {
  tournament = { round: 0, results: [], champion: false, eliminated: false };
  screen = 'bracket';
}

function startDuel() {
  twoPlayer = true;
  tournament = null;
  lab = null;
  startMatch(1);
  match.message = 'Duel! Ruby throws first — Sapphire, you are next. Same mouse, no mercy.';
}

function startLab(idx = 0, stars = []) {
  twoPlayer = false;
  tournament = null;
  lab = { idx, stars, result: null, custom: null, daily: false, attempt: 1 };
  match = new Match(1);
  match.stones = challengeStones(CHALLENGES[idx]);
  match.thrown = [0, 6];
  match.turn = 0;
  match.current = null;
  match.phase = 'aim';
  match.scores = [stars.reduce((a, b) => a + b, 0), 0];
  match.endScores = [];
  match.message = `${CHALLENGES[idx].name} — ${CHALLENGES[idx].goal}`;
  screen = 'play';
  recordedEnds = 0;
  matchRecorded = true; // lab throws never touch career match stats
  lastReplay = null;
  replayT = -1;
}

function labContinue() {
  if (!lab || !lab.result) return;
  if (lab.daily) {
    if (lab.attempt < 3) return startDaily(lab.attempt + 1);
    lab = null; screen = 'career'; return;
  }
  if (lab.idx + 1 < CHALLENGES.length) startLab(lab.idx + 1, lab.stars);
  else {
    recordLabRun(lab.stars.reduce((a, b) => a + b, 0));
    toastUnlocks();
    lab = null; screen = 'title';
  }
}

function startDaily(attempt = 1) {
  twoPlayer = false;
  tournament = null;
  const daily = dailyChallenge();
  lab = { idx: 0, stars: [daily.best ?? 0], result: null, custom: daily.challenge, daily: true, attempt };
  match = new Match(1);
  match.stones = challengeStones(daily.challenge);
  match.thrown = [0, 6];
  match.turn = 0;
  match.current = null;
  match.phase = 'aim';
  match.scores = [daily.best ?? 0, 0];
  match.endScores = [];
  match.message = `${daily.challenge.name} (attempt ${attempt}/3) — ${daily.challenge.goal}`;
  screen = 'play';
  recordedEnds = 0;
  matchRecorded = true;
  lastReplay = null;
  replayT = -1;
}

function playSeasonFixture() {
  let club = nextFixture();
  if (!club) { startSeason(); club = nextFixture(); }
  twoPlayer = false;
  tournament = null;
  lab = null;
  theme = careerView().season.played % THEMES.length;
  startMatch(club.difficulty, { ...club, round: `Season · fixture ${careerView().season.played + 1} of 6` });
  seasonMatch = true;
}

function playTournamentRound() {
  const opp = OPPONENTS[tournament.round];
  theme = tournament.round; // each round is played in a different arena
  startMatch(opp.difficulty, opp);
}

function beginThrow(label, team) {
  throwInfo = {
    team, swept: false, label,
    oppOutBefore: match.stones.filter((st) => st.team !== team && st.out).length,
  };
  recorder.start(label, team, match.stones);
}

function settleThrow() {
  const replay = recorder.stop(match.stones);
  if (replay) lastReplay = replay;
  if (!throwInfo) return;
  const stone = match.stones[match.stones.length - 1];
  if (throwInfo.team === 0 && stone) {
    const dist = distanceToButton(stone);
    recordThrow({
      inHouse: dist <= HOUSE.rings[0] + 15,
      tookOut: match.stones.filter((st) => st.team === 1 && st.out).length > throwInfo.oppOutBefore,
      guard: !stone.out && stone.x > HOUSE.x - 330 && stone.x < HOUSE.x - 120,
      swept: throwInfo.swept,
      distance: dist,
    });
    crowd(dist <= HOUSE.rings[0] + 15);
    toastUnlocks();
  }
  if (lab && throwInfo.team === 0 && stone) {
    lab.result = gradeChallenge(lab.custom || CHALLENGES[lab.idx], stone, match.stones);
    if (lab.daily) {
      const rec = recordDaily(lab.result.stars);
      lab.stars = [rec.best];
      match.scores = [rec.best, 0];
      toastUnlocks();
    } else {
      lab.stars[lab.idx] = lab.result.stars;
      match.scores = [lab.stars.reduce((a, b) => a + b, 0), 0];
    }
    match.message = `${starLine(lab.result.stars)} ${lab.result.text}`;
    crowd(lab.result.stars >= 2);
    if (lab.result.stars >= 2) chime(true);
  }
  throwInfo = null;
}

function humanTurn() {
  return match.turn === 0 || twoPlayer;
}

function playerThrow() {
  const speed = 150 + power * 330;
  whoosh(power);
  beginThrow(twoPlayer ? `${match.turn === 0 ? 'Ruby' : 'Sapphire'} throw` : 'your throw', match.turn);
  match.throwCurrent(aimAngle, speed, curl);
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event);
  aimAngle = Math.max(-0.16, Math.min(0.16, Math.atan2(p.y - HACK.y, Math.max(60, p.x - HACK.x))));
});
canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
  if (replayT >= 0) { replayT = -1; return; }
  if (screen === 'help') { screen = helpReturn; return; }
  if (screen === 'stats') { screen = statsReturn; return; }
  if (screen === 'career') return playSeasonFixture();
  if (lab && lab.result) return labContinue();
  if (screen === 'bracket') return bracketContinue();
  if (screen === 'title') return startMatch(1);
  if (screen === 'over') return overContinue();
  holding = true;
  if (match.phase === 'aim' && humanTurn() && !charging) {
    charging = true;
    chargeStart = performance.now();
  }
  event.preventDefault();
});
addEventListener('pointerup', () => {
  if (charging && screen === 'play' && match.phase === 'aim' && humanTurn()) playerThrow();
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
  if (key === 'c') { theme = (theme + 1) % THEMES.length; return; }
  if (key === 's') {
    if (screen === 'stats') screen = statsReturn;
    else { statsReturn = screen; screen = 'stats'; }
    return;
  }
  if (key === 'k') {
    if (screen === 'career') screen = careerReturn;
    else { careerReturn = screen === 'play' ? 'title' : screen; screen = 'career'; }
    return;
  }
  if (key === 'g' && (screen === 'title' || screen === 'over' || screen === 'career')) return startDaily();
  if (screen === 'career' && (key === ' ' || key === 'enter')) return playSeasonFixture();
  if (key === 't' && (screen === 'title' || screen === 'over')) { twoPlayer = false; return startTournament(); }
  if (key === 'l' && (screen === 'title' || screen === 'over')) return startLab();
  if (key === 'd' && (screen === 'title' || screen === 'over')) return startDuel();
  if (key === 'i') {
    iceIndex = (iceIndex + 1) % 4;
    const cond = setIce(iceIndex);
    match.message = `🧊 ${cond.name} — ${cond.note}.`;
    return;
  }
  if (lab && lab.result && (key === ' ' || key === 'enter')) return labContinue();
  if (lab && key === 'r') return lab.daily ? startDaily(lab.attempt) : startLab(lab.idx, lab.stars);
  if (key === 'v' && lastReplay && replayT < 0 && screen === 'play') { replayT = 0; return; }
  if (replayT >= 0) { replayT = -1; return; }
  if (screen === 'help' || screen === 'stats' || screen === 'career') return;
  if (screen === 'bracket' && (key === ' ' || key === 'enter')) return bracketContinue();
  if (key === 'r') return twoPlayer ? startDuel() : startMatch(match.difficulty);
  if (key === 'p') paused = !paused;
  if (key === 'q' || key === 'e' || key === 'a' || key === 'd') curl = -curl;
  if (key === 'arrowup') aimAngle = Math.max(-0.16, aimAngle - 0.004);
  if (key === 'arrowdown') aimAngle = Math.min(0.16, aimAngle + 0.004);
  if (key === ' ' && !event.repeat) {
    holding = true;
    if (screen === 'title') startMatch(1);
    else if (screen === 'bracket') bracketContinue();
    else if (screen === 'over') overContinue();
    else if (match.phase === 'aim' && humanTurn() && !charging) {
      charging = true;
      chargeStart = performance.now();
    }
    event.preventDefault();
  }
});
addEventListener('keyup', (event) => {
  if (event.key === ' ') {
    if (charging && screen === 'play' && match.phase === 'aim' && humanTurn()) playerThrow();
    charging = false;
    holding = false;
  }
});

function bracketContinue() {
  if (!tournament) { screen = 'title'; return; }
  if (tournament.champion || tournament.eliminated) { tournament = null; screen = 'title'; return; }
  playTournamentRound();
}

function overContinue() {
  if (seasonMatch) { seasonMatch = false; screen = 'career'; return; }
  if (tournament && !tournament.champion && !tournament.eliminated) { screen = 'bracket'; return; }
  if (tournament) { screen = 'bracket'; return; }
  startMatch(match.difficulty);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (params.has('shot')) return; // staged scene drawn once below
  if (replayT >= 0 && lastReplay) {
    replayT += dt * 0.45; // slow motion
    if (replayT >= lastReplay.duration) replayT = -1;
  }
  if (!paused && screen === 'play' && replayT < 0) {
    if (charging) power = Math.min(1, (now - chargeStart) / 1400);
    // CPU takes its turn after a beat, calling its shot.
    if (match.phase === 'aim' && match.turn === 1 && !twoPlayer && !lab) {
      cpuTimer += dt;
      match.readyStone();
      if (cpuTimer > 1.15) {
        const plan = match.planCpuShot();
        match.message = `${match.opponent ? match.opponent.name.split(' ')[0] : 'CPU'} calls: ${plan.call}`;
        whoosh(Math.min(1, plan.speed / 480));
        beginThrow(plan.call, 1);
        match.throwCurrent(plan.angle, plan.speed, plan.curl);
        cpuTimer = 0;
      }
    } else if (match.phase === 'aim' && humanTurn() && !(lab && lab.result)) {
      match.readyStone();
    }
    const moving = match.stones[match.stones.length - 1];
    const sweeping = holding && match.phase === 'sliding' && moving && (moving.team === 0 || twoPlayer);
    const brush = moving ? { x: moving.x + 46, y: moving.y - 8 } : null;
    if (sweeping && throwInfo) throwInfo.swept = true;
    const events = match.step(dt, sweeping, brush);
    recorder.sample(match.stones, dt);
    if (prevPhase === 'sliding' && match.phase !== 'sliding') settleThrow();
    prevPhase = match.phase;
    while (recordedEnds < match.endScores.length) {
      recordEnd(match.endScores[recordedEnds]);
      recordedEnds += 1;
      toastUnlocks();
    }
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
      if (match.phase === 'matchDone' && !matchRecorded) {
        matchRecorded = true;
        const won = match.scores[0] > match.scores[1];
        let champion = false;
        if (tournament) {
          tournament.results[tournament.round] = won ? 'won' : 'lost';
          if (won && tournament.round === OPPONENTS.length - 1) { tournament.champion = true; champion = true; }
          else if (won) tournament.round += 1;
          else tournament.eliminated = true;
        }
        recordMatch(won, Boolean(tournament), champion);
        if (!twoPlayer) {
          recordBoard(seasonMatch ? 'Season' : tournament ? 'Tournament' : 'Match', match.scores[0], match.scores[1]);
        }
        if (seasonMatch) {
          const rec = recordSeasonResult(match.scores[0], match.scores[1]);
          seasonNote = rec && rec.done
            ? (rec.champion ? '👑 SEASON CHAMPION!' : 'Season over — see the final table (K)')
            : `Season: ${won ? 'won' : 'lost'} vs ${rec ? rec.club.name : ''} · next fixture in the clubhouse (K)`;
        }
        toastUnlocks();
        crowd(won);
      }
      if (match.phase === 'matchDone' && endTimer > 1.6) { screen = 'over'; endTimer = 0; }
      if (match.phase === 'endDone' && endTimer > 3.2) { match.nextEnd(); endTimer = 0; }
    } else {
      endTimer = 0;
      if (match.message && match.message !== announced) announced = match.message;
    }
    status.textContent = match.message;
    const aim = match.phase === 'aim' && humanTurn() && !(lab && lab.result) ? { angle: aimAngle, curl, power } : null;
    stepParticles(dt);
    shake = Math.max(0, shake - dt * 26);
    g.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    drawGame(g, match, {
      screen, paused, aim, sweeping, brush, particles, shake, muted: isMuted(), time: now / 1000,
      theme, tournament, statLines: statLines(), twoPlayer, ice: currentIce(),
      lab: lab ? { challenge: lab.custom || CHALLENGES[lab.idx], idx: lab.idx, total: lab.daily ? 1 : CHALLENGES.length, stars: lab.stars, result: lab.result, daily: lab.daily, attempt: lab.attempt } : null, career: careerView(), toast: toast && now < toast.until ? toast.text : null,
      replay: replayT >= 0 && lastReplay ? {
        stones: lastReplay.frameAt(replayT), label: lastReplay.label,
        progress: Math.min(1, replayT / lastReplay.duration),
      } : null,
      resultNote: seasonNote || (tournament ? (tournament.champion ? '👑 TOURNAMENT CHAMPION!'
        : tournament.eliminated ? 'Knocked out of the tournament'
        : `Through to the ${OPPONENTS[tournament.round].round.toLowerCase()}!`) : null),
    });
  } else {
    stepParticles(dt);
    g.setTransform(canvas.width / VIEW.width, 0, 0, canvas.height / VIEW.height, 0, 0);
    drawGame(g, match, { screen, paused, aim: null, sweeping: false, brush: null, particles, shake: 0, muted: isMuted(), time: now / 1000, theme, tournament, statLines: statLines(), twoPlayer, ice: currentIce(), lab: lab ? { challenge: lab.custom || CHALLENGES[lab.idx], idx: lab.idx, total: lab.daily ? 1 : CHALLENGES.length, stars: lab.stars, result: lab.result, daily: lab.daily, attempt: lab.attempt } : null, career: careerView(), toast: toast && now < toast.until ? toast.text : null });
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
  drawGame(g, scene.match, { screen: scene.screen, paused: false, aim: scene.aim, sweeping: scene.sweeping, brush: scene.brush, particles: scene.screen === 'play' ? chips : [], shake: 0, muted: false, time: 2, theme: scene.theme || 0, tournament: scene.tournament || null, statLines: scene.statLines || statLines(), replay: scene.replay || null, lab: scene.lab || null, twoPlayer: scene.twoPlayer || false, ice: scene.ice || currentIce(), career: scene.career || careerView(), toast: scene.toast || null });
} else {
  requestAnimationFrame(frame);
}
