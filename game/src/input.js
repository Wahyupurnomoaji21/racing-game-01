// Sunset Apex GP — the input: keyboard driving and mouse clicks on the menus.
// One shared state object; the game loop reads it, the menus read the clicks.

/** The live input state: which keys are held, and where the mouse clicked. */
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    nitro: false,
    /** The last click in logical 1280x720 coordinates, or null. */
    click: null,
    /** Keys pressed since the last frame was read, for one-shot actions. */
    pressed: new Set(),
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'nitro', ShiftRight: 'nitro',
};

/** Wire the keyboard and mouse to `input`, on the canvas's window. */
export function bindInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) {
      input[mapped] = true;
      event.preventDefault();
    }
    if (['Enter', 'KeyP', 'KeyR', 'KeyM', 'KeyT', 'Escape', 'Space'].includes(event.code)) {
      input.pressed.add(event.code);
      if (event.code === 'Space') event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) input[mapped] = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  });
  window.addEventListener('blur', () => {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.nitro = false;
  });
}

/** Was `code` pressed since the last frame? Consumes the press. */
export function wasPressed(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

/** True when the click, if any, falls inside the rectangle. */
export function clickedInside(input, rect) {
  if (!input.click) return false;
  const { x, y } = input.click;
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** Clear the click after the frame has read it, so it fires once. */
export function clearClick(input) {
  input.click = null;
}
