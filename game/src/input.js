// Ember Clash — keyboard + mouse input.
// One job: turn raw key/mouse events into per-player intent (left/right/jump/
// crouch/jab/heavy/special) plus menu taps. The game never reads KeyboardEvent
// directly; it reads this module's state.
export const PLAYER_KEYS = [
  {
    left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
    jab: 'KeyF', heavy: 'KeyG', special: 'KeyH',
  },
  {
    left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
    jab: 'KeyK', heavy: 'KeyL', special: 'Semicolon',
  },
];

export class Input {
  constructor(canvas) {
    this.down = new Set();
    this.pressed = new Set(); // edge-triggered: cleared each frame by endFrame()
    this.mouse = { x: 0, y: 0, clicked: false };
    this.onKey = null; // hook for menu keys (Enter, Escape, M, digits)
    this._canvas = canvas;
    this._onDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
      if (this.onKey) this.onKey(e.code);
    };
    this._onUp = (e) => this.down.delete(e.code);
    this._onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    };
    this._onClick = (e) => {
      this._onMove(e);
      this.mouse.clicked = true;
    };
    window.addEventListener('keydown', this._onDown);
    window.addEventListener('keyup', this._onUp);
    canvas.addEventListener('mousemove', this._onMove);
    canvas.addEventListener('click', this._onClick);
  }

  held(code) { return this.down.has(code); }
  wasPressed(code) { return this.pressed.has(code); }

  // Intent for player `i` this frame: -1/0/+1 horizontal, plus action edges.
  playerIntent(i, facing) {
    const k = PLAYER_KEYS[i];
    let move = 0;
    if (this.held(k.left)) move -= 1;
    if (this.held(k.right)) move += 1;
    // Holding away from the opponent blocks.
    const blocking = move === -facing;
    return {
      move,
      jump: this.wasPressed(k.up),
      crouch: this.held(k.down),
      blocking,
      jab: this.wasPressed(k.jab),
      heavy: this.wasPressed(k.heavy),
      special: this.wasPressed(k.special),
    };
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }

  destroy() {
    window.removeEventListener('keydown', this._onDown);
    window.removeEventListener('keyup', this._onUp);
    this._canvas.removeEventListener('mousemove', this._onMove);
    this._canvas.removeEventListener('click', this._onClick);
  }
}
