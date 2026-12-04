/**
 * Keyboard bindings. Values are Phaser key names (Phaser.Input.Keyboard.KeyCodes).
 * Both QWERTY (A/D/W) and AZERTY (Q/D/Z) layouts are supported.
 */
export const KEY_BINDINGS = {
  left: ['LEFT', 'A', 'Q'],
  right: ['RIGHT', 'D'],
  jump: ['SPACE', 'UP', 'W', 'Z'],
  interact: ['E'],
  switchCharacter: ['TAB'],
  bark: ['B'],
  sniff: ['R'],
  pause: ['P', 'ESC'],
  debugPhysics: ['F1'],
  animationViewer: ['V'],
} as const;

export type ActionName = keyof typeof KEY_BINDINGS;
