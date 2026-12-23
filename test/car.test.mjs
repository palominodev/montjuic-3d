import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { copyCar, freeze } from '../src/car/model.js';
import { Parts, coarsen } from '../src/car/surface.js';

test('a rival that joins while this player is invisible does not look invisible', () => {
  const paint = new THREE.MeshBasicMaterial({ color: '#f7a200' }), root = new THREE.Group(), chassis = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(), paint); body.name = 'paint';
  chassis.add(body, new THREE.Group()); root.add(chassis);
  const blank = freeze(root);
  Object.assign(paint, { transparent: true, opacity: 0.14 });
  const rival = copyCar({ blank, wheels: [] }, '#2f7bff').chassis.children[0].material;
  assert.equal(rival.opacity, 1); assert.equal(rival.transparent, false);
  assert.equal(rival.color.getHexString(), '2f7bff'); assert.equal(paint.color.getHexString(), 'f7a200');
});

test('the car for a phone has far fewer triangles, the same size and no gaps between materials', () => {
  const p = new Parts();
  p.add('paint', new THREE.PlaneGeometry(1, 1, 100, 100)); p.add('carbon', new THREE.PlaneGeometry(1, 1, 100, 100).translate(1, 0, 0)); p.add('glow', new THREE.PlaneGeometry(0.004, 1));
  const g = p.group({}), [paint, carbon, glow] = g.children, count = (m) => m.geometry.attributes.position.count / 3;
  const size = () => new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()), before = size();
  coarsen(g, 0.05);
  assert.ok(count(paint) > 100 && count(paint) < 20000 * 0.2, `${count(paint)} triangles`);
  assert.ok(size().distanceTo(before) < 0.1);
  const seam = (m) => { const a = m.geometry.attributes.position, s = new Set(); for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - 0.5) < 0.026) s.add(a.getY(i).toFixed(4)); return [...s].sort(); };
  assert.deepEqual(seam(paint), seam(carbon));
  assert.equal(count(glow), 2); // thin lights would vanish
});
