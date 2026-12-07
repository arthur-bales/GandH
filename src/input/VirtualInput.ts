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
  /**
   * Buttons pressed since the game last read them: a very quick tap (finger
   * down and up between two frames) still counts as one press.
   */
  taps: new Set<string>(),
  reset(): void {
    this.taps.clear();
    this.left = this.right = this.jump = this.interact = false;
    this.switchCharacter = this.bark = this.sniff = false;
  },
};

// handy for automated tests (drive the touch buttons from the page)
(window as unknown as { __virtualInput?: typeof VirtualInput }).__virtualInput = VirtualInput;
