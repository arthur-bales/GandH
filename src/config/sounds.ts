import type { SfxName } from '../audio/Sfx';

/**
 * Real recordings (public/assets/sounds, cut by tools/process_sounds.py).
 * An effect that is not listed here is synthesised (src/audio/Sfx.ts).
 */
interface Recording {
  /** Files to choose from: a different take is played each time. */
  takes: string[];
  volume: number;
  /** Pitch correction of the recording (the growl comes from a bigger dog than the chihuahua). */
  pitch?: number;
  /** Also play the synth at this volume. */
  synth?: number;
  /** Random pitch spread (0.05 = ±5 %): keeps the most frequent effects from sounding mechanical. */
  vary?: number;
}

export const RECORDINGS: Partial<Record<SfxName, Recording>> = {
  bark: { takes: ['bark_1', 'bark_2', 'bark_3'], volume: 0.6 },
  hurt: { takes: ['hurt_1', 'hurt_2'], volume: 0.5 },
  growl: { takes: ['growl_1', 'growl_2', 'growl_3'], volume: 0.6, pitch: 1.2 },
  yelp: { takes: ['yelp_1', 'yelp_2'], volume: 0.55 },
  // the soft chime keeps the "collected" feedback on top of the crunch
  biscuit: { takes: ['biscuit_1', 'biscuit_2'], volume: 0.35, synth: 0.35, vary: 0.05 },
  snap: { takes: ['snap'], volume: 0.5 },
  jump: { takes: ['jump_1', 'jump_2'], volume: 0.3, vary: 0.05 },
  whoosh: { takes: ['whoosh'], volume: 0.5 },
  bounce: { takes: ['bounce'], volume: 0.4 },
  bonk: { takes: ['bonk_1', 'bonk_2'], volume: 0.55, vary: 0.06 },
  hit: { takes: ['hit_1', 'hit_2', 'hit_3'], volume: 0.6, vary: 0.06 },
  dig: { takes: ['dig'], volume: 0.45 },
  land: { takes: ['land'], volume: 0.45 },
  door: { takes: ['door'], volume: 0.4 },
  thud: { takes: ['thud_1', 'thud_2'], volume: 0.5, vary: 0.06 },
  // very quiet: heard several times per second
  step: { takes: ['step_1', 'step_2', 'step_3', 'step_4', 'step_5'], volume: 0.18, vary: 0.08 },
  skid: { takes: ['skid_1', 'skid_2', 'skid_3'], volume: 0.5 },
  honk: { takes: ['honk'], volume: 0.4 },
  engine: { takes: ['engine'], volume: 0.5 },
  flash: { takes: ['flash'], volume: 0.4 },
  victory: { takes: ['victory'], volume: 0.4 },
  defeat: { takes: ['defeat'], volume: 0.4 },
};

/** Loops of the driving level (src/driving/EngineSound.ts). */
export const ENGINE_LOOPS = {
  slow: 'engine_slow',
  high: 'engine_high',
  /** Length of the seamless window inside the files (LOOP_SECONDS in tools/process_sounds.py). */
  seconds: 3,
};

export const soundKey = (file: string): string => `sfx_${file}`;

export const SOUND_FILES: string[] = [
  ...Object.values(RECORDINGS).flatMap((r) => r.takes),
  ENGINE_LOOPS.slow,
  ENGINE_LOOPS.high,
];
