// Shell of the armored muscle car.
import { AXLES, WHEEL_R } from './body.js';
import { SHEET } from './arsenal.js';
import { createHull } from './hull.js';
import { split } from './surface.js';

export const NOSE = 2.45, ARCH = 0.45;
export const { body, cabin, onBody, onCabin, topOf, fascia, onFascia, faceAt } = createHull({
  nose: NOSE,
  width: [[-2.45, 0.87], [-2.3, 0.94], [-1.9, 0.99], [-1.4, 1.0], [-0.8, 0.955], [0, 0.93], [0.8, 0.94], [1.45, 0.985], [2.0, 0.97], [2.3, 0.93], [2.45, 0.87]],
  belt: [[-2.45, 1.04], [-2.0, 1.08], [-1.4, 1.1], [-0.9, 1.06], [-0.3, 1.0], [0.5, 0.985], [1.45, 0.975], [2.2, 0.935], [2.45, 0.885]],
  crown: [[-2.45, 1.075], [-1.9, 1.12], [0, 1.07], [0.8, 1.085], [1.45, 1.06], [2.2, 0.985], [2.45, 0.915]],
  sill: [[-2.45, 0.42], [-2.0, 0.3], [2.0, 0.28], [2.45, 0.3]],
  roofY: [[-1.85, 1.1], [-1.6, 1.18], [-1.2, 1.335], [-0.8, 1.435], [-0.35, 1.465], [0, 1.455], [0.2, 1.42], [0.6, 1.245], [1.0, 1.065]],
  roofW: [[-1.85, 0.66], [-1.2, 0.6], [-0.4, 0.61], [0.1, 0.6], [1.0, 0.7]],
  baseW: [[-1.85, 0.76], [-1.2, 0.86], [-0.3, 0.86], [0.5, 0.85], [1.0, 0.78]],
  front: [[0, -0.03], [0.12, 0.03], [0.3, 0.045], [0.5, 0.07], [0.62, 0.065], [0.68, 0.03], [0.94, 0.035], [1, 0]],
  rear: [[0, -0.02], [0.2, 0.05], [0.5, 0.075], [0.62, 0.06], [0.7, 0.02], [0.92, 0.03], [1, 0]],
});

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

export function shell(parts) {
  const fill = (fn, u0, u1, nu, nv, regions, mat = 'hull') => { for (const { mat: m, geo } of split(fn, u0, u1, nu, nv, regions, mat)) parts.both(m, geo); };
  fill(body, NOSE, -NOSE, 300, 150, [
    ...AXLES.map((z) => ({ mat: null, poly: onBody(arc(z), false) })),
    ...PLATES.map((q) => ({ mat: 'plate', inset: -SHEET, poly: onBody(q, false) })),
    { mat: 'black', inset: 0.03, poly: onBody(SCOOP, true) },
    ...[band(2.48, 0.9), band(2.48, 0.9, ...THIN), band(-1.7, -2.48), band(-1.7, -2.48, ...THIN)].map((q) => ({ mat: 'paint', poly: onBody(q, true) })),
    { mat: 'amber', poly: onBody([[2.36, 0.52], [2.36, 0.56], [2.12, 0.56], [2.12, 0.52]], false) },
  ]);
  fill(cabin, 1.0, -1.85, 180, 90, [
    { mat: 'glass', inset: 0.006, poly: onCabin(SCREEN, true) }, { mat: 'glass', inset: 0.006, poly: onCabin(REAR, true) },
    { mat: 'glass', inset: 0.01, poly: onCabin(GLASS.side, false) }, { mat: 'glass', inset: 0.01, poly: onCabin(GLASS.quarter, false) },
    { mat: 'plate', inset: -SHEET, poly: onCabin(PILLAR, false) },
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
