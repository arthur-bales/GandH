import Phaser from 'phaser';

/** Held state of the on-screen pedals (written by PedalControls in the HUD scene). */
export const VirtualPedals = {
  throttle: false,
  brake: false,
  /** Horn taps since the last read (a quick tap between two frames still counts). */
  hornTaps: 0,
  reset(): void {
    this.throttle = this.brake = false;
    this.hornTaps = 0;
  },
};

/** One frame of driver intent, whatever the device. */
export interface DriveFrame {
  throttle: boolean;
  brake: boolean;
  hornPressed: boolean;
}

export const NO_DRIVE: DriveFrame = { throttle: false, brake: false, hornPressed: false };

/** Keyboard bindings of the driving levels (QWERTY + AZERTY). Pause (P / Échap) is handled by the HUD. */
const KEYS = {
  throttle: ['RIGHT', 'D'],
  brake: ['LEFT', 'A', 'Q'],
  horn: ['SPACE'],
} as const;

/** Merges keyboard and touch pedals into a DriveFrame. */
export class DrivingInput {
  private keys: Record<keyof typeof KEYS, Phaser.Input.Keyboard.Key[]> = { throttle: [], brake: [], horn: [] };
  private hornLatch = false;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) return;
    for (const [action, names] of Object.entries(KEYS) as [keyof typeof KEYS, readonly string[]][]) {
      this.keys[action] = names.map((n) => {
        const k = kb.addKey(Phaser.Input.Keyboard.KeyCodes[n as keyof typeof Phaser.Input.Keyboard.KeyCodes], true);
        if (action === 'horn') k.on('down', () => (this.hornLatch = true));
        return k;
      });
    }
  }

  private down(a: keyof typeof KEYS): boolean {
    return this.keys[a].some((k) => k.isDown);
  }

  /** True when a keyboard key was used last (the HUD hides the pedals then). */
  get anyKeyDown(): boolean {
    return this.down('throttle') || this.down('brake');
  }

  read(): DriveFrame {
    const f: DriveFrame = {
      throttle: this.down('throttle') || VirtualPedals.throttle,
      brake: this.down('brake') || VirtualPedals.brake,
      hornPressed: this.hornLatch || VirtualPedals.hornTaps > 0,
    };
    this.hornLatch = false;
    VirtualPedals.hornTaps = 0;
    return f;
  }
}
