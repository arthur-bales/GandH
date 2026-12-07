import Phaser from 'phaser';
import { illustratedEndScreen, lig, storyPage } from '../ui/EndScreen';
import { Sfx } from '../audio/Sfx';
import { FONT } from '../config/gameConfig';
import { bus, EV } from '../core/events';
import { CHARACTERS, type CharacterId } from '../config/characters';
import { SPRITE_MANIFESTS, textureKey } from '../config/animations';
import { DRIVING, KMH } from '../config/driving';
import { ROAD, villainFrame } from '../config/road';
import { PedalControls } from '../ui/PedalControls';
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
  private toastText!: Phaser.GameObjects.Text;
  private toastBox!: Phaser.GameObjects.Graphics;
  private toastCard!: Phaser.GameObjects.Container;
  private dialogCard?: Phaser.GameObjects.Container;
  private controlsCard?: Phaser.GameObjects.Container;
  private pedals!: PedalControls;
  private overlay?: Phaser.GameObjects.Container;
  private paused = false;
  private pauseBtn!: Phaser.GameObjects.Container;
  private shownSpeed = 0;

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

    // --- biscuits (top-left, same pill as the platformer levels)
    const pill = this.add.graphics();
    pill.fillStyle(DARK, 0.55).fillRoundedRect(16, 16, 190, 56, 28);
    this.add.image(48, 44, 'biscuit').setScale(1.05);
    this.biscuitText = this.add.text(78, 44, '0 / 0', { fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);

    // --- protesters cleared (under the biscuits): the villain's head as icon
    pill.fillStyle(DARK, 0.55).fillRoundedRect(16, 80, 190, 56, 28);
    const V = ROAD.manifest.villain;
    const head = this.add.image(48, 108, ROAD.villain, villainFrame('sign_small')).setScale(0.32).setFlipX(true);
    head.setCrop(V.frameWidth * 0.18, 0, V.frameWidth * 0.62, V.frameHeight * 0.36).setOrigin(V.anchor.x, 0.18);
    this.koText = this.add.text(78, 108, '0 / 0', { fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);

    // --- trip to the house (top-centre)
    this.buildProgress(W);

    // --- speedometer (top-right, over the sky: never hides the road)
    this.buildSpeedometer(W - 90, 168);

    // --- pause button (top-right)
    this.pauseBtn = this.buildPauseButton(W - 85, 48);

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
    this.toastText = this.add.text(0, 0, '', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffe066', stroke: INK, strokeThickness: 6, align: 'center' }).setOrigin(0.5);
    this.toastBox = this.add.graphics();
    this.toastCard = this.add.container(W / 2, 170, [this.toastBox, this.toastText]).setAlpha(0).setDepth(160);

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

    this.input.keyboard?.on('keydown-P', () => this.togglePause());
    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());

    // state of the level when the HUD is (re)built (start, rotation)
    const g = this.game3;
    if (g?.collectibles) this.biscuitText.setText(`${g.collectibles.collected} / ${g.collectibles.total}`);
    if (g?.enemies) this.koText.setText(`${g.enemies.knocked} / ${g.enemies.total}`);
    if (this.scene.isPaused('Drive')) this.togglePause();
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
    this.dial.clear().lineStyle(5, over ? 0xe63946 : 0xff8a3d, 1).lineBetween(0, 0, Math.cos(a) * 50, Math.sin(a) * 50).fillStyle(0xfff3c4, 1).fillCircle(0, 0, 7);
    this.speedText.setText(String(Math.round(this.shownSpeed))).setColor(over ? '#ff6b6b' : '#ffffff');
    // trip progress
    const p = Phaser.Math.Clamp((g.van.x - g.def.startX) / (g.def.house.stopX - g.def.startX), 0, 1);
    const P = this.progress;
    this.progressVan.x = P.x0 + (P.x1 - P.x0) * p;
    this.progressFill.clear().fillStyle(0xffd166, 1).fillRoundedRect(P.x0, P.y - 4, Math.max(10, (P.x1 - P.x0) * p), 8, 4);
  }

  // ------------------------------------------------------------------ messages
  private toast(text: string): void {
    this.tweens.killTweensOf(this.toastCard);
    this.toastText.setText(lig(text));
    const w = this.toastText.width + 56;
    const h = this.toastText.height + 26;
    this.toastBox.clear().fillStyle(0x1a1428, 0.92).fillRect(-w / 2, -h / 2, w, h);
    this.toastBox.lineStyle(4, 0xffd166, 1).strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
    this.toastCard.setAlpha(1).setY(170).setScale(0.6);
    this.tweens.add({ targets: this.toastCard, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.toastCard, alpha: 0, y: 155, delay: 2000, duration: 500 });
  }

  /** Speech card with the speaker's portrait (bottom of the screen, above the dial). */
  private dialog(who: CharacterId | null, text: string): void {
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
    this.time.addEvent({ delay: 28, repeat: text.length - 1, callback: () => line.setText(lig(text.slice(0, ++i))) });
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
      ? ['GAZ : accélérer · FREIN : ralentir', 'KLAXON : faire sursauter les méchants', 'Fonce dans les méchants pour dégager la route !']
      : ['→ / D : accélérer · ← / A : ralentir', 'Espace : klaxon', 'Fonce dans les méchants pour dégager la route !'];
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
  private panel(title: string, lines: string[], buttons: { label: string; action: () => void; primary?: boolean }[]): Phaser.GameObjects.Container {
    const { width: W, height: H } = this.scale;
    const c = this.add.container(0, 0).setDepth(200);
    const dim = this.add.rectangle(0, 0, W, H, 0x1a1428, 0.6).setOrigin(0).setInteractive();
    const box = this.add.graphics();
    const bh = Math.min(H - 20, 150 + lines.length * 34 + buttons.length * 66);
    const bw = Math.min(W - 40, 560);
    box.fillStyle(0x1a1428, 1).fillRect(W / 2 - bw / 2 - 6, H / 2 - bh / 2 - 6, bw + 12, bh + 12);
    box.fillStyle(0xfff3c4, 1).fillRect(W / 2 - bw / 2, H / 2 - bh / 2, bw, bh);
    box.lineStyle(3, 0xc9a227, 1).strokeRect(W / 2 - bw / 2 + 6, H / 2 - bh / 2 + 6, bw - 12, bh - 12);
    c.add([dim, box]);
    let y = H / 2 - bh / 2 + 46;
    c.add(this.add.text(W / 2, y, lig(title), { fontFamily: FONT, fontSize: '36px', fontStyle: 'bold', color: INK }).setOrigin(0.5));
    y += 50;
    for (const l of lines) {
      c.add(this.add.text(W / 2, y, lig(l), { fontFamily: FONT, fontSize: '22px', color: INK }).setOrigin(0.5));
      y += 34;
    }
    y += 14;
    for (const b of buttons) {
      const btn = this.add.container(W / 2, y + 22);
      const g = this.add.graphics().fillStyle(0x1a1428, 1).fillRect(-154, -28, 308, 56).fillStyle(b.primary ? 0xffd166 : 0xffe9a8, 1).fillRect(-150, -24, 300, 48).fillStyle(0xffffff, 0.4).fillRect(-150, -24, 300, 7);
      const t = this.add.text(0, 0, b.label, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: INK }).setOrigin(0.5);
      btn.add([g, t]).setSize(300, 48).setInteractive({ useHandCursor: true });
      btn.on('pointerdown', b.action);
      btn.on('pointerover', () => btn.setScale(1.04));
      btn.on('pointerout', () => btn.setScale(1));
      c.add(btn);
      y += 66;
    }
    return c;
  }

  /** The comic page that introduces the next level, then the level itself. */
  private showNextIntro(r: DriveResult): void {
    this.closeOverlay();
    this.overlay = storyPage(this, r.nextIntro!, 'Continuer  ▶', () => this.goNext(r));
  }

  private goNext(r: DriveResult): void {
    if (r.next && this.game3.startLevel(r.next)) return;
    this.toast('Le niveau 4 arrive bientôt !');
    this.endPanel(r); // the next level does not exist yet: back to the end screen
  }

  private closeOverlay(): void {
    this.overlay?.destroy();
    this.overlay = undefined;
  }

  togglePause(): void {
    if (this.overlay && !this.paused) return; // end panel open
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
    this.closeOverlay();
    this.paused = false;
    VirtualPedals.reset();
    this.scene.resume('Drive');
    this.game3.restartLevel();
  }

  private toTitle(): void {
    this.closeOverlay();
    this.paused = false;
    VirtualPedals.reset();
    this.scene.stop('Drive');
    this.scene.start('Title');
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
      `Biscuits : ${r.collected} / ${r.total}`,
      `Méchants écartés : ${r.knocked} / ${r.enemies}`,
      `Temps : ${m}:${s}${r.flashed ? `  ·  Flashé : ${r.flashed}` : ''}`,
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
    this.overlay.setAlpha(0);
    this.tweens.add({ targets: this.overlay, alpha: 1, duration: 500 });
  }
}
