import test from 'node:test';
import assert from 'node:assert/strict';
import { REACH, STICK, createTouch, dragAim, softAim, stickAt } from '../src/drive/touch.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('the stick drives: up accelerates, down reverses, sideways steers', () => {
  assert.deepEqual(stickAt(0, -STICK), { steer: 0, throttle: 1 });
  assert.deepEqual(stickAt(0, STICK), { steer: 0, throttle: -1 });
  assert.deepEqual(stickAt(-STICK, 0), { steer: 1, throttle: 0 });
  assert.deepEqual(stickAt(STICK, 0), { steer: -1, throttle: 0 });
});
test('the stick answers in proportion, rests near the centre and never passes the maximum', () => {
  const some = stickAt(-STICK * 0.4, 0).steer, more = stickAt(-STICK * 0.7, 0).steer;
  assert.ok(some > 0 && some < more && more < 1);
  assert.deepEqual(stickAt(3, -3), { steer: 0, throttle: 0 });
  assert.deepEqual(stickAt(-900, -900), { steer: 1, throttle: 1 });
});
test('dragging moves the crosshair the same way as the thumb and keeps it on screen', () => {
  const p = dragAim({ x: 0, y: 0 }, 20, 10, 800, 400);
  assert.ok(p.x > 0 && p.y < 0); near(p.x, -p.y); // same share of each side
  const far = dragAim({ x: 0, y: 0 }, 9000, -9000, 800, 400);
  assert.ok(far.x < 1 && far.y < 1);
});
test('the crosshair sticks a little to a near rival without jumping onto it', () => {
  const p = softAim({ x: 0, y: 0 }, { x: 0.05, y: 0 }, 2);
  assert.ok(p.x > 0 && p.x < 0.05); assert.equal(p.y, 0);
});
test('a rival out of reach does not move the crosshair', () => {
  assert.deepEqual(softAim({ x: 0, y: 0 }, { x: 0, y: REACH }, 2), { x: 0, y: 0 });
  assert.deepEqual(softAim({ x: 0, y: 0 }, { x: REACH / 2, y: 0 }, 2), { x: 0, y: 0 }); // the screen is twice as wide
});
test('the crosshair can always be dragged away from a rival', () => {
  let last = -Infinity;
  for (let x = -REACH; x <= REACH; x += REACH / 50) { const p = softAim({ x, y: 0 }, { x: 0, y: 0 }, 1); assert.ok(p.x > last); last = p.x; }
});
test('a tap shorter than a frame still fires once, and a held button goes on until it is released', () => {
  const on = {}, part = () => ({ style: {}, classList: { add() {}, remove() {} }, setPointerCapture() {}, querySelector: part });
  const held = new Set(), touch = createTouch({ addEventListener: (type, f) => { on[type] = f; }, querySelector: part }, { held, tap() {}, drag() {} });
  const key = { ...part(), id: 'rocketKey', dataset: { hold: 'missile' } }; key.closest = () => key;
  const press = () => on.pointerdown({ target: key, pointerId: 1, preventDefault() {} }), lift = () => on.pointerup({ pointerId: 1 });
  press(); lift(); assert.ok(held.has('missile'));
  touch.frame(); assert.ok(!held.has('missile'));
  press(); touch.frame(); assert.ok(held.has('missile'));
  lift(); press(); touch.frame(); assert.ok(held.has('missile')); // pressed again within the same frame
});
