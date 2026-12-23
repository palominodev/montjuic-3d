import test from 'node:test';
import assert from 'node:assert/strict';
import { EDGE, markAt, nearestArrow } from '../src/drive/locator.js';

// Camera space: x right, y up, z towards the viewer. Half height of the view 1 at distance 1, twice as wide.
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const at = (x, y, z) => markAt({ x, y, z }, 1, 2);

test('a rival in view is marked where it is', () => {
  assert.deepEqual(at(0, 0, -10), { x: 0, y: 0, edge: false, angle: 0 });
  const m = at(10, 5, -10);
  assert.equal(m.edge, false); assert.equal(m.x, 0.5); assert.equal(m.y, 0.5);
});
test('a rival out of view is marked at the edge, with the arrow towards it', () => {
  const right = at(100, 0, -10), left = at(-100, 0, -10);
  assert.equal(right.edge, true); near(right.x, EDGE.x); assert.equal(right.angle, 0);
  near(left.x, -EDGE.x); near(Math.abs(left.angle), Math.PI);
});
test('a rival behind never shows as if it were in front', () => {
  const right = at(5, 0, 10), exact = at(0, 0, 10);
  assert.equal(right.edge, true); near(right.x, EDGE.x);
  assert.equal(exact.edge, true); near(exact.y, -EDGE.y);
});
test('with many marks only the nearest one out of view keeps its arrow', () => {
  const m = (edge, far) => ({ edge, far }), list = [m(false, 90), m(true, 50), m(true, 20), m(false, 5)];
  assert.deepEqual(nearestArrow(list), [list[0], list[2], list[3]]);
  assert.deepEqual(nearestArrow([m(false, 1)]), [m(false, 1)]);
});
