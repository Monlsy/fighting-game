// Both players' keys. One keyboard, two fighters: P1 on A/D/W/S + F/G/H,
// P2 on the arrows + K/L/;. The input object keeps the keys currently held
// and the ones pressed since the last frame was read, so a tap is never
// lost between frames and a held key never fires twice.
export const PLAYER_KEYS = {
  p1: {
    left: 'KeyA',
    right: 'KeyD',
    jump: 'KeyW',
    block: 'KeyS',
    light: 'KeyF',
    medium: 'KeyG',
    heavy: 'KeyH',
  },
  p2: {
    left: 'ArrowLeft',
    right: 'ArrowRight',
    jump: 'ArrowUp',
    block: 'ArrowDown',
    light: 'KeyK',
    medium: 'KeyL',
    heavy: 'Semicolon',
  },
};

export const ACTION_CONFIRM = 'Enter';
export const ACTION_PAUSE = 'KeyP';

export function createInput() {
  const input = {
    held: new Set(),
    pressed: new Set(),
    attach() {
      window.addEventListener('keydown', (event) => {
        if (event.repeat) return;
        input.held.add(event.code);
        input.pressed.add(event.code);
        if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
      });
      window.addEventListener('keyup', (event) => {
        input.held.delete(event.code);
      });
      window.addEventListener('blur', () => {
        input.held.clear();
      });
    },
    /** Was this key pressed since the last read? Consumes the press. */
    wasPressed(code) {
      const hit = input.pressed.has(code);
      if (hit) input.pressed.delete(code);
      return hit;
    },
    /** Forget every press: called once a frame after the game has read them. */
    endFrame() {
      input.pressed.clear();
    },
  };
  return input;
}

/**
 * Read one player's intent for this frame: -1/0/1 to walk, a jump tap, a
 * held block, and at most one attack tap (heavy wins over medium over
 * light when two land in the same frame).
 */
export function readPlayer(input, keys) {
  const left = input.held.has(keys.left) ? -1 : 0;
  const right = input.held.has(keys.right) ? 1 : 0;
  let attack = null;
  if (input.wasPressed(keys.heavy)) attack = 'heavy';
  else if (input.wasPressed(keys.medium)) attack = 'medium';
  else if (input.wasPressed(keys.light)) attack = 'light';
  return {
    move: left + right,
    jump: input.wasPressed(keys.jump),
    block: input.held.has(keys.block),
    attack,
  };
}
