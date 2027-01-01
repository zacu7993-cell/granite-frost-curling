// Shot Lab (L): five one-stone challenges on preset houses. Each asks for a
// different curling skill — draw, takeout, guard, freeze, score two — and
// grades the settled house with up to three stars, so a new player learns
// every shot the match will ask for before facing a skip.
import { HOUSE } from './config.js';
import { distanceToButton, makeStone, scoreEnd, shotStone } from './physics.js';

const S = (team, dx, dy) => ({ team, x: HOUSE.x + dx, y: HOUSE.y + dy });

export const CHALLENGES = [
  {
    name: '1 · Button Draw',
    goal: 'Draw one stone onto the button. Closer is better.',
    tip: 'Draw weight, sweep late to hold the line.',
    stones: [],
    grade(stone) {
      const d = distanceToButton(stone);
      if (d <= 30) return [3, 'Stone cold on the button!'];
      if (d <= 62) return [2, 'In the four-foot — lovely draw.'];
      if (d <= 137) return [1, 'Counting, but the button was there.'];
      return [0, 'No count. Draw weight is gentler than that.'];
    },
  },
  {
    name: '2 · The Takeout',
    goal: 'Sapphire lies shot behind a guard. Remove it — and stay.',
    tip: 'Takeout weight through the gap, curl into it.',
    stones: [S(1, -215, -6), S(1, -18, 22), S(0, 58, -64)],
    grade(stone, stones) {
      const target = stones[1];
      const gone = target.out || distanceToButton(target) > 137;
      const stayed = distanceToButton(stone) <= 137;
      if (gone && stayed) return [3, 'Hit and stay — textbook takeout!'];
      if (gone) return [2, 'Removed, but you rolled out too.'];
      if (distanceToButton(target) > 70) return [1, 'Moved it, but it still counts.'];
      return [0, 'Still lying shot. More weight, straighter line.'];
    },
  },
  {
    name: '3 · Guard Duty',
    goal: 'You lie shot. Park a guard in front of it.',
    tip: 'Guard weight: stop short of the house, on the centre line.',
    stones: [S(0, -6, 14), S(1, 66, 58)],
    grade(stone) {
      const inZone = !stone.out && stone.x > HOUSE.x - 330 && stone.x < HOUSE.x - 125
        && Math.abs(stone.y - HOUSE.y) < 62;
      const nearLine = Math.abs(stone.y - HOUSE.y) < 30;
      if (inZone && nearLine) return [3, 'Perfect centre guard — shot stone is buried.'];
      if (inZone) return [2, 'Guard up, a touch wide of the line.'];
      if (!stone.out && stone.x < HOUSE.x - 100) return [1, 'Short, but not covering the shot stone.'];
      return [0, 'That slid into the house — guard weight is softer.'];
    },
  },
  {
    name: '4 · The Freeze',
    goal: 'Freeze onto the Sapphire shot stone, tucked against it.',
    tip: 'Draw weight with the last of the curl — kiss it, do not move it.',
    stones: [S(1, -196, 40), S(1, 12, -30), S(0, 74, 44)],
    grade(stone, stones) {
      const target = stones[1];
      const gap = stone.out ? Infinity : Math.hypot(stone.x - target.x, stone.y - target.y);
      const moved = Math.hypot(target.x - (HOUSE.x + 12), target.y - (HOUSE.y - 30));
      if (gap <= 44 && moved < 26) return [3, 'Frozen solid — no takeout can split those.'];
      if (gap <= 70 && distanceToButton(stone) <= 137) return [2, 'Close company, nearly a freeze.'];
      if (distanceToButton(stone) <= 137) return [1, 'In the house, but not frozen on.'];
      return [0, 'No freeze. Softer, and let the curl bring it in.'];
    },
  },
  {
    name: '5 · Score Two',
    goal: 'Last stone: out-count Sapphire and score two.',
    tip: 'Draw around the guard to the button — sweeping holds it straight.',
    stones: [S(1, -208, 18), S(1, 34, 48), S(0, 40, -30)],
    grade(stone, stones) {
      const result = scoreEnd(stones);
      if (result.team === 0 && result.points >= 2) return [3, 'Two on the board — skip would be proud!'];
      if (result.team === 0) return [2, 'Shot stone, one point. The two was on.'];
      if (shotStone(stones) === stone) return [1, 'Closest, but the count slipped away.'];
      return [0, 'Sapphire keeps the end. Draw tighter to the button.'];
    },
  },
];

/** Fresh preset stones for a challenge (real stone objects, at rest). */
export function challengeStones(challenge) {
  return challenge.stones.map((s) => makeStone(s.team, s.x, s.y));
}

/** Grade a settled lab throw: returns { stars, text }. */
export function gradeChallenge(challenge, stone, stones) {
  const [stars, text] = challenge.grade(stone, stones);
  return { stars, text };
}

export function starLine(stars) {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}
