import Phaser from 'phaser';
import { PixelButton } from '../ui/PixelButton';

const FONT = 'system-ui, -apple-system, Segoe UI, sans-serif';

/** Title screen: illustrated backdrop, bouncing logo, pixel-art "Jouer" button. */
export class TitleScene extends Phaser.Scene {
  private starting = false;

  constructor() {
    super('Title');
  }

  create(): void {
    this.starting = false;
    const { width: W, height: H } = this.scale;
    const isTouch = this.sys.game.device.input.touch;

    // --- backdrop, scaled to cover the screen (any ratio), with a slow zoom
    const bg = this.add.image(W / 2, H / 2, 'title_bg');
    const cover = Math.max(W / bg.width, H / bg.height);
    bg.setScale(cover);
    this.tweens.add({ targets: bg, scale: cover * 1.05, duration: 14000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // soft vignette so the logo / button always read well
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x1a1428, 0x1a1428, 0x1a1428, 0x1a1428, 0.45, 0.45, 0, 0).fillRect(0, 0, W, H * 0.45);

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

    // --- play button
    const unit = Math.max(4, Math.round(H / 120));
    const btn = new PixelButton(this, W / 2, H * 0.74, { label: 'JOUER', icon: true, unit, onClick: () => this.startGame() });
    btn.setAlpha(0);
    this.tweens.add({ targets: btn, alpha: 1, duration: 500, delay: 1100 });
    this.tweens.add({ targets: btn, y: btn.y - 6, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 1600 });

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
    this.tweens.add({ targets: hint, alpha: 0.9, duration: 500, delay: 1400 });

    this.input.keyboard?.on('keydown-ENTER', () => btn.press());
    this.input.keyboard?.on('keydown-SPACE', () => btn.press());

    // layout depends on the screen ratio: rebuild on rotation / resize
    const onResize = () => this.scene.restart();
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, onResize));
  }

  private startGame(): void {
    if (this.starting) return;
    this.starting = true;
    this.cameras.main.fadeOut(350, 43, 35, 64);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', {}));
  }
}
