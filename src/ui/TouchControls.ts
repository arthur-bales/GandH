import Phaser from 'phaser';
import { VirtualInput } from '../input/VirtualInput';

type ButtonId = 'left' | 'right' | 'jump' | 'interact' | 'switchCharacter' | 'bark' | 'sniff' | 'pause';

interface Button {
  id: ButtonId;
  x: number;
  y: number;
  r: number;
  gfx: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  color: number;
  /** Only shown on touch devices (switch & pause are always visible). */
  touchOnly: boolean;
  dogOnly?: boolean;
  held: boolean;
}

/**
 * On-screen buttons. Every pointer is polled each frame, so a finger can slide
 * from one button to another, and several buttons can be held at once.
 * Mouse clicks work too (switch / pause are also shown on desktop).
 */
export class TouchControls {
  private buttons: Button[] = [];
  private pausePrev = false;
  onPause?: () => void;
  enabled = true;

  constructor(private scene: Phaser.Scene, private isTouch: boolean) {
    const { width: W, height: H } = scene.scale;
    scene.input.addPointer(4);
    this.add('left', 110, H - 110, 66, '◀', 0xffffff, true);
    this.add('right', 270, H - 110, 66, '▶', 0xffffff, true);
    this.add('jump', W - 120, H - 120, 74, '⤒', 0x8ecae6, true);
    this.add('interact', W - 270, H - 90, 56, '✋', 0xffd166, true);
    this.add('sniff', W - 250, H - 230, 44, '👃', 0xb7e4c7, true, true);
    this.add('bark', W - 130, H - 270, 44, '🔊', 0xffadad, true, true);
    this.add('switchCharacter', W - 170, 56, 38, '⇄', 0xffffff, false);
    this.add('pause', W - 60, 56, 34, 'II', 0xffffff, false);
  }

  private add(id: ButtonId, x: number, y: number, r: number, label: string, color: number, touchOnly: boolean, dogOnly = false): void {
    const bg = this.scene.add.graphics();
    const txt = this.scene.add.text(0, 0, label, { fontFamily: 'system-ui, sans-serif', fontSize: `${Math.round(r * 0.75)}px`, fontStyle: 'bold', color: '#2b2340' }).setOrigin(0.5);
    const gfx = this.scene.add.container(x, y, [bg, txt]).setDepth(100);
    const b: Button = { id, x, y, r, gfx, bg, color, touchOnly, dogOnly, held: false };
    this.draw(b);
    gfx.setVisible(!touchOnly || this.isTouch);
    this.buttons.push(b);
  }

  private draw(b: Button): void {
    b.bg.clear();
    b.bg.fillStyle(0x2b2340, b.held ? 0.55 : 0.3).fillCircle(0, 0, b.r + 4);
    b.bg.fillStyle(b.color, b.held ? 1 : 0.8).fillCircle(0, 0, b.r);
    b.gfx.setScale(b.held ? 0.92 : 1);
  }

  setDogMode(isDog: boolean): void {
    for (const b of this.buttons) if (b.dogOnly) b.gfx.setVisible(this.isTouch && isDog);
  }

  setTouch(isTouch: boolean): void {
    this.isTouch = isTouch;
    for (const b of this.buttons) if (b.touchOnly && !b.dogOnly) b.gfx.setVisible(isTouch);
  }

  update(): void {
    const pointers = this.scene.input.manager.pointers.filter((p) => p.isDown);
    let pauseHeld = false;
    for (const b of this.buttons) {
      let held = false;
      if (this.enabled && b.gfx.visible) {
        for (const p of pointers) {
          if (Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y) <= b.r * 1.25) {
            held = true;
            if (p.wasTouch && !this.isTouch) this.setTouch(true);
            break;
          }
        }
      }
      if (held !== b.held) {
        b.held = held;
        this.draw(b);
      }
      if (b.id === 'pause') pauseHeld = held;
      else VirtualInput[b.id] = held;
    }
    if (pauseHeld && !this.pausePrev) this.onPause?.();
    this.pausePrev = pauseHeld;
  }

  releaseAll(): void {
    VirtualInput.reset();
    for (const b of this.buttons) {
      b.held = false;
      this.draw(b);
    }
  }
}
