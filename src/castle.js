// The castle: every plan position comes from data/site.json; heights are listed in H.
import * as THREE from 'three';
import site from '../data/site.json';
import { Builder, ccw, dist, frame, inside, lerp, mix, nearest, offset, toWorld } from './geometry.js';

export const H = {
  platform: 184, // first enclosure (elevation model)
  second: 178, // second enclosure (elevation model)
  roof: 191, // terrace (ROI survey point: 190.99)
  tower: 203.5, // estimated
  sill: 176.5, // gate threshold (elevation model at the bridge head)
  ravelin: 182,
};
const W = site.ways;

// Main traces, taken from the surveyed outlines without their small duplicated vertices.
export const P1 = ccw([[-153, 15], [-28, 56], [-24, 71], [-26, 80], [-40, 80], [-43, 83], [-41, 86], [35, 130], [47.3, 86.8], [32, 74],
  [68, 12], [85.5, 19.7], [118, -13], [60, -36.5], [50, -26.5], [-77, -116], [-81, -91], [-86, -69], [-73, -57], [-99, -10], [-118, -17]]);
export const P2 = ccw([[-299, 41], [-271, -47], [-263, -31], [-240, -38], [-234, -165], [-263, -184], [-272, -173], [-282, -176], [-312, -262],
  [-234, -242], [-137, -155], [-77, -116], [-60, -60], [-90, 0], [-150, 14], [-173, 10], [-189, 40]]);
export const BLOCK = ccw([W.block[0], W.block[1], W.block[3], W.block[4]]);
export const COURT = ccw([[-32, 20], [1, 34], [25, -7], [-4.5, -29]]);
const TOWER = ccw([W.tower[0], W.tower[2], W.tower[3], W.tower[4]]);
export const RAVELIN = ccw([[-124, -33], [-140, -67], [-102, -72]]);
const GATE = { a: [68, 12], b: [32, 74] }; // this order points the frame at the moat

const scarpEast = [...W.moatEast.slice(0, 13), [76, 57], [120, 8], [122, -1], [117, -11]];
const scarp = [...W.moatWest, ...scarpEast];
export const MOAT = ccw([...scarp, [60, -15], [-70, -85], [-200, -180], [-290, -215]]);

const { dem, bounds } = site;
export { bounds };
export function survey(x, y) {
  const c = Math.min(Math.max((x - dem.x0) / dem.dx, 0), dem.nc - 1.001);
  const r = Math.min(Math.max((dem.yTop - y) / dem.dy, 0), dem.nr - 1.001);
  const i = c | 0, j = r | 0, a = c - i, b = r - j, g = (p, q) => dem.h[q * dem.nc + p];
  return lerp(lerp(g(i, j), g(i + 1, j), a), lerp(g(i, j + 1), g(i + 1, j + 1), a), b);
}

// The 5 m elevation grid blurs vertical walls, so ground next to a wall is read a few metres further out.
export function ground(x, y) {
  const p = [x, y];
  let best = null;
  for (const [poly, push] of [[MOAT, 5], [P1, 9], [P2, 9]]) {
    const q = nearest(p, poly);
    if ((q.d < push || inside(p, poly)) && (!best || q.d < best.d)) best = { ...q, push };
  }
  if (!best) return survey(x, y);
  return survey(best.q[0] + best.n[0] * best.push, best.q[1] + best.n[1] * best.push);
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const moatFloor = (x) => lerp(lerp(170, 173, smooth(-290, -190, x)), 170, smooth(-60, -15, x));
export const inCastle = (x, y) => inside([x, y], P1) || inside([x, y], P2) || inside([x, y], MOAT);

export function surface(x, y) {
  if (inside([x, y], P1)) return H.platform;
  if (inside([x, y], P2)) return H.second;
  return inside([x, y], MOAT) ? moatFloor(x) : ground(x, y);
}

function terrain(b) {
  const step = 2.5;
  const nx = Math.round((bounds.e - bounds.w) / step), ny = Math.round((bounds.n - bounds.s) / step);
  const X = (i) => lerp(bounds.w, bounds.e, i / nx), Y = (j) => lerp(bounds.s, bounds.n, j / ny);
  const g = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) g.push(ground(X(i), Y(j)));
  const at = (i, j) => [X(i), Y(j), g[j * (nx + 1) + i]];
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const p = at(i, j); pos.push(p[0], p[2], -p[1]); uv.push(...b.groundUV(p));
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [(X(i) + X(i + 1)) / 2, (Y(j) + Y(j + 1)) / 2];
    const inMoat = inside(c, MOAT);
    if (!inCastle(...c)) {
      const a = j * (nx + 1) + i, d = a + nx + 1;
      idx.push(a, a + 1, d + 1, a, d + 1, d);
    }
    if (inMoat || nearest(c, MOAT).d < 3) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([u, v]) => [X(u), Y(v), moatFloor(X(u))]);
      b.tri('ground', [q[0], q[1], q[2]]); b.tri('ground', [q[0], q[2], q[3]]);
    }
  }
  // Cut faces and base of the model block.
  const base = -12;
  const side = (a, c) => b.quad('earth', [a[0], a[1], base], [c[0], c[1], base], c, a);
  for (let i = 0; i < nx; i++) { side(at(i, 0), at(i + 1, 0)); side(at(i + 1, ny), at(i, ny)); }
  for (let j = 0; j < ny; j++) { side(at(nx, j), at(nx, j + 1)); side(at(0, j + 1), at(0, j)); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

const BATTER = 0.13;
function rampart(b, poly, top, base) {
  b.loft('stone', offset(poly, (top - base) * BATTER), base, poly, top);
  b.ring('trim', poly, 0.28, -0.3, top - 0.45, top); // cordon
}

// Wall panel with real openings, `depth` thick, plus a dark backing.
function facade(b, a, c, h0, h1, openings, mat = 'plaster', depth = 0.9) {
  const f = frame(a, c), s = new THREE.Shape();
  s.moveTo(0, h0); s.lineTo(f.L, h0); s.lineTo(f.L, h1 - 0.03); s.lineTo(0, h1 - 0.03); s.closePath();
  for (const { u, w, sill = 0, h, arch = true } of openings) {
    const p = new THREE.Path(), l = u - w / 2, r = u + w / 2, y0 = h0 + sill + 0.02, y1 = h0 + sill + h - (arch ? w / 2 : 0);
    p.moveTo(l, y0); p.lineTo(l, y1);
    if (arch) p.absarc(u, y1, w / 2, Math.PI, 0, true); else p.lineTo(r, y1);
    p.lineTo(r, y0); p.closePath(); s.holes.push(p);
    if (sill) b.fbox('trim', f, l - 0.2, r + 0.2, -0.1, 0.18, h0 + sill - 0.25, h0 + sill);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(f.u[0], 0, -f.u[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.n[0], 0, -f.n[1]));
  m.setPosition(f.o[0] - f.n[0] * depth, 0, -(f.o[1] - f.n[1] * depth));
  b.add(mat, g.applyMatrix4(m));
  const k = -depth + 0.05, A = [a[0] + f.n[0] * k, a[1] + f.n[1] * k], C = [c[0] + f.n[0] * k, c[1] + f.n[1] * k];
  b.quad('dark', [...A, h0], [...C, h0], [...C, h1], [...A, h1]);
  return f;
}

const row = (L, n, spec, skip = () => false) => Array.from({ length: n }, (_, i) => ({ u: (L * (i + 0.5)) / n, ...spec })).filter((o) => !skip(o));

function barracks(b) {
  const h0 = H.platform, h1 = H.roof;
  BLOCK.forEach((a, i) => {
    const c = BLOCK[(i + 1) % 4], L = dist(a, c), mid = mix(a, c, 0.5), east = mid[0] > 25 && mid[1] > 10;
    const windows = row(L, Math.round(L / 8), { w: 1.3, h: 2.3, sill: 2.2 }, (o) => east && Math.abs(o.u - L / 2) < 4);
    if (east) windows.push({ u: L / 2, w: 3.6, h: 5 });
    facade(b, a, c, h0, h1, windows);
  });
  const inner = [...COURT].reverse(); // frames must face the courtyard
  inner.forEach((a, i) => {
    const c = inner[(i + 1) % 4], L = dist(a, c);
    facade(b, a, c, h0, h1, row(L, Math.round(L / 5.6), { w: 3, h: 4.6 }));
  });
  b.cap('ground', BLOCK, h1, [COURT]);
  b.ring('trim', BLOCK, 0.3, -0.5, h1 - 0.3, h1);
  b.ring('plaster', BLOCK, 0, -0.7, h1, h1 + 1.15);
  b.ring('trim', COURT, 0.5, -0.25, h1 - 0.3, h1 + 0.05);
  b.ring('plaster', COURT, 0.5, 0, h1, h1 + 1.05);
  BLOCK.forEach((p) => turret(b, mix(p, [0, 0], 0.012), h1 + 0.6, 1.15));
}

function tower(b) {
  const h0 = H.platform, top = H.tower;
  TOWER.forEach((a, i) => {
    const c = TOWER[(i + 1) % 4], L = dist(a, c), east = mix(a, c, 0.5)[0] > 34;
    const o = [{ u: L / 2, w: 1.4, h: 2.4, sill: 8.8 }, { u: L / 2, w: 1.4, h: 2.4, sill: 14 }];
    if (east) o.push({ u: L / 2, w: 3, h: 4.8 });
    facade(b, a, c, h0, top, o, 'stone', 0.8);
  });
  b.cap('paving', TOWER, top);
  for (const h of [H.roof + 0.1, H.roof + 6]) b.ring('trim', TOWER, 0.25, -0.3, h, h + 0.35);
  const crown = offset(TOWER, 0.55);
  b.loft('trim', TOWER, top - 1.2, crown, top - 0.3);
  b.ring('trim', crown, 0, -0.9, top - 0.3, top + 0.1);
  b.parapet('stone', crown, top + 0.1, { thick: 0.6, sill: 0.8, height: 1.9, pitch: 1.9, gap: 0.85 });
  const c = mix(TOWER[0], TOWER[2], 0.5);
  const mast = (r0, r1, h, y) => new THREE.CylinderGeometry(r1, r0, h, 10).translate(0, y + h / 2, 0);
  b.add('metal', mast(0.2, 0.09, 13, top).translate(c[0], 0, -c[1]));
  const yard = new THREE.CylinderGeometry(0.07, 0.07, 7, 8).rotateZ(Math.PI / 2).rotateY(Math.atan2(31, -47));
  b.add('metal', yard.translate(c[0], top + 7.5, -c[1]));
  return toWorld(c[0], c[1], top + 12.8);
}

function turret(b, p, h, r = 1.25) {
  const put = (g, y) => b.add('stone', g.translate(p[0], y, -p[1]));
  put(new THREE.CylinderGeometry(r, r * 0.25, 1.9, 14), h - 0.95);
  put(new THREE.CylinderGeometry(r, r, 2.5, 14), h + 1.25);
  put(new THREE.CylinderGeometry(r * 1.18, r * 1.18, 0.22, 14), h + 2.55);
  put(new THREE.SphereGeometry(r * 1.02, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), h + 2.65);
  put(new THREE.SphereGeometry(0.2, 8, 6), h + 2.75 + r);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.6;
    b.add('dark', new THREE.BoxGeometry(0.22, 0.75, 0.12).rotateY(a).translate(p[0] + Math.sin(a) * r, h + 1.6, -p[1] + Math.cos(a) * r));
  }
}

function gate(b) {
  const f = frame(GATE.a, GATE.b);
  f.o = mix(GATE.a, GATE.b, 0.5);
  const s = H.sill, face = (H.platform - s) * BATTER;
  // Portal body stands proud of the battered curtain.
  b.fbox('trim', f, -5.2, -1.9, 0, face + 0.5, s - 6.5, s + 7.2);
  b.fbox('trim', f, 1.9, 5.2, 0, face + 0.5, s - 6.5, s + 7.2);
  b.fbox('trim', f, -1.9, 1.9, 0, face + 0.5, s + 4.6, s + 7.2);
  b.fbox('trim', f, -1.9, 1.9, 0, face + 0.5, s - 6.5, s);
  b.fbox('dark', f, -1.9, 1.9, 0, face + 0.12, s, s + 4.6);
  const col = (u) => {
    const x = f.o[0] + f.u[0] * u + f.n[0] * (face + 1.15), y = f.o[1] + f.u[1] * u + f.n[1] * (face + 1.15);
    b.add('trim', new THREE.CylinderGeometry(0.42, 0.5, 5.4, 18).translate(x, s + 3.3, -y));
  };
  for (const u of [-3.4, 3.4]) {
    b.fbox('trim', f, u - 0.75, u + 0.75, face + 0.4, face + 1.9, s - 0.1, s + 0.6);
    col(u);
    b.fbox('trim', f, u - 0.65, u + 0.65, face + 0.4, face + 1.8, s + 6, s + 6.4);
  }
  b.fbox('trim', f, -4.6, 4.6, face + 0.3, face + 1.75, s + 6.4, s + 7.2);
  b.fbox('stone', f, -4.5, 4.5, face + 0.3, face + 1.6, s + 7.2, s + 8);
  b.fbox('trim', f, -5.2, 5.2, 0, face + 2.1, s + 8, s + 8.4);
  const at = (u, n, h) => [f.o[0] + f.u[0] * u + f.n[0] * n, f.o[1] + f.u[1] * u + f.n[1] * n, h];
  const n1 = face + 2.1, y = s + 8.4, k = s + 10.6;
  b.tri('trim', [at(-5.2, n1, y), at(5.2, n1, y), at(0, n1, k)], [[0, 0], [10, 0], [5, 2]]);
  b.tri('trim', [at(5.2, 0, y), at(-5.2, 0, y), at(0, 0, k)], [[0, 0], [10, 0], [5, 2]]);
  b.quad('trim', at(5.2, n1, y), at(5.2, 0, y), at(0, 0, k), at(0, n1, k));
  b.quad('trim', at(-5.2, 0, y), at(-5.2, n1, y), at(0, n1, k), at(0, 0, k));
  b.fbox('stone', f, -0.8, 0.8, n1 - 0.1, n1 + 0.12, y + 0.35, y + 1.5); // blank coat-of-arms block

  // Bridge: four arches, the span next to the gate is the drawbridge.
  const end = 27.5, start = face + 0.5, draw = 5, w = 2.3;
  const A = at(-w, 0), B = at(w, 0);
  const shape = new THREE.Shape();
  shape.moveTo(start + draw, 168); shape.lineTo(end, 168); shape.lineTo(end, s - 0.05); shape.lineTo(start + draw, s - 0.05); shape.closePath();
  const span = (end - start - draw) / 3;
  for (let i = 0; i < 3; i++) {
    const c = start + draw + span * (i + 0.5), r = span / 2 - 0.75, hole = new THREE.Path();
    hole.moveTo(c - r, 168.5); hole.lineTo(c - r, 172.6); hole.absarc(c, 172.6, r, Math.PI, 0, true); hole.lineTo(c + r, 168.5); hole.closePath();
    shape.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: w * 2, bevelEnabled: false, curveSegments: 12 });
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(f.n[0], 0, -f.n[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.u[0], 0, -f.u[1]).negate());
  m.setPosition(B[0], 0, -B[1]);
  if (m.determinant() < 0) { m.makeBasis(new THREE.Vector3(f.n[0], 0, -f.n[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.u[0], 0, -f.u[1])); m.setPosition(A[0], 0, -A[1]); }
  b.add('stone', g.applyMatrix4(m));
  b.fbox('paving', f, -w, w, start + draw, end + 4.5, s - 0.08, s + 0.06);
  b.fbox('wood', f, -1.9, 1.9, start - 0.3, start + draw + 0.1, s - 0.3, s + 0.04);
  for (const q of [-1, 1]) {
    for (let n = start + draw + 0.4; n <= end; n += 2.6) b.fbox('trim', f, q * 2.1 - 0.16, q * 2.1 + 0.16, n - 0.16, n + 0.16, s, s + 1.15);
    b.fbox('metal', f, q * 2.1 - 0.04, q * 2.1 + 0.04, start + draw, end, s + 0.85, s + 0.92);
    b.fbox('metal', f, q * 2.1 - 0.03, q * 2.1 + 0.03, start + draw, end, s + 0.45, s + 0.5);
  }
}

function gun(b, x, y, h, dir) {
  const put = (mat, g) => b.add(mat, g.rotateY(dir).translate(x, h, -y));
  put('paving', new THREE.CylinderGeometry(4, 4.2, 0.35, 28).translate(0, 0.17, 0));
  put('gun', new THREE.CylinderGeometry(1.5, 1.8, 0.9, 20).translate(0, 0.8, 0));
  put('gun', new THREE.BoxGeometry(2.6, 2.2, 0.16).rotateX(-0.18).translate(0, 2.1, 1.1));
  put('gun', new THREE.BoxGeometry(0.9, 0.9, 2.6).translate(0, 1.8, -0.3));
  put('gun', new THREE.CylinderGeometry(0.17, 0.32, 7.5, 14).rotateX(Math.PI / 2 - 0.09).translate(0, 2.3, 3.6));
}

function hipRoof(b, poly, h, rise) {
  const e = offset(poly, 0.5), [a, c, d, f] = e;
  const long = dist(a, c) > dist(c, d) ? [a, c, d, f] : [c, d, f, a];
  const [p, q, r, s] = long, run = dist(q, r) / 2 / dist(p, q);
  const m0 = mix(p, s, 0.5), m1 = mix(q, r, 0.5), k0 = [...mix(m0, m1, run), h + rise], k1 = [...mix(m0, m1, 1 - run), h + rise];
  const L = (v) => [...v, h];
  b.quad('tile', L(p), L(q), k1, k0); b.quad('tile', L(r), L(s), k0, k1);
  b.tri('tile', [L(q), L(r), k1], [[0, 0], [10, 0], [5, 6]]); b.tri('tile', [L(s), L(p), k0], [[0, 0], [10, 0], [5, 6]]);
  b.cap('tile', e, h);
}

function house(b, poly, h0, height, rise) {
  poly.forEach((a, i) => {
    const c = poly[(i + 1) % 4], L = dist(a, c);
    facade(b, a, c, h0, h0 + height, L < 4 ? [] : row(L, Math.max(1, Math.round(L / 4.5)), { w: 1.1, h: 1.7, sill: 1.2, arch: false }), 'plaster', 0.3);
  });
  hipRoof(b, poly, h0 + height, rise);
}

export function buildCastle(groundUV) {
  const b = new Builder(groundUV);
  const land = terrain(b);
  const guns = [[62, -27], [96, 0], [-38, -76], [-70, -101]];

  // Second enclosure, hornwork outworks and lunettes.
  rampart(b, P2, H.second, 160);
  b.cap('ground', P2, H.second);
  const seam = (poly, other) => (i) => { const m = mix(poly[i], poly[(i + 1) % poly.length], 0.5); return inside(m, other) || nearest(m, other).d < 4; };
  const hidden = seam(P2, P1);
  P2.forEach((p, i) => {
    if (hidden(i)) return;
    b.strip('stone', [p, P2[(i + 1) % P2.length]], 0, -2.2, () => H.second, () => H.second + 1.5, 9);
  });
  b.loft('stone', offset(RAVELIN, 0.7), H.second - 1, RAVELIN, H.ravelin);
  b.cap('ground', RAVELIN, H.ravelin);
  b.ring('trim', RAVELIN, 0.2, -0.3, H.ravelin - 0.35, H.ravelin);
  b.parapet('stone', RAVELIN, H.ravelin, { thick: 1.6, sill: 0.7, height: 1.6, pitch: 8, gap: 1.5 });
  b.block('stone', ccw(W.counterguard), H.second - 1, H.second + 2.2, 'ground');
  for (const k of ['lunetteLand', 'lunetteSea']) {
    const p = ccw(W[k]), g = Math.max(...p.map((v) => ground(...v)));
    b.block('stone', p, g - 12, g + 3.2, 'ground');
  }

  // First enclosure.
  rampart(b, P1, H.platform, 160);
  b.cap('ground', P1, H.platform);
  b.parapet('stone', P1, H.platform, { thick: 2, sill: 0.8, height: 1.9, pitch: 9, gap: 1.7, plain: (i) => dist(P1[i], P1[(i + 1) % P1.length]) < 14 });
  barracks(b);
  const flag = tower(b);
  gate(b);
  for (const [p, h] of [[[35, 130], H.platform], [[47.3, 86.8], H.platform], [[118, -13], H.platform], [[85.5, 19.7], H.platform],
    [[-153, 15], H.platform], [[-77, -116], H.platform], [[-299, 41], H.second], [[-312, -262], H.second]]) turret(b, p, h + 0.5);

  // Counterscarp and glacis walls; line direction leaves the moat on the right-hand side.
  const bridge = [76, 57];
  b.strip('stone', scarp, 0.4, -2.6, () => 164, (p) => (dist(p, bridge) < 5 ? H.sill - 0.1 : Math.max(ground(...p), moatFloor(p[0]) + 0.5) + 0.35));
  for (const k of ['glacisEast', 'glacisWest']) b.strip('stone', W[k], 0.3, -0.3, (p) => survey(...p) - 2, (p) => survey(...p) + 1.3);

  house(b, ccw([[-127, 12], [-124, 1], [-92, 12], [-95, 23]]), H.platform, 4.6, 2.6);
  for (const k of ['shedA', 'shedB']) house(b, ccw(W[k]), H.second, 3.2, 1.6);

  const outward = Math.atan2(75, 100);
  guns.forEach(([x, y]) => { const n = nearest([x, y], P1).n; gun(b, ...mix([x, y], [x - n[0] * 5, y - n[1] * 5], 1), H.platform, Math.atan2(n[0], -n[1]) || outward); });

  // Clipped hedges around the surveyed garden beds.
  for (const bed of site.beds) {
    const p = ccw(bed), c = [0, 1].map((k) => p.reduce((s, v) => s + v[k], 0) / p.length);
    if (!inCastle(...c) || inside(c, BLOCK)) continue;
    const h = surface(...c);
    b.ring('hedge', p, 0, -0.55, h, h + 0.75);
  }
  return { builder: b, land, flag };
}
