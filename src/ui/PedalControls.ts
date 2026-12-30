import Phaser from 'phaser';
import { FONT } from '../config/gameConfig';
import { safeSides } from './safeArea';
import { VirtualPedals } from '../driving/DrivingInput';

type PedalId = 'brake' | 'throttle' | 'horn';

interface Pedal {
  id: PedalId;
  x: number;
  y: number;
  r: number;
  gfx: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  color: number;
  held: boolean;
}

/**
 * On-screen pedals of the driving levels: FREIN (left), GAZ (right, big) and the
 * horn. Every pointer is polled each frame, so the pedals work with a continuous
 * press, with several fingers, and when a finger slides from one to the other.
 * Drawn buttons: the platformer's pixel-art skins carry their own words
 * (GAUCHE, DROITE, ABOYER), which would contradict FREIN / GAZ / KLAXON.
 */
export class PedalControls {
  private pedals: Pedal[] = [];
  enabled = true;

  constructor(private scene: Phaser.Scene, private isTouch: boolean) {
    const H = scene.scale.height;
    const safe = safeSides(scene);
    const W = scene.scale.width - safe.right; // right edge of the area clear of the notch
    scene.input.addPointer(4);
    this.add('brake', safe.left + 120, H - 112, 80, 'FREIN', 0xffadad, '◀');
    this.add('throttle', W - 130, H - 120, 92, 'GAZ', 0xb7e4c7, '▶');
    this.add('horn', W - 300, H - 92, 54, 'KLAXON', 0xffd166, '♪');
    const onDown = (p: Phaser.Input.Pointer) => {
      if (!this.enabled) return;
      const horn = this.pedals.find((b) => b.id === 'horn')!;
      if (horn.gfx.visible && this.hit(horn, p.x, p.y)) VirtualPedals.hornTaps++;
    };
    scene.input.on('pointerdown', onDown);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.off('pointerdown', onDown));
  }

  private add(id: PedalId, x: number, y: number, r: number, label: string, color: number, icon: string): void {
    const s = this.scene;
    const bg = s.add.graphics();
    const parts: Phaser.GameObjects.GameObject[] = [bg];
    parts.push(s.add.text(0, -4, icon, { fontFamily: FONT, fontSize: `${Math.round(r * 0.8)}px`, fontStyle: 'bold', color: '#2b2340' }).setOrigin(0.5));
    const t = s.add
      .text(0, r - 2, label, { fontFamily: FONT, fontSize: `${Math.round(r * 0.3)}px`, fontStyle: 'bold', color: '#ffffff', stroke: '#2b2340', strokeThickness: 5 })
      .setOrigin(0.5);
    parts.push(t);
    const gfx = s.add.container(x, y, parts).setDepth(100).setVisible(this.isTouch);
    const p: Pedal = { id, x, y, r, gfx, bg, color, held: false };
    this.draw(p);
    this.pedals.push(p);
  }

  private draw(p: Pedal): void {
    p.bg.clear();
    // pixel-style round button: dark outline, face, light top band
    p.bg.fillStyle(0x1a1428, p.held ? 0.9 : 0.75).fillCircle(0, 0, p.r + 5);
    p.bg.fillStyle(p.color, p.held ? 1 : 0.88).fillCircle(0, 0, p.r);
    p.bg.fillStyle(0xffffff, p.held ? 0.15 : 0.35).fillEllipse(0, -p.r * 0.5, p.r * 1.2, p.r * 0.5);
    p.gfx.setScale(p.held ? 0.93 : 1);
  }

  private hit(p: Pedal, x: number, y: number): boolean {
    return Phaser.Math.Distance.Between(x, y, p.x, p.y) <= p.r * 1.3;
  }

  setTouch(on: boolean): void {
    this.isTouch = on;
    for (const p of this.pedals) p.gfx.setVisible(on);
  }

  get touch(): boolean {
    return this.isTouch;
  }

  update(): void {
    const pointers = this.scene.input.manager.pointers.filter((p) => p.isDown);
    for (const p of this.pedals) {
      let held = false;
      if (this.enabled && p.gfx.visible) {
        for (const ptr of pointers) {
          if (this.hit(p, ptr.x, ptr.y)) {
            held = true;
            break;
          }
        }
      }
      if (held !== p.held) {
        p.held = held;
        this.draw(p);
      }
    }
    // a touch anywhere on a desktop-detected device: show the pedals
    if (!this.isTouch && pointers.some((p) => p.wasTouch)) this.setTouch(true);
    VirtualPedals.throttle = this.pedals[1].held;
    VirtualPedals.brake = this.pedals[0].held;
  }

  releaseAll(): void {
    VirtualPedals.reset();
    for (const p of this.pedals) {
      p.held = false;
      this.draw(p);
    }
  }
}
