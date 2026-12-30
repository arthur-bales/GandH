import Phaser from 'phaser';
import { FONT } from '../config/gameConfig';
import { safeSides } from './safeArea';
import { VirtualInput } from '../input/VirtualInput';
import { CHARACTERS, type CharacterId } from '../config/characters';
import { SPRITE_MANIFESTS, textureKey } from '../config/animations';

export type ButtonId = 'left' | 'right' | 'jump' | 'interact' | 'switchCharacter' | 'bark' | 'sniff' | 'pause';

interface Button {
  id: ButtonId;
  x: number;
  y: number;
  /** Radius (round buttons). */
  r: number;
  /** Width / height (pill buttons). */
  w?: number;
  h?: number;
  gfx: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  label?: Phaser.GameObjects.Text;
  /** Pixel-art skin (replaces the drawn circle + label when its texture is loaded). */
  img?: Phaser.GameObjects.Image;
  /** The skin is only used in dog mode (the human keeps the drawn button). */
  skinDogMode?: boolean;
  color: number;
  /** Only shown on touch devices (switch & pause are always visible). */
  touchOnly: boolean;
  dogOnly?: boolean;
  held: boolean;
}

/**
 * On-screen buttons. Every pointer is polled each frame, so a finger can slide
 * from one button to another, and several buttons can be held at once.
 * Mouse clicks work too (switch / pause are also shown on desktop).
 */
export class TouchControls {
  private buttons: Button[] = [];
  /** Buttons a level does not use (boss fight: no dig, sniff or switch). */
  private hidden = new Set<ButtonId>();
  private pausePrev = false;
  /** The pause button was tapped (a quick tap can fall between two frames). */
  private pauseTapped = false;
  private switchBtn!: Button;
  private portrait?: Phaser.GameObjects.Image;
  private switchName!: Phaser.GameObjects.Text;
  onPause?: () => void;
  enabled = true;

  constructor(private scene: Phaser.Scene, private isTouch: boolean) {
    const H = scene.scale.height;
    const safe = safeSides(scene);
    const L = safe.left;
    const W = scene.scale.width - safe.right; // right edge of the area clear of the notch
    scene.input.addPointer(4);
    this.add('left', L + 110, H - 110, 66, '◀', 0xffffff, true, false, 'btn_left');
    this.add('right', L + 270, H - 110, 66, '▶', 0xffffff, true, false, 'btn_right');
    this.add('jump', W - 120, H - 120, 74, '⤒', 0x8ecae6, true, false, 'btn_jump');
    this.add('interact', W - 275, H - 95, 56, '✋', 0xffd166, true, false, 'btn_dig', true); // dog: dig skin
    this.add('sniff', W - 260, H - 235, 52, '👃', 0xb7e4c7, true, true, 'btn_sniff');
    this.add('bark', W - 130, H - 280, 52, '🔊', 0xffadad, true, true, 'btn_bark');
    this.add('pause', W - 85, 48, 34, 'II', 0xffffff, false, false, 'btn_pause');
    this.buildSwitchButton(W - 290, 52);
    this.listenTaps();
  }

  /** Big pill "CHANGER → <name>" with a portrait of the character you will switch to. */
  private buildSwitchButton(x: number, y: number): void {
    const w = 250;
    const h = 68;
    const bg = this.scene.add.graphics();
    const small = this.scene.add
      .text(-52, -17, this.isTouch ? 'CHANGER DE PERSO' : 'TAB · CHANGER', { fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#2b2340' })
      .setOrigin(0, 0.5)
      .setAlpha(0.75);
    this.switchName = this.scene.add
      .text(-52, 9, '', { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#2b2340' })
      .setOrigin(0, 0.5);
    const arrows = this.scene.add.text(w / 2 - 22, 0, '⇄', { fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#2b2340' }).setOrigin(0.5);
    const gfx = this.scene.add.container(x, y, [bg, small, this.switchName, arrows]).setDepth(100);
    this.switchBtn = { id: 'switchCharacter', x, y, r: h / 2, w, h, gfx, bg, color: 0xffffff, touchOnly: false, held: false };
    this.buttons.push(this.switchBtn);
    this.draw(this.switchBtn);
  }

  /** Shows who the button will switch to (the NOT currently controlled character). */
  setSwitchTarget(id: CharacterId): void {
    const def = CHARACTERS[id];
    this.switchBtn.color = def.uiColor;
    this.switchName.setText(def.displayName);
    this.draw(this.switchBtn);
    const key = textureKey(id, 'idle');
    this.portrait?.destroy();
    this.portrait = undefined;
    if (this.scene.textures.exists(key)) {
      const m = SPRITE_MANIFESTS[id];
      const s = (def.displayScale * 50) / def.visualHeight;
      this.portrait = this.scene.add.image(-95, 32, key, 0).setOrigin(m.anchor.x, m.anchor.y).setScale(s);
      this.switchBtn.gfx.add(this.portrait);
    }
  }

  private add(id: ButtonId, x: number, y: number, r: number, label: string, color: number, touchOnly: boolean, dogOnly = false, skin?: string, skinDogMode = false): void {
    const bg = this.scene.add.graphics();
    const txt = this.scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: `${Math.round(r * 0.75)}px`, fontStyle: 'bold', color: '#2b2340' }).setOrigin(0.5);
    const gfx = this.scene.add.container(x, y, [bg, txt]).setDepth(100);
    const b: Button = { id, x, y, r, gfx, bg, label: txt, color, touchOnly, dogOnly, held: false, skinDogMode };
    if (skin && this.scene.textures.exists(skin)) {
      const img = this.scene.add.image(0, 0, skin);
      gfx.add(img);
      b.img = img;
      if (id === 'pause') {
        // wide pill: the hit area follows the picture
        b.w = 132;
        b.h = Math.round((132 * img.height) / img.width);
        img.setDisplaySize(b.w, b.h);
      } else {
        img.setDisplaySize((2 * r * img.width) / Math.max(img.width, img.height), (2 * r * img.height) / Math.max(img.width, img.height));
      }
      this.refreshSkin(b, !skinDogMode);
    }
    this.draw(b);
    gfx.setVisible(!touchOnly || this.isTouch);
    this.buttons.push(b);
  }

  /** Shows the pixel-art skin (or the drawn fallback button when `useSkin` is false). */
  private refreshSkin(b: Button, useSkin: boolean): void {
    if (!b.img) return;
    b.img.setVisible(useSkin);
    b.bg.setVisible(!useSkin);
    b.label?.setVisible(!useSkin);
  }

  private draw(b: Button): void {
    if (b.img?.visible) {
      b.bg.clear();
      b.img.setTint(b.held ? 0xbbbbbb : 0xffffff);
      b.gfx.setScale(b.held ? 0.94 : 1);
      return;
    }
    b.bg.clear();
    if (b.w && b.h) {
      b.bg.fillStyle(0x2b2340, b.held ? 0.6 : 0.35).fillRoundedRect(-b.w / 2 - 4, -b.h / 2 - 4, b.w + 8, b.h + 8, b.h / 2 + 4);
      b.bg.fillStyle(b.color, b.held ? 1 : 0.92).fillRoundedRect(-b.w / 2, -b.h / 2, b.w, b.h, b.h / 2);
      b.bg.lineStyle(3, 0xffffff, 0.9).strokeRoundedRect(-b.w / 2, -b.h / 2, b.w, b.h, b.h / 2);
    } else {
      b.bg.fillStyle(0x2b2340, b.held ? 0.55 : 0.3).fillCircle(0, 0, b.r + 4);
      b.bg.fillStyle(b.color, b.held ? 1 : 0.8).fillCircle(0, 0, b.r);
    }
    b.gfx.setScale(b.held ? 0.94 : 1);
  }

  /** Removes buttons the level does not use; they never come back with setTouch / setDogMode. */
  hideButtons(ids: ButtonId[]): void {
    for (const id of ids) this.hidden.add(id);
    for (const b of this.buttons) if (this.hidden.has(b.id)) b.gfx.setVisible(false);
  }

  /** Screen position and radius of a button (layout of the boss arena, tests). */
  buttonArea(id: ButtonId): { x: number; y: number; r: number; visible: boolean } | undefined {
    const b = this.buttons.find((k) => k.id === id);
    return b && { x: b.x, y: b.y, r: b.r, visible: b.gfx.visible };
  }

  /** Dog-only buttons, and the context icon of the interact button (hand / shovel). */
  setDogMode(isDog: boolean): void {
    for (const b of this.buttons) {
      if (this.hidden.has(b.id)) continue;
      if (b.dogOnly) b.gfx.setVisible(this.isTouch && isDog);
      if (b.id === 'interact') {
        b.label?.setText(isDog ? '⛏' : '✋');
        this.refreshSkin(b, isDog);
        this.draw(b);
      }
    }
  }

  /** Hidden when the level has a single playable character. */
  setSwitchVisible(on: boolean): void {
    this.switchBtn.gfx.setVisible(on && !this.hidden.has('switchCharacter'));
  }

  setTouch(isTouch: boolean): void {
    this.isTouch = isTouch;
    for (const b of this.buttons) if (b.touchOnly && !b.dogOnly && !this.hidden.has(b.id)) b.gfx.setVisible(isTouch);
    this.onTouchChange?.(isTouch);
  }

  /** The device turned out to be a touch screen (first touch): the HUD adapts its texts. */
  onTouchChange?: (isTouch: boolean) => void;

  get touch(): boolean {
    return this.isTouch;
  }

  /** Registers taps as they happen (not only the held state polled each frame). */
  private listenTaps(): void {
    const onDown = (p: Phaser.Input.Pointer) => {
      if (!this.enabled) return;
      for (const b of this.buttons) {
        if (!b.gfx.visible || !this.hit(b, p.x, p.y)) continue;
        if (b.id === 'pause') this.pauseTapped = true;
        else VirtualInput.taps.add(b.id);
      }
    };
    this.scene.input.on('pointerdown', onDown);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scene.input.off('pointerdown', onDown));
  }

  private hit(b: Button, px: number, py: number): boolean {
    if (b.w && b.h) return Math.abs(px - b.x) <= b.w / 2 + 8 && Math.abs(py - b.y) <= b.h / 2 + 8;
    return Phaser.Math.Distance.Between(px, py, b.x, b.y) <= b.r * 1.25;
  }

  update(): void {
    const pointers = this.scene.input.manager.pointers.filter((p) => p.isDown);
    let pauseHeld = false;
    for (const b of this.buttons) {
      let held = false;
      if (this.enabled && b.gfx.visible) {
        for (const p of pointers) {
          if (this.hit(b, p.x, p.y)) {
            held = true;
            if (p.wasTouch && !this.isTouch) this.setTouch(true);
            break;
          }
        }
      }
      if (held !== b.held) {
        b.held = held;
        this.draw(b);
      }
      if (b.id === 'pause') pauseHeld = held;
      else VirtualInput[b.id] = held;
    }
    if ((pauseHeld && !this.pausePrev) || this.pauseTapped) {
      this.pauseTapped = false;
      this.pausePrev = true; // the same press, still held next frame, does not count twice
      this.onPause?.();
      return;
    }
    this.pausePrev = pauseHeld;
  }

  releaseAll(): void {
    VirtualInput.reset();
    for (const b of this.buttons) {
      b.held = false;
      this.draw(b);
    }
  }
}
