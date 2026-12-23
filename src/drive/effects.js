// Puffs, tracers and scorch marks, all instanced.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 0, 1);

function pool(scene, geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  mesh.frustumCulled = false;
  const white = new THREE.Color('#fff');
  for (let i = 0; i < count; i++) { mesh.setMatrixAt(i, zero); mesh.setColorAt(i, white); }
  scene.add(mesh);
  return { mesh, zero, next: 0, count, take() { const i = this.next; this.next = (i + 1) % count; return i; }, clear() { for (let i = 0; i < count; i++) mesh.setMatrixAt(i, zero); mesh.instanceMatrix.needsUpdate = true; } };
}

export function createEffects(scene, toon) {
  const ball = new THREE.IcosahedronGeometry(1, 2);
  const smoke = pool(scene, ball, toon('#fff'), 700), fire = pool(scene, ball, new THREE.MeshBasicMaterial(), 500);
  const marks = pool(scene, new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: '#2b211c', transparent: true, opacity: 0.65, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 240);
  const tracers = pool(scene, new THREE.CylinderGeometry(0.035, 0.035, 1, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#bfeaff' }), 80);
  const live = new Map([[smoke, new Map()], [fire, new Map()]]);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color();
  const rnd = (k) => (Math.random() - 0.5) * 2 * k;

  function puff(p, at, { size, life, color, v = [0, 0, 0], grow = 1, spread = 0 }) {
    const i = p.take();
    live.get(p).set(i, { x: at.x + rnd(spread), y: at.y + rnd(spread), z: at.z + rnd(spread), v: v.map((k) => k), size, life, age: 0, grow });
    p.mesh.setColorAt(i, c.set(color)); p.mesh.instanceColor.needsUpdate = true;
  }
  return {
    smoke: (at, o) => puff(smoke, at, { size: 0.35, life: 0.9, color: '#e9e4dc', grow: 2.2, ...o }),
    fire: (at, o) => puff(fire, at, { size: 0.3, life: 0.2, color: '#ffc14a', ...o }),
    spark(at, n) {
      for (let k = 0; k < 5; k++) puff(fire, at, { size: 0.07, life: 0.25, color: k % 2 ? '#ffd873' : '#ff9a3d', v: [n[0] * 6 + rnd(4), n[2] * 6 + rnd(4) + 2, -n[1] * 6 + rnd(4)] });
      puff(smoke, at, { size: 0.16, life: 0.45, color: '#dccbb2', grow: 2.5, v: [n[0], n[2] + 0.6, -n[1]] });
    },
    blast(at) {
      puff(fire, at, { size: 2.2, life: 0.16, color: '#fff6d8', grow: 1.6 });
      for (let k = 0; k < 22; k++) puff(fire, at, { size: 0.7 + Math.random() * 0.8, life: 0.3 + Math.random() * 0.3, color: ['#ffd257', '#ff9430', '#f2541b'][k % 3], v: [rnd(11), 3 + Math.random() * 9, rnd(11)], spread: 0.8 });
      for (let k = 0; k < 20; k++) puff(smoke, at, { size: 0.7 + Math.random() * 0.7, life: 1 + Math.random() * 0.9, color: ['#5c5450', '#8b807a', '#b5aaa2'][k % 3], v: [rnd(5), 2 + Math.random() * 5, rnd(5)], grow: 2.4, spread: 1.2 });
    },
    mark(at, n, r) {
      const i = marks.take(), d = new THREE.Vector3(n[0], n[2], -n[1]);
      marks.mesh.setMatrixAt(i, m.compose(at.clone().addScaledVector(d, 0.06), q.setFromUnitVectors(UP, d), s.setScalar(r))); marks.mesh.instanceMatrix.needsUpdate = true;
    },
    tracers(list) {
      for (let i = 0; i < tracers.count; i++) {
        const b = list[i];
        tracers.mesh.setMatrixAt(i, b ? m.compose(b.p, q.setFromUnitVectors(UP, b.d), s.set(1, 1, 3.2)) : tracers.zero);
      }
      tracers.mesh.instanceMatrix.needsUpdate = true;
    },
    update(dt) {
      q.identity();
      for (const [p, items] of live) {
        for (const [i, o] of items) {
          o.age += dt;
          if (o.age >= o.life) { items.delete(i); p.mesh.setMatrixAt(i, p.zero); continue; }
          const t = o.age / o.life, k = Math.exp(-2.5 * dt);
          o.x += o.v[0] * dt; o.y += o.v[1] * dt; o.z += o.v[2] * dt; o.v[0] *= k; o.v[1] *= k; o.v[2] *= k;
          p.mesh.setMatrixAt(i, m.compose(s.set(o.x, o.y, o.z).clone(), q, new THREE.Vector3().setScalar(o.size * (1 + (o.grow - 1) * Math.sqrt(t)) * Math.min(1, (1 - t) * 2.2))));
        }
        p.mesh.instanceMatrix.needsUpdate = true;
      }
    },
    clear() { for (const items of live.values()) items.clear(); for (const p of [smoke, fire, marks, tracers]) p.clear(); },
    show(on) { for (const p of [smoke, fire, marks, tracers]) p.mesh.visible = on; },
  };
}
