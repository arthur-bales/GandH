import Phaser from 'phaser';
import { RECORDINGS, soundKey } from '../config/sounds';
import { bus, EV } from '../core/events';

/**
 * Sound effects. Most are real recordings, listed in `src/config/sounds.ts`.
 * An effect without a recording, or whose file failed to load, is synthesised
 * with the Web Audio API (retro blips and noise bursts).
 * Music: src/audio/Music.ts.
 */
export type SfxName =
  | 'biscuit' | 'jump' | 'bounce' | 'dig' | 'bark' | 'engine' | 'bonk' | 'land' | 'door' | 'thud' | 'skid' | 'honk' | 'flash'
  | 'step' | 'lever' | 'gate' | 'checkpoint' | 'switch' | 'sniff' | 'reveal' | 'scrape' | 'click'
  | 'growl' | 'snap' | 'whoosh' | 'hit' | 'yelp' | 'hurt' | 'victory' | 'defeat';

interface PlayOptions {
  /** Pitch multiplier (e.g. the human jumps lower than the dog). */
  pitch?: number;
  volume?: number;
  /** Extra pitch of the synthesised layer only (the chime of a series of biscuits). */
  chime?: number;
}

const MASTER_VOLUME = 0.32;
const STORAGE_KEY = 'gh_sfx_muted';

let muted = false;
try {
  muted = window.localStorage.getItem(STORAGE_KEY) === '1';
} catch {
  /* storage unavailable (private mode…): not muted */
}

/** Names of the last played effects (read by the automated tests). */
const log: SfxName[] = [];
(window as unknown as { __sfxLog?: SfxName[] }).__sfxLog = log;

const lastPlayed = new Map<SfxName, number>();
/** Last take of each recording, so the same one is not played twice in a row. */
const lastTake = new Map<SfxName, string>();
/** Recordings being played: cut short when the player turns the sound off. */
const playing = new Set<Phaser.Sound.BaseSound>();
let noiseBuffer: AudioBuffer | null = null;
let master: GainNode | null = null;

interface ToneOptions {
  type: OscillatorType;
  f0: number;
  f1?: number;
  at?: number;
  dur: number;
  vol: number;
  /** Optional band-pass filter centre (gives the "voice" of the bark). */
  band?: { freq: number; q: number };
}

function out(ctx: AudioContext): AudioNode {
  if (!master || master.context !== ctx) {
    master = ctx.createGain();
    master.gain.value = MASTER_VOLUME;
    master.connect(ctx.destination);
  }
  return master;
}

function tone(ctx: AudioContext, o: ToneOptions, pitch: number, volume: number): void {
  const t = ctx.currentTime + (o.at ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = o.type;
  osc.frequency.setValueAtTime(o.f0 * pitch, t);
  if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1 * pitch, t + o.dur);
  const v = o.vol * volume;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  let node: AudioNode = osc;
  if (o.band) {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = o.band.freq * pitch;
    f.Q.value = o.band.q;
    osc.connect(f);
    node = f;
  }
  node.connect(g).connect(out(ctx));
  osc.start(t);
  osc.stop(t + o.dur + 0.02);
}

function noise(ctx: AudioContext, at: number, dur: number, vol: number, freq: number, q: number): void {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out(ctx));
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

const SYNTH: Record<SfxName, (ctx: AudioContext, p: number, v: number) => void> = {
  // two quick rising blips + a tiny sparkle
  biscuit: (ctx, p, v) => {
    tone(ctx, { type: 'square', f0: 988, dur: 0.07, vol: 0.5 }, p, v);
    tone(ctx, { type: 'square', f0: 1319, dur: 0.16, vol: 0.5, at: 0.07 }, p, v);
    tone(ctx, { type: 'triangle', f0: 2637, f1: 3136, dur: 0.18, vol: 0.25, at: 0.07 }, p, v);
  },
  // paw / shoe on the grass (fallback of the recording)
  step: (ctx, p, v) => noise(ctx, 0, 0.05, 0.25 * v, 900 * p, 0.8),
  // wooden clack
  lever: (ctx, p, v) => {
    noise(ctx, 0, 0.05, 0.6 * v, 1400 * p, 1.2);
    tone(ctx, { type: 'square', f0: 240, f1: 120, dur: 0.09, vol: 0.4, at: 0.03 }, p, v);
  },
  // heavy stone sliding, then settling
  gate: (ctx, p, v) => {
    for (let i = 0; i < 6; i++) noise(ctx, i * 0.1, 0.16, 0.5 * v, (240 - i * 12) * p, 0.8);
    tone(ctx, { type: 'sine', f0: 62, f1: 44, dur: 0.62, vol: 0.55 }, p, v);
    tone(ctx, { type: 'sine', f0: 120, f1: 45, dur: 0.18, vol: 0.7, at: 0.6 }, p, v);
  },
  // checkpoint: three soft rising notes
  checkpoint: (ctx, p, v) => {
    [659, 880, 1319].forEach((f, i) => tone(ctx, { type: 'triangle', f0: f, dur: i === 2 ? 0.45 : 0.16, vol: 0.4, at: i * 0.09 }, p, v));
  },
  // from one character to the other
  switch: (ctx, p, v) => {
    tone(ctx, { type: 'triangle', f0: 440, f1: 660, dur: 0.07, vol: 0.4 }, p, v);
    tone(ctx, { type: 'triangle', f0: 660, f1: 880, dur: 0.1, vol: 0.35, at: 0.06 }, p, v);
  },
  // three short breaths
  sniff: (ctx, p, v) => {
    for (let i = 0; i < 3; i++) noise(ctx, i * 0.14, 0.09, 0.32 * v, (2200 + i * 350) * p, 1.1);
  },
  // something hidden appears
  reveal: (ctx, p, v) => {
    [784, 988, 1175, 1568].forEach((f, i) => tone(ctx, { type: 'triangle', f0: f, dur: 0.2, vol: 0.3, at: i * 0.06 }, p, v));
  },
  // stone block pushed on the ground
  scrape: (ctx, p, v) => noise(ctx, 0, 0.26, 0.42 * v, 320 * p, 0.7),
  // menu button
  click: (ctx, p, v) => tone(ctx, { type: 'square', f0: 520, f1: 780, dur: 0.06, vol: 0.22 }, p, v),
  // classic rising "boop"
  jump: (ctx, p, v) => {
    tone(ctx, { type: 'square', f0: 250, f1: 640, dur: 0.17, vol: 0.38 }, p, v);
    tone(ctx, { type: 'triangle', f0: 125, f1: 320, dur: 0.17, vol: 0.3 }, p, v);
  },
  // springy "boing" (mushrooms)
  bounce: (ctx, p, v) => {
    tone(ctx, { type: 'triangle', f0: 190, f1: 820, dur: 0.34, vol: 0.5 }, p, v);
    tone(ctx, { type: 'square', f0: 380, f1: 1500, dur: 0.28, vol: 0.18 }, p, v);
  },
  // paw scratches in the dirt: noise bursts + dull thumps
  dig: (ctx, p, v) => {
    for (let i = 0; i < 5; i++) {
      const at = i * 0.15;
      noise(ctx, at, 0.11, 0.55 * v, 1500 * p, 0.9);
      tone(ctx, { type: 'sine', f0: 110, f1: 55, dur: 0.1, vol: 0.45, at }, p, v);
    }
  },
  // van engine: starter cough, then a rumble rising as it drives away
  engine: (ctx, p, v) => {
    for (let i = 0; i < 3; i++) noise(ctx, i * 0.09, 0.07, 0.35 * v, 300, 1.2);
    tone(ctx, { type: 'sawtooth', f0: 48, f1: 95, dur: 1.6, vol: 0.5, at: 0.3, band: { freq: 260, q: 1.4 } }, p, v);
    tone(ctx, { type: 'square', f0: 24, f1: 48, dur: 1.6, vol: 0.22, at: 0.3 }, p, v);
  },
  // cartoon collision: dull thump + springy "boing" going up
  bonk: (ctx, p, v) => {
    noise(ctx, 0, 0.09, 0.6 * v, 700, 0.9);
    tone(ctx, { type: 'sine', f0: 160, f1: 60, dur: 0.16, vol: 0.8 }, p, v);
    tone(ctx, { type: 'triangle', f0: 260, f1: 980, dur: 0.32, vol: 0.45, at: 0.05 }, p, v);
    tone(ctx, { type: 'square', f0: 520, f1: 1960, dur: 0.22, vol: 0.12, at: 0.05 }, p, v);
  },
  // van landing / bumping into something: suspension thud
  land: (ctx, p, v) => {
    noise(ctx, 0, 0.12, 0.5 * v, 400, 0.8);
    tone(ctx, { type: 'sine', f0: 110, f1: 45, dur: 0.2, vol: 0.7 }, p, v);
  },
  // van door closing
  door: (ctx, p, v) => SYNTH.land(ctx, p, v),
  // someone landing on their feet
  thud: (ctx, p, v) => SYNTH.land(ctx, p, v),
  // tyres screeching (short, retriggered while braking)
  skid: (ctx, p, v) => {
    tone(ctx, { type: 'sawtooth', f0: 1250, f1: 1100, dur: 0.12, vol: 0.12, band: { freq: 2200, q: 6 } }, p, v);
    noise(ctx, 0, 0.12, 0.18 * v, 3200, 3);
  },
  // two-tone van horn ("tuut-tuut")
  honk: (ctx, p, v) => {
    for (const at of [0, 0.2]) {
      tone(ctx, { type: 'square', f0: 392, dur: 0.16, vol: 0.32, at, band: { freq: 900, q: 1.2 } }, p, v);
      tone(ctx, { type: 'square', f0: 494, dur: 0.16, vol: 0.28, at, band: { freq: 900, q: 1.2 } }, p, v);
    }
  },
  // speed camera: camera click + whine
  flash: (ctx, p, v) => {
    noise(ctx, 0, 0.05, 0.5 * v, 5000, 1);
    tone(ctx, { type: 'sine', f0: 2400, f1: 900, dur: 0.4, vol: 0.25, at: 0.04 }, p, v);
  },
  // "ouaf": voiced growl through a band-pass + a short breath of noise
  bark: (ctx, p, v) => {
    noise(ctx, 0, 0.05, 0.4 * v, 2500, 0.8);
    tone(ctx, { type: 'sawtooth', f0: 430, f1: 215, dur: 0.17, vol: 0.85, band: { freq: 950, q: 2.2 } }, p, v);
    tone(ctx, { type: 'square', f0: 215, f1: 110, dur: 0.14, vol: 0.25, at: 0.01 }, p, v);
  },
  // boss: low rolling growl (rough sawtooth wobbling through a band-pass)
  growl: (ctx, p, v) => {
    for (let i = 0; i < 6; i++) tone(ctx, { type: 'sawtooth', f0: 92 + (i % 2) * 14, f1: 80 + (i % 2) * 10, dur: 0.11, vol: 0.55, at: i * 0.09, band: { freq: 420, q: 1.6 } }, p, v);
    noise(ctx, 0, 0.55, 0.12 * v, 600, 0.7);
  },
  // jaws snapping shut
  snap: (ctx, p, v) => {
    noise(ctx, 0, 0.04, 0.7 * v, 3800, 1.4);
    tone(ctx, { type: 'square', f0: 900, f1: 300, dur: 0.06, vol: 0.35 }, p, v);
    tone(ctx, { type: 'sine', f0: 220, f1: 90, dur: 0.08, vol: 0.5, at: 0.02 }, p, v);
  },
  // charge: rising air whoosh + claws scrabbling
  whoosh: (ctx, p, v) => {
    noise(ctx, 0, 0.45, 0.45 * v, 900, 0.6);
    for (let i = 0; i < 4; i++) noise(ctx, i * 0.06, 0.03, 0.3 * v, 4200, 2);
    tone(ctx, { type: 'triangle', f0: 180, f1: 520, dur: 0.4, vol: 0.18 }, p, v);
  },
  // Harley lands a hit: cartoon "paf"
  hit: (ctx, p, v) => {
    noise(ctx, 0, 0.07, 0.8 * v, 1800, 0.9);
    tone(ctx, { type: 'square', f0: 320, f1: 120, dur: 0.12, vol: 0.4 }, p, v);
    tone(ctx, { type: 'triangle', f0: 880, f1: 1320, dur: 0.1, vol: 0.25, at: 0.04 }, p, v);
  },
  // small dog yelp ("kaï !")
  yelp: (ctx, p, v) => {
    tone(ctx, { type: 'sawtooth', f0: 980, f1: 1500, dur: 0.07, vol: 0.4, band: { freq: 1500, q: 3 } }, p, v);
    tone(ctx, { type: 'sawtooth', f0: 1500, f1: 700, dur: 0.16, vol: 0.45, at: 0.07, band: { freq: 1300, q: 3 } }, p, v);
  },
  // Harley gets hurt: falling whimper
  hurt: (ctx, p, v) => {
    noise(ctx, 0, 0.06, 0.5 * v, 1200, 1);
    tone(ctx, { type: 'triangle', f0: 760, f1: 330, dur: 0.3, vol: 0.5, band: { freq: 800, q: 2 } }, p, v);
  },
  // win: short rising arpeggio
  victory: (ctx, p, v) => {
    [523, 659, 784, 1047].forEach((f, i) => tone(ctx, { type: 'square', f0: f, dur: i === 3 ? 0.4 : 0.12, vol: 0.22, at: i * 0.12 }, p, v));
    [262, 330, 392, 523].forEach((f, i) => tone(ctx, { type: 'triangle', f0: f, dur: i === 3 ? 0.42 : 0.13, vol: 0.3, at: i * 0.12 }, p, v));
  },
  // lose: sad trombone "wah-wah-waaah"
  defeat: (ctx, p, v) => {
    [392, 370, 349].forEach((f, i) => tone(ctx, { type: 'sawtooth', f0: f, f1: f * 0.98, dur: 0.3, vol: 0.28, at: i * 0.34, band: { freq: 900, q: 1.2 } }, p, v));
    tone(ctx, { type: 'sawtooth', f0: 330, f1: 290, dur: 0.8, vol: 0.28, at: 1.02, band: { freq: 900, q: 1.2 } }, p, v);
  },
};

/** Plays a take of the recorded effect. False when none is loaded. */
function playRecording(scene: Phaser.Scene, name: SfxName, pitch: number, volume: number): boolean {
  const loaded = (RECORDINGS[name]?.takes ?? []).filter((f) => scene.cache.audio.exists(soundKey(f)));
  if (!loaded.length) return false;
  const others = loaded.filter((f) => f !== lastTake.get(name));
  const take = Phaser.Utils.Array.GetRandom(others.length ? others : loaded);
  lastTake.set(name, take);
  const spread = RECORDINGS[name]!.vary ?? 0;
  const vary = 1 + (Math.random() * 2 - 1) * spread;
  const sound = scene.sound.add(soundKey(take), { volume: volume * RECORDINGS[name]!.volume, rate: pitch * (RECORDINGS[name]!.pitch ?? 1) * vary });
  playing.add(sound);
  sound.once(Phaser.Sound.Events.COMPLETE, () => sound.destroy());
  sound.once(Phaser.Sound.Events.DESTROY, () => playing.delete(sound));
  sound.play();
  return true;
}

export const Sfx = {
  get muted(): boolean {
    return muted;
  },

  setMuted(on: boolean): void {
    muted = on;
    if (on) for (const s of [...playing]) s.destroy();
    try {
      window.localStorage.setItem(STORAGE_KEY, on ? '1' : '0');
    } catch {
      /* ignore */
    }
    bus.emit(EV.soundMuted, on);
  },

  play(scene: Phaser.Scene, name: SfxName, opts: PlayOptions = {}): void {
    log.push(name);
    if (log.length > 60) log.shift();
    if (muted) return;
    const now = performance.now();
    if (now - (lastPlayed.get(name) ?? -1e9) < (name === 'skid' ? 110 : 45)) return; // never stack the same sound within a frame or two
    lastPlayed.set(name, now);

    const volume = opts.volume ?? 1;
    const pitch = opts.pitch ?? 1;
    const sm = scene.sound as Phaser.Sound.BaseSoundManager & { context?: AudioContext };
    const ctx = sm.context;
    if (!ctx) { // HTML5-audio fallback: no synth
      if (!sm.locked) playRecording(scene, name, pitch, volume);
      return;
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (ctx.state !== 'running') return; // still locked: wait for the first key press / tap
    const recorded = playRecording(scene, name, pitch, volume);
    const synth = recorded ? RECORDINGS[name]?.synth ?? 0 : 1;
    if (synth > 0) SYNTH[name](ctx, pitch * (opts.chime ?? 1), volume * synth);
  },
};
