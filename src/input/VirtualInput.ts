/**
 * Held-state of on-screen (touch) buttons. Written by the TouchControls (UI scene),
 * read by the InputManager (game scene).
 */
export const VirtualInput = {
  left: false,
  right: false,
  jump: false,
  interact: false,
  switchCharacter: false,
  bark: false,
  sniff: false,
  reset(): void {
    this.left = this.right = this.jump = this.interact = false;
    this.switchCharacter = this.bark = this.sniff = false;
  },
};
