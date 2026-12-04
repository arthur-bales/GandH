import Phaser from 'phaser';
import { KEY_BINDINGS } from '../config/controls';
import { VirtualInput } from './VirtualInput';

/** One frame of player intent, independent of the input device. */
export interface InputFrame {
  moveX: -1 | 0 | 1;
  jumpHeld: boolean;
  jumpPressed: boolean;
  interactPressed: boolean;
  switchPressed: boolean;
  barkPressed: boolean;
  sniffPressed: boolean;
}

export const NO_INPUT: InputFrame = {
  moveX: 0,
  jumpHeld: false,
  jumpPressed: false,
  interactPressed: false,
  switchPressed: false,
  barkPressed: false,
  sniffPressed: false,
};

type Held = 'jump' | 'interact' | 'switchCharacter' | 'bark' | 'sniff';

/**
 * Merges keyboard and touch into an InputFrame. Edge detection ("pressed") is
 * done on the merged held state, plus key-down latches so very short taps are
 * never lost between two frames.
 */
export class InputManager {
  private keys = new Map<string, Phaser.Input.Keyboard.Key[]>();
  private prev: Record<Held, boolean> = { jump: false, interact: false, switchCharacter: false, bark: false, sniff: false };
  private latch: Record<Held, boolean> = { jump: false, interact: false, switchCharacter: false, bark: false, sniff: false };

  constructor(private scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) return;
    for (const [action, names] of Object.entries(KEY_BINDINGS)) {
      const list = names.map((n) => {
        const key = kb.addKey(Phaser.Input.Keyboard.KeyCodes[n as keyof typeof Phaser.Input.Keyboard.KeyCodes], true);
        if (action in this.latch) key.on('down', () => (this.latch[action as Held] = true));
        return key;
      });
      this.keys.set(action, list);
    }
  }

  isDown(action: string): boolean {
    return (this.keys.get(action) ?? []).some((k) => k.isDown);
  }

  /** True once when one of the keys bound to `action` was just pressed (keyboard only). */
  justDown(action: string): boolean {
    return (this.keys.get(action) ?? []).some((k) => Phaser.Input.Keyboard.JustDown(k));
  }

  read(): InputFrame {
    const left = this.isDown('left') || VirtualInput.left;
    const right = this.isDown('right') || VirtualInput.right;
    const held: Record<Held, boolean> = {
      jump: this.isDown('jump') || VirtualInput.jump,
      interact: this.isDown('interact') || VirtualInput.interact,
      switchCharacter: this.isDown('switchCharacter') || VirtualInput.switchCharacter,
      bark: this.isDown('bark') || VirtualInput.bark,
      sniff: this.isDown('sniff') || VirtualInput.sniff,
    };
    const pressed = (h: Held) => (held[h] && !this.prev[h]) || this.latch[h] || VirtualInput.taps.has(h);
    const frame: InputFrame = {
      moveX: left === right ? 0 : left ? -1 : 1,
      jumpHeld: held.jump,
      jumpPressed: pressed('jump'),
      interactPressed: pressed('interact'),
      switchPressed: pressed('switchCharacter'),
      barkPressed: pressed('bark'),
      sniffPressed: pressed('sniff'),
    };
    this.prev = held;
    for (const k of Object.keys(this.latch) as Held[]) this.latch[k] = false;
    VirtualInput.taps.clear();
    return frame;
  }

  destroy(): void {
    this.keys.clear();
    void this.scene;
  }
}
