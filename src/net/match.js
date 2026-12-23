// Free-for-all rules: health, damage, respawn, shared pickups, points and the end of a match. Runs on the server.
import { carOf } from '../car/kinds.js';
import { MINE, POWERS, Pickup, Powers, SPOTS } from '../drive/powerups.js';

export const RULES = {
  players: 4, hp: 100, bullet: 5, blast: 50, full: 2, respawn: 3, protection: 2, points: 10, time: 300, result: 8,
  colors: ['#f7a200', '#2f7bff', '#e0342b', '#2fb457'],
  // x, y, yaw
  spawns: [[97, 41, 2.31], [5, -14, 0], [-190, -78, 0.6], [-210, 124, -0.6], [76, 82, -0.8]],
};

// Full damage up to 2 m from the centre of the car, none from 7 m on.
export const blastDamage = (d) => RULES.blast * Math.min(1, Math.max(0, (MINE.reach - d) / (MINE.reach - RULES.full)));

const pickups = () => SPOTS.map(([x, y], i) => new Pickup(POWERS[i % POWERS.length].id, x, y, 0));

export class Match {
  constructor() { Object.assign(this, { players: new Map(), next: 1, events: [], phase: 'play', left: RULES.time, winners: [], pickups: pickups() }); }

  drain() { return this.events.splice(0); }

  join(name, car) {
    if (this.players.size >= RULES.players) return null;
    const used = [...this.players.values()].map((p) => p.color);
    const p = { id: this.next++, name, car: carOf(car), color: RULES.colors.find((c) => !used.includes(c)), score: 0, life: 0, powers: new Powers() };
    this.players.set(p.id, p); this.spawn(p);
    return p;
  }
  // state: x, y, h and then what only the other clients need to draw the car.
  move(id, life, state) {
    const p = this.players.get(id);
    if (!p || p.life !== life || p.hp <= 0) return; // sent before coming back
    p.state = state; p.pos = { x: state[0], y: state[1], h: state[2] };
  }
  leave(id) { this.players.delete(id); if (!this.players.size) this.restart(); }

  spawn(p) {
    const rivals = [...this.players.values()].filter((o) => o !== p && o.hp > 0);
    const room = ([x, y]) => Math.min(...rivals.map((o) => Math.hypot(o.pos.x - x, o.pos.y - y)));
    // Not where it was: a destroyed car comes back somewhere else.
    const near = ([x, y]) => (p.pos ? Math.hypot(p.pos.x - x, p.pos.y - y) : Infinity), here = Math.min(...RULES.spawns.map(near));
    const spot = RULES.spawns.filter((s) => !p.pos || near(s) > here).reduce((a, b) => (room(b) > room(a) ? b : a));
    Object.assign(p, { hp: RULES.hp, wait: 0, safe: RULES.protection, life: p.life + 1, state: null, pos: { x: spot[0], y: spot[1], h: 0 } });
    this.events.push({ type: 'spawn', id: p.id, life: p.life, spot });
  }

  hurt(by, p, damage) {
    const owner = this.players.get(by);
    if (this.phase !== 'play' || !owner || !p || p === owner || p.hp <= 0 || p.safe > 0 || p.powers.active('shield')) return;
    p.hp = Math.max(0, p.hp - damage * (owner.powers.active('damage') ? 2 : 1));
    if (p.hp > 0) return;
    p.wait = RULES.respawn; owner.score++;
    this.events.push({ type: 'died', id: p.id, by });
    if (owner.score >= RULES.points) this.finish();
  }
  hit(by, id) { this.hurt(by, this.players.get(id), RULES.bullet); }
  // direct: the player a missile ran into, who takes it whole.
  blast(by, at, direct) {
    for (const p of this.players.values()) {
      const damage = p.id === direct ? RULES.blast : blastDamage(Math.hypot(p.pos.x - at.x, p.pos.y - at.y, p.pos.h - at.h));
      if (damage) this.hurt(by, p, damage);
    }
  }

  // The height of the ground is only known by the clients, so the pickup is checked on the plan.
  take(id, i) {
    const p = this.players.get(id), k = this.pickups[i];
    if (!p || !k || p.hp <= 0 || !k.take({ ...p.pos, h: k.h })) return false;
    p.powers.add(k.id);
    return true;
  }
  use(id, power) {
    const p = this.players.get(id);
    if (!p || p.hp <= 0 || !Object.hasOwn(p.powers.stock, power) || !p.powers.use(power)) return false;
    if (power === 'life') p.hp = RULES.hp;
    return true;
  }

  finish() {
    const best = Math.max(...[...this.players.values()].map((p) => p.score));
    this.winners = [...this.players.values()].filter((p) => p.score === best).map(({ id, name }) => ({ id, name }));
    this.phase = 'result'; this.left = RULES.result;
  }
  restart() {
    Object.assign(this, { phase: 'play', left: RULES.time, winners: [], pickups: pickups() });
    this.events.push({ type: 'restart' });
    for (const p of this.players.values()) { p.score = 0; p.powers = new Powers(); this.spawn(p); }
  }

  update(dt) {
    for (const k of this.pickups) k.update(dt);
    for (const p of this.players.values()) {
      p.powers.update(dt); p.safe = Math.max(0, p.safe - dt);
      if (p.hp <= 0 && this.phase === 'play' && (p.wait -= dt) <= 1e-9) this.spawn(p);
    }
    if (this.phase === 'play' && this.players.size < 2) return;
    this.left = Math.max(0, this.left - dt);
    if (this.left > 0) return;
    if (this.phase === 'play') this.finish(); else this.restart();
  }
}
