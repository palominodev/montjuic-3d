// Shell of the gunner: a low sports coupe with a long hood, a fastback roof and wide rear haunches.
import { SHEET } from './arsenal.js';
import { AXLES, WHEEL_R } from './body.js';
import { createHull } from './hull.js';
import { smooth, split } from './surface.js';

export const NOSE = 2.42, ARCH = 0.435;
export const { body, cabin, onBody, onCabin, topOf, sideOf, fascia, onFascia, faceAt } = createHull({
  nose: NOSE,
  width: [[-2.42, 0.85], [-2.1, 0.935], [-1.4, 0.985], [-0.75, 0.93], [0, 0.905], [0.8, 0.925], [1.45, 0.97], [2.0, 0.945], [2.42, 0.88]],
  belt: [[-2.42, 1.0], [-2.0, 1.045], [-1.4, 1.06], [-0.7, 1.0], [0, 0.965], [0.8, 0.95], [1.45, 0.935], [2.0, 0.875], [2.3, 0.81], [2.42, 0.765]],
  crown: [[-2.42, 1.045], [-1.8, 1.1], [0, 1.05], [0.8, 1.065], [1.45, 1.03], [2.0, 0.95], [2.3, 0.87], [2.42, 0.815]],
  sill: [[-2.42, 0.36], [-1.9, 0.24], [1.9, 0.22], [2.42, 0.25]],
  roofY: [[-1.98, 1.075], [-1.6, 1.185], [-1.15, 1.31], [-0.7, 1.375], [-0.3, 1.39], [0.02, 1.36], [0.45, 1.205], [0.98, 1.005]],
  roofW: [[-1.98, 0.62], [-1.2, 0.56], [-0.4, 0.58], [0.1, 0.575], [0.98, 0.68]],
  baseW: [[-1.98, 0.7], [-1.2, 0.8], [-0.3, 0.83], [0.5, 0.815], [0.98, 0.74]],
  front: [[0, -0.02], [0.12, 0.03], [0.3, 0.04], [0.5, 0.03], [0.7, 0.035], [0.88, 0.06], [1, 0]],
  rear: [[0, -0.03], [0.2, 0.03], [0.45, 0.07], [0.62, 0.06], [0.75, 0.03], [0.92, 0.03], [1, 0]],
  // Hollow flanks under a sharp shoulder, and a raised middle on the hood.
  section: (W, B, C, S, k = B - S) => [[0.92 * W, S], [0.98 * W, S + 0.13 * k], [0.95 * W, S + 0.42 * k], [0.985 * W, S + 0.74 * k], [0.985 * W, B - 0.07], [0.915 * W, B - 0.004],
    [0.63 * W, B + (C - B) * 0.4], [0.32 * W, C - (C - B) * 0.08], [0, C]],
  swell: (u, y, v) => (v > 0.6 ? 0 : AXLES.reduce((x, z) => { // lips around the wheels
    const d = Math.hypot(u - z, y - WHEEL_R) - ARCH;
    return d > -0.15 && d < 0.3 ? x + 0.03 * Math.exp(-((d / 0.09) ** 2)) * smooth(0.6, 0.5, v) : x;
  }, 0)),
  bow: (x) => 0.24 * (Math.abs(x) / 0.85) ** 2.2,
  sweep: (u) => smooth(1.75, NOSE, u) - 0.7 * smooth(-1.9, -NOSE, u),
});

export const arc = (z0, r = ARCH) => Array.from({ length: 73 }, (_, i) => { const a = (i / 72) * Math.PI * 1.3 - 0.15 * Math.PI; return [z0 + Math.cos(a) * r, WHEEL_R + Math.sin(a) * r]; });
const band = (z0, z1) => [[z0, 0.045], [z0, 0.3], [z1, 0.3], [z1, 0.045]];

// Riveted sheets, seen from the side: arm of the door gun, skirt, and the intake behind the door.
export const PLATES = [
  [[0.94, 0.74], [0.92, 0.89], [0.6, 0.9], [0.56, 0.8], [0.7, 0.72]],
  [[0.88, 0.25], [0.86, 0.45], [0.06, 0.43], [0.06, 0.25]], [[0.02, 0.25], [0.02, 0.43], [-0.86, 0.45], [-0.86, 0.25]],
  [[-0.68, 0.5], [-0.72, 0.95], [-0.99, 0.97], [-0.97, 0.72], [-0.9, 0.5]],
];
export const QUARTER = [[-0.74, 1.05], [-0.68, 1.285], [-0.95, 1.24], [-1.26, 1.1], [-1.22, 1.06]];
export const WINDOW = [[0.5, 1.015], [0.42, 1.07], [0.06, 1.265], [-0.25, 1.295], [-0.6, 1.285], [-0.66, 1.03]];
export const SCREEN = [[0.94, -0.02], [0.9, 0.64], [0.08, 0.5], [0.04, -0.02]], REAR = [[-1.08, -0.02], [-1.1, 0.46], [-1.86, 0.55], [-1.9, -0.02]];
export const VENT = [[1.68, -0.02], [1.68, 0.24], [1.18, 0.34], [1.18, -0.02]];
export const FACE = {
  grille: [[0, 0.475], [0, 0.7], [0.42, 0.69], [0.52, 0.64], [0.49, 0.55], [0.4, 0.475]],
  lamp: [[0.545, 0.645], [0.58, 0.705], [0.84, 0.72], [0.845, 0.655], [0.79, 0.61], [0.64, 0.6]],
  signal: [[0.56, 0.475], [0.56, 0.545], [0.83, 0.56], [0.83, 0.5]],
  intake: [[0, 0.29], [0, 0.425], [0.45, 0.425], [0.52, 0.29]],
  duct: [[0.6, 0.29], [0.58, 0.43], [0.8, 0.44], [0.82, 0.31]],
};
export const LIGHTS = [0.4, 0.53, 0.66].map((x) => [[x, 0.81], [x, 0.93], [x + 0.085, 0.93], [x + 0.085, 0.81]]);
export const PANEL = [[0, 0.78], [0, 0.955], [0.78, 0.955], [0.79, 0.78]];

export function shell(parts) {
  const fill = (fn, u0, u1, nu, nv, regions, mat = 'paint') => { for (const { mat: m, geo } of split(fn, u0, u1, nu, nv, regions, mat)) parts.both(m, geo); };
  fill(body, NOSE, -NOSE, 340, 150, [
    ...AXLES.map((z) => ({ mat: null, poly: onBody(arc(z), false) })),
    ...PLATES.map((q) => ({ mat: 'plate', inset: -SHEET, poly: onBody(q, false) })),
    { mat: 'black', inset: 0.025, poly: onBody(VENT, true) },
    ...[band(2.5, 0.8), band(-1.6, -2.5)].map((q) => ({ mat: 'stripe', poly: onBody(q, true) })),
  ]);
  fill(cabin, 0.98, -1.98, 200, 100, [
    { mat: 'glass', inset: 0.006, poly: onCabin(SCREEN, true) }, { mat: 'glass', inset: 0.006, poly: onCabin(REAR, true) },
    { mat: 'glass', inset: 0.008, poly: onCabin(WINDOW, false) }, { mat: 'plate', inset: -SHEET, poly: onCabin(QUARTER, false) },
    { mat: 'stripe', poly: onCabin(band(0.04, -1.08), true) },
  ]);
  const region = (dir, mat, list, inset) => ({ mat, inset, poly: onFascia(dir, list) });
  fill(fascia(1), 0, 1, 110, 110, [
    ...[['grille', 0.055], ['lamp', 0.035], ['signal', 0.03], ['intake', 0.06], ['duct', 0.05]].map(([k, inset]) => region(1, 'black', FACE[k], inset)),
    region(1, 'stripe', [[0.045, 0.715], [0.045, 0.9], [0.3, 0.9], [0.3, 0.715]]),
  ]);
  fill(fascia(-1), 1, 0, 110, 110, [...LIGHTS.map((q) => region(-1, 'tail', q)), region(-1, 'black', PANEL, 0.015), region(-1, 'black', [[0, 0.38], [0, 0.54], [0.5, 0.54], [0.62, 0.38]], 0.03)]);
  for (const dir of [1, -1]) { // dark skin behind the openings of the faces
    const f = fascia(dir), back = (a, t, o) => { f(a, t, o); o.x *= 0.985; o.z -= dir * 0.085; return o; };
    fill(back, dir > 0 ? 0 : 1, dir > 0 ? 1 : 0, 30, 30, [], 'black');
  }
}
