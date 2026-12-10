/**
 * Fixed-timestep driver, independent of rendering.
 *
 * Real time is accumulated (scaled by speed) and consumed in fixed `dt`
 * chunks, so simulation results don't depend on frame rate. The host
 * (browser RAF, Node test, server) just calls advance(realMs).
 */
export class SimLoop {
  paused = false;
  speed = 1;
  private accumulator = 0;

  constructor(
    private readonly tickFn: (dt: number) => void,
    readonly tickRate: number,
    private readonly maxTicksPerAdvance: number,
  ) {}

  get dt(): number {
    return 1 / this.tickRate;
  }

  /** Feed elapsed real time. Returns the number of ticks run. */
  advance(realMs: number): number {
    if (this.paused) return 0;
    this.accumulator += (realMs / 1000) * this.speed;
    let ticks = 0;
    while (this.accumulator >= this.dt && ticks < this.maxTicksPerAdvance) {
      this.tickFn(this.dt);
      this.accumulator -= this.dt;
      ticks++;
    }
    // If we hit the cap, drop the backlog instead of spiralling.
    if (ticks === this.maxTicksPerAdvance) this.accumulator = 0;
    return ticks;
  }

  /** Run exactly one tick (works while paused; for debugging). */
  step(): void {
    this.tickFn(this.dt);
  }

  /** 0..1 progress toward the next tick; useful for render interpolation. */
  get alpha(): number {
    return this.accumulator / this.dt;
  }
}
