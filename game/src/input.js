// Keyboard and pointer input. The comet answers both: WASD or the arrow keys thrust
// it, and moving the mouse steers it toward the pointer. Space or a click confirms
// (start, restart), P or Escape pauses, B or a right-click fires a nova bomb.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BOMB = 4;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const keys = new Set();
  const pointer = { x: FIELD.width / 2, y: FIELD.height / 2, movedAt: -Infinity, down: false };
  let actions = 0;

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const offsetX = (rect.width - FIELD.width * scale) / 2;
    const offsetY = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  function onKeyDown(event) {
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
      return;
    }
    if (event.code === 'KeyB') {
      actions |= ACTION_BOMB;
      return;
    }
    if (MOVE_KEYS[event.code]) {
      keys.add(event.code);
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onPointerMove(event) {
    const point = toLogical(event.clientX, event.clientY);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.movedAt = performance.now();
  }

  function onPointerDown(event) {
    const point = toLogical(event.clientX, event.clientY);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.movedAt = performance.now();
    pointer.down = true;
    if (event.button === 2) actions |= ACTION_BOMB;
    else actions |= ACTION_CONFIRM;
  }

  function onPointerUp() {
    pointer.down = false;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onBlur() {
    keys.clear();
    pointer.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  /** The actions queued since the last read; reading clears them. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  /** The thrust direction from the keys held down, or null when none are held. */
  function keyVector() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      const move = MOVE_KEYS[code];
      if (move) {
        x += move[0];
        y += move[1];
      }
    }
    if (x === 0 && y === 0) return null;
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  /**
   * Where the comet should thrust: the keys when any are held, else toward the
   * pointer when it moved recently, else no thrust. `now` is performance.now().
   */
  function steerVector(player, now) {
    const keysVector = keyVector();
    if (keysVector) return keysVector;
    if (now - pointer.movedAt > 2000) return { x: 0, y: 0 };
    const dx = pointer.x - player.x;
    const dy = pointer.y - player.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 14) return { x: 0, y: 0 };
    return { x: dx / distance, y: dy / distance };
  }

  return { takeActions, steerVector };
}
