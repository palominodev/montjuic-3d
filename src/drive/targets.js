// Bullseyes spread over every area of the map.
import * as THREE from 'three';

const SPOTS = [[96, 62], [62, 66], [118, 52], [48, 118], [15, 95], [100, -8], [62, -20], [-3, 2], [-30, 52], [-12, 28], [-60, -60], [-120, 0], [-122, -57], [-95, 58],
  [-180, 20], [-215, -90], [-280, 10], [-285, -215], [-160, -140], [-20, 165], [-210, 120], [160, 130], [240, 40], [60, -170]];
export const TARGET = { hp: 5, points: 100, radius: 1.5 };

export function createTargets(scene, toon, field) {
  const face = document.createElement('canvas'); face.width = face.height = 256;
  const g = face.getContext('2d');
  [['#d8321f', 128], ['#fff6e6', 100], ['#d8321f', 72], ['#fff6e6', 44], ['#ffc531', 20]].forEach(([c, r]) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); });
  const map = new THREE.CanvasTexture(face); map.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.CylinderGeometry(1.4, 1.4, 0.18, 48).rotateX(Math.PI / 2), pole = new THREE.CylinderGeometry(0.09, 0.12, 1.6, 12), rim = toon('#8e1f14'), front = toon(map), wood = toon('#8a5a3c');
  const root = new THREE.Group(); scene.add(root);
  const list = SPOTS.map(([x, y]) => {
    const o = new THREE.Group(), d = new THREE.Mesh(disc, [rim, front, front]), p = new THREE.Mesh(pole, wood);
    d.position.y = 2.5; p.position.y = 0.6; d.castShadow = p.castShadow = true; o.add(d, p);
    o.position.set(x, field.height(x, y), -y); root.add(o);
    return { o, disc: d, center: new THREE.Vector3(x, o.position.y + 2.5, -y), hp: TARGET.hp, shake: 0 };
  });
  return {
    root, list,
    // First target crossed by a segment of length l.
    crossed(p, d, l) {
      let best = null;
      for (const t of list) {
        if (t.hp <= 0) continue;
        const k = Math.min(l, Math.max(0, t.center.clone().sub(p).dot(d)));
        if (p.clone().addScaledVector(d, k).distanceTo(t.center) < TARGET.radius && (!best || k < best.k)) best = { t, k };
      }
      return best;
    },
    damage(t, n) { if (t.hp <= 0) return false; t.hp -= n; t.shake = 0.25; if (t.hp > 0) return false; t.o.visible = false; return true; },
    update(dt, eye) {
      for (const t of list) {
        t.o.rotation.y = Math.atan2(eye.x - t.center.x, eye.z - t.center.z);
        t.shake = Math.max(0, t.shake - dt); t.disc.rotation.z = Math.sin(t.shake * 60) * t.shake * 0.8;
      }
    },
    reset() { for (const t of list) { t.hp = TARGET.hp; t.o.visible = true; } },
    get down() { return list.filter((t) => t.hp <= 0).length; },
  };
}
