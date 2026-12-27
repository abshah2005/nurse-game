// Keyboard + mouse (pointer lock) + touch (virtual stick, drag-to-look, buttons).
export function createInput(canvas, ui) {
  const st = {
    move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, run: false, crouch: false, lookBack: false,
    action: false, actionPressed: false, touch: false, locked: false,
  };
  const keys = new Set();
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  st.touch = isTouch;

  // ---------- keyboard ----------
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    keys.add(e.code);
    if (e.code === 'KeyC') st.crouch = !st.crouch;
    if (e.code === 'KeyE') st.actionPressed = true;
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // ---------- mouse ----------
  let rmb = false;
  canvas.addEventListener('mousedown', (e) => { if (e.button === 2) rmb = true; });
  addEventListener('mouseup', (e) => { if (e.button === 2) rmb = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('mousemove', (e) => {
    if (!st.locked) return;
    st.look.x += e.movementX;
    st.look.y += e.movementY;
  });
  document.addEventListener('pointerlockchange', () => {
    st.locked = document.pointerLockElement === canvas;
    if (!st.locked && !isTouch) ui.onUnlock?.();
  });
  st.requestLock = () => {
    if (isTouch) return;
    try { const p = canvas.requestPointerLock(); p?.catch?.(() => {}); } catch {}
  };

  // ---------- touch ----------
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const lookT = { id: null, x: 0, y: 0 };
  const btn = { run: false, look: false, breath: false };
  if (isTouch) {
    const zone = ui.touchZone;
    zone.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.target.closest('.tbtn')) continue;
        if (t.clientX < innerWidth * 0.45 && stick.id === null) {
          stick.id = t.identifier; stick.ox = t.clientX; stick.oy = t.clientY; stick.x = 0; stick.y = 0;
          ui.showStick(stick.ox, stick.oy, 0, 0);
        } else if (lookT.id === null) { lookT.id = t.identifier; lookT.x = t.clientX; lookT.y = t.clientY; }
      }
      e.preventDefault();
    }, { passive: false });
    zone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stick.id) {
          let dx = t.clientX - stick.ox, dy = t.clientY - stick.oy;
          const R = 60, l = Math.hypot(dx, dy);
          if (l > R) { dx *= R / l; dy *= R / l; }
          stick.x = dx / R; stick.y = dy / R;
          ui.showStick(stick.ox, stick.oy, dx, dy);
        } else if (t.identifier === lookT.id) {
          st.look.x += (t.clientX - lookT.x) * 2.2;
          st.look.y += (t.clientY - lookT.y) * 2.2;
          lookT.x = t.clientX; lookT.y = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stick.id) { stick.id = null; stick.x = stick.y = 0; ui.hideStick(); }
        if (t.identifier === lookT.id) lookT.id = null;
      }
    };
    zone.addEventListener('touchend', end);
    zone.addEventListener('touchcancel', end);
    const hold = (el, key) => {
      el.addEventListener('touchstart', (e) => { btn[key] = true; el.classList.add('on'); e.preventDefault(); e.stopPropagation(); }, { passive: false });
      const up = (e) => { btn[key] = false; el.classList.remove('on'); e.preventDefault(); };
      el.addEventListener('touchend', up); el.addEventListener('touchcancel', up);
    };
    hold(ui.btnRun, 'run');
    hold(ui.btnLook, 'look');
    hold(ui.btnBreath, 'breath');
    ui.btnCrouch.addEventListener('touchstart', (e) => { st.crouch = !st.crouch; ui.btnCrouch.classList.toggle('on', st.crouch); e.preventDefault(); e.stopPropagation(); }, { passive: false });
    ui.btnAct.addEventListener('touchstart', (e) => { st.actionPressed = true; e.preventDefault(); e.stopPropagation(); }, { passive: false });
  }

  st.update = () => {
    let x = 0, y = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (stick.id !== null) { x = stick.x; y = -stick.y; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    st.move.x = x; st.move.y = y;
    st.run = keys.has('ShiftLeft') || keys.has('ShiftRight') || btn.run || (stick.id !== null && l > 0.97);
    st.lookBack = keys.has('KeyQ') || rmb || btn.look;
    st.breath = keys.has('Space') || btn.breath;
    if (keys.has('ControlLeft')) st.crouchHold = true; else st.crouchHold = false;
    st.action = st.actionPressed;
    st.actionPressed = false;
  };
  st.consumeLook = () => { const l = { x: st.look.x, y: st.look.y }; st.look.x = st.look.y = 0; return l; };
  return st;
}
