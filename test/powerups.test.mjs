import test from 'node:test';
import assert from 'node:assert/strict';
import { MINE, POWERS, Pickup, Powers, SPOTS, mineTriggered } from '../src/drive/powerups.js';
import { GUN, MISSILE, Magazine } from '../src/drive/weapons.js';
import { MAX_SPEED, createCar, step } from '../src/drive/physics.js';

test('a pickup is taken once and comes back after 20 s', () => {
  const p = new Pickup('shield', 10, 5, 2);
  assert.equal(p.take({ x: 20, y: 5, h: 2 }), false);
  assert.equal(p.take({ x: 11, y: 5, h: 2 }), true);
  assert.equal(p.take({ x: 11, y: 5, h: 2 }), false);
  p.update(19.9); assert.equal(p.ready, false);
  p.update(0.2); assert.equal(p.take({ x: 11, y: 5, h: 2 }), true);
});
test('a pickup is out of reach from far above', () => {
  assert.equal(new Pickup('shield', 10, 5, 2).take({ x: 10, y: 5, h: 12 }), false);
});

test('the map has two pickups of each power', () => assert.equal(SPOTS.length, POWERS.length * 2));
test('the locator is the tenth power', () => {
  assert.equal(POWERS.length, 10); assert.equal(POWERS[9].id, 'locator');
});
for (const { id } of POWERS) {
  const time = id === 'locator' ? 60 : 30;
  test(`${id}: needs stock, is spent on use and lasts ${time} s`, () => {
    const s = new Powers();
    assert.equal(s.use(id), false); assert.equal(s.active(id), false);
    s.add(id); s.add(id);
    assert.equal(s.use(id), true); assert.equal(s.stock[id], 1);
    s.update(time - 0.1); assert.equal(s.active(id), true);
    s.update(0.2); assert.equal(s.active(id), false);
  });
}
test('powers run at the same time and repeating one restarts its time', () => {
  const s = new Powers();
  s.add('speed'); s.add('speed'); s.add('damage');
  s.use('speed'); s.update(20); s.use('damage'); s.use('speed');
  assert.equal(s.left.speed, 30); assert.equal(s.left.damage, 30);
  s.update(15); assert.ok(s.active('speed') && s.active('damage'));
});
test('mines: three per use, none after that or after the time ends', () => {
  const s = new Powers();
  assert.equal(s.dropMine(), false);
  s.add('mines'); s.add('mines'); s.use('mines');
  assert.deepEqual([1, 2, 3, 4].map(() => s.dropMine()), [true, true, true, false]);
  assert.equal(s.active('mines'), false);
  s.use('mines'); s.dropMine(); s.update(30.1);
  assert.equal(s.dropMine(), false);
});
test('a mine waits 1 s and needs a target within 7 m', () => {
  assert.equal(MINE.reach, 7);
  assert.equal(mineTriggered(0.9, [3]), false);
  assert.equal(mineTriggered(1, [30, 6.9]), true);
  assert.equal(mineTriggered(60, [7.1]), false);
  assert.equal(mineTriggered(60, []), false);
});

for (const [name, spec] of [['gun', GUN], ['missiles', MISSILE]]) {
  test(`${name}: double load fills a double magazine and ends at the normal size`, () => {
    const m = new Magazine(spec);
    m.fire(); m.reload(); m.resize(spec.size * 2);
    assert.equal(m.left, spec.size * 2); assert.equal(m.reloading, false);
    m.update(1); m.fire(); m.resize(spec.size * 2); assert.equal(m.left, spec.size * 2 - 1);
    m.resize(spec.size); assert.equal(m.left, spec.size);
  });
  test(`${name}: quick reload takes half the time`, () => {
    const m = new Magazine(spec);
    m.fire(); m.reload(); m.rate = 2;
    m.update(spec.reload / 2 - 0.05); assert.equal(m.reloading, true);
    m.update(0.06); assert.equal(m.left, spec.size);
  });
}
test('a double magazine that is reloading when the power ends refills to the normal size', () => {
  const m = new Magazine(GUN);
  m.resize(60); m.left = 0; m.reload(); m.resize(30);
  assert.equal(m.reloading, true);
  m.update(2.1); assert.equal(m.left, 30);
});

test('boost raises the top speed by half and ends at the normal one', () => {
  const flat = { height: () => 0 }, car = createCar(0, 0, 0, flat);
  const run = (s, boost) => { for (let i = 0; i < s * 120; i++) step(car, { throttle: 1, steer: 0, boost }, 1 / 120, flat); return car.speed; };
  assert.ok(Math.abs(run(25, 1.5) - MAX_SPEED * 1.5) < 1);
  assert.ok(Math.abs(run(25) - MAX_SPEED) < 1);
});
