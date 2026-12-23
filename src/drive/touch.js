// Phone controls: a stick to drive, a thumb that drags the crosshair, and buttons.
export const STICK = 50; // px from the centre of the stick to its maximum
export const REACH = 0.24; // how near a rival attracts the crosshair, in half screen heights
const REST = 0.15, DRAG = 1.5, PULL = 0.7, EDGE = 0.95;
const clamp = (v, max) => Math.min(max, Math.max(-max, v));

// dx, dy: px from the centre of the stick, y down. steer: 1 left, -1 right, as in the car rules.
export function stickAt(dx, dy) {
  const axis = (v) => { const a = Math.min(1, Math.abs(v) / STICK); return a <= REST ? 0 : (Math.sign(v) * (a - REST)) / (1 - REST); };
  return { steer: 0 - axis(dx), throttle: 0 - axis(dy) };
}

// Crosshair (-1..1, y up) after the thumb moves dx, dy px on a screen of w x h.
export const dragAim = ({ x, y }, dx, dy, w, h) => ({ x: clamp(x + (dx * DRAG * 2) / w, EDGE), y: clamp(y - (dy * DRAG * 2) / h, EDGE) });

// Crosshair attracted by a rival at t: strongest on it, nothing at REACH.
export function softAim({ x, y }, t, aspect) {
  const dx = t.x - x, dy = t.y - y, far = Math.hypot(dx * aspect, dy), k = PULL * Math.max(0, 1 - far / REACH);
  return { x: x + dx * k, y: y + dy * k };
}

// root holds #stickZone, #aimZone and the buttons: data-hold is kept in held while pressed, data-tap is told once.
export function createTouch(root, { held, tap, drag }) {
  const fingers = new Map(), lifted = new Set(), stick = root.querySelector('#stick'), knob = stick.querySelector('i');
  const state = { steer: 0, throttle: 0 };
  function lean(dx, dy) {
    Object.assign(state, stickAt(dx, dy));
    const k = Math.min(1, STICK / Math.max(1, Math.hypot(dx, dy)));
    knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  }
  function centre() { lean(0, 0); stick.style.transform = ''; }
  function lift(e) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId); f.el.classList.remove('down');
    if (f.stick) centre(); else if (f.el.dataset.hold) lifted.add(f.el.dataset.hold);
  }
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('[data-hold],[data-tap],#stickZone,#aimZone');
    if (!el) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId);
    const isStick = el.id === 'stickZone';
    if (isStick && [...fingers.values()].some((f) => f.stick)) return; // one thumb drives
    fingers.set(e.pointerId, { el, stick: isStick, x: e.clientX, y: e.clientY }); el.classList.add('down');
    if (isStick) {
      const b = stick.getBoundingClientRect(); // the stick comes to the thumb
      stick.style.transform = `translate(${e.clientX - b.x - b.width / 2}px,${e.clientY - b.y - b.height / 2}px)`;
    } else if (el.dataset.hold) { held.add(el.dataset.hold); lifted.delete(el.dataset.hold); } else if (el.dataset.tap) tap(el.dataset.tap);
  });
  // Every finger but the one on the stick aims, also while it holds a button.
  root.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (f.stick) { lean(dx, dy); return; }
    f.x = e.clientX; f.y = e.clientY; drag(dx, dy);
  });
  root.addEventListener('pointerup', lift); root.addEventListener('pointercancel', lift);
  return {
    state,
    // After each frame, so that a tap shorter than one still counts.
    frame() { for (const k of lifted) held.delete(k); lifted.clear(); },
    reset() { for (const { el } of fingers.values()) el.classList.remove('down'); fingers.clear(); lifted.clear(); centre(); },
  };
}
