import test from 'node:test';
import assert from 'node:assert/strict';
import { Magazine, GUN, MISSILE } from '../src/drive/weapons.js';

const drain = (m) => { let n = 0; while (m.fire()) { n++; m.update(m.interval); } return n; };

for (const [name, spec, size, reload] of [['gun', GUN, 30, 2], ['missiles', MISSILE, 6, 6]]) {
  test(`${name}: ${size} shots, then a ${reload} s reload`, () => {
    const m = new Magazine(spec);
    assert.equal(drain(m), size);
    assert.equal(m.reloading, true);
    m.update(reload - m.interval - 0.05);
    assert.equal(m.fire(), false);
    m.update(0.06);
    assert.equal(m.reloading, false);
    assert.equal(m.left, size);
    assert.equal(m.fire(), true);
  });
}
test('manual reload works only on a used magazine and blocks fire', () => {
  const m = new Magazine(GUN);
  m.reload(); assert.equal(m.reloading, false);
  m.fire(); m.update(1); m.reload();
  assert.equal(m.reloading, true); assert.equal(m.fire(), false);
  m.update(1); assert.ok(Math.abs(m.progress - 0.5) < 1e-9);
  m.update(1.01); assert.equal(m.left, 30);
});
test('rate of fire is limited by the interval', () => {
  const m = new Magazine(GUN);
  assert.equal(m.fire(), true); assert.equal(m.fire(), false);
  m.update(m.interval); assert.equal(m.fire(), true);
});
