// Serves the page and runs one match for everybody on the local network.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Match } from '../src/net/match.js';

const TICK = 50, ALIVE = 5000, NAME = 16, STATE = 11;
const PAGE = new URL('../dist/castillo-montjuic.html', import.meta.url);
const number = (v) => (Number.isFinite(v) ? v : 0);
const numbers = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);

export function startServer({ port, host = '0.0.0.0', page = () => readFileSync(PAGE) }) {
  const match = new Match(), sockets = new Map(); // player id -> socket
  let mines = []; // in place, for whoever joins later
  const http = createServer((req, res) => {
    if (req.url.split('?')[0] !== '/') { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }).end(page());
  });
  const wss = new WebSocketServer({ server: http, maxPayload: 2048 });
  wss.on('error', () => {}); // the same error rejects the start below
  const send = (ws, m) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); };
  const all = (m, but) => { for (const [id, ws] of sockets) if (id !== but) send(ws, m); };
  const flush = () => { for (const { type, ...e } of match.drain()) { if (type === 'restart') mines = []; all({ t: type, ...e }); } };

  function receive(ws, m) {
    const id = ws.player;
    if (!id) {
      if (m.t !== 'join' || typeof m.name !== 'string') return;
      const p = match.join(m.name.trim().slice(0, NAME) || 'Jugador', m.car);
      if (!p) { send(ws, { t: 'full' }); ws.close(); return; }
      ws.player = p.id; sockets.set(p.id, ws); send(ws, { t: 'welcome', id: p.id }); for (const mine of mines) send(ws, mine); flush();
      return;
    }
    const alive = match.players.get(id).hp > 0;
    if (m.t === 'state' && numbers(m.s, STATE)) match.move(id, m.life, m.s);
    else if (m.t === 'shot' && alive && numbers(m.p, 3) && numbers(m.d, 3)) all({ t: 'shot', p: m.p, d: m.d, by: id }, id);
    else if (m.t === 'missile' && alive && numbers(m.p, 3) && numbers(m.d, 3) && numbers(m.to, 3)) all({ t: 'missile', p: m.p, d: m.d, to: m.to, target: number(m.target), by: id }, id);
    else if (m.t === 'mine' && alive && numbers(m.p, 3) && Number.isInteger(m.n)) { const mine = { t: 'mine', n: m.n, p: m.p, by: id }; mines.push(mine); all(mine, id); }
    else if (m.t === 'boom' && numbers(m.p, 3)) {
      mines = mines.filter((o) => o.by !== id || o.n !== m.n);
      // World coordinates: y up, z south.
      all({ t: 'boom', p: m.p, n: number(m.n), by: id }, id); match.blast(id, { x: m.p[0], y: -m.p[2], h: m.p[1] }, m.id);
    } else if (m.t === 'hit') match.hit(id, m.id);
    else if (m.t === 'take' && Number.isInteger(m.i)) { if (match.take(id, m.i)) send(ws, { t: 'took', power: match.pickups[m.i].id }); }
    else if (m.t === 'use' && typeof m.id === 'string') match.use(id, m.id);
    flush();
  }

  wss.on('connection', (ws) => {
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => ws.terminate());
    ws.on('message', (raw) => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m && typeof m === 'object') receive(ws, m);
    });
    ws.on('close', () => { if (ws.player) { sockets.delete(ws.player); match.leave(ws.player); mines = mines.filter((o) => o.by !== ws.player); all({ t: 'left', id: ws.player }); flush(); } });
  });

  let last = performance.now();
  const tick = setInterval(() => {
    const now = performance.now(); match.update((now - last) / 1000); last = now; flush();
    all({
      t: 'snap', phase: match.phase, left: match.left, winners: match.winners,
      gone: match.pickups.flatMap((k, i) => (k.ready ? [] : [i])),
      players: [...match.players.values()].map((p) => ({ id: p.id, name: p.name, car: p.car, color: p.color, hp: p.hp, score: p.score, safe: p.safe > 0, on: Object.keys(p.powers.left).filter((k) => p.powers.active(k)), s: p.state })),
    });
  }, TICK);
  // A connection that dropped without saying so stops answering.
  const pulse = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, ALIVE);

  return new Promise((ok, no) => {
    http.once('error', (e) => { clearInterval(tick); clearInterval(pulse); no(e); });
    http.listen(port, host, () => ok({
      match, port: http.address().port,
      close() { clearInterval(tick); clearInterval(pulse); for (const ws of wss.clients) ws.terminate(); wss.close(); return new Promise((done) => http.close(done)); },
    }));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { port } = await startServer({ port: Number(process.env.PORT) || 4400 });
  console.log(`En esta compu: http://localhost:${port}`);
  for (const list of Object.values(networkInterfaces())) for (const n of list) if (n.family === 'IPv4' && !n.internal) console.log(`En tu red:     http://${n.address}:${port}`);
}
