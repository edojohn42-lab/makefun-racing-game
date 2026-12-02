// input.js — keyboard + mouse, read every frame. Steering is ←/→ (or A/D),
// brake is ↓ or Space, VENT is Q, parachute is E, confirm is Enter, pause P.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, clicked: false };

  function onKey(e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(e.key)) e.preventDefault();
    if (e.type === 'keydown') {
      keys.add(e.key.toLowerCase());
      if (e.key === 'Enter') actions |= ACTION_CONFIRM;
      if (e.key.toLowerCase() === 'p') actions |= ACTION_PAUSE;
      if (e.key.toLowerCase() === 'm') actions |= ACTION_MUTE;
    } else keys.delete(e.key.toLowerCase());
  }

  function onMouse(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    if (e.type === 'mousedown') mouse.clicked = true;
  }

  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  canvas.addEventListener('mousedown', onMouse);
  canvas.addEventListener('mousemove', onMouse);

  return {
    /** {steer:-1..1, brake, vent, parachute} for this frame. */
    drive() {
      const steer = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
      return {
        steer,
        brake: keys.has('arrowdown') || keys.has(' ') || keys.has('s'),
        vent: keys.has('q'),
        parachute: keys.has('e'),
      };
    },
    /** Synthetic input for the autoplay playtest hook (same shape as drive()). */
    driveSynthetic(input) { return input; },
    takeActions() { const a = actions; actions = 0; return a; },
    takeClick() { const c = mouse.clicked; mouse.clicked = false; return c ? { x: mouse.x, y: mouse.y } : null; },
    mousePos() { return { x: mouse.x, y: mouse.y }; },
  };
}
