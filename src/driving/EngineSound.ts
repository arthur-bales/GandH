import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { ENGINE_LOOPS, soundKey } from '../config/sounds';

interface Loop {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/**
 * Continuous engine sound of a driving level: two recorded loops (idle and high
 * revs) that follow the speed, louder under throttle. Silent when the sound is
 * muted, the game is paused, or audio is not unlocked yet.
 */
export class EngineSound {
  private ctx?: AudioContext;
  private gain?: GainNode;
  private slow?: Loop;
  private high?: Loop;

  constructor(private scene: Phaser.Scene) {
    const mute = () => this.setLevel(0);
    scene.events.on(Phaser.Scenes.Events.PAUSE, mute);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.PAUSE, mute); // the scene's emitter outlives restarts
      this.stop();
    });
  }

  private start(): boolean {
    if (this.ctx) return true;
    const ctx = (this.scene.sound as Phaser.Sound.BaseSoundManager & { context?: AudioContext }).context;
    if (!ctx || ctx.state !== 'running') return false;
    const slow = this.scene.cache.audio.get(soundKey(ENGINE_LOOPS.slow)) as AudioBuffer | undefined;
    const high = this.scene.cache.audio.get(soundKey(ENGINE_LOOPS.high)) as AudioBuffer | undefined;
    if (!slow || !high) return false;
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(ctx.destination);
    this.slow = this.loop(ctx, slow);
    this.high = this.loop(ctx, high);
    return true;
  }

  private loop(ctx: AudioContext, buffer: AudioBuffer): Loop {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = (buffer.duration - ENGINE_LOOPS.seconds) / 2; // away from the silent ends of the MP3
    source.loopEnd = source.loopStart + ENGINE_LOOPS.seconds;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(this.gain!);
    source.start(0, source.loopStart);
    return { source, gain };
  }

  /** speed01: 0..1 of the top speed. */
  update(speed01: number, throttle: boolean, running: boolean): void {
    if (Sfx.muted || !running) {
      this.setLevel(0);
      return;
    }
    if (!this.start()) return;
    const t = this.ctx!.currentTime;
    // two "gears": the revs climb, drop a little, climb again
    const gear = speed01 < 0.45 ? speed01 / 0.45 : (speed01 - 0.35) / 0.65;
    const revs = Phaser.Math.Clamp(gear * 0.7 + speed01 * 0.3, 0, 1);
    this.slow!.source.playbackRate.setTargetAtTime(0.9 + revs * 0.5, t, 0.08);
    this.high!.source.playbackRate.setTargetAtTime(0.75 + revs * 0.4, t, 0.08);
    this.slow!.gain.gain.setTargetAtTime(Math.cos((revs * Math.PI) / 2), t, 0.1);
    this.high!.gain.gain.setTargetAtTime(Math.sin((revs * Math.PI) / 2), t, 0.1);
    this.setLevel(throttle ? 0.22 : 0.13);
  }

  private setLevel(v: number): void {
    if (!this.ctx || !this.gain) return;
    this.gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.12);
  }

  stop(): void {
    try {
      this.slow?.source.stop();
      this.high?.source.stop();
      this.gain?.disconnect();
    } catch {
      /* already stopped */
    }
    this.ctx = this.gain = this.slow = this.high = undefined;
  }
}
