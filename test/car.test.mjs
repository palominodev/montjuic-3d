import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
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
