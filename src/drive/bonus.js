// What power-ups look like: floating pickups, glow around the car, see-through car, mines and the ten slot bar.
import * as THREE from 'three';
import { POWERS, Pickup, SPOTS, lasts } from './powerups.js';

function badge({ icon, color }) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#14181f'; g.strokeStyle = color; g.lineWidth = 8;
  g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.stroke();
  g.translate(28, 28); g.scale(3, 3); g.lineWidth = 2; g.lineJoin = g.lineCap = 'round'; g.stroke(new Path2D(icon));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map });
}
// Bright at the rim, clear in the middle.
const glow = (color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color(color) } },
  vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'uniform vec3 color; varying vec3 n, v; void main() { float rim = 1.0 - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(color, 0.1 + 0.75 * rim * rim); }',
});

// Shell of light around a car, in the colour of its power.
export function bubble(id, size) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), glow(POWERS.find((p) => p.id === id).color));
  m.scale.set(1.9, 1.5, 3.2).multiplyScalar(size); m.position.y = 0.6; m.visible = false;
  return m;
}

// use(id): a power was tapped, which the page only lets happen on a phone.
export function createBonus({ scene, toon, field, caster, use }) {
  const root = new THREE.Group(), ring = new THREE.TorusGeometry(1.15, 0.07, 10, 48).rotateX(Math.PI / 2); scene.add(root);
  const looks = POWERS.map((p) => ({ icon: badge(p), ring: new THREE.MeshBasicMaterial({ color: p.color }) }));
  const pickups = SPOTS.map(([x, y], i) => {
    const k = i % POWERS.length, o = new THREE.Group(), icon = new THREE.Sprite(looks[k].icon), base = new THREE.Mesh(ring, looks[k].ring);
    const rule = new Pickup(POWERS[k].id, x, y, field.height(x, y));
    icon.scale.setScalar(1.7); base.position.y = 0.2; o.add(icon, base); o.position.set(x, rule.h, -y); root.add(o);
    return { rule, o, icon };
  });

  const seen = new Map();
  const bubbles = [['shield', bubble('shield', 1)], ['life', bubble('life', 0.88)]];
  let ghost = false, age = 0;
  function fade(on) {
    ghost = on; caster.visible = !on;
    for (const [m, was] of seen) { Object.assign(m, on ? { transparent: true, opacity: was.opacity * 0.14, depthWrite: false } : was); m.needsUpdate = true; }
  }

  const mineBody = new THREE.Group(), lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12).translate(0, 0.36, 0), new THREE.MeshBasicMaterial({ color: '#ff3b30' }));
  mineBody.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.3, 28).translate(0, 0.15, 0), toon('#3a4152')), new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 10, 32).rotateX(Math.PI / 2).translate(0, 0.14, 0), toon('#ffc531')), lamp);

  const slots = POWERS.map((p, i) => {
    const el = document.createElement('div'); el.className = 'slot'; el.title = p.name; el.style.setProperty('--c', p.color);
    el.innerHTML = `<kbd>${(i + 1) % 10}</kbd><svg viewBox="0 0 24 24"><path d="${p.icon}"/></svg><b></b><span>${p.name}</span><i></i>`;
    el.addEventListener('pointerdown', () => use(p.id));
    document.getElementById('powers').append(el);
    return { id: p.id, el, count: el.querySelector('b'), text: el.querySelector('span'), bar: el.querySelector('i'), name: p.name };
  });

  return {
    root, pickups,
    // Changes car. The last one may have been left see-through: undo that before noting how the new one looks, it can be the same.
    wear(model) {
      if (ghost) fade(false);
      seen.clear(); for (const [, m] of bubbles) m.removeFromParent();
      model.root.traverse((o) => { for (const m of [o.material ?? []].flat()) seen.set(m, { transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite }); });
      for (const [, m] of bubbles) model.root.add(m);
    },
    mine() { const m = mineBody.clone(); scene.add(m); return m; },
    // Places of the pickups taken now.
    collect: (car) => pickups.flatMap(({ rule }, i) => (rule.take(car) ? [i] : [])),
    dress(powers) {
      for (const [id, m] of bubbles) m.visible = powers.active(id);
      if (ghost !== powers.active('ghost')) fade(!ghost);
    },
    update(dt) {
      age += dt; lamp.material.color.set(age % 0.6 < 0.3 ? '#ff3b30' : '#5a1512');
      for (const { rule, o, icon } of pickups) { rule.update(dt); o.visible = rule.ready; icon.position.y = 1.6 + Math.sin(age * 2.5 + rule.x) * 0.2; }
    },
    hud(powers, touch) {
      for (const s of slots) {
        const left = powers.left[s.id], n = powers.stock[s.id];
        s.el.classList.toggle('on', left > 0); s.el.classList.toggle('none', !n && !left);
        s.count.textContent = n || ''; s.bar.style.width = `${(left / lasts(s.id)) * 100}%`;
        s.text.textContent = !left ? s.name : s.id === 'mines' ? `${touch ? '' : 'F: '}${powers.mines} · ${Math.ceil(left)} s` : `${Math.ceil(left)} s`;
      }
    },
    reset() { for (const { rule } of pickups) rule.wait = 0; },
  };
}
