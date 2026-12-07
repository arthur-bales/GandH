import type { BossLevelDefinition, DrivingLevelDefinition, LevelDefinition } from './types';
import { testLevel } from './testLevel';
import { forest1 } from './forest1';
import { forest2 } from './forest2';
import { road3 } from './road3';
import { level4 } from './level4';

/** Platformer levels (GameScene). */
export const LEVELS: Record<string, LevelDefinition> = {
  [forest1.id]: forest1,
  [forest2.id]: forest2,
  [testLevel.id]: testLevel,
};

/** Driving levels (DriveScene). */
export const DRIVING_LEVELS: Record<string, DrivingLevelDefinition> = {
  [road3.id]: road3,
};

/** Boss fights (BossScene). */
export const BOSS_LEVELS: Record<string, BossLevelDefinition> = {
  [level4.id]: level4,
};

/** Started by the title screen's "Jouer" button. The test level stays reachable with ?level=test. */
export const FIRST_LEVEL = forest1.id;

/** Story order (title screen level buttons, "Jouer" continues at the last unlocked one). */
export const LEVEL_ORDER: string[] = [forest1.id, forest2.id, road3.id, level4.id];

/** Scene that plays a level ('Game' = platformer, 'Drive' = driving, 'Boss' = boss fight), or undefined if it does not exist yet. */
export function sceneForLevel(id: string): 'Game' | 'Drive' | 'Boss' | undefined {
  if (LEVELS[id]) return 'Game';
  if (DRIVING_LEVELS[id]) return 'Drive';
  if (BOSS_LEVELS[id]) return 'Boss';
  return undefined;
}
