import Phaser from 'phaser';
import { Character } from './Character';

export class Human extends Character {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, 'human', x, y);
  }

  /** Generic "use" action (lever, switch…). `onDone` fires when the animation ends. */
  use(onDone: () => void): boolean {
    return this.playAction('interact', onDone);
  }
}
