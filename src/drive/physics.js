// Arcade car over a height field. Plan coordinates: x east, y north, h up; yaw counterclockwise from east.
export const WHEELBASE = 2.85, TRACK = 1.62, MAX_SPEED = 38;
const HALF_L = 2.35, HALF_W = 0.95;
const GRAVITY = 20, JUMP = 27, JUMP_WAIT = 1.2;
const CLIMB = 1.1; // anything rising more than this above the car's own plane is a wall
const PROBES = [-HALF_W, HALF_W].flatMap((s) => [-HALF_L, -1.2, 0, 1.2, HALF_L].map((a) => [a, s])).concat([[HALF_L, 0], [-HALF_L, 0]]);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function wheels(c, field) {
  const fx = Math.cos(c.yaw), fy = Math.sin(c.yaw), a = WHEELBASE / 2, s = TRACK / 2;
  const at = (l, w) => field.height(c.x + fx * l - fy * w, c.y + fy * l + fx * w);
  const raw = [at(a, s), at(a, -s), at(-a, s), at(-a, -s)], top = Math.max(...raw);
  const h = raw.map((v) => Math.max(v, top - 3));
  return {
    support: Math.max((h[0] + h[1] + h[2] + h[3]) / 4, top - 1.5),
    pitch: Math.atan((h[0] + h[1] - h[2] - h[3]) / 2 / WHEELBASE),
    roll: Math.atan((h[0] + h[2] - h[1] - h[3]) / 2 / TRACK),
  };
}

export function createCar(x, y, yaw, field) {
  const c = { x, y, yaw, h: 0, vx: 0, vy: 0, vh: 0, pitch: 0, roll: 0, speed: 0, grounded: true, jumpWait: 0, impact: 0 };
  const w = wheels(c, field);
  return Object.assign(c, { h: w.support, pitch: w.pitch, roll: w.roll });
}

function overlap(c, field, x, y, yaw) {
  const fx = Math.cos(yaw), fy = Math.sin(yaw), tp = Math.tan(c.pitch), tr = Math.tan(c.roll);
  let sum = 0;
  for (const [l, w] of PROBES) sum += Math.max(0, field.height(x + fx * l - fy * w, y + fy * l + fx * w) - (c.h + l * tp + w * tr) - CLIMB);
  return sum;
}

// input: throttle -1..1, steer -1 (right)..1 (left), jump, boost (top speed and acceleration factor)
export function step(c, input, dt, field) {
  c.jumpWait = Math.max(0, c.jumpWait - dt);
  c.impact = 0;
  const now = overlap(c, field, c.x, c.y, c.yaw);
  const free = (x, y, yaw) => { const o = overlap(c, field, x, y, yaw); return o <= 1e-6 || o < now; };

  let fx = Math.cos(c.yaw), fy = Math.sin(c.yaw);
  let along = c.vx * fx + c.vy * fy, side = -c.vx * fy + c.vy * fx;
  const t = input.throttle, boost = input.boost ?? 1, max = MAX_SPEED * boost;
  if (c.grounded) {
    if (t > 0) along += (along < 0 ? 32 : 16 * boost * (1 - (along / max) ** 2)) * t * dt;
    else if (t < 0) along += (along > 0 ? 32 : 11 * Math.max(0, 1 - (along / 12) ** 2)) * t * dt;
    else along *= Math.exp(-0.7 * dt);
    if (Math.abs(c.pitch) > 0.06) along -= GRAVITY * Math.sin(c.pitch) * 0.4 * dt;
    if (!t && Math.abs(along) < 0.7 && Math.abs(c.pitch) < 0.7) along = 0; // parking brake
    side *= Math.exp(-7 * dt);
    if (Math.abs(c.roll) > 0.6) side -= GRAVITY * Math.sin(c.roll) * dt;
  } else {
    along = clamp(along + 14 * t * dt, -12, max);
    side *= Math.exp(-2.5 * dt);
  }
  const rate = c.grounded ? Math.sign(along) * Math.min(Math.abs(along) / 5.5, 1.9, 24 / Math.max(1, Math.abs(along))) : 1.1;
  const yaw = c.yaw + input.steer * rate * dt;
  if (yaw !== c.yaw && free(c.x, c.y, yaw)) { c.yaw = yaw; fx = Math.cos(yaw); fy = Math.sin(yaw); }
  c.vx = fx * along - fy * side; c.vy = fy * along + fx * side;

  if (input.jump && c.grounded && !c.jumpWait) { c.vh = JUMP; c.grounded = false; c.jumpWait = JUMP_WAIT; c.jumped = true; } else c.jumped = false;

  const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
  if (free(nx, ny, c.yaw)) { c.x = nx; c.y = ny; } else {
    const before = Math.hypot(c.vx, c.vy);
    if (free(nx, c.y, c.yaw)) { c.x = nx; c.vy *= -0.1; } else if (free(c.x, ny, c.yaw)) { c.y = ny; c.vx *= -0.1; } else { c.vx *= -0.2; c.vy *= -0.2; }
    c.impact = before - Math.hypot(c.vx, c.vy);
  }

  const w = wheels(c, field);
  c.vh -= GRAVITY * dt;
  const fall = c.h + c.vh * dt;
  if (fall <= w.support || (c.grounded && fall - w.support < 0.12)) {
    if (!c.grounded) c.impact = Math.max(c.impact, -c.vh);
    c.grounded = true; c.h = w.support; c.pitch = w.pitch; c.roll = w.roll;
    c.vh = clamp((c.vx * fx + c.vy * fy) * Math.tan(c.pitch), -12, 9);
  } else {
    c.grounded = false; c.h = fall;
    const k = Math.exp(-1.5 * dt);
    c.pitch *= k; c.roll *= k;
  }
  c.speed = c.vx * fx + c.vy * fy;
}
