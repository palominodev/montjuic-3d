// Hand-drawn style textures, all painted in code.
import * as THREE from 'three';
import site from '../data/site.json';
import { BLOCK, COURT, MOAT, P1, P2, RAVELIN, bounds, survey } from './castle.js';

const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function texture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function tiled(metres, draw) {
  const t = texture(512, 512, draw);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / metres, 1 / metres);
  return t;
}

// Flat wall with a few loose blocks, as in an illustration.
export const brickTexture = (base, line, light) => tiled(9, (g, S) => {
  const r = random(41), rows = 8, H = S / rows;
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  g.lineWidth = 4; g.strokeStyle = line;
  for (let j = 0; j < rows; j++) for (let i = 0; i < 4; i++) {
    if (r() > 0.42) continue;
    const w = 62 + r() * 40, x = i * 128 + r() * (120 - w), y = j * H + 10;
    g.beginPath(); g.roundRect(x, y, w, H - 20, 12);
    if (r() > 0.5) { g.fillStyle = light; g.fill(); } else g.stroke();
  }
});

export const tileTexture = () => tiled(4, (g, S) => {
  g.fillStyle = '#e5734f'; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#c4553a'; g.lineWidth = 7;
  for (let j = 0; j < 4; j++) for (let i = -1; i < 5; i++) { g.beginPath(); g.arc(i * 128 + (j % 2) * 64 + 64, j * 128, 64, 0, Math.PI); g.stroke(); }
});

export const slabTexture = () => tiled(4, (g, S) => {
  g.fillStyle = '#f2dcc0'; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#d9b995'; g.lineWidth = 6;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) g.strokeRect(i * 256 + (j % 2) * 128, j * 128, 256, 128);
});

// Illustrated map of the site, in plan coordinates.
export const groundTexture = () => {
  const { w, e, s, n } = bounds, W = 4096, k = W / (e - w);
  return texture(W, Math.round((n - s) * k), (g) => {
    const r = random(1751);
    g.setTransform(k, 0, 0, -k, -w * k, n * k); // metres, north up
    g.lineJoin = g.lineCap = 'round';
    const trace = (p, close = true) => { g.beginPath(); p.forEach((v, i) => (i ? g.lineTo(...v) : g.moveTo(...v))); if (close) g.closePath(); };
    const fill = (p, c) => { trace(p); g.fillStyle = c; g.fill(); };

    // Hillside in flat bands: port, scree on steep ground, meadow elsewhere.
    for (let y = s; y < n; y += 3) for (let x = w; x < e; x += 3) {
      const h = survey(x, y), slope = Math.hypot(survey(x + 6, y) - survey(x - 6, y), survey(x, y + 6) - survey(x, y - 6)) / 12;
      g.fillStyle = h < 9 ? '#d5d3dc' : slope > 0.75 ? '#e3ab78' : slope > 0.5 ? '#c9c078' : h > 150 ? '#a5cf82' : '#93c47d';
      g.beginPath(); g.arc(x + 1.5, y + 1.5, 2.7, 0, 7); g.fill();
    }
    const tufts = (count, color, test) => {
      g.strokeStyle = color; g.lineWidth = 0.35;
      for (let i = 0; i < count; i++) {
        const x = w + r() * (e - w), y = s + r() * (n - s);
        if (!test(x, y)) continue;
        g.beginPath(); g.moveTo(x - 0.8, y + 0.9); g.lineTo(x, y); g.lineTo(x + 0.8, y + 0.9); g.stroke();
      }
    };
    tufts(9000, '#7fb06c', (x, y) => survey(x, y) > 12);

    const roads = (list, grow, color) => { g.strokeStyle = color; for (const q of list) { g.lineWidth = q.w + grow; trace(q.p, false); g.stroke(); } };
    roads(site.roads, 1.2, '#d9b98f'); roads(site.roads, 0, '#fbe9c8');

    const clip = (p, paint) => { g.save(); trace(p); g.clip(); paint(); g.restore(); };
    fill(MOAT, '#8fd08a');
    clip(MOAT, () => { // mown stripes
      g.fillStyle = '#7fc47f';
      for (let x = w; x < e; x += 12) g.fillRect(x, s, 6, n - s);
    });
    fill(P2, '#c3d68a');
    clip(P2, () => { tufts(9000, '#a0bb6c', () => true); roads(site.roads, 0.8, '#d9b98f'); roads(site.roads, 0, '#fbe9c8'); });
    fill(RAVELIN, '#a9cf7f');
    fill(P1, '#f7dfb6');
    clip(P1, () => {
      g.fillStyle = '#edcd9b';
      for (let i = 0; i < 1500; i++) { g.beginPath(); g.arc(w + r() * (e - w), s + r() * (n - s), 0.3 + r() * 0.5, 0, 7); g.fill(); }
    });
    for (const b of site.beds) {
      fill(b, '#6fbf73');
      const c = [0, 1].map((q) => b.reduce((t, v) => t + v[q], 0) / b.length);
      clip(b, () => { for (let i = 0; i < 26; i++) { g.fillStyle = ['#ff8f7a', '#ffd166', '#fff4e0'][i % 3]; g.beginPath(); g.arc(c[0] + (r() - 0.5) * 18, c[1] + (r() - 0.5) * 18, 0.45, 0, 7); g.fill(); } });
    }

    // Terrace and courtyard follow the direction of the building.
    const grid = (p, size, color, checker) => clip(p, () => {
      g.translate(...p[0]); g.rotate(Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]));
      g.strokeStyle = g.fillStyle = color; g.lineWidth = 0.18;
      for (let i = -30; i < 30; i++) for (let j = -30; j < 30; j++) {
        if (!checker) g.strokeRect(i * size, j * size, size, size);
        else if ((i + j) % 2) g.fillRect(i * size, j * size, size, size);
      }
    });
    fill(BLOCK, '#f3a683'); grid(BLOCK, 5, '#dd8463', false);
    fill(COURT, '#fff0d2'); grid(COURT, 3.5, '#f5cf9d', true);
  });
};
