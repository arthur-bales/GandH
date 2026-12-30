import Phaser from 'phaser';
import { FONT } from '../config/gameConfig';
import { Music } from '../audio/Music';
import { Sfx } from '../audio/Sfx';
import { PixelButton } from '../ui/PixelButton';
import { Progress } from '../core/Progress';
import { FIRST_LEVEL, LEVEL_ORDER, sceneForLevel } from '../levels';
import { dressTitle } from '../render/title';


/** Title screen: illustrated backdrop, bouncing logo, pixel-art "Jouer" button. */
export class TitleScene extends Phaser.Scene {
  private starting = false;
  /** "Press to start" is shown: the browser keeps the page silent until a first key press / tap. */
  waitingForPress = false;

  constructor() {
    super('Title');
  }

  create(): void {
    this.starting = false;
    Music.playTitle(this);
    const { width: W, height: H } = this.scale;

    // --- backdrop, scaled to cover the screen (any ratio), with a slow zoom
    const bg = this.add.image(W / 2, H / 2, 'title_bg');
    const cover = Math.max(W / bg.width, H / bg.height);
    bg.setScale(cover);
    this.tweens.add({ targets: bg, scale: cover * 1.05, duration: 14000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // soft vignette so the logo / button always read well
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x1a1428, 0x1a1428, 0x1a1428, 0x1a1428, 0.45, 0.45, 0, 0).fillRect(0, 0, W, H * 0.45);

    dressTitle(this);

    // --- logo: centred, slightly above the middle
    const logo = this.add.image(W / 2, 0, 'title_logo').setOrigin(0.5, 1);
    const logoScale = Math.min((W * 0.62) / logo.width, (H * 0.34) / logo.height, 1.1);
    logo.setScale(logoScale);
    const restY = H * 0.25 + logo.displayHeight * 0.5; // centred, a bit above the middle
    logo.setY(-logo.displayHeight - 20);

    // drop in with a bounce, then keep hopping gently with a little squash & stretch
    this.tweens.add({
      targets: logo,
      y: restY,
      duration: 1300,
      ease: 'Bounce.easeOut',
      onComplete: () => {
        this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: 700,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
          onUpdate: (tw) => {
            const p = tw.getValue() ?? 0; // 0 = on the ground, 1 = top of the hop
            logo.setY(restY - p * 16);
            logo.setScale(logoScale * (1 - 0.018 * p), logoScale * (1 + 0.03 * p - 0.02 * (1 - p)));
          },
        });
      },
    });

    // without this first press, the music could only start on the JOUER click that leaves the screen
    this.waitingForPress = !Sfx.muted && Music.isLocked(this);
    if (this.waitingForPress) this.waitForPress();
    else this.buildMenu(1100);

    // layout depends on the screen ratio: rebuild on rotation / resize
    const onResize = () => this.scene.restart();
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, onResize));
  }

  /** "Appuie pour commencer": the first press starts the music and shows the menu. */
  private waitForPress(): void {
    const { width: W, height: H } = this.scale;
    const label = this.sys.game.device.input.touch ? 'Touche l’écran pour commencer' : 'Clique ou appuie sur une touche';
    const text = this.add
      .text(W / 2, H * 0.74, label, { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#fff3c4', stroke: '#2b2340', strokeThickness: 7 })
      .setOrigin(0.5);
    this.tweens.add({ targets: text, alpha: 0.6, duration: 750, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const go = () => {
      if (!this.waitingForPress) return;
      this.waitingForPress = false;
      text.destroy();
      // a little later: the same key press must not also press JOUER
      this.time.delayedCall(60, () => this.buildMenu(0));
    };
    this.input.once('pointerup', go);
    this.input.keyboard?.once('keydown', go);
  }

  /** JOUER, the level buttons and their shortcuts, fading in after `delay` ms. */
  private buildMenu(delay: number): void {
    const { width: W, height: H } = this.scale;
    const isTouch = this.sys.game.device.input.touch;
    const unit = Math.max(4, Math.round(H / 120));
    const btn = new PixelButton(this, W / 2, H * 0.74, { label: 'JOUER', icon: true, unit, onClick: () => this.startGame() });
    btn.setAlpha(0);
    this.tweens.add({ targets: btn, alpha: 1, duration: 500, delay });
    this.tweens.add({ targets: btn, y: btn.y - 6, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: delay + 500 });

    const hint = this.add
      .text(W / 2, H - 22, isTouch ? 'Touche JOUER pour commencer' : 'Clique sur JOUER — ou appuie sur Entrée / Espace', {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#2b2340',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({ targets: hint, alpha: 0.9, duration: 500, delay: delay + 300 });

    this.buildLevelSelect(W / 2, H * 0.74 + btn.displayHeight / 2 + 34, delay + 200);

    this.input.keyboard?.on('keydown-ENTER', () => btn.press());
    this.input.keyboard?.on('keydown-SPACE', () => btn.press());
  }

  /** Small level buttons under JOUER (locked levels are greyed out). */
  private buildLevelSelect(cx: number, y: number, delay: number): void {
    const n = LEVEL_ORDER.length;
    if (n < 2) return;
    const bw = 150;
    const gap = 16;
    LEVEL_ORDER.forEach((id, i) => {
      const open = Progress.isUnlocked(id, FIRST_LEVEL);
      const x = cx + (i - (n - 1) / 2) * (bw + gap);
      const g = this.add.graphics();
      g.fillStyle(0x1a1428, 0.95).fillRect(-bw / 2 - 3, -21, bw + 6, 42);
      g.fillStyle(open ? 0xfff3c4 : 0x5a5470, 1).fillRect(-bw / 2, -18, bw, 36);
      if (open) g.fillStyle(0xffffff, 0.5).fillRect(-bw / 2, -18, bw, 5);
      const label = open ? `Niveau ${i + 1}` : `Niveau ${i + 1} ×`;
      const t = this.add.text(0, 1, label, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: open ? '#2b2340' : '#a9a3bd' }).setOrigin(0.5);
      const c = this.add.container(x, y, [g, t]).setSize(bw, 36).setAlpha(0);
      c.setData('level', id);
      this.tweens.add({ targets: c, alpha: 1, duration: 500, delay });
      c.setInteractive({ useHandCursor: open });
      c.on('pointerdown', () => {
        if (open) this.startGame(id);
        else this.tweens.add({ targets: c, x: { from: x - 6, to: x }, duration: 260, ease: 'Bounce.easeOut' });
      });
      if (open) {
        c.on('pointerover', () => c.setScale(1.06));
        c.on('pointerout', () => c.setScale(1));
      }
    });
  }

  /** JOUER continues the adventure: the most advanced unlocked level. */
  private continueLevel(): string {
    const open = LEVEL_ORDER.filter((id) => Progress.isUnlocked(id, FIRST_LEVEL));
    return open[open.length - 1] ?? FIRST_LEVEL;
  }

  private startGame(levelId?: string): void {
    if (this.starting) return;
    this.starting = true;
    const id = levelId ?? this.continueLevel();
    this.cameras.main.fadeOut(350, 43, 35, 64);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start(sceneForLevel(id) ?? 'Game', { levelId: id }));
  }
}
