import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { FONT } from '../config/gameConfig';
import { lig } from './lig';

export interface MenuItem {
  label: string;
  action: () => void;
  primary?: boolean;
}

export interface MenuButtonStyle {
  width: number;
  height: number;
  fontSize: number;
  border?: number;
  /** Face colour of the buttons that are not `primary`. */
  face?: number;
}

const PRIMARY = 0xffd166;
const PRESS = 3;

interface Button {
  box: Phaser.GameObjects.Container;
  setFocus(on: boolean): void;
  trigger(): void;
}

function makeButton(scene: Phaser.Scene, item: MenuItem, x: number, y: number, st: MenuButtonStyle, onHover: () => void): Button {
  const { width: w, height: h } = st;
  const b = st.border ?? 4;
  const face = item.primary ? PRIMARY : (st.face ?? 0xffe9a8);
  const frame = scene.add.graphics();
  const top = scene.add.graphics();
  const label = scene.add.text(0, 0, lig(item.label), { fontFamily: FONT, fontSize: `${st.fontSize}px`, fontStyle: 'bold', color: '#2b2340' }).setOrigin(0.5);
  const box = scene.add.container(x, y, [frame, top, label]).setSize(w, h).setInteractive({ useHandCursor: true });
  let focus = false;
  let down = false;
  const draw = () => {
    const dy = down ? PRESS : 0; // pressed: the face sinks onto its shadow
    frame.clear().fillStyle(0x1a1428, 1).fillRect(-w / 2 - b, -h / 2 - b, w + 2 * b, h + 2 * b + (down ? 0 : PRESS));
    if (focus) frame.lineStyle(3, 0xffffff, 1).strokeRect(-w / 2 - b - 1, -h / 2 - b - 1, w + 2 * b + 2, h + 2 * b + PRESS + 2);
    top.clear().fillStyle(face, 1).fillRect(-w / 2, -h / 2, w, h);
    if (focus) top.fillStyle(0xffffff, 0.25).fillRect(-w / 2, -h / 2, w, h);
    top.fillStyle(0xffffff, down ? 0.15 : 0.45).fillRect(-w / 2, -h / 2, w, 7);
    top.y = label.y = dy;
    box.setScale(focus && !down ? 1.04 : 1);
  };
  draw();
  const release = () => {
    if (!down) return false;
    down = false;
    draw();
    return true;
  };
  box.on('pointerdown', () => {
    down = true;
    draw();
  });
  box.on('pointerover', onHover);
  box.on('pointerout', () => void release());
  box.on('pointerup', () => {
    if (!release()) return;
    Sfx.play(scene, 'click');
    item.action();
  });
  return {
    box,
    setFocus: (on) => {
      if (focus === on) return;
      focus = on;
      draw();
    },
    trigger: () => {
      Sfx.play(scene, 'click');
      item.action();
    },
  };
}

/**
 * Column of buttons shared by every menu of the game (pause, end screens, story
 * page). Mouse and touch act on release, over the button; ↑ / ↓ move the
 * selection and Entrée validates it (the main button when nothing is selected).
 * The buttons are added to `parent`, and stop listening when it is destroyed.
 */
export function menuButtons(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, items: MenuItem[], x: number, y: number, gap: number, style: MenuButtonStyle): void {
  const list: Button[] = [];
  let current = -1;
  const select = (i: number) => {
    current = i;
    list.forEach((b, k) => b.setFocus(k === i));
  };
  items.forEach((item, i) => {
    const b = makeButton(scene, item, x, y + i * gap, style, () => select(i));
    list.push(b);
    parent.add(b.box);
  });
  const kb = scene.input.keyboard;
  if (!kb || !list.length) return;
  // the animation viewer can be open above the pause menu
  const covered = () => scene.scene.isActive('AnimViewer');
  const move = (d: number) => {
    if (covered()) return;
    const n = list.length;
    select(current < 0 ? (d > 0 ? 0 : n - 1) : (current + d + n) % n);
  };
  const up = () => move(-1);
  const down = () => move(1);
  const enter = (e: KeyboardEvent) => {
    if (e.repeat || covered()) return; // still held from the previous menu
    list[current >= 0 ? current : Math.max(0, items.findIndex((it) => it.primary))].trigger();
  };
  kb.on('keydown-UP', up);
  kb.on('keydown-DOWN', down);
  kb.on('keydown-ENTER', enter);
  parent.once(Phaser.GameObjects.Events.DESTROY, () => {
    kb.off('keydown-UP', up);
    kb.off('keydown-DOWN', down);
    kb.off('keydown-ENTER', enter);
  });
}
