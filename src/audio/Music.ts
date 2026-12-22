import Phaser from 'phaser';
import { LEVEL_MUSIC, MUSIC_VOLUME } from '../config/music';
import { bus, EV } from '../core/events';
import { Sfx } from './Sfx';

/**
 * Background music of the levels. The songs last over three minutes: they are
 * streamed by a single <audio> element (decoded in memory, each would take about
 * 70 MB) and only the current level's file is downloaded. The element goes through
 * the game's AudioContext, because iOS ignores `audio.volume`.
 */
let element: HTMLAudioElement | undefined;
let ctx: AudioContext | undefined;
let gain: GainNode | undefined;
/** File of the current level, or undefined when there is no music. */
let track: string | undefined;
let paused = false;
let ended = false;

function setup(scene: Phaser.Scene): HTMLAudioElement {
  if (element) return element;
  element = new Audio();
  element.loop = true;
  ctx = (scene.sound as Phaser.Sound.BaseSoundManager & { context?: AudioContext }).context;
  if (ctx) {
    gain = ctx.createGain();
    gain.gain.value = 0;
    ctx.createMediaElementSource(element).connect(gain).connect(ctx.destination);
    // Phaser suspends the context when the window loses the focus: the song waits too
    ctx.addEventListener('statechange', sync);
  }
  bus.on(EV.soundMuted, sync);
  const onEnd = () => {
    ended = true;
    sync();
  };
  bus.on(EV.levelComplete, onEnd);
  bus.on(EV.gameOver, onEnd);
  // browsers may refuse to start before a key press / tap: try again on each one
  for (const type of ['pointerup', 'touchend', 'keydown']) window.addEventListener(type, sync);
  return element;
}

/** Applies the current state (level, pause, sound option, focus) to the audio element. */
function sync(): void {
  if (!element) return;
  const audible = track !== undefined && !paused && !Sfx.muted && (!ctx || ctx.state === 'running');
  if (!audible) {
    element.pause();
    return;
  }
  const volume = ended ? MUSIC_VOLUME.ended : MUSIC_VOLUME.level;
  if (ctx && gain) gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.3);
  else element.volume = volume;
  if (element.paused) void element.play().catch(() => {}); // refused: retried on the next key press / tap
}

export const Music = {
  /** Called when a level starts. Restarting the same level lets its song go on. */
  playLevel(scene: Phaser.Scene, levelId: string): void {
    const el = setup(scene);
    const next = LEVEL_MUSIC[levelId];
    if (next !== track) {
      track = next;
      el.pause();
      if (next) el.src = next;
    }
    paused = false;
    ended = false;

    const onPause = () => {
      paused = true;
      sync();
    };
    const onResume = () => {
      paused = false;
      sync();
    };
    const { PAUSE, RESUME, SHUTDOWN } = Phaser.Scenes.Events;
    scene.events.on(PAUSE, onPause);
    scene.events.on(RESUME, onResume);
    scene.events.once(SHUTDOWN, () => {
      scene.events.off(PAUSE, onPause); // the scene's emitter outlives restarts
      scene.events.off(RESUME, onResume);
    });
    sync();
  },

  /** Back to the title screen. */
  stop(): void {
    track = undefined;
    sync();
  },
};
