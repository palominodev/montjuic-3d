// The gunner: a sports coupe with rotary guns on the hood, machine guns by the doors and an energy cannon on the roof.
// Its `paint` is the whole bodywork, which takes the colour of the player; the stripes stay black.
import * as THREE from 'three';
import { SHEET, front, local, minigun, outline, rivet, rivets, rod, sheet, side, worn } from './arsenal.js';
import { AXLES, WHEEL_R } from './body.js';
import { ARCH, FACE, LIGHTS, NOSE, PANEL, PLATES, QUARTER, REAR, SCREEN, VENT, WINDOW, arc, body, cabin, faceAt, fascia, onBody, onCabin, onFascia, shell, sideOf, topOf } from './gunner-body.js';
import { V3, assemble, at, box, cyl, lathe, materials, place, tube } from './model.js';
import { Parts } from './surface.js';

const TURN = Math.PI * 2;
const across = (r, l, n = 28) => new THREE.CylinderGeometry(r, r, l, n).rotateZ(Math.PI / 2); // cylinder along x
const curveOf = (points) => new THREE.CatmullRomCurve3(points.map((v) => V3(...v)), false, 'centripetal');

// Missile towards +z, tail at 0, with four fins.
function missile(p, where, r, len, nose = 'steel') {
  const put = local(p, where);
  put('shell', lathe([[0, 0], [r * 0.8, 0], [r, len * 0.04], [r, len * 0.74]], 24));
  put(nose, lathe([[r, len * 0.74], [r * 0.93, len * 0.83], [r * 0.6, len * 0.94], [r * 0.2, len * 0.995], [0, len]], 24));
  for (const k of [0.16, 0.7]) put('brass', cyl(r * 1.03, r * 1.03, len * 0.025, 24).translate(0, 0, len * k));
  for (let i = 0; i < 4; i++) put('iron', sheet([[r * 0.8, 0], [r * 2.1, -len * 0.03], [r * 2.1, len * 0.1], [r * 0.8, len * 0.22]], r * 0.08, 0.001).rotateX(Math.PI / 2).rotateZ(((i + 0.5) / 4) * TURN));
}

// Cartridges side by side along a curve.
function cartridges(p, where, points, n, width) {
  const put = local(p, where), c = curveOf(points);
  for (let i = 0; i < n; i++) {
    const q = c.getPointAt(i / (n - 1));
    put('brass', across(0.0085, width, 10).translate(q.x, q.y, q.z)); put('iron', across(0.0095, width * 0.22, 10).translate(q.x, q.y, q.z)); put('steel', across(0.005, width * 1.3, 8).translate(q.x + width * 0.1, q.y, q.z));
  }
}

// Machine gun with a drum towards +z, back of the receiver at 0.
function machinegun(p, where, len) {
  const put = local(p, where);
  put('iron', box(0.075, 0.11, 0.36, 0.012).translate(0, 0, 0.18)); put('plate', box(0.085, 0.035, 0.28, 0.01).translate(0, 0.065, 0.17)); put('steel', box(0.09, 0.02, 0.1, 0.004).translate(0, 0.01, 0.2));
  put('iron', cyl(0.034, 0.034, len * 0.3, 24).translate(0, 0.01, 0.36 + len * 0.15)); put('iron', cyl(0.017, 0.017, len - 0.36, 18).translate(0, 0.01, 0.36 + (len - 0.36) / 2));
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) put('black', box(0.004, 0.018, 0.022, 0.001).translate(s * 0.0335, 0.01, 0.385 + i * len * 0.041));
  put('steel', cyl(0.026, 0.023, 0.075, 18).translate(0, 0.01, len - 0.0375)); put('black', new THREE.CircleGeometry(0.014, 14).translate(0, 0.01, len + 0.001)); put('iron', cyl(0.012, 0.012, len * 0.42, 12).translate(0, -0.035, 0.36 + len * 0.2));
  put('iron', box(0.012, 0.05, 0.012, 0.003).translate(0, 0.05, len - 0.13)); put('iron', box(0.02, 0.03, 0.07, 0.004).translate(0, 0.095, 0.12));
  // Drum, grip and open stock
  put('plate', across(0.1, 0.085, 40).translate(0.015, -0.125, 0.2)); for (const x of [-0.03, 0.06]) put('iron', across(0.107, 0.012, 40).translate(x, -0.125, 0.2)); put('steel', across(0.028, 0.012).translate(0.068, -0.125, 0.2));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TURN; put('iron', across(0.012, 0.01, 12).translate(0.067, -0.125 + Math.sin(a) * 0.07, 0.2 + Math.cos(a) * 0.07)); }
  put('iron', at(box(0.035, 0.12, 0.045, 0.01), 0, -0.1, 0.05, 0.25));
  for (const [a, b] of [[[0, 0.03, 0], [0, 0.03, -0.17]], [[0, -0.04, 0], [0, -0.07, -0.17]], [[0, 0.045, -0.17], [0, -0.09, -0.17]]]) put('iron', rod(a, b, 0.013, 12));
}

// Six-sided pod with seven rockets towards +z, open face at 0.
function rocketPod(p, where, r, depth) {
  const put = local(p, where), prism = (q, l, z) => new THREE.CylinderGeometry(q, q, l, 6).rotateX(Math.PI / 2).translate(0, 0, z);
  put('plate', prism(r, depth, -depth / 2 - 0.012)); for (const z of [-0.03, -depth * 0.55, -depth * 0.95]) put('iron', prism(r * 1.06, 0.035, z));
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * TURN, q = i < 6 ? r * 0.56 : 0, x = Math.cos(a) * q, y = Math.sin(a) * q;
    put('steel', new THREE.TorusGeometry(r * 0.225, r * 0.045, 8, 28).translate(x, y, -0.008)); put('black', new THREE.CircleGeometry(r * 0.22, 24).translate(x, y, -0.0105));
    put('iron', new THREE.SphereGeometry(r * 0.13, 16, 10).translate(x, y, -0.016));
  }
}

function trim(p) {
  for (const q of PLATES) { outline(p, body, onBody(q, false), 0.006, 'iron', SHEET / 2); rivets(p, body, (l) => onBody(l, false), q, 0.085, 0.022); }
  outline(p, cabin, onCabin(QUARTER, false), 0.007, 'iron', SHEET / 2); rivets(p, cabin, (l) => onCabin(l, false), QUARTER, 0.075, 0.02);
  outline(p, cabin, onCabin(WINDOW, false), 0.008, 'black', 0.001); for (const g of [SCREEN, REAR]) outline(p, cabin, onCabin(g, true), 0.008, 'black', 0.001);
  const seam = (a, b, top) => outline(p, body, onBody([a, b, [b[0] + 1e-4, b[1]], [a[0] + 1e-4, a[1]]], top), 0.003, 'black');
  seam([0.55, 0.45], [0.55, 0.95]); seam([-0.62, 0.45], [-0.62, 0.98]); seam([2.36, 0.72], [0.95, 0.76], true); seam([-1.98, 0.02], [-1.98, 0.75], true);
  // Louvres of the hood
  for (let i = 0; i < 6; i++) { const z = 1.23 + i * 0.08, w = 0.62 - i * 0.03; p.add('stripe', at(box(w, 0.01, 0.07, 0.004), 0, topOf(z, 0.15).y - 0.002, z, 0.32)); }
  outline(p, body, onBody(VENT, true), 0.007, 'stripe', 0.001);
  for (const z of AXLES) {
    outline(p, body, onBody(arc(z), false), 0.011, 'black');
    p.both('black', at(new THREE.CylinderGeometry(ARCH + 0.012, ARCH + 0.012, 0.36, 56, 1, true, -0.15 * Math.PI, 1.3 * Math.PI).rotateZ(Math.PI / 2), 0.73, WHEEL_R, z));
    p.both('black', at(new THREE.CircleGeometry(ARCH + 0.01, 48, 0, Math.PI).rotateY(Math.PI / 2), 0.55, WHEEL_R, z));
  }
  p.add('black', box(1.5, 0.05, 4.2).translate(0, 0.23, 0));
  // Skirts with an upturned end, mirrors, handles and hood pins
  p.both('stripe', sheet([[0.8, 0.96], [1.0, 0.94], [1.02, 0.6], [1.0, -0.7], [1.03, -0.93], [0.8, -0.95]], 0.018).rotateX(Math.PI / 2).translate(0, 0.225, 0));
  p.both('stripe', side([[-0.6, 0.22], [-0.93, 0.22], [-0.95, 0.34], [-0.86, 0.29]], 1.025, 0.012)); p.both('stripe', side([[0.95, 0.22], [0.7, 0.22], [0.92, 0.36], [0.97, 0.36]], 1.01, 0.012));
  p.both('black', at(new THREE.SphereGeometry(1, 32, 22).scale(0.115, 0.062, 0.07), 1.0, 1.09, 0.5)); p.both('black', at(box(0.16, 0.022, 0.05), 0.87, 1.03, 0.51, 0, 0, 0.3));
  const h = sideOf(-0.46, 0.86); p.both('paint', box(0.022, 0.028, 0.16, 0.01).translate(h.x + 0.008, h.y, h.z)); p.both('black', box(0.008, 0.045, 0.1, 0.003).translate(h.x, h.y - 0.008, h.z));
  const pin = topOf(2.08, 0.55); p.both('iron', new THREE.CylinderGeometry(0.03, 0.03, 0.01, 24).translate(pin.x, pin.y + 0.003, pin.z)); p.both('steel', new THREE.CylinderGeometry(0.009, 0.009, 0.025, 12).translate(pin.x, pin.y + 0.01, pin.z));
  // Round charges in the plate behind the door
  for (let i = 0; i < 4; i++) { const q = sideOf(-0.83, 0.575 + i * 0.1); p.both('black', across(0.045, 0.02).translate(q.x + SHEET, q.y, q.z)); p.both('steel', new THREE.SphereGeometry(0.037, 24, 16).translate(q.x + SHEET + 0.016, q.y, q.z)); }
}

function nose(p) {
  const f = fascia(1), z = (x, y) => faceAt(1, Math.max(0.001, x), y).z;
  for (const q of Object.values(FACE)) outline(p, f, onFascia(1, q), 0.008, 'black', 0.001);
  const net = (x0, x1, y0, y1, sink, gap = 0.032) => { // diamond wire
    const nx = Math.round((x1 - x0) / gap), ny = Math.round((y1 - y0) / gap), P = (i, j) => { const x = x0 + ((x1 - x0) * i) / nx, y = y0 + ((y1 - y0) * j) / ny; return [x, y, z(x, y) - sink]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) p.both('iron', (i + j) % 2 ? rod(P(i, j), P(i + 1, j + 1), 0.0035, 5) : rod(P(i + 1, j), P(i, j + 1), 0.0035, 5));
  };
  net(0, 0.5, 0.485, 0.725, 0.035); net(0, 0.46, 0.3, 0.415, 0.04); net(0.62, 0.79, 0.31, 0.42, 0.035);
  // Narrow lamps: a projector and three slanted bars
  const c = V3(0.735, 0.66, z(0.735, 0.66)), yaw = 0.42, lamp = (mat, g, dz = 0) => p.both(mat, at(g, c.x, c.y, c.z + dz, 0, yaw));
  lamp('steel', lathe([[0.046, -0.03], [0.05, 0.0], [0.043, 0.006], [0.036, -0.02]], 40), -0.012); lamp('glass', new THREE.SphereGeometry(0.036, 28, 20), -0.028); lamp('lamp', new THREE.TorusGeometry(0.041, 0.0045, 8, 44), -0.004); lamp('lamp', new THREE.SphereGeometry(0.015, 14, 10), 0.004);
  for (let i = 0; i < 3; i++) { const x = 0.585 + i * 0.034; p.both('lamp', rod([x + 0.02, 0.63 - i * 0.003, z(x, 0.63) - 0.02], [x, 0.692, z(x, 0.69) - 0.016], 0.006, 10)); }
  p.both('lamp', rod([0.6, 0.512, z(0.6, 0.512) - 0.014], [0.8, 0.528, z(0.8, 0.528) - 0.014], 0.013, 12));
  for (const y of [0.495, 0.54]) p.both('iron', rod([0.58, y, z(0.58, y) - 0.012], [0.82, y + 0.013, z(0.82, y) - 0.012], 0.005, 8));
  // Splitter and side fins
  p.both('stripe', sheet([[0, -0.3], [0, 0.2], [0.42, 0.17], [0.72, 0.06], [0.93, -0.12], [1.0, -0.4], [0.9, -0.42]], 0.02).rotateX(Math.PI / 2).translate(0, 0.215, NOSE));
  p.both('stripe', side([[1.93, 0.21], [2.3, 0.21], [2.2, 0.26], [1.98, 0.46], [1.9, 0.44]], 1.0, 0.014)); p.both('steel', rod([0.36, 0.21, 2.56], [0.36, 0.36, 2.47], 0.008, 10));

  // Bull bar with a winch
  p.both('plate', side([[2.44, 0.24], [2.6, 0.2], [2.72, 0.24], [2.74, 0.36], [2.72, 0.56], [2.66, 0.63], [2.58, 0.63], [2.6, 0.54], [2.62, 0.4], [2.44, 0.36]], 0.42, 0.075));
  for (const y of [0.27, 0.36, 0.52, 0.59]) p.both('steel', rivet(0.012).translate(0.428, y, 2.67)); for (const y of [0.3, 0.38, 0.56]) p.both('steel', rivet(0.011).translate(0.383, y, 2.735));
  p.add('plate', box(0.72, 0.1, 0.09, 0.012).translate(0, 0.495, 2.69)); p.add('iron', box(0.66, 0.02, 0.06, 0.006).translate(0, 0.555, 2.685)); for (const x of [0.08, 0.2, 0.3]) p.both('steel', rivet(0.012).translate(x, 0.495, 2.737));
  p.add('iron', box(0.72, 0.05, 0.12, 0.01).translate(0, 0.275, 2.62)); p.add('iron', across(0.05, 0.4, 32).translate(0, 0.385, 2.6)); for (let i = 0; i < 17; i++) p.add('steel', at(new THREE.TorusGeometry(0.052, 0.007, 6, 30).rotateY(Math.PI / 2), (i - 8) * 0.0145, 0.385, 2.6));
  p.both('plate', box(0.13, 0.14, 0.14, 0.02).translate(0.235, 0.385, 2.6)); p.both('iron', across(0.045, 0.02).translate(0.17, 0.385, 2.6));
  p.add('steel', box(0.24, 0.022, 0.03, 0.006).translate(0, 0.395, 2.73)); p.add('steel', box(0.24, 0.022, 0.03, 0.006).translate(0, 0.325, 2.73)); p.both('steel', new THREE.CylinderGeometry(0.014, 0.014, 0.08, 16).translate(0.1, 0.36, 2.73));
  p.add('steel', at(new THREE.TorusGeometry(0.032, 0.01, 10, 26, Math.PI * 1.5), 0, 0.345, 2.775, 0, 0, 2.4)); p.add('iron', box(0.04, 0.04, 0.05, 0.008).translate(0, 0.39, 2.765));
  // Wire wings of the bull bar
  const wing = [[0.44, 0.27, 2.66], [0.6, 0.31, 2.55], [0.7, 0.4, 2.46], [0.68, 0.51, 2.46], [0.44, 0.54, 2.66]];
  wing.forEach((q, i) => { const n = wing[(i + 1) % wing.length]; p.both('plate', rod(q, n, 0.019, 12)); p.both('plate', new THREE.SphereGeometry(0.019, 12, 8).translate(...q)); });
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    const t = (i + 0.5) / 7, at2 = (k, y) => { const x = Math.min(0.68, Math.max(0.45, 0.45 + 0.23 * k)); return [x, y, 2.66 - (x - 0.44) * 0.78]; };
    p.both('iron', rod(at2(t - s * 0.22, 0.32 + 0.1 * Math.max(0, t - 0.4)), at2(t + s * 0.22, 0.52), 0.004, 5));
  }
  rocketPod(p, place(0.86, 0.38, 2.52, true), 0.105, 0.42); p.both('iron', box(0.12, 0.05, 0.2, 0.01).translate(0.78, 0.38, 2.2));
}

function hood(p) { // rotary guns on stands and a tray of missiles in front of each
  const y = topOf(0.98, 0.62).y;
  minigun(p, place(0.63, y + 0.21, 0.88, true), 0.07, 0.84);
  p.both('plate', box(0.3, 0.022, 0.34, 0.006).translate(0.62, y + 0.006, 1.0)); for (const [x, z] of [[0.5, 0.86], [0.74, 0.86], [0.5, 1.14], [0.74, 1.14]]) p.both('steel', rivet(0.013).translate(x, y + 0.018, z));
  for (const x of [0.555, 0.73]) p.both('iron', side([[0.88, y + 0.01], [1.12, y + 0.01], [1.05, y + 0.22], [0.97, y + 0.22]], x, 0.025));
  p.both('steel', across(0.022, 0.24).translate(0.632, y + 0.19, 1.01)); p.both('iron', box(0.15, 0.15, 0.2, 0.02).translate(0.63, y + 0.21, 0.87)); p.both('plate', box(0.1, 0.05, 0.16, 0.012).translate(0.63, y + 0.31, 0.88));
  cartridges(p, place(0, 0, 0, true), [[0.74, y + 0.24, 0.94], [0.79, y + 0.2, 0.95], [0.785, y + 0.1, 0.97], [0.76, y + 0.03, 1.0]], 15, 0.06);
  p.both('black', tube([V3(0.63, y + 0.25, 0.79), V3(0.66, y + 0.3, 0.7), V3(0.75, y + 0.2, 0.7), V3(0.76, y + 0.02, 0.82)], 0.012));

  const spot = (i) => { const q = topOf(1.78 - i * 0.035, 0.4 + i * 0.082); return q; };
  for (const [dz, mat, r] of [[-0.13, 'plate', 0.016], [0.1, 'plate', 0.016]]) p.both(mat, tube([0, 1, 2, 3, 4].map((i) => { const q = topOf(1.78 - i * 0.035 + dz, 0.4 + i * 0.082); return V3(q.x + (i - 2) * 0.012, q.y + 0.008, q.z); }), r));
  for (let i = 0; i < 5; i++) {
    const q = spot(i), put = local(p, place(q.x, q.y + 0.026, q.z, true, -0.12));
    put('black', box(0.076, 0.012, 0.22, 0.004).translate(0, -0.024, -0.015)); put('iron', cyl(0.034, 0.034, 0.13, 24).translate(0, 0, -0.045)); put('steel', lathe([[0.03, 0.02], [0.031, 0.05], [0.022, 0.085], [0.009, 0.105], [0, 0.108]], 24)); put('brass', cyl(0.0325, 0.0325, 0.014, 24).translate(0, 0, 0.026));
  }
}

function flanks(p) { // machine guns on jointed arms by the doors, small missiles behind the rear wheels
  machinegun(p, place(1.13, 0.64, 0.08, true), 0.92);
  p.both('iron', across(0.045, 0.09).translate(0.98, 0.83, 0.76)); p.both('steel', across(0.022, 0.11).translate(0.985, 0.83, 0.76));
  for (const x of [0.99, 1.045]) p.both('plate', side([[0.8, 0.86], [0.73, 0.88], [0.4, 0.78], [0.38, 0.72], [0.44, 0.71], [0.78, 0.8]], x, 0.018));
  p.both('iron', across(0.034, 0.16).translate(1.05, 0.75, 0.42)); p.both('steel', across(0.016, 0.18).translate(1.05, 0.75, 0.42)); p.both('steel', rod([1.02, 0.81, 0.7], [1.02, 0.77, 0.48], 0.012));
  p.both('iron', box(0.05, 0.12, 0.09, 0.01).translate(1.11, 0.72, 0.38)); p.both('iron', rod([0.96, 0.4, 0.62], [1.1, 0.62, 0.44], 0.018)); p.both('plate', box(0.04, 0.12, 0.12, 0.01).translate(0.945, 0.39, 0.63));
  for (let i = 0; i < 4; i++) { const y = 0.78 + i * 0.062, q = sideOf(-2.06, y); missile(p, place(q.x + 0.045, y, -1.96, true, 0, Math.PI), 0.022, 0.34, i % 2 ? 'red' : 'steel'); }
  const q = sideOf(-2.06, 0.87); for (const z of [-2.02, -2.14]) p.both('plate', box(0.07, 0.27, 0.03, 0.008).translate(q.x + 0.02, 0.873, z));
}

function tail(p) {
  const f = fascia(-1);
  outline(p, f, onFascia(-1, PANEL), 0.008, 'black', 0.001); for (const q of LIGHTS) outline(p, f, onFascia(-1, q), 0.005, 'black', 0.001);
  for (const x of [0.5, 0.62]) { p.both('steel', lathe([[0.042, 0], [0.047, 0.01], [0.047, 0.2], [0.036, 0.2], [0.036, 0.02], [0.042, 0]], 32).translate(x, 0.42, -2.55)); p.both('black', new THREE.CircleGeometry(0.037, 24).rotateY(Math.PI).translate(x, 0.42, -2.48)); }
  for (const x of [0.1, 0.26, 0.42]) p.both('stripe', side([[-2.2, 0.26], [-2.52, 0.3], [-2.5, 0.4], [-2.2, 0.4]], x, 0.012));
  // Wing with end plates and a small gun that watches the back
  p.add('stripe', at(box(1.66, 0.022, 0.27, 0.01), 0, 1.28, -2.3, 0.12)); p.both('plate', side([[-2.12, 1.33], [-2.14, 1.2], [-2.46, 1.18], [-2.48, 1.34]], 0.845, 0.016));
  p.both('iron', side([[-2.02, 1.05], [-2.2, 1.03], [-2.34, 1.27], [-2.2, 1.29]], 0.46, 0.025));
  p.both('iron', new THREE.CylinderGeometry(0.035, 0.05, 0.06, 24).translate(0.66, 1.32, -2.28)); p.both('plate', box(0.08, 0.07, 0.16, 0.012).translate(0.66, 1.38, -2.28)); p.both('steel', cyl(0.011, 0.011, 0.17, 14).translate(0.66, 1.385, -2.43)); p.both('iron', cyl(0.018, 0.018, 0.04, 16).translate(0.66, 1.385, -2.51));
  // Launch tubes over the rear window, with the missiles half out
  const tubeAt = place(0.42, 1.2, -1.9, true, -0.6), put = local(p, tubeAt), R = 0.066, L = 0.68;
  put('plate', lathe([[R * 0.86, 0.1], [R, 0.1], [R, L], [R * 0.86, L], [R * 0.86, 0.1]], 40)); for (const z of [0.16, 0.4, L - 0.02]) put('iron', cyl(R * 1.08, R * 1.08, 0.03, 40).translate(0, 0, z).scale(1, 1, 1));
  put('black', new THREE.CircleGeometry(R * 0.95, 32).translate(0, 0, L - 0.004)); put('steel', lathe([[R * 0.5, 0], [R * 0.3, 0.012], [0, 0.018]], 24).translate(0, 0, L - 0.003)); missile(p, place(0.42, 1.2 - 0.09, -1.9 - 0.13, true, -0.6), 0.045, 0.5);
  for (const [z, w] of [[-1.62, 1.35], [-1.84, 1.18]]) for (const s of [-1, 1]) p.both('iron', rod([0.42 + s * 0.06, w, z], [0.42 + s * 0.13, topOf(-1.85, 0.4).y - 0.01 + (z + 1.84) * 0.25, z - 0.06], 0.014)); p.both('plate', box(0.32, 0.02, 0.3, 0.006).translate(0.42, 1.115, -1.92));
}

function roof(p) { // slab that carries the cannon
  const slab = (k, y, h) => sheet([[-0.52, 0.12], [-0.4, 0.3], [0.4, 0.3], [0.52, 0.12], [0.52, -0.3], [0.36, -0.46], [-0.36, -0.46], [-0.52, -0.3]].map(([x, z]) => [x * k, z * k]), h).rotateX(Math.PI / 2).translate(0, y, -0.32);
  p.add('plate', slab(1, 1.408, 0.04)); p.add('iron', slab(0.8, 1.428, 0.02));
  for (const [x, z] of [[0.47, -0.22], [0.47, -0.58], [0.36, -0.06], [0.33, -0.74]]) { p.both('iron', box(0.09, 0.03, 0.09, 0.008).translate(x, 1.416, z)); p.both('steel', rivet(0.013).translate(x, 1.434, z)); }
}

function turretParts() { // two rails with the charge glowing between them; four missiles on an arm behind
  const t = new Parts(), one = place(0, 0, 0), Y = 0.2;
  t.add('iron', new THREE.CylinderGeometry(0.19, 0.23, 0.05, 48)); t.add('steel', at(new THREE.TorusGeometry(0.2, 0.01, 10, 56).rotateX(Math.PI / 2), 0, 0.026, 0));
  t.both('plate', side([[-0.2, 0.02], [0.18, 0.02], [0.1, 0.2], [-0.12, 0.22]], 0.17, 0.04)); t.both('steel', across(0.04, 0.03).translate(0.18, 0.15, 0)); for (const z of [-0.12, 0.1]) t.both('steel', rivet(0.012).translate(0.172, 0.05, z));
  t.add('plate', box(0.25, 0.22, 0.48, 0.03).translate(0, Y + 0.02, -0.08)); t.add('iron', box(0.2, 0.05, 0.4, 0.015).translate(0, Y + 0.145, -0.08)); t.add('iron', box(0.21, 0.19, 0.14, 0.02).translate(0, Y, 0.2));
  for (const z of [-0.22, -0.1, 0.02]) t.both('iron', box(0.014, 0.15, 0.07, 0.005).translate(0.129, Y + 0.02, z)); t.both('glow', box(0.006, 0.012, 0.2, 0.002).translate(0.1385, Y + 0.075, -0.09));
  for (const s of [-1, 1]) {
    const c = Y + s * 0.066;
    t.add('plate', sheet([[0.24, c - 0.032], [1.12, c - 0.03], [1.18, c - s * 0.03 + 0.012 * (1 - s)], [1.18, c + 0.02], [1.12, c + 0.03], [0.24, c + 0.038]], 0.1, 0.005).rotateY(-Math.PI / 2).translate(0.05, 0, 0));
    for (const z of [0.36, 1.08]) t.add('iron', box(0.122, 0.082, 0.09, 0.01).translate(0, c + s * 0.004, z));
    for (let i = 0; i < 5; i++) t.both('black', at(box(0.004, 0.035, 0.012, 0.001), 0.0575, c, 0.9 + i * 0.026, 0.3));
    t.add('glow', box(0.05, 0.008, 0.66, 0.003).translate(0, Y + s * 0.03, 0.72)); t.both('iron', box(0.008, 0.02, 0.4, 0.003).translate(0.058, c, 0.62));
  }
  t.add('glow', cyl(0.011, 0.011, 0.78, 16).translate(0, Y, 0.74)); for (let i = 0; i < 7; i++) t.add('glow', new THREE.TorusGeometry(0.024, 0.0045, 8, 24).translate(0, Y, 0.32 + i * 0.026)); t.add('halo', new THREE.PlaneGeometry(0.26, 0.98).rotateX(-Math.PI / 2).translate(0, Y, 0.76)); t.add('halo', at(new THREE.PlaneGeometry(0.98, 0.2).rotateY(Math.PI / 2), 0, Y, 0.76));
  // Sight, hoses and cartridges
  t.add('iron', cyl(0.036, 0.036, 0.17, 28).translate(0.03, Y + 0.235, 0.0)); t.add('iron', cyl(0.043, 0.043, 0.03, 28).translate(0.03, Y + 0.235, 0.085)); t.add('glow', new THREE.CircleGeometry(0.027, 24).translate(0.03, Y + 0.235, 0.102)); t.add('iron', box(0.04, 0.06, 0.09).translate(0.03, Y + 0.19, 0));
  for (const x of [-0.07, -0.03]) t.add('black', tube([V3(x, Y + 0.16, -0.05), V3(x, Y + 0.24, -0.16), V3(x, Y + 0.22, -0.32), V3(x, Y + 0.08, -0.36)], 0.014));
  cartridges(t, { ...one, both: true }, [[0.15, Y + 0.09, 0.09], [0.185, Y + 0.05, 0.06], [0.2, Y - 0.05, 0.0], [0.17, Y - 0.14, -0.06]], 17, 0.06);
  // Arm with the missiles
  t.add('iron', rod([0, Y - 0.06, -0.28], [0, Y + 0.02, -0.52], 0.034)); t.add('steel', rod([0.06, Y - 0.1, -0.26], [0.03, Y + 0.0, -0.48], 0.014)); t.add('iron', across(0.045, 0.14).translate(0, Y - 0.06, -0.3));
  t.add('plate', box(0.05, 0.27, 0.2, 0.012).translate(0, Y + 0.06, -0.58)); for (const dy of [-0.05, 0.13]) t.add('iron', box(0.24, 0.025, 0.14, 0.008).translate(0, Y + dy + 0.045, -0.58));
  for (const dy of [-0.05, 0.13]) missile(t, place(0.105, Y + dy, -0.84, true), 0.043, 0.5);
  return t;
}

function wheel() { // road tyre and a black rim with seven spokes
  const p = new Parts(), W = 0.14, R = WHEEL_R;
  const spin = (points, n = 84) => new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(-Math.PI / 2);
  p.add('rubber', spin([[0.285, -W], [0.33, -W - 0.008], [0.37, -W + 0.012], [R, -W + 0.04], [R, -0.052], [R - 0.008, -0.048], [R - 0.008, -0.038], [R, -0.034], [R, 0.034], [R - 0.008, 0.038], [R - 0.008, 0.048], [R, 0.052], [R, W - 0.04], [0.37, W - 0.012], [0.33, W + 0.008], [0.285, W]]));
  for (let i = 0; i < 48; i++) for (const s of [-1, 1]) p.add('black', new THREE.BoxGeometry(0.05, 0.004, 0.01).rotateY(s * 0.4).translate(s * 0.08, R + 0.0005, 0).rotateX((i / 48) * TURN));
  p.add('rim', spin([[0.288, W], [0.296, W + 0.006], [0.284, W + 0.011], [0.27, W - 0.006], [0.264, W - 0.05], [0.25, 0], [0.262, -W], [0.29, -W]]));
  for (let i = 0; i < 7; i++) {
    const s = sheet([[-0.026, 0.04], [0.026, 0.04], [0.02, 0.15], [0.036, 0.272], [-0.036, 0.272], [-0.02, 0.15]], 0.026, 0.006), a = (i / 7) * TURN;
    p.add('rim', s.rotateY(Math.PI / 2).translate(W - 0.05, 0, 0).rotateX(a)); p.add('steel', new THREE.CylinderGeometry(0.0085, 0.0085, 0.02, 10).rotateZ(Math.PI / 2).translate(W - 0.012, 0.052, 0).rotateX(a + Math.PI / 7));
  }
  p.add('rim', spin([[0, W - 0.004], [0.03, W - 0.004], [0.036, W - 0.012], [0.07, W - 0.02], [0.076, W - 0.06]]));
  p.add('steel', spin([[0.07, 0.035], [0.225, 0.035], [0.23, 0.028], [0.23, 0.008], [0.07, 0.008]])); for (let i = 0; i < 36; i++) p.add('black', new THREE.CylinderGeometry(0.005, 0.005, 0.002, 8).rotateZ(Math.PI / 2).translate(0.036, 0.13 + (i % 4) * 0.024, 0).rotateX((i / 36) * TURN));
  return p;
}

export function assembleGunner(mats, light) {
  const p = new Parts();
  shell(p); trim(p); nose(p); hood(p); flanks(p); tail(p); roof(p);
  const gunY = topOf(0.98, 0.62).y + 0.21;
  return assemble(mats, p, turretParts(), wheel(), {
    turretAt: V3(0, 1.45, -0.34), track: 0.82, light, roofGun: V3(0, 0.2, 1.18),
    guns: [[0.63, gunY, 1.72], [-0.63, gunY, 1.72], [1.13, 0.65, 1.0], [-1.13, 0.65, 1.0]].map((v) => V3(...v)),
    pods: [V3(0.86, 0.38, 2.52), V3(-0.86, 0.38, 2.52), V3(0.42, 1.584, -1.339), V3(-0.42, 1.584, -1.339)],
  });
}

export function buildGunner(renderer, light) {
  const mats = materials(renderer), { envMap } = mats.steel, map = worn();
  const metal = (color, metalness, roughness, more) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap, envMapIntensity: 0.7, ...more });
  Object.assign(mats.paint, { metalness: 0.6, roughness: 0.34, envMapIntensity: 0.45 }); mats.paint.color.set('#a80008');
  return assembleGunner({
    ...mats, stripe: metal('#0c0d0f', 0.2, 0.62), plate: metal('#45484c', 0.65, 0.48, { map }), iron: metal('#2c2e31', 0.7, 0.42), steel: metal('#5f646a', 0.9, 0.34), shell: metal('#5d6058', 0.5, 0.5, { map }),
    brass: metal('#b98a3c', 0.9, 0.35), rim: metal('#141517', 0.7, 0.35), amber: metal('#c4141a', 0.3, 0.4), // amber: the brake calipers
  }, light);
}
