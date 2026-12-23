// Trees the car runs over fall down; they stand again when driving ends.
import * as THREE from 'three';

const CELL = 8, key = (x, y) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;

export function createForest({ list, tops, trunks }) {
  const cells = new Map(), falling = new Set(), fallen = new Set();
  list.forEach((t, i) => { const k = key(t.x, t.y); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), axis = new THREE.Vector3(), v = new THREE.Vector3(), base = new THREE.Vector3(), size = new THREE.Vector3();
  const none = new THREE.Matrix4().makeScale(0, 0, 0);
  let hidden = new Set();
  const pose = (i, angle, dir) => {
    const t = list[i];
    q.setFromAxisAngle(axis.set(-Math.sin(dir), 0, -Math.cos(dir)), -angle).multiply(t.q);
    base.set(t.x, t.h - 0.3, -t.y);
    trunks.setMatrixAt(i, m.compose(base, q, size.set(1, t.tall + 0.6, 1)));
    v.set(0, t.tall + t.size * 0.4 + 0.3, 0).applyQuaternion(q).add(base);
    tops.setMatrixAt(i, m.compose(v, q, size.setScalar(t.size)));
    tops.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = true;
  };
  return {
    hit(car) { // returns the trees knocked over in this frame
      const out = [], fx = Math.cos(car.yaw), fy = Math.sin(car.yaw);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const i of cells.get(key(car.x + a * CELL, car.y + b * CELL)) ?? []) {
        const t = list[i], dx = t.x - car.x, dy = t.y - car.y;
        if (fallen.has(i) || Math.abs(dx * fx + dy * fy) > 2.5 || Math.abs(dy * fx - dx * fy) > 1.15 || car.h > t.h + t.tall) continue;
        t.fall = { angle: 0.02, speed: 0.8, dir: Math.atan2(car.vy, car.vx) };
        fallen.add(i); falling.add(i); out.push(t);
      }
      return out;
    },
    update(dt) {
      for (const i of falling) {
        const f = list[i].fall;
        f.speed += 9 * Math.sin(f.angle) * dt + dt; f.angle = Math.min(1.5, f.angle + f.speed * dt);
        pose(i, f.angle, f.dir);
        if (f.angle === 1.5) falling.delete(i);
      }
    },
    // Hides the trees that stand between the camera and the car.
    unveil(eye, car) {
      const now = new Set(), dx = car.x - eye.x, dy = car.y + eye.z, l2 = dx * dx + dy * dy || 1;
      for (let a = -1; a <= 2; a++) for (let b = -1; b <= 2; b++) for (const i of cells.get(key(Math.min(car.x, eye.x) + a * CELL, Math.min(car.y, -eye.z) + b * CELL)) ?? []) {
        const t = list[i], k = Math.min(1, Math.max(0, ((t.x - eye.x) * dx + (t.y + eye.z) * dy) / l2));
        if (!fallen.has(i) && Math.hypot(eye.x + dx * k - t.x, -eye.z + dy * k - t.y) < t.size + 0.6) now.add(i);
      }
      for (const i of hidden) if (!now.has(i) && !fallen.has(i)) pose(i, 0, 0);
      for (const i of now) if (!hidden.has(i)) { tops.setMatrixAt(i, none); trunks.setMatrixAt(i, none); tops.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = true; }
      hidden = now;
    },
    reset() { for (const i of hidden) pose(i, 0, 0); hidden = new Set(); for (const i of fallen) pose(i, 0, 0); falling.clear(); fallen.clear(); },
  };
}
