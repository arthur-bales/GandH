import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { FONT } from '../config/gameConfig';
import { bus, EV } from '../core/events';
import { CHARACTER_ORDER, CHARACTERS, type CharacterId } from '../config/characters';
import { TouchControls } from '../ui/TouchControls';
import type { GameScene } from './GameScene';

interface LevelResult {
  collected: number;
  total: number;
  time: number;
  title?: string;
  lines?: string[];
}


/** HUD, touch controls, pause / level-complete overlays. Runs above GameScene. */
export class UIScene extends Phaser.Scene {
  private biscuitText!: Phaser.GameObjects.Text;
  private charPill!: Phaser.GameObjects.Container;
  private charText!: Phaser.GameObjects.Text;
  private charDot!: Phaser.GameObjects.Graphics;
  private toastText!: Phaser.GameObjects.Text;
  private toastBox!: Phaser.GameObjects.Graphics;
  private toastCard!: Phaser.GameObjects.Container;
  private closeIntro?: () => void;
  private touch!: TouchControls;
  private overlay?: Phaser.GameObjects.Container;
  private paused = false;
  private isTouch = false;
  private playable: CharacterId[] = [];
  private hearts = new Map<CharacterId, { g: Phaser.GameObjects.Graphics; name: Phaser.GameObjects.Text; dot: Phaser.GameObjects.Graphics; y: number }>();

  constructor() {
    super('UI');
  }

  create(): void {
    const W = this.scale.width;
    const game = this.game.scene.getScene('Game') as GameScene;
    this.playable = game?.chars ? game.chars.characters.map((c) => c.id) : [...CHARACTER_ORDER];
    const solo = this.playable.length < 2;
    this.isTouch = this.sys.game.device.input.touch;
    this.paused = false;
    this.overlay = undefined;

    // --- biscuit counter (top-left)
    const pill = this.add.graphics();
    pill.fillStyle(0x2b2340, 0.55).fillRoundedRect(16, 16, 190, 56, 28);
    this.add.image(48, 44, 'biscuit').setScale(1.05);
    this.biscuitText = this.add.text(78, 44, '0 / 0', { fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);

    // --- health: one row of hearts per character
    this.buildHealthPanel();

    // --- active character (top-centre)
    const bg = this.add.graphics();
    bg.fillStyle(0x2b2340, 0.55).fillRoundedRect(-130, -26, 260, 52, 26);
    this.charDot = this.add.graphics();
    this.charText = this.add.text(-80, 0, '', { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);
    this.charPill = this.add.container(W / 2, 44, [bg, this.charDot, this.charText]);

    // --- keyboard help (desktop)
    const help = this.add
      .text(16, this.scale.height - 14, `←/→ ou A/D (Q/D) : bouger · Espace : sauter${solo ? '' : ' · TAB : changer'} · E : interagir · B : aboyer · R : renifler · P : pause · V : animations · F1 : debug`, {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#ffffff',
        backgroundColor: 'rgba(43,35,64,0.45)',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0, 1)
      .setVisible(!this.isTouch);

    // notifications ("Biscuit caché trouvé !", "Rien à renifler ici…"): big pixel text in a framed box
    this.toastText = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffe066', stroke: '#2b2340', strokeThickness: 6, align: 'center' })
      .setOrigin(0.5);
    this.toastBox = this.add.graphics();
    this.toastCard = this.add.container(W / 2, 150, [this.toastBox, this.toastText]).setAlpha(0).setDepth(160);

    this.touch = new TouchControls(this, this.isTouch);
    this.touch.onPause = () => this.togglePause();
    if (solo) this.touch.setSwitchVisible(false);

    // --- events
    const onBiscuits = (n: number, total: number) => {
      this.biscuitText.setText(`${n} / ${total}`);
      if (n > 0) this.tweens.add({ targets: this.biscuitText, scale: { from: 1.3, to: 1 }, duration: 250, ease: 'Back.easeOut' });
    };
    const onChar = (id: CharacterId) => this.setCharacter(id);
    const onHealth = (id: CharacterId, hp: number, max: number) => this.setHealth(id, hp, max, true);
    bus.on(EV.healthChanged, onHealth);
    // the window / orientation changed: rebuild the layout for the new screen width
    const onResize = () => this.scene.restart();
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    const onToast = (t: string) => this.toast(t);
    const onComplete = (r: LevelResult) => this.showComplete(r);
    bus.on(EV.biscuitsChanged, onBiscuits);
    bus.on(EV.activeCharacterChanged, onChar);
    bus.on(EV.toast, onToast);
    bus.on(EV.levelComplete, onComplete);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      bus.off(EV.biscuitsChanged, onBiscuits);
      bus.off(EV.healthChanged, onHealth);
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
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

    if (game?.chars) {
      this.setCharacter(game.chars.active.id);
      game.chars.characters.forEach((c) => this.setHealth(c.id, c.health, c.def.maxHealth, false));
    }
    if (this.scene.isPaused('Game')) this.togglePause(); // restarted while paused (rotation): show the menu again
    if (game?.collectibles) this.biscuitText.setText(`${game.collectibles.collected} / ${game.collectibles.total}`);
    const story = game?.level?.def.story;
    if (story && !game.introShown) {
      game.introShown = true;
      this.showIntro(story.intro);
    }
  }

  /** Story card at the top of the screen; fades by itself (or on any key / tap). */
  private showIntro(lines: string[]): void {
    const game = this.scene.get('Game') as GameScene;
    game.introOpen = true;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (game.introOpen = false));
    const W = this.scale.width;
    const t = this.add.text(0, 0, lines.join('\n'), { fontFamily: FONT, fontSize: '30px', color: '#fff7e0', align: 'center', lineSpacing: 8, stroke: '#2b2340', strokeThickness: 3 }).setOrigin(0.5);
    const w = Math.min(W - 40, t.width + 60);
    const h = t.height + 40;
    const bg = this.add.graphics();
    bg.fillStyle(0x1a1428, 0.92).fillRect(-w / 2, -h / 2, w, h);
    bg.lineStyle(4, 0xffd166, 1).strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
    const card = this.add.container(W / 2, 130 + h / 2, [bg, t]).setAlpha(0).setDepth(150);
    this.tweens.add({ targets: card, alpha: 1, y: card.y + 10, duration: 500, ease: 'Cubic.easeOut' });
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      game.introOpen = false;
      this.tweens.add({ targets: card, alpha: 0, duration: 600, onComplete: () => card.destroy() });
    };
    this.closeIntro = close;
    this.time.delayedCall(5500, close);
    this.time.delayedCall(900, () => {
      this.input.keyboard?.once('keydown', close);
      this.input.once('pointerdown', close);
    });
  }

  private buildHealthPanel(): void {
    this.hearts.clear();
    const rowH = 34;
    const panel = this.add.graphics();
    panel.fillStyle(0x2b2340, 0.55).fillRoundedRect(16, 80, 190, this.playable.length * rowH + 12, 18);
    this.playable.forEach((id, i) => {
      const y = 80 + 6 + i * rowH + rowH / 2;
      const def = CHARACTERS[id];
      const dot = this.add.graphics();
      dot.fillStyle(def.uiColor, 1).fillCircle(34, y, 8);
      const name = this.add.text(48, y, def.displayName, { fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0, 0.5);
      this.hearts.set(id, { g: this.add.graphics(), name, dot, y });
    });
  }

  private setHealth(id: CharacterId, hp: number, max: number, animate: boolean): void {
    const row = this.hearts.get(id);
    if (!row) return;
    row.g.clear();
    for (let i = 0; i < max; i++) {
      const x = 134 + i * 24;
      const full = i < hp;
      row.g.fillStyle(full ? 0xe63946 : 0x1a1428, full ? 1 : 0.55);
      const r = 8;
      row.g.fillCircle(x - r / 2, row.y - 2, r / 2 + 1).fillCircle(x + r / 2, row.y - 2, r / 2 + 1);
      row.g.fillTriangle(x - r - 0.5, row.y - 0.5, x + r + 0.5, row.y - 0.5, x, row.y + r + 1);
      if (full) row.g.fillStyle(0xff8a95, 0.9).fillCircle(x - r / 2 - 1, row.y - 4, 1.8);
    }
    if (animate) this.tweens.add({ targets: row.g, alpha: { from: 0.2, to: 1 }, duration: 420, yoyo: false, ease: 'Cubic.easeOut' });
  }

  private setCharacter(id: CharacterId): void {
    const def = CHARACTERS[id];
    // highlight the controlled character in the health panel, and label the switch button with the OTHER one
    this.hearts.forEach((row, rid) => row.name.setAlpha(rid === id ? 1 : 0.55));
    const other = this.playable.find((c) => c !== id);
    if (other) this.touch?.setSwitchTarget(other);
    this.charText.setText(`${def.displayName}  ${this.isTouch || this.playable.length < 2 ? '' : '· TAB'}`);
    this.charDot.clear().fillStyle(def.uiColor, 1).fillCircle(-104, 0, 12).lineStyle(3, 0xffffff, 1).strokeCircle(-104, 0, 12);
    this.tweens.add({ targets: this.charPill, scale: { from: 1.15, to: 1 }, duration: 220, ease: 'Back.easeOut' });
    this.touch?.setDogMode(id === 'dog');
  }

  private toast(text: string): void {
    this.closeIntro?.(); // a notification replaces the story card
    this.tweens.killTweensOf(this.toastCard);
    this.toastText.setText(text);
    const w = this.toastText.width + 56;
    const h = this.toastText.height + 26;
    this.toastBox.clear().fillStyle(0x1a1428, 0.92).fillRect(-w / 2, -h / 2, w, h);
    this.toastBox.lineStyle(4, 0xffd166, 1).strokeRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6);
    this.toastCard.setAlpha(1).setY(150).setScale(0.6);
    this.tweens.add({ targets: this.toastCard, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.toastCard, alpha: 0, y: 135, delay: 2000, duration: 500 });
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
    const bw = Math.min(W - 40, 560);
    // pixel-style frame: square corners, thick dark border, golden inner line
    box.fillStyle(0x1a1428, 1).fillRect(W / 2 - bw / 2 - 6, H / 2 - bh / 2 - 6, bw + 12, bh + 12);
    box.fillStyle(0xfff3c4, 1).fillRect(W / 2 - bw / 2, H / 2 - bh / 2, bw, bh);
    box.lineStyle(3, 0xc9a227, 1).strokeRect(W / 2 - bw / 2 + 6, H / 2 - bh / 2 + 6, bw - 12, bh - 12);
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
      const g = this.add.graphics().fillStyle(0x1a1428, 1).fillRect(-154, -30, 308, 60).fillStyle(0xffd166, 1).fillRect(-150, -26, 300, 52).fillStyle(0xffe9a8, 1).fillRect(-150, -26, 300, 8);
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
    this.openPauseMenu();
  }

  private openPauseMenu(): void {
    this.closeOverlay();
    this.overlay = this.panel('Pause', [], [
      { label: 'Reprendre', action: () => this.togglePause() },
      { label: 'Recommencer', action: () => this.restart() },
      { label: Sfx.muted ? 'Son : désactivé' : 'Son : activé', action: () => { Sfx.setMuted(!Sfx.muted); this.openPauseMenu(); } },
      { label: 'Voir les animations', action: () => this.openAnimViewer() },
      { label: 'Menu principal', action: () => this.toTitle() },
      ...(document.fullscreenEnabled ? [{ label: 'Plein écran', action: () => this.toggleFullscreen() }] : []),
    ]);
  }

  private toTitle(): void {
    this.touch.releaseAll();
    this.closeOverlay();
    this.paused = false;
    this.scene.stop('Game');
    this.scene.start('Title'); // also shuts this UI scene down
  }

  private toggleFullscreen(): void {
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen().catch(() => {});
    } catch {
      /* refused by the host page: nothing to do */
    }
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

  private showComplete(r: LevelResult): void {
    this.touch.releaseAll();
    this.touch.enabled = false;
    const m = Math.floor(r.time / 60);
    const s = Math.floor(r.time % 60).toString().padStart(2, '0');
    // with a story ending, let the reunion play a moment before the end screen
    this.time.delayedCall(r.title ? 1600 : 400, () => {
      const def = (this.scene.get('Game') as GameScene).level.def;
      const image = def.story?.outroImage;
      if (image && this.textures.exists(image)) {
        this.overlay = this.endScreen(image, r, `${m}:${s}`, def.next);
        return;
      }
      this.overlay = this.panel(r.title ?? 'Niveau terminé !', [...(r.lines ?? []), `Biscuits : ${r.collected} / ${r.total}`, `Temps : ${m}:${s}`], [
        { label: 'Niveau suivant  ▶', action: () => (def.next ? this.startLevel(def.next) : this.toast('Le prochain niveau arrive bientôt !')) },
        { label: 'Rejouer', action: () => this.restart() },
        { label: 'Menu principal', action: () => this.toTitle() },
      ]);
    });
  }

  /**
   * Illustrated end-of-level screen: the picture fits the screen (its sides are
   * filled with a darkened copy), stats on the left, then Niveau suivant /
   * Rejouer / Menu principal.
   */
  private endScreen(image: string, r: LevelResult, time: string, next?: string): Phaser.GameObjects.Container {
    const { width: W, height: H } = this.scale;
    const c = this.add.container(0, 0).setDepth(200).setAlpha(0);
    const tex = this.textures.get(image).getSourceImage() as HTMLImageElement;
    const fill = this.add.image(W / 2, H / 2, image).setTint(0x4a4a5c);
    fill.setScale(Math.max(W / tex.width, H / tex.height));
    const pic = this.add.image(W / 2, H / 2, image);
    const sc = Math.min(W / tex.width, H / tex.height);
    pic.setScale(sc);
    const left = W / 2 - (tex.width * sc) / 2;
    const picW = tex.width * sc;
    const block = this.add.rectangle(0, 0, W, H, 0x000000, 0).setOrigin(0).setInteractive(); // swallows clicks
    c.add([fill, pic, block]);

    const cx = left + picW * 0.28;
    // stats
    const st = this.add.text(0, 0, `Biscuits : ${r.collected} / ${r.total}\nTemps : ${time}`, { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#fff3c4', stroke: '#2b2340', strokeThickness: 6, align: 'center', lineSpacing: 6 }).setOrigin(0.5);
    const sw = st.width + 44;
    const sh = st.height + 28;
    const sbox = this.add.graphics();
    sbox.fillStyle(0x1a1428, 0.9).fillRect(-sw / 2, -sh / 2, sw, sh).lineStyle(4, 0xffd166, 1).strokeRect(-sw / 2 + 3, -sh / 2 + 3, sw - 6, sh - 6);
    c.add(this.add.container(cx, H * 0.4, [sbox, st]));

    // buttons
    const btn = (y: number, label: string, primary: boolean, action: () => void) => {
      const bw = 340;
      const bh = 58;
      const g = this.add.graphics();
      g.fillStyle(0x1a1428, 1).fillRect(-bw / 2 - 4, -bh / 2 - 4, bw + 8, bh + 8);
      g.fillStyle(primary ? 0xffd166 : 0xfff3c4, 1).fillRect(-bw / 2, -bh / 2, bw, bh);
      g.fillStyle(0xffffff, 0.45).fillRect(-bw / 2, -bh / 2, bw, 8);
      const t = this.add.text(0, 0, label, { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#2b2340' }).setOrigin(0.5);
      const b = this.add.container(cx, y, [g, t]).setSize(bw, bh).setInteractive({ useHandCursor: true });
      b.on('pointerdown', action);
      b.on('pointerover', () => b.setScale(1.04));
      b.on('pointerout', () => b.setScale(1));
      c.add(b);
    };
    btn(H * 0.55, 'Niveau suivant  ▶', true, () => {
      if (next) this.startLevel(next);
      else this.toast('Le prochain niveau arrive bientôt !');
    });
    btn(H * 0.55 + 80, 'Rejouer', false, () => this.restart());
    btn(H * 0.55 + 160, 'Menu principal', false, () => this.toTitle());

    this.tweens.add({ targets: c, alpha: 1, duration: 600, ease: 'Cubic.easeOut' });
    return c;
  }

  private startLevel(id: string): void {
    this.closeOverlay();
    this.paused = false;
    this.touch.enabled = true;
    this.touch.releaseAll();
    (this.scene.get('Game') as GameScene).startLevel(id);  }
}
