/**
 * Keeps the pace on foot: watches how long frames really take, and lets detail go (sharpness first, then how many
 * people are drawn in full) before the picture can stutter. When there's room to spare it tries a notch finer again.
 */
export class Pace {
  /** 0 everything, 4 the least. */
  level: number;
  /** Frames a second, lately. */
  fps = 60;
  private last = 0;
  private sum = 0;
  private n = 0;
  private slowN = 0;
  private smooth = 0;
  private wait = 8;
  /** Since the last try at a finer level (seconds). */
  private tried = 99;
  private began = 0;
  private hold = 0;

  constructor(start = 0) {
    this.level = start;
  }
  /** Of the screen's own sharpness, how much to draw at. */
  get sharp(): number {
    return [1, 0.85, 0.72, 0.6, 0.5][this.level];
  }
  /** Starts measuring afresh (after a pause, or a new deck). */
  rest(): void {
    this.last = this.sum = this.n = this.slowN = 0;
  }

  /** Once a frame, with the clock (milliseconds). */
  tick(now: number): void {
    const ms = now - this.last, first = !this.last;
    this.last = now;
    // (A tab left in the background isn't a slow frame.)
    if (first || ms > 400 || ms <= 0) return;
    this.sum += ms;
    this.n++;
    if (ms > 21) this.slowN++;
    if (this.sum < 600) return;
    const avg = this.sum / this.n, missed = this.slowN / this.n, secs = this.sum / 1000;
    this.fps = 1000 / avg;
    this.sum = this.n = this.slowN = 0;
    this.tried += secs;
    this.hold -= secs;
    if (this.hold > 0) return;
    if (avg > 17.8 || missed > 0.08) {
      if (this.tried < 4) this.wait = Math.min(120, this.wait * 2);
      if (!this.level) this.began = avg;
      if (this.level < 4) this.level = Math.min(4, this.level + (avg > 25 ? 2 : 1));
      else if (this.began && avg > this.began * 0.9) {
        // Less detail isn't buying anything (a slow screen, or a busy processor): don't look bad for nothing.
        this.level = 2;
        this.hold = 30;
      }
      this.smooth = 0;
      return;
    }
    this.smooth += secs;
    if (this.level && this.smooth > this.wait) {
      this.level--;
      this.smooth = this.tried = 0;
    }
  }
}
