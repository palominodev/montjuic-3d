// The armed car: shell, machinery, weapons, wheels and materials.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { AXLES, CUTS, FACE, GLASS, WHEEL_R, body, cabin, faces, fascia, find, greenhouse, onBody, onCabin, onFascia, shell, stripe, trace } from './body.js';
import { Parts, coarsen, smooth } from './surface.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
export const box = (w, h, d, r = 0.008) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
export const cyl = (r0, r1, l, n = 28) => new THREE.CylinderGeometry(r1, r0, l, n).rotateX(Math.PI / 2); // along z, r1 in front
export const lathe = (points, n = 48) => new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), n).rotateX(Math.PI / 2);
export const tube = (points, r, closed = false, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'centripetal'), Math.min(400, points.length * 2), r, sides, closed);

export function canvas(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function materials(renderer) {
  const pm = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment(), envMap = pm.fromScene(room, 0.03).texture;
  room.dispose(); pm.dispose();
  const weave = canvas(64, (g) => {
    g.fillStyle = '#17181b'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#2b2d32' : '#0c0d0f'; g.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); }
  });
  weave.repeat.set(18, 18);
  const net = canvas(64, (g) => {
    g.fillStyle = '#020203'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#3d434c'; g.lineWidth = 7;
    g.beginPath(); for (const [a, b, c, d] of [[0, 0, 64, 64], [64, 0, 0, 64]]) { g.moveTo(a, b); g.lineTo(c, d); } g.stroke();
  });
  net.repeat.set(26, 26);
  const std = (color, metalness, roughness, more) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap, envMapIntensity: 0.75, ...more });
  const phys = (o) => new THREE.MeshPhysicalMaterial({ envMap, envMapIntensity: 0.6, clearcoat: 1, clearcoatRoughness: 0.06, ...o });
  return {
    paint: phys({ color: '#f7a200', metalness: 0.3, roughness: 0.38 }),
    carbon: phys({ map: weave, metalness: 0.2, roughness: 0.45 }),
    mesh: std('#ffffff', 0.4, 0.5, { map: net }),
    glass: phys({ color: '#05080c', metalness: 0.1, roughness: 0.05, envMapIntensity: 0.9 }),
    steel: std('#a4abb5', 1, 0.26), iron: std('#545b66', 1, 0.36), inner: std('#14171c', 0.7, 0.55, { side: THREE.DoubleSide }),
    black: std('#0a0b0d', 0.3, 0.45, { side: THREE.DoubleSide }), rubber: std('#131417', 0, 0.85), rim: std('#3a4350', 0.95, 0.27),
    amber: std('#ff7a14', 0.3, 0.4, { emissive: '#ff5a00', emissiveIntensity: 0.35 }), red: std('#d0190f', 0.3, 0.35, { emissive: '#8a0800', emissiveIntensity: 0.5 }),
    tail: phys({ color: '#8d0508', metalness: 0.1, roughness: 0.2, emissive: '#c00008', emissiveIntensity: 0.6 }),
    glow: new THREE.MeshBasicMaterial({ color: '#7fd4ff' }),
    lamp: new THREE.MeshBasicMaterial({ color: '#f2fbff' }),
    halo: new THREE.MeshBasicMaterial({ map: canvas(128, (g) => {
      const k = g.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, '#6cc8ff'); k.addColorStop(0.4, '#1b62b8'); k.addColorStop(1, '#000'); g.fillStyle = k; g.fillRect(0, 0, 128, 128);
    }), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  };
}

// Fluted cannon pointing to +z, breech at 0, length 1, scaled by the caller.
function cannon(p, place, r, len) {
  const put = (mat, g) => { g.applyMatrix4(place.matrix); if (place.both) p.both(mat, g); else p.add(mat, g); };
  put('iron', lathe([[0, 0], [r * 0.7, 0], [r * 0.78, 0.02], [r * 0.78, len * 0.2], [r * 0.6, len * 0.22], [r * 0.6, len * 0.3], [r * 0.85, len * 0.32], [r * 0.85, len * 0.4], [r * 0.62, len * 0.43], [r * 0.62, len * 0.62]]));
  for (const z of [0.05, 0.1, 0.15, 0.36]) put('steel', at(new THREE.TorusGeometry(r * 0.8, r * 0.07, 10, 48), 0, 0, len * z));
  put('glow', at(new THREE.TorusGeometry(r * 0.62, r * 0.05, 8, 40), 0, 0, len * 0.26));
  // Fluted sleeve
  const s = new THREE.Shape(), n = 22;
  for (let i = 0; i <= n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, q = r * (i % 4 < 2 ? 1 : 0.89); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  put('steel', new THREE.ExtrudeGeometry(s, { depth: len * 0.27, bevelSize: r * 0.06, bevelThickness: r * 0.1, bevelSegments: 3 }).translate(0, 0, len * 0.6));
  put('steel', lathe([[r * 0.9, len * 0.86], [r * 1.04, len * 0.88], [r * 1.04, len * 0.93], [r * 0.93, len], [r * 0.74, len], [r * 0.7, len * 0.97], [r * 0.6, len * 0.8], [0, len * 0.8]], 64));
  put('black', at(new THREE.CircleGeometry(r * 0.62, 32), 0, 0, len * 0.815));
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; put('iron', at(box(r * 0.12, r * 0.12, len * 0.16), Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66, len * 0.53, 0, 0, a)); }
  put('iron', at(box(r * 0.5, r * 0.45, len * 0.5), 0, r * 0.72, len * 0.32));
  put('steel', at(cyl(r * 0.13, r * 0.13, len * 0.62, 16), r * 0.72, -r * 0.42, len * 0.38));
}
export const place = (x, y, z, both = false, rx = 0, ry = 0) => ({ matrix: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0)).setPosition(x, y, z), both });

function machinery(p) {
  let seed = 77; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const clutter = (n, [x0, x1], [y0, y1], [z0, z1]) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * r(), y = y0 + (y1 - y0) * r(), z = z0 + (z1 - z0) * r(), mat = r() > 0.55 ? 'steel' : 'iron', k = 0.02 + r() * 0.035, l = 0.06 + r() * 0.14;
      p.both(mat, r() > 0.5 ? at(cyl(k * 0.6, k * 0.6, l, 18), x, y, z, (r() - 0.5) * 0.9, (r() - 0.5) * 0.9) : at(box(k, k * 1.3, l), x, y, z, (r() - 0.5) * 0.7, (r() - 0.5) * 0.5, r()));
    }
  };
  const hose = (list, q, mat = 'black') => p.both(mat, tube(list.map((v) => V3(...v)), q, false, 12));
  // Hood bay
  clutter(26, [0.03, 0.2], [0.84, 0.9], [1.02, 2.0]);
  // Fender bays
  clutter(34, [0.62, 0.8], [0.76, 0.84], [0.8, 1.95]);
  hose([[0.64, 0.84, 0.8], [0.62, 0.88, 1.2], [0.66, 0.85, 1.6], [0.7, 0.8, 1.95]], 0.012); hose([[0.8, 0.84, 0.85], [0.82, 0.86, 1.2], [0.8, 0.83, 1.6]], 0.01, 'steel');
  // Turbine and shafts behind the front wheel
  const tx = 0.8, ty = 0.44, tz = 0.68;
  p.both('steel', at(lathe([[0.03, 0.2], [0.095, 0.2], [0.115, 0.17], [0.12, 0.05], [0.1, 0.0], [0.105, -0.08], [0.075, -0.2], [0.05, -0.3], [0.02, -0.31]], 56), tx, ty, tz, 0, 0.35));
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; p.both('iron', at(box(0.008, 0.06, 0.02, 0.003).translate(0, 0.06, 0), tx + Math.sin(0.35) * 0.19, ty, tz + 0.19, 0, 0.35, a)); }
  for (let i = 0; i < 5; i++) p.both(i % 2 ? 'steel' : 'iron', at(new THREE.TorusGeometry(0.118 - Math.max(0, i - 2) * 0.015, 0.009, 10, 48), tx - 0.02 - i * 0.012, ty, tz + 0.1 - i * 0.07, 0, 0.35));
  for (const [y, q] of [[0.4, 0.028], [0.46, 0.022], [0.35, 0.02]]) {
    hose([[0.8, y, 0.4], [0.845, y + 0.01, 0.1], [0.83, y - 0.02, -0.2], [0.8, y - 0.03, -0.42]], q, 'steel');
    p.both('iron', at(cyl(q * 1.5, q * 1.5, 0.09, 24), 0.845, y + 0.008, 0.08));
  }
  clutter(24, [0.74, 0.79], [0.33, 0.45], [-0.3, 0.45]);
  // Quarter bay: pistons that carry the missile pods
  clutter(22, [0.78, 0.86], [0.6, 0.95], [-0.95, -0.66]);
  for (const z of [-0.7, -0.86]) { p.both('steel', at(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 20), 0.87, 0.82, z)); p.both('iron', at(new THREE.CylinderGeometry(0.032, 0.032, 0.2, 24), 0.87, 0.7, z)); }
  // Soft blue light inside the openings
  const halo = (w, h, ...q) => p.both('halo', at(new THREE.PlaneGeometry(w, h), ...q));
  halo(0.5, 1.2, 0.1, 0.915, 1.55, -Math.PI / 2 + 0.1); halo(0.32, 1.3, 0.72, 0.855, 1.4, -Math.PI / 2 + 0.06);
  halo(1.1, 0.4, 0.8, 0.45, 0.3, 0, Math.PI / 2); halo(0.5, 0.6, 0.86, 0.8, -0.8, 0, Math.PI / 2);
}

function details(p) {
  const outline = (uv, r, mat, lift = 0.001, fn = body) => {
    const pts = trace(uv, lift, fn).filter((_, i) => i % 3 === 0);
    // Break the line where the outline leaves the surface.
    let run = [];
    const flush = () => { if (run.length > 2) p.both(mat, tube(run, r)); run = []; };
    pts.forEach((q, i) => { if (i && q.distanceTo(pts[i - 1]) > 0.12) flush(); run.push(q); });
    if (run.length > 2 && uv.every(([u, v]) => v >= 0 && v <= 1 && (fn === body || fn === cabin || u >= 0))) run.push(run[0].clone());
    flush();
  };
  for (const c of Object.values(CUTS)) { outline(c.uv, 0.0045, 'glow', 0.002); outline(c.uv, 0.009, 'black', -0.008); }
  for (const a of shell.arches) outline(a, 0.012, 'black', -0.004);
  const line = (list, top) => outline(onBody(list, top), 0.0028, 'black', 0);
  const thin = (a, b, top) => line([a, b, b, a].map((q, i) => [q[0] + (i > 1 ? 1e-4 : 0), q[1]]), top);
  thin([-0.56, 0.24], [-0.56, 0.95]); thin([0.97, 0.72], [0.97, 0.9]); thin([0.62, 0.86], [-0.54, 0.9]); // door and character line
  thin([0.9, 0.54], [2.25, 0.5], true); thin([-1.98, 0.02], [-1.98, 0.75], true);
  for (const s of [stripe.front, stripe.rear]) for (const k of [[0, 3], [1, 2]]) {
    const pts = Array.from({ length: 60 }, (_, i) => { const t = i / 59, a = s[k[0]], b = s[k[1]], o = k[0] ? 0.018 : -0.018; return find(Math.max(-2.4, Math.min(2.3, a[0] + (b[0] - a[0]) * t)), a[1] + (b[1] - a[1]) * t + o, true); });
    if (k[0]) p.both('amber', tube(trace(pts, 0.0005), 0.003));
  }
  for (const g of [GLASS.side, GLASS.quarter]) outline(onCabin(g, false), 0.007, 'black', 0, cabin);
  outline(onCabin([[0.94, -0.02], [0.9, 0.64], [0.08, 0.5], [0.04, -0.02]], true), 0.007, 'black', 0, cabin);
  for (let i = 0; i < 5; i++) { // louvre over the rear side window
    const pts = Array.from({ length: 12 }, (_, k) => cabin(-0.78 - i * 0.075, 0.13 + (0.27 - i * 0.045) * (k / 11)).add(V3(0.004, 0, 0)));
    p.both('black', tube(pts, 0.006));
  }
  // Door mirror and handle
  p.both('carbon', at(new THREE.SphereGeometry(1, 40, 28).scale(0.105, 0.058, 0.07), 0.985, 1.04, 0.52)); p.both('black', at(box(0.13, 0.022, 0.05), 0.87, 1.0, 0.53, 0, 0, 0.25));
  p.both('steel', at(box(0.014, 0.022, 0.15), 0.912, 0.8, -0.4)); p.both('black', at(box(0.012, 0.05, 0.12), 0.896, 0.795, -0.4));

  // Front: frames, lamps, light bars, splitter
  const f1 = fascia(1), frame = (list, r, mat) => outline(onFascia(1, list), r, mat, 0.001, f1);
  frame(FACE.grille, 0.007, 'black'); frame(FACE.lamp, 0.006, 'glow'); frame(FACE.intake, 0.006, 'glow'); frame(FACE.duct, 0.007, 'black');
  const lampAt = (x, y) => f1(...onFascia(1, [[x, y], [x + 0.001, y]])[0]);
  for (const [x, y, q] of [[0.605, 0.538, 0.044], [0.72, 0.53, 0.036]]) {
    const c = lampAt(x, y), yaw = x * 0.7;
    p.both('steel', at(lathe([[q * 1.02, 0.01], [q * 1.1, 0], [q * 0.8, -0.03], [q * 0.6, -0.035]], 48), c.x, c.y, c.z - 0.008, 0, yaw));
    p.both('lamp', at(new THREE.TorusGeometry(q, q * 0.11, 12, 56), c.x, c.y, c.z, 0, yaw));
    p.both('glass', at(new THREE.SphereGeometry(q * 0.7, 32, 24), c.x, c.y, c.z - 0.028)); p.both('lamp', at(new THREE.SphereGeometry(q * 0.3, 20, 16), c.x, c.y, c.z + 0.001));
  }
  for (const y of [0.295, 0.325, 0.355]) { const c = lampAt(0.69, y); p.both('glow', at(box(0.13, 0.012, 0.012), c.x, c.y, c.z - 0.025, 0, 0.52)); }
  for (let i = 0; i < 5; i++) p.add('iron', at(box(0.9 - i * 0.02, 0.006, 0.02), 0, 0.545 + i * 0.016, f1(0, 0.75).z - 0.02));
  const lip = (y, r, mat, out) => { const pts = Array.from({ length: 50 }, (_, i) => { const a = -1 + (2 * i) / 49, q = f1(Math.abs(a), 0.03); return V3(Math.sign(a) * q.x, y, q.z + out * (1 - Math.abs(a) ** 6)); }); for (const u of [2.3, 2.15, 2.0, 1.92]) { const q = body(u, 0.01); pts.push(V3(q.x + 0.01, y, q.z)); pts.unshift(V3(-q.x - 0.01, y, q.z)); } p.add(mat, tube(pts, r, false, 12)); };
  lip(0.2, 0.022, 'carbon', 0.05); lip(0.185, 0.018, 'carbon', 0.09); lip(0.235, 0.006, 'glow', 0.03);
  const v = [V3(0.6, 0.5, 2.36), V3(0.42, 0.3, 2.47), V3(0.3, 0.225, 2.52), V3(0, 0.215, 2.54)]; p.both('carbon', tube(v, 0.02, false, 12));

  // Rear: exhausts, diffuser fins, wing
  for (const x of [0.62]) { p.both('steel', at(lathe([[0.06, 0], [0.066, 0.02], [0.066, 0.18], [0.05, 0.18], [0.05, 0.02], [0.06, 0]], 40), x, 0.37, -2.45)); p.both('glow', at(new THREE.CircleGeometry(0.048, 32), x, 0.37, -2.38, 0, Math.PI)); }
  for (const x of [0.08, 0.22, 0.36]) p.both('carbon', at(box(0.012, 0.1, 0.24), x, 0.3, -2.3));
  const foil = new THREE.Shape(); foil.moveTo(0, 0); foil.bezierCurveTo(0.04, 0.045, 0.16, 0.04, 0.26, 0.012); foil.bezierCurveTo(0.17, 0.01, 0.05, -0.015, 0, 0);
  p.add('carbon', new THREE.ExtrudeGeometry(foil, { depth: 1.62, bevelEnabled: false, curveSegments: 24 }).rotateY(Math.PI / 2).translate(-0.81, 1.3, -2.1));
  p.both('amber', at(box(0.02, 0.1, 0.3), 0.815, 1.3, -2.22)); p.both('steel', at(box(0.025, 0.26, 0.1), 0.5, 1.17, -2.2, 0.2));
  p.add('black', at(box(1.5, 0.05, 4.2), 0, 0.2, 0));
  for (const z of AXLES) { // wheel wells
    p.both('black', at(new THREE.CylinderGeometry(0.445, 0.445, 0.36, 64, 1, true, Math.PI * 0.4, Math.PI * 1.2).rotateZ(Math.PI / 2), 0.72, WHEEL_R, z));
    p.both('black', at(new THREE.CircleGeometry(0.445, 48).rotateY(Math.PI / 2), 0.545, WHEEL_R, z));
  }
}

function helmet(p) {
  const shape = (sx, sy, sz, ridge) => {
    const g = new THREE.SphereGeometry(1, 96, 64), q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.abs(x);
      const k = 1 + (ridge ? 0.09 * smooth(0.2, 0.14, a) * smooth(-0.2, 0.4, y) - 0.05 * Math.exp(-(((a - 0.42) / 0.045) ** 2)) * smooth(0, 0.3, y) : 0);
      q.setXYZ(i, x * sx * k, y * sy * k, z * sz * k);
    }
    g.computeVertexNormals(); return g;
  };
  p.add('paint', at(shape(0.18, 0.2, 0.235, true), 0, 0.95, 1.33, 0.12));
  p.add('black', at(shape(0.135, 0.08, 0.08, false), 0, 0.93, 1.49)); p.both('glow', at(box(0.055, 0.016, 0.012), 0.055, 0.95, 1.562, 0, 0.35));
  p.both('steel', at(lathe([[0, 0.03], [0.03, 0.03], [0.055, 0.02], [0.062, 0], [0.062, -0.02]], 40).rotateY(Math.PI / 2), 0.172, 0.96, 1.33)); p.both('iron', at(box(0.02, 0.1, 0.05), 0.178, 1.05, 1.3, -0.3));
}

function pods(p) { // eight-sided missile boxes behind the doors
  const s = new THREE.Shape(), w = 0.13, h = 0.3, c = 0.055;
  [[-w + c, -h], [w - c, -h], [w, -h + c * 1.6], [w, h - c * 1.6], [w - c, h], [-w + c, h], [-w, h - c * 1.6], [-w, -h + c * 1.6]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelSize: 0.012, bevelThickness: 0.014, bevelSegments: 4 });
  p.both('iron', g.translate(0.93, 1.27, -1.0));
  p.both('black', at(box(0.18, 0.47, 0.02), 0.93, 1.27, -0.682));
  for (let j = 0; j < 5; j++) for (const x of [-0.042, 0.042]) {
    const y = 1.27 + (j - 2) * 0.09;
    p.both('steel', at(new THREE.TorusGeometry(0.034, 0.005, 10, 32), 0.93 + x, y, -0.668)); p.both('red', at(lathe([[0.028, -0.03], [0.028, 0.0], [0.022, 0.025], [0.01, 0.045], [0, 0.05]], 28), 0.93 + x, y, -0.672));
  }
  for (const y of [1.08, 1.27, 1.46]) p.both('steel', at(box(0.014, 0.05, 0.2), 1.072, y, -0.85));
  p.both('carbon', at(box(0.2, 0.03, 0.24), 0.93, 1.59, -0.85)); p.both('iron', at(box(0.1, 0.16, 0.2), 0.9, 0.94, -0.84));
  p.both('glow', tube([V3(1.066, 1.02, -0.68), V3(1.076, 1.27, -0.68), V3(1.066, 1.52, -0.68)], 0.005));
}

function lid(p) { // raised boot panel on two arms
  const top = (x, z) => 0.05 * (1 - (x / 0.62) ** 2) + 0.05 * Math.sin(z * 2.4);
  const g = (a, b, mat, lift) => {
    const q = new THREE.PlaneGeometry(1, 1, 60, 60).rotateX(-Math.PI / 2), P = q.attributes.position;
    for (let i = 0; i < P.count; i++) { const t = P.getZ(i) + 0.5, x = (b - (b - a) * (P.getX(i) + 0.5)) * (1 - 0.12 * t), z = -t * 0.85; P.setXYZ(i, x, top(x, z) + lift, z); }
    q.computeVertexNormals(); return at(q, 0, 1.56, -1.35, 0.2);
  };
  p.add('paint', g(-0.6, 0.6, 'paint', 0)); p.both('carbon', g(0.18, 0.44, 'carbon', 0.004)); p.add('inner', g(-0.6, 0.6, 'inner', -0.02));
  p.both('steel', at(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 20), 0.3, 1.33, -1.6, 0.35)); p.both('iron', at(new THREE.CylinderGeometry(0.034, 0.034, 0.26, 24), 0.3, 1.2, -1.65, 0.35));
  for (const x of [0.15, 0.3]) p.both('iron', at(cyl(0.05, 0.035, 0.4, 28), x, 1.47, -1.6, 0.15));
  p.both('amber', at(box(0.02, 0.03, 0.8), 0.565, 1.63, -1.77, 0.2));
}

function wheel() {
  const p = new Parts(), W = 0.135, R = WHEEL_R;
  const spin = (points, n = 96) => new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2); // axis x, outer side +x
  p.add('rubber', spin([[0.285, -W], [0.33, -W - 0.008], [0.37, -W + 0.012], [R, -W + 0.045], [R, -0.05], [R - 0.008, -0.047], [R - 0.008, -0.037], [R, -0.034], [R, 0.034], [R - 0.008, 0.037], [R - 0.008, 0.047], [R, 0.05], [R, W - 0.045], [0.37, W - 0.012], [0.33, W + 0.008], [0.285, W]]));
  for (let i = 0; i < 64; i++) for (const s of [-1, 1]) p.add('black', at(new THREE.BoxGeometry(0.045, 0.004, 0.01).translate(s * 0.075, R + 0.0005, 0), 0, 0, 0, (i / 64) * Math.PI * 2));
  p.add('rim', spin([[0.29, W + 0.002], [0.296, W + 0.006], [0.283, W + 0.01], [0.268, W - 0.01], [0.262, W - 0.05], [0.25, 0], [0.262, -W], [0.29, -W]]));
  p.add('glow', spin([[0.2715, W - 0.004], [0.2745, W - 0.001], [0.2715, W + 0.002]]));
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    const g = new THREE.Shape(); g.moveTo(s * 0.008, 0.045); g.lineTo(s * 0.045, 0.05); g.lineTo(s * 0.088, 0.262); g.lineTo(s * 0.036, 0.272); g.lineTo(s * 0.008, 0.12); g.closePath();
    const e = new THREE.ExtrudeGeometry(g, { depth: 0.022, bevelSize: 0.005, bevelThickness: 0.008, bevelSegments: 4, steps: 6 }), q = e.attributes.position;
    for (let k = 0; k < q.count; k++) q.setZ(k, q.getZ(k) + W - 0.055 + 0.03 * smooth(0.05, 0.26, q.getY(k)));
    e.computeVertexNormals(); p.add('rim', at(e.rotateY(Math.PI / 2), 0, 0, 0, (i / 5) * Math.PI * 2));
  }
  p.add('rim', spin([[0, W - 0.02], [0.03, W - 0.02], [0.06, W - 0.03], [0.07, W - 0.07]])); p.add('amber', spin([[0.024, W - 0.018], [0.03, W - 0.014], [0.036, W - 0.018]]));
  for (let i = 0; i < 5; i++) p.add('steel', at(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 12).rotateZ(Math.PI / 2).translate(W - 0.02, 0.047, 0), 0, 0, 0, ((i + 0.5) / 5) * Math.PI * 2));
  p.add('steel', spin([[0.07, 0.03], [0.215, 0.03], [0.22, 0.025], [0.22, 0.005], [0.07, 0.005]]));
  for (let i = 0; i < 40; i++) p.add('black', at(new THREE.CylinderGeometry(0.005, 0.005, 0.002, 10).rotateZ(Math.PI / 2).translate(0.031, 0.12 + (i % 4) * 0.025, 0), 0, 0, 0, (i / 40) * Math.PI * 2));
  return p;
}

// The sun's shadow bias, tuned for the castle, swallows shadows this small. Invisible casters moved
// towards the sun by the same distance bring them back in the right place.
const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function shadowsOf(root) {
  const casters = [];
  root.traverse((o) => { if (o.isMesh && ['paint', 'carbon', 'rubber', 'iron', 'hull', 'plate'].includes(o.name)) casters.push(o); });
  return casters.map((o) => {
    const c = new THREE.Mesh(o.geometry, unseen); c.castShadow = true; c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false;
    return { o, c };
  });
}

// Gives a car materials of its own and returns them.
function ownMaterials(root) {
  const mats = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (!mats.has(o.material)) mats.set(o.material, o.material.clone());
    o.material = mats.get(o.material);
  });
  return mats;
}
// A copy that keeps the look of this moment, whatever happens to the car later.
export function freeze(root) { const copy = root.clone(); ownMaterials(copy); return copy; }

// Another car in its own colour. Shares the geometry; the materials are its own.
export function copyCar({ blank, wheels }, color) {
  const root = blank.clone(), mats = ownMaterials(root), [chassis, ...hubs] = root.children;
  root.traverse((o) => { if (o.name === 'paint') o.material.color.set(color); });
  return {
    root, chassis, turret: chassis.children[1], shadows: shadowsOf(root),
    wheels: hubs.map((hub, i) => ({ hub, roll: hub.children[0], front: wheels[i].front })),
    dispose() { for (const m of mats.values()) m.dispose(); },
  };
}

// Puts a car together: chassis, turret and four wheels. track: half the distance between the wheels of an axle. light: less detail, for phones.
export function assemble(mats, body, turretParts, wheelParts, { turretAt, track, light = false, ...weapons }) {
  const group = (parts) => { const g = parts.group(mats); if (light) coarsen(g, 0.025); return g; };
  const root = new THREE.Group(), chassis = new THREE.Group();
  root.add(chassis); chassis.add(group(body));
  const turret = new THREE.Group(); turret.position.copy(turretAt); turret.rotation.order = 'YXZ'; turret.add(group(turretParts)); chassis.add(turret);

  const source = group(wheelParts), wheels = [];
  for (const z of AXLES) for (const s of [1, -1]) {
    const hub = new THREE.Group(), roll = new THREE.Group(), g = source.clone();
    if (s < 0) g.rotation.y = Math.PI;
    roll.add(g); hub.add(roll); hub.position.set(s * track, WHEEL_R, z); root.add(hub);
    const caliper = new THREE.Mesh(at(box(0.05, 0.2, 0.07, 0.015), s * 0.02, 0.05, -0.185), mats.amber); hub.add(caliper);
    wheels.push({ hub, roll, front: z > 0 });
  }
  root.rotation.order = 'YXZ';
  let triangles = 0;
  root.traverse((o) => { if (o.isMesh) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; });
  return { shadows: shadowsOf(root), blank: freeze(root), root, chassis, turret, wheels, triangles, tail: mats.tail, paint: mats.paint, ...weapons };
}

export function buildCar(renderer, light) {
  const p = new Parts();
  shell(p); faces(p); greenhouse(p); details(p); machinery(p); helmet(p); pods(p); lid(p);
  cannon(p, place(0.72, 0.9, 1.2, true, -0.02), 0.075, 0.98); // on the fenders
  cannon(p, place(0.55, 0.32, 2.0, true), 0.045, 0.62); // in the bumper

  const t = new Parts(); // roof cannon, turns towards the aim
  cannon(t, place(0, 0.12, -0.1), 0.125, 1.0); cannon(t, place(0.13, 0.25, 0.0), 0.04, 0.6);
  t.add('iron', at(new THREE.CylinderGeometry(0.17, 0.21, 0.07, 48), 0, -0.035, 0)); t.add('steel', at(new THREE.TorusGeometry(0.18, 0.012, 12, 64).rotateX(Math.PI / 2), 0, 0, 0));
  t.add('paint', at(box(0.2, 0.09, 0.34, 0.03), 0, 0.27, 0.02, 0.1)); t.add('amber', at(box(0.09, 0.05, 0.2, 0.015), -0.13, 0.22, 0.05));
  t.both('iron', at(box(0.05, 0.16, 0.36, 0.015), 0.135, 0.08, -0.05)); t.both('steel', at(cyl(0.028, 0.028, 0.4, 24), 0.17, 0.05, -0.12));
  for (let i = 0; i < 6; i++) t.add(i % 2 ? 'steel' : 'iron', at(cyl(0.1 - i * 0.008, 0.1 - i * 0.008, 0.05, 40), 0, 0.12, -0.14 - i * 0.055));
  return assemble(materials(renderer), p, t, wheel(), {
    turretAt: V3(0, 1.43, -0.42), track: 0.815, light, roofGun: V3(0, 0.12, 0.95),
    guns: [[0.72, 0.92, 2.2], [-0.72, 0.92, 2.2], [0.55, 0.32, 2.64], [-0.55, 0.32, 2.64]].map((v) => V3(...v)),
    pods: [V3(0.93, 1.3, -0.6), V3(-0.93, 1.3, -0.6)],
  });
}
