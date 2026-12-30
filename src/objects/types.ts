import type Phaser from 'phaser';
import type { Character } from '../characters/Character';

/** Something that can be switched on/off by a lever, a bark, etc. */
export interface Activatable {
  readonly id: string;
  setActivated(on: boolean): void;
  readonly activated: boolean;
}

/** Something the active character can use with the interaction button. */
export interface Interactable {
  /** World-space area in which the interaction is available. */
  readonly area: Phaser.Geom.Rectangle;
  /** Where the prompt bubble is displayed. */
  readonly promptPosition: Phaser.Math.Vector2;
  /** Can only be used with both feet on the ground (asked for in the air: done on landing). */
  readonly needsGround?: boolean;
  canInteract(c: Character): boolean;
  promptText(c: Character): string;
  interact(c: Character): void;
}
