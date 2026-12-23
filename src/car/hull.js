// Shell of a car as smooth surfaces drawn from a few curves, in metres: x left, y up, z forward, origin on the ground at the centre.
import * as THREE from 'three';
import { curve, dense } from './surface.js';

const SHOULDER = 5 / 8; // v where the side turns into the top

// Half section of the body, from the sill to the middle of the top. W, B, C, S: width, belt, crown and sill there.
const flat = (W, B, C, S, k = B - S) => [[0.93 * W, S], [0.985 * W, S + 0.12 * k], [0.975 * W, S + 0.45 * k], [W, S + 0.72 * k], [0.985 * W, B - 0.055], [0.93 * W, B - 0.004],
  [0.66 * W, B + (C - B) * 0.55], [0.33 * W, C - (C - B) * 0.06], [0, C]];

// width, belt, crown, sill, roofY, roofW, baseW: [z, value] points. front, rear: [height 0..1, bulge] points of the faces.
// swell(u, y, v): extra width. bow(x), sweep(u): how far the ends curve back away from the middle.
export function createHull({ nose, section = flat, swell, bow, sweep, front, rear, ...lines }) {
  const [width, belt, crown, sill, roofY, roofW, baseW] = ['width', 'belt', 'crown', 'sill', 'roofY', 'roofW', 'baseW'].map((k) => curve(lines[k]));
  let cached = NaN, pts = null;
  function body(u, v, out = new THREE.Vector3()) {
    if (u !== cached) { cached = u; pts = section(width(u), belt(u), crown(u), sill(u)); }
    const s = Math.min(8 - 1e-6, Math.max(0, v * 8)), i = s | 0, t = s - i;
    const p = (k) => (k < 0 ? [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]] : k > 8 ? [-pts[7][0], pts[7][1]] : pts[k]);
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const cr = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
    const y = cr(1), x = Math.max(0, cr(0)) + (swell ? swell(u, y, v) : 0);
    return out.set(x, y, bow ? u - bow(x) * sweep(u) : u);
  }
  function cabin(u, v, out = new THREE.Vector3()) {
    const T = roofY(u), y0 = Math.min(belt(u) - 0.04, T - 0.03), rw = roofW(u), bw = baseW(u), H = T - 0.055 - y0;
    if (v < 0.45) { const t = v / 0.45; return out.set(bw + (rw - bw) * t + 0.03 * Math.sin(Math.PI * t), y0 + H * t, u); }
    if (v < 0.6) { const a = ((v - 0.45) / 0.15) * (Math.PI / 2), r = 0.06; return out.set(rw - r * (1 - Math.cos(a)), y0 + H + 0.036 * Math.sin(a), u); }
    const t = (v - 0.6) / 0.4; return out.set((rw - 0.06) * (1 - t), y0 + H + 0.036 + 0.019 * (1 - (1 - t) ** 2), u);
  }
  body.along = cabin.along = true; // their u is z; on the faces it goes from 0 to 1

  // Outlines drawn from the side as (z, y) or from above as (z, x), in surface parameters.
  const seek = (fn, from, [low, high]) => (list, top) => {
    const p = new THREE.Vector3(), bent = bow && fn === body;
    return dense(list).map(([z, q]) => {
      let u = z, v = 0;
      for (let n = bent ? 7 : 1; n > 0; n--) {
        let lo = top ? from : 0, hi = top ? 1 : high;
        for (let k = 0; k < 22; k++) { v = (lo + hi) / 2; fn(u, v, p); if (top ? p.x > q : p.y < q) lo = v; else hi = v; }
        if (bent) u = Math.min(nose, Math.max(-nose, u + z - fn(u, v, p).z));
      }
      return [u, v < low ? -0.06 : v > 0.999 ? 1.02 : v];
    });
  };
  const onBody = seek(body, 0.5, [0.002, SHOULDER]), onCabin = seek(cabin, 0.45, [-1, 0.6]);
  const topOf = (z, x) => { const [[u, v]] = onBody([[z, x], [z, x + 1e-4]], true); return body(u, Math.min(1, v)); };
  const sideOf = (z, y) => { const [[u, v]] = onBody([[z, y], [z, y + 1e-4]], false); return body(u, Math.max(0, v)); };

  // Front and rear faces, closed against the last body section. dir 1 front, -1 rear.
  const profile = { 1: curve(front), [-1]: curve(rear) };
  const edge = new THREE.Vector3(), up = new THREE.Vector3();
  const fascia = (dir) => (a, t, out = new THREE.Vector3()) => {
    let lift = 0;
    body(dir * nose, t * SHOULDER, edge); const x = a * edge.x, y = edge.y;
    if (t > 0.4) {
      let lo = SHOULDER, hi = 1;
      for (let q = 0; q < 16; q++) { const m = (lo + hi) / 2; body(dir * nose, m, up); if (up.x > x) lo = m; else hi = m; }
      lift = (up.y - body(dir * nose, SHOULDER, edge).y) * t ** 4;
    }
    return out.set(x, y + lift, dir * (nose - (bow ? bow(x) * Math.abs(sweep(dir * nose)) : 0) + profile[dir](t) * (1 - a ** 10) + 0.05 * (1 - a * a) * (1 - t ** 8)));
  };
  function onFascia(dir, list) {
    const f = fascia(dir), p = new THREE.Vector3();
    return dense(list).map(([x, y]) => {
      let lo = 0, hi = 1, t = 0;
      for (let q = 0; q < 20; q++) { t = (lo + hi) / 2; if (f(Math.min(1, x / 0.85), t, p).y < y) lo = t; else hi = t; }
      body(dir * nose, t * SHOULDER, p);
      return [x < 0.001 ? -0.02 : Math.min(1.02, x / p.x), t];
    });
  }
  const faceAt = (dir, x, y) => { const [[a, t]] = onFascia(dir, [[x, y], [x + 1e-4, y]]); return fascia(dir)(Math.max(0, a), t); };

  return { body, cabin, onBody, onCabin, topOf, sideOf, fascia, onFascia, faceAt };
}

// Points of an outline on its surface, moved outwards by lift. Parameters beyond the edges are left out.
export function trace(fn, uv, lift = 0) {
  const c = new THREE.Vector3();
  return uv.filter(([u, v]) => v >= 0 && v <= 1 && (fn.along || (u >= 0 && u <= 1))).map(([u, v]) => {
    const p = fn(u, v), a = fn(u + 0.003, v).sub(p), b = fn(u, v > 0.99 ? v - 0.004 : v + 0.004).sub(p), n = a.cross(b).normalize();
    if (n.dot(c.set(0, 0.6, p.z * 0.6).sub(p)) > 0) n.negate();
    return p.addScaledVector(n, lift);
  });
}
