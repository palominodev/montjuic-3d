// Multiplayer screen: health, table, clock, names over the cars and notices.
import { RULES } from './match.js';

const $ = (id) => document.getElementById(id);
const make = (tag, text, color) => { const el = document.createElement(tag); if (text !== undefined) el.textContent = text; if (color) el.style.setProperty('--c', color); return el; };

export function createBoard() {
  const names = new Map();
  let shown = '';
  return {
    show(on) { document.body.classList.toggle('online', on); if (!on) { for (const el of names.values()) el.remove(); names.clear(); } },
    // snap: last message from the server; killer: name of who destroyed this player, while waiting.
    update(snap, me, killer) {
      const mine = snap.players.find((p) => p.id === me);
      if (!mine) return;
      $('lifeBar').style.width = `${(mine.hp / RULES.hp) * 100}%`; $('lifeText').textContent = `${Math.ceil(mine.hp)} / ${RULES.hp}`;
      const alone = snap.players.length < 2, s = Math.ceil(snap.left);
      $('clock').textContent = alone ? 'Esperando rivales…' : snap.phase === 'result' ? 'Fin de la partida' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      const list = [...snap.players].sort((a, b) => b.score - a.score), key = JSON.stringify(list.map((p) => [p.id, p.name, p.score, p.color]));
      if (key !== shown) {
        shown = key;
        $('table').replaceChildren(...list.map((p) => { const row = make('li', undefined, p.color); row.classList.toggle('me', p.id === me); row.append(make('span', p.name), make('b', p.score)); return row; }));
      }
      let text = '';
      if (snap.phase === 'result') {
        const who = snap.players.filter((p) => snap.winners.includes(p.id));
        text = `${who.length > 1 ? `Empate: ${who.map((p) => p.name).join(' y ')}` : who[0]?.id === me ? '¡Ganaste!' : `Ganó ${who[0]?.name ?? ''}`} · Otra partida en ${s} s`;
      } else if (mine.hp <= 0) text = `Te destruyó ${killer}. Volvés en un momento.`;
      else if (mine.safe) text = 'Protegido';
      $('news').textContent = text; $('news').hidden = !text;
    },
    // place: { x, y } in screen fractions, or null when the name is not to be seen.
    name(id, text, color, place) {
      let el = names.get(id);
      if (!el) { el = make('div', text, color); el.className = 'name'; $('names').append(el); names.set(id, el); }
      el.hidden = !place;
      if (place) { el.style.left = `${place.x * 100}%`; el.style.top = `${place.y * 100}%`; }
    },
    forget(id) { names.get(id)?.remove(); names.delete(id); },
  };
}
