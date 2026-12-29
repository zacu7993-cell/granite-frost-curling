// Match flow: ends, hammer, alternating throws, and the CPU skip's plan.
import { DIFFICULTY, ENDS, HACK, HOUSE, STONES_PER_END } from './config.js';
import { anyMoving, distanceToButton, makeStone, releaseStone, scoreEnd, shotStone, stepStones } from './physics.js';

export class Match {
  constructor(difficulty = 1, random = Math.random) {
    this.difficulty = difficulty;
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
    const gauss = () => (this.random() + this.random() + this.random() - 1.5) / 1.5;
    const shot = shotStone(this.stones);
    const mineLeft = STONES_PER_END - this.thrown[1];
    let targetX = HOUSE.x;
    let targetY = HOUSE.y;
    let speed = 272; // draw weight to the button from the hack
    let call = 'Draw to the button';
    if (shot && shot.team === 0 && distanceToButton(shot) < 95) {
      // Takeout: hit the shot stone nose-on, a touch firmer than hack weight.
      targetX = shot.x; targetY = shot.y;
      speed = 372;
      call = 'Takeout on the shot stone';
    } else if (shot && shot.team === 1 && mineLeft <= 2 && this.hammer === 1) {
      targetX = HOUSE.x - 215; targetY = HOUSE.y + (shot.y > HOUSE.y ? 26 : -26);
      speed = 238;
      call = 'Guard the shot stone';
    } else if (shot && shot.team === 1) {
      targetX = HOUSE.x + 34; targetY = HOUSE.y + (shot.y > HOUSE.y ? -44 : 44);
      speed = 282;
      call = 'Draw around for two';
    }
    const curl = targetY >= HACK.y ? 1 : -1;
    // Aim off the line by the curl the stone will take on its way.
    const travel = Math.hypot(targetX - HACK.x, targetY - HACK.y);
    const curlOffset = (speed > 340 ? 14 : 46) * curl;
    const aimY = targetY - curlOffset;
    const angle = Math.atan2(aimY - HACK.y, targetX - HACK.x) + gauss() * diff.aimError;
    const weight = speed * Math.sqrt(travel / 850) + gauss() * diff.weightError;
    return { angle, speed: weight, curl, call };
  }
}
