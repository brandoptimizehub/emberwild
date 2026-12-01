// Keyboard and mouse, gathered into held keys and one-frame presses the main loop turns into a
// game command each step.

export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.pressedKeys = new Set();
    this.mouse = { x: 0, y: 0, left: false, right: false, leftPressed: false, rightPressed: false };
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (!this.down.has(k)) this.pressedKeys.add(k);
      this.down.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => {
      this.down.clear();
      this.mouse.left = false;
      this.mouse.right = false;
    });
    canvas.addEventListener('mousemove', (e) => this.track(e));
    canvas.addEventListener('mousedown', (e) => {
      this.track(e);
      if (e.button === 0) (this.mouse.left = true), (this.mouse.leftPressed = true);
      if (e.button === 2) (this.mouse.right = true), (this.mouse.rightPressed = true);
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => {
      this.wheel = (this.wheel || 0) + Math.sign(e.deltaY);
      e.preventDefault();
    }, { passive: false });
  }

  track(e) {
    const r = this.canvas.getBoundingClientRect();
    const k = this.canvas.width / r.width;
    this.mouse.x = (e.clientX - r.left) * k;
    this.mouse.y = (e.clientY - r.top) * k;
  }

  held(...keys) {
    return keys.some((k) => this.down.has(k));
  }

  /** Whether `key` went down since the last endFrame(). */
  pressed(key) {
    return this.pressedKeys.has(key);
  }

  /** Movement axis from WASD or the arrows. */
  axis() {
    return {
      x: (this.held('d', 'arrowright') ? 1 : 0) - (this.held('a', 'arrowleft') ? 1 : 0),
      y: (this.held('s', 'arrowdown') ? 1 : 0) - (this.held('w', 'arrowup') ? 1 : 0),
    };
  }

  /** Forget this frame's one-shot presses. */
  endFrame() {
    this.pressedKeys.clear();
    this.mouse.leftPressed = false;
    this.mouse.rightPressed = false;
    this.wheel = 0;
  }
}
