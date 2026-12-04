import Phaser from 'phaser';
import { bus, EV } from '../core/events';
import type { Character } from '../characters/Character';
import type { Biscuit } from '../objects/Biscuit';

/** Biscuit pickup for any character + counter. */
export class CollectibleSystem {
  collected = 0;
  private tmpA = new Phaser.Geom.Rectangle();
  private tmpB = new Phaser.Geom.Rectangle();

  constructor(private biscuits: Biscuit[], readonly total: number) {
    bus.emit(EV.biscuitsChanged, this.collected, this.total);
  }

  update(characters: Character[]): void {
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

  hiddenNear(x: number, y: number, radius: number): Biscuit[] {
    return this.biscuits.filter((b) => b.hidden && !b.collected && Phaser.Math.Distance.Between(x, y, b.x, b.y) <= radius);
  }
}
