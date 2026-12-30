// Player statistics, kept across matches in localStorage when the browser
// allows it (file:// and privacy modes may refuse — then stats simply live
// for the session). Pure bookkeeping, no network, works offline.
const KEY = 'granite-frost-stats-v1';

const blank = () => ({
  matches: 0, wins: 0, tournaments: 0, titles: 0,
  throws: 0, inHouse: 0, takeouts: 0, guards: 0, sweeps: 0,
  endsWon: 0, bestEnd: 0, closest: null, // px to the button, best draw
  pointsFor: 0, pointsAgainst: 0,
});

function load() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) return { ...blank(), ...JSON.parse(raw) };
  } catch { /* storage unavailable: session-only stats */ }
  return blank();
}

export const stats = load();

export function saveStats() {
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(stats)); } catch { /* ignore */ }
}

/** Record one settled player throw. */
export function recordThrow({ inHouse, tookOut, guard, swept, distance }) {
  stats.throws += 1;
  if (inHouse) stats.inHouse += 1;
  if (tookOut) stats.takeouts += 1;
  if (guard) stats.guards += 1;
  if (swept) stats.sweeps += 1;
  if (Number.isFinite(distance) && (stats.closest === null || distance < stats.closest)) {
    stats.closest = Math.round(distance);
  }
  saveStats();
}

export function recordEnd(row) {
  if (row[0] > 0) stats.endsWon += 1;
  stats.bestEnd = Math.max(stats.bestEnd, row[0]);
  stats.pointsFor += row[0];
  stats.pointsAgainst += row[1];
  saveStats();
}

export function recordMatch(won, tournament, champion) {
  stats.matches += 1;
  if (won) stats.wins += 1;
  if (tournament) stats.tournaments += 1;
  if (champion) stats.titles += 1;
  saveStats();
}

/** Derived percentages for the stats screen. */
export function statLines() {
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  return [
    ['Matches played', String(stats.matches)],
    ['Matches won', `${stats.wins} (${pct(stats.wins, stats.matches)})`],
    ['Tournament titles', `${stats.titles} of ${stats.tournaments} runs`],
    ['Stones thrown', String(stats.throws)],
    ['Draws finishing in the house', `${stats.inHouse} (${pct(stats.inHouse, stats.throws)})`],
    ['Takeouts landed', String(stats.takeouts)],
    ['Guards placed', String(stats.guards)],
    ['Stones swept home', String(stats.sweeps)],
    ['Ends won', String(stats.endsWon)],
    ['Best end', stats.bestEnd ? `${stats.bestEnd} points` : '—'],
    ['Closest stone to the button', stats.closest === null ? '—' : `${stats.closest}px`],
    ['Points for : against', `${stats.pointsFor} : ${stats.pointsAgainst}`],
  ];
}
