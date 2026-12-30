import Phaser from 'phaser';
import { Sfx } from '../audio/Sfx';
import { DEPTH, FONT } from '../config/gameConfig';
import { lig } from '../ui/lig';
import { bus, EV } from '../core/events';
import type { Character } from '../characters/Character';
import type { InputFrame } from '../input/InputManager';
import type { Interactable } from '../objects/types';
import type { BarkTarget } from '../objects/BarkTarget';
import type { CollectibleSystem } from './CollectibleSystem';

const SNIFF_RADIUS = 340;
/** An action asked for a little too early (in the air, end of another action) still happens (s). */
const ACTION_BUFFER = 0.3;

type Action = 'interact' | 'bark' | 'sniff';

/**
 * Context-sensitive interactions of the active character, and the dog's
 * standalone abilities (bark / sniff). Generic: works from what the level
 * provides (interactables, bark targets, hidden biscuits) and character abilities.
 */
export class InteractionSystem {
  private bubble: Phaser.GameObjects.Container;
  private bubbleText: Phaser.GameObjects.Text;
  private bubbleBg: Phaser.GameObjects.Graphics;
  private current: Interactable | null = null;
  private lastPrompt = '';
  private readonly promptPos = new Phaser.Math.Vector2();
  private pending?: { action: Action; left: number; by: Character };
  touchMode = false;

  constructor(
    private scene: Phaser.Scene,
    private interactables: Interactable[],
    private barkTargets: BarkTarget[],
    private collectibles: CollectibleSystem,
  ) {
    this.bubbleBg = scene.add.graphics();
    this.bubbleText = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#2b2340' }).setOrigin(0.5);
    this.bubble = scene.add.container(0, 0, [this.bubbleBg, this.bubbleText]).setDepth(DEPTH.prompts).setVisible(false);
  }

  private busy(c: Character): boolean {
    const a = c.anim.actionName;
    return !!a && a !== 'landing';
  }

  private findBest(c: Character): Interactable | null {
    const cx = c.x;
    const cy = c.y - c.def.body.height / 2;
    let best: Interactable | null = null;
    let bestD = Infinity;
    for (const it of this.interactables) {
      if (!it.area.contains(cx, cy)) continue;
      // hide prompts of finished things (dug spots…)
      if (!it.canInteract(c) && !this.relevantHint(it, c)) continue;
      const d = Math.abs(it.promptPosition.x - cx);
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    return best;
  }

  /** Show "only the other character can do this" hints, but not for spent objects. */
  private relevantHint(it: Interactable, _c: Character): boolean {
    return !('dug' in it && (it as { dug: boolean }).dug);
  }

  update(c: Character, input: InputFrame, dt: number): void {
    if (this.pending && ((this.pending.left -= dt) <= 0 || this.pending.by !== c)) this.pending = undefined;
    const asked: Action | undefined = input.interactPressed ? 'interact' : input.barkPressed ? 'bark' : input.sniffPressed ? 'sniff' : undefined;
    if (asked) this.pending = { action: asked, left: ACTION_BUFFER, by: c };
    const busy = this.busy(c) || !c.controlsEnabled;
    this.current = busy ? null : this.findBest(c);

    let prompt = '';
    const key = this.touchMode ? '✋' : 'E';
    if (this.current) {
      prompt = this.current.canInteract(c) ? `${key} : ${this.current.promptText(c)}` : this.current.promptText(c);
    } else if (!busy && c.has('sniff') && this.collectibles.hiddenNear(c.x, c.y, SNIFF_RADIUS).length > 0) {
      prompt = `${this.touchMode ? '👃' : 'R'} : Renifler — ça sent le petit gâteau !`;
    }
    this.showPrompt(prompt, this.current ? this.current.promptPosition : this.promptPos.set(c.x, c.y - c.def.visualHeight - 45));

    if (busy || !this.pending) return;
    const { action } = this.pending;
    if (action === 'interact' && this.current?.needsGround && this.current.canInteract(c) && !c.onGround) return; // on landing
    this.pending = undefined;
    if (action === 'interact') {
      if (this.current && this.current.canInteract(c)) this.current.interact(c);
      else if (this.current) bus.emit(EV.toast, this.current.promptText(c));
      else bus.emit(EV.toast, c.has('dig') ? 'Rien à creuser ici' : 'Rien à utiliser ici');
    } else if (action === 'bark' && c.has('bark')) {
      this.bark(c);
    } else if (action === 'sniff' && c.has('sniff')) {
      this.sniff(c);
    }
  }

  private showPrompt(text: string, pos: Phaser.Math.Vector2): void {
    if (!text) {
      this.bubble.setVisible(false);
      this.lastPrompt = '';
      return;
    }
    if (text !== this.lastPrompt) {
      this.lastPrompt = text;
      this.bubbleText.setText(lig(text));
      const w = this.bubbleText.width + 32;
      const h = this.bubbleText.height + 16;
      // pixel-style box: square corners, thick dark border, golden inner line
      this.bubbleBg.clear().fillStyle(0x2b2340, 1).fillRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
      this.bubbleBg.fillStyle(0xfff3c4, 1).fillRect(-w / 2, -h / 2, w, h);
      this.bubbleBg.lineStyle(2, 0xffb347, 1).strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
    }
    this.bubble.setVisible(true).setPosition(pos.x, pos.y);
  }

  /** Dog bark: animation, shockwave, notifies bark targets in range. */
  bark(c: Character): void {
    if (this.busy(c) || !c.has('bark')) return;
    if (!c.playAction('bark')) return;
    const mx = c.x + c.facing * c.def.body.width * 0.7;
    const my = c.y - c.def.body.height * 0.8;
    this.scene.time.delayedCall(180, () => {
      if (c.dead || !c.controlsEnabled) return; // hit or fallen meanwhile
      c.squash.kick(0.08);
      Sfx.play(this.scene, 'bark');
      const ring = this.scene.add.image(mx, my, 'ring').setScale(0.1).setAlpha(0.9).setDepth(DEPTH.effects);
      this.scene.tweens.add({ targets: ring, scale: 1.4, alpha: 0, duration: 450, onComplete: () => ring.destroy() });
      const t = this.scene.add
        .text(mx + c.facing * 20, my - 20, 'WOUF !', { fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#ffffff', stroke: '#2b2340', strokeThickness: 7 })
        .setOrigin(0.5)
        .setDepth(DEPTH.effects);
      this.scene.tweens.add({ targets: t, y: t.y - 30, alpha: 0, duration: 800, onComplete: () => t.destroy() });
      const heard = this.barkTargets.filter((b) => b.hearBark(c.x, c.y));
      if (heard.length) bus.emit(EV.toast, 'Ding ! Quelque chose s’est ouvert…');
    });
  }

  /** Dog sniff: reveals hidden biscuits nearby. */
  sniff(c: Character): void {
    if (this.busy(c) || !c.has('sniff')) return;
    if (!c.playAction('sniff')) return;
    Sfx.play(this.scene, 'sniff');
    const nx = c.x + c.facing * c.def.body.width * 0.6;
    const ny = c.y - c.def.body.height * 0.4;
    const p = this.scene.add.particles(nx, ny, 'dot', {
      speed: { min: 20, max: 60 },
      angle: { min: 240, max: 300 },
      lifespan: 700,
      alpha: { start: 0.7, end: 0 },
      scale: { start: 0.6, end: 1.2 },
      tint: 0xd8f3dc,
      frequency: 60,
    });
    p.setDepth(DEPTH.effects);
    this.scene.time.delayedCall(500, () => p.stop());
    this.scene.time.delayedCall(1300, () => p.destroy());
    this.scene.time.delayedCall(450, () => {
      const found = this.collectibles.hiddenNear(c.x, c.y, SNIFF_RADIUS);
      found.forEach((b) => b.reveal());
      bus.emit(EV.toast, found.length ? (found.length > 1 ? `${found.length} petits gâteaux cachés trouvés !` : 'Petit gâteau caché trouvé !') : 'Rien à renifler ici…');
    });
  }
}
