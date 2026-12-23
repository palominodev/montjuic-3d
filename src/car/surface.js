// Dense parametric surfaces whose cells can be split into regions with exact outlines.
import * as THREE from 'three';

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Smooth curve through [t, value] pairs (monotone cubic: no overshoot).
export function curve(points) {
  const p = [...points].sort((a, b) => a[0] - b[0]), n = p.length;
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => {
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (x > p[i + 1][0]) i++;
    const w = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / w, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * w * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * w * m[i + 1];
  };
}

// Outline sampled every `gap` so it stays true once mapped onto a curved surface.
export function dense(poly, gap = 0.012) {
  return poly.flatMap((a, i) => {
    const b = poly[(i + 1) % poly.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap));
    return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  });
}

const within = (u, v, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if (a[1] > v !== b[1] > v && u < ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
};

// fn(u, v, out) for u in [u0, u1], v in [0, 1]; du x dv points outwards. regions: [{ mat, poly in (u, v), inset }]; mat null leaves a hole.
export function split(fn, u0, u1, nu, nv, regions, mat) {
  const du = (u1 - u0) / nu, dv = 1 / nv, cols = nu + 1;
  const uv = new Float32Array(cols * (nv + 1) * 2);
  const boxes = regions.map(({ poly }) => [0, 1].flatMap((k) => { const s = poly.map((p) => p[k]); return [Math.min(...s), Math.max(...s)]; }));
  const eu = Math.abs(du);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    let u = u0 + i * du, v = j * dv, best = 0.5, bu = u, bv = v;
    if (i && i < nu) regions.forEach(({ poly }, r) => {
      const b = boxes[r];
      if (u < b[0] - eu || u > b[1] + eu || v < b[2] - dv || v > b[3] + dv) return;
      for (let k = 0; k < poly.length; k++) {
        const p = poly[k], q = poly[(k + 1) % poly.length];
        const px = (p[0] - u) / eu, py = (p[1] - v) / dv, ex = (q[0] - p[0]) / eu, ey = (q[1] - p[1]) / dv;
        const t = Math.min(1, Math.max(0, -(px * ex + py * ey) / (ex * ex + ey * ey || 1e-9)));
        const x = px + ex * t, y = py + ey * t, d = Math.hypot(x, y);
        if (d < best && v + y * dv >= 0 && v + y * dv <= 1) { best = d; bu = u + x * eu; bv = j && j < nv ? v + y * dv : v; }
      }
    });
    uv.set([bu, bv], (j * cols + i) * 2);
  }
  const pos = new Float32Array(cols * (nv + 1) * 3), p = new THREE.Vector3();
  for (let k = 0; k < uv.length / 2; k++) { fn(uv[k * 2], uv[k * 2 + 1], p); pos.set([p.x, p.y, p.z], k * 3); }
  const idx = regions.map(() => []), rest = [], all = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * cols + i, b = a + 1, c = b + cols, d = a + cols;
    for (const f of [[a, b, c], [a, c, d]]) {
      const cu = (uv[f[0] * 2] + uv[f[1] * 2] + uv[f[2] * 2]) / 3, cv = (uv[f[0] * 2 + 1] + uv[f[1] * 2 + 1] + uv[f[2] * 2 + 1]) / 3;
      const r = regions.findIndex(({ poly }, q) => cu >= boxes[q][0] && cu <= boxes[q][1] && cv >= boxes[q][2] && cv <= boxes[q][3] && within(cu, cv, poly));
      (r < 0 ? rest : idx[r]).push(...f); all.push(...f);
    }
  }
  const base = new THREE.BufferGeometry();
  base.setAttribute('position', new THREE.BufferAttribute(pos, 3)); base.setIndex(all); base.computeVertexNormals();
  const nor = base.attributes.normal;
  for (let k = 0; k < nor.count; k++) if (Math.abs(pos[k * 3]) < 1e-4) { // no crease on the plane of symmetry
    const l = Math.hypot(nor.getY(k), nor.getZ(k)) || 1; nor.setXYZ(k, 0, nor.getY(k) / l, nor.getZ(k) / l);
  }
  const plan = new Float32Array(pos.length / 3 * 2);
  for (let k = 0; k < pos.length / 3; k++) plan.set([pos[k * 3], pos[k * 3 + 2]], k * 2);
  const part = (index, inset = 0) => {
    const g = new THREE.BufferGeometry(); let P = pos;
    if (inset) P = pos.map((x, k) => x - nor.array[k] * inset);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', nor);
    g.setAttribute('uv', new THREE.BufferAttribute(plan, 2)); g.setIndex(index);
    return g;
  };
  return [{ mat, geo: part(rest) }, ...regions.map((r, k) => ({ mat: r.mat, geo: part(idx[k], r.inset) })).filter((x) => x.mat && x.geo.index.count)];
}

// Collects geometry per material; `both` also adds the mirrored copy.
export class Parts {
  constructor() { this.sets = {}; }

  add(mat, geo, mirror = false) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const s = (this.sets[mat] ??= { p: [], n: [], t: [] });
    const { position: P, normal: N, uv: T } = g.attributes;
    const m = mirror ? -1 : 1, order = mirror ? [0, 2, 1] : [0, 1, 2];
    for (let i = 0; i < P.count; i += 3) for (const o of order) {
      const k = i + o;
      s.p.push(P.getX(k) * m, P.getY(k), P.getZ(k)); s.n.push(N.getX(k) * m, N.getY(k), N.getZ(k));
      s.t.push(T ? T.getX(k) : 0, T ? T.getY(k) : 0);
    }
  }

  both(mat, geo) { this.add(mat, geo); this.add(mat, geo, true); }

  group(mats) {
    const out = new THREE.Group();
    for (const [name, s] of Object.entries(this.sets)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(s.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(s.t, 2));
      const mesh = new THREE.Mesh(g, mats[name]);
      mesh.name = name; out.add(mesh);
    }
    return out;
  }
}

// Joins the points of a group closer than about `cell` and drops the triangles left without area.
// Points are shared by every material, so no gaps open between them. Lights are too thin to be joined.
export function coarsen(group, cell) {
  const spots = new Map(), key = (x, y, z) => ((Math.round(x / cell) + 512) * 1024 + Math.round(y / cell) + 512) * 1024 + Math.round(z / cell) + 512;
  for (const { name, geometry: g } of group.children) {
    if (name === 'glow' || name === 'lamp') continue;
    const { position: P, normal: N, uv: T } = g.attributes, p = [], n = [], t = [];
    for (let i = 0; i < P.count; i += 3) {
      const tri = [i, i + 1, i + 2].map((k) => {
        const id = key(P.getX(k), P.getY(k), P.getZ(k));
        if (!spots.has(id)) spots.set(id, [P.getX(k), P.getY(k), P.getZ(k)]);
        return spots.get(id);
      });
      if (tri[0] === tri[1] || tri[1] === tri[2] || tri[0] === tri[2]) continue;
      tri.forEach((at, o) => { p.push(...at); n.push(N.getX(i + o), N.getY(i + o), N.getZ(i + o)); t.push(T.getX(i + o), T.getY(i + o)); });
    }
    for (const [k, list, size] of [['position', p, 3], ['normal', n, 3], ['uv', t, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(list, size));
  }
}
