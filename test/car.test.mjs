import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { assembleArmored } from '../src/car/armored.js';
import { copyCar, freeze } from '../src/car/model.js';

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

// The armored car with plain materials: the real ones need a graphics card.
const plain = () => new Proxy({}, { get: (all, name) => (all[name] ??= new THREE.MeshStandardMaterial({ color: '#4a4d51' })) });
test('an armored rival stays grey and only its stripes take the colour of the player', () => {
  const rival = copyCar(assembleArmored(plain()), '#2f7bff'), colors = {};
  rival.root.traverse((o) => { if (o.isMesh && o.name) colors[o.name] = o.material.color.getHexString(); });
  assert.equal(colors.paint, '2f7bff'); assert.equal(colors.hull, '4a4d51');
  assert.ok(rival.wheels.length === 4 && rival.turret.children.length);
});
test('the shots of the armored car leave from the tips of its own weapons', () => {
  const car = assembleArmored(plain());
  // Most forward point of the model around a line parallel to the car.
  const tip = (group, { x, y }, z0) => {
    let best = -Infinity;
    group.traverse((o) => {
      const q = o.isMesh && o.geometry.attributes.position;
      for (let i = 0; q && i < q.count; i++) if (Math.hypot(q.getX(i) - x, q.getY(i) - y) < 0.11 && q.getZ(i) < z0 + 0.12) best = Math.max(best, q.getZ(i));
    });
    return best;
  };
  assert.equal(car.guns.length, 4);
  const [body, turret] = car.chassis.children;
  for (const g of [...car.guns, ...car.pods]) assert.ok(Math.abs(tip(body, g, g.z) - g.z) < 0.08, `muzzle at ${g.toArray()}`);
  assert.ok(Math.abs(tip(turret, car.roofGun, car.roofGun.z) - car.roofGun.z) < 0.08);
});
