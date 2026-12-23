// Height of the topmost solid surface on a regular grid, read from the castle meshes themselves.
const CELL = 0.5;

export function buildField(bounds, builder, land) {
  const nx = Math.floor((bounds.e - bounds.w) / CELL), ny = Math.floor((bounds.n - bounds.s) / CELL);
  const h = new Float32Array(nx * ny).fill(-Infinity);
  const paint = (P, a, b, c) => {
    const ax = (P[a] - bounds.w) / CELL - 0.5, ay = (-P[a + 2] - bounds.s) / CELL - 0.5;
    const bx = (P[b] - bounds.w) / CELL - 0.5, by = (-P[b + 2] - bounds.s) / CELL - 0.5;
    const cx = (P[c] - bounds.w) / CELL - 0.5, cy = (-P[c + 2] - bounds.s) / CELL - 0.5;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-6) return;
    const i1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx))), j1 = Math.min(ny - 1, Math.floor(Math.max(ay, by, cy)));
    for (let j = Math.max(0, Math.ceil(Math.min(ay, by, cy))); j <= j1; j++) for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); i <= i1; i++) {
      const v = ((i - ax) * (cy - ay) - (j - ay) * (cx - ax)) / area, w = ((bx - ax) * (j - ay) - (by - ay) * (i - ax)) / area;
      if (v < -1e-4 || w < -1e-4 || v + w > 1.0001) continue;
      const z = P[a + 1] + v * (P[b + 1] - P[a + 1]) + w * (P[c + 1] - P[a + 1]);
      if (z > h[j * nx + i]) h[j * nx + i] = z;
    }
  };
  const P = land.attributes.position.array, I = land.index.array;
  for (let k = 0; k < I.length; k += 3) paint(P, I[k] * 3, I[k + 1] * 3, I[k + 2] * 3);
  for (const [mat, { pos }] of Object.entries(builder.sets)) {
    if (mat === 'metal') continue; // flagpole and railings are too thin to stand on
    for (let k = 0; k < pos.length; k += 9) paint(pos, k, k + 3, k + 6);
  }
  // Hairline gaps between meshes take the height of a neighbour.
  for (let left = 1, pass = 0; left && pass < 40; pass++) {
    left = 0;
    for (let k = 0; k < h.length; k++) if (h[k] === -Infinity) {
      const n = Math.max(h[k - 1] ?? -Infinity, h[k + 1] ?? -Infinity, h[k - nx] ?? -Infinity, h[k + nx] ?? -Infinity);
      if (n > -Infinity) h[k] = n; else left++;
    }
  }

  const height = (x, y) => {
    const u = (x - bounds.w) / CELL - 0.5, v = (y - bounds.s) / CELL - 0.5;
    if (!(u >= 3 && v >= 3 && u < nx - 4 && v < ny - 4)) return Infinity; // edge of the model
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i;
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + nx] * (1 - a) + h[k + nx + 1] * a) * b;
  };
  // Outward direction of the surface as [x, y, up].
  const normal = (x, y) => {
    const f = (v) => (Number.isFinite(v) ? v : 0);
    const gx = f(height(x + CELL, y) - height(x - CELL, y)), gy = f(height(x, y + CELL) - height(x, y - CELL)), l = Math.hypot(gx, gy, 2 * CELL);
    return [-gx / l, -gy / l, (2 * CELL) / l];
  };
  return { height, normal };
}
