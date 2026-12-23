import test from 'node:test';
import assert from 'node:assert/strict';
import { crossCar, sample } from '../src/net/motion.js';
import { Match, RULES } from '../src/net/match.js';
import { MINE, mineTriggered } from '../src/drive/powerups.js';

const S = (x, yaw = 0) => [x, 0, 0, yaw, 0, 0, 0, 0, 0, 0, 0];
test('a rival moves evenly between the positions received', () => {
  const list = [{ at: 0, s: S(0) }, { at: 50, s: S(2) }, { at: 100, s: S(4) }];
  assert.equal(sample(list, 25)[0], 1); assert.equal(sample(list, 75)[0], 3);
  assert.equal(sample(list, 500)[0], 4); assert.equal(sample(list, -5)[0], 0);
});
test('a rival turns the short way and does not slide across the map when it comes back', () => {
  const turn = sample([{ at: 0, s: S(0, 3.1) }, { at: 50, s: S(0, -3.1) }], 25)[3];
  assert.ok(Math.abs(Math.cos(turn) + 1) < 1e-3);
  assert.equal(sample([{ at: 0, s: S(0) }, { at: 50, s: S(200) }], 25)[0], 200);
});
test('a bullet hits the whole length of a car, not the air beside it', () => {
  const car = { center: { x: 0, y: 1, z: 0 }, yaw: 0 }, down = { x: 0, y: 0, z: 1 };
  assert.ok(crossCar({ x: 2.2, y: 1, z: -10 }, down, 20, car) !== null);
  assert.equal(crossCar({ x: 4, y: 1, z: -10 }, down, 20, car), null);
  assert.equal(crossCar({ x: 0, y: 1, z: -10 }, down, 5, car), null);
  assert.equal(crossCar({ x: 2.2, y: 1, z: -10 }, down, 20, { ...car, yaw: Math.PI / 2 }), null);
});
test('a mine waits for a rival car to come closer than for a target', () => {
  assert.equal(mineTriggered(2, [5], MINE.car), false); assert.equal(mineTriggered(2, [3.9], MINE.car), true);
});
test('a missile that hits a car takes 50 even if the car has moved on', () => {
  const m = new Match(), a = m.join('a'), b = m.join('b'); m.update(RULES.protection);
  b.pos = { x: 50, y: 0, h: 0 };
  m.blast(a.id, { x: 44, y: 0, h: 0 }, b.id); assert.equal(b.hp, 50);
});
