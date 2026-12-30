import Phaser from 'phaser';
import { DEPTH } from '../config/gameConfig';
import { CameraController } from './CameraController';
import { Sfx } from '../audio/Sfx';
import { bus, EV } from '../core/events';
import type { Character } from '../characters/Character';
import type { CharacterId } from '../config/characters';

/**
 * Owns the playable characters: which one is controlled, switching (TAB / button),
 * active-character indicator and camera following.
 */
export class CharacterManager {
  private index = 0;
  private arrow: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    readonly characters: Character[],
    startId: CharacterId,
    private camera: CameraController,
  ) {
    this.index = Math.max(0, characters.findIndex((c) => c.id === startId));
    this.arrow = scene.add.image(0, 0, 'arrow').setDepth(DEPTH.prompts);
    this.apply(false);
    this.camera.follow(this.active, true);
  }

  get active(): Character {
    return this.characters[this.index];
  }

  get inactive(): Character[] {
    return this.characters.filter((c) => c !== this.active);
  }

  byId(id: CharacterId): Character | undefined {
    return this.characters.find((c) => c.id === id);
  }

  switchNext(): void {
    if (this.characters.length < 2) return;
    this.index = (this.index + 1) % this.characters.length;
    this.apply(true);
  }

  private apply(withEffect: boolean): void {
    const a = this.active;
    this.characters.forEach((c) => c.setActiveCharacter(c === a));
    this.arrow.setTint(a.def.uiColor);
    this.camera.follow(a);
    bus.emit(EV.activeCharacterChanged, a.id);
    if (!withEffect) return;
    // discreet switch effect: expanding ring + quick bounce of the selected character
    const ring = this.scene.add.image(a.x, a.y - a.def.body.height / 2, 'ring').setTint(a.def.uiColor).setScale(0.15).setDepth(DEPTH.effects);
    this.scene.tweens.add({ targets: ring, scale: 0.9, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    a.squash.kick(-0.12);
    Sfx.play(this.scene, 'switch', { pitch: a.id === 'human' ? 0.8 : 1.1 });
  }

  /** End of the level: nobody is controlled any more. */
  hideArrow(): void {
    this.arrow.setVisible(false);
  }

  /** Arrow above the active character + camera. */
  update(time: number, dt: number): void {
    const a = this.active;
    const top = a.y - (a.debugBodyOnly ? a.def.body.height : a.def.visualHeight);
    this.arrow.setPosition(a.x, top - 22 + Math.sin(time / 180) * 4);
    this.camera.update(dt);
  }
}
