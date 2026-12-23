// Shell of the armored muscle car, in metres: x left, y up, z forward, origin on the ground at the centre.
import * as THREE from 'three';
import { AXLES, WHEEL_R } from './body.js';
import { curve, dense, split } from './surface.js';

export const NOSE = 2.45, ARCH = 0.45;
const SHOULDER = 5 / 8; // v where the side turns into the top
const width = curve([[-2.45, 0.87], [-2.3, 0.94], [-1.9, 0.99], [-1.4, 1.0], [-0.8, 0.955], [0, 0.93], [0.8, 0.94], [1.45, 0.985], [2.0, 0.97], [2.3, 0.93], [2.45, 0.87]]);
const belt = curve([[-2.45, 1.04], [-2.0, 1.08], [-1.4, 1.1], [-0.9, 1.06], [-0.3, 1.0], [0.5, 0.985], [1.45, 0.975], [2.2, 0.935], [2.45, 0.885]]);
const crown = curve([[-2.45, 1.075], [-1.9, 1.12], [0, 1.07], [0.8, 1.085], [1.45, 1.06], [2.2, 0.985], [2.45, 0.915]]);
const sill = curve([[-2.45, 0.42], [-2.0, 0.3], [2.0, 0.28], [2.45, 0.3]]);

function section(z) {
  const W = width(z), B = belt(z), C = crown(z), S = sill(z), k = B - S;
  return [[0.93 * W, S], [0.985 * W, S + 0.12 * k], [0.975 * W, S + 0.45 * k], [W, S + 0.72 * k], [0.985 * W, B - 0.055], [0.93 * W, B - 0.004],
    [0.66 * W, B + (C - B) * 0.55], [0.33 * W, C - (C - B) * 0.06], [0, C]];
}
let cached = NaN, pts = null;
export function body(u, v, out = new THREE.Vector3()) {
  if (u !== cached) { cached = u; pts = section(u); }
  const s = Math.min(8 - 1e-6, Math.max(0, v * 8)), i = s | 0, t = s - i;
  const p = (k) => (k < 0 ? [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]] : k > 8 ? [-pts[7][0], pts[7][1]] : pts[k]);
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  const cr = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
  return out.set(Math.max(0, cr(0)), cr(1), u);
}

const roofY = curve([[-1.85, 1.1], [-1.6, 1.18], [-1.2, 1.335], [-0.8, 1.435], [-0.35, 1.465], [0, 1.455], [0.2, 1.42], [0.6, 1.245], [1.0, 1.065]]);
const roofW = curve([[-1.85, 0.66], [-1.2, 0.6], [-0.4, 0.61], [0.1, 0.6], [1.0, 0.7]]);
const baseW = curve([[-1.85, 0.76], [-1.2, 0.86], [-0.3, 0.86], [0.5, 0.85], [1.0, 0.78]]);
export function cabin(u, v, out = new THREE.Vector3()) {
  const T = roofY(u), y0 = Math.min(belt(u) - 0.04, T - 0.03), rw = roofW(u), bw = baseW(u), H = T - 0.055 - y0;
  if (v < 0.45) { const t = v / 0.45; return out.set(bw + (rw - bw) * t + 0.03 * Math.sin(Math.PI * t), y0 + H * t, u); }
  if (v < 0.6) { const a = ((v - 0.45) / 0.15) * (Math.PI / 2), r = 0.06; return out.set(rw - r * (1 - Math.cos(a)), y0 + H + 0.036 * Math.sin(a), u); }
  const t = (v - 0.6) / 0.4; return out.set((rw - 0.06) * (1 - t), y0 + H + 0.036 + 0.019 * (1 - (1 - t) ** 2), u);
}

// Outlines drawn from the side as (z, y) or from above as (z, x), in surface parameters.
const seek = (fn, from, [low, high]) => (list, top) => {
  const p = new THREE.Vector3();
  return dense(list).map(([z, q]) => {
    let lo = top ? from : 0, hi = top ? 1 : high, v = 0;
    for (let k = 0; k < 22; k++) { v = (lo + hi) / 2; fn(z, v, p); if (top ? p.x > q : p.y < q) lo = v; else hi = v; }
    return [z, v < low ? -0.06 : v > 0.999 ? 1.02 : v];
  });
};
export const onBody = seek(body, 0.5, [0.002, SHOULDER]), onCabin = seek(cabin, 0.45, [-1, 0.6]);
export const topOf = (z, x) => { const [[u, v]] = onBody([[z, x], [z, x + 1e-4]], true); return body(u, Math.min(1, v)); };

// Front and rear faces, closed against the last body section. dir 1 front, -1 rear.
const profile = {
  1: curve([[0, -0.03], [0.12, 0.03], [0.3, 0.045], [0.5, 0.07], [0.62, 0.065], [0.68, 0.03], [0.94, 0.035], [1, 0]]),
  [-1]: curve([[0, -0.02], [0.2, 0.05], [0.5, 0.075], [0.62, 0.06], [0.7, 0.02], [0.92, 0.03], [1, 0]]),
};
const edge = new THREE.Vector3(), up = new THREE.Vector3();
export const fascia = (dir) => (a, t, out = new THREE.Vector3()) => {
  let lift = 0;
  body(dir * NOSE, t * SHOULDER, edge); const x = a * edge.x, y = edge.y;
  if (t > 0.4) {
    let lo = SHOULDER, hi = 1;
    for (let q = 0; q < 16; q++) { const m = (lo + hi) / 2; body(dir * NOSE, m, up); if (up.x > x) lo = m; else hi = m; }
    lift = (up.y - body(dir * NOSE, SHOULDER, edge).y) * t ** 4;
  }
  return out.set(x, y + lift, dir * (NOSE + profile[dir](t) * (1 - a ** 10) + 0.05 * (1 - a * a) * (1 - t ** 8)));
};
export function onFascia(dir, list) {
  const f = fascia(dir), p = new THREE.Vector3();
  return dense(list).map(([x, y]) => {
    let lo = 0, hi = 1, t = 0;
    for (let q = 0; q < 20; q++) { t = (lo + hi) / 2; if (f(Math.min(1, x / 0.85), t, p).y < y) lo = t; else hi = t; }
    body(dir * NOSE, t * SHOULDER, p);
    return [x < 0.001 ? -0.02 : Math.min(1.02, x / p.x), t];
  });
}
export const faceAt = (dir, x, y) => { const [[a, t]] = onFascia(dir, [[x, y], [x + 1e-4, y]]); return fascia(dir)(Math.max(0, a), t); };

// Points of an outline on its surface, moved outwards by lift. Parameters beyond the edges are left out.
export function trace(fn, uv, lift = 0) {
  const c = new THREE.Vector3();
  return uv.filter(([u, v]) => v >= 0 && v <= 1 && (fn === body || fn === cabin || (u >= 0 && u <= 1))).map(([u, v]) => {
    const p = fn(u, v), a = fn(u + 0.003, v).sub(p), b = fn(u, v > 0.99 ? v - 0.004 : v + 0.004).sub(p), n = a.cross(b).normalize();
    if (n.dot(c.set(0, 0.6, p.z * 0.6).sub(p)) > 0) n.negate();
    return p.addScaledVector(n, lift);
  });
}

const arc = (z0) => Array.from({ length: 73 }, (_, i) => { const a = (i / 72) * Math.PI * 1.3 - 0.15 * Math.PI; return [z0 + Math.cos(a) * ARCH, WHEEL_R + Math.sin(a) * ARCH]; });
const band = (z0, z1, x0 = 0.16, x1 = 0.36) => [[z0, x0], [z0, x1], [z1, x1], [z1, x0]];
const THIN = [0.39, 0.425];

// Raised armour sheets, seen from the side.
export const PLATES = [
  [[0.86, 0.37], [0.86, 0.72], [0.8, 0.9], [0.69, 0.92], [0.69, 0.37]],
  [[0.6, 0.37], [0.6, 0.86], [0.02, 0.87], [0.02, 0.37]], [[-0.04, 0.37], [-0.04, 0.87], [-0.6, 0.9], [-0.6, 0.37]],
  [[-0.7, 0.37], [-0.7, 0.96], [-0.86, 0.98], [-0.86, 0.37]],
  [[2.28, 0.62], [2.24, 0.84], [2.04, 0.86], [2.0, 0.66]], [[-2.02, 0.62], [-1.98, 0.99], [-2.3, 0.97], [-2.32, 0.62]],
];
export const PILLAR = [[-0.86, 1.1], [-0.98, 1.34], [-1.12, 1.3], [-1.5, 1.14], [-1.46, 1.1]];
export const GLASS = { side: [[0.5, 1.045], [0.42, 1.1], [0.1, 1.325], [-0.2, 1.375], [-0.6, 1.37], [-0.66, 1.05]], quarter: [[-0.73, 1.08], [-0.68, 1.36], [-0.9, 1.32], [-0.82, 1.1]] };
export const SCREEN = [[0.97, -0.02], [0.93, 0.65], [0.17, 0.52], [0.13, -0.02]], REAR = [[-1.0, -0.02], [-1.02, 0.46], [-1.7, 0.55], [-1.74, -0.02]];
export const SCOOP = [[2.0, 0.24], [1.98, 0.37], [1.87, 0.4], [1.82, 0.36], [1.84, 0.22], [1.93, 0.2]];
export const FACE = { lamps: [[0, 0.665], [0, 0.85], [0.79, 0.845], [0.83, 0.76], [0.79, 0.665]], intake: [[0, 0.35], [0, 0.49], [0.5, 0.49], [0.56, 0.35]], duct: [[0.63, 0.36], [0.63, 0.49], [0.8, 0.48], [0.82, 0.37]] };
export const TAIL = [[0, 0.88], [0, 0.985], [0.78, 0.975], [0.8, 0.88]];
export const ARMOUR = 0.013; // thickness of the sheets

export function shell(parts) {
  const fill = (fn, u0, u1, nu, nv, regions, mat = 'hull') => { for (const { mat: m, geo } of split(fn, u0, u1, nu, nv, regions, mat)) parts.both(m, geo); };
  fill(body, NOSE, -NOSE, 300, 150, [
    ...AXLES.map((z) => ({ mat: null, poly: onBody(arc(z), false) })),
    ...PLATES.map((q) => ({ mat: 'plate', inset: -ARMOUR, poly: onBody(q, false) })),
    { mat: 'black', inset: 0.03, poly: onBody(SCOOP, true) },
    ...[band(2.48, 0.9), band(2.48, 0.9, ...THIN), band(-1.7, -2.48), band(-1.7, -2.48, ...THIN)].map((q) => ({ mat: 'paint', poly: onBody(q, true) })),
    { mat: 'amber', poly: onBody([[2.36, 0.52], [2.36, 0.56], [2.12, 0.56], [2.12, 0.52]], false) },
  ]);
  fill(cabin, 1.0, -1.85, 180, 90, [
    { mat: 'glass', inset: 0.006, poly: onCabin(SCREEN, true) }, { mat: 'glass', inset: 0.006, poly: onCabin(REAR, true) },
    { mat: 'glass', inset: 0.01, poly: onCabin(GLASS.side, false) }, { mat: 'glass', inset: 0.01, poly: onCabin(GLASS.quarter, false) },
    { mat: 'plate', inset: -ARMOUR, poly: onCabin(PILLAR, false) },
    ...[band(0.13, -1.0), band(0.13, -1.0, ...THIN)].map((q) => ({ mat: 'paint', poly: onCabin(q, true) })),
  ]);
  const region = (dir, mat, list, inset) => ({ mat, inset, poly: onFascia(dir, list) });
  const low = [[0.16, 0.515], [0.16, 0.64], [0.36, 0.64], [0.36, 0.515]], lip = [[0.16, 0.865], [0.16, 0.96], [0.36, 0.96], [0.36, 0.865]];
  fill(fascia(1), 0, 1, 100, 100, [region(1, 'black', FACE.lamps, 0.05), region(1, 'black', FACE.intake, 0.06), region(1, 'black', FACE.duct, 0.05), region(1, 'paint', low), region(1, 'paint', lip)]);
  fill(fascia(-1), 1, 0, 100, 100, [region(-1, 'tail', TAIL, 0.02), region(-1, 'black', [[0, 0.47], [0, 0.6], [0.5, 0.6], [0.58, 0.47]], 0.04), region(-1, 'paint', [[0.16, 0.68], [0.16, 0.86], [0.36, 0.86], [0.36, 0.68]])]);
  for (const dir of [1, -1]) { // dark skin behind the openings of the faces
    const f = fascia(dir), back = (a, t, o) => { f(a, t, o); o.x *= 0.985; o.z -= dir * 0.09; return o; };
    fill(back, dir > 0 ? 0 : 1, dir > 0 ? 1 : 0, 30, 30, [], 'black');
  }
}
