// Power-up rules: what is stored, what is running and for how long.
export const DURATION = 30, RESPAWN = 20;
export const MINE = { count: 3, fuse: 1, reach: 7, car: 4 };
const TAKE = { side: 3, up: 4 };

// In key order, 1 to 9 and 0. Each lasts DURATION unless it has its own time. Icons are strokes on a 24 x 24 grid.
export const POWERS = [
  { id: 'shield', name: 'Escudo', color: '#4db8ff', icon: 'M12 2l8 3v7c0 5-3.5 8-8 10-4.5-2-8-5-8-10V5z' },
  { id: 'load', name: 'Doble carga', color: '#ffb21a', icon: 'M5 21V10a3 5 0 0 1 6 0v11zM5 17h6M13 21V10a3 5 0 0 1 6 0v11zM13 17h6' },
  { id: 'reload', name: 'Recarga rápida', color: '#36d6c3', icon: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5' },
  { id: 'damage', name: 'Doble daño', color: '#ff5a3c', icon: 'M12 2l2.4 6L20 5l-2.2 5.6L22 14l-5.6.6L16 21l-4-4.4L8 21l-.4-6.4L2 14l4.2-3.4L4 5l5.6 3z' },
  { id: 'ghost', name: 'Invisibilidad', color: '#b9a5ff', icon: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM4 3l16 18' },
  { id: 'speed', name: 'Velocidad', color: '#ffe14a', icon: 'M13 2L4 14h7l-1 8 9-12h-7z' },
  { id: 'mines', name: '3 minas', color: '#ff8fb0', icon: 'M12 7a5 5 0 1 0 .01 0zM12 7V3M12 17v4M7 12H3M17 12h4M8.5 8.5L5.6 5.6M15.5 8.5l2.9-2.9M8.5 15.5l-2.9 2.9M15.5 15.5l2.9 2.9' },
  { id: 'life', name: 'Vida', color: '#5be37a', icon: 'M12 21C5 15 2 12 2 8a5 5 0 0 1 10-1.5A5 5 0 0 1 22 8c0 4-3 7-10 13z' },
  { id: 'aim', name: 'Mira automática', color: '#ff6ad5', icon: 'M12 5a7 7 0 1 0 .01 0zM12 1v6M12 17v6M1 12h6M17 12h6' },
  { id: 'locator', name: 'Localizador', color: '#a8ff4d', time: 60, icon: 'M12 22C7 16 5 13 5 9a7 7 0 0 1 14 0c0 4-2 7-7 13zM12 6.5a2.5 2.5 0 1 0 .01 0z' },
];
export const lasts = (id) => POWERS.find((p) => p.id === id).time ?? DURATION;
// Two of each power, in key order; the first ten are around the start.
export const SPOTS = [[91, 49], [85, 57], [103, 49], [109, 41], [103, 33], [97, 57], [113, 51], [81, 69], [119, 41], [115, 33],
  [62, 74], [94, -14], [5, 2], [-22, 52], [-52, -60], [-128, 0], [-207, -90], [-210, 112], [-87, 58], [150, 120]];
const zeros = () => Object.fromEntries(POWERS.map(({ id }) => [id, 0]));

export class Powers {
  constructor() { Object.assign(this, { stock: zeros(), left: zeros(), mines: 0 }); }

  add(id) { this.stock[id]++; }
  active(id) { return this.left[id] > 0; }

  use(id) {
    if (!this.stock[id]) return false;
    this.stock[id]--; this.left[id] = lasts(id);
    if (id === 'mines') this.mines = MINE.count;
    return true;
  }

  dropMine() {
    if (!this.mines) return false;
    if (--this.mines === 0) this.left.mines = 0;
    return true;
  }

  update(dt) {
    for (const id in this.left) this.left[id] = Math.max(0, this.left[id] - dt);
    if (!this.left.mines) this.mines = 0;
  }
}

export class Pickup {
  constructor(id, x, y, h) { Object.assign(this, { id, x, y, h, wait: 0 }); }

  get ready() { return this.wait === 0; }
  take(car) {
    if (!this.ready || Math.hypot(car.x - this.x, car.y - this.y) > TAKE.side || Math.abs(car.h - this.h) > TAKE.up) return false;
    this.wait = RESPAWN;
    return true;
  }
  update(dt) { this.wait = Math.max(0, this.wait - dt); }
}

// distances: from the mine to every standing target. A rival car has to come closer, or the blast would barely touch it.
export const mineTriggered = (age, distances, reach = MINE.reach) => age >= MINE.fuse && distances.some((d) => d < reach);
