import Phaser from 'phaser';
import { bus, EV } from '../core/events';
import type { Biscuit } from '../objects/Biscuit';

/** Anything that picks biscuits up: a character, the van… (its collision box). */
export interface Collector {
  body: { x: number; y: number; width: number; height: number };
}

/** Biscuit pickup for any character (or vehicle) + counter. */
export class CollectibleSystem {
  collected = 0;
  private tmpA = new Phaser.Geom.Rectangle();
  private tmpB = new Phaser.Geom.Rectangle();

  constructor(private biscuits: Biscuit[], readonly total: number) {
    bus.emit(EV.biscuitsChanged, this.collected, this.total);
  }

  update(characters: Collector[]): void {
    for (const b of this.biscuits) {
      if (b.collected || b.hidden || !b.active) continue;
      this.tmpB.setTo(b.body.x, b.body.y, b.body.width, b.body.height);
      for (const c of characters) {
        this.tmpA.setTo(c.body.x, c.body.y, c.body.width, c.body.height);
        if (Phaser.Geom.Intersects.RectangleToRectangle(this.tmpA, this.tmpB) && b.collect()) {
          this.collected++;
          bus.emit(EV.biscuitsChanged, this.collected, this.total);
          break;
        }
      }
    }
  }

  /** Takes biscuits back (e.g. a fine); the total is unchanged. Returns how many were lost. */
  lose(n: number): number {
    const lost = Math.min(n, this.collected);
    this.collected -= lost;
    bus.emit(EV.biscuitsChanged, this.collected, this.total);
    return lost;
  }

  hiddenNear(x: number, y: number, radius: number): Biscuit[] {
    return this.biscuits.filter((b) => b.hidden && !b.collected && Phaser.Math.Distance.Between(x, y, b.x, b.y) <= radius);
  }
}
