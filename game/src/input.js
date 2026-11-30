// input.js — keyboard for two players on one keyboard, plus a shared
// "intent" shape that the CPU brain in ai.js also produces, so a fighter
// never knows whether a human or the computer is driving it.
//
// Player 1: A/D move, W jump, S crouch/block, F light, G heavy, H special.
// Player 2: arrows move, Down crouches, K light, L heavy, ; special.
// Holding the direction AWAY from the opponent blocks (handled in fighters.js
// from the raw left/right held state). Double-tapping a direction dashes.

const P1_KEYS = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH' };
const P2_KEYS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', light: 'KeyK', heavy: 'KeyL', special: 'Semicolon' };

export class Input {
  constructor() {
    this.held = new Set();
    this.pressedEdges = new Set(); // codes that went down since last frame
    this.lastTap = new Map(); // code -> timestamp of last fresh press
    this.dashQueue = [0, 0]; // per player: -1, 0 or 1 dash intent this frame
    window.addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) {
        this.pressedEdges.add(e.code);
        this.noteTap(e.code);
      }
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
  }

  noteTap(code) {
    const now = performance.now();
    const prev = this.lastTap.get(code) ?? -Infinity;
    this.lastTap.set(code, now);
    if (now - prev < 260) {
      if (code === P1_KEYS.left) this.dashQueue[0] = -1;
      if (code === P1_KEYS.right) this.dashQueue[0] = 1;
      if (code === P2_KEYS.left) this.dashQueue[1] = -1;
      if (code === P2_KEYS.right) this.dashQueue[1] = 1;
    }
  }

  // Called once per frame by main.js after intents are read.
  endFrame() {
    this.pressedEdges.clear();
    this.dashQueue = [0, 0];
  }

  intent(player) {
    const k = player === 0 ? P1_KEYS : P2_KEYS;
    const dash = this.dashQueue[player];
    return {
      left: this.held.has(k.left),
      right: this.held.has(k.right),
      up: this.held.has(k.up),
      down: this.held.has(k.down),
      jumpPressed: this.pressedEdges.has(k.up),
      light: this.pressedEdges.has(k.light),
      heavy: this.pressedEdges.has(k.heavy),
      special: this.pressedEdges.has(k.special),
      dash,
    };
  }

  anyStartPressed() {
    return this.pressedEdges.has('Enter') || this.pressedEdges.has('Space');
  }

  versusPressed() {
    return this.pressedEdges.has('Digit1');
  }

  arcadePressed() {
    return this.pressedEdges.has('Digit2');
  }
}

// A silent intent, used for staged screenshot scenes.
export function idleIntent() {
  return { left: false, right: false, up: false, down: false, jumpPressed: false, light: false, heavy: false, special: false, dash: 0 };
}
