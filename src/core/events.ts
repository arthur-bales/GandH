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
  soundMuted: 'sound-muted', // (muted: boolean)
  pauseRequested: 'pause-requested',
  // driving levels
  dialog: 'dialog', // (who: CharacterId | null, text)  null closes the bubble
  driveControls: 'drive-controls', // (visible: boolean)
  knockedChanged: 'knocked-changed', // (knocked, total)
  speedLimit: 'speed-limit', // (km/h | null)
  // boss fights
  bossShow: 'boss-show', // (name, hp, max)  the name card and the health bar appear
  bossHealth: 'boss-health', // (hp, max)
  bossHelp: 'boss-help', // (visible: boolean)
  gameOver: 'game-over', // (BossResult)
} as const;

export type ActiveCharacterPayload = CharacterId;
