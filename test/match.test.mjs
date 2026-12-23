import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, RULES, blastDamage } from '../src/net/match.js';
import { SPOTS } from '../src/drive/powerups.js';

const at = (x, y = 0, h = 0) => ({ x, y, h });
// Two players 100 m apart, past their protection time.
function duel(n = 2) {
  const m = new Match(), ids = Array.from({ length: n }, (_, i) => m.join(`P${i + 1}`).id);
  ids.forEach((id, i) => { m.players.get(id).pos = at(i * 100); });
  m.update(RULES.protection); m.drain();
  return { m, ids, p: ids.map((id) => m.players.get(id)) };
}
const kill = (m, by, to) => { for (let i = 0; i < 20; i++) m.hit(by, to); };
const revive = (m) => { m.update(RULES.respawn); m.update(RULES.protection); };

test('four players fit, each with its own colour; the fifth does not', () => {
  const m = new Match(), four = ['a', 'b', 'c', 'd'].map((n) => m.join(n));
  assert.equal(new Set(four.map((p) => p.color)).size, 4);
  assert.equal(m.join('e'), null); assert.equal(m.players.size, 4);
  m.leave(four[1].id);
  assert.equal(m.join('e').color, four[1].color);
});
test('a bullet takes 5 and twenty of them destroy a car for one point', () => {
  const { m, ids: [a, b], p: [A, B] } = duel();
  m.hit(a, b); assert.equal(B.hp, 95);
  for (let i = 0; i < 18; i++) m.hit(a, b);
  assert.equal(B.hp, 5); assert.equal(A.score, 0);
  m.hit(a, b); assert.equal(B.hp, 0); assert.equal(A.score, 1);
  m.hit(a, b); assert.equal(A.score, 1);
  assert.deepEqual(m.drain().filter((e) => e.type === 'died'), [{ type: 'died', id: b, by: a }]);
});
test('a blast takes up to 50 depending on distance and never hurts its owner', () => {
  assert.equal(blastDamage(0), 50); assert.equal(blastDamage(2), 50);
  assert.equal(blastDamage(4.5), 25); assert.equal(blastDamage(7), 0); assert.equal(blastDamage(20), 0);
  const { m, ids: [a], p: [A, B] } = duel();
  A.pos = at(100); m.blast(a, at(100));
  assert.equal(B.hp, 50); assert.equal(A.hp, 100);
});
test('a destroyed car comes back after 3 s with full health and 2 s of protection', () => {
  const { m, ids: [a, b], p: [, B] } = duel();
  kill(m, a, b); m.update(2.9); assert.equal(B.hp, 0);
  m.drain(); m.update(0.2); assert.equal(B.hp, 100);
  assert.equal(m.drain().filter((e) => e.type === 'spawn' && e.id === b).length, 1);
  m.hit(a, b); assert.equal(B.hp, 100);
  m.update(2); m.hit(a, b); assert.equal(B.hp, 95);
});
test('a car comes back at the point farthest from its rivals', () => {
  const { m, ids: [a, b], p: [A] } = duel();
  A.pos = at(...RULES.spawns[0]); kill(m, a, b); m.drain(); m.update(3);
  const { spot } = m.drain().find((e) => e.type === 'spawn');
  const far = ([x, y]) => Math.hypot(x - A.pos.x, y - A.pos.y);
  assert.equal(far(spot), Math.max(...RULES.spawns.map(far)));
});
test('a car never comes back at the point where it was destroyed', () => {
  for (const spot of RULES.spawns) {
    const { m, ids: [a, b], p: [A, B] } = duel();
    B.pos = at(spot[0] + 3, spot[1]); A.pos = at(1000, 1000); kill(m, a, b); m.drain(); m.update(3);
    assert.notDeepEqual(m.drain().find((e) => e.type === 'spawn').spot, spot);
  }
});
test('when everybody leaves, the next ones get a whole match', () => {
  const { m, ids } = duel(); m.update(290); ids.forEach((id) => m.leave(id));
  m.join('c'); m.join('d'); assert.equal(m.left, RULES.time); assert.equal(m.phase, 'play');
});
test('nobody comes back on top of a pickup', () => {
  for (const [x, y] of RULES.spawns) for (const [a, b] of SPOTS) assert.ok(Math.hypot(x - a, y - b) >= 8, `${x},${y} is on ${a},${b}`);
});
test('shield stops damage, double damage doubles it and life heals fully', () => {
  const { m, ids: [a, b], p: [A, B] } = duel();
  A.powers.add('damage'); assert.equal(m.use(a, 'damage'), true);
  m.hit(a, b); assert.equal(B.hp, 90);
  B.powers.add('life'); m.use(b, 'life'); assert.equal(B.hp, 100);
  B.powers.add('shield'); m.use(b, 'shield'); m.hit(a, b); m.blast(a, at(100)); assert.equal(B.hp, 100);
  m.update(30); m.hit(a, b); assert.equal(B.hp, 95);
  assert.equal(m.use(b, 'life'), false); assert.equal(B.hp, 95);
});
test('a pickup is taken by one player only and returns after 20 s', () => {
  const { m, ids: [a, b], p: [A, B] } = duel(), k = m.pickups[0];
  assert.equal(m.take(a, 0), false); // too far
  A.pos = at(k.x, k.y); B.pos = at(k.x, k.y);
  assert.equal(m.take(a, 0), true); assert.equal(m.take(b, 0), false);
  assert.equal(A.powers.stock[k.id], 1); assert.equal(B.powers.stock[k.id], 0);
  m.update(20.1); assert.equal(m.take(b, 0), true);
  assert.equal(m.take(b, 999), false);
});
test('ten points win; the result stays and then a clean match starts', () => {
  const { m, ids: [a, b], p: [A, B] } = duel();
  for (let i = 0; i < 9; i++) { kill(m, a, b); revive(m); }
  assert.equal(m.phase, 'play'); A.powers.add('speed'); m.drain();
  kill(m, a, b);
  assert.equal(m.phase, 'result'); assert.deepEqual(m.winners, [{ id: a, name: 'P1' }]);
  m.hit(b, a); assert.equal(A.hp, 100);
  m.update(RULES.result);
  assert.equal(m.phase, 'play'); assert.equal(m.left, RULES.time);
  assert.deepEqual([A.score, B.score, A.hp, B.hp, A.powers.stock.speed], [0, 0, 100, 100, 0]);
  assert.equal(m.drain().filter((e) => e.type === 'spawn').length, 2);
});
test('after 5 minutes the one with most points wins and a tie has several winners', () => {
  const one = duel(3); kill(one.m, one.ids[2], one.ids[0]); one.m.update(300);
  assert.equal(one.m.phase, 'result'); assert.deepEqual(one.m.winners.map((w) => w.id), [one.ids[2]]);
  const tie = duel(); tie.m.update(300); assert.deepEqual(tie.m.winners.map((w) => w.id), tie.ids);
});
test('the clock waits for a second player', () => {
  const m = new Match(); m.join('a'); m.update(400);
  assert.equal(m.phase, 'play'); assert.equal(m.left, RULES.time);
});
test('a player keeps the car chosen on joining and the yellow one is the default', () => {
  const m = new Match();
  assert.equal(m.join('a', 'armored').car, 'armored'); assert.equal(m.join('d', 'gunner').car, 'gunner'); assert.equal(m.join('b').car, 'yellow'); assert.equal(m.join('c', 'constructor').car, 'yellow');
});
