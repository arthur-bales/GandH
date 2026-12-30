import Phaser from 'phaser';
import { illustratedEndScreen, storyPage } from '../ui/EndScreen';
import { lig } from '../ui/lig';
import { isLeaving, leave } from '../ui/transition';
import { Sfx } from '../audio/Sfx';
import { FONT } from '../config/gameConfig';
import { bus, EV } from '../core/events';
import { safeSides } from '../ui/safeArea';
import { CHARACTERS, type CharacterId } from '../config/characters';
import { SPRITE_MANIFESTS, textureKey } from '../config/animations';
import { DRIVING, KMH } from '../config/driving';
import { ROAD, villainFrame } from '../config/road';
import { sceneForLevel } from '../levels';
import { PedalControls } from '../ui/PedalControls';
import { pixelPanel, type PanelButton } from '../ui/Panel';
import { Toast } from '../ui/Toast';
import { VirtualPedals } from '../driving/DrivingInput';
import type { DriveResult, DriveScene } from './DriveScene';

const DARK = 0x2b2340;
const INK = '#2b2340';

/**
 * HUD of the driving levels, above DriveScene: biscuits, protesters cleared,
 * speedometer (+ speed-camera limit), trip progress to the house, pause button,
 * touch pedals, dialog bubbles, notifications, pause and end panels. Same look
 * as the platformer HUD (UIScene).
 */
export class DrivingHUD extends Phaser.Scene {
  private biscuitText!: Phaser.GameObjects.Text;
  private koText!: Phaser.GameObjects.Text;
  private dial!: Phaser.GameObjects.Graphics;
  private speedText!: Phaser.GameObjects.Text;
  private limitSign!: Phaser.GameObjects.Container;
  private limit: number | null = null;
  private progressVan!: Phaser.GameObjects.Image;
  private progressFill!: Phaser.GameObjects.Graphics;
  private progress = { x0: 0, x1: 0, y: 0 };
  private toaster!: Toast;
  private dialogCard?: Phaser.GameObjects.Container;
  private typewriter?: Phaser.Time.TimerEvent;
  private controlsCard?: Phaser.GameObjects.Container;
  private pedals!: PedalControls;
  private overlay?: Phaser.GameObjects.Container;
  private paused = false;
  private pauseBtn!: Phaser.GameObjects.Container;
  private shownSpeed = 0;
  /** What the speedometer / progress bar show now (redrawn only on change). */
  private drawn = { needle: NaN, over: false, fill: NaN };

  constructor() {
    super('DriveUI');
  }

  private get game3(): DriveScene {
    return this.scene.get('Drive') as DriveScene;
  }

  create(): void {
    const { width: W, height: H } = this.scale;
    const isTouch = this.sys.game.device.input.touch;
    this.paused = false;
    this.overlay = undefined;
    this.dialogCard = undefined;
    this.controlsCard = undefined;
    this.limit = null;
    this.drawn = { needle: NaN, over: false, fill: NaN };

    // --- biscuits (top-left, same pill as the platformer levels)
    const pill = this.add.graphics();
    pill.fillStyle(DARK, 0.55).fillRoundedRect(16, 16, 190, 56, 28);
    const biscuit = this.add.image(48, 44, 'biscuit').setScale(1.05);
    this.biscuitText = this.add.text(78, 44, '0 / 0', { fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);

    // --- protesters cleared (under the biscuits): the villain's head as icon
    pill.fillStyle(DARK, 0.55).fillRoundedRect(16, 80, 190, 56, 28);
    const V = ROAD.manifest.villain;
    const head = this.add.image(36, 108, ROAD.villain, villainFrame('sign_small')).setScale(0.32).setFlipX(true);
    head.setCrop(V.frameWidth * 0.18, 0, V.frameWidth * 0.62, V.frameHeight * 0.36).setOrigin(V.anchor.x, 0.18);
    this.koText = this.add.text(78, 108, '0 / 0', { fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);

    // both panels stay clear of the notch
    const safe = safeSides(this);
    this.add.container(safe.left, 0, [pill, biscuit, this.biscuitText, head, this.koText]);

    // --- trip to the house (top-centre)
    this.buildProgress(W);

    // --- speedometer (top-right, over the sky: never hides the road)
    this.buildSpeedometer(W - safe.right - 90, 168);

    // --- pause button (top-right)
    this.pauseBtn = this.buildPauseButton(W - safe.right - 85, 48);

    // --- keyboard help (desktop)
    this.add
      .text(16, H - 14, '→ / D : accélérer · ← / A (Q) : freiner · Espace : klaxon · Échap / P : pause', {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#ffffff',
        backgroundColor: 'rgba(43,35,64,0.45)',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0, 1)
      .setVisible(!isTouch);

    // notifications
    this.toaster = new Toast(this, 170);

    this.pedals = new PedalControls(this, isTouch);

    // --- events
    const onBiscuits = (n: number, total: number) => {
      this.biscuitText.setText(`${n} / ${total}`);
      this.tweens.add({ targets: this.biscuitText, scale: { from: 1.3, to: 1 }, duration: 250, ease: 'Back.easeOut' });
    };
    const onKnocked = (n: number, total: number) => {
      this.koText.setText(`${n} / ${total}`);
      if (n > 0) this.tweens.add({ targets: this.koText, scale: { from: 1.4, to: 1 }, duration: 260, ease: 'Back.easeOut' });
    };
    const onToast = (t: string) => this.toast(t);
    const onDialog = (who: CharacterId | null, text: string) => this.dialog(who, text);
    const onControls = (on: boolean) => this.showControls(on);
    const onLimit = (kmh: number | null) => this.setLimit(kmh);
    const onComplete = (r: DriveResult) => this.showComplete(r);
    const onResize = () => this.scene.restart();
    bus.on(EV.biscuitsChanged, onBiscuits);
    bus.on(EV.knockedChanged, onKnocked);
    bus.on(EV.toast, onToast);
    bus.on(EV.dialog, onDialog);
    bus.on(EV.driveControls, onControls);
    bus.on(EV.speedLimit, onLimit);
    bus.on(EV.levelComplete, onComplete);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      bus.off(EV.biscuitsChanged, onBiscuits);
      bus.off(EV.knockedChanged, onKnocked);
      bus.off(EV.toast, onToast);
      bus.off(EV.dialog, onDialog);
      bus.off(EV.driveControls, onControls);
      bus.off(EV.speedLimit, onLimit);
      bus.off(EV.levelComplete, onComplete);
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });

    this.input.keyboard?.on('keydown-P', (e: KeyboardEvent) => !e.repeat && this.togglePause());
    this.input.keyboard?.on('keydown-ESC', (e: KeyboardEvent) => !e.repeat && this.togglePause());

    // state of the level when the HUD is (re)built (start, rotation)
    const g = this.game3;
    if (g?.collectibles) this.biscuitText.setText(`${g.collectibles.collected} / ${g.collectibles.total}`);
    if (g?.enemies) this.koText.setText(`${g.enemies.knocked} / ${g.enemies.total}`);
    if (g?.result) this.showComplete(g.result); // rebuilt on the end screen (rotation): show it again
    else if (this.scene.isPaused('Drive')) this.togglePause();
  }

  // ------------------------------------------------------------------ widgets
  private buildProgress(W: number): void {
    const w = Math.min(420, W * 0.32);
    const x0 = W / 2 - w / 2;
    const y = 40;
    const g = this.add.graphics();
    g.fillStyle(DARK, 0.55).fillRoundedRect(x0 - 26, y - 24, w + 92, 48, 24);
    g.fillStyle(0x1a1428, 0.9).fillRoundedRect(x0, y - 4, w, 8, 4);
    this.progressFill = this.add.graphics();
    this.add.image(x0 + w + 36, y + 18, ROAD.house).setOrigin(0.5, 1).setScale(0.1);
    this.progressVan = this.add.image(x0, y + 12, 'trafic').setOrigin(0.5, 1).setScale(0.075);
    this.progress = { x0, x1: x0 + w, y };
  }

  private buildSpeedometer(x: number, y: number): void {
    const bg = this.add.graphics();
    bg.fillStyle(0x1a1428, 0.82).fillCircle(0, 0, 64);
    bg.lineStyle(4, 0xffd166, 1).strokeCircle(0, 0, 62);
    // ticks every 20 km/h over a 240° arc
    const maxKmh = KMH(DRIVING.vehicle.maxSpeed);
    for (let k = 0; k <= maxKmh; k += 20) {
      const a = this.dialAngle(k, maxKmh);
      bg.lineStyle(k % 40 === 0 ? 4 : 2, 0xfff3c4, 0.9).lineBetween(Math.cos(a) * 46, Math.sin(a) * 46, Math.cos(a) * 56, Math.sin(a) * 56);
    }
    this.dial = this.add.graphics();
    this.speedText = this.add.text(0, 26, '0', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    const unit = this.add.text(0, 48, 'km/h', { fontFamily: FONT, fontSize: '12px', color: '#fff3c4' }).setOrigin(0.5);
    // speed-camera limit: round road sign next to the dial
    const sg = this.add.graphics();
    sg.fillStyle(0xffffff, 1).fillCircle(0, 0, 30).lineStyle(7, 0xe63946, 1).strokeCircle(0, 0, 27);
    const st = this.add.text(0, 1, '', { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#1a1428' }).setOrigin(0.5);
    this.limitSign = this.add.container(-104, -4, [sg, st]).setVisible(false);
    this.limitSign.setData('text', st);
    this.add.container(x, y, [bg, this.dial, this.speedText, unit, this.limitSign]).setDepth(90);
  }

  private dialAngle(kmh: number, max: number): number {
    return Phaser.Math.DegToRad(150 + (Phaser.Math.Clamp(kmh, 0, max) / max) * 240);
  }

  private buildPauseButton(x: number, y: number): Phaser.GameObjects.Container {
    const c = this.add.container(x, y).setDepth(100);
    if (this.textures.exists('btn_pause')) {
      const img = this.add.image(0, 0, 'btn_pause');
      img.setDisplaySize(132, (132 * img.height) / img.width);
      c.add(img).setSize(132, img.displayHeight);
    } else {
      const g = this.add.graphics().fillStyle(0xffffff, 0.85).fillCircle(0, 0, 34);
      c.add([g, this.add.text(0, 0, 'II', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: INK }).setOrigin(0.5)]).setSize(68, 68);
    }
    c.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.togglePause());
    return c;
  }

  private setLimit(kmh: number | null): void {
    this.limit = kmh;
    this.limitSign.setVisible(kmh !== null);
    if (kmh !== null) {
      (this.limitSign.getData('text') as Phaser.GameObjects.Text).setText(String(kmh));
      this.tweens.add({ targets: this.limitSign, scale: { from: 1.5, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    }
  }

  update(_t: number, delta: number): void {
    this.pedals.update();
    const g = this.game3;
    if (!g?.van) return;
    // speedometer: the needle eases toward the real speed
    const kmh = KMH(g.van.speed);
    this.shownSpeed += (kmh - this.shownSpeed) * Math.min(1, (delta / 1000) * 12);
    const maxKmh = KMH(DRIVING.vehicle.maxSpeed);
    const a = this.dialAngle(this.shownSpeed, maxKmh);
    const over = this.limit !== null && kmh > this.limit;
    // texts and shapes are only redrawn when what they show changes: re-rendering a
    // Text (and uploading its texture) every frame is costly on phones
    const needle = Math.round(a * 200);
    if (needle !== this.drawn.needle || over !== this.drawn.over) {
      this.dial.clear().lineStyle(5, over ? 0xe63946 : 0xff8a3d, 1).lineBetween(0, 0, Math.cos(a) * 50, Math.sin(a) * 50).fillStyle(0xfff3c4, 1).fillCircle(0, 0, 7);
    }
    if (over !== this.drawn.over) this.speedText.setColor(over ? '#ff6b6b' : '#ffffff');
    this.speedText.setText(String(Math.round(this.shownSpeed))); // no-op when unchanged
    // trip progress
    const p = Phaser.Math.Clamp((g.van.x - g.def.startX) / (g.def.house.stopX - g.def.startX), 0, 1);
    const P = this.progress;
    const fill = Math.max(10, Math.round((P.x1 - P.x0) * p));
    this.progressVan.x = P.x0 + (P.x1 - P.x0) * p;
    if (fill !== this.drawn.fill) this.progressFill.clear().fillStyle(0xffd166, 1).fillRoundedRect(P.x0, P.y - 4, fill, 8, 4);
    this.drawn = { needle, over, fill };
  }

  // ------------------------------------------------------------------ messages
  private toast(text: string): void {
    this.toaster.show(text);
  }

  /** Speech card with the speaker's portrait (bottom of the screen, above the dial). */
  private dialog(who: CharacterId | null, text: string): void {
    // the intro can be skipped mid-sentence: writing into a destroyed text would crash the game
    this.typewriter?.remove();
    this.typewriter = undefined;
    const old = this.dialogCard;
    if (old) {
      this.dialogCard = undefined;
      this.tweens.add({ targets: old, alpha: 0, duration: 200, onComplete: () => old.destroy() });
    }
    if (!who) return;
    const W = this.scale.width;
    const def = CHARACTERS[who];
    const name = this.add.text(-108, -30, def.displayName, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffd166' }).setOrigin(0, 0.5);
    const line = this.add.text(-108, 10, '', { fontFamily: FONT, fontSize: '30px', color: '#fff7e0', wordWrap: { width: Math.min(640, W - 320) } }).setOrigin(0, 0.5);
    const w = Math.min(W - 40, Math.max(520, 190 + Math.min(640, W - 320)));
    const h = 112;
    const bg = this.add.graphics();
    bg.fillStyle(0x1a1428, 0.94).fillRect(-200, -h / 2, w, h);
    bg.lineStyle(4, 0xffd166, 1).strokeRect(-197, -h / 2 + 3, w - 6, h - 6);
    const parts: Phaser.GameObjects.GameObject[] = [bg, name, line];
    const tex = textureKey(who, 'idle');
    if (this.textures.exists(tex)) {
      const m = SPRITE_MANIFESTS[who];
      const k = (def.displayScale * 92) / def.visualHeight;
      const ring = this.add.graphics().fillStyle(def.uiColor, 0.35).fillCircle(-170, 0, 44);
      parts.splice(1, 0, ring, this.add.image(-170, h / 2 - 8, tex, 0).setOrigin(m.anchor.x, m.anchor.y).setScale(k));
    }
    const card = this.add.container(W / 2 - w / 2 + 200, 310, parts).setDepth(150).setAlpha(0);
    this.tweens.add({ targets: card, alpha: 1, y: 300, duration: 250, ease: 'Cubic.easeOut' });
    this.dialogCard = card;
    // typewriter
    let i = 0;
    this.typewriter = this.time.addEvent({ delay: 28, repeat: text.length - 1, callback: () => line.setText(lig(text.slice(0, ++i))) });
  }

  /** Control reminder shown at the start (hides itself once the van is rolling). */
  private showControls(on: boolean): void {
    if (!on) {
      const c = this.controlsCard;
      if (c) {
        this.controlsCard = undefined;
        this.tweens.add({ targets: c, alpha: 0, duration: 400, delay: 1200, onComplete: () => c.destroy() });
      }
      return;
    }
    if (this.controlsCard) return;
    const W = this.scale.width;
    const lines = this.pedals.touch
      ? ['GAZ : accélérer · FREIN : ralentir', 'En l’air : GAZ lève le nez, FREIN le baisse', 'KLAXON : faire sursauter les méchants', 'Fonce dans les méchants pour dégager la route !']
      : ['→ / D : accélérer · ← / A : ralentir', 'En l’air : → lève le nez, ← le baisse', 'Espace : klaxon', 'Fonce dans les méchants pour dégager la route !'];
    const t = this.add.text(0, 0, lines.join('\n'), { fontFamily: FONT, fontSize: '26px', color: '#fff7e0', align: 'center', lineSpacing: 8, stroke: INK, strokeThickness: 3 }).setOrigin(0.5);
    const w = t.width + 60;
    const h = t.height + 36;
    const bg = this.add.graphics();
    bg.fillStyle(0x1a1428, 0.9).fillRect(-w / 2, -h / 2, w, h).lineStyle(4, 0xffd166, 1).strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
    this.controlsCard = this.add.container(W / 2, 260, [bg, t]).setDepth(150).setAlpha(0);
    this.tweens.add({ targets: this.controlsCard, alpha: 1, duration: 300 });
    // safety: never stays forever
    const card = this.controlsCard;
    this.time.delayedCall(9000, () => card === this.controlsCard && this.showControls(false));
  }

  // ------------------------------------------------------------------ panels
  private panel(title: string, lines: string[], buttons: PanelButton[]): Phaser.GameObjects.Container {
    return pixelPanel(this, title, lines, buttons);
  }

  private showNextIntro(r: DriveResult): void {
    this.closeOverlay();
    this.overlay = storyPage(this, r.nextIntro!, 'Continuer  ▶', () => this.goNext(r));
  }

  private goNext(r: DriveResult): void {
    const { next } = r;
    if (next && sceneForLevel(next)) {
      leave(this, () => this.game3.startLevel(next));
      return;
    }
    this.toast('Le niveau suivant arrive bientôt !');
    this.endPanel(r); // the next level does not exist yet: back to the end screen
  }

  private closeOverlay(): void {
    this.overlay?.destroy();
    this.overlay = undefined;
  }

  togglePause(): void {
    if ((this.overlay && !this.paused) || isLeaving(this)) return; // end panel open, or the level is being left
    if (this.paused) {
      this.paused = false;
      this.closeOverlay();
      this.pedals.enabled = true;
      this.scene.resume('Drive');
      return;
    }
    this.paused = true;
    this.pedals.releaseAll();
    this.pedals.enabled = false;
    this.scene.pause('Drive');
    this.openPauseMenu();
  }

  private openPauseMenu(): void {
    this.closeOverlay();
    this.overlay = this.panel('Pause', [], [
      { label: 'Reprendre', action: () => this.togglePause(), primary: true },
      { label: 'Recommencer', action: () => this.restart() },
      { label: Sfx.muted ? 'Son : désactivé' : 'Son : activé', action: () => { Sfx.setMuted(!Sfx.muted); this.openPauseMenu(); } },
      { label: 'Menu principal', action: () => this.toTitle() },
      ...(document.fullscreenEnabled ? [{ label: 'Plein écran', action: () => this.toggleFullscreen() }] : []),
    ]);
  }

  private toggleFullscreen(): void {
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => {});
    } catch {
      /* refused by the host page */
    }
  }

  private restart(): void {
    VirtualPedals.reset();
    leave(this, () => {
      this.scene.resume('Drive');
      this.game3.restartLevel();
    });
  }

  private toTitle(): void {
    VirtualPedals.reset();
    leave(this, () => {
      this.scene.stop('Drive');
      this.scene.start('Title');
    });
  }

  private showComplete(r: DriveResult): void {
    this.pedals.releaseAll();
    this.pedals.enabled = false;
    this.pauseBtn.setVisible(false);
    this.endPanel(r);
  }

  private endPanel(r: DriveResult): void {
    this.closeOverlay();
    const m = Math.floor(r.time / 60);
    const s = Math.floor(r.time % 60).toString().padStart(2, '0');
    const stats = [
      `Petits gâteaux : ${r.collected} / ${r.total}`,
      `Méchants écartés : ${r.knocked} / ${r.enemies}`,
      `Temps : ${m}:${s}${r.flashed ? `  ·  Flashé : ${r.flashed}` : ''}`,
      ...(r.crashes ? [`Accidents : ${r.crashes}`] : []),
      ...(r.next ? ['★ Niveau 4 débloqué ! ★'] : []),
    ];
    const buttons = [
      {
        label: 'Niveau suivant  ▶',
        primary: true,
        action: () => {
          if (r.nextIntro && this.textures.exists(r.nextIntro)) this.showNextIntro(r);
          else this.goNext(r);
        },
      },
      { label: 'Rejouer', action: () => this.restart() },
      { label: 'Menu principal', action: () => this.toTitle() },
    ];
    if (r.image && this.textures.exists(r.image)) {
      this.overlay = illustratedEndScreen(this, r.image, stats, buttons, r.layout);
      return;
    }
    this.overlay = this.panel(r.title, [...r.lines, ...stats], buttons);
  }
}
