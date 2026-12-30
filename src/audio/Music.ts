import Phaser from 'phaser';
import { LEVEL_MUSIC, MUSIC_VOLUME, TITLE_MUSIC } from '../config/music';
import { bus, EV } from '../core/events';
import { Sfx } from './Sfx';

/**
 * Background music of the title screen and of the levels. The songs last over three minutes: they are
 * streamed by a single <audio> element (decoded in memory, each would take about
 * 70 MB) and only the current file is downloaded. The element goes through
 * the game's AudioContext, because iOS ignores `audio.volume`.
 */
let element: HTMLAudioElement | undefined;
let ctx: AudioContext | undefined;
let gain: GainNode | undefined;
/** Current file, or undefined when there is no music. */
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
  const volume = track === TITLE_MUSIC ? MUSIC_VOLUME.title : ended ? MUSIC_VOLUME.ended : MUSIC_VOLUME.level;
  if (ctx && gain) gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.3);
  else element.volume = volume;
  if (element.paused) void element.play().catch(() => {}); // refused: retried on the next key press / tap
}

/** Changes the song. The same one goes on without starting over. */
function change(scene: Phaser.Scene, next: string | undefined): void {
  const el = setup(scene);
  if (next !== track) {
    track = next;
    el.pause();
    if (next) el.src = next;
  }
  paused = false;
  ended = false;
}

export const Music = {
  /** Browsers keep the page silent until the first key press / tap. */
  isLocked(scene: Phaser.Scene): boolean {
    const sm = scene.sound as Phaser.Sound.BaseSoundManager & { context?: AudioContext };
    return sm.context ? sm.context.state === 'suspended' : sm.locked;
  },

  /** Called when a level starts. Restarting the same level lets its song go on. */
  playLevel(scene: Phaser.Scene, levelId: string): void {
    change(scene, LEVEL_MUSIC[levelId]);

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

  playTitle(scene: Phaser.Scene): void {
    change(scene, TITLE_MUSIC);
    sync();
  },
};
