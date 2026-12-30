// Match flow: ends, hammer, alternating throws, and the CPU skip's plan.
import { DIFFICULTY, ENDS, HACK, HOUSE, STONES_PER_END } from './config.js';
import { anyMoving, distanceToButton, makeStone, releaseStone, scoreEnd, shotStone, stepStones } from './physics.js';

export class Match {
  constructor(difficulty = 1, random = Math.random, opponent = null) {
    this.difficulty = difficulty;
    this.opponent = opponent; // tournament skip personality, or null
    this.random = random;
    this.scores = [0, 0];
    this.endScores = []; // per end: [ruby, sapphire]
    this.end = 1;
    this.hammer = 1; // CPU throws last in the first end; player gets it after scoring against
    this.phase = 'aim'; // aim | sliding | endDone | matchDone
    this.message = '';
    this.brushMarks = [];
    this.startEnd();
  }

  startEnd() {
    this.stones = [];
    this.thrown = [0, 0];
    this.turn = 1 - this.hammer; // team without hammer throws first
    this.current = null;
    this.phase = 'aim';
    this.message = this.end === 1 ? 'End 1 — CPU has the hammer. You throw first.' : `End ${this.end} — ${this.hammer === 0 ? 'you have' : 'CPU has'} the hammer.`;
  }

  get totalThrown() { return this.thrown[0] + this.thrown[1]; }
  get endOver() { return this.thrown[0] >= STONES_PER_END && this.thrown[1] >= STONES_PER_END; }

  /** Put the next stone in the hack for whoever's turn it is. */
  readyStone() {
    if (this.current || this.endOver) return this.current;
    this.current = makeStone(this.turn, HACK.x, HACK.y);
    this.stones.push(this.current);
    return this.current;
  }

  throwCurrent(angle, speed, curlDirection) {
    const stone = this.readyStone();
    releaseStone(stone, angle, speed, curlDirection);
    this.thrown[this.turn] += 1;
    this.phase = 'sliding';
    this.message = '';
    return stone;
  }

  /** Advance physics; returns events. Settles the turn when stones stop. */
  step(dt, sweeping, brush) {
    const events = stepStones(this.stones, dt, sweeping, brush);
    for (const e of events) {
      if (e.type === 'brush') {
        this.brushMarks.push({ x: e.x, y: e.y, life: 1 });
        if (this.brushMarks.length > 260) this.brushMarks.shift();
      }
    }
    for (const m of this.brushMarks) m.life -= dt * 0.25;
    this.brushMarks = this.brushMarks.filter((m) => m.life > 0);
    if (this.phase === 'sliding' && !anyMoving(this.stones)) this.settle();
    return events;
  }

  settle() {
    this.current = null;
    if (this.endOver) return this.finishEnd();
    this.turn = 1 - this.turn;
    this.phase = 'aim';
    const shot = shotStone(this.stones);
    this.message = shot
      ? `${shot.team === 0 ? 'Ruby' : 'Sapphire'} holds shot stone.`
      : 'House is empty — draw one in.';
  }

  finishEnd() {
    const result = scoreEnd(this.stones);
    this.lastResult = result;
    const row = [0, 0];
    if (result.team >= 0) {
      row[result.team] = result.points;
      this.scores[result.team] += result.points;
      this.hammer = 1 - result.team; // scored against? you get hammer next
      this.message = result.team === 0
        ? `You score ${result.points}! CPU takes the hammer.`
        : `CPU scores ${result.points}. You take the hammer.`;
    } else {
      this.message = 'Blank end — hammer stays put.';
    }
    this.endScores.push(row);
    if (this.end >= ENDS && this.scores[0] !== this.scores[1]) {
      this.phase = 'matchDone';
      this.message = this.scores[0] > this.scores[1]
        ? `You win ${this.scores[0]}–${this.scores[1]}! Champion of the sheet.`
        : `CPU wins ${this.scores[1]}–${this.scores[0]}. Shake hands and go again.`;
    } else {
      if (this.end >= ENDS) this.message += ' Tied — extra end!';
      this.phase = 'endDone';
    }
    return result;
  }

  nextEnd() {
    this.end += 1;
    this.brushMarks = [];
    this.startEnd();
  }

  /**
   * The CPU skip reads the house: take out the shot stone when behind in the
   * count, guard when lying shot late, otherwise draw to the button with a
   * curl that finishes on the broom. Returns {angle, speed, curl, call}.
   */
  planCpuShot() {
    const diff = DIFFICULTY[this.difficulty];
    const opp = this.opponent || { aggression: 0.6, guardiness: 0.55, finesse: 1 };
    const gauss = () => (this.random() + this.random() + this.random() - 1.5) / 1.5;
    const shot = shotStone(this.stones);
    const mineLeft = STONES_PER_END - this.thrown[1];
    const theirsLeft = STONES_PER_END - this.thrown[0];
    const lastStone = mineLeft === 1;
    const scoreDiff = this.scores[1] - this.scores[0];
    const inHouse = this.stones.filter((s) => !s.out && distanceToButton(s) <= 137);
    const myCount = inHouse.filter((s) => s.team === 1).length;
    const theirBest = Math.min(...this.stones.filter((s) => s.team === 0).map(distanceToButton), Infinity);
    // Guards already sitting in front of the house (either colour).
    const guard = this.stones.find((s) => !s.out && s.x > HOUSE.x - 330 && s.x < HOUSE.x - 120 && Math.abs(s.y - HOUSE.y) < 70);
    let targetX = HOUSE.x;
    let targetY = HOUSE.y;
    let speed = 272; // draw weight to the button from the hack
    let call = 'Draw to the button';
    if (shot && shot.team === 0 && distanceToButton(shot) < 60 + opp.aggression * 70) {
      // Takeout, or hit-and-roll when a finesse skip wants to stay counting.
      targetX = shot.x; targetY = shot.y;
      if (opp.finesse > 0.9 && !lastStone && this.random() < 0.45) {
        speed = 348; call = 'Hit and roll behind cover';
      } else {
        speed = 372 + opp.aggression * 26; call = 'Takeout on the shot stone';
      }
    } else if (guard && guard.team === 0 && opp.aggression > 0.75 && mineLeft > 2) {
      targetX = guard.x; targetY = guard.y; speed = 420;
      call = 'Peel the guard away';
    } else if (shot && shot.team === 1 && mineLeft <= 2 && this.hammer === 1) {
      targetX = HOUSE.x - 215; targetY = HOUSE.y + (shot.y > HOUSE.y ? 26 : -26);
      speed = 238; call = 'Guard the shot stone';
    } else if (shot && shot.team === 1 && guard && this.random() < opp.guardiness) {
      // Freeze onto our own shot stone, tucked behind the guard.
      targetX = shot.x - 34; targetY = shot.y + (shot.y > HOUSE.y ? 10 : -10);
      speed = 282; call = 'Freeze onto shot stone';
    } else if (shot && shot.team === 1) {
      targetX = HOUSE.x + 34; targetY = HOUSE.y + (shot.y > HOUSE.y ? -44 : 44);
      speed = 282; call = 'Draw around for two';
    } else if (!shot && this.hammer === 0 && mineLeft > 3 && this.random() < opp.guardiness) {
      // No hammer: put a corner guard up and make them come to us.
      const side = this.random() < 0.5 ? -1 : 1;
      targetX = HOUSE.x - 235; targetY = HOUSE.y + side * 88;
      speed = 244; call = 'Corner guard, make them chase';
    } else if (lastStone && this.hammer === 1 && scoreDiff < 0 && theirBest < 60) {
      // Last stone, behind on the board: gamble on the button, not a blank.
      targetX = HOUSE.x; targetY = HOUSE.y; speed = 276;
      call = 'All or nothing on the button';
    } else if (myCount >= 2 && theirsLeft === 0) {
      targetX = HOUSE.x + 20; targetY = HOUSE.y - 30; speed = 284;
      call = 'Pile on another counter';
    }
    const curl = targetY >= HACK.y ? 1 : -1;
    const travel = Math.hypot(targetX - HACK.x, targetY - HACK.y);
    const curlOffset = (speed > 340 ? 14 : 46) * curl;
    const aimY = targetY - curlOffset;
    const aimErr = diff.aimError / opp.finesse;
    const weightErr = diff.weightError / opp.finesse;
    const angle = Math.atan2(aimY - HACK.y, targetX - HACK.x) + gauss() * aimErr;
    const weight = speed * Math.sqrt(travel / 850) + gauss() * weightErr;
    return { angle, speed: weight, curl, call };
  }

}
