// Locator power: marks that show where each rival is, through walls, with an arrow at the edge when out of view.
export const EDGE = { x: 0.92, y: 0.8 };

// Screen place (-1..1, y up) of a point in camera space. tan: half the view height at distance 1.
export function markAt({ x, y, z }, tan, aspect) {
  if (z < 0) {
    const sx = x / (-z * tan * aspect), sy = y / (-z * tan);
    if (Math.abs(sx) <= EDGE.x && Math.abs(sy) <= EDGE.y) return { x: sx, y: sy, edge: false, angle: 0 };
  }
  const dx = x / aspect, dy = x || y ? y : -1;
  const k = Math.min(EDGE.x / Math.abs(dx), EDGE.y / Math.abs(dy));
  return { x: dx * k, y: dy * k, edge: true, angle: Math.atan2(dy, x) };
}

// Keeps the marks in view and, of the others, only the nearest: many arrows pile up at the edge.
export function nearestArrow(marks) {
  const near = Math.min(...marks.filter((m) => m.edge).map((m) => m.far));
  return marks.filter((m) => !m.edge || m.far === near);
}

export function createLocator(box, camera) {
  const marks = [];
  const mark = () => {
    const el = document.createElement('div'); el.className = 'mark'; el.innerHTML = '<i></i><span></span>'; box.append(el);
    return { el, arrow: el.querySelector('i'), text: el.querySelector('span') };
  };
  return {
    // items: { p: position, color }; from: position the distance is measured from; few: one arrow at most.
    update(items, from, few) {
      const tan = Math.tan((camera.fov * Math.PI) / 360);
      let list = items.map(({ p, color }) => ({ ...markAt(p.clone().applyMatrix4(camera.matrixWorldInverse), tan, camera.aspect), color, far: p.distanceTo(from) }));
      if (few) list = nearestArrow(list);
      while (marks.length < list.length) marks.push(mark());
      marks.forEach(({ el, arrow, text }, i) => {
        const m = list[i]; el.hidden = !m;
        if (!m) return;
        el.style.left = `${(m.x + 1) * 50}%`; el.style.top = `${(1 - m.y) * 50}%`;
        el.style.setProperty('--c', m.color); el.classList.toggle('edge', m.edge);
        arrow.style.transform = m.edge ? `rotate(${-m.angle}rad)` : '';
        text.textContent = `${Math.round(m.far)} m`;
      });
    },
  };
}
