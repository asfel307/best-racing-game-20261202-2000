// Keyboard and mouse input. Arrows or WASD drive, Space brakes, P pauses,
// M mutes, R restarts, Enter confirms. Clicks are reported as menu taps
// with canvas coordinates so the menu buttons work with the mouse.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let click = null;
  const codeMap = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'brake',
  };
  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'Enter') pressed.add(ACTION_CONFIRM);
      if (e.code === 'KeyP' || e.code === 'Escape') pressed.add(ACTION_PAUSE);
      if (e.code === 'KeyR') pressed.add(ACTION_RESTART);
      if (e.code === 'KeyM') pressed.add(ACTION_MUTE);
    }
    if (codeMap[e.code]) keys.add(codeMap[e.code]);
  }
  function onKeyUp(e) {
    if (codeMap[e.code]) keys.delete(codeMap[e.code]);
  }
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    click = { x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) };
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  return {
    /** -1..1 steering and throttle/brake for this frame. */
    drive() {
      const steer = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
      const throttle = keys.has('up') ? 1 : 0;
      const brake = (keys.has('down') || keys.has('brake')) ? 1 : 0;
      return { steer, throttle, brake };
    },
    consumeAction(action) {
      if (pressed.has(action)) { pressed.delete(action); return true; }
      return false;
    },
    consumeClick() {
      const c = click;
      click = null;
      return c;
    },
  };
}
