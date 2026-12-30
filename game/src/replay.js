// Throw replay: while a stone slides we sample every stone's position at
// 30fps; afterwards V replays the last throw in slow motion over the sheet,
// with a progress bar and the skip's call. Pure data, no physics re-run, so
// the replay is exactly what happened — collisions and all.
const SAMPLE_EVERY = 1 / 30;

export class ReplayRecorder {
  constructor() {
    this.frames = [];
    this.label = '';
    this.team = 0;
    this.acc = 0;
    this.recording = false;
  }

  start(label, team, stones) {
    this.frames = [];
    this.label = label;
    this.team = team;
    this.acc = SAMPLE_EVERY; // capture the release frame immediately
    this.recording = true;
    this.sample(stones, 0);
  }

  sample(stones, dt) {
    if (!this.recording) return;
    this.acc += dt;
    if (this.acc < SAMPLE_EVERY) return;
    this.acc = 0;
    this.frames.push(stones.map((s) => ({
      team: s.team, x: s.x, y: s.y, angle: s.angle, out: s.out,
      vx: s.vx, vy: s.vy, trail: s.trail.slice(-24),
    })));
    if (this.frames.length > 900) this.frames.shift(); // 30s cap
  }

  stop(stones) {
    if (!this.recording) return null;
    this.sample(stones, SAMPLE_EVERY);
    this.recording = false;
    return this.frames.length > 4 ? this : null;
  }

  get duration() { return this.frames.length * SAMPLE_EVERY; }

  /** Frame at replay time t (seconds, already slowed by the caller). */
  frameAt(t) {
    if (!this.frames.length) return [];
    const i = Math.min(this.frames.length - 1, Math.max(0, Math.floor(t / SAMPLE_EVERY)));
    return this.frames[i];
  }
}
