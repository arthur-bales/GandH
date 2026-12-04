import Phaser from 'phaser';
import { bus, EV } from '../core/events';
import { CHARACTERS, type CharacterId } from '../config/characters';
import { TouchControls } from '../ui/TouchControls';
import type { GameScene } from './GameScene';

const FONT = 'system-ui, -apple-system, Segoe UI, sans-serif';

/** HUD, touch controls, pause / level-complete overlays. Runs above GameScene. */
export class UIScene extends Phaser.Scene {
  private biscuitText!: Phaser.GameObjects.Text;
  private charPill!: Phaser.GameObjects.Container;
  private charText!: Phaser.GameObjects.Text;
  private charDot!: Phaser.GameObjects.Graphics;
  private toastText!: Phaser.GameObjects.Text;
  private touch!: TouchControls;
  private overlay?: Phaser.GameObjects.Container;
  private paused = false;
  private isTouch = false;

  constructor() {
    super('UI');
  }

  create(): void {
    const W = this.scale.width;
    this.isTouch = this.sys.game.device.input.touch;
    this.paused = false;
    this.overlay = undefined;

    // --- biscuit counter (top-left)
    const pill = this.add.graphics();
    pill.fillStyle(0x2b2340, 0.55).fillRoundedRect(16, 16, 190, 56, 28);
    this.add.image(48, 44, 'biscuit').setScale(1.05);
    this.biscuitText = this.add.text(78, 44, '0 / 0', { fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);

    // --- active character (top-centre)
    const bg = this.add.graphics();
    bg.fillStyle(0x2b2340, 0.55).fillRoundedRect(-130, -26, 260, 52, 26);
    this.charDot = this.add.graphics();
    this.charText = this.add.text(-80, 0, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);
    this.charPill = this.add.container(W / 2, 44, [bg, this.charDot, this.charText]);

    // --- keyboard help (desktop)
    const help = this.add
      .text(16, this.scale.height - 14, '←/→ ou A/D (Q/D) : bouger · Espace : sauter · TAB : changer · E : interagir · B : aboyer · R : renifler · P : pause · V : animations · F1 : debug', {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#ffffff',
        backgroundColor: 'rgba(43,35,64,0.45)',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0, 1)
      .setVisible(!this.isTouch);

    this.toastText = this.add
      .text(W / 2, 110, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff', stroke: '#2b2340', strokeThickness: 6 })
      .setOrigin(0.5)
      .setAlpha(0);

    this.touch = new TouchControls(this, this.isTouch);
    this.touch.onPause = () => this.togglePause();

    // --- events
    const onBiscuits = (n: number, total: number) => {
      this.biscuitText.setText(`${n} / ${total}`);
      if (n > 0) this.tweens.add({ targets: this.biscuitText, scale: { from: 1.3, to: 1 }, duration: 250, ease: 'Back.easeOut' });
    };
    const onChar = (id: CharacterId) => this.setCharacter(id);
    const onToast = (t: string) => this.toast(t);
    const onComplete = (r: { collected: number; total: number; time: number }) => this.showComplete(r);
    bus.on(EV.biscuitsChanged, onBiscuits);
    bus.on(EV.activeCharacterChanged, onChar);
    bus.on(EV.toast, onToast);
    bus.on(EV.levelComplete, onComplete);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      bus.off(EV.biscuitsChanged, onBiscuits);
      bus.off(EV.activeCharacterChanged, onChar);
      bus.off(EV.toast, onToast);
      bus.off(EV.levelComplete, onComplete);
    });

    this.input.keyboard?.on('keydown-P', () => this.togglePause());
    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard?.on('keydown-V', () => this.openAnimViewer());
    // any key press = desktop player: hide touch controls if a keyboard is used
    this.input.keyboard?.on('keydown', () => {
      if (this.isTouch) return;
      help.setVisible(true);
    });

    const game = this.game.scene.getScene('Game') as GameScene;
    if (game?.chars) this.setCharacter(game.chars.active.id);
    if (game?.collectibles) this.biscuitText.setText(`${game.collectibles.collected} / ${game.collectibles.total}`);
  }

  private setCharacter(id: CharacterId): void {
    const def = CHARACTERS[id];
    this.charText.setText(`${def.displayName}  ${this.isTouch ? '' : '· TAB'}`);
    this.charDot.clear().fillStyle(def.uiColor, 1).fillCircle(-104, 0, 12).lineStyle(3, 0xffffff, 1).strokeCircle(-104, 0, 12);
    this.tweens.add({ targets: this.charPill, scale: { from: 1.15, to: 1 }, duration: 220, ease: 'Back.easeOut' });
    this.touch?.setDogMode(id === 'dog');
  }

  private toast(text: string): void {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(text).setAlpha(1).setY(110);
    this.tweens.add({ targets: this.toastText, alpha: 0, y: 95, delay: 1400, duration: 500 });
  }

  update(): void {
    this.touch.update();
  }

  // ------------------------------------------------------------------ overlays
  private panel(title: string, lines: string[], buttons: { label: string; action: () => void }[]): Phaser.GameObjects.Container {
    const { width: W, height: H } = this.scale;
    const c = this.add.container(0, 0).setDepth(200);
    const dim = this.add.rectangle(0, 0, W, H, 0x1a1428, 0.6).setOrigin(0).setInteractive();
    const box = this.add.graphics();
    const bh = 180 + lines.length * 34 + buttons.length * 70;
    box.fillStyle(0xffffff, 1).fillRoundedRect(W / 2 - 230, H / 2 - bh / 2, 460, bh, 24);
    c.add([dim, box]);
    let y = H / 2 - bh / 2 + 50;
    c.add(this.add.text(W / 2, y, title, { fontFamily: FONT, fontSize: '36px', fontStyle: 'bold', color: '#2b2340' }).setOrigin(0.5));
    y += 56;
    for (const l of lines) {
      c.add(this.add.text(W / 2, y, l, { fontFamily: FONT, fontSize: '22px', color: '#2b2340' }).setOrigin(0.5));
      y += 34;
    }
    y += 20;
    for (const b of buttons) {
      const btn = this.add.container(W / 2, y + 22);
      const g = this.add.graphics().fillStyle(0xffd166, 1).fillRoundedRect(-150, -26, 300, 52, 26);
      const t = this.add.text(0, 0, b.label, { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#2b2340' }).setOrigin(0.5);
      btn.add([g, t]).setSize(300, 52).setInteractive({ useHandCursor: true });
      btn.on('pointerdown', b.action);
      c.add(btn);
      y += 70;
    }
    return c;
  }

  private closeOverlay(): void {
    this.overlay?.destroy();
    this.overlay = undefined;
  }

  togglePause(): void {
    if (this.overlay && !this.paused) return; // level complete panel is open
    const game = this.scene.get('Game');
    if (this.paused) {
      this.paused = false;
      this.closeOverlay();
      this.touch.enabled = true;
      this.scene.resume('Game');
      return;
    }
    this.paused = true;
    this.touch.releaseAll();
    this.touch.enabled = false;
    this.scene.pause('Game');
    void game;
    this.overlay = this.panel('Pause', [], [
      { label: 'Reprendre', action: () => this.togglePause() },
      { label: 'Recommencer', action: () => this.restart() },
      { label: 'Voir les animations', action: () => this.openAnimViewer() },
    ]);
  }

  private restart(): void {
    this.closeOverlay();
    this.paused = false;
    this.touch.enabled = true;
    this.touch.releaseAll();
    const game = this.scene.get('Game') as GameScene;
    this.scene.resume('Game');
    game.restartLevel();
  }

  private openAnimViewer(): void {
    if (this.scene.isActive('AnimViewer')) return;
    if (!this.paused) this.togglePause();
    this.scene.launch('AnimViewer');
    this.scene.bringToTop('AnimViewer');
  }

  private showComplete(r: { collected: number; total: number; time: number }): void {
    this.touch.releaseAll();
    this.touch.enabled = false;
    const m = Math.floor(r.time / 60);
    const s = Math.floor(r.time % 60).toString().padStart(2, '0');
    this.time.delayedCall(400, () => {
      this.overlay = this.panel('Niveau terminé !', [`Biscuits : ${r.collected} / ${r.total}`, `Temps : ${m}:${s}`], [{ label: 'Rejouer', action: () => this.restart() }]);
    });
  }
}
