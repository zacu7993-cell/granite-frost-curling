// Deterministic screenshot scenes (?shot=start|play|score|end): each one
// plays real throws through the match physics, so the frame is a genuine
// moment of the game — house full of both colours, brush trail down, and
// the end, hammer and score on the board.
import { OPPONENTS } from './config.js';
import { Match } from './match.js';
import { CHALLENGES, challengeStones } from './lab.js';
import { ACHIEVEMENTS, dailyChallenge } from './career.js';

function throwAndSettle(match, angle, speed, curl, sweepAt = -1) {
  match.throwCurrent(angle, speed, curl);
  let t = 0;
  while (match.phase === 'sliding' && t < 30) {
    const stone = match.stones[match.stones.length - 1];
    const sweeping = sweepAt >= 0 && t >= sweepAt && t < sweepAt + 2.4;
    match.step(1 / 60, sweeping, sweeping ? { x: stone.x + 40, y: stone.y } : null);
    t += 1 / 60;
  }
}

// A scripted end: guards, draws around them, a takeout, then the hammer stone.
const SCRIPT = [
  // turn order is CPU first (player has hammer in this staged end)
  { angle: -0.012, speed: 240, curl: 1 }, // CPU centre guard
  { angle: 0.045, speed: 282, curl: -1 }, // Ruby draw around the guard
  { angle: -0.038, speed: 286, curl: 1 }, // CPU draw, other side
  { angle: 0.004, speed: 378, curl: 1 }, // Ruby takeout weight
  { angle: 0.02, speed: 276, curl: -1 }, // CPU draw to the four-foot
  { angle: -0.05, speed: 288, curl: 1 }, // Ruby draw
  { angle: 0.01, speed: 366, curl: -1 }, // CPU takeout
  { angle: 0.055, speed: 270, curl: -1 }, // Ruby corner guard
  { angle: -0.02, speed: 292, curl: 1 }, // CPU draw behind cover
  { angle: 0.0, speed: 384, curl: 1 }, // Ruby peel
  { angle: 0.03, speed: 280, curl: -1 }, // CPU last draw
];

export function stageShot(name) {
  const match = new Match(1, () => 0.5, OPPONENTS[1]);
  match.hammer = 0;
  match.scores = [3, 2];
  match.endScores = [[2, 0], [0, 2], [1, 0]];
  match.end = 4;
  match.startEnd();
  match.message = 'End 4 — you have the hammer. Winner takes the match.';
  if (name === 'start') return { match, screen: 'title', aim: null, sweeping: false, brush: null, theme: 0 };
  if (name === 'bracket') {
    return {
      match, screen: 'bracket', aim: null, sweeping: false, brush: null, theme: 1,
      tournament: { round: 1, results: ['won'], champion: false, eliminated: false },
    };
  }
  if (name === 'stats') {
    return {
      match, screen: 'stats', aim: null, sweeping: false, brush: null, theme: 2,
      statLines: [
        ['Matches played', '14'], ['Matches won', '9 (64%)'],
        ['Tournament titles', '1 of 3 runs'], ['Stones thrown', '312'],
        ['Draws finishing in the house', '201 (64%)'], ['Takeouts landed', '47'],
        ['Guards placed', '58'], ['Stones swept home', '96'],
        ['Ends won', '31'], ['Best end', '4 points'],
        ['Closest stone to the button', '6px'], ['Points for : against', '68 : 51'],
      ],
    };
  }
  if (name === 'help') return { match, screen: 'help', aim: null, sweeping: false, brush: null };
  if (name === 'career') {
    return {
      match, screen: 'career', aim: null, sweeping: false, brush: null, theme: 0,
      toast: '🎯 UNLOCKED: Button Hunter — Finish a stone within 15px of the button',
      career: {
        table: [
          { name: 'YOU (Ruby)', you: true, p: 3, w: 3, l: 0, pf: 14, pa: 6, pts: 9 },
          { name: 'Aurora Works', you: false, p: 5, w: 3, l: 2, pf: 16, pa: 13, pts: 9 },
          { name: 'Ingrid Iceheart', you: false, p: 4, w: 2, l: 2, pf: 13, pa: 12, pts: 6 },
          { name: "Kenji 'The Surgeon'", you: false, p: 5, w: 2, l: 3, pf: 14, pa: 16, pts: 6 },
          { name: 'Harbour Lights', you: false, p: 5, w: 2, l: 3, pf: 11, pa: 15, pts: 6 },
          { name: 'Marta the Metronome', you: false, p: 5, w: 1, l: 4, pf: 9, pa: 14, pts: 3 },
          { name: 'Pondside CC', you: false, p: 5, w: 1, l: 4, pf: 8, pa: 13, pts: 3 },
        ],
        season: { played: 3, total: 6, next: "Kenji 'The Surgeon'" },
        seasonsWon: 0,
        achievements: ACHIEVEMENTS.map((a, i) => ({ ...a, earned: i < 6 })),
        unlocked: 6,
        daily: { name: 'Daily · The Takeout', best: 2, streak: 4 },
        labBest: 13,
        board: [
          { date: '2027-01-02', mode: 'Season', pf: 7, pa: 1 },
          { date: '2027-01-01', mode: 'Tournament', pf: 6, pa: 2 },
          { date: '2026-12-31', mode: 'Match', pf: 5, pa: 2 },
          { date: '2026-12-30', mode: 'Season', pf: 4, pa: 2 },
        ],
      },
    };
  }
  if (name === 'daily') {
    const daily = dailyChallenge(new Date('2027-01-02T12:00:00Z'));
    match.stones = challengeStones(daily.challenge);
    match.thrown = [0, 6];
    match.turn = 0;
    match.current = null;
    match.phase = 'aim';
    match.scores = [2, 0];
    match.endScores = [];
    match.message = daily.challenge.goal;
    match.readyStone();
    return {
      match, screen: 'play', aim: { angle: 0.03, curl: -1, power: 0.7 },
      sweeping: false, brush: null, theme: 1,
      lab: { challenge: daily.challenge, idx: 0, total: 1, stars: [2], result: null, daily: true, attempt: 2 },
    };
  }
  if (name === 'lab') {
    // Shot Lab challenge 2: Sapphire shot behind a guard, takeout called.
    match.stones = challengeStones(CHALLENGES[1]);
    match.thrown = [0, 6];
    match.turn = 0;
    match.current = null;
    match.phase = 'aim';
    match.scores = [6, 0];
    match.endScores = [];
    match.message = 'Takeout weight — through the gap, stay in the house';
    match.readyStone();
    return {
      match, screen: 'play', aim: { angle: 0.046, curl: -1, power: 0.82 },
      sweeping: false, brush: null, theme: 0,
      lab: { challenge: CHALLENGES[1], idx: 1, total: CHALLENGES.length, stars: [3, 0], result: null },
    };
  }
  const throws = name === 'play' ? 8 : SCRIPT.length;
  for (let i = 0; i < throws; i++) {
    const s = SCRIPT[i];
    throwAndSettle(match, s.angle, s.speed, s.curl);
  }
  if (name === 'play') {
    // Your hammer stone is sliding, brush down, trail behind it.
    match.throwCurrent(-0.018, 284, 1);
    let t = 0;
    let brush = null;
    while (t < 3.1) {
      const stone = match.stones[match.stones.length - 1];
      const sweeping = t > 1.1;
      brush = { x: stone.x + 46, y: stone.y - 8 };
      match.step(1 / 60, sweeping, sweeping ? brush : null);
      t += 1 / 60;
    }
    const stone = match.stones[match.stones.length - 1];
    match.message = 'SWEEP! Hard! — hammer stone coming home';
    return { match, screen: 'play', aim: null, sweeping: true, brush: { x: stone.x + 46, y: stone.y - 8 }, theme: 1 };
  }
  if (name === 'score') {
    // Final stone thrown, end scored, counting stones ringed in gold.
    throwAndSettle(match, -0.008, 278, 1, 1.2);
    return { match, screen: match.phase === 'matchDone' ? 'over' : 'play', aim: null, sweeping: false, brush: null };
  }
  // 'end': aiming the hammer stone with the house full.
  return {
    match,
    screen: 'play',
    aim: { angle: -0.014, curl: 1, power: 0.42 },
    sweeping: false,
    brush: null,
    theme: 2,
  };
}
