// Keyboard + mouse input. Mouse position banks and pitches; keys do the same,
// SPACE samples, W/S (or Shift/Ctrl) work the weak throttle.

export function makeInput(canvas, onAction) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false };
  addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) onAction(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointermove', (e) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = (e.clientY / innerHeight) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => onAction('Pointer'));
  return {
    read() {
      let bank = 0, pitch = 0, throttle = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) bank -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) bank += 1;
      if (keys.has('ArrowUp')) pitch -= 1;
      if (keys.has('ArrowDown')) pitch += 1;
      if (keys.has('KeyW') || keys.has('ShiftLeft')) throttle += 1;
      if (keys.has('KeyS') || keys.has('ControlLeft')) throttle -= 1;
      if (mouse.active && bank === 0 && pitch === 0) {
        bank = Math.max(-1, Math.min(1, mouse.x * 1.5));
        pitch = Math.max(-1, Math.min(1, -mouse.y * 1.2));
      }
      return { bank, pitch, throttle, sample: keys.has('Space') };
    },
  };
}
