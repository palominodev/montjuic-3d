import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createCar, step } from '../src/drive/physics.js';

const none = { throttle: 0, steer: 0, jump: false };
const run = (car, input, field, s) => { for (let i = 0; i < s * 120; i++) step(car, input, 1 / 120, field); return car; };
const flat = { height: () => 0 };
const wall = { height: (x) => (x > 20 ? 14 : 0) };

test('accelerates, brakes and reverses', () => {
  const c = run(createCar(0, 0, 0, flat), { ...none, throttle: 1 }, flat, 3);
  assert.ok(c.x > 30 && c.speed > 20);
  run(c, { ...none, throttle: -1 }, flat, 4);
  assert.ok(c.speed < -3);
});
test('steers left with positive steer, and not while standing', () => {
  const still = run(createCar(0, 0, 0, flat), { ...none, steer: 1 }, flat, 1);
  assert.equal(still.yaw, 0);
  const c = run(createCar(0, 0, 0, flat), { throttle: 1, steer: 1, jump: false }, flat, 1.5);
  assert.ok(c.yaw > 0.3 && c.y > 0);
});
test('a wall stops the car and a turbo jump clears it', () => {
  const c = run(createCar(0, 0, 0, wall), { ...none, throttle: 1 }, wall, 4);
  assert.ok(c.x < 20 && c.h < 0.5, `x ${c.x} h ${c.h}`);
  run(c, { ...none, throttle: 1, jump: true }, wall, 3);
  assert.ok(c.x > 22 && c.h >= 13.9, `x ${c.x} h ${c.h}`);
});
test('follows a slope', () => {
  const hill = { height: (x) => Math.max(0, x * 0.3) };
  const c = run(createCar(5, 0, 0, hill), { ...none, throttle: 1 }, hill, 2);
  assert.ok(Math.abs(c.h - c.x * 0.3) < 0.4 && Math.abs(c.pitch - Math.atan(0.3)) < 0.05);
});

test('stays parked on a slope', () => {
  const hill = { height: (x) => x * 0.4 };
  const c = run(createCar(50, 0, 0, hill), none, hill, 5);
  assert.ok(Math.abs(c.x - 50) < 0.1, `x ${c.x}`);
});

test('every zone of the real map can be reached by driving and jumping', async () => {
  const out = await build({
    stdin: { contents: "export { buildCastle, bounds } from './src/castle.js'; export { buildField } from './src/drive/field.js';", resolveDir: '.' },
    bundle: true, format: 'esm', write: false, platform: 'node',
  });
  const { buildCastle, bounds, buildField } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].text).toString('base64')}`);
  const { builder, land } = buildCastle(() => [0, 0]);
  const field = buildField(bounds, builder, land);
  const zones = {
    bridge: [76, 57], moat: [60, 66], rampart: [40, 100], seaBastion: [70, -5], terrace: [-20, 45], courtyard: [-3, 2], outside: [-20, 160],
    second: [-200, -40], tongue: [-285, -215], ravelin: [-122, -57], southHill: [40, -200], west: [-400, 100], port: [300, -250], north: [250, 220],
  };
  const car = createCar(112, 80, 3.68, field);
  const missed = [];
  for (const [name, [x, y]] of Object.entries(zones)) {
    let near = Infinity, stuck = 0;
    for (let i = 0; i < 120 * 90 && near > 6; i++) {
      const want = Math.atan2(y - car.y, x - car.x), d = Math.hypot(x - car.x, y - car.y);
      const e = Math.atan2(Math.sin(want - car.yaw), Math.cos(want - car.yaw));
      stuck = Math.abs(car.speed) < 1.5 ? stuck + 1 : 0;
      const slow = Math.max(7, d * 0.5);
      // Blocked for a while: back off, then come again.
      const back = i % 1200 > 1080;
      step(car, { throttle: back ? -1 : car.speed > slow ? -1 : 1, steer: Math.max(-1, Math.min(1, e * 2.5)) * (back ? -1 : 1), jump: stuck > 40 }, 1 / 120, field);
      near = Math.min(near, d);
      assert.ok(Number.isFinite(car.h) && car.x > bounds.w && car.x < bounds.e && car.y > bounds.s && car.y < bounds.n);
    }
    if (near > 6) { missed.push(`${name} ${near.toFixed(1)} at ${car.x.toFixed(0)},${car.y.toFixed(0)},${car.h.toFixed(1)}`); Object.assign(car, createCar(x, y, 0, field)); }
  }
  assert.deepEqual(missed, []);
});
