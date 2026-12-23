// The armored muscle car: plates, bull bar, rotary guns, twin roof turret and rocket launchers.
// Its `paint` is only the stripes, which take the colour of the player.
import * as THREE from 'three';
import { AXLES, WHEEL_R } from './body.js';
import { ARCH, ARMOUR, FACE, GLASS, PILLAR, PLATES, REAR, SCOOP, SCREEN, TAIL, body, cabin, faceAt, fascia, onBody, onCabin, onFascia, shell, topOf, trace } from './armored-body.js';
import { V3, assemble, at, box, canvas, cyl, lathe, materials, place, tube } from './model.js';
import { Parts } from './surface.js';

const TURN = Math.PI * 2, NOSE_Z = 2.4;
// Flat sheet drawn as (z, y) with its outer face at x, or as (x, y) with its back at z.
const sheet = (points, depth, bevel = 0.006) => {
  const s = new THREE.Shape(); points.forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](a, b));
  return new THREE.ExtrudeGeometry(s, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
};
const side = (points, x, depth) => sheet(points, depth).rotateY(-Math.PI / 2).translate(x, 0, 0);
const front = (points, z, depth) => sheet(points, depth).translate(0, 0, z);
const rod = (a, b, r, n = 14) => { // straight bar between two points
  const A = V3(...a), d = V3(...b).sub(A), l = d.length();
  return new THREE.CylinderGeometry(r, r, l, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())).translate(...A.add(V3(...b)).multiplyScalar(0.5));
};
const rivet = (r = 0.011) => new THREE.SphereGeometry(r, 8, 6);
const local = (p, { matrix, both }) => (mat, g) => { g.applyMatrix4(matrix); if (both) p.both(mat, g); else p.add(mat, g); };

// Rivets every `gap` along an outline shrunk towards its middle.
function rivets(p, fn, find, poly, gap = 0.1, shrink = 0.028, lift = ARMOUR) {
  const c = poly.reduce(([a, b], [x, y]) => [a + x / poly.length, b + y / poly.length], [0, 0]);
  const inner = poly.map(([x, y]) => { const l = Math.hypot(x - c[0], y - c[1]); return [x + ((c[0] - x) / l) * shrink * 1.4, y + ((c[1] - y) / l) * shrink * 1.4]; });
  let run = gap, last = null;
  for (const q of trace(fn, find(inner), lift)) { if (last) run += q.distanceTo(last); last = q; if (run >= gap) { run = 0; p.both('steel', rivet().translate(q.x, q.y, q.z)); } }
}
function outline(p, fn, uv, r, mat, lift = 0) {
  let run = [];
  const flush = () => { if (run.length > 2) p.both(mat, tube(run, r, false, 6)); run = []; };
  const pts = trace(fn, uv, lift).filter((_, i) => i % 3 === 0); if (uv.every(([u, v]) => v >= 0 && v <= 1 && (fn === body || fn === cabin || u >= 0))) pts.push(pts[0].clone());
  pts.forEach((q, i) => { if (i && q.distanceTo(pts[i - 1]) > 0.12) flush(); run.push(q); });
  flush();
}

// Six turning barrels towards +z, breech at 0.
function minigun(p, where, r, len) {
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
function launcher(p, where, cols, rows, pitch, depth) {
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

function plating(p) {
  for (const q of PLATES) { outline(p, body, onBody(q, false), 0.007, 'plate', ARMOUR / 2); rivets(p, body, (l) => onBody(l, false), q); }
  outline(p, cabin, onCabin(PILLAR, false), 0.007, 'plate', ARMOUR / 2); rivets(p, cabin, (l) => onCabin(l, false), PILLAR, 0.1, 0.02);
  outline(p, body, onBody([[0.65, 0.34], [0.65, 0.985], [-0.65, 1.01], [-0.65, 0.34]], false), 0.004, 'black');
  outline(p, body, onBody([[2.4, 0.84], [1.02, 0.84], [1.02, 0.838], [2.4, 0.838]], true), 0.004, 'black'); outline(p, body, onBody([[-1.86, 0], [-1.86, 0.78], [-2.42, 0.76], [-2.42, 0]], true), 0.004, 'black');
  for (const g of [GLASS.side, GLASS.quarter]) outline(p, cabin, onCabin(g, false), 0.009, 'black', 0.002);
  for (const g of [SCREEN, REAR]) outline(p, cabin, onCabin(g, true), 0.009, 'black', 0.002);
  outline(p, body, onBody(SCOOP, true), 0.012, 'hull', 0.002);
  // Wide riveted flares over the wheels
  for (const z of AXLES) {
    const ring = (r, from, to) => Array.from({ length: 41 }, (_, i) => { const a = from + ((to - from) * i) / 40; return [z + Math.cos(a) * r, WHEEL_R + Math.sin(a) * r]; });
    p.both('hull', side([...ring(ARCH + 0.095, -0.12, Math.PI + 0.12), ...ring(ARCH - 0.004, Math.PI + 0.12, -0.12)], 1.05, 0.17));
    for (const [cx, cy] of ring(ARCH + 0.05, 0, Math.PI).filter((_, i) => i % 4 === 0)) p.both('steel', rivet().translate(1.056, cy, cx));
    p.both('black', at(new THREE.CylinderGeometry(ARCH + 0.004, ARCH + 0.004, 0.4, 56, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), 0.75, WHEEL_R, z));
    p.both('black', at(new THREE.CircleGeometry(ARCH, 48).rotateY(Math.PI / 2), 0.555, WHEEL_R, z));
  }
  p.add('black', box(1.6, 0.05, 4.3).translate(0, 0.29, 0));
  // Side steps
  p.both('iron', box(0.07, 0.06, 1.66).translate(1.05, 0.29, 0.02)); p.both('iron', box(0.16, 0.025, 1.7).translate(0.97, 0.36, 0.02));
  for (const z of [-0.6, -0.25, 0.1, 0.45]) p.both('iron', rod([1.05, 0.3, z], [0.99, 0.37, z + 0.13], 0.014));
  for (const [z, s] of [[0.84, 1], [-0.8, -1]]) p.both('plate', side([[z, 0.25], [z + s * 0.09, 0.3], [z + s * 0.05, 0.42], [z - s * 0.12, 0.4], [z - s * 0.16, 0.25]], 1.09, 0.1));
  // Mirrors, handles and hood pins
  p.both('hull', at(new THREE.SphereGeometry(1, 32, 22).scale(0.115, 0.065, 0.07), 1.03, 1.12, 0.5)); p.both('black', at(box(0.16, 0.025, 0.05), 0.9, 1.06, 0.51, 0, 0, 0.35));
  p.both('steel', box(0.02, 0.03, 0.15).translate(0.955, 0.94, -0.46));
  p.both('black', box(0.26, 0.02, 0.26).translate(0.3, topOf(1.92, 0.3).y - 0.05, 1.92)); // floor of the hood scoops
  const pin = topOf(2.25, 0.62); p.both('steel', new THREE.CylinderGeometry(0.03, 0.03, 0.01, 20).translate(pin.x, pin.y + 0.003, pin.z)); p.both('steel', new THREE.CylinderGeometry(0.008, 0.008, 0.05, 10).translate(pin.x, pin.y + 0.02, pin.z));
}

function hatches(p) { // open lids on the hood with two missiles under each
  for (const [x, z, both] of [[0.63, 1.82, true], [0.63, 1.2, true], [0, 1.36, false]]) {
    const y = topOf(z, x).y, put = local(p, { matrix: new THREE.Matrix4().makeTranslation(x, y + 0.004, z), both });
    put('iron', box(0.29, 0.02, 0.34).translate(0, 0, 0)); put('black', box(0.25, 0.022, 0.3).translate(0, 0.001, 0));
    put('plate', at(box(0.29, 0.018, 0.34).translate(0, 0, 0.17), 0, 0.03, -0.17, -0.62)); put('black', at(box(0.25, 0.012, 0.29).translate(0, -0.01, 0.17), 0, 0.03, -0.17, -0.62));
    for (const s of [-1, 1]) {
      put('steel', rod([s * 0.13, 0, 0.02], [s * 0.13, 0.15, 0.0], 0.007, 8));
      put('steel', at(lathe([[0, -0.13], [0.036, -0.13], [0.04, -0.1], [0.04, 0.05], [0.03, 0.1], [0.014, 0.135], [0, 0.14]], 22), s * 0.058, 0.045, 0.02, -0.12));
      put('paint', at(cyl(0.0415, 0.0415, 0.022, 22), s * 0.058, 0.05, 0.055, -0.12));
    }
  }
}

function nose(p) {
  const f = fascia(1);
  for (const q of Object.values(FACE)) outline(p, f, onFascia(1, q), 0.008, 'black', 0.001);
  const bars = (x0, x1, y0, y1, dz, gap = 0.026) => { // grille of slanted wires
    const n = Math.floor((x1 - x0) / gap), z = faceAt(1, (x0 + x1) / 2, (y0 + y1) / 2).z + dz;
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const x = x0 + ((x1 - x0) * i) / n, k = s * 0.02; p.both('iron', rod([x - k, y0, z], [x + k, y1, z], 0.0035, 5)); }
    for (let y = y0; y <= y1; y += gap) p.both('iron', rod([x0, y, z], [x1, y, z], 0.0035, 5));
  };
  bars(0.01, 0.4, 0.68, 0.84, -0.035); bars(0.01, 0.52, 0.36, 0.48, -0.045); bars(0.65, 0.8, 0.375, 0.475, -0.05);
  for (const [x, r] of [[0.515, 0.076], [0.7, 0.08]]) {
    const c = faceAt(1, x, 0.757), yaw = x * 0.12, lamp = (mat, g, z = 0) => p.both(mat, at(g, c.x, c.y, c.z + z, 0, yaw));
    lamp('iron', lathe([[r * 1.12, -0.05], [r * 1.12, 0.0], [r * 1.04, 0.008], [r * 0.95, 0], [r * 0.9, -0.05]], 48));
    lamp('lamp', new THREE.TorusGeometry(r * 0.84, r * 0.085, 10, 56), -0.006);
    lamp('steel', lathe([[r * 0.75, -0.01], [r * 0.45, -0.045], [0, -0.05]], 40)); lamp('glass', new THREE.SphereGeometry(r * 0.42, 28, 20), -0.035); lamp('lamp', new THREE.SphereGeometry(r * 0.15, 14, 10), -0.004);
  }
  // Riveted beam that carries the guns
  const beam = (x) => faceAt(1, x, 0.585).z;
  p.both('plate', front([[0.33, 0.515], [0.33, 0.65], [0.84, 0.64], [0.86, 0.6], [0.84, 0.53]], beam(0.4) - 0.02, 0.055));
  for (const x of [0.4, 0.5, 0.7, 0.8]) for (const y of [0.54, 0.62]) p.both('steel', rivet(0.012).translate(x, y, beam(0.4) + 0.042));
  p.both('iron', box(0.19, 0.19, 0.07, 0.02).translate(0.6, 0.585, beam(0.4) + 0.05)); minigun(p, place(0.6, 0.585, 2.58, true), 0.056, 0.46);
  // Splitter
  p.both('plate', at(sheet([[0, 0], [0, 0.32], [0.62, 0.27], [0.93, 0.13], [1.0, -0.22], [0.94, -0.24], [0.88, 0]], 0.022).rotateX(Math.PI / 2), 0, 0.31, NOSE_Z)); p.both('plate', side([[2.3, 0.3], [2.62, 0.3], [2.58, 0.36], [2.3, 0.42]], 0.93, 0.02));
  // Bull bar: two bent uprights, tubes, skid plate and two round lamps
  p.both('plate', side([[2.5, 0.25], [2.72, 0.22], [2.8, 0.34], [2.76, 0.6], [2.72, 0.92], [2.62, 0.95], [2.6, 0.9], [2.67, 0.62], [2.68, 0.4], [2.5, 0.34]], 0.4, 0.045));
  for (const y of [0.3, 0.45, 0.62, 0.78]) p.both('steel', rivet(0.012).translate(0.408, y, y < 0.4 ? 2.72 : 2.72));
  p.add('plate', rod([-0.44, 0.895, 2.67], [0.44, 0.895, 2.67], 0.036, 24)); p.add('plate', rod([-0.38, 0.68, 2.71], [0.38, 0.68, 2.71], 0.03, 24));
  p.add('plate', at(box(0.74, 0.17, 0.025, 0.01), 0, 0.29, 2.75, 0.55)); p.add('iron', at(box(0.7, 0.03, 0.05), 0, 0.225, 2.71, 0.55)); p.add('iron', rod([-0.38, 0.4, 2.69], [0.38, 0.4, 2.69], 0.018));
  p.both('iron', at(lathe([[0, -0.07], [0.04, -0.065], [0.068, -0.01], [0.072, 0.012], [0.06, 0.014]], 36), 0.22, 0.5, 2.72)); p.both('steel', lathe([[0.062, 0.008], [0.03, 0.02], [0, 0.023]], 32).translate(0.22, 0.5, 2.72));
  p.both('lamp', lathe([[0.045, 0.02], [0.02, 0.026], [0, 0.028]], 28).translate(0.22, 0.5, 2.72)); p.both('iron', rod([0.22, 0.4, 2.69], [0.22, 0.46, 2.69], 0.012));
}

function flanks(p) { // guns by the doors and launchers over the rear wheels
  minigun(p, place(1.2, 0.8, 0.42, true), 0.082, 0.92);
  p.both('plate', side([[0.36, 0.9], [0.86, 0.9], [0.78, 1.0], [0.36, 1.0]], 1.0, 0.07)); p.both('iron', side([[0.4, 0.72], [0.62, 0.72], [0.78, 0.97], [0.4, 0.97]], 1.115, 0.045));
  for (const [z, y] of [[0.45, 0.78], [0.45, 0.93], [0.68, 0.93]]) p.both('steel', rivet(0.018).translate(1.12, y, z));
  p.both('iron', box(0.16, 0.05, 0.16).translate(1.05, 0.93, 0.5)); p.both('iron', box(0.17, 0.2, 0.2, 0.02).translate(1.2, 0.8, 0.44));
  p.both('plate', at(new THREE.CylinderGeometry(0.105, 0.105, 0.17, 32).rotateZ(Math.PI / 2), 1.2, 0.6, 0.46)); for (const x of [1.12, 1.28]) p.both('iron', at(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 32).rotateZ(Math.PI / 2), x, 0.6, 0.46));
  p.both('steel', at(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 20).rotateZ(Math.PI / 2), 1.295, 0.6, 0.46));
  for (let i = 0; i < 8; i++) { const a = -0.5 + i * 0.26; p.both(i % 2 ? 'steel' : 'iron', at(box(0.09, 0.035, 0.028, 0.006), 1.2, 0.7 + Math.sin(a) * 0.15, 0.56 + Math.cos(a) * 0.05, -a)); }
  p.both('black', tube([V3(1.0, 0.97, 0.7), V3(1.1, 1.02, 0.6), V3(1.2, 0.98, 0.48), V3(1.2, 0.9, 0.42)], 0.013));

  launcher(p, place(1.2, 1.0, -1.12, true), 3, 4, 0.082, 0.66);
  p.both('iron', at(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 32).rotateZ(Math.PI / 2), 0.99, 0.72, -0.78)); p.both('steel', at(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 28).rotateZ(Math.PI / 2), 1.045, 0.72, -0.78));
  p.both('plate', side([[-0.7, 0.68], [-0.72, 0.78], [-1.24, 1.0], [-1.34, 0.94], [-0.84, 0.66]], 1.055, 0.05)); p.both('iron', box(0.12, 0.08, 0.3).translate(1.03, 1.02, -1.4));
  p.both('steel', rod([0.98, 0.98, -0.86], [1.08, 1.06, -1.3], 0.016)); p.both('iron', rod([0.98, 0.98, -0.86], [1.03, 1.02, -1.08], 0.026));
}

function roof(p) { // rack, light bar and the launcher behind the turret
  const y = 1.515;
  p.both('plate', box(0.05, 0.05, 1.22, 0.012).translate(0.53, y, -0.42)); p.both('iron', box(0.02, 0.014, 1.0).translate(0.53, y + 0.03, -0.42));
  for (const [z, s] of [[0.14, 1], [-0.98, -1]]) { p.both('plate', side([[z, y + 0.02], [z + s * 0.05, y + 0.02], [z + s * 0.2, y - 0.1], [z + s * 0.12, y - 0.11], [z, y - 0.02]], 0.565, 0.06)); p.both('plate', side([[z - s * 0.12, y], [z - s * 0.04, y], [z + s * 0.04, y - 0.09], [z - s * 0.06, y - 0.09]], 0.56, 0.05)); }
  for (const z of [0.13, -0.3, -0.62, -0.98]) p.add('plate', box(1.04, 0.035, 0.06).translate(0, y, z));
  p.add('iron', box(0.86, 0.05, 0.05).translate(0, y + 0.012, 0.17)); for (let i = 0; i < 8; i++) p.add('steel', box(0.09, 0.03, 0.012, 0.004).translate((i - 3.5) * 0.103, y + 0.012, 0.196));
  p.add('plate', box(0.5, 0.025, 0.42).translate(0, y + 0.02, -0.12)); p.add('plate', box(0.5, 0.025, 0.4).translate(0, y + 0.02, -0.82));
  launcher(p, place(0, 1.79, -0.58), 4, 3, 0.098, 0.52);
  p.add('iron', new THREE.CylinderGeometry(0.13, 0.16, 0.05, 36).translate(0, 1.56, -0.84));
  p.both('iron', side([[-0.98, 1.57], [-0.7, 1.57], [-0.76, 1.8], [-0.8, 1.84], [-0.88, 1.84], [-0.92, 1.8]], 0.275, 0.035)); p.both('steel', at(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 24).rotateZ(Math.PI / 2), 0.285, 1.79, -0.84));
  p.add('iron', box(0.5, 0.03, 0.2).translate(0, 1.585, -0.84));
}

function tail(p) {
  const f = fascia(-1), z = faceAt(-1, 0.3, 0.6).z;
  outline(p, f, onFascia(-1, TAIL), 0.009, 'black', 0.001);
  p.add('plate', front([[-0.78, 0.5], [-0.8, 0.53], [-0.8, 0.61], [-0.78, 0.64], [0.78, 0.64], [0.8, 0.61], [0.8, 0.53], [0.78, 0.5]], z - 0.05, 0.05)); for (const x of [0.2, 0.4, 0.6, 0.74]) for (const y of [0.53, 0.61]) p.both('steel', rivet(0.012).translate(x, y, z - 0.058));
  for (const x of [0.5, 0.62]) { p.both('steel', lathe([[0.042, 0], [0.047, 0.01], [0.047, 0.2], [0.036, 0.2], [0.036, 0.02], [0.042, 0]], 32).translate(x, 0.41, -2.62)); p.both('black', new THREE.CircleGeometry(0.037, 24).rotateY(Math.PI).translate(x, 0.41, -2.55)); }
  p.add('black', at(box(1.5, 0.02, 0.2, 0.008), 0, 1.135, -2.36, 0.22)); p.both('black', box(0.03, 0.06, 0.1).translate(0.6, 1.1, -2.34));
  // Smoke tubes and a small gun that watches the back
  for (const x of [0.5, 0.62]) { p.both('iron', at(cyl(0.036, 0.036, 0.24, 24), x, 1.2, -2.05, -0.85)); p.both('steel', at(cyl(0.041, 0.041, 0.03, 24), x, 1.28, -1.978, -0.85)); p.both('black', at(new THREE.CircleGeometry(0.03, 20), x, 1.2911, -1.968, -0.85)); }
  p.both('plate', box(0.26, 0.04, 0.16).translate(0.56, 1.115, -2.08));
  p.add('iron', new THREE.CylinderGeometry(0.07, 0.1, 0.1, 28).translate(0, 1.16, -1.95)); p.add('plate', box(0.13, 0.12, 0.26, 0.02).translate(0, 1.26, -1.96));
  for (const x of [-0.035, 0.035]) { p.add('steel', cyl(0.015, 0.015, 0.34, 14).translate(x, 1.27, -2.22)); p.add('iron', cyl(0.024, 0.024, 0.07, 16).translate(x, 1.27, -2.37)); }
}

function turretParts() { // twin cannon with recoil springs, turns towards the aim
  const t = new Parts();
  t.add('iron', new THREE.CylinderGeometry(0.15, 0.19, 0.06, 44)); t.add('steel', at(new THREE.TorusGeometry(0.16, 0.01, 10, 52).rotateX(Math.PI / 2), 0, 0.03, 0));
  t.both('plate', side([[-0.16, 0.02], [0.14, 0.02], [0.08, 0.2], [-0.08, 0.24]], 0.16, 0.035)); t.both('steel', at(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 24).rotateZ(Math.PI / 2), 0.17, 0.16, 0));
  t.add('plate', box(0.24, 0.17, 0.5, 0.025).translate(0, 0.17, -0.06)); t.add('iron', box(0.2, 0.05, 0.36, 0.015).translate(0, 0.27, -0.1)); t.add('iron', box(0.27, 0.12, 0.12, 0.02).translate(0, 0.17, -0.3));
  t.both('iron', box(0.02, 0.1, 0.3).translate(0.125, 0.18, -0.02)); t.both('red', box(0.008, 0.014, 0.16, 0.003).translate(0.137, 0.21, 0));
  for (const x of [-0.068, 0.068]) {
    t.add('iron', cyl(0.045, 0.04, 0.12, 24).translate(x, 0.16, 0.24)); t.add('steel', cyl(0.021, 0.021, 0.72, 20).translate(x, 0.16, 0.62));
    for (let i = 0; i < 9; i++) t.add('iron', new THREE.TorusGeometry(0.031, 0.007, 8, 24).translate(x, 0.16, 0.32 + i * 0.024));
    t.add('iron', lathe([[0.021, 0], [0.034, 0.01], [0.034, 0.12], [0.018, 0.12], [0.016, 0.06], [0, 0.06]], 26).translate(x, 0.16, 0.9)); for (const s of [-1, 1]) t.add('black', box(0.004, 0.018, 0.05, 0.001).translate(x + s * 0.034, 0.16, 0.96));
  }
  t.add('iron', cyl(0.035, 0.035, 0.18, 24).translate(0.03, 0.335, 0.0)); t.add('red', new THREE.CircleGeometry(0.026, 24).translate(0.03, 0.335, 0.092)); t.add('iron', box(0.04, 0.05, 0.08).translate(0.03, 0.3, 0));
  for (const x of [0.05, 0.09]) t.both('black', tube([V3(x, 0.2, -0.34), V3(x + 0.03, 0.24, -0.43), V3(x + 0.05, 0.1, -0.46), V3(x + 0.02, 0.0, -0.3)], 0.011));
  return t;
}

function wheel() { // off-road tyre and rim with a bolted ring
  const p = new Parts(), W = 0.15, R = WHEEL_R;
  const spin = (points, n = 72) => new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2);
  const round = (n, k, make) => { for (let i = 0; i < n; i++) p.add(k, make(i).rotateX((i / n) * TURN)); };
  p.add('rubber', spin([[0.25, -W], [0.3, -W - 0.012], [0.345, -W - 0.002], [R - 0.018, -W + 0.03], [R - 0.018, W - 0.03], [0.345, W + 0.002], [0.3, W + 0.012], [0.25, W]]));
  for (const s of [-1, 1]) { // tread blocks and shoulder lugs
    round(30, 'rubber', (i) => new THREE.BoxGeometry(0.07, 0.022, 0.05).rotateY(s * 0.35).translate(s * 0.043, R - 0.011, i % 2 ? 0.004 : -0.004));
    round(30, 'rubber', () => new THREE.BoxGeometry(0.05, 0.022, 0.046).rotateZ(-s * 0.25).translate(s * (W - 0.032), R - 0.0145, 0.04));
    round(30, 'rubber', (i) => new THREE.BoxGeometry(0.014, i % 2 ? 0.05 : 0.03, 0.036).rotateZ(s * 0.2).translate(s * (W + 0.002), R - 0.05, 0.04));
  }
  p.add('rim', spin([[0.262, W - 0.02], [0.264, W + 0.012], [0.256, W + 0.02], [0.226, W + 0.02], [0.218, W + 0.008], [0.21, W - 0.05], [0.2, 0], [0.22, -W], [0.25, -W]]));
  round(20, 'steel', () => new THREE.CylinderGeometry(0.0075, 0.0075, 0.012, 8).rotateZ(Math.PI / 2).translate(W + 0.022, 0.241, 0));
  round(10, 'rim', () => sheet([[-0.017, 0.05], [0.017, 0.05], [0.026, 0.215], [-0.026, 0.215]], 0.03, 0.005).rotateY(Math.PI / 2).translate(W - 0.055, 0, 0));
  p.add('rim', spin([[0, W - 0.005], [0.045, W - 0.005], [0.055, W - 0.015], [0.075, W - 0.03], [0.08, W - 0.07]])); round(5, 'steel', () => new THREE.CylinderGeometry(0.009, 0.009, 0.016, 8).rotateZ(Math.PI / 2).translate(W - 0.018, 0.062, 0));
  p.add('iron', spin([[0.06, 0.03], [0.185, 0.03], [0.19, 0.02], [0.06, 0.01]]));
  return p;
}

export function assembleArmored(mats, light) {
  const p = new Parts();
  shell(p); plating(p); hatches(p); nose(p); flanks(p); roof(p); tail(p);
  return assemble(mats, p, turretParts(), wheel(), {
    turretAt: V3(0, 1.575, -0.14), track: 0.845, light, roofGun: V3(0, 0.16, 1.02),
    guns: [[1.2, 0.8, 1.34], [-1.2, 0.8, 1.34], [0.6, 0.585, 3.04], [-0.6, 0.585, 3.04]].map((v) => V3(...v)),
    pods: [V3(1.2, 1.0, -1.12), V3(-1.2, 1.0, -1.12), V3(0, 1.79, -0.58)],
  });
}

// Scratches and dust that take the new look off flat metal.
const worn = () => {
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

export function buildArmored(renderer, light) {
  const mats = materials(renderer), { envMap } = mats.steel, map = worn();
  const metal = (color, metalness, roughness, more) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap, envMapIntensity: 0.7, ...more });
  return assembleArmored({
    ...mats, hull: metal('#53565b', 0.55, 0.42, { map }), plate: metal('#404247', 0.6, 0.5, { map }), paint: metal('#e58a14', 0.2, 0.55, { map }),
    iron: metal('#2e3033', 0.7, 0.45), steel: metal('#777b80', 0.9, 0.36), rim: metal('#1b1c1e', 0.7, 0.42), rubber: metal('#17181a', 0, 0.9), glass: metal('#1a2226', 0.6, 0.08, { envMapIntensity: 1 }),
  }, light);
}
