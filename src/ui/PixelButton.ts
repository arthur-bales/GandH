import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';

/** 5×7 bitmap glyphs — the button label is drawn pixel by pixel, no font involved. */
const GLYPHS: Record<string, string[]> = {
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  '>': ['#....', '###..', '#####', '#####', '###..', '#....', '.....'],
};

const COLORS = {
  outline: 0x2b1d12,
  shade: 0xb5581f,
  face: 0xf4a259,
  light: 0xffd98a,
  text: 0xfff8e1,
  textShadow: 0x7a3a12,
};

export interface PixelButtonOptions {
  label: string;
  /** Size of one "big pixel" in screen px. */
  unit?: number;
  /** Prefix the label with a ▶ icon. */
  icon?: boolean;
  onClick: () => void;
}

function labelWidthUnits(label: string, icon: boolean): number {
  const letters = label.length * 5 + (label.length - 1);
  return letters + (icon ? 7 : 0);
}

/** Rectangle with the corners cut by one "pixel" — the classic 8-bit rounded look. */
function steppedRect(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, u: number): void {
  g.fillRect(x + u, y, w - 2 * u, h);
  g.fillRect(x, y + u, w, h - 2 * u);
}

function drawGlyphs(g: Phaser.GameObjects.Graphics, label: string, icon: boolean, x: number, y: number, u: number, color: number): void {
  g.fillStyle(color, 1);
  let cx = x;
  const draw = (rows: string[]) => {
    rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) if (row[rx] === '#') g.fillRect(cx + rx * u, y + ry * u, u, u);
    });
  };
  if (icon) {
    draw(GLYPHS['>']);
    cx += 7 * u;
  }
  for (const ch of label.toUpperCase()) {
    const rows = GLYPHS[ch];
    if (rows) draw(rows);
    cx += 6 * u;
  }
}

/** Generates the up / pressed / hover textures for a label (cached by key). */
function makeTextures(scene: Phaser.Scene, opt: PixelButtonOptions, u: number): { up: string; down: string; hover: string; w: number; h: number } {
  const icon = !!opt.icon;
  const textW = labelWidthUnits(opt.label, icon) * u;
  const padX = 6 * u;
  const w = textW + padX * 2;
  const h = 15 * u;
  const base = `pxbtn_${opt.label}_${u}_${icon ? 1 : 0}`;
  const build = (key: string, pressed: boolean, hover: boolean) => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const drop = pressed ? 2 * u : 0; // pressed: the face sinks into the base
    // base shadow + outline
    g.fillStyle(COLORS.outline, 1);
    steppedRect(g, 0, 0, w, h, u);
    // lower "thickness" band
    g.fillStyle(COLORS.shade, 1);
    steppedRect(g, u, u, w - 2 * u, h - 2 * u, u);
    // face
    g.fillStyle(hover ? 0xffb86b : COLORS.face, 1);
    steppedRect(g, 2 * u, 2 * u + drop, w - 4 * u, h - 5 * u - (pressed ? 0 : 0), u);
    // top highlight
    g.fillStyle(COLORS.light, 1);
    g.fillRect(3 * u, 2 * u + drop, w - 6 * u, u);
    g.fillRect(2 * u, 3 * u + drop, u, 2 * u);
    // sparkle pixels
    g.fillStyle(0xffffff, 1);
    g.fillRect(4 * u, 3 * u + drop, u, u);
    g.fillRect(w - 5 * u, 3 * u + drop, u, u);
    // label with a hard drop shadow
    const tyi = 4 * u + drop; // label centred on the face
    drawGlyphs(g, opt.label, icon, padX + u, tyi + u, u, COLORS.textShadow);
    drawGlyphs(g, opt.label, icon, padX, tyi, u, COLORS.text);
    g.generateTexture(key, w, h);
    g.destroy();
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
  };
  build(`${base}_up`, false, false);
  build(`${base}_down`, true, false);
  build(`${base}_hover`, false, true);
  return { up: `${base}_up`, down: `${base}_down`, hover: `${base}_hover`, w, h };
}

/** Pixel-art push button (mouse, touch, and programmatic `press()`). */
export class PixelButton extends Phaser.GameObjects.Image {
  private tex: { up: string; down: string; hover: string };
  private down = false;
  private over = false;
  private clickHandler: () => void;

  constructor(scene: Phaser.Scene, x: number, y: number, opt: PixelButtonOptions) {
    const u = opt.unit ?? 6;
    const t = makeTextures(scene, opt, u);
    super(scene, x, y, t.up);
    this.tex = t;
    this.clickHandler = opt.onClick;
    scene.add.existing(this);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerover', () => ((this.over = true), this.refresh()));
    this.on('pointerout', () => ((this.over = false), (this.down = false), this.refresh()));
    this.on('pointerdown', () => ((this.down = true), this.refresh()));
    this.on('pointerup', () => {
      const was = this.down;
      this.down = false;
      this.refresh();
      if (was) this.click();
    });
  }

  private refresh(): void {
    this.setTexture(this.down ? this.tex.down : this.over ? this.tex.hover : this.tex.up);
  }

  /** Visual press + click (keyboard shortcut). */
  press(): void {
    this.down = true;
    this.refresh();
    this.scene.time.delayedCall(110, () => {
      this.down = false;
      this.refresh();
      this.click();
    });
  }

  private click(): void {
    Sfx.play(this.scene, 'click');
    this.clickHandler();
  }
}
