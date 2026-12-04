import Phaser from 'phaser';
import type { CharacterId } from '../config/characters';

/** Global event bus shared by the game and UI scenes. */
export const bus = new Phaser.Events.EventEmitter();

export const EV = {
  biscuitsChanged: 'biscuits-changed', // (collected, total)
  activeCharacterChanged: 'active-character-changed', // (CharacterId)
  levelReady: 'level-ready', // (levelName)
  levelComplete: 'level-complete', // ({collected,total,time})
  healthChanged: 'health-changed', // (CharacterId, hp, max)
  prompt: 'prompt', // (text | null)
  toast: 'toast', // (text)
  pauseRequested: 'pause-requested',
} as const;

export type ActiveCharacterPayload = CharacterId;
