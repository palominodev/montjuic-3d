// One multiplayer session seen from this player: rival cars and messages to and from the server.
import * as THREE from 'three';
import { copyCar } from '../car/model.js';
import { poseCar } from '../car/pose.js';
import { bubble } from '../drive/bonus.js';
import { createBoard } from './board.js';
import { crossCar, sample } from './motion.js';

const SEND = 0.05, DELAY = 100; // seconds between own positions; ms the rivals are shown late, to move evenly
const MIDDLE = 0.9; // height of the centre of a car
const round = (v) => Math.round(v * 1000) / 1000;
export const pack = (v) => v.toArray().map(round);

// game: what the drive mode does when told: spawn(spot), restart(), shot(m), missile(m), mine(m), boom(m), gone(id), died(centre), took(power), sync(gone)
export function createPlay({ scene, camera, garage, clear, game }) {
  const board = createBoard(), rivals = new Map(), me = { center: new THREE.Vector3(), yaw: 0, hp: 0 };
  let net = null, model = null, life = 0, wait = 0, snap = null, killer = '';

  function add(p) {
    const car = copyCar(garage.get(p.car), p.color), caster = new THREE.Group(), shield = bubble('shield', 1);
    for (const { c } of car.shadows) caster.add(c);
    car.root.add(shield); scene.add(car.root, caster); car.root.visible = caster.visible = false;
    const r = { id: p.id, name: p.name, color: p.color, car, caster, shield, list: [], turned: 0, center: new THREE.Vector3(), yaw: 0, hp: 0, ghost: false, shown: null };
    rivals.set(p.id, r);
    return r;
  }
  function remove(id) {
    const r = rivals.get(id);
    if (!r) return;
    scene.remove(r.car.root, r.caster); r.car.dispose(); rivals.delete(id); board.forget(id);
  }
  const nameOf = (id) => snap?.players.find((p) => p.id === id)?.name ?? '';

  const receive = {
    snap(m) {
      snap = m; game.sync(m.gone);
      for (const p of m.players) {
        if (p.id === me.id) { me.hp = p.hp; model.paint.color.set(p.color); continue; }
        const r = rivals.get(p.id) ?? add(p);
        r.hp = p.hp; r.ghost = p.on.includes('ghost'); r.shield.visible = p.safe || p.on.includes('shield');
        if (!p.s) { r.list = []; r.shown = null; continue; }
        r.list.push({ at: performance.now(), s: p.s });
        if (r.list.length > 12) r.list.shift();
      }
    },
    spawn(m) { if (m.id === me.id) { life = m.life; me.hp = 100; game.spawn(m.spot); } },
    died(m) {
      if (m.id === me.id) { me.hp = 0; killer = nameOf(m.by); game.died(me.center); } else { const r = rivals.get(m.id); if (r) { r.hp = 0; game.died(r.center); } }
    },
    restart: () => game.restart(),
    took: (m) => game.took(m.power),
    left(m) { remove(m.id); game.gone(m.id); },
    shot: (m) => game.shot(m), missile: (m) => game.missile(m), mine: (m) => game.mine(m), boom: (m) => game.boom(m),
  };

  return {
    get on() { return !!net; },
    get alive() { return !net || me.hp > 0; },
    get list() { return [...rivals.values()].filter((r) => r.shown); },
    get seen() { return this.list.filter((r) => r.hp > 0 && !r.ghost); },
    get id() { return me.id; },
    find: (id) => (id === me.id ? me : rivals.get(id)),
    send: (m) => net?.send(m),
    // own: the car being driven, which takes the player's colour.
    start(connection, id, own) { net = connection; model = own; Object.assign(me, { id, hp: 100 }); life = wait = 0; snap = null; board.show(true); net.on = (m) => receive[m.t]?.(m); },
    stop() { net?.close(); net = null; for (const id of [...rivals.keys()]) remove(id); board.show(false); },
    // First car crossed by a segment, except the one of the player who shoots. aiming: invisible cars do not count.
    crossed(p, d, l, by = me.id, aiming = false) {
      let best = null;
      for (const t of [...this.list, me]) {
        if (t.hp <= 0 || t.id === by || (aiming && t.ghost)) continue;
        const k = crossCar(p, d, l, t);
        if (k !== null && (!best || k < best.k)) best = { t, k };
      }
      return best;
    },
    report() { net.send({ t: 'state', life, s: me.state }); wait = SEND; },
    // state: x, y, h, yaw, pitch, roll, speed, steer
    update(dt, state, aim, toSun) {
      me.center.set(state[0], state[2] + MIDDLE, -state[1]); me.yaw = state[3]; me.state = [...state, ...aim.toArray()].map(round);
      if ((wait -= dt) <= 0 && me.hp > 0) this.report();
      for (const r of rivals.values()) {
        const there = r.list.length > 0 && r.hp > 0;
        if (there) {
          const [x, y, h, yaw, pitch, roll, speed, steer, ...at] = sample(r.list, performance.now() - DELAY);
          r.turned += speed * dt; r.yaw = yaw; r.center.set(x, h + MIDDLE, -y);
          r.shown = { x, y, h, yaw, vx: Math.cos(yaw) * speed, vy: Math.sin(yaw) * speed };
          poseCar(r.car, { x, y, h, yaw, pitch, roll, speed, steer }, r.turned, new THREE.Vector3(...at), toSun);
        }
        r.car.root.visible = r.caster.visible = there && !r.ghost;
      }
    },
    hud() {
      if (!snap) return;
      board.update(snap, me.id, killer);
      for (const r of rivals.values()) {
        const top = r.center.clone(); top.y += 1.9;
        const s = top.clone().project(camera), view = r.car.root.visible && s.z < 1 && Math.abs(s.x) < 1 && Math.abs(s.y) < 1 && clear(camera.position, top);
        board.name(r.id, r.name, r.color, view ? { x: (s.x + 1) / 2, y: (1 - s.y) / 2 } : null);
      }
    },
  };
}
