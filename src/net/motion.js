// Where a rival car is between the positions received, and whether a shot crosses it.
const JUMP = 20; // metres between two positions that mean the car came back elsewhere

// list: { at: ms, s: [x, y, h, yaw, ...] }, oldest first.
export function sample(list, at) {
  const i = list.findIndex((e) => e.at > at);
  if (i <= 0) return list.at(i).s;
  const a = list[i - 1], b = list[i], k = (at - a.at) / (b.at - a.at);
  if (Math.hypot(b.s[0] - a.s[0], b.s[1] - a.s[1]) > JUMP) return b.s;
  const s = a.s.map((v, n) => v + (b.s[n] - v) * k), turn = b.s[3] - a.s[3];
  s[3] = a.s[3] + Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
  return s;
}

const RADIUS = 1.3, ALONG = [-1.4, 0, 1.4];
// Distance along the segment (from p, direction d, length l) where it crosses the car, or null.
export function crossCar(p, d, l, { center, yaw }) {
  let best = null;
  for (const a of ALONG) {
    const x = center.x + Math.cos(yaw) * a - p.x, y = center.y - p.y, z = center.z - Math.sin(yaw) * a - p.z;
    const k = Math.min(l, Math.max(0, x * d.x + y * d.y + z * d.z));
    if (Math.hypot(x - d.x * k, y - d.y * k, z - d.z * k) < RADIUS && (best === null || k < best)) best = k;
  }
  return best;
}
