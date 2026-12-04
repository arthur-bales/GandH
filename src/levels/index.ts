import type { LevelDefinition } from './types';
import { testLevel } from './testLevel';
import { forest1 } from './forest1';

/** Level registry — add the five final levels here. */
export const LEVELS: Record<string, LevelDefinition> = {
  [forest1.id]: forest1,
  [testLevel.id]: testLevel,
};

/** Started by the title screen's "Jouer" button. The test level stays reachable with ?level=test. */
export const FIRST_LEVEL = forest1.id;
