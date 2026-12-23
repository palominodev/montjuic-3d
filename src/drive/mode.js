// Drive mode: input, chase camera, shooting and HUD around the car rules.
import * as THREE from 'three';
import { createGarage } from '../car/garage.js';
import { poseCar } from '../car/pose.js';
import { createPlay, pack } from '../net/play.js';
import { createBonus } from './bonus.js';
import { createEffects } from './effects.js';
import { createForest } from './forest.js';
import { createLocator } from './locator.js';
import { WHEELBASE, createCar, step } from './physics.js';
import { MINE, POWERS, Powers, mineTriggered } from './powerups.js';
import { TARGET, createTargets } from './targets.js';
import { REACH, createTouch, dragAim, softAim } from './touch.js';
import { GUN, MISSILE, Magazine } from './weapons.js';

const $ = (id) => document.getElementById(id);
const START = [97, 41.4, Math.atan2(22, -20)]; // on the road, facing the bridge
const TICK = 1 / 120, BULLET_SPEED = 240, MISSILE_SPEED = 75, BLAST = 7, RANGE = 500;
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'gun', KeyE: 'missile', KeyQ: 'jump', KeyR: 'reload', KeyF: 'mine', Escape: 'exit' };

// touch: played with the fingers, on a phone.
export function createDrive({ scene, camera, sun, renderer, controls, field, forest: trees, toon, touch, onExit }) {
  const garage = createGarage(renderer, touch), fx = createEffects(scene, toon), forest = createForest(trees), targets = createTargets(scene, toon, field);
  const caster = new THREE.Group(), toSun = new THREE.Vector3(); scene.add(caster);
  const bonus = createBonus({ scene, toon, field, caster, use: power });
  const locator = createLocator($('marks'), camera);
  const held = new Set(), pointer = new THREE.Vector2(0, 0.1), ray = new THREE.Raycaster();
  const thumb = new THREE.Vector2(); // where the finger left the crosshair, before the help to aim
  const fingers = createTouch($('touch'), { held, tap: act, drag: (dx, dy) => thumb.copy(dragAim(thumb, dx, dy, innerWidth, innerHeight)) });
  let model = null, ownPaint; // the chosen car and the colour it was built with
  let car, gun, rockets, bullets, missiles, score, barrel, pod, lag, active = false, steer, look, saved, roll, aim, dust, message, frame, powers, mines, planted;

  const play = createPlay({
    scene, camera, garage, clear: (a, b) => { const d = b.clone().sub(a), l = d.length(); return !trace(a, d.normalize(), l - 1); },
    game: {
      spawn(spot) { place(spot); }, restart() { rearm(); clearShots(); },
      took: (id) => powers.add(id), sync: (gone) => bonus.pickups.forEach(({ rule }, i) => { rule.wait = gone.includes(i) ? 1 : 0; }),
      died: (at) => fx.blast(at),
      shot(m) { const p = new THREE.Vector3(...m.p); bullets.push({ p, d: new THREE.Vector3(...m.d), l: 0, by: m.by }); fx.fire(p, { size: 0.2, life: 0.07, color: '#d9f3ff' }); },
      missile: (m) => addMissile(new THREE.Vector3(...m.p), new THREE.Vector3(...m.d), new THREE.Vector3(...m.to), play.find(m.target), m.by),
      mine: (m) => addMine(new THREE.Vector3(...m.p), m.n, m.by),
      boom(m) {
        const mine = (o) => o.by === m.by && o.n === m.n;
        for (const o of mines) if (mine(o)) scene.remove(o.mesh);
        mines = mines.filter((o) => !mine(o)); boom(new THREE.Vector3(...m.p));
      },
      gone(id) { for (const o of [...mines, ...missiles]) if (o.by === id) scene.remove(o.mesh); mines = mines.filter((o) => o.by !== id); missiles = missiles.filter((o) => o.by !== id); },
    },
  });
  const foes = () => (play.on ? play : targets);

  const plan = (p) => field.height(p.x, -p.z);
  // First solid point along a ray, or null.
  function trace(p, d, max) {
    const q = p.clone(); let l = 0;
    while (l < max) {
      const s = Math.min(max - l, Math.max(0.3, Math.min(4, (q.y - plan(q)) * 0.25)));
      q.addScaledVector(d, s); l += s;
      const h = plan(q);
      if (h === Infinity) return null;
      if (q.y <= h) {
        let a = l - s, b = l;
        for (let k = 0; k < 8; k++) { const m = (a + b) / 2; q.copy(p).addScaledVector(d, m); if (q.y <= plan(q)) b = m; else a = m; }
        return { p: q.copy(p).addScaledVector(d, a), l: a };
      }
    }
    return null;
  }
  function helpAim() {
    pointer.copy(thumb);
    const t = nearest(REACH);
    if (t) pointer.copy(softAim(thumb, t.center.clone().project(camera), camera.aspect));
    $('cross').style.left = `${(pointer.x + 1) * 50}%`; $('cross').style.top = `${(1 - pointer.y) * 50}%`;
  }
  function findAim() {
    if (touch) helpAim();
    ray.setFromCamera(pointer, camera);
    const { origin: o, direction: d } = ray.ray, from = o.clone().addScaledVector(d, 9); // skip the car itself
    const wall = trace(from, d, RANGE), hit = foes().crossed(from, d, wall?.l ?? RANGE, play.id, true);
    const locked = powers.active('aim') && !hit ? nearest() : null;
    $('cross').classList.toggle('on', !!(hit || locked)); $('lock').hidden = !locked;
    if (locked) {
      const s = locked.center.clone().project(camera);
      $('lock').style.left = `${(s.x + 1) * innerWidth / 2}px`; $('lock').style.top = `${(1 - s.y) * innerHeight / 2}px`;
      return { p: locked.center.clone(), target: locked };
    }
    return { p: hit ? hit.t.center.clone() : wall ? wall.p : from.addScaledVector(d, RANGE), target: hit?.t };
  }
  // The target on screen closest to the crosshair, within reach, with a clear line from the car.
  function nearest(reach = Infinity) {
    const from = model.turret.localToWorld(model.roofGun.clone()), near = [];
    for (const t of play.on ? play.seen : targets.list) {
      const s = t.center.clone().project(camera), off = Math.hypot((s.x - pointer.x) * camera.aspect, s.y - pointer.y);
      if (t.hp > 0 && off < reach && s.z < 1 && Math.abs(s.x) < 1 && Math.abs(s.y) < 1 && t.center.distanceTo(from) < RANGE) near.push({ t, off });
    }
    near.sort((a, b) => a.off - b.off);
    return near.find(({ t }) => { const d = t.center.clone().sub(from), l = d.length(); return !trace(from, d.normalize(), l - (play.on ? 2.5 : TARGET.radius)); })?.t;
  }
  const muzzle = (v) => model.chassis.localToWorld(v.clone());

  function knock(t, damage) {
    if (play.on) { play.send({ t: 'hit', id: t.id }); return; }
    if (!targets.damage(t, damage)) return;
    fx.blast(t.center); score += TARGET.points;
    if (targets.down === targets.list.length) { targets.reset(); message = 4; }
  }
  function shoot() {
    if (!gun.fire()) return;
    const k = barrel++ % 5, p = k === 4 ? model.turret.localToWorld(model.roofGun.clone()) : muzzle(model.guns[k]);
    const d = aim.p.clone().sub(p).normalize();
    bullets.push({ p, d, l: 0, by: play.id }); play.send({ t: 'shot', p: pack(p), d: pack(d) });
    fx.fire(p, { size: 0.2, life: 0.07, color: '#d9f3ff' });
  }
  function launch() {
    if (!rockets.fire()) return;
    const from = model.pods[pod++ % model.pods.length], p = muzzle(from);
    const d = new THREE.Vector3(Math.sign(from.x) * 0.25, 0.4, 1).transformDirection(model.chassis.matrixWorld);
    addMissile(p, d, aim.p.clone(), aim.target, play.id); play.send({ t: 'missile', p: pack(p), d: pack(d), to: pack(aim.p), target: aim.target?.id });
  }
  function addMissile(p, d, to, target, by) {
    const mesh = new THREE.Group(); mesh.add(rocketBody.clone()); scene.add(mesh);
    missiles.push({ p, d, to, target, by, age: 0, mesh });
    for (let i = 0; i < 5; i++) fx.smoke(p, { size: 0.12, life: 0.5, v: d.toArray().map((v) => -v * 3), spread: 0.12 });
  }
  const rocketBody = new THREE.Group();
  for (const [g, c] of [[new THREE.CylinderGeometry(0.09, 0.09, 0.8, 20).rotateX(Math.PI / 2), '#e8eaee'], [new THREE.ConeGeometry(0.09, 0.25, 20).rotateX(Math.PI / 2).translate(0, 0, 0.52), '#d8321f'],
    [new THREE.BoxGeometry(0.42, 0.015, 0.18).translate(0, 0, -0.32), '#4a4f63'], [new THREE.BoxGeometry(0.015, 0.42, 0.18).translate(0, 0, -0.32), '#4a4f63']]) rocketBody.add(new THREE.Mesh(g, toon(c)));

  function boom(p) {
    fx.blast(p);
    const n = field.normal(p.x, -p.z), h = plan(p);
    if (Math.abs(p.y - h) < 1.5 || n[2] < 0.5) fx.mark(p, n, 2.2);
  }
  // hit: the rival a missile ran into.
  function explode(m, hit) {
    scene.remove(m.mesh);
    if (m.by !== play.id) return; // its owner says where it explodes
    boom(m.p);
    if (play.on) { play.send({ t: 'boom', p: pack(m.p), n: m.n, id: hit?.id }); return; }
    for (const t of targets.list) if (t.hp > 0 && t.center.distanceTo(m.p) < BLAST) knock(t, TARGET.hp);
  }
  function fly(dt) {
    bullets = bullets.filter((b) => {
      const l = BULLET_SPEED * dt, wall = trace(b.p, b.d, l), hit = foes().crossed(b.p, b.d, wall?.l ?? l, b.by);
      if (hit) { if (b.by === play.id) knock(hit.t, powers.active('damage') ? 2 : 1); fx.spark(b.p.clone().addScaledVector(b.d, hit.k), [-b.d.x, b.d.z, -b.d.y]); return false; }
      if (wall) { const n = field.normal(wall.p.x, -wall.p.z); fx.spark(wall.p, n); fx.mark(wall.p, n, 0.2); return false; }
      b.p.addScaledVector(b.d, l); b.l += l;
      return b.l < RANGE;
    });
    fx.tracers(bullets);
    missiles = missiles.filter((m) => {
      m.age += dt;
      const goal = m.target?.hp > 0 ? m.target.center : m.to, want = goal.clone().sub(m.p), far = want.length();
      if (m.age > 0.18) m.d.lerp(want.normalize(), 1 - Math.exp(-(4 + m.age * 7) * dt)).normalize();
      const l = MISSILE_SPEED * Math.min(1, 0.35 + m.age) * dt, wall = trace(m.p, m.d, l), hit = foes().crossed(m.p, m.d, wall?.l ?? l, m.by);
      if (hit || wall || far < l + 0.4 || m.age > 9) { if (wall) m.p.copy(wall.p); explode(m, hit?.t); return false; }
      m.p.addScaledVector(m.d, l);
      m.mesh.position.copy(m.p); m.mesh.lookAt(m.p.clone().add(m.d));
      const tail = m.p.clone().addScaledVector(m.d, -0.6);
      fx.fire(tail, { size: 0.16, life: 0.1 }); fx.smoke(tail, { size: 0.13, life: 0.7, spread: 0.06 });
      return true;
    });
  }

  function power(id) {
    if (!play.alive || !powers.use(id)) return;
    play.send({ t: 'use', id });
    const { color } = POWERS.find((p) => p.id === id), at = new THREE.Vector3(car.x, car.h + 0.8, -car.y);
    for (let i = 0; i < 16; i++) fx.fire(at, { size: 0.14, life: 0.6, color, spread: 1.6, v: [0, 5, 0] });
  }
  // Brings weapons and car look in line with the running powers.
  function applyPowers() {
    const load = powers.active('load') ? 2 : 1, rate = powers.active('reload') ? 2 : 1;
    gun.resize(GUN.size * load); rockets.resize(MISSILE.size * load); gun.rate = rockets.rate = rate;
    bonus.dress(powers);
  }
  function dropMine() {
    if (!play.alive || !powers.dropMine()) return;
    const p = new THREE.Vector3(car.x - Math.cos(car.yaw) * 3.4, 0, -(car.y - Math.sin(car.yaw) * 3.4));
    if (plan(p) > car.h + 1.5) p.set(car.x, 0, -car.y); // a wall right behind
    p.y = plan(p);
    addMine(p, ++planted, play.id); play.send({ t: 'mine', n: planted, p: pack(p) });
  }
  function addMine(p, n, by) { const mesh = bonus.mine(); mesh.position.copy(p); mines.push({ p, n, by, mesh, age: 0 }); }
  function watchMines(dt) {
    mines = mines.filter((m) => {
      m.age += dt;
      if (m.by !== play.id || !mineTriggered(m.age, foes().list.filter((t) => t.hp > 0).map((t) => t.center.distanceTo(m.p)), play.on ? MINE.car : MINE.reach)) return true;
      explode(m); return false;
    });
  }

  function pose(dt) {
    look.h += (car.h - look.h) * (1 - Math.exp(-(car.grounded ? 24 : 60) * dt));
    look.pitch += (car.pitch - look.pitch) * (1 - Math.exp(-12 * dt)); look.roll += (car.roll - look.roll) * (1 - Math.exp(-12 * dt));
    // Body leans under braking and in corners.
    const push = (car.speed - look.speed) / Math.max(dt, 1e-3); look.speed = car.speed;
    look.dive += (THREE.MathUtils.clamp(push * 0.0016, -0.035, 0.03) - look.dive) * (1 - Math.exp(-7 * dt));
    look.lean += (THREE.MathUtils.clamp(steer * car.speed * 0.0022, -0.05, 0.05) - look.lean) * (1 - Math.exp(-6 * dt));
    model.chassis.rotation.set(-look.dive, 0, look.lean);
    roll += car.speed * dt;
    model.tail.emissiveIntensity = held.has('down') || fingers.state.throttle < 0 ? 2.2 : 0.6;
    toSun.copy(sun.position).sub(sun.target.position).setLength(0.95);
    poseCar(model, { x: car.x, y: car.y, h: look.h, yaw: car.yaw, pitch: look.pitch, roll: look.roll, speed: car.speed, steer }, roll, aim.p, toSun);
  }
  function chase(dt, snap) {
    const f = new THREE.Vector3(Math.cos(car.yaw), 0, -Math.sin(car.yaw)), k = snap ? 1 : 1 - Math.exp(-5 * dt);
    look.dir.lerp(f, k).normalize();
    const eye = new THREE.Vector3(car.x, look.h + 1.9, -car.y), back = look.dir.clone().multiplyScalar(-1).add(new THREE.Vector3(0, 0.27, 0)).normalize();
    const far = 8.2 + Math.abs(car.speed) * 0.05, wall = trace(eye, back, far + 0.6);
    look.far += (Math.max(3.6, Math.min(far, (wall?.l ?? far + 0.6) - 0.6)) - look.far) * (snap ? 1 : 1 - Math.exp(-(wall ? 14 : 3) * dt));
    camera.position.copy(eye).addScaledVector(back, look.far);
    camera.position.y = Math.max(camera.position.y, plan(camera.position) === Infinity ? -Infinity : Math.min(plan(camera.position) + 0.7, eye.y + 6));
    eye.y -= 0.9; camera.lookAt(eye.addScaledVector(look.dir, 5));
    camera.updateMatrixWorld();
  }
  function hud() {
    for (const [id, m] of [['gun', gun], ['rocket', rockets]]) {
      $(`${id}Bar`).style.width = `${(m.reloading ? m.progress : m.left / m.size) * 100}%`;
      $(`${id}Box`).classList.toggle('busy', m.reloading);
      $(`${id}Text`).textContent = m.reloading ? `${touch ? '' : 'Recargando '}${(m.timer / m.rate).toFixed(1)} s` : `${m.left} / ${m.size}`;
    }
    bonus.hud(powers, touch); $('mineKey').classList.toggle('none', !powers.mines);
    $('speed').textContent = Math.round(Math.abs(car.speed) * 3.6);
    $('score').textContent = score; $('down').textContent = `${targets.down} / ${targets.list.length}`;
    $('allDown').hidden = !(message > 0);
    if (play.on) play.hud();
  }

  function restart() {
    bullets = []; missiles = []; mines = []; score = barrel = pod = roll = dust = message = planted = 0; letGo();
    bonus.reset(); rearm(); targets.reset(); pointer.set(0, 0.1); thumb.copy(pointer); $('cross').style.left = '50%'; $('cross').style.top = '45%';
    place(START);
  }
  function letGo() { held.clear(); fingers.reset(); }
  function rearm() { powers = new Powers(); gun = new Magazine(GUN); rockets = new Magazine(MISSILE); applyPowers(); }
  function clearShots() { for (const m of [...missiles, ...mines]) scene.remove(m.mesh); bullets = []; missiles = []; mines = []; }
  function place(spot) {
    car = createCar(...spot, field); lag = steer = 0;
    look = { h: car.h, pitch: car.pitch, roll: car.roll, speed: 0, dive: 0, lean: 0, far: 8.2, dir: new THREE.Vector3(1, 0, 0) };
    chase(0, true); aim = findAim();
  }
  const show = (on) => { if (model) model.root.visible = on; caster.visible = bonus.root.visible = on; targets.root.visible = on && !play.on; fx.show(on); document.body.classList.toggle('driving', on); };

  function wear(next) {
    if (model) scene.remove(model.root);
    model = next; ownPaint = model.paint.color.getHex(); scene.add(model.root);
    caster.clear(); for (const { c } of model.shadows) caster.add(c);
    bonus.wear(model);
  }
  // kind: id of the chosen car. net, id: connection and player number in a multiplayer match.
  function enter(kind, net, id) {
    wear(garage.get(kind));
    saved = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov };
    camera.fov = 58; camera.updateProjectionMatrix(); controls.enabled = false;
    if (net) play.start(net, id, model);
    restart(); show(true); active = true;
  }
  function exit() {
    active = false; letGo(); clearShots(); play.stop(); model.paint.color.set(ownPaint);
    fx.clear(); forest.reset(); show(false);
    camera.position.copy(saved.p); camera.quaternion.copy(saved.q); camera.fov = saved.fov; camera.updateProjectionMatrix();
    controls.enabled = true; renderer.shadowMap.needsUpdate = true; onExit();
  }

  function act(k) { if (k === 'mine') dropMine(); else { gun.reload(); rockets.reload(); } }
  addEventListener('keydown', (e) => {
    const k = KEYS[e.code], slot = /^(?:Digit|Numpad)([0-9])$/.exec(e.code)?.[1];
    if (!active || !(k || slot) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (slot || k === 'mine') { if (!e.repeat) slot ? power(POWERS[(+slot + 9) % 10].id) : act(k); return; }
    if (k === 'exit') exit(); else if (k === 'reload') act(k); else held.add(k);
  });
  addEventListener('keyup', (e) => held.delete(KEYS[e.code]));
  addEventListener('blur', letGo);
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { if (active) held.add(e.button === 2 ? 'click2' : 'click'); });
  addEventListener('pointerup', (e) => held.delete(e.button === 2 ? 'click2' : 'click'));
  el.addEventListener('contextmenu', (e) => { if (active) e.preventDefault(); });
  addEventListener('pointermove', (e) => {
    if (!active || touch) return;
    pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    $('cross').style.left = `${e.clientX}px`; $('cross').style.top = `${e.clientY}px`;
  });
  $('leave').onclick = exit;
  show(false);

  return {
    enter, exit, play,
    // Builds cars ahead of time, so none has to be built in the middle of the game.
    load(kinds) { for (const k of kinds) garage.get(k); },
    get model() { return model; },
    get active() { return active; },
    get state() { return { powers, mines: mines.length, car, gun, rockets, score, down: targets.down, bullets: bullets.length, missiles: missiles.length }; },
    get pickups() { return bonus.pickups.map((p) => p.rule); },
    get targets() { return targets.list; },
    update(delta) {
      const dt = Math.min(delta, 0.1), on = (a) => (held.has(a) ? 1 : 0), { state } = fingers;
      steer += (THREE.MathUtils.clamp(on('left') - on('right') + state.steer, -1, 1) - steer) * (1 - Math.exp(-9 * dt));
      const input = { throttle: THREE.MathUtils.clamp(on('up') - on('down') + state.throttle, -1, 1), steer, jump: held.has('jump'), boost: powers.active('speed') ? 1.5 : 1 };
      for (lag = play.alive ? lag + dt : 0; lag >= TICK; lag -= TICK) {
        step(car, input, TICK, field);
        if (car.jumped) for (let i = 0; i < 14; i++) { const p = new THREE.Vector3(car.x, car.h + 0.3, -car.y); fx.fire(p, { spread: 1, color: '#7fd4ff', life: 0.3, v: [0, -4, 0] }); fx.smoke(p, { spread: 1.4, v: [(i % 4 - 1.5) * 3, 0.5, (i % 3 - 1) * 3] }); }
        if (car.impact > 7) for (let i = 0; i < 8; i++) fx.smoke(new THREE.Vector3(car.x, car.h + 0.2, -car.y), { spread: 1.5, color: '#d9c3a0' });
      }
      for (const c of [car, ...play.list.map((r) => r.shown)]) for (const t of forest.hit(c)) fx.smoke(new THREE.Vector3(t.x, t.h + 1.5, -t.y), { size: 0.6, color: '#5fae6b', spread: 0.5 });
      forest.update(dt);
      if (play.alive) for (const i of bonus.collect(car)) { if (play.on) { play.report(); play.send({ t: 'take', i }); } else powers.add(bonus.pickups[i].rule.id); }
      powers.update(dt); applyPowers(); bonus.update(dt);
      pose(dt); model.root.visible = play.alive; caster.visible = play.alive && !powers.active('ghost');
      if (play.on) play.update(dt, [car.x, car.y, look.h, car.yaw, look.pitch, look.roll, car.speed, steer], aim.p, toSun);
      chase(dt); forest.unveil(camera.position, car); aim = findAim();
      gun.update(dt); rockets.update(dt);
      if (play.alive && (held.has('gun') || held.has('click'))) shoot();
      if (play.alive && (held.has('missile') || held.has('click2'))) launch();
      fingers.frame(); fly(dt); watchMines(dt);
      dust += Math.abs(car.speed) * dt;
      if (car.grounded && dust > 3) {
        dust = 0; const b = WHEELBASE / 2 + 0.3, x = car.x - Math.cos(car.yaw) * b, y = car.y - Math.sin(car.yaw) * b;
        for (const s of [-0.8, 0.8]) fx.smoke(new THREE.Vector3(x - Math.sin(car.yaw) * s, car.h + 0.15, -(y + Math.cos(car.yaw) * s)), { size: 0.16, life: 0.6, color: '#e2cfad', v: [0, 0.6, 0] });
      }
      locator.update(powers.active('locator') ? (play.on ? play.seen : targets.list.filter((t) => t.hp > 0)).map((t) => ({ p: t.center, color: t.color ?? '#a8ff4d' })) : [], model.root.position, !play.on);
      targets.update(dt, camera.position); fx.update(dt); message -= dt; hud();
      if ((frame = !frame)) renderer.shadowMap.needsUpdate = true; // every other frame is enough
    },
  };
}
