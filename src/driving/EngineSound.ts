import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';

/**
 * Continuous engine hum of a driving level (Web Audio, no file): its pitch follows
 * the speed and it growls louder under throttle. Silent when the sound is muted,
 * the game is paused, or audio is not unlocked yet.
 */
export class EngineSound {
  private ctx?: AudioContext;
  private osc?: OscillatorNode;
  private sub?: OscillatorNode;
  private gain?: GainNode;
  private filter?: BiquadFilterNode;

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
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 420;
    this.osc = ctx.createOscillator();
    this.osc.type = 'sawtooth';
    this.sub = ctx.createOscillator();
    this.sub.type = 'square';
    this.osc.connect(this.filter);
    this.sub.connect(this.filter);
    this.filter.connect(this.gain).connect(ctx.destination);
    this.osc.start();
    this.sub.start();
    return true;
  }

  /** speed01: 0..1 of the top speed. */
  update(speed01: number, throttle: boolean, running: boolean): void {
    if (Sfx.muted || !running) {
      this.setLevel(0);
      return;
    }
    if (!this.start()) return;
    const t = this.ctx!.currentTime;
    // two "gears": the pitch climbs, drops a little, climbs again
    const gear = speed01 < 0.45 ? speed01 / 0.45 : (speed01 - 0.35) / 0.65;
    const f = 38 + gear * 46 + speed01 * 20;
    this.osc!.frequency.setTargetAtTime(f, t, 0.08);
    this.sub!.frequency.setTargetAtTime(f / 2, t, 0.08);
    this.filter!.frequency.setTargetAtTime(throttle ? 650 : 380, t, 0.1);
    this.setLevel(throttle ? 0.085 : 0.05);
  }

  private setLevel(v: number): void {
    if (!this.ctx || !this.gain) return;
    this.gain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.12);
  }

  stop(): void {
    try {
      this.osc?.stop();
      this.sub?.stop();
      this.gain?.disconnect();
    } catch {
      /* already stopped */
    }
    this.ctx = this.osc = this.sub = this.gain = this.filter = undefined;
  }
}
