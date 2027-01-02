// Career layer (K clubhouse): a six-fixture Season league against named
// clubs, unlockable achievements, a date-seeded Daily Challenge with a
// streak, and a local leaderboard of your best match results. Everything
// persists in localStorage when allowed and lives for the session when
// not (file://, privacy mode) — offline either way, no network.
import { HOUSE } from './config.js';
import { distanceToButton } from './physics.js';

const KEY = 'granite-frost-career-v1';

// Season opponents: the three tournament skips plus three league clubs,
// weakest first, each with the same personality knobs the CPU reads.
export const CLUBS = [
  { name: 'Pondside CC', skip: 'Old Tam', difficulty: 0, aggression: 0.25, guardiness: 0.6, finesse: 0.6, taunt: 'We curl for the tea afterwards.' },
  { name: 'Marta the Metronome', skip: 'Marta', difficulty: 0, aggression: 0.35, guardiness: 0.8, finesse: 0.7, taunt: 'Steady as a heartbeat. Beat that.' },
  { name: 'Harbour Lights', skip: 'Skipper Jo', difficulty: 1, aggression: 0.55, guardiness: 0.45, finesse: 0.85, taunt: 'Salt air, cold granite, no gifts.' },
  { name: "Kenji 'The Surgeon'", skip: 'Kenji', difficulty: 1, aggression: 0.65, guardiness: 0.5, finesse: 1.0, taunt: 'Every stone placed, never thrown.' },
  { name: 'Aurora Works', skip: 'Coach Sanna', difficulty: 2, aggression: 0.8, guardiness: 0.4, finesse: 1.05, taunt: 'We train under the northern lights.' },
  { name: 'Ingrid Iceheart', skip: 'Ingrid', difficulty: 2, aggression: 0.95, guardiness: 0.35, finesse: 1.15, taunt: 'The house is mine. Come and take it.' },
];

const blank = () => ({
  season: null, // { played, results: [{club, pf, pa}], simSeed }
  seasonsWon: 0,
  unlocks: {}, // id -> date string earned
  labBest: 0, // best Shot Lab stars in one run (of 15)
  daily: {}, // 'YYYY-MM-DD' -> best stars that day
  dailyStreak: 0,
  lastDaily: null,
  board: [], // [{date, mode, pf, pa}] best results, newest kept sorted
});

function load() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return { ...blank(), ...JSON.parse(raw) };
  } catch { /* storage unavailable: session-only career */ }
  return blank();
}

export const career = load();

export function saveCareer() {
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(career)); } catch { /* ignore */ }
}

// Deterministic stream for simulated league results and the daily house.
function seeded(seed) {
  let s = seed % 2147483648;
  if (s <= 0) s += 2147483647;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}
function hash(text) {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---- Season league -------------------------------------------------------
// You play each club once. The other fixtures are simulated from club
// strength with a per-season seed, so the table is a real league: three
// points a win, points difference breaks ties, champion lifts the trophy.
export function startSeason() {
  career.season = { played: 0, results: [], simSeed: Math.floor(Math.random() * 1e9) };
  saveCareer();
  return career.season;
}

export function nextFixture() {
  if (!career.season || career.season.played >= CLUBS.length) return null;
  return CLUBS[career.season.played];
}

export function recordSeasonResult(pf, pa) {
  if (!career.season || career.season.played >= CLUBS.length) return null;
  const club = CLUBS[career.season.played];
  career.season.results.push({ club: club.name, pf, pa });
  career.season.played += 1;
  let champion = false;
  if (career.season.played >= CLUBS.length) {
    champion = seasonTable()[0].you;
    if (champion) career.seasonsWon += 1;
  }
  saveCareer();
  return { club, champion, done: career.season.played >= CLUBS.length };
}

export function seasonTable() {
  const rows = new Map();
  const row = (name, you = false) => {
    if (!rows.has(name)) rows.set(name, { name, you, p: 0, w: 0, l: 0, pf: 0, pa: 0, pts: 0 });
    return rows.get(name);
  };
  row('YOU (Ruby)', true);
  for (const c of CLUBS) row(c.name);
  const apply = (a, b, pf, pa) => {
    const ra = row(a); const rb = row(b);
    ra.p += 1; rb.p += 1;
    ra.pf += pf; ra.pa += pa; rb.pf += pa; rb.pa += pf;
    if (pf > pa) { ra.w += 1; rb.l += 1; ra.pts += 3; }
    else { rb.w += 1; ra.l += 1; rb.pts += 3; }
  };
  if (career.season) {
    for (const r of career.season.results) apply('YOU (Ruby)', r.club, r.pf, r.pa);
    // Simulated club-vs-club fixtures, revealed as your season progresses
    // so the table moves every week. Strength = difficulty + finesse.
    const rand = seeded(career.season.simSeed);
    const strength = (c) => 2 + c.difficulty * 1.6 + c.finesse;
    // Proper round-robin order (circle method): three fixtures a round,
    // every club plays once a round, revealed as your season progresses.
    const order = CLUBS.map((_, i) => i);
    const fixtures = [];
    for (let r = 0; r < CLUBS.length - 1; r++) {
      for (let i = 0; i < CLUBS.length / 2; i++) {
        fixtures.push([order[i], order[CLUBS.length - 1 - i]]);
      }
      order.splice(1, 0, order.pop());
    }
    fixtures.forEach(([i, j], round) => {
        if (round >= career.season.played * 3) return;
        const a = CLUBS[i]; const b = CLUBS[j];
        const pa = Math.max(0, Math.round(strength(a) + rand() * 4 - 1.5));
        let pb = Math.max(0, Math.round(strength(b) + rand() * 4 - 1.5));
        if (pb === pa) pb += rand() > 0.5 ? 1 : -1;
        if (pb < 0) pb = pa + 1;
        apply(a.name, b.name, pa, pb);
    });
  }
  return [...rows.values()].sort((x, y) =>
    y.pts - x.pts || (y.pf - y.pa) - (x.pf - x.pa) || y.pf - x.pf);
}

// ---- Unlocks -------------------------------------------------------------
// Earned from real play; checkUnlocks returns only the newly earned ones
// so the game can toast them the moment they happen.
export const ACHIEVEMENTS = [
  { id: 'first-win', icon: '🥌', name: 'First Blood', note: 'Win your first match', test: (s) => s.wins >= 1 },
  { id: 'button', icon: '🎯', name: 'Button Hunter', note: 'Finish a stone within 15px of the button', test: (s) => s.closest !== null && s.closest <= 15 },
  { id: 'takeouts', icon: '💥', name: 'Takeout Artist', note: 'Land 10 takeouts', test: (s) => s.takeouts >= 10 },
  { id: 'sweeper', icon: '🧹', name: 'Sweep Master', note: 'Sweep 25 stones home', test: (s) => s.sweeps >= 25 },
  { id: 'big-end', icon: '🔥', name: 'Four on the Board', note: 'Score 4 in a single end', test: (s) => s.bestEnd >= 4 },
  { id: 'lab', icon: '⭐', name: 'Lab Graduate', note: 'Earn 12 Shot Lab stars in one run', test: (s, c) => c.labBest >= 12 },
  { id: 'daily', icon: '📅', name: 'Daily Regular', note: 'Play the Daily Challenge 3 days running', test: (s, c) => c.dailyStreak >= 3 },
  { id: 'tournament', icon: '🏆', name: 'Tournament Champion', note: 'Beat all three tournament skips', test: (s) => s.titles >= 1 },
  { id: 'season', icon: '👑', name: 'League Champion', note: 'Finish top of the Season league', test: (s, c) => c.seasonsWon >= 1 },
  { id: 'veteran', icon: '🎖️', name: 'Club Veteran', note: 'Play 25 matches', test: (s) => s.matches >= 25 },
];

export function checkUnlocks(stats) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!career.unlocks[a.id] && a.test(stats, career)) {
      career.unlocks[a.id] = new Date().toISOString().slice(0, 10);
      fresh.push(a);
    }
  }
  if (fresh.length) saveCareer();
  return fresh;
}

// ---- Daily Challenge -----------------------------------------------------
// One stone, a house seeded by today's date, three attempts, best stars
// kept. Same house for everyone who plays today; a new one tomorrow.
export function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function dailyChallenge(date = new Date()) {
  const key = todayKey(date);
  const rand = seeded(hash(`granite-frost-${key}`));
  const jitter = (n) => Math.round((rand() - 0.5) * n);
  const S = (team, dx, dy) => ({ team, x: HOUSE.x + dx, y: HOUSE.y + dy });
  const kinds = [
    {
      name: 'Daily · Button Draw',
      goal: 'One stone, onto the button. Three attempts today.',
      stones: [S(1, -190 + jitter(40), 30 + jitter(50))],
      grade(stone) {
        const d = distanceToButton(stone);
        if (d <= 30) return [3, 'Stone cold on the button!'];
        if (d <= 62) return [2, 'In the four-foot — lovely draw.'];
        if (d <= 137) return [1, 'Counting, but the button was there.'];
        return [0, 'No count today. Softer.'];
      },
    },
    {
      name: 'Daily · The Takeout',
      goal: 'Sapphire lies shot. Remove it — and stay. Three attempts.',
      stones: [S(1, -208 + jitter(18), jitter(24)), S(1, -14 + jitter(16), 16 + jitter(20)), S(0, 62, -58)],
      grade(stone, stones) {
        const target = stones[1];
        const gone = target.out || distanceToButton(target) > 137;
        const stayed = distanceToButton(stone) <= 137;
        if (gone && stayed) return [3, 'Hit and stay — textbook!'];
        if (gone) return [2, 'Removed, but you rolled out too.'];
        if (distanceToButton(target) > 70) return [1, 'Moved it, but it still counts.'];
        return [0, 'Still lying shot. More weight.'];
      },
    },
    {
      name: 'Daily · Guard Duty',
      goal: 'You lie shot. Park a centre guard in front. Three attempts.',
      stones: [S(0, -6 + jitter(16), 12 + jitter(24)), S(1, 68, 54)],
      grade(stone) {
        const inZone = !stone.out && stone.x > HOUSE.x - 330 && stone.x < HOUSE.x - 125
          && Math.abs(stone.y - HOUSE.y) < 62;
        if (inZone && Math.abs(stone.y - HOUSE.y) < 30) return [3, 'Perfect centre guard!'];
        if (inZone) return [2, 'Guard up, a touch wide.'];
        if (!stone.out && stone.x < HOUSE.x - 100) return [1, 'Short, but not covering.'];
        return [0, 'That slid into the house. Softer.'];
      },
    },
    {
      name: 'Daily · The Freeze',
      goal: 'Freeze onto the Sapphire shot stone. Three attempts.',
      stones: [S(1, -188 + jitter(30), 36 + jitter(40)), S(1, 10 + jitter(20), -26 + jitter(24)), S(0, 76, 42)],
      grade(stone, stones) {
        const target = stones[1];
        const gap = stone.out ? Infinity : Math.hypot(stone.x - target.x, stone.y - target.y);
        const home = this.stones[1];
        const moved = Math.hypot(target.x - home.x, target.y - home.y);
        if (gap <= 44 && moved < 26) return [3, 'Frozen solid!'];
        if (gap <= 72 && distanceToButton(stone) <= 137) return [2, 'Close company, nearly a freeze.'];
        if (distanceToButton(stone) <= 137) return [1, 'In the house, not frozen on.'];
        return [0, 'No freeze. Let the curl bring it in.'];
      },
    },
  ];
  const challenge = kinds[Math.floor(rand() * kinds.length)];
  return { key, challenge, best: career.daily[key] ?? null, streak: career.dailyStreak };
}

export function recordDaily(stars, date = new Date()) {
  const key = todayKey(date);
  const firstToday = !(key in career.daily);
  career.daily[key] = Math.max(career.daily[key] ?? 0, stars);
  if (firstToday) {
    const yesterday = todayKey(new Date(date.getTime() - 86400000));
    career.dailyStreak = career.lastDaily === yesterday ? career.dailyStreak + 1 : 1;
    career.lastDaily = key;
  }
  saveCareer();
  return { best: career.daily[key], streak: career.dailyStreak };
}

export function recordLabRun(stars) {
  if (stars > career.labBest) { career.labBest = stars; saveCareer(); }
  return career.labBest;
}

// ---- Local leaderboard ---------------------------------------------------
// Your best match results on this device, ranked by margin then points.
export function recordBoard(mode, pf, pa) {
  career.board.push({ date: todayKey(), mode, pf, pa });
  career.board.sort((a, b) => (b.pf - b.pa) - (a.pf - a.pa) || b.pf - a.pf);
  career.board = career.board.slice(0, 8);
  saveCareer();
  return career.board;
}

/** Everything the clubhouse screen draws, in one plain object. */
export function careerView() {
  const daily = dailyChallenge();
  return {
    table: seasonTable(),
    season: career.season
      ? { played: career.season.played, total: CLUBS.length, next: nextFixture()?.name ?? null }
      : null,
    seasonsWon: career.seasonsWon,
    achievements: ACHIEVEMENTS.map((a) => ({ ...a, earned: Boolean(career.unlocks[a.id]) })),
    unlocked: Object.keys(career.unlocks).length,
    daily: { name: daily.challenge.name, best: daily.best, streak: daily.streak },
    labBest: career.labBest,
    board: career.board,
  };
}
