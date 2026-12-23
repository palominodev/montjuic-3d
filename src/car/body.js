// Body shell in metres: x left, y up, z forward, origin on the ground at the centre of the car.
import * as THREE from 'three';
import { curve, dense, smooth, split } from './surface.js';

export const AXLES = [1.45, -1.4], WHEEL_R = 0.385;
const ARCH = 0.435, NOSE = 2.42;
const width = curve([[-2.42, 0.86], [-2.1, 0.935], [-1.4, 0.99], [-0.75, 0.935], [0, 0.905], [0.8, 0.925], [1.45, 0.975], [2.0, 0.945], [2.42, 0.87]]);
const belt = curve([[-2.42, 0.97], [-2.0, 1.02], [-1.4, 1.04], [-0.7, 0.985], [0, 0.95], [0.8, 0.93], [1.45, 0.9], [2.0, 0.82], [2.3, 0.73], [2.42, 0.67]]);
const crown = curve([[-2.42, 1.0], [-1.8, 1.07], [0, 1.04], [0.8, 1.04], [1.45, 0.985], [2.0, 0.885], [2.3, 0.785], [2.42, 0.71]]);
const sill = curve([[-2.42, 0.32], [-1.9, 0.22], [1.9, 0.2], [2.42, 0.22]]);

const V = 8;
function section(z) {
  const W = width(z), B = belt(z), C = crown(z), S = sill(z), k = B - S;
  return [[0.9 * W, S], [0.975 * W, S + 0.14 * k], [0.955 * W, S + 0.42 * k], [0.99 * W, S + 0.74 * k], [0.985 * W, B - 0.075], [0.91 * W, B - 0.004],
    [0.62 * W, B + (C - B) * 0.45], [0.31 * W, C - (C - B) * 0.1], [0, C]];
}
let cached = NaN, pts = null;
const bow = (x) => 0.24 * (Math.abs(x) / 0.85) ** 2.2;

export function body(u, v, out = new THREE.Vector3()) {
  if (u !== cached) { cached = u; pts = section(u); }
  const s = Math.min(V - 1e-6, Math.max(0, v * V)), i = s | 0, t = s - i;
  const p = (k) => (k < 0 ? [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]] : k > V ? [-pts[V - 1][0], pts[V - 1][1]] : pts[k]);
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  const cr = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
  let x = Math.max(0, cr(0)); const y = cr(1);
  if (v < 0.6) for (const z0 of AXLES) { // muscular lips around the wheels
    const d0 = Math.hypot(u - z0, y - WHEEL_R) - ARCH;
    if (d0 > -0.15 && d0 < 0.3) x += 0.028 * Math.exp(-((d0 / 0.09) ** 2)) * smooth(0.6, 0.5, v);
  }
  // Raised spine of the hood between the stripes.
  const spine = v > 0.7 ? 0.022 * smooth(0.5, 0.42, x) * smooth(2.35, 1.9, u) * smooth(0.6, 0.9, u) : 0;
  const w = smooth(1.75, NOSE, u) - 0.75 * smooth(-1.9, -NOSE, u);
  return out.set(x, y + spine, u - bow(x) * w);
}

// Parameters of the point seen at (z, y) from the side or at (z, x) from above.
const tmp = new THREE.Vector3();
export function find(z, value, top) {
  let u = z, v = 0;
  for (let k = 0; k < 7; k++) {
    let lo = top ? 0.52 : 0, hi = top ? 1 : 0.64;
    for (let q = 0; q < 22; q++) { v = (lo + hi) / 2; body(u, v, tmp); if (top ? tmp.x > value : tmp.y < value) lo = v; else hi = v; }
    u = Math.min(NOSE, Math.max(-NOSE, u + z - body(u, v, tmp).z));
  }
  return [u, !top && value <= sill(u) + 0.004 ? -0.06 : v > 0.9995 ? 1.02 : v];
}
export const onBody = (list, top) => dense(list).map(([z, q]) => find(z, q, top));
export const trace = (poly, lift = 0, fn = body) => poly.filter(([u, v]) => v >= 0 && v <= 1 && (fn === body || fn === cabin || u >= 0)).map(([u, v]) => {
  const p = fn(u, v), a = fn(u + 0.004, v).sub(p), b = fn(u, Math.min(1, v + 0.004)).sub(p);
  if (b.lengthSq() < 1e-12) b.set(-1, 0, 0);
  return p.clone().addScaledVector(a.cross(b).normalize(), fn === body || fn === cabin ? -lift : lift);
});

const arc = (z0) => Array.from({ length: 73 }, (_, i) => { const a = (i / 72) * Math.PI * 1.3 - 0.15 * Math.PI; return [z0 + Math.cos(a) * ARCH, WHEEL_R + Math.sin(a) * ARCH]; });
// Openings that show the machinery.
export const CUTS = {
  hood: { top: true, poly: [[2.12, -0.02], [2.12, 0.1], [1.75, 0.15], [1.1, 0.2], [0.98, 0.16], [0.98, -0.02]] },
  fender: { top: true, poly: [[2.02, 0.6], [2.0, 0.8], [1.5, 0.87], [0.95, 0.85], [0.72, 0.74], [0.98, 0.62], [1.5, 0.57]] },
  door: { top: false, poly: [[0.96, 0.31], [0.96, 0.7], [0.72, 0.72], [0.5, 0.56], [0.1, 0.5], [-0.3, 0.42], [-0.42, 0.31]] },
  quarter: { top: false, poly: [[-0.62, 0.6], [-0.62, 0.99], [-1.02, 1.02], [-1.0, 0.86], [-0.9, 0.66], [-0.82, 0.56]] },
};
export const stripe = { front: [[2.5, 0.17], [2.5, 0.42], [0.8, 0.5], [0.8, 0.22]], rear: [[-1.6, 0.2], [-1.6, 0.46], [-2.5, 0.46], [-2.5, 0.2]] };

export function shell(parts) {
  const cuts = Object.values(CUTS).map((c) => ({ mat: null, poly: (c.uv = onBody(c.poly, c.top)) }));
  const arches = AXLES.map((z) => ({ mat: null, poly: onBody(arc(z), false) }));
  shell.arches = arches.map((a) => a.poly);
  const vents = [0, 1, 2, 3].map((i) => ({ mat: 'black', inset: 0.012, poly: onBody([[1.02 - i * 0.07, 0.56 - i * 0.012], [0.985 - i * 0.07, 0.56 - i * 0.012], [0.965 - i * 0.07, 0.72], [1.0 - i * 0.07, 0.72]].map(([z, x]) => [z - 0.1, x - 0.02]), true) }));
  const regions = [...cuts, ...arches,
    { mat: 'carbon', poly: onBody(stripe.front, true) }, { mat: 'carbon', poly: onBody(stripe.rear, true) }, ...vents,
    { mat: 'amber', poly: onBody([[2.12, 0.5], [2.12, 0.525], [1.95, 0.535], [1.95, 0.515]], false) },
    { mat: 'black', inset: 0.015, poly: onBody([[-0.5, 0.2], [-0.5, 0.235], [0.95, 0.235], [0.95, 0.2]], false) }];
  for (const { mat, geo } of split(body, NOSE, -NOSE, 420, 150, regions, 'paint')) parts.both(mat, geo);
  // Dark inner skin behind the openings.
  const inner = (u, v, o) => { body(u, v, o); o.x *= 0.86; o.y = 0.2 + (o.y - 0.2) * 0.86; o.z *= 0.97; return o; };
  const wells = AXLES.map((z) => ({ mat: null, poly: onBody(arc(z), false) }));
  for (const { mat, geo } of split(inner, NOSE, -NOSE, 160, 40, wells, 'inner')) parts.both(mat, geo);
}

// Front and rear faces, closed against the last body section. dir 1 front, -1 rear.
const profile = { 1: curve([[0, -0.02], [0.12, 0.045], [0.3, 0.05], [0.48, 0.085], [0.6, 0.075], [0.68, 0.02], [0.8, 0.02], [0.9, 0.05], [1, 0]]),
  [-1]: curve([[0, -0.03], [0.2, 0.03], [0.45, 0.075], [0.6, 0.07], [0.68, 0.03], [0.9, 0.02], [1, 0]]) };
const edge = new THREE.Vector3(), up = new THREE.Vector3();
export const fascia = (dir) => (a, t, out = new THREE.Vector3()) => {
  body(dir * NOSE, (t * 5) / V, edge);
  const x = a * edge.x;
  let lo = 5 / V, hi = 1;
  if (t > 0.4) { for (let q = 0; q < 16; q++) { const m = (lo + hi) / 2; body(dir * NOSE, m, up); if (up.x > x) lo = m; else hi = m; } body(dir * NOSE, lo, up); }
  const lift = t > 0.4 ? (up.y - body(dir * NOSE, 5 / V, up).y) * t ** 4 : 0;
  const z = NOSE - bow(x) * (dir > 0 ? 1 : 0.75) + profile[dir](t) * (1 - a ** 10);
  return out.set(x, edge.y + lift, dir * z);
};
export function onFascia(dir, list) {
  const f = fascia(dir), p = new THREE.Vector3();
  return dense(list).map(([x, y]) => {
    let lo = 0, hi = 1, t = 0;
    for (let q = 0; q < 20; q++) { t = (lo + hi) / 2; if (f(Math.min(1, x / 0.8), t, p).y < y) lo = t; else hi = t; }
    body(dir * NOSE, (t * 5) / V, p);
    return [x < 0.001 ? -0.02 : Math.min(1.02, x / p.x), t];
  });
}
export const FACE = {
  grille: [[0, 0.555], [0, 0.63], [0.46, 0.605], [0.49, 0.525], [0.4, 0.52]],
  lamp: [[0.52, 0.5], [0.52, 0.61], [0.8, 0.585], [0.815, 0.5], [0.74, 0.465], [0.58, 0.465]],
  intake: [[0, 0.275], [0, 0.415], [0.44, 0.415], [0.52, 0.275]],
  duct: [[0.6, 0.255], [0.6, 0.385], [0.79, 0.37], [0.79, 0.27]],
};
export function faces(parts) {
  const region = (dir, mat, list, inset) => ({ mat, inset, poly: onFascia(dir, list) });
  const front = [region(1, 'mesh', FACE.grille, 0.035), region(1, 'black', FACE.lamp, 0.045), region(1, 'mesh', FACE.intake, 0.06), region(1, 'mesh', FACE.duct, 0.045)];
  const rear = [region(-1, 'tail', [[0.24, 0.79], [0.24, 0.89], [0.46, 0.89], [0.46, 0.79]], 0.012), region(-1, 'tail', [[0.52, 0.79], [0.52, 0.89], [0.75, 0.885], [0.75, 0.79]], 0.012),
    region(-1, 'mesh', [[0, 0.32], [0, 0.46], [0.5, 0.46], [0.62, 0.32]], 0.03), region(-1, 'black', [[0, 0.62], [0, 0.72], [0.2, 0.72], [0.2, 0.62]], 0.01)];
  for (const [dir, regions] of [[1, front], [-1, rear]]) {
    for (const { mat, geo } of split(fascia(dir), dir > 0 ? 0 : 1, dir > 0 ? 1 : 0, 110, 110, regions, 'paint')) parts.both(mat, geo);
    const f = fascia(dir), back = (a, t, o) => { f(a, t, o); o.x *= 0.985; o.z -= dir * 0.075; return o; };
    for (const { mat, geo } of split(back, dir > 0 ? 0 : 1, dir > 0 ? 1 : 0, 40, 40, [], 'black')) parts.both(mat, geo);
  }
}

// Greenhouse: windscreen, roof, side windows and rear window.
const roofY = curve([[-1.98, 1.045], [-1.6, 1.15], [-1.15, 1.29], [-0.7, 1.36], [-0.3, 1.38], [0.02, 1.345], [0.45, 1.19], [0.98, 0.985]]);
const roofW = curve([[-1.98, 0.62], [-1.2, 0.56], [-0.4, 0.575], [0.1, 0.57], [0.98, 0.68]]);
const baseW = curve([[-1.98, 0.7], [-1.2, 0.79], [-0.3, 0.825], [0.5, 0.81], [0.98, 0.74]]);
export function cabin(u, v, out = new THREE.Vector3()) {
  const T = roofY(u), y0 = Math.min(belt(u) - 0.04, T - 0.03), rw = roofW(u), bw = baseW(u), H = T - 0.055 - y0;
  if (v < 0.45) { const t = v / 0.45; return out.set(bw + (rw - bw) * t + 0.03 * Math.sin(Math.PI * t), y0 + H * t, u); }
  if (v < 0.6) { const a = ((v - 0.45) / 0.15) * (Math.PI / 2), r = 0.06; return out.set(rw - r * (1 - Math.cos(a)), y0 + H + 0.036 * Math.sin(a), u); }
  const t = (v - 0.6) / 0.4; return out.set((rw - 0.06) * (1 - t), y0 + H + 0.036 + 0.019 * (1 - (1 - t) ** 2), u);
}
export function onCabin(list, top) {
  const p = new THREE.Vector3();
  return dense(list).map(([z, q]) => {
    let lo = top ? 0.45 : 0, hi = top ? 1 : 0.6, v = 0;
    for (let k = 0; k < 22; k++) { v = (lo + hi) / 2; cabin(z, v, p); if (top ? p.x > q : p.y < q) lo = v; else hi = v; }
    return [z, v > 0.999 ? 1.02 : v];
  });
}
export const GLASS = {
  side: [[0.5, 1.0], [0.42, 1.06], [0.06, 1.255], [-0.25, 1.285], [-0.6, 1.275], [-0.66, 1.02]],
  quarter: [[-0.74, 1.03], [-0.68, 1.27], [-0.95, 1.225], [-1.24, 1.08]],
};
export function greenhouse(parts) {
  const regions = [
    { mat: 'glass', inset: 0.006, poly: onCabin([[0.94, -0.02], [0.9, 0.64], [0.08, 0.5], [0.04, -0.02]], true) },
    { mat: 'glass', inset: 0.006, poly: onCabin([[-1.08, -0.02], [-1.1, 0.46], [-1.86, 0.55], [-1.9, -0.02]], true) },
    { mat: 'glass', inset: 0.008, poly: onCabin(GLASS.side, false) }, { mat: 'glass', inset: 0.008, poly: onCabin(GLASS.quarter, false) },
    { mat: 'carbon', poly: onCabin([[0.04, 0.2], [0.04, 0.44], [-1.08, 0.44], [-1.08, 0.2]], true) },
  ];
  for (const { mat, geo } of split(cabin, 0.98, -1.98, 220, 110, regions, 'paint')) parts.both(mat, geo);
}
