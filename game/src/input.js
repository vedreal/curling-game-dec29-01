// Keyboard and mouse, normalized to the game's 1280x720 logical space.
// Mouse aims and charges; keys fine-aim, set turn, call shots and sweep.
// The game is fully playable with either, best with both.
import { VIEW } from './config.js';

export function attachInput(canvas, handlers) {
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h);
    const ox = (rect.width - VIEW.w * scale) / 2;
    const oy = (rect.height - VIEW.h * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  };

  canvas.addEventListener('pointermove', (e) => handlers.onAim(toLogical(e)));
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    handlers.onPress(toLogical(e));
  });
  canvas.addEventListener('pointerup', (e) => handlers.onRelease(toLogical(e)));
  canvas.addEventListener('pointercancel', () => handlers.onRelease(null));

  const down = new Set();
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
    if (down.has(key)) return;
    down.add(key);
    handlers.onKey(key, true);
  });
  window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    down.delete(key);
    handlers.onKey(key, false);
  });
  return { isDown: (key) => down.has(key) };
}
