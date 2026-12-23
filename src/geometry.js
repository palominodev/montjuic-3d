// 2D polygon helpers and a mesh builder. Plan coordinates: [x east, y north], heights in metres above sea level.
import * as THREE from 'three';

export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
export const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
export const toWorld = (x, y, h) => new THREE.Vector3(x, h, -y);

export function ccw(poly) {
  let p = poly.map((v) => [...v]);
  if (dist(p[0], p.at(-1)) < 0.05) p = p.slice(0, -1);
  let a = 0;
  p.forEach((v, i) => { const w = p[(i + 1) % p.length]; a += v[0] * w[1] - w[0] * v[1]; });
  return a < 0 ? p.reverse() : p;
}

export function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

export function nearest(p, poly, closed = true) {
  let best = { d: Infinity };
  for (let i = 0; i < poly.length - (closed ? 0 : 1); i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-9;
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
    const q = [a[0] + dx * t, a[1] + dy * t], d = dist(p, q);
    if (d < best.d) best = { d, q, n: [dy / Math.sqrt(l2), -dx / Math.sqrt(l2)] };
  }
  return best;
}

// Mitred offset; positive grows a counterclockwise polygon.
export function offset(poly, d) {
  const n = poly.length;
  const normal = (a, b) => { const l = dist(a, b) || 1e-9; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
  return poly.map((p, i) => {
    const u = normal(poly[(i + n - 1) % n], p), v = normal(p, poly[(i + 1) % n]);
    const k = Math.min(2.2, 1 / Math.max(0.15, 1 + u[0] * v[0] + u[1] * v[1]));
    return [p[0] + (u[0] + v[0]) * k * d, p[1] + (u[1] + v[1]) * k * d];
  });
}

export class Builder {
  constructor(groundUV) { this.sets = {}; this.groundUV = groundUV; }

  set(mat) { return (this.sets[mat] ??= { pos: [], uv: [] }); }

  tri(mat, pts, uvs) {
    const s = this.set(mat);
    pts.forEach((p, i) => { s.pos.push(p[0], p[2], -p[1]); s.uv.push(...(mat === 'ground' ? this.groundUV(p) : uvs[i])); });
  }

  // a, b, c, d counterclockwise seen from outside; a→b runs along the wall.
  quad(mat, a, b, c, d, u0 = 0) {
    const flat = Math.abs(a[2] - d[2]) + Math.abs(a[2] - b[2]) < 0.02;
    const L = dist(a, b);
    const uv = flat ? [a, b, c, d].map((p) => [p[0], p[1]]) : [[u0, a[2]], [u0 + L, b[2]], [u0 + L, c[2]], [u0, d[2]]];
    this.tri(mat, [a, b, c], [uv[0], uv[1], uv[2]]);
    this.tri(mat, [a, c, d], [uv[0], uv[2], uv[3]]);
  }

  cap(mat, poly, h, holes = []) {
    const contour = poly.map((p) => new THREE.Vector2(...p));
    const inner = holes.map((q) => [...q].reverse().map((p) => new THREE.Vector2(...p)));
    const all = [contour, ...inner].flat();
    for (const f of THREE.ShapeUtils.triangulateShape(contour, inner)) {
      let [a, b, c] = f.map((i) => all[i]);
      if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0) [b, c] = [c, b];
      this.tri(mat, [a, b, c].map((p) => [p.x, p.y, h]), [a, b, c].map((p) => [p.x, p.y]));
    }
  }

  // Loft between two polygons with the same vertex count.
  loft(mat, low, h0, high, h1) {
    let u = 0;
    low.forEach((_, i) => {
      const j = (i + 1) % low.length;
      this.quad(mat, [...low[i], h0], [...low[j], h0], [...high[j], h1], [...high[i], h1], u);
      u += dist(high[i], high[j]);
    });
  }

  block(mat, poly, h0, h1, top = mat) { this.loft(mat, poly, h0, poly, h1); this.cap(top, poly, h1); }

  // Hollow band between two offsets of the same polygon.
  ring(mat, poly, out, inn, h0, h1) {
    const o = offset(poly, out), i = offset(poly, inn);
    this.loft(mat, o, h0, o, h1);
    this.loft(mat, [...i].reverse(), h0, [...i].reverse(), h1);
    o.forEach((_, k) => {
      const j = (k + 1) % o.length;
      this.quad(mat, [...o[k], h1], [...o[j], h1], [...i[j], h1], [...i[k], h1]);
      this.quad(mat, [...o[j], h0], [...o[k], h0], [...i[k], h0], [...i[j], h0]);
    });
  }

  // Parapet with a continuous sill and merlons separated by embrasures. `plain(i)` leaves an edge solid.
  parapet(mat, poly, h, { thick, sill, height, pitch, gap, plain = () => false }) {
    if (sill) this.ring(mat, poly, 0, -thick, h, h + sill);
    const inn = offset(poly, -thick);
    poly.forEach((p, i) => {
      const j = (i + 1) % poly.length, L = dist(p, poly[j]);
      const n = plain(i) ? 1 : Math.max(1, Math.round(L / pitch));
      for (let k = 0; k < n; k++) {
        const t0 = k ? (k + gap / pitch / 2) / n : 0, t1 = k < n - 1 ? (k + 1 - gap / pitch / 2) / n : 1;
        this.block(mat, [mix(p, poly[j], t0), mix(p, poly[j], t1), mix(inn[i], inn[j], t1), mix(inn[i], inn[j], t0)], h + sill, h + height);
      }
    });
  }

  // Wall along an open line; `top` and `base` receive a plan point.
  strip(mat, line, out, inn, base, top, step = 4) {
    for (let i = 0; i < line.length - 1; i++) {
      const L = dist(line[i], line[i + 1]);
      if (L < 0.05) continue;
      const d = [(line[i + 1][0] - line[i][0]) / L, (line[i + 1][1] - line[i][1]) / L], m = [d[1], -d[0]];
      const n = Math.max(1, Math.round(L / step));
      for (let k = 0; k < n; k++) {
        const a = mix(line[i], line[i + 1], k / n), b = mix(line[i], line[i + 1], (k + 1) / n);
        const e = k === n - 1 ? 0.35 : 0;
        const b2 = [b[0] + d[0] * e, b[1] + d[1] * e];
        const at = (p, o, h) => [p[0] + m[0] * o, p[1] + m[1] * o, h];
        const [ha, hb, la, lb] = [top(a), top(b), base(a), base(b)];
        const lo = [at(a, out, la), at(b2, out, lb), at(b2, inn, lb), at(a, inn, la)];
        const hi = [at(a, out, ha), at(b2, out, hb), at(b2, inn, hb), at(a, inn, ha)];
        for (let q = 0; q < 4; q++) this.quad(mat, lo[q], lo[(q + 1) % 4], hi[(q + 1) % 4], hi[q], q % 2 ? 0 : k * (L / n));
        for (const t of [[0, 1, 2], [0, 2, 3]]) this.tri(mat, t.map((q) => hi[q]), t.map((q) => [hi[q][0], hi[q][1]]));
      }
    }
  }

  // Box in a wall frame: u along the wall, n outwards.
  fbox(mat, f, u0, u1, n0, n1, h0, h1) {
    const at = (u, n) => [f.o[0] + f.u[0] * u + f.n[0] * n, f.o[1] + f.u[1] * u + f.n[1] * n];
    this.block(mat, ccw([at(u0, n0), at(u1, n0), at(u1, n1), at(u0, n1)]), h0, h1);
  }

  // Any three.js geometry already in world space.
  add(mat, geo) {
    const g = geo.index ? geo.toNonIndexed() : geo, s = this.set(mat);
    for (const v of g.attributes.position.array) s.pos.push(v);
    for (const v of g.attributes.uv.array) s.uv.push(v);
  }

  meshes(materials) {
    return Object.entries(this.sets).map(([k, s]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, materials[k]);
      m.name = k; m.castShadow = m.receiveShadow = true;
      return m;
    });
  }
}

// Wall frame from a to b with the outward normal on the right-hand side.
export function frame(a, b) {
  const L = dist(a, b), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  return { o: a, u, n: [u[1], -u[0]], L };
}
