import Phaser from 'phaser';
import type { Squash } from './Squash';

type BodySprite = Phaser.Physics.Arcade.Sprite | Phaser.Physics.Arcade.Image;

interface Entry {
  obj: BodySprite;
  squash?: Squash;
  /** Body position after the last two physics steps. */
  lastX: number;
  lastY: number;
  curX: number;
  curY: number;
  /** What was added for the picture on screen, taken back before the next frame. */
  dx: number;
  dy: number;
  /** Where the sprite was drawn. */
  drawnX: number;
  drawnY: number;
  baseSX: number;
  baseSY: number;
  drawn: boolean;
}

/** Farther than this between two physics steps = a teleport: never drawn in between. */
const TELEPORT = 40;

/**
 * Draws moving bodies between two physics steps. The physics runs at a fixed 120
 * steps per second whatever the screen: on a 90, 120 or 144 Hz display some frames
 * get no step and others two, which reads as a constant judder. Squash & stretch
 * is applied at the same moment.
 *
 * Only the picture is touched: position and scale are shifted after the scene's
 * update and restored before the next one, so that the physics, the collisions
 * and the game rules never see them (an Arcade body follows its sprite's scale).
 */
export class BodySmoother {
  private entries: Entry[] = [];

  constructor(private scene: Phaser.Scene) {
    const { PRE_UPDATE, POST_UPDATE, SHUTDOWN } = Phaser.Scenes.Events;
    const world = scene.physics.world;
    world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.onStep, this);
    scene.events.on(PRE_UPDATE, this.restore, this);
    scene.events.on(POST_UPDATE, this.apply, this); // after Arcade's own listener, registered when the scene started
    scene.events.once(SHUTDOWN, () => {
      world.off(Phaser.Physics.Arcade.Events.WORLD_STEP, this.onStep, this);
      scene.events.off(PRE_UPDATE, this.restore, this);
      scene.events.off(POST_UPDATE, this.apply, this);
      this.entries = [];
    });
  }

  add(obj: BodySprite, squash?: Squash): void {
    const p = (obj.body as Phaser.Physics.Arcade.Body).position;
    this.entries.push({ obj, squash, lastX: p.x, lastY: p.y, curX: p.x, curY: p.y, dx: 0, dy: 0, drawnX: 0, drawnY: 0, baseSX: 1, baseSY: 1, drawn: false });
  }

  private onStep(): void {
    for (const e of this.entries) {
      const body = e.obj.body as Phaser.Physics.Arcade.Body | null;
      if (!body) continue;
      e.lastX = e.curX;
      e.lastY = e.curY;
      e.curX = body.position.x;
      e.curY = body.position.y;
    }
  }

  private restore(_time: number, delta: number): void {
    for (const e of this.entries) {
      if (e.squash) e.squash.update(Math.min(delta / 1000, 1 / 30));
      if (!e.drawn) continue;
      e.drawn = false;
      if (!e.obj.scene) continue;
      // placed somewhere else between two frames: the new position is already the real one
      if (e.obj.x === e.drawnX) e.obj.x -= e.dx;
      if (e.obj.y === e.drawnY) e.obj.y -= e.dy;
      if (e.squash) e.obj.setScale(e.baseSX, e.baseSY);
    }
  }

  private apply(): void {
    // time already elapsed toward the next step (0..1)
    const w = this.scene.physics.world as unknown as { _elapsed: number; _frameTimeMS: number };
    const back = 1 - Phaser.Math.Clamp(w._elapsed / w._frameTimeMS, 0, 1);
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const e = this.entries[i];
      const { obj } = e;
      if (!obj.scene) {
        this.entries.splice(i, 1);
        continue;
      }
      const body = obj.body as Phaser.Physics.Arcade.Body;
      const p = body.position;
      // moved by something else than a step (respawn…), or no longer simulated
      const jumped = !body.enable || Math.abs(p.x - e.curX) > 0.01 || Math.abs(p.y - e.curY) > 0.01;
      if (jumped || Math.abs(e.curX - e.lastX) > TELEPORT || Math.abs(e.curY - e.lastY) > TELEPORT) {
        e.lastX = e.curX = p.x;
        e.lastY = e.curY = p.y;
      }
      e.dx = (e.lastX - e.curX) * back;
      e.dy = (e.lastY - e.curY) * back;
      obj.x += e.dx;
      obj.y += e.dy;
      e.drawnX = obj.x;
      e.drawnY = obj.y;
      if (e.squash) {
        e.baseSX = obj.scaleX;
        e.baseSY = obj.scaleY;
        obj.setScale(obj.scaleX * e.squash.x, obj.scaleY * e.squash.y);
      }
      e.drawn = true;
    }
  }
}
