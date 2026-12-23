import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { assembleArmored } from '../src/car/armored.js';
import { assembleGunner } from '../src/car/gunner.js';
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

// The armored car with plain materials: the real ones need a graphics card.
const plain = () => new Proxy({}, { get: (all, name) => (all[name] ??= new THREE.MeshStandardMaterial({ color: '#4a4d51' })) });
test('an armored rival stays grey and only its stripes take the colour of the player', () => {
  const rival = copyCar(assembleArmored(plain()), '#2f7bff'), colors = {};
  rival.root.traverse((o) => { if (o.isMesh && o.name) colors[o.name] = o.material.color.getHexString(); });
  assert.equal(colors.paint, '2f7bff'); assert.equal(colors.hull, '4a4d51');
  assert.ok(rival.wheels.length === 4 && rival.turret.children.length);
});
// Most forward point of the model around a line parallel to the car.
const tip = (group, { x, y }, z0) => {
  let best = -Infinity;
  group.traverse((o) => {
    const q = o.isMesh && o.geometry.attributes.position;
    for (let i = 0; q && i < q.count; i++) if (Math.hypot(q.getX(i) - x, q.getY(i) - y) < 0.11 && q.getZ(i) < z0 + 0.12) best = Math.max(best, q.getZ(i));
  });
  return best;
};
for (const [name, make] of [['armored', assembleArmored], ['gunner', assembleGunner]]) test(`the shots of the ${name} car leave from the tips of its own weapons`, () => {
  const car = make(plain());
  assert.equal(car.guns.length, 4);
  const [body, turret] = car.chassis.children;
  for (const g of [...car.guns, ...car.pods]) assert.ok(Math.abs(tip(body, g, g.z) - g.z) < 0.08, `muzzle at ${g.toArray()}`);
  assert.ok(Math.abs(tip(turret, car.roofGun, car.roofGun.z) - car.roofGun.z) < 0.08);
});
test('a gunner rival wears the colour of the player on its bodywork and keeps its stripes', () => {
  const rival = copyCar(assembleGunner(plain()), '#2f7bff'), colors = {};
  rival.root.traverse((o) => { if (o.isMesh && o.name) colors[o.name] = o.material.color.getHexString(); });
  assert.equal(colors.paint, '2f7bff'); assert.equal(colors.stripe, '4a4d51');
  assert.ok(rival.wheels.length === 4 && rival.turret.children.length);
});
