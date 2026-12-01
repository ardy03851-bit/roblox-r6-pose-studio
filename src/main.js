import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { TransformControls } from '../vendor/TransformControls.js';

/* ---------- R6 rig definition (studs, Roblox default R6 proportions) ----------
   Torso 2x2x1, Arms 1x2x1, Legs 1x2x1, Head 2x1x1 (Head special mesh).
   Motor6D pivots: Neck (0,1,0) | Shoulders (+-1,0.5,0) | Hips (+-1,-1,0) in torso space.
   Character faces -Z, Right limbs are +X (same as Roblox). */
const D2R = Math.PI / 180;
const JOINTS = {
  root: { label: 'Torso / Root', pivot: [0, 3, 0] },
  neck: { label: 'Neck', pivot: [0, 1, 0], center: [0, 0.5, 0] },
  rs:   { label: 'Right Shoulder', pivot: [1, 0.5, 0],  center: [0.5, -0.5, 0],  size: [1, 2, 1] },
  ls:   { label: 'Left Shoulder',  pivot: [-1, 0.5, 0], center: [-0.5, -0.5, 0], size: [1, 2, 1] },
  rh:   { label: 'Right Hip',  pivot: [1, -1, 0],  center: [-0.5, -1, 0], size: [1, 2, 1] },
  lh:   { label: 'Left Hip',   pivot: [-1, -1, 0], center: [0.5, -1, 0],  size: [1, 2, 1] },
};
const KEYS = Object.keys(JOINTS);
const SKINS = ['#f5cd30', '#ffe0bd', '#e0ac69', '#c68642', '#8d5524', '#5a3825', '#d4d6dc'];
const DEF_COLORS = { head: '#f5cd30', torso: '#0d69ac', rs: '#f5cd30', ls: '#f5cd30', rh: '#4b974b', lh: '#4b974b' };
const partKey = k => (k === 'root' ? 'torso' : k === 'neck' ? 'head' : k);

const Z = [0, 0, 0];
const POSES = {
  'Idle':        { pos: [0, 3, 0] },
  'T-Pose':      { pos: [0, 3, 0], rs: [0, 0, 90], ls: [0, 0, -90] },
  'A-Pose':      { pos: [0, 3, 0], rs: [0, 0, 45], ls: [0, 0, -45] },
  'Walk':        { pos: [0, 3, 0], rs: [-35, 0, 0], ls: [35, 0, 0], rh: [35, 0, 0], lh: [-35, 0, 0] },
  'Run':         { pos: [0, 3.4, 0], rot: [-14, 0, 0], rs: [-70, 0, 8], ls: [70, 0, -8], rh: [65, 0, 0], lh: [-45, 0, 0] },
  'Jump':        { pos: [0, 5.5, 0], rs: [0, 0, 150], ls: [0, 0, -150], rh: [25, 0, 12], lh: [-15, 0, -12] },
  'Wave':        { pos: [0, 3, 0], rs: [0, 0, 160], ls: [0, 0, -8], neck: [0, -10, 5] },
  'Sit':         { pos: [0, 1.5, 0], rs: [25, 0, 10], ls: [25, 0, -10], rh: [90, 0, 0], lh: [90, 0, 0] },
  'Punch':       { pos: [0, 3, 0], rot: [0, 35, 0], rs: [90, 0, 0], ls: [45, 0, -25], rh: [-20, 0, 0], lh: [25, 0, 0], neck: [0, -30, 0] },
  'Point':       { pos: [0, 3, 0], rs: [90, 0, 15], neck: [0, -20, 0] },
  'Look Back':   { pos: [0, 3, 0], neck: [0, 70, 0], rot: [0, -20, 0], rs: [10, 0, 5], ls: [-10, 0, -5] },
  'Dance':       { pos: [0, 3, 0], rot: [0, 20, -6], rs: [0, 0, 150], ls: [-30, 0, -35], rh: [0, 0, 12], lh: [30, 0, -5], neck: [0, 0, 10] },
  'Superhero':   { pos: [0, 5, 0], rot: [-70, 0, 0], rs: [150, 0, 0], ls: [30, 0, -15], rh: [-10, 0, 8], lh: [-10, 0, -8], neck: [60, 0, 0] },
  'Crouch':      { pos: [0, 2.2, 0], rot: [-25, 0, 0], rs: [60, 0, 20], ls: [60, 0, -20], rh: [70, 0, 10], lh: [70, 0, -10], neck: [25, 0, 0] },
};
const ROT_ORDER = 'ZYX'; // matches CFrame.Angles composition

const $ = id => document.getElementById(id);
/* ---------- renderer / scene ---------- */
const stage = document.getElementById('stage');
const canvas = document.getElementById('c');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
catch (e) { try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true }); } catch (e2) { document.getElementById('boot').textContent = 'WebGL is not available in this browser. On iPad, update iPadOS and turn off Lockdown Mode for this site.'; throw e2; } }
renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500);
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true; orbit.dampingFactor = 0.12;
orbit.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
orbit.minDistance = 4; orbit.maxDistance = 70;
orbit.target.set(0, 3.2, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f9c, 1.35));
const sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.position.set(-8, 16, -10); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
sun.shadow.bias = -0.0005;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xbcd0ff, 0.6); fill.position.set(10, 6, 10); scene.add(fill);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.25 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(40, 40, 0x6b7280, 0x9ca3af);
grid.material.transparent = true; grid.material.opacity = 0.45; scene.add(grid);

/* ---------- build the rig ---------- */
const state = {
  gender: 'male', selected: 'root',
  colors: { ...DEF_COLORS },
};
const pivots = {};         // key -> Group (the Motor6D)
const meshes = {};         // key -> Mesh
const outlines = [];

function mat(color) { return new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0 }); }
function hull(geo) {
  const g = geo.clone(); const pos = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + n.getX(i) * 0.022, pos.getY(i) + n.getY(i) * 0.022, pos.getZ(i) + n.getZ(i) * 0.022);
  return g;
}
const hullMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });
function setOutline(mesh) {
  if (mesh.userData.hull) { mesh.remove(mesh.userData.hull); mesh.userData.hull.geometry.dispose(); }
  const h = new THREE.Mesh(hull(mesh.geometry), hullMat); h.raycast = () => { };
  h.visible = $('tOutline') ? $('tOutline').checked : true;
  mesh.add(h); mesh.userData.hull = h; if (!outlines.includes(mesh)) outlines.push(mesh);
}
// Roblox R6 parts are flat-faced blocks with a small smooth bevel (about 0.06 stud), not rounded blobs.
function axisCoords(size, r, nb, m) {
  const inner = size / 2 - r, c = [];
  for (let k = 0; k <= nb; k++) c.push(-(inner + r * (nb - k) / nb));
  for (let i = 1; i < m; i++) c.push(-inner + (2 * inner * i) / m);
  for (let k = 0; k <= nb; k++) c.push(inner + r * k / nb);
  return c;
}
function bodyGeometry(o) {
  const nb = 3, mx = 1, my = o.my || 1, mz = 1, r = o.r;
  const Nx = 2 * nb + mx, Ny = 2 * nb + my, Nz = 2 * nb + mz;
  const g = new THREE.BoxGeometry(1, 1, 1, Nx, Ny, Nz);
  const cx = axisCoords(o.w, r, nb, mx), cy = axisCoords(o.h, r, nb, my), cz = axisCoords(o.d, r, nb, mz);
  const p = g.attributes.position, nrm = g.attributes.normal;
  const ix = o.w / 2 - r, iy = o.h / 2 - r, iz = o.d / 2 - r;
  const v = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const clamp = THREE.MathUtils.clamp;
  for (let i = 0; i < p.count; i++) {
    v.set(cx[Math.round((p.getX(i) + 0.5) * Nx)], cy[Math.round((p.getY(i) + 0.5) * Ny)], cz[Math.round((p.getZ(i) + 0.5) * Nz)]);
    c.set(clamp(v.x, -ix, ix), clamp(v.y, -iy, iy), clamp(v.z, -iz, iz));
    n.copy(v).sub(c).normalize(); v.copy(c).addScaledVector(n, r);
    if (o.prof) {
      const t = (v.y + o.h / 2) / o.h, e = 0.01, [sx, sz] = o.prof(t), [sx2, sz2] = o.prof(Math.min(1, t + e)), [sx1, sz1] = o.prof(Math.max(0, t - e));
      const dx = (sx2 - sx1) / (2 * e * o.h) * v.x, dz = (sz2 - sz1) / (2 * e * o.h) * v.z;
      v.x *= sx; v.z *= sz;
      n.set(n.x / sx, n.y - n.x * dx / sx - n.z * dz / sz, n.z / sz).normalize();
    }
    p.setXYZ(i, v.x, v.y, v.z); nrm.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp3 = (pts, t) => { for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [t0, a0, b0] = pts[i - 1], [t1, a1, b1] = pts[i]; const k = sm(0, 1, (t - t0) / (t1 - t0)); return [a0 + (a1 - a0) * k, b0 + (b1 - b0) * k]; } const l = pts[pts.length - 1]; return [l[1], l[2]]; };
// Male = stock R6. Female = Roblox "Woman" style variation: same block sizes and joints, slightly slimmer waist and limbs.
const BODY = {
  male: {
    root: { w: 2, h: 2, d: 1, r: 0.06 },
    arm:  { w: 1, h: 2, d: 1, r: 0.06 },
    leg:  { w: 1, h: 2, d: 1, r: 0.06 },
  },
  female: {
    root: { w: 2, h: 2, d: 1, r: 0.07, my: 24, prof: t => lerp3([[0, 0.97, 0.98], [0.2, 1, 1], [0.5, 0.9, 0.95], [0.78, 0.97, 1], [1, 1, 0.98]], t) },
    arm:  { w: 1, h: 2, d: 1, r: 0.07, my: 8, prof: t => lerp3([[0, 0.86, 0.88], [1, 0.92, 0.92]], t), inset: 0.045 },
    leg:  { w: 1, h: 2, d: 1, r: 0.07, my: 8, prof: t => lerp3([[0, 0.9, 0.92], [1, 0.98, 0.98]], t) },
  },
};
function buildBody(g) {
  const B = BODY[g];
  const set = (k, o, inset = 0) => {
    const m = meshes[k]; m.geometry.dispose(); m.geometry = bodyGeometry(o); setOutline(m);
    const c = JOINTS[k].center || [0, 0, 0]; m.position.set(c[0] - Math.sign(c[0]) * inset, c[1], c[2]);
  };
  set('root', B.root); set('rs', B.arm, B.arm.inset || 0); set('ls', B.arm, B.arm.inset || 0);
  set('rh', B.leg); set('lh', B.leg);
  meshes.root.position.set(0, 0, 0);
  Object.entries(faces).forEach(([k, m]) => m.visible = k === g && ($('tFace')?.checked ?? true));
}

const rigRoot = new THREE.Group(); scene.add(rigRoot);
pivots.root = new THREE.Group(); pivots.root.rotation.order = ROT_ORDER; rigRoot.add(pivots.root);
pivots.root.position.set(0, 3, 0);

meshes.root = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 1), mat(state.colors.torso));
meshes.root.userData.joint = 'root'; meshes.root.castShadow = true; 
pivots.root.add(meshes.root);

for (const k of ['neck', 'rs', 'ls', 'rh', 'lh']) {
  const j = JOINTS[k];
  const p = new THREE.Group(); p.rotation.order = ROT_ORDER; p.position.set(...j.pivot);
  pivots.root.add(p); pivots[k] = p;
  if (k !== 'neck') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...j.size), mat(state.colors[k]));
    m.position.set(...j.center); m.userData.joint = k; m.castShadow = true;
    p.add(m); meshes[k] = m;
  }
}
// Head: pivot at neck, head part centre 0.5 above it. Lathe approximates Roblox Head mesh.
const headG = new THREE.Group(); headG.position.set(0, 0.5, 0); pivots.neck.add(headG);
const prof = (() => { const R = 0.6, br = 0.22, H = 0.625, pts = [[0, -H]]; const n = 8;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * i / n; pts.push([R - br + br * Math.cos(a), -H + br + br * Math.sin(a)]); }
  for (let i = 0; i <= n; i++) { const a = (Math.PI / 2) * i / n; pts.push([R - br + br * Math.cos(a), H - br + br * Math.sin(a)]); }
  pts.push([0, H]); return pts.map(([r, y]) => new THREE.Vector2(r, y)); })();
meshes.neck = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), mat(state.colors.head));
meshes.neck.userData.joint = 'neck'; meshes.neck.castShadow = true; headG.add(meshes.neck); setOutline(meshes.neck);

function faceTexture(female) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const x = c.getContext('2d'); x.translate(512, 0); x.scale(-1, 1);
  x.fillStyle = '#1a1a1a'; x.strokeStyle = '#1a1a1a'; x.lineCap = 'round';
  const eye = (cx) => { x.beginPath(); x.ellipse(cx, 215, 22, 38, 0, 0, 7); x.fill(); };
  eye(185); eye(327);
  x.fillStyle = '#fff'; [185, 327].forEach(cx => { x.beginPath(); x.arc(cx + 6, 200, 7, 0, 7); x.fill(); });
  if (female) {
    x.strokeStyle = '#1a1a1a'; x.lineWidth = 7;
    [[185, -1], [327, 1]].forEach(([cx, s]) => {
      for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(cx + s * 18, 190 - i * 2); x.lineTo(cx + s * (34 + i * 4), 168 - i * 12); x.stroke(); }
    });
  }
  x.strokeStyle = '#1a1a1a'; x.lineWidth = 14;
  x.beginPath(); x.arc(256, 270, 105, 0.25 * Math.PI, 0.75 * Math.PI); x.stroke();
  if (female) { x.strokeStyle = '#d6456f'; x.lineWidth = 9; x.beginPath(); x.arc(256, 282, 98, 0.28 * Math.PI, 0.72 * Math.PI); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const faces = {};
for (const g of ['male', 'female']) {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(0.603, 0.603, 0.8, 48, 1, true, Math.PI - 0.7, 1.4),
    new THREE.MeshStandardMaterial({ map: faceTexture(g === 'female'), transparent: true, roughness: 0.55, depthWrite: false, polygonOffsetFactor: -2, polygonOffset: true }));
  m.position.y = 0.06; m.userData.joint = 'neck'; headG.add(m); faces[g] = m;
}
/* ---------- selection helpers ---------- */
const sel = { marker: new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd400, depthTest: false })) };
sel.marker.renderOrder = 999; scene.add(sel.marker);

const tc = new TransformControls(camera, canvas);
tc.setSize(1.15); tc.setSpace('local'); tc.setMode('rotate');
const tcHelper = tc.getHelper(); scene.add(tcHelper);

/* ---------- history / pose io ---------- */
const r1 = n => Math.round(n * 10) / 10;
function getPose() {
  const p = { pos: pivots.root.position.toArray().map(r1), rot: [pivots.root.rotation.x, pivots.root.rotation.y, pivots.root.rotation.z].map(v => r1(v / D2R)) };
  for (const k of ['neck', 'rs', 'ls', 'rh', 'lh']) p[k] = [pivots[k].rotation.x, pivots[k].rotation.y, pivots[k].rotation.z].map(v => r1(v / D2R));
  return p;
}
function setPose(p) {
  const e = (g, a) => g.rotation.set((a?.[0] || 0) * D2R, (a?.[1] || 0) * D2R, (a?.[2] || 0) * D2R, ROT_ORDER);
  pivots.root.position.set(...(p.pos || [0, 3, 0])); e(pivots.root, p.rot);
  for (const k of ['neck', 'rs', 'ls', 'rh', 'lh']) e(pivots[k], p[k]);
  refreshUI();
}
let hist = [], hi = -1;
function commit() {
  const s = JSON.stringify(getPose());
  if (hist[hi] === s) return;
  hist = hist.slice(0, hi + 1); hist.push(s); hi = hist.length - 1; if (hist.length > 100) { hist.shift(); hi--; }
  updUndo(); autosave();
}
function updUndo() { $('undo').disabled = hi <= 0; $('redo').disabled = hi >= hist.length - 1; }
function undo() { if (hi > 0) { hi--; setPose(JSON.parse(hist[hi])); updUndo(); autosave(); } }
function redo() { if (hi < hist.length - 1) { hi++; setPose(JSON.parse(hist[hi])); updUndo(); autosave(); } }
function mirrorPose(p) {
  const f = a => a ? [a[0], -a[1], -a[2]] : [0, 0, 0];
  return { pos: [-p.pos[0], p.pos[1], p.pos[2]], rot: f(p.rot), neck: f(p.neck), rs: f(p.ls), ls: f(p.rs), rh: f(p.lh), lh: f(p.rh) };
}

/* ---------- UI ---------- */
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 1600); }

const jointsEl = $('joints');
KEYS.forEach(k => { const b = document.createElement('button'); b.textContent = JOINTS[k].label; b.dataset.k = k; b.onclick = () => select(k); jointsEl.appendChild(b); });

function select(k) {
  state.selected = k;
  tc.attach(pivots[k]);
  if (k !== 'root' && tc.mode === 'translate') setMode('rotate');
  for (const kk of KEYS) meshes[kk].material.emissive?.set(kk === k ? 0x22406a : 0x000000);
  [...jointsEl.children].forEach(b => b.classList.toggle('on', b.dataset.k === k));
  $('partColor').value = state.colors[partKey(k)];
  buildSliders(); placeMarker();
}
function placeMarker() { const v = new THREE.Vector3(); pivots[state.selected].getWorldPosition(v); sel.marker.position.copy(v); }
function setMode(m) {
  if (m === 'translate' && state.selected !== 'root') select('root');
  tc.setMode(m); tc.setSpace(m === 'translate' ? 'world' : 'local');
  [...$('modeSeg').children].forEach(b => b.classList.toggle('on', b.dataset.m === m));
}
$('modeSeg').onclick = e => e.target.dataset.m && setMode(e.target.dataset.m);

const slEl = $('sliders'); let slRefs = [];
function buildSliders() {
  slEl.innerHTML = '<h3>Rotation (degrees)</h3>'; slRefs = [];
  const add = (lab, min, max, step, get, set) => {
    const r = document.createElement('div'); r.className = 'sl';
    r.innerHTML = `<b>${lab}</b><input type="range" min="${min}" max="${max}" step="${step}"><output></output>`;
    const inp = r.querySelector('input'), out = r.querySelector('output');
    inp.oninput = () => { set(+inp.value); out.textContent = inp.value; placeMarker(); };
    inp.onchange = commit;
    slEl.appendChild(r); slRefs.push(() => { const v = r1(get()); inp.value = v; out.textContent = v; });
  };
  const g = pivots[state.selected];
  ['x', 'y', 'z'].forEach(a => add(a.toUpperCase(), -180, 180, 1, () => g.rotation[a] / D2R, v => { g.rotation[a] = v * D2R; }));
  if (state.selected === 'root') {
    const h = document.createElement('h3'); h.textContent = 'Position (studs)'; h.style.marginTop = '8px'; slEl.appendChild(h);
    [['x', -20, 20], ['y', -2, 16], ['z', -20, 20]].forEach(([a, mn, mx]) => add(a.toUpperCase(), mn, mx, 0.1, () => g.position[a], v => { g.position[a] = v; }));
  }
  refreshUI();
}
function refreshUI() { slRefs.forEach(f => f()); placeMarker(); }

tc.addEventListener('dragging-changed', e => { orbit.enabled = !e.value; if (!e.value) commit(); });
tc.addEventListener('objectChange', refreshUI);

// presets sheet
const presetsEl = $('presets');
Object.keys(POSES).forEach(n => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { setPose(POSES[n]); commit(); $('sheet').hidden = true; toast(n); }; presetsEl.appendChild(b); });
$('menuBtn').onclick = () => { renderSaved(); $('sheet').hidden = false; };
$('sheetClose').onclick = () => $('sheet').hidden = true;
$('sheet').onclick = e => { if (e.target.id === 'sheet') $('sheet').hidden = true; };

// saved poses
const store = { get: () => { try { return JSON.parse(localStorage.getItem('r6.saved') || '[]'); } catch { return []; } }, set: v => localStorage.setItem('r6.saved', JSON.stringify(v)) };
function renderSaved() {
  const el = $('saved'); el.innerHTML = '';
  store.get().forEach((s, i) => {
    const d = document.createElement('div'); d.className = 'sv';
    const a = document.createElement('button'); a.className = 'nm'; a.textContent = s.name; a.onclick = () => { setPose(s.pose); commit(); $('sheet').hidden = true; };
    const x = document.createElement('button'); x.textContent = '×'; x.setAttribute('aria-label', 'Delete'); x.onclick = () => { const v = store.get(); v.splice(i, 1); store.set(v); renderSaved(); };
    d.append(a, x); el.appendChild(d);
  });
  if (!el.children.length) el.innerHTML = '<span style="color:var(--mu)">No saved poses yet.</span>';
}
$('savePose').onclick = () => { const v = store.get(); v.push({ name: 'Pose ' + (v.length + 1), pose: getPose() }); store.set(v); renderSaved(); toast('Saved'); };
$('fileSave').onclick = () => download(new Blob([JSON.stringify({ r6pose: 1, gender: state.gender, pose: getPose() }, null, 1)], { type: 'application/json' }), 'r6-pose.json');
$('fileLoad').onclick = () => $('fileIn').click();
$('fileIn').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); setPose(j.pose || j); commit(); $('sheet').hidden = true; } catch { toast('Invalid file'); } e.target.value = ''; };
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

$('snap').onclick = () => {
  scene.updateMatrixWorld(true); let min = Infinity; const v = new THREE.Vector3();
  for (const k of KEYS) { const m = meshes[k], p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); if (v.y < min) min = v.y; } }
  pivots.root.position.y -= min; refreshUI(); commit();
};
$('undo').onclick = undo; $('redo').onclick = redo;
$('mirror').onclick = () => { setPose(mirrorPose(getPose())); commit(); };
$('resetJoint').onclick = () => { const g = pivots[state.selected]; g.rotation.set(0, 0, 0); if (state.selected === 'root') g.position.set(0, 3, 0); refreshUI(); commit(); };
$('resetAll').onclick = () => { setPose(POSES.Idle); commit(); };

// looks
const skinsEl = $('skins');
SKINS.forEach(c => { const i = document.createElement('i'); i.style.background = c; i.onclick = () => { ['head', 'rs', 'ls'].forEach(k => setColor(k, c)); [...skinsEl.children].forEach(x => x.classList.toggle('on', x === i)); autosave(); }; skinsEl.appendChild(i); });
function setColor(part, c) { state.colors[part] = c; const k = part === 'torso' ? 'root' : part === 'head' ? 'neck' : part; meshes[k].material.color.set(c); }
$('partColor').oninput = e => { setColor(partKey(state.selected), e.target.value); };
$('partColor').onchange = autosave;
$('allColor').onclick = () => { const c = state.colors[partKey(state.selected)]; ['head', 'torso', 'rs', 'ls', 'rh', 'lh'].forEach(k => setColor(k, c)); autosave(); };

function setGender(g) {
  state.gender = g; buildBody(g);
  Object.entries(faces).forEach(([k, m]) => m.visible = k === g && $('tFace').checked);
  [...$('genderSeg').children].forEach(b => b.classList.toggle('on', b.dataset.g === g));
  autosave();
}
$('genderSeg').onclick = e => e.target.dataset.g && setGender(e.target.dataset.g);

// scene options
$('fov').oninput = e => { camera.fov = +e.target.value; camera.updateProjectionMatrix(); $('fovO').textContent = e.target.value; };
function setBg(v) { if (v === 'transparent') { scene.background = null; stage.style.background = 'repeating-conic-gradient(#cfd2d8 0 25%,#eceef2 0 50%) 0 0/24px 24px'; } else { scene.background = new THREE.Color(v); stage.style.background = v; } }
$('bg').onchange = e => setBg(e.target.value);
$('tGrid').onchange = e => grid.visible = e.target.checked;
$('tOutline').onchange = e => outlines.forEach(m => m.userData.hull.visible = e.target.checked);
$('tShadow').onchange = e => floor.visible = e.target.checked;
$('tFace').onchange = () => setGender(state.gender);

// camera views
const VIEWS = { front: [0, 0.15, -1], back: [0, 0.15, 1], left: [-1, 0.15, 0], right: [1, 0.15, 0], three: [-0.7, 0.25, -0.75], top: [0, 1, -0.001] };
$('viewBtns').onclick = e => { const v = VIEWS[e.target.dataset.v]; if (!v) return; const d = camera.position.distanceTo(orbit.target); orbit.target.set(0, 3.2, 0); camera.position.copy(new THREE.Vector3(...v).normalize().multiplyScalar(Math.max(d, 8)).add(orbit.target)); orbit.update(); };

// export
$('exportBtn').onclick = async () => {
  const hide = [grid, tcHelper, sel.marker]; const was = hide.map(o => o.visible); hide.forEach(o => o.visible = false);
  const prevPR = renderer.getPixelRatio(); renderer.setPixelRatio(Math.min(3, Math.max(2, prevPR)));
  renderer.setSize(stage.clientWidth, stage.clientHeight, false); renderer.render(scene, camera);
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  renderer.setPixelRatio(prevPR); resize(); hide.forEach((o, i) => o.visible = was[i]);
  const file = new File([blob], 'r6-pose.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  download(blob, 'r6-pose.png'); toast('PNG saved');
};

/* ---------- picking ---------- */
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
let down = null;
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), gizmo: !!tc.axis, multi: false }; $('hint').style.opacity = 0; });
canvas.addEventListener('pointerup', e => {
  if (!down || down.gizmo || tc.dragging) { down = null; return; }
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
  if (moved > 8 || dt > 450) return;
  const r = canvas.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObjects([rigRoot], true).find(h => h.object.userData.joint && h.object.visible);
  if (hit) select(hit.object.userData.joint);
});
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); } });
['gesturestart', 'dblclick'].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));

/* ---------- persistence ---------- */
function autosave() { try { localStorage.setItem('r6.auto', JSON.stringify({ g: state.gender, c: state.colors, p: getPose() })); } catch { } }

/* ---------- loop ---------- */
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage);
renderer.setAnimationLoop(() => { orbit.update(); renderer.render(scene, camera); });

/* ---------- init ---------- */
camera.position.set(-4, 5.5, -15);
let saved = null; try { saved = JSON.parse(localStorage.getItem('r6.auto')); } catch { }
if (saved) { Object.entries(saved.c || {}).forEach(([k, v]) => setColor(k, v)); }
setBg($('bg').value); setGender(saved?.g || 'male');
setPose(saved?.p || POSES.Idle);
select('root'); resize(); commit();
$('boot').remove();
window.__r6 = { select, setPose, getPose, POSES, camera, orbit, pivots, renderer, scene };
