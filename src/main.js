import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import site from '../data/site.json';
import armoredPicture from './car/armored.webp';
import gunnerPicture from './car/gunner.webp';
import { CARS } from './car/kinds.js';
import yellowPicture from './car/yellow.webp';
import { bounds, buildCastle, ground, inCastle } from './castle.js';
import labels from './labels.js';
import { brickTexture, groundTexture, slabTexture, tileTexture } from './paint.js';
import { toWorld } from './geometry.js';
import { buildField } from './drive/field.js';
import { createDrive } from './drive/mode.js';
import { connect } from './net/client.js';

const $ = (id) => document.getElementById(id);
const rand = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(1751);

const touch = matchMedia('(pointer: coarse)').matches; // a phone: finger controls and lighter graphics
document.body.classList.toggle('touch', touch);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.25 : 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // only the hour slider moves the sun
$('view').append(renderer.domElement);
const tags = new CSS2DRenderer();
tags.domElement.className = 'tags';
$('view').append(tags.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 1, 6000);
const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: true, maxPolarAngle: 1.53, minDistance: 12, maxDistance: 1500, autoRotateSpeed: 0.5 });

const steps = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
steps.minFilter = steps.magFilter = THREE.NearestFilter;
steps.needsUpdate = true;
const toon = (o) => new THREE.MeshToonMaterial({ gradientMap: steps, ...(typeof o === 'string' ? { color: o } : { map: o }) });

function sky(top, bottom) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 512;
  const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 512);
  k.addColorStop(0, top); k.addColorStop(1, bottom); g.fillStyle = k; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const hemi = new THREE.HemisphereLight('#e4ecff', '#c9a98a', 1.3);
const sun = new THREE.DirectionalLight('#fff', 3);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(touch ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -330, right: 330, top: 300, bottom: -300, near: 10, far: 1600 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.35;
sun.target.position.set(-90, 180, 50);
scene.add(hemi, sun, sun.target);

function setHour(hour) {
  // Barcelona, equinox: rises east, culminates 48.6° high in the south.
  const a = ((hour - 13) * 15 * Math.PI) / 180, lat = (41.36 * Math.PI) / 180;
  const east = -Math.sin(a), south = Math.cos(a) * Math.sin(lat), up = Math.max(0.04, Math.cos(a) * Math.cos(lat));
  sun.position.copy(sun.target.position).add(new THREE.Vector3(east, up, south).normalize().multiplyScalar(800));
  const warm = 1 - Math.min(1, up / 0.45);
  sun.color.set('#fff3e0').lerp(new THREE.Color('#ff9a55'), warm);
  sun.intensity = 2.5 - warm * 0.5;
  hemi.intensity = 1.35 - warm * 0.4;
  renderer.shadowMap.needsUpdate = true;
  scene.background?.dispose?.();
  const mixc = (d, w) => `#${new THREE.Color(d).lerp(new THREE.Color(w), warm).getHexString()}`;
  scene.background = sky(mixc('#6fc3df', '#6d6bb0'), mixc('#fdf1d8', '#ffc39a'));
  $('hourText').textContent = `${Math.floor(hour)}:${hour % 1 ? '30' : '00'}`;
}

function trees() {
  const spots = site.trees.filter(([x, y]) => !inCastle(x, y) && !(x > 60 && x < 125 && Math.abs(y - 49 - (x - 60) * 0.58) < 13));
  const crown = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute('uv').deleteAttribute('normal')).scale(1, 0.8, 1);
  crown.computeVertexNormals();
  const tops = new THREE.InstancedMesh(crown, toon('#fff'), spots.length);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.3, 1, 5).translate(0, 0.5, 0), toon('#8a5a3c'), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const greens = ['#4f9d69', '#3f8a5f', '#6bb06a', '#2f7a5b'].map((c) => new THREE.Color(c));
  const list = spots.map(([x, y], i) => {
    const size = 2.4 + rand() * 1.6, tall = 2.6 + rand() * 2.6, z = ground(x, y);
    q.setFromAxisAngle(up, rand() * 6.28);
    tops.setMatrixAt(i, m.compose(toWorld(x, y, z + tall + size * 0.4), q, new THREE.Vector3(size, size, size)));
    trunks.setMatrixAt(i, m.compose(toWorld(x, y, z - 0.3), q, new THREE.Vector3(1, tall + 0.6, 1)));
    tops.setColorAt(i, greens[Math.floor(rand() * greens.length)]);
    return { x, y, h: z, size, tall, q: q.clone() };
  });
  for (const t of [tops, trunks]) { t.castShadow = t.receiveShadow = true; scene.add(t); }
  return { list, tops, trunks };
}

let flight = null;
function fly(position, target) { flight = { t: 0, p0: camera.position.clone(), q0: controls.target.clone(), p1: position, q1: target }; }
const HOME = [toWorld(235, 175, 330), toWorld(-60, 5, 172)];

function select(l) {
  document.querySelectorAll('[data-n]').forEach((e) => e.classList.toggle('on', !!l && e.dataset.n === String(l.n)));
  $('info').hidden = !l;
  if (!l) return;
  $('infoTitle').textContent = `${l.n}. ${l.name}`;
  $('infoText').textContent = l.text;
  controls.autoRotate = false; $('spin').checked = false;
  const [x, y, h] = l.at, [dx, dy, dh] = l.from;
  fly(toWorld(x + dx, y + dy, h + dh), toWorld(x, y, h - 2));
}

function resize() {
  const { clientWidth: w, clientHeight: h } = $('view');
  renderer.setSize(w, h); tags.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

function start() {
  const uv = (p) => [(p[0] - bounds.w) / (bounds.e - bounds.w), (p[1] - bounds.s) / (bounds.n - bounds.s)];
  const { builder, land, flag } = buildCastle(uv);
  const painted = toon(groundTexture());
  const mats = {
    ground: painted, dark: toon('#3a2f45'), earth: toon('#c98f62'), hedge: toon('#3f8f5a'), metal: toon('#4a4f63'), gun: toon('#56788a'),
    wood: toon('#9a6440'), tile: toon(tileTexture()),
    stone: toon(brickTexture('#e9b87c', '#d79a5d', '#f3cb95')), trim: toon('#fbeacb'),
    plaster: toon(brickTexture('#f4d3a0', '#e2b77d', '#fbe2b8')), paving: toon(slabTexture()),
  };
  const terrain = new THREE.Mesh(land, painted);
  terrain.castShadow = terrain.receiveShadow = true;
  const parts = builder.meshes(mats);
  scene.add(terrain, ...parts);
  const ink = new THREE.LineBasicMaterial({ color: '#6b4636', transparent: true, opacity: 0.55 });
  for (const m of parts) if (['stone', 'trim', 'plaster', 'tile', 'wood'].includes(m.name)) scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 35), ink));
  const forest = trees();

  for (const l of labels) {
    const pin = document.createElement('button');
    Object.assign(pin, { className: 'pin', textContent: l.n, title: l.name, onclick: () => select(l) });
    pin.dataset.n = l.n;
    const o = new CSS2DObject(pin);
    o.position.copy(l.n === 8 ? flag : toWorld(l.at[0], l.at[1], l.at[2] + 4));
    scene.add(o);
    const b = document.createElement('button');
    b.dataset.n = l.n; b.onclick = () => select(l);
    b.innerHTML = `<b>${l.n}</b>${l.name}`;
    $('list').append(b);
  }
  $('hour').oninput = (e) => setHour(+e.target.value);
  $('spin').onchange = (e) => { controls.autoRotate = e.target.checked; };
  $('pins').onchange = (e) => { tags.domElement.hidden = !e.target.checked; };
  $('home').onclick = () => { select(null); fly(...HOME); };
  $('top').onclick = () => { select(null); fly(toWorld(-95, -52, 760), toWorld(-95, -50, 180)); };
  $('save').onclick = () => {
    const a = document.createElement('a');
    a.download = 'castillo-montjuic.png'; a.href = renderer.domElement.toDataURL('image/png'); a.click();
  };
  let drive = null;
  $('pic-yellow').src = yellowPicture; $('pic-armored').src = armoredPicture; $('pic-gunner').src = gunnerPicture;
  const chosen = () => document.querySelector('[name=car]:checked').value;
  // Builds the cars that are missing and then calls go, which starts driving.
  const prepare = (cars, go) => {
    if (drive?.active) return;
    $('drive').disabled = $('enter').disabled = true; $('drive').textContent = 'Preparando el carro…';
    // Let the button repaint before the car is built, which blocks the page the first time.
    setTimeout(() => {
      try {
        drive ??= createDrive({ scene, camera, sun, renderer, controls, toon, forest, touch, field: buildField(bounds, builder, land), onExit: () => { tags.domElement.hidden = !$('pins').checked; } });
        window.montjuic.drive = drive; drive.load(cars); go();
      } finally { $('drive').disabled = $('enter').disabled = false; $('drive').textContent = 'Conducir'; }
    }, 30);
  };
  // Full screen, without the bars of the browser. An iPhone only allows it from the home screen.
  const canFill = document.fullscreenEnabled;
  const fill = () => document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); // refused: the game goes on with the bars
  $('full').onclick = $('fullKey').onclick = (e) => {
    e.currentTarget.blur(); // or the space bar would press it again while driving
    if (!canFill) $('fullText').hidden = !$('fullText').hidden; else if (document.fullscreenElement) document.exitFullscreen(); else fill();
  };
  $('full').hidden = !canFill && !(touch && !navigator.standalone); $('fullKey').hidden = !canFill;
  document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; $('full').textContent = on ? 'Salir de pantalla completa' : 'Pantalla completa'; $('fullKey').classList.toggle('on', on); });
  const autofill = () => { if (touch && canFill && !document.fullscreenElement) fill(); }; // at the tap itself: later the browser refuses
  const enter = (car, ...match) => { select(null); flight = null; tags.domElement.hidden = true; document.activeElement?.blur(); drive.enter(car, ...match); };
  $('drive').onclick = () => { autofill(); const car = chosen(); prepare([car], () => enter(car)); };
  // The file opened with a double click has no server to play on.
  $('multi').hidden = !location.protocol.startsWith('http');
  $('multi').onclick = () => { $('join').hidden = !$('join').hidden; if (!$('join').hidden) $('name').focus(); };
  const say = (text) => { $('joinText').textContent = text; };
  $('join').onsubmit = (e) => {
    e.preventDefault(); say(''); autofill();
    const car = chosen();
    // Both cars: a rival may bring the other one.
    prepare(CARS.map((c) => c.id), () => {
      let playing = false;
      connect($('name').value, car, {
        onWelcome(net, id) { if (drive.active) { net.close(); return; } playing = true; enter(car, net, id); },
        onFull: () => say('Partida llena. Probá de nuevo cuando salga alguien.'),
        onLost() { say(playing ? 'Se cortó la conexión con la partida.' : 'No se pudo entrar a la partida.'); if (playing && drive.active) drive.exit(); },
      });
    });
  };
  controls.addEventListener('start', () => { flight = null; });

  setHour(+$('hour').value);
  camera.position.copy(HOME[0]); controls.target.copy(HOME[1]);
  addEventListener('resize', resize); resize();
  const clock = new THREE.Timer();
  renderer.setAnimationLoop(() => {
    clock.update();
    if (drive?.active) { drive.update(clock.getDelta()); renderer.render(scene, camera); return; }
    if (flight) {
      flight.t = Math.min(1, flight.t + clock.getDelta() / 1.6);
      const k = flight.t * flight.t * (3 - 2 * flight.t);
      camera.position.lerpVectors(flight.p0, flight.p1, k);
      controls.target.lerpVectors(flight.q0, flight.q1, k);
      if (flight.t === 1) flight = null;
    }
    controls.update();
    renderer.render(scene, camera); tags.render(scene, camera);
  });
  $('loading').remove();
  window.montjuic = { camera, controls, renderer, scene, setHour, toWorld };
}
// Let the loading message paint before the build blocks the page.
setTimeout(() => {
  try { start(); } catch (e) { $('loading').textContent = `No se pudo cargar el modelo: ${e.message}`; throw e; }
}, 30);
