/**
 * Squash & stretch as a damped spring: `kick(0.15)` stretches upward, `kick(-0.2)`
 * flattens, then the shape wobbles back to normal. Purely visual (see BodySmoother).
 */
export class Squash {
  private v = 0;
  private speed = 0;

  constructor(private stiffness = 520, private damping = 22) {}

  kick(amount: number): void {
    this.v = amount;
    this.speed = 0;
  }

  update(dt: number): void {
    if (this.v === 0 && this.speed === 0) return;
    this.speed += (-this.stiffness * this.v - this.damping * this.speed) * dt;
    this.v += this.speed * dt;
    if (Math.abs(this.v) < 0.002 && Math.abs(this.speed) < 0.05) this.v = this.speed = 0;
  }

  /** Scale factors: what is lost in height is gained in width. */
  get x(): number {
    return 1 - this.v * 0.8;
  }

  get y(): number {
    return 1 + this.v;
  }
}
