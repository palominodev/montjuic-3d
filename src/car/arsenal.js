// Tools shared by the armed cars: plates, rivets, rotary guns, rocket boxes and worn metal.
import * as THREE from 'three';
import { trace } from './hull.js';
import { V3, at, box, canvas, cyl, lathe, tube } from './model.js';

const TURN = Math.PI * 2;
export const SHEET = 0.013; // thickness of the raised plates
// Flat sheet drawn as (z, y) with its outer face at x, or as (x, y) with its back at z.
export const sheet = (points, depth, bevel = 0.006) => {
  const s = new THREE.Shape(); points.forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](a, b));
  return new THREE.ExtrudeGeometry(s, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
};
export const side = (points, x, depth) => sheet(points, depth).rotateY(-Math.PI / 2).translate(x, 0, 0);
export const front = (points, z, depth) => sheet(points, depth).translate(0, 0, z);
export const rod = (a, b, r, n = 14) => { // straight bar between two points
  const A = V3(...a), d = V3(...b).sub(A), l = d.length();
  return new THREE.CylinderGeometry(r, r, l, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())).translate(...A.add(V3(...b)).multiplyScalar(0.5));
};
export const rivet = (r = 0.011) => new THREE.SphereGeometry(r, 8, 6);
export const local = (p, { matrix, both }) => (mat, g) => { g.applyMatrix4(matrix); if (both) p.both(mat, g); else p.add(mat, g); };

// Rivets every `gap` along an outline shrunk towards its middle.
export function rivets(p, fn, find, poly, gap = 0.1, shrink = 0.028, lift = SHEET) {
  const c = poly.reduce(([a, b], [x, y]) => [a + x / poly.length, b + y / poly.length], [0, 0]);
  const inner = poly.map(([x, y]) => { const l = Math.hypot(x - c[0], y - c[1]); return [x + ((c[0] - x) / l) * shrink * 1.4, y + ((c[1] - y) / l) * shrink * 1.4]; });
  let run = gap, last = null;
  for (const q of trace(fn, find(inner), lift)) { if (last) run += q.distanceTo(last); last = q; if (run >= gap) { run = 0; p.both('steel', rivet().translate(q.x, q.y, q.z)); } }
}
export function outline(p, fn, uv, r, mat, lift = 0) {
  let run = [];
  const flush = () => { if (run.length > 2) p.both(mat, tube(run, r, false, 6)); run = []; };
  const pts = trace(fn, uv, lift).filter((_, i) => i % 3 === 0); if (uv.every(([u, v]) => v >= 0 && v <= 1 && (fn.along || u >= 0))) pts.push(pts[0].clone());
  pts.forEach((q, i) => { if (i && q.distanceTo(pts[i - 1]) > 0.12) flush(); run.push(q); });
  flush();
}

// Six turning barrels towards +z, breech at 0.
export function minigun(p, where, r, len) {
  const put = local(p, where), ring = (z, d, q, mat) => put(mat, cyl(q, q, d, 32).translate(0, 0, z));
  put('iron', lathe([[0, -0.02], [r * 0.8, -0.02], [r * 1.15, 0.02], [r * 1.15, len * 0.2], [r * 0.95, len * 0.22], [r * 0.95, len * 0.3], [r * 1.1, len * 0.31], [r * 1.1, len * 0.36], [0, len * 0.37]], 36));
  for (const k of [0.06, 0.12, 0.26]) ring(len * k, 0.012, r * 1.2, 'plate');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TURN, x = Math.cos(a) * r * 0.62, y = Math.sin(a) * r * 0.62;
    put('steel', cyl(r * 0.25, r * 0.25, len * 0.66, 14).translate(x, y, len * 0.67)); put('black', new THREE.CircleGeometry(r * 0.17, 12).translate(x, y, len + 0.001));
  }
  ring(len * 0.6, len * 0.035, r * 0.98, 'iron'); ring(len * 0.9, len * 0.09, r * 1.0, 'iron'); ring(len * 0.66, len * 0.6, r * 0.3, 'black');
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TURN; put('black', cyl(r * 0.14, r * 0.14, len * 0.092, 10).translate(Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93, len * 0.9)); }
  put('iron', at(cyl(r * 0.5, r * 0.5, len * 0.24, 20), 0, r * 1.35, len * 0.1));
}

// Box of rockets towards +z; its open face is at 0.
export function launcher(p, where, cols, rows, pitch, depth) {
  const put = local(p, where), w = cols * pitch + 0.05, h = rows * pitch + 0.05, c = 0.035;
  const oct = (k) => [[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]].map(([x, y]) => [x * k, y * k]);
  put('plate', sheet(oct(1), depth - 0.05, 0.008).translate(0, 0, -depth)); put('iron', sheet(oct(1.05), 0.05, 0.006).translate(0, 0, -0.075)); put('iron', sheet(oct(1.05), 0.05, 0.006).translate(0, 0, -depth * 0.98));
  put('black', new THREE.PlaneGeometry(w * 0.93, h * 0.93).translate(0, 0, -0.016));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = (i - (cols - 1) / 2) * pitch, y = (j - (rows - 1) / 2) * pitch, r = pitch * 0.42;
    put('iron', new THREE.TorusGeometry(r, r * 0.17, 8, 28).translate(x, y, -0.008));
    put('steel', lathe([[r * 0.62, -0.012], [r * 0.45, -0.006], [0, 0.004]], 20).translate(x, y, -0.004));
  }
  for (const s of [-1, 1]) { // ribs and cross of the sides
    for (const k of [0.3, 0.52, 0.74]) put('iron', box(0.014, h * 0.8, 0.03).translate(s * (w / 2 + 0.01), 0, -depth * k));
    for (const m of [-1, 1]) put('iron', rod([s * (w / 2 + 0.01), -m * h * 0.34, -depth * 0.3], [s * (w / 2 + 0.01), m * h * 0.34, -depth * 0.74], 0.007, 8));
  }
  for (const k of [0.3, 0.74]) put('iron', box(w * 0.86, 0.014, 0.05).translate(0, h / 2 + 0.01, -depth * k));
}

// Scratches and dust that take the new look off flat metal.
export const worn = () => {
  let seed = 41; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  return canvas(512, (g, n) => {
    g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i++) {
      const x = r() * n, y = r() * n, q = 20 + r() * 70, k = g.createRadialGradient(x, y, 0, x, y, q), c = r() > 0.5 ? '255,250,240' : '120,118,115';
      k.addColorStop(0, `rgba(${c},.2)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2);
    }
    for (let i = 0; i < 160; i++) { const x = r() * n, y = r() * n, a = r() * TURN, l = 4 + r() * 34; g.strokeStyle = r() > 0.4 ? `rgba(255,255,255,${0.15 + r() * 0.4})` : 'rgba(60,58,55,.35)'; g.lineWidth = 0.5 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  });
};
