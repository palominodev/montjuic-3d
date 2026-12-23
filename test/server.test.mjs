import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { startServer } from '../server/server.mjs';

const STATE = (x, y) => [x, y, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// A player that keeps every message and can wait for one.
async function player(url, name) {
  const ws = new WebSocket(url), got = [], waiting = [];
  ws.on('message', (raw) => { const m = JSON.parse(raw); got.push(m); for (const w of waiting.splice(0)) w(); });
  await new Promise((ok, no) => { ws.on('open', ok); ws.on('error', no); });
  const p = {
    ws, got, send: (m) => ws.send(JSON.stringify(m)),
    async until(what) {
      const end = Date.now() + 3000;
      for (;;) {
        const k = got.findIndex(what);
        if (k >= 0) return got.splice(0, k + 1).at(-1);
        got.length = 0;
        if (Date.now() > end) throw new Error('message not received');
        await new Promise((ok) => { waiting.push(ok); setTimeout(ok, 500).unref(); });
      }
    },
  };
  if (name) { p.send({ t: 'join', name }); const w = await p.until((m) => m.t === 'welcome'); p.id = w.id; p.life = (await p.until((m) => m.t === 'spawn' && m.id === p.id)).life; }
  return p;
}
async function game(t, names) {
  const s = await startServer({ port: 0, host: '127.0.0.1', page: () => '<p>castle</p>' });
  t.after(() => s.close());
  const url = `127.0.0.1:${s.port}`, players = [];
  for (const n of names) players.push(await player(`ws://${url}`, n));
  return { s, url, players };
}

test('serves the page', async (t) => {
  const { url } = await game(t, []);
  assert.equal(await (await fetch(`http://${url}/`)).text(), '<p>castle</p>');
  assert.equal((await fetch(`http://${url}/package.json`)).status, 404);
});
test('the fifth player is told the match is full', async (t) => {
  const { url, players } = await game(t, ['a', 'b', 'c', 'd']);
  const five = await player(`ws://${url}`); five.send({ t: 'join', name: 'e' });
  await five.until((m) => m.t === 'full');
  await players[0].until((m) => m.t === 'snap' && m.players.length === 4);
});
test('position, shots, missiles and mines reach the others, not their author', async (t) => {
  const { players: [a, b] } = await game(t, ['Ana', 'Beto']);
  a.send({ t: 'state', life: a.life, s: STATE(12, 34) });
  const seen = await b.until((m) => m.t === 'snap' && m.players.find((p) => p.id === a.id)?.s?.[0] === 12);
  assert.equal(seen.players.find((p) => p.id === a.id).name, 'Ana');
  a.got.length = 0;
  for (const m of [{ t: 'shot', p: [1, 2, 3], d: [0, 0, 1] }, { t: 'missile', p: [1, 2, 3], d: [0, 0, 1], to: [4, 5, 6], target: b.id }, { t: 'mine', n: 1, p: [1, 2, 3] }]) {
    a.send(m); assert.deepEqual(await b.until((g) => g.t === m.t), { ...m, by: a.id });
  }
  assert.equal(a.got.some((m) => ['shot', 'missile', 'mine'].includes(m.t)), false);
});
test('whoever leaves disappears and the match goes on', async (t) => {
  const { players: [a, b, c] } = await game(t, ['a', 'b', 'c']);
  b.ws.close();
  assert.deepEqual(await a.until((m) => m.t === 'left'), { t: 'left', id: b.id });
  assert.deepEqual((await a.until((m) => m.t === 'snap')).players.map((p) => p.id), [a.id, c.id]);
});
test('a taken pickup is gone for everybody and only its taker gets the power', async (t) => {
  const { s, players: [a, b] } = await game(t, ['a', 'b']), k = s.match.pickups[3];
  a.send({ t: 'state', life: a.life, s: STATE(k.x, k.y) }); a.send({ t: 'take', i: 3 });
  assert.deepEqual(await a.until((m) => m.t === 'took'), { t: 'took', power: k.id });
  assert.deepEqual((await b.until((m) => m.t === 'snap' && m.gone.length)).gone, [3]);
  assert.equal(b.got.some((m) => m.t === 'took'), false);
});
test('whoever joins late gets the mines still in place', async (t) => {
  const { url, players: [a, b] } = await game(t, ['a', 'b']);
  for (const n of [1, 2]) a.send({ t: 'mine', n, p: [n, 0, 0] });
  b.send({ t: 'mine', n: 1, p: [9, 0, 0] }); await a.until((m) => m.t === 'mine');
  a.send({ t: 'boom', n: 1, p: [1, 0, 0] }); await b.until((m) => m.t === 'boom'); b.ws.close(); await a.until((m) => m.t === 'left');
  const c = await player(`ws://${url}`), seen = []; c.ws.on('message', (raw) => seen.push(JSON.parse(raw)));
  c.send({ t: 'join', name: 'c' }); await c.until((m) => m.t === 'snap' && m.players.length === 2);
  assert.deepEqual(seen.filter((m) => m.t === 'mine'), [{ t: 'mine', n: 2, p: [2, 0, 0], by: a.id }]);
});
test('a busy port is reported instead of stopping the process', async (t) => {
  const { s } = await game(t, []);
  await assert.rejects(startServer({ port: s.port, host: '127.0.0.1' }), { code: 'EADDRINUSE' });
});
test('a position sent before coming back does not count after it', async (t) => {
  const { s, players: [a] } = await game(t, ['a']);
  s.match.spawn(s.match.players.get(a.id));
  a.send({ t: 'state', life: a.life, s: STATE(999, 999) }); a.send({ t: 'state', life: a.life + 1, s: STATE(7, 7) });
  const { players } = await a.until((m) => m.t === 'snap' && m.players[0].s);
  assert.equal(players[0].s[0], 7);
});
test('broken messages change nothing and do not stop the match', async (t) => {
  const { s, players: [a, b] } = await game(t, ['a', '  <b>a very long name indeed</b> ']);
  assert.equal(s.match.players.get(b.id).name.length <= 16, true);
  const before = { ...s.match.players.get(a.id).pos };
  a.ws.send('not json'); a.ws.send('null');
  for (const m of [{ t: 'state', life: a.life, s: [1, 2] }, { t: 'state', life: a.life, s: Array(11).fill('x') }, { t: 'shot', p: 'x' }, { t: 'boom' }, { t: 'use', id: 'constructor' }, { t: 'take', i: 'length' }, { t: 'missile', p: [0, 0, 0], d: [1, 0, 0], to: [1, 0, 0], target: { valueOf: 1, toString: 1 } }, { t: 'boom', p: [900, 0, 900], n: { valueOf: 1, toString: 1 } }, { t: 'join', name: 'again' }, { t: 'nope' }]) a.send(m);
  a.send({ t: 'shot', p: [0, 0, 0], d: [1, 0, 0] });
  await b.until((m) => m.t === 'shot');
  assert.deepEqual(s.match.players.get(a.id).pos, before); assert.equal(s.match.players.size, 2);
});
test('everybody is told which car each player chose', async (t) => {
  const { url, players: [a] } = await game(t, ['a']), b = await player(`ws://${url}`);
  b.send({ t: 'join', name: 'b', car: 'armored' });
  const { players } = await a.until((m) => m.t === 'snap' && m.players.length === 2);
  assert.deepEqual(players.map((p) => p.car), ['yellow', 'armored']);
});
