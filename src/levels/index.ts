import type { LevelDefinition } from './types';
import { testLevel } from './testLevel';

/** Level registry — add the five final levels here. */
export const LEVELS: Record<string, LevelDefinition> = {
  [testLevel.id]: testLevel,
};

export const FIRST_LEVEL = testLevel.id;
