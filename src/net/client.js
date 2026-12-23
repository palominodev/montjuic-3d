// Connection of one player to the match server that served the page.
export function connect(name, car, { onWelcome, onFull, onLost }) {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  const net = { on: null, send: (m) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); }, close() { ws.onclose = null; ws.close(); } };
  ws.onopen = () => net.send({ t: 'join', name, car });
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.t === 'full') { net.close(); onFull(); } else if (m.t === 'welcome') onWelcome(net, m.id); else net.on?.(m);
  };
  ws.onclose = onLost;
}
