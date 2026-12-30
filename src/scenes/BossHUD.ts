import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { BOSS } from '../config/boss';
import { FONT } from '../config/gameConfig';
import { CHARACTERS } from '../config/characters';
import { bus, EV } from '../core/events';
import { safeSides } from '../ui/safeArea';
import { VirtualInput } from '../input/VirtualInput';
import { BossHealthBar } from '../ui/BossHealthBar';
import { illustratedEndScreen } from '../ui/EndScreen';
import { lig } from '../ui/lig';
import { isLeaving, leave } from '../ui/transition';
import { drawHearts } from '../ui/Hearts';
import { pixelPanel, type PanelButton } from '../ui/Panel';
import { Toast } from '../ui/Toast';
import { TouchControls } from '../ui/TouchControls';
import type { BossResult, BossScene } from './BossScene';

const DARK = 0x2b2340;

/**
 * HUD of the boss fights, above BossScene: Harley's hearts (same drawing as the
 * platformer HUD), the boss's name and health bar, a help card at the start,
 * the platformer's touch buttons (only those the fight uses: ◀ ▶, jump, bark,
 * pause), notifications, pause menu, victory and game-over panels.
 */
export class BossHUD extends Phaser.Scene {
  private hearts!: Phaser.GameObjects.Graphics;
  private bar!: BossHealthBar;
  private toaster!: Toast;
  private touch!: TouchControls;
  private overlay?: Phaser.GameObjects.Container;
  private helpCard?: Phaser.GameObjects.Container;
  private keysHelp!: Phaser.GameObjects.Text;
  private paused = false;

  constructor() {
    super('BossUI');
  }

  private get fight(): BossScene {
    return this.scene.get('Boss') as BossScene;
  }

  create(): void {
    const { width: W, height: H } = this.scale;
    const isTouch = this.sys.game.device.input.touch;
    this.paused = false;
    this.overlay = undefined;
    this.helpCard = undefined;

    // --- Harley's hearts (top-left)
    const pill = this.add.graphics();
    pill.fillStyle(DARK, 0.55).fillRoundedRect(16, 16, 196, 52, 26);
    pill.fillStyle(CHARACTERS.dog.uiColor, 1).fillCircle(40, 42, 9);
    const harley = this.add.text(56, 42, CHARACTERS.dog.displayName, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);
    this.hearts = this.add.graphics();
    this.add.container(safeSides(this).left, 0, [pill, harley, this.hearts]); // clear of the notch

    // --- boss health bar (top-centre, shown by the intro)
    this.bar = new BossHealthBar(this, W / 2 + 20, 50, Math.min(440, W * 0.34));

    // --- keyboard help (desktop)
    this.keysHelp = this.add
      .text(16, H - 14, '←/→ ou A/D (Q/D) : bouger · Espace : sauter · B : aboyer (attaque) · P / Échap : pause', {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#ffffff',
        backgroundColor: 'rgba(43,35,64,0.45)',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0, 1)
      .setVisible(!isTouch);

    this.toaster = new Toast(this, 250);

    // --- touch buttons: the platformer's, minus what the fight does not use
    this.touch = new TouchControls(this, isTouch);
    this.touch.hideButtons(['interact', 'sniff', 'switchCharacter']);
    this.touch.setDogMode(true);
    this.touch.onPause = () => this.togglePause();
    this.touch.onTouchChange = (t) => this.keysHelp.setVisible(!t);

    // --- events
    const onHealth = (id: string, hp: number, max: number) => {
      if (id !== 'dog') return;
      drawHearts(this.hearts, 140, 42, hp, max);
      this.tweens.killTweensOf(this.hearts);
      this.hearts.setX(0);
      this.tweens.add({ targets: this.hearts, alpha: { from: 0.2, to: 1 }, duration: 420, ease: 'Cubic.easeOut' });
      if (hp < max) this.tweens.add({ targets: this.hearts, x: { from: -5, to: 5 }, duration: 45, yoyo: true, repeat: 3, onComplete: () => this.hearts.setX(0) });
    };
    const onShow = (name: string, hp: number, max: number) => this.bar.show(name, hp, max);
    const onBossHealth = (hp: number) => this.bar.set(hp);
    const onToast = (t: string) => this.toaster.show(t);
    const onHelp = (on: boolean) => this.showHelp(on);
    const onComplete = (r: BossResult) => this.showResult(r);
    const onGameOver = (r: BossResult) => this.showResult(r);
    const onResize = () => this.scene.restart();
    bus.on(EV.healthChanged, onHealth);
    bus.on(EV.bossShow, onShow);
    bus.on(EV.bossHealth, onBossHealth);
    bus.on(EV.toast, onToast);
    bus.on(EV.bossHelp, onHelp);
    bus.on(EV.levelComplete, onComplete);
    bus.on(EV.gameOver, onGameOver);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      bus.off(EV.healthChanged, onHealth);
      bus.off(EV.bossShow, onShow);
      bus.off(EV.bossHealth, onBossHealth);
      bus.off(EV.toast, onToast);
      bus.off(EV.bossHelp, onHelp);
      bus.off(EV.levelComplete, onComplete);
      bus.off(EV.gameOver, onGameOver);
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });
    this.input.keyboard?.on('keydown-P', (e: KeyboardEvent) => !e.repeat && this.togglePause());
    this.input.keyboard?.on('keydown-ESC', (e: KeyboardEvent) => !e.repeat && this.togglePause());

    // state of the fight when the HUD is (re)built (start, rotation)
    const f = this.fight;
    if (f?.harley) drawHearts(this.hearts, 140, 42, f.harley.health, f.harley.def.maxHealth);
    if (f?.phase === 'fight') this.bar.show(BOSS.name, f.boss.health, f.boss.maxHealth);
    if (f?.result) this.showResult(f.result); // rebuilt on the end screen (rotation): show it again
    else if (this.scene.isPaused('Boss')) this.togglePause();
  }

  update(): void {
    this.touch.update();
  }

  // ------------------------------------------------------------------ widgets
  /** How to fight, shown when the fight starts; hides itself. */
  private showHelp(on: boolean): void {
    const old = this.helpCard;
    if (old) {
      this.helpCard = undefined;
      this.tweens.add({ targets: old, alpha: 0, duration: 300, onComplete: () => old.destroy() });
    }
    if (!on) return;
    const W = this.scale.width;
    const story = this.fight.def.story;
    const t = this.add
      .text(0, 0, lig(this.touch.touch ? story.help.touch : story.help.keys), { fontFamily: FONT, fontSize: '21px', color: '#fff7e0', align: 'center', wordWrap: { width: Math.min(760, W - 80) }, lineSpacing: 6 })
      .setOrigin(0.5);
    const w = t.width + 44;
    const h = t.height + 26;
    const bg = this.add.graphics();
    bg.fillStyle(0x1a1428, 0.9).fillRect(-w / 2, -h / 2, w, h).lineStyle(3, 0xffd166, 1).strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
    const card = this.add.container(W / 2, 122, [bg, t]).setDepth(150).setAlpha(0);
    this.tweens.add({ targets: card, alpha: 1, duration: 300, delay: 700 });
    this.helpCard = card;
    this.time.delayedCall(7500, () => card === this.helpCard && this.showHelp(false));
  }

  get helpText(): string | null {
    const t = this.helpCard?.list.find((o) => o.type === 'Text') as Phaser.GameObjects.Text | undefined;
    return t ? t.text.replace(/‌/g, '') : null;
  }

  // ------------------------------------------------------------------ menus
  private closeOverlay(): void {
    this.overlay?.destroy();
    this.overlay = undefined;
  }

  togglePause(): void {
    if ((this.overlay && !this.paused) || isLeaving(this)) return; // end panel open, or the fight is being left
    if (this.paused) {
      this.paused = false;
      this.closeOverlay();
      this.touch.enabled = true;
      this.scene.resume('Boss');
      return;
    }
    this.paused = true;
    this.touch.releaseAll();
    this.touch.enabled = false;
    this.scene.pause('Boss');
    this.openPauseMenu();
  }

  private openPauseMenu(): void {
    this.closeOverlay();
    this.overlay = pixelPanel(this, 'Pause', [], [
      { label: 'Reprendre', action: () => this.togglePause(), primary: true },
      { label: 'Recommencer le combat', action: () => this.restart() },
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
    VirtualInput.reset();
    leave(this, () => {
      this.scene.resume('Boss');
      this.fight.restartLevel();
    });
  }

  private toTitle(): void {
    VirtualInput.reset();
    leave(this, () => {
      this.scene.stop('Boss');
      this.scene.start('Title');
    });
  }

  /** Victory (stats + next level) or game over (try again). */
  private showResult(r: BossResult): void {
    this.touch.releaseAll();
    this.touch.enabled = false;
    this.showHelp(false);
    this.closeOverlay();
    const m = Math.floor(r.time / 60);
    const s = Math.floor(r.time % 60).toString().padStart(2, '0');
    let buttons: PanelButton[];
    let lines: string[];
    if (r.won) {
      lines = [
        r.title,
        ...(r.image ? [] : r.lines),
        `Temps : ${m}:${s} · Vies : ${r.hearts} / ${r.maxHearts}`,
        r.taken === 0 ? '★ Sans une égratignure ! ★' : `Coups encaissés : ${r.taken}`,
      ];
      buttons = [
        // a boss level may be the last one of the game: then there is no "next"
        ...(r.next
          ? [
              {
                label: 'Niveau suivant  ▶',
                primary: true,
                action: () => {
                  if (!this.fight.startLevel(r.next as string)) this.toaster.show('La suite arrive bientôt !');
                },
              },
            ]
          : []),
        { label: 'Rejouer', primary: !r.next, action: () => this.restart() },
        { label: 'Menu principal', action: () => this.toTitle() },
      ];
      if (r.image && this.textures.exists(r.image)) {
        this.overlay = illustratedEndScreen(this, r.image, lines, buttons, r.layout);
        return;
      }
    } else {
      lines = [...r.lines, `Coups réussis : ${r.landed} · Temps : ${m}:${s}`];
      buttons = [
        { label: 'Réessayer', primary: true, action: () => this.restart() },
        { label: 'Menu principal', action: () => this.toTitle() },
      ];
    }
    this.overlay = pixelPanel(this, r.won ? 'Victoire !' : r.title, lines, buttons);
  }
}
