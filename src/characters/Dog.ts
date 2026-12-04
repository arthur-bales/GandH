import Phaser from 'phaser';
import { Character } from './Character';

export class Dog extends Character {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, 'dog', x, y);
  }

  bark(onDone?: () => void): boolean {
    return this.playAction('bark', onDone);
  }

  sniff(onDone?: () => void): boolean {
    return this.playAction('sniff', onDone);
  }

  dig(onDone?: () => void): boolean {
    return this.playAction('dig', onDone);
  }
}
