import type { LevelDefinition } from './types';
import { testLevel } from './testLevel';
import { forest1 } from './forest1';
import { forest2 } from './forest2';

/** Level registry — add the five final levels here. */
export const LEVELS: Record<string, LevelDefinition> = {
  [forest1.id]: forest1,
  [forest2.id]: forest2,
  [testLevel.id]: testLevel,
};

/** Started by the title screen's "Jouer" button. The test level stays reachable with ?level=test. */
export const FIRST_LEVEL = forest1.id;

/** Story order (title screen level buttons, "Jouer" continues at the last unlocked one). */
export const LEVEL_ORDER: string[] = [forest1.id, forest2.id];
