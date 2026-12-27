// Props and items, built in code. Real-world metres, origin on the floor, facing +Z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------- materials ----------
const cache = new Map();
export function mat(key, o) {
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.5, ...o });
  cache.set(key, m);
  return m;
}
const M = {
  steel: () => mat('steel', { color: '#c9ced4', metalness: 1, roughness: 0.28 }),
  chrome: () => mat('chrome', { color: '#e8ecf0', metalness: 1, roughness: 0.1 }),
  brushed: () => mat('brushed', { color: '#b4bac1', metalness: 0.9, roughness: 0.42 }),
  white: () => mat('white', { color: '#f1f2ef', roughness: 0.45, clearcoat: 0.3 }),
  offwhite: () => mat('offwhite', { color: '#e4e2da', roughness: 0.6 }),
  mint: () => mat('mint', { color: '#9fcfc2', roughness: 0.5, clearcoat: 0.4 }),
  teal: () => mat('teal', { color: '#2f8f8a', roughness: 0.55 }),
  blue: () => mat('blue', { color: '#3a6fb0', roughness: 0.5, clearcoat: 0.3 }),
  navy: () => mat('navy', { color: '#25365c', roughness: 0.6 }),
  rubber: () => mat('rubber', { color: '#26272b', roughness: 0.85 }),
  darkPlastic: () => mat('darkPlastic', { color: '#33363c', roughness: 0.45, clearcoat: 0.3 }),
  grey: () => mat('grey', { color: '#8d939a', roughness: 0.55 }),
  wood: () => mat('wood', { color: '#a87b52', roughness: 0.6, clearcoat: 0.2 }),
  yellow: () => mat('yellow', { color: '#f6c428', roughness: 0.4, clearcoat: 0.4 }),
  red: () => mat('red', { color: '#d8343a', roughness: 0.4, clearcoat: 0.4 }),
  glass: () => mat('glass', { color: '#dfefff', roughness: 0.03, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false }),
  fabricBlue: () => mat('fabricBlue', { color: '#9cc0d8', roughness: 0.95, sheen: 1, sheenColor: '#ffffff' }),
  fabricWhite: () => mat('fabricWhite', { color: '#f4f4f0', roughness: 0.95, sheen: 1, sheenColor: '#ffffff' }),
  curtain: () => mat('curtain', { color: '#8fc4b8', roughness: 0.95, sheen: 1, sheenColor: '#e8fff8', side: THREE.DoubleSide }),
};

// ---------- helpers ----------
// Geometry detail (the game lowers it for performance; the gallery keeps full detail)
export const DETAIL = { seg: 3, k: 1 };
const dk = (n, min = 4) => Math.max(min, Math.round(n * DETAIL.k));
const rbox = (w, h, d, r = 0.01, m = M.white(), seg = 3) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, Math.min(seg, DETAIL.seg), Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), m);
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (rt, rb, h, m, seg = 24, open = false) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, dk(seg, 6), 1, open), m);
const sph = (r, m, s = 24) => new THREE.Mesh(new THREE.SphereGeometry(r, dk(s, 6), dk(Math.round(s * 0.75), 4)), m);
const tor = (R, r, m, arc = Math.PI * 2, s = 48) => new THREE.Mesh(new THREE.TorusGeometry(R, r, dk(12, 5), dk(s, 8), arc), m);
const tube = (pts, r, m, closed = false, seg = 64) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.1), dk(seg, 6), r, dk(10, 5), closed), m);
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
const group = (name, ...ch) => { const g = new THREE.Group(); g.name = name; ch.forEach((c) => g.add(c)); return g; };
function caster(r = 0.04) {
  const g = new THREE.Group();
  g.add(at(cyl(r, r, r * 0.7, M.rubber(), 20), 0, r, 0, 0, 0, Math.PI / 2));
  g.add(at(box(r * 0.9, r * 0.6, r * 1.2, M.steel()), 0, r * 1.9, 0));
  g.add(at(cyl(r * 0.25, r * 0.25, r * 1.2, M.steel(), 10), 0, r * 2.6, 0));
  return g;
}

// canvas texture helper (browser only)
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...o.repeat); }
  return t;
}
const texMat = (tex, o = {}) => new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.4, ...o });
function label(text, w, h, o = {}) {
  const tex = canvasTex(512, Math.round(512 * h / w), (g, W, H) => {
    g.fillStyle = o.bg ?? '#fff'; g.fillRect(0, 0, W, H);
    g.fillStyle = o.fg ?? '#111';
    g.font = `${o.weight ?? 800} ${Math.round(H * (o.size ?? 0.6))}px ${o.font ?? 'Arial, sans-serif'}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    String(text).split('\n').forEach((line, i, arr) => g.fillText(line, W / 2, H / 2 + (i - (arr.length - 1) / 2) * H * (o.size ?? 0.6) * 1.1));
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), texMat(tex, { emissive: o.glow ? '#ffffff' : '#000', emissiveMap: o.glow ? tex : null, emissiveIntensity: o.glow ?? 0 }));
}

// =====================================================================
// ITEMS
// =====================================================================
export function syringe() {
  const g = group('Anesthesia syringe');
  const barrel = cyl(0.011, 0.011, 0.1, M.glass(), 24, true);
  const liquid = cyl(0.0095, 0.0095, 0.065, mat('sedative', { color: '#5ee0ff', emissive: '#1aa8e0', emissiveIntensity: 0.9, roughness: 0.1, transparent: true, opacity: 0.85 }));
  liquid.position.y = -0.015;
  const ticks = new THREE.Group();
  for (let i = 0; i < 8; i++) ticks.add(at(box(0.006, 0.0012, 0.0006, M.darkPlastic()), 0, -0.04 + i * 0.01, 0.0112));
  const plunger = at(cyl(0.0028, 0.0028, 0.08, M.white(), 10), 0, 0.075, 0);
  const seal = at(cyl(0.0095, 0.0095, 0.006, M.rubber()), 0, 0.019, 0);
  const thumb = at(cyl(0.014, 0.014, 0.004, M.white()), 0, 0.116, 0);
  const flange = at(rbox(0.048, 0.004, 0.016, 0.002, M.white()), 0, 0.05, 0);
  const hub = at(cyl(0.004, 0.007, 0.014, mat('hubOrange', { color: '#f29a2e', roughness: 0.3, clearcoat: 1 })), 0, -0.057, 0);
  const needle = at(cyl(0.0007, 0.0007, 0.05, M.chrome(), 8), 0, -0.088, 0);
  const cap = at(cyl(0.0035, 0.002, 0.045, mat('capOrange', { color: '#ff7a1a', roughness: 0.35, transparent: true, opacity: 0.0 })), 0, -0.09, 0);
  const tag = at(label('Z-Z-Z', 0.04, 0.016, { bg: '#ffe14d', fg: '#222', size: 0.7 }), 0, -0.005, 0.0115);
  g.add(barrel, liquid, ticks, plunger, seal, thumb, flange, hub, needle, cap, tag);
  g.rotation.z = -0.6;
  g.position.y = 0.09;
  return wrap(g, 0.18);
}

export function keycard() {
  const tex = canvasTex(512, 320, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#1d5f9e'); gr.addColorStop(1, '#2f8f8a');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff'; g.font = '900 54px Arial'; g.fillText('STAFF ACCESS', 34, 80);
    g.font = '700 30px Arial'; g.fillText('ALL AREAS  •  LEVEL 3', 34, 128);
    g.fillStyle = '#f6c428'; g.fillRect(34, 170, 90, 70); // chip
    g.strokeStyle = '#b38a12'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(34, 190 + i * 18); g.lineTo(124, 190 + i * 18); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(430, 250, 120, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.font = '800 28px Arial'; g.fillText('#0047', 380, 290);
  });
  const card = new THREE.Mesh(new RoundedBoxGeometry(0.086, 0.054, 0.0016, 2, 0.0007), [M.white(), M.white(), M.white(), M.white(), texMat(tex, { clearcoat: 1 }), M.white()]);
  const clip = at(rbox(0.014, 0.012, 0.004, 0.002, M.darkPlastic()), 0, 0.03, 0);
  const coil = tube(Array.from({ length: 40 }, (_, i) => [0.004 * Math.cos(i * 1.2), 0.036 + i * 0.0012, 0.004 * Math.sin(i * 1.2)]), 0.001, mat('coilRed', { color: '#e0533c', roughness: 0.4 }), false, 160);
  const g = group('Keycard', card, clip, coil);
  g.rotation.x = -0.3;
  g.position.y = 0.05;
  return wrap(g, 0.12);
}

export function donut() {
  const dough = mat('dough', { color: '#d79b5a', roughness: 0.7, sheen: 0.5, sheenColor: '#ffd9a8' });
  const icing = mat('icing', { color: '#ff7fb6', roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const base = tor(0.035, 0.019, dough, Math.PI * 2, 48);
  base.rotation.x = Math.PI / 2;
  base.scale.z = 0.9;
  const geo = new THREE.TorusGeometry(0.035, 0.0195, 16, 64);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { // drippy icing top only
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(y, x);
    const drip = 0.004 * Math.sin(a * 9) + 0.002 * Math.sin(a * 23);
    if (z < -0.002 + drip) pos.setZ(i, -0.002 + drip);
  }
  geo.computeVertexNormals();
  const top = new THREE.Mesh(geo, icing);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.0015;
  top.scale.set(1.04, 1.04, 1);
  const sprinkles = new THREE.Group();
  const cols = ['#ffffff', '#ffe14d', '#5ad1ff', '#7bdc6b', '#ff5a5a'];
  for (let i = 0; i < 45; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.022 + Math.random() * 0.026;
    const s = at(new THREE.Mesh(new THREE.CapsuleGeometry(0.0012, 0.005, 2, 6), mat('spr' + (i % 5), { color: cols[i % 5], roughness: 0.3 })), Math.cos(a) * r, 0.0205, Math.sin(a) * r, Math.PI / 2, 0, Math.random() * 3);
    sprinkles.add(s);
  }
  const g = group('Donut', base, top, sprinkles);
  g.position.y = 0.018;
  return wrap(g, 0.12);
}

export function coffee() {
  const g = group('Coffee');
  const cup = cyl(0.04, 0.03, 0.12, mat('cupPaper', { color: '#f3ede2', roughness: 0.8 }), 32);
  cup.position.y = 0.06;
  const sleeve = cyl(0.0375, 0.033, 0.05, mat('sleeve', { color: '#8a5a32', roughness: 0.9 }), 32);
  sleeve.position.y = 0.06;
  const lid = at(cyl(0.042, 0.042, 0.012, M.white(), 32), 0, 0.124, 0);
  const lidTop = at(cyl(0.036, 0.04, 0.008, M.white(), 32), 0, 0.134, 0);
  const sip = at(rbox(0.014, 0.004, 0.008, 0.002, M.darkPlastic()), 0.022, 0.138, 0);
  const lbl = at(label('JAVA\nJOLT', 0.05, 0.035, { bg: '#8a5a32', fg: '#fff3d6', size: 0.38 }), 0, 0.06, 0.0365);
  lbl.rotation.x = -0.09;
  // steam wisps
  const steam = mat('steam', { color: '#ffffff', transparent: true, opacity: 0.25, roughness: 1, depthWrite: false });
  for (let i = 0; i < 3; i++) g.add(tube(Array.from({ length: 10 }, (_, k) => [0.012 * Math.sin(k * 0.9 + i * 2) + (i - 1) * 0.012, 0.15 + k * 0.012, 0.008 * Math.cos(k + i)]), 0.0025, steam, false, 40));
  g.add(cup, sleeve, lid, lidTop, sip, lbl);
  return wrap(g, 0.24);
}

export function bedpan() {
  const pts = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(0.03 + 0.13 * Math.sin(t * Math.PI / 2), 0.065 * t * t)); }
  const lathe = new THREE.LatheGeometry(pts, 48);
  lathe.scale(1, 1, 1.3);
  const pan = new THREE.Mesh(lathe, mat('panSteel', { color: '#d5d9de', metalness: 1, roughness: 0.22, side: THREE.DoubleSide }));
  const rim = tor(0.16, 0.012, mat('panSteel'), Math.PI * 2, 64);
  rim.rotation.x = Math.PI / 2; rim.scale.y = 1.3; rim.position.y = 0.065;
  const handle = at(rbox(0.08, 0.02, 0.22, 0.01, mat('panSteel')), 0, 0.05, 0.27);
  // (it's empty. for now.)
  const g = group('Bedpan', pan, rim, handle);
  return wrap(g, 0.6);
}

export function pillCup() {
  const cup = cyl(0.025, 0.018, 0.035, mat('pillCup', { color: '#ffffff', roughness: 0.2, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), 24, true);
  cup.position.y = 0.0175;
  const bottom = at(cyl(0.018, 0.018, 0.001, mat('pillCup')), 0, 0.0005, 0);
  const g = group('Pill cup', cup, bottom);
  const cols = ['#ff5a5a', '#5ad1ff', '#ffe14d', '#7bdc6b', '#ffffff', '#c58bff'];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(i % 2 ? new THREE.CapsuleGeometry(0.004, 0.008, 4, 8) : new THREE.SphereGeometry(0.0055, 12, 8), mat('pill' + i, { color: cols[i], roughness: 0.25, clearcoat: 1 }));
    if (!(i % 2)) p.scale.y = 0.5;
    g.add(at(p, (Math.random() - 0.5) * 0.025, 0.006 + (i > 3 ? 0.008 : 0), (Math.random() - 0.5) * 0.025, Math.random() * 3, Math.random() * 3, 0));
  }
  return wrap(g, 0.1);
}

export function defibrillator() {
  const body = rbox(0.34, 0.12, 0.26, 0.025, mat('defibYellow', { color: '#f6c428', roughness: 0.45, clearcoat: 0.5 }));
  body.position.y = 0.06;
  const scr = canvasTex(256, 160, (g, W, H) => {
    g.fillStyle = '#071a12'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#3dff8a'; g.lineWidth = 3; g.beginPath();
    for (let x = 0; x < W; x++) { const p = (x % 64) / 64; const y = p > 0.4 && p < 0.45 ? 30 : p > 0.45 && p < 0.5 ? 120 : 80; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); g.fillStyle = '#3dff8a'; g.font = '700 26px monospace'; g.fillText('200 J', 150, 150);
  });
  const screen = at(new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.075), texMat(scr, { emissive: '#ffffff', emissiveMap: scr, emissiveIntensity: 0.8 })), -0.06, 0.1205, -0.02, -Math.PI / 2);
  const shock = at(cyl(0.025, 0.025, 0.012, M.red(), 24), 0.08, 0.124, -0.03);
  const sym = at(label('⚡', 0.03, 0.03, { bg: '#d8343a', fg: '#fff', size: 0.8 }), 0.08, 0.1305, -0.03, -Math.PI / 2);
  const g = group('Defibrillator', body, screen, shock, sym);
  for (const sx of [-1, 1]) {
    const paddle = new THREE.Group();
    paddle.add(at(rbox(0.09, 0.03, 0.14, 0.012, M.darkPlastic()), 0, 0.015, 0));
    paddle.add(at(rbox(0.04, 0.06, 0.05, 0.012, M.darkPlastic()), 0, 0.05, -0.02));
    paddle.add(at(box(0.08, 0.004, 0.12, M.brushed()), 0, 0.0, 0));
    paddle.add(at(cyl(0.008, 0.008, 0.006, M.red()), 0.0, 0.08, -0.02));
    paddle.position.set(sx * 0.12, 0.13, 0.06);
    g.add(paddle);
    g.add(tube([[sx * 0.12, 0.17, 0.04], [sx * 0.2, 0.2, -0.02], [sx * 0.19, 0.14, -0.13], [sx * 0.15, 0.08, -0.13]], 0.005, M.rubber()));
  }
  return wrap(g, 0.5);
}

export function mop() {
  const g = group('Mop & bucket');
  const handle = at(cyl(0.012, 0.012, 1.35, mat('mopHandle', { color: '#3a6fb0', roughness: 0.35, clearcoat: 0.6 }), 16), 0.0, 0.72, 0.08, 0.18, 0, 0);
  const grip = at(cyl(0.015, 0.015, 0.14, M.darkPlastic(), 16), 0.0, 1.33, 0.19, 0.18, 0, 0);
  const head = new THREE.Group();
  const strand = mat('mopStrand', { color: '#ece6d6', roughness: 0.95, sheen: 1 });
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 0.05;
    const x0 = Math.cos(a) * r * 0.6, z0 = Math.sin(a) * r * 0.6;
    const x1 = Math.cos(a) * (0.05 + Math.random() * 0.12), z1 = Math.sin(a) * (0.05 + Math.random() * 0.12);
    head.add(tube([[x0, 0.07, z0], [(x0 + x1) * 0.6, 0.03, (z0 + z1) * 0.6], [x1, 0.006, z1]], 0.006, strand, false, 8));
  }
  head.add(at(cyl(0.035, 0.03, 0.04, M.darkPlastic()), 0, 0.085, 0));
  head.position.set(0, 0, -0.04);
  // bucket with wringer
  const bucket = new THREE.Group();
  bucket.add(at(rbox(0.42, 0.32, 0.32, 0.04, M.yellow()), 0, 0.2, 0));
  bucket.add(at(box(0.38, 0.01, 0.28, mat('mopWater', { color: '#7c8c74', roughness: 0.05, transparent: true, opacity: 0.85 })), 0, 0.33, 0));
  bucket.add(at(rbox(0.2, 0.16, 0.28, 0.02, M.yellow()), 0.1, 0.42, 0));
  bucket.add(at(cyl(0.012, 0.012, 0.35, M.darkPlastic()), 0.12, 0.55, 0, 0, 0, -0.7));
  for (const [x, z] of [[-0.17, -0.12], [0.17, -0.12], [-0.17, 0.12], [0.17, 0.12]]) bucket.add(at(caster(0.025), x, 0, z));
  bucket.position.set(0.45, 0, 0);
  g.add(handle, grip, head, bucket);
  return wrap(g, 1.6);
}

export function punchClock() {
  const g = group('Timesheet clock');
  const body = rbox(0.26, 0.36, 0.14, 0.02, mat('clockBeige', { color: '#d8d1bf', roughness: 0.5, clearcoat: 0.3 }));
  body.position.y = 1.3;
  const face = canvasTex(256, 256, (c, W, H) => {
    c.fillStyle = '#fbf8ef'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill();
    c.fillStyle = '#222'; c.font = '700 28px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI * 2; c.fillText(i, 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); }
    c.lineCap = 'round'; c.strokeStyle = '#222'; c.lineWidth = 8; c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + 50 * Math.sin(5.5 / 12 * 6.28 * 1), 128 - 50 * Math.cos(5.5 / 12 * 6.28)); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 40); c.stroke();
    c.strokeStyle = '#d8343a'; c.lineWidth = 2; c.beginPath(); c.moveTo(128, 128); c.lineTo(190, 70); c.stroke();
  });
  const dial = at(new THREE.Mesh(new THREE.CircleGeometry(0.085, 48), texMat(face, { clearcoat: 1 })), 0, 1.38, 0.0705);
  const bezel = at(tor(0.088, 0.006, M.chrome()), 0, 1.38, 0.0705);
  const slot = at(box(0.12, 0.012, 0.02, M.rubber()), 0, 1.22, 0.065);
  const card = at(rbox(0.08, 0.17, 0.002, 0.004, mat('timecard', { color: '#f4e7b8', roughness: 0.9 })), 0, 1.3, 0.05);
  card.position.y = 1.15;
  const rack = at(rbox(0.3, 0.3, 0.04, 0.01, M.grey()), 0.4, 1.3, 0.0);
  for (let i = 0; i < 6; i++) rack.add(at(rbox(0.07, 0.15, 0.002, 0.003, mat('timecard')), -0.1 + (i % 3) * 0.1, i < 3 ? 0.05 : -0.08, 0.022));
  const lbl = at(label('CLOCK OUT', 0.2, 0.04, { bg: '#25365c', fg: '#fff', size: 0.6 }), 0, 1.51, 0.0705);
  g.add(body, dial, bezel, slot, card, rack, lbl);
  return wrap(g, 1.0, 1.3);
}

export function masterKey() {
  const brass = mat('brass', { color: '#c9a043', metalness: 1, roughness: 0.3 });
  const ring = tor(0.025, 0.003, M.chrome());
  const g = group('Master key', ring);
  for (let i = 0; i < 3; i++) {
    const k = new THREE.Group();
    k.add(at(tor(0.011, 0.004, i ? M.brushed() : brass), 0, -0.011, 0));
    k.add(at(box(0.006, 0.05, 0.002, i ? M.brushed() : brass), 0, -0.05, 0));
    for (let t = 0; t < 4; t++) k.add(at(box(0.005, 0.004, 0.002, i ? M.brushed() : brass), 0.005, -0.06 + t * 0.008 + (t % 2) * 0.002, 0));
    k.position.set(0, -0.025, 0);
    k.rotation.z = (i - 1) * 0.5;
    k.rotation.y = i * 0.3;
    g.add(k);
  }
  const tag = at(rbox(0.035, 0.05, 0.003, 0.006, mat('keyTag', { color: '#d8343a', roughness: 0.4 })), 0.03, -0.05, 0.004, 0, 0, 0.4);
  tag.add(at(label('MASTER', 0.03, 0.012, { bg: '#d8343a', fg: '#fff', size: 0.7 }), 0, 0, 0.0016));
  g.add(tag);
  g.rotation.x = -Math.PI / 2 + 0.2;
  g.position.y = 0.01;
  return wrap(g, 0.18);
}

// =====================================================================
// PROPS
// =====================================================================
export function hospitalBed(o = {}) {
  const g = group('Hospital bed');
  const L = 2.05, W = 0.95, top = 0.62;
  // frame + base
  g.add(at(rbox(L * 0.92, 0.08, W * 0.8, 0.02, M.grey()), 0, 0.22, 0));
  g.add(at(rbox(0.12, 0.3, 0.12, 0.02, M.grey()), 0, 0.36, 0));
  g.add(at(rbox(L - 0.05, 0.06, W - 0.05, 0.02, M.white()), 0, top - 0.06, 0));
  for (const x of [-0.85, 0.85]) for (const z of [-0.36, 0.36]) g.add(at(caster(0.055), x, 0, z));
  // mattress (head end raised)
  const mattress = new THREE.Group();
  mattress.add(at(rbox(1.25, 0.15, 0.86, 0.06, mat('mattress', { color: '#3b7fb3', roughness: 0.4, clearcoat: 0.6 })), 0.32, top + 0.04, 0));
  const back = at(rbox(0.72, 0.15, 0.86, 0.06, mat('mattress')), -0.62, top + 0.17, 0, 0, 0, -0.45);
  mattress.add(back);
  // sheet + blanket
  mattress.add(at(rbox(1.15, 0.03, 0.9, 0.012, M.fabricWhite()), 0.35, top + 0.125, 0));
  const blanket = rbox(0.95, 0.06, 0.94, 0.03, mat('blanket', { color: '#a9c8db', roughness: 1, sheen: 1, sheenColor: '#ffffff' }), 4);
  const bp = blanket.geometry.attributes.position;
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i); if (bp.getY(i) > 0) bp.setY(i, bp.getY(i) + 0.03 * Math.sin(x * 9) * Math.cos(z * 7)); }
  blanket.geometry.computeVertexNormals();
  mattress.add(at(blanket, 0.45, top + 0.15, 0));
  const pillow = rbox(0.32, 0.12, 0.62, 0.06, M.fabricWhite(), 5);
  mattress.add(at(pillow, -0.85, top + 0.42, 0, 0, 0, -0.45));
  g.add(mattress);
  // head/foot boards
  const board = (x) => {
    const b = new THREE.Group();
    b.add(at(rbox(0.06, 0.5, W, 0.025, M.white()), 0, top + 0.18, 0));
    b.add(at(rbox(0.07, 0.07, W + 0.02, 0.03, mat('boardTrim', { color: '#8aa9bd', roughness: 0.5 })), 0, top + 0.44, 0));
    b.position.x = x;
    return b;
  };
  g.add(board(-L / 2 + 0.02), board(L / 2 - 0.02));
  // side rails
  for (const z of [-W / 2 - 0.02, W / 2 + 0.02]) {
    const r = new THREE.Group();
    r.add(at(rbox(0.75, 0.04, 0.03, 0.015, M.white()), 0, top + 0.32, 0));
    r.add(at(rbox(0.75, 0.04, 0.03, 0.015, M.white()), 0, top + 0.17, 0));
    for (const x of [-0.3, 0, 0.3]) r.add(at(cyl(0.012, 0.012, 0.16, M.steel(), 10), x, top + 0.245, 0));
    r.position.set(-0.4, 0, z);
    g.add(r);
  }
  // chart on the foot board
  const chart = at(rbox(0.012, 0.3, 0.22, 0.004, M.wood()), L / 2 + 0.02, top + 0.15, 0);
  chart.add(at(box(0.002, 0.26, 0.2, mat('paper', { color: '#f7f5ef', roughness: 0.9 })), 0.007, -0.01, 0));
  g.add(chart);
  // call button on a cord
  g.add(tube([[-0.9, top + 0.2, 0.45], [-0.7, top + 0.1, 0.55], [-0.5, top + 0.2, 0.5]], 0.004, M.rubber()));
  g.add(at(rbox(0.03, 0.03, 0.08, 0.01, M.offwhite()), -0.5, top + 0.21, 0.5));
  g.add(at(cyl(0.008, 0.008, 0.01, M.red()), -0.5, top + 0.23, 0.52));
  g.rotation.y = Math.PI / 2;
  return wrap(g, 2.4);
}

export function ivStand() {
  const g = group('IV stand');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(at(cyl(0.012, 0.012, 0.32, M.chrome(), 10), Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15, 0, -a, Math.PI / 2 - 0.15));
    g.add(at(caster(0.025), Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3));
  }
  g.add(at(cyl(0.03, 0.03, 0.08, M.chrome()), 0, 0.08, 0));
  g.add(at(cyl(0.012, 0.012, 1.9, M.chrome(), 12), 0, 1.0, 0));
  g.add(at(cyl(0.016, 0.016, 0.04, M.darkPlastic()), 0, 1.2, 0));
  // hooks
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    g.add(tube([[0, 1.95, 0], [Math.cos(a) * 0.12, 1.97, Math.sin(a) * 0.12], [Math.cos(a) * 0.14, 1.93, Math.sin(a) * 0.14]], 0.004, M.chrome(), false, 16));
  }
  // IV bag
  const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 6, 16), mat('ivBag', { color: '#eaf6ff', roughness: 0.1, transparent: true, opacity: 0.5, clearcoat: 1 }));
  bag.scale.z = 0.35;
  bag.position.set(0.14, 1.78, 0);
  const fluid = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.08, 6, 16), mat('ivFluid', { color: '#d6f0ff', roughness: 0.05, transparent: true, opacity: 0.6 }));
  fluid.scale.z = 0.3;
  fluid.position.set(0.14, 1.74, 0);
  const lbl = at(label('SALINE\n0.9%', 0.06, 0.05, { bg: '#ffffff', fg: '#1d5f9e', size: 0.32 }), 0.14, 1.78, 0.022);
  const chamber = at(cyl(0.01, 0.01, 0.05, M.glass()), 0.14, 1.62, 0);
  const line = tube([[0.14, 1.6, 0], [0.16, 1.3, 0.05], [0.12, 0.9, 0.1], [0.25, 0.75, 0.2]], 0.002, mat('ivLine', { color: '#f2fbff', roughness: 0.1, transparent: true, opacity: 0.7 }));
  const pump = at(rbox(0.16, 0.2, 0.1, 0.015, M.white()), 0, 1.15, 0.06);
  const pscr = canvasTex(128, 64, (c, W, H) => { c.fillStyle = '#0b2b3a'; c.fillRect(0, 0, W, H); c.fillStyle = '#7fe0ff'; c.font = '700 22px monospace'; c.fillText('125 mL/h', 6, 40); });
  pump.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.055), texMat(pscr, { emissive: '#fff', emissiveMap: pscr, emissiveIntensity: 0.7 })), 0, 0.04, 0.051));
  g.add(bag, fluid, lbl, chamber, line, pump);
  return wrap(g, 2.2);
}

export function heartMonitor() {
  const g = group('Heart monitor');
  // rolling stand
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.add(at(cyl(0.012, 0.012, 0.28, M.darkPlastic(), 10), Math.cos(a) * 0.13, 0.06, Math.sin(a) * 0.13, 0, -a, Math.PI / 2 - 0.1)); g.add(at(caster(0.025), Math.cos(a) * 0.26, 0, Math.sin(a) * 0.26)); }
  g.add(at(cyl(0.018, 0.018, 1.1, M.brushed(), 12), 0, 0.62, 0));
  g.add(at(rbox(0.2, 0.1, 0.14, 0.02, M.grey()), 0, 0.5, 0)); // basket
  const body = at(rbox(0.42, 0.34, 0.16, 0.03, mat('monitorBody', { color: '#e8ebee', roughness: 0.4, clearcoat: 0.4 })), 0, 1.32, 0, -0.12);
  const scr = canvasTex(512, 384, (c, W, H) => {
    c.fillStyle = '#04100c'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(60,255,140,.12)'; c.lineWidth = 1; for (let x = 0; x < W; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    const trace = (y0, col, f) => { c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); for (let x = 0; x < 360; x++) { const y = y0 + f(x); x ? c.lineTo(x + 10, y) : c.moveTo(10, y); } c.stroke(); };
    trace(80, '#3dff8a', (x) => { const p = (x % 90) / 90; return p > 0.3 && p < 0.33 ? -10 : p > 0.33 && p < 0.36 ? -60 : p > 0.36 && p < 0.39 ? 25 : p > 0.55 && p < 0.65 ? -12 * Math.sin((p - 0.55) * 31) : 0; });
    trace(190, '#ffe14d', (x) => 18 * Math.sin(x / 14) + 6 * Math.sin(x / 5));
    trace(290, '#5ad1ff', (x) => 22 * Math.abs(Math.sin(x / 22)) * -1 + 10);
    c.font = '800 64px monospace'; c.fillStyle = '#3dff8a'; c.fillText('72', 395, 105);
    c.font = '700 22px monospace'; c.fillText('HR', 400, 40);
    c.fillStyle = '#ffe14d'; c.font = '800 48px monospace'; c.fillText('98', 400, 215); c.font = '700 20px monospace'; c.fillText('SpO2', 400, 160);
    c.fillStyle = '#5ad1ff'; c.font = '800 34px monospace'; c.fillText('120/80', 370, 320);
  });
  const screen = at(new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.255), texMat(scr, { emissive: '#ffffff', emissiveMap: scr, emissiveIntensity: 1.0, roughness: 0.15, clearcoat: 1 })), 0, 0.01, 0.081);
  screen.name = 'monitorScreen';
  body.add(screen);
  for (let i = 0; i < 4; i++) body.add(at(cyl(0.008, 0.008, 0.008, i === 0 ? M.red() : M.darkPlastic(), 12), 0.17, 0.1 - i * 0.04, 0.081, Math.PI / 2));
  body.add(at(rbox(0.1, 0.03, 0.08, 0.01, M.grey()), 0, 0.18, 0));
  g.add(body);
  g.add(tube([[0.15, 1.2, 0.05], [0.25, 1.0, 0.15], [0.3, 0.8, 0.3]], 0.004, mat('leadWire', { color: '#f2f2f2', roughness: 0.4 })));
  return wrap(g, 1.7);
}

export function locker(o = {}) {
  const g = group('Locker');
  const col = mat('lockerPaint', { color: o.color ?? '#5f8fa8', metalness: 0.6, roughness: 0.42, clearcoat: 0.3 });
  const H = 1.85, W = 0.42, D = 0.48;
  g.add(at(rbox(W, H, D, 0.008, col), 0, H / 2 + 0.05, 0));
  g.add(at(rbox(W - 0.01, 0.05, D - 0.02, 0.005, M.rubber()), 0, 0.025, 0));
  const door = new THREE.Group();
  door.name = 'door';
  door.add(at(rbox(W - 0.03, H - 0.06, 0.02, 0.006, col), W / 2 - 0.015, 0, 0));
  for (let i = 0; i < 6; i++) door.add(at(rbox(W - 0.14, 0.012, 0.008, 0.004, mat('vent', { color: '#2b3a44', roughness: 0.8 })), W / 2 - 0.015, 0.75 - i * 0.03, 0.011));
  for (let i = 0; i < 6; i++) door.add(at(rbox(W - 0.14, 0.012, 0.008, 0.004, mat('vent')), W / 2 - 0.015, -0.6 - i * 0.03, 0.011));
  const handle = new THREE.Group();
  handle.add(at(rbox(0.035, 0.14, 0.02, 0.008, M.chrome()), 0, 0, 0.02));
  handle.add(at(rbox(0.04, 0.05, 0.025, 0.008, M.chrome()), 0, 0, 0.012));
  handle.position.set(W - 0.07, 0.05, 0.01);
  door.add(handle);
  const lockT = at(new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.004, 8, 20, Math.PI), M.chrome()), W - 0.07, -0.04, 0.035);
  door.add(lockT, at(rbox(0.035, 0.03, 0.015, 0.005, mat('padlock', { color: '#c9a043', metalness: 1, roughness: 0.3 })), W - 0.07, -0.065, 0.035));
  const nameplate = at(label(o.label ?? '07', 0.07, 0.035, { bg: '#e8e2d0', fg: '#333', size: 0.7 }), W / 2 - 0.015, 0.58, 0.012);
  door.add(nameplate);
  door.position.set(-W / 2 + 0.015, H / 2 + 0.05, D / 2 + 0.01);
  if (o.open) door.rotation.y = -1.3;
  g.add(door);
  if (o.open) g.add(at(box(W - 0.04, H - 0.08, 0.01, mat('lockerInside', { color: '#22313a', roughness: 0.9 })), 0, H / 2 + 0.05, D / 2 - 0.02));
  return wrap(g, 2.2);
}

export function lockerBank() {
  const g = group('Lockers (hiding spot)');
  const cols = ['#5f8fa8', '#5f8fa8', '#7a9e7e', '#5f8fa8'];
  for (let i = 0; i < 4; i++) { const l = locker({ color: cols[i], label: String(i + 4).padStart(2, '0'), open: i === 2 }).children[0]; l.position.x = (i - 1.5) * 0.43; g.add(l); }
  return wrap(g, 2.4);
}

export function laundryCart() {
  const g = group('Laundry cart (hiding spot)');
  const frame = M.brushed();
  const W = 0.9, D = 0.6, H = 0.95;
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) { g.add(at(cyl(0.015, 0.015, H - 0.1, frame, 10), x, H / 2 + 0.05, z)); g.add(at(caster(0.04), x, 0, z)); }
  for (const y of [0.18, H]) {
    g.add(at(cyl(0.013, 0.013, W, frame, 10), 0, y, -D / 2, 0, 0, Math.PI / 2), at(cyl(0.013, 0.013, W, frame, 10), 0, y, D / 2, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.013, 0.013, D, frame, 10), -W / 2, y, 0, Math.PI / 2), at(cyl(0.013, 0.013, D, frame, 10), W / 2, y, 0, Math.PI / 2));
  }
  // canvas bag (sags in the middle)
  const geo = new THREE.BoxGeometry(W - 0.03, H - 0.25, D - 0.03, 12, 8, 8);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 - Math.pow(Math.abs(y) / ((H - 0.25) / 2), 2);
    const bulge = 1 + 0.06 * (1 - Math.abs(y) / ((H - 0.25) / 2));
    p.setX(i, x * bulge); p.setZ(i, z * bulge);
    if (y > (H - 0.25) / 2 - 0.001) p.setY(i, y - 0.08 * (1 - (x * x) / ((W / 2) ** 2)) * (1 - (z * z) / ((D / 2) ** 2)));
  }
  geo.computeVertexNormals();
  const bag = at(new THREE.Mesh(geo, mat('canvasBag', { color: '#4f6d8a', roughness: 1, sheen: 0.8, sheenColor: '#a8c4de' })), 0, 0.55, 0);
  g.add(bag);
  // towels/sheets spilling out
  const cols = ['#f4f4f0', '#a9c8db', '#f4f4f0', '#f2c7d8', '#f4f4f0'];
  for (let i = 0; i < 9; i++) {
    const s = rbox(0.28 + Math.random() * 0.2, 0.06, 0.2 + Math.random() * 0.15, 0.03, mat('towel' + (i % 5), { color: cols[i % 5], roughness: 1, sheen: 1 }), 3);
    g.add(at(s, (Math.random() - 0.5) * 0.5, 0.9 + Math.random() * 0.12, (Math.random() - 0.5) * 0.3, Math.random() * 0.6, Math.random() * 3, Math.random() * 0.6));
  }
  g.add(at(label('SOILED LINEN', 0.3, 0.06, { bg: '#f6c428', fg: '#222', size: 0.55 }), 0, 0.62, D / 2 + 0.03));
  return wrap(g, 1.5);
}

export function medCart() {
  const g = group('Medicine cart');
  const body = mat('cartBody', { color: '#e8ebee', roughness: 0.4, clearcoat: 0.4 });
  g.add(at(rbox(0.7, 0.85, 0.5, 0.03, body), 0, 0.55, 0));
  g.add(at(rbox(0.76, 0.04, 0.56, 0.02, mat('cartTop', { color: '#4f88b8', roughness: 0.4 })), 0, 1.0, 0));
  const cols = ['#4f88b8', '#ffd04d', '#e0533c', '#7bdc6b', '#4f88b8'];
  for (let i = 0; i < 5; i++) {
    const d = at(rbox(0.64, 0.14, 0.02, 0.01, mat('drawer' + i, { color: cols[i], roughness: 0.4, clearcoat: 0.4 })), 0, 0.88 - i * 0.16, 0.255);
    d.add(at(rbox(0.22, 0.02, 0.03, 0.008, M.chrome()), 0, 0.03, 0.02));
    g.add(d);
  }
  for (const x of [-0.3, 0.3]) for (const z of [-0.2, 0.2]) g.add(at(caster(0.045), x, 0, z));
  g.add(at(tube([[-0.38, 0.95, -0.18], [-0.45, 0.98, -0.18], [-0.45, 0.98, 0.18], [-0.38, 0.95, 0.18]], 0.012, M.chrome()), 0, 0, 0));
  // stuff on top: pill bottles, gloves box, sharps bin
  const bottle = (x, z, c) => { const b = new THREE.Group(); b.add(at(cyl(0.025, 0.025, 0.08, mat('amber', { color: '#c87a1e', roughness: 0.1, transparent: true, opacity: 0.85, clearcoat: 1 })), 0, 0.04, 0)); b.add(at(cyl(0.027, 0.027, 0.02, mat('bcap' + c, { color: c, roughness: 0.4 })), 0, 0.09, 0)); b.position.set(x, 1.02, z); return b; };
  g.add(bottle(-0.25, 0.1, '#ffffff'), bottle(-0.18, 0.15, '#e0533c'), bottle(-0.2, 0.05, '#ffffff'));
  g.add(at(rbox(0.25, 0.1, 0.13, 0.008, mat('gloveBox', { color: '#7fb2e0', roughness: 0.6 })), 0.15, 1.07, 0.1));
  g.add(at(rbox(0.13, 0.18, 0.12, 0.01, mat('sharps', { color: '#e0533c', roughness: 0.4 })), 0.22, 1.11, -0.12));
  return wrap(g, 1.4);
}

export function wheelchair() {
  const g = group('Wheelchair');
  const frame = M.chrome();
  const seat = mat('seatVinyl', { color: '#2b3a4f', roughness: 0.55, clearcoat: 0.3 });
  for (const s of [-1, 1]) {
    const wheel = new THREE.Group();
    wheel.add(tor(0.29, 0.018, M.rubber(), Math.PI * 2, 64));
    wheel.add(tor(0.27, 0.008, frame, Math.PI * 2, 64));
    wheel.add(tor(0.25, 0.006, frame, Math.PI * 2, 64)); // push rim
    wheel.add(at(cyl(0.03, 0.03, 0.05, frame), 0, 0, 0, Math.PI / 2));
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; wheel.add(at(cyl(0.0018, 0.0018, 0.27, frame, 4), Math.cos(a) * 0.135, Math.sin(a) * 0.135, 0, 0, 0, a + Math.PI / 2)); }
    wheel.position.set(s * 0.33, 0.3, -0.05);
    wheel.rotation.y = Math.PI / 2;
    g.add(wheel);
    g.add(at(caster(0.06), s * 0.24, 0, 0.36));
    g.add(tube([[s * 0.25, 0.15, 0.36], [s * 0.25, 0.5, 0.3], [s * 0.25, 0.52, -0.15], [s * 0.25, 0.95, -0.25], [s * 0.25, 1.0, -0.33]], 0.012, frame)); // frame + push handle
    g.add(at(cyl(0.016, 0.016, 0.1, M.rubber()), s * 0.25, 1.0, -0.37, Math.PI / 2 - 0.4));
    g.add(tube([[s * 0.25, 0.5, 0.3], [s * 0.22, 0.25, 0.42], [s * 0.18, 0.12, 0.45]], 0.01, frame)); // footrest hanger
    g.add(at(rbox(0.14, 0.012, 0.12, 0.004, M.darkPlastic()), s * 0.12, 0.12, 0.47));
    g.add(at(rbox(0.05, 0.03, 0.3, 0.012, M.darkPlastic()), s * 0.25, 0.72, 0.05)); // armrest
    g.add(at(cyl(0.01, 0.01, 0.2, frame, 8), s * 0.25, 0.62, 0.15));
  }
  g.add(at(rbox(0.48, 0.05, 0.44, 0.02, seat), 0, 0.53, 0.05));
  g.add(at(rbox(0.48, 0.42, 0.04, 0.02, seat), 0, 0.78, -0.2, -0.12));
  return wrap(g, 1.3);
}

export function vendingMachine() {
  const g = group('Vending machine');
  const H = 1.85, W = 0.9, D = 0.8;
  const red = mat('vendRed', { color: '#c8262d', roughness: 0.35, clearcoat: 0.6 });
  g.add(at(rbox(W, H, 0.5, 0.02, red), 0, H / 2, -D / 2 + 0.25)); // back cabinet
  g.add(at(rbox(0.06, H, D, 0.02, red), -W / 2 + 0.03, H / 2, 0)); // left side
  g.add(at(rbox(0.24, H, D, 0.02, red), W / 2 - 0.12, H / 2, 0)); // right side (panel)
  g.add(at(rbox(W, 0.14, D, 0.02, red), 0, H - 0.07, 0)); // top
  g.add(at(rbox(W, 0.32, D, 0.02, red), 0, 0.16, 0)); // bottom
  g.add(at(box(0.62, 1.4, 0.01, mat('vendBack', { color: '#1a1f25', roughness: 0.9 })), -0.1, 1.02, -D / 2 + 0.51));
  // shelves of snacks
  const snackCols = ['#ffd04d', '#3a6fb0', '#e0533c', '#7bdc6b', '#ff7fb6', '#f2f2f2'];
  for (let r = 0; r < 5; r++) {
    g.add(at(box(0.58, 0.01, 0.4, M.steel()), -0.1, 0.45 + r * 0.25, D / 2 - 0.26));
    for (let c = 0; c < 5; c++) {
      const col = snackCols[(r * 2 + c) % 6];
      for (let k = 0; k < 2; k++) {
        const isCan = r === 4;
        const s = isCan ? cyl(0.03, 0.03, 0.12, mat('can' + col, { color: col, metalness: 0.7, roughness: 0.25 })) : rbox(0.08, 0.13, 0.03, 0.01, mat('snack' + col, { color: col, roughness: 0.3, clearcoat: 1 }));
        g.add(at(s, -0.33 + c * 0.115, 0.45 + r * 0.25 + 0.075, D / 2 - 0.16 - k * 0.12, isCan ? 0 : -0.1));
      }
      // coil
      g.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.003, 6, 16), M.chrome()), -0.33 + c * 0.115, 0.48 + r * 0.25, D / 2 - 0.12, 0, 0, 0));
    }
  }
  g.add(at(box(0.62, 1.38, 0.012, M.glass()), -0.1, 1.02, D / 2 + 0.001));
  // control panel
  const panel = at(box(0.2, 1.38, 0.01, mat('vendPanel', { color: '#2a2f36', roughness: 0.5 })), 0.32, 1.02, D / 2 + 0.003);
  for (let i = 0; i < 12; i++) panel.add(at(rbox(0.035, 0.025, 0.012, 0.004, M.chrome()), -0.045 + (i % 3) * 0.045, 0.2 - Math.floor(i / 3) * 0.035, 0.008));
  const lcd = canvasTex(128, 48, (c, W2, H2) => { c.fillStyle = '#0a1a0a'; c.fillRect(0, 0, W2, H2); c.fillStyle = '#7dff6a'; c.font = '700 22px monospace'; c.fillText('INSERT $', 8, 32); });
  panel.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.05), texMat(lcd, { emissive: '#fff', emissiveMap: lcd, emissiveIntensity: 0.9 })), 0, 0.34, 0.007));
  panel.add(at(rbox(0.12, 0.05, 0.02, 0.008, M.chrome()), 0, -0.05, 0.01));
  g.add(panel);
  g.add(at(rbox(0.6, 0.18, 0.04, 0.01, mat('vendFlap', { color: '#111418', roughness: 0.6 })), -0.1, 0.18, D / 2 + 0.005));
  const sign = at(label('SNAX', 0.6, 0.16, { bg: '#c8262d', fg: '#fff5d6', size: 0.8, glow: 0.4 }), 0, 1.76, D / 2 + 0.012);
  g.add(sign);
  // inner light
  const light = new THREE.PointLight('#fff2d6', 0.8, 1.6); light.position.set(-0.1, 1.5, D / 2 - 0.12); g.add(light);
  return wrap(g, 2.2);
}

export function wetFloorSign() {
  const g = group('Wet floor sign');
  const tex = canvasTex(256, 384, (c, W, H) => {
    c.fillStyle = '#f6c428'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#111'; c.font = '900 46px Arial'; c.textAlign = 'center'; c.fillText('CAUTION', W / 2, 70);
    c.beginPath(); c.moveTo(W / 2, 100); c.lineTo(W / 2 + 80, 240); c.lineTo(W / 2 - 80, 240); c.closePath(); c.lineWidth = 12; c.stroke();
    // slipping person
    c.lineWidth = 10; c.lineCap = 'round';
    c.beginPath(); c.arc(W / 2 + 12, 140, 11, 0, 7); c.fill();
    c.beginPath(); c.moveTo(W / 2 + 6, 152); c.lineTo(W / 2 - 10, 195); c.lineTo(W / 2 + 30, 222); c.moveTo(W / 2 - 10, 195); c.lineTo(W / 2 - 40, 210); c.moveTo(W / 2, 165); c.lineTo(W / 2 + 35, 160); c.moveTo(W / 2, 165); c.lineTo(W / 2 - 28, 150); c.stroke();
    c.font = '900 40px Arial'; c.fillText('WET', W / 2, 300); c.fillText('FLOOR', W / 2, 345);
  });
  const panelMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.35, clearcoat: 0.6 });
  const plain = M.yellow();
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.62, 0.012, 2, 0.006), [plain, plain, plain, plain, panelMat, panelMat]);
    p.position.set(0, 0.31, s * 0.1);
    p.rotation.x = s * 0.17;
    if (s < 0) p.rotation.y = Math.PI;
    g.add(p);
  }
  g.add(at(rbox(0.12, 0.04, 0.05, 0.015, M.yellow()), 0, 0.64, 0));
  return wrap(g, 0.9);
}

export function swingDoor(o = {}) {
  const g = group(o.narrow ? 'Narrow door (she gets stuck!)' : 'Ward door');
  const W = o.narrow ? 0.7 : 1.1, H = 2.1;
  const frameMat = mat('doorFrame', { color: '#d8dde2', roughness: 0.5 });
  g.add(at(rbox(0.08, H + 0.08, 0.16, 0.01, frameMat), -W / 2 - 0.04, (H + 0.08) / 2, 0));
  g.add(at(rbox(0.08, H + 0.08, 0.16, 0.01, frameMat), W / 2 + 0.04, (H + 0.08) / 2, 0));
  g.add(at(rbox(W + 0.16, 0.08, 0.16, 0.01, frameMat), 0, H + 0.04, 0));
  // walls either side
  const wallMat = mat('wall', { color: '#cfe0dc', roughness: 0.85 });
  g.add(at(box(0.6, H + 0.4, 0.14, wallMat), -W / 2 - 0.38, (H + 0.4) / 2, 0), at(box(0.6, H + 0.4, 0.14, wallMat), W / 2 + 0.38, (H + 0.4) / 2, 0));
  const leaf = new THREE.Group();
  leaf.name = 'door';
  const leafMat = mat(o.narrow ? 'doorNarrow' : 'doorLeaf', { color: o.narrow ? '#c96f4a' : '#6f9fb8', roughness: 0.45, clearcoat: 0.4 });
  leaf.add(at(rbox(W - 0.02, H - 0.02, 0.045, 0.01, leafMat), W / 2, H / 2, 0));
  leaf.add(at(rbox(W * 0.36, 0.42, 0.05, 0.01, M.steel()), W / 2, 1.45, 0)); // window frame
  leaf.add(at(box(W * 0.32, 0.38, 0.052, M.glass()), W / 2, 1.45, 0));
  leaf.add(at(rbox(W - 0.06, 0.25, 0.05, 0.01, M.brushed()), W / 2, 0.15, 0)); // kick plate
  leaf.add(at(rbox(0.04, 0.3, 0.05, 0.01, M.chrome()), W - 0.1, 1.0, 0.04));
  leaf.add(at(rbox(0.22, 0.08, 0.004, 0.003, mat('pushPlate', { color: '#e0e3e6', metalness: 0.8, roughness: 0.3 })), W - 0.18, 1.15, -0.025));
  leaf.position.set(-W / 2, 0, 0);
  leaf.rotation.y = o.open ?? -0.5;
  g.add(leaf);
  const sign = at(label(o.narrow ? 'STAFF ONLY' : 'WARD A', 0.4, 0.1, { bg: o.narrow ? '#c8262d' : '#25365c', fg: '#fff', size: 0.55 }), 0, H + 0.2, 0.08);
  g.add(sign);
  return wrap(g, 2.6);
}

export function exitDoor() {
  const g = swingDoor({ open: 0 }).children[0];
  g.name = 'Staff exit';
  g.children.find((c) => c.name === 'door').children[0].material = mat('exitDoor', { color: '#3f7f52', roughness: 0.45, clearcoat: 0.4 });
  const exitSign = new THREE.Group();
  exitSign.add(at(rbox(0.44, 0.18, 0.06, 0.01, M.white()), 0, 0, 0));
  exitSign.add(at(label('EXIT ➜', 0.4, 0.14, { bg: '#0f8f3a', fg: '#ffffff', size: 0.6, glow: 1.4 }), 0, 0, 0.031));
  exitSign.position.set(0, 2.5, 0.1);
  g.add(exitSign);
  const reader = at(rbox(0.08, 0.13, 0.03, 0.01, M.darkPlastic()), 0.75, 1.2, 0.1);
  reader.add(at(cyl(0.006, 0.006, 0.006, mat('ledRed', { color: '#ff2a2a', emissive: '#ff2a2a', emissiveIntensity: 2 })), 0, 0.045, 0.016, Math.PI / 2));
  reader.add(at(label('TAP\nCARD', 0.05, 0.05, { bg: '#33363c', fg: '#fff', size: 0.3 }), 0, -0.01, 0.0155));
  g.add(reader);
  const light = new THREE.PointLight('#38ff7a', 0.5, 2); light.position.set(0, 2.4, 0.4); g.add(light);
  return wrap(g, 3.0);
}

export function nurseStation() {
  const g = group("Nurses' station");
  const front = mat('stationFront', { color: '#7aa6a0', roughness: 0.5, clearcoat: 0.3 });
  const top = mat('stationTop', { color: '#efece4', roughness: 0.35, clearcoat: 0.5 });
  // curved counter
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 1.4, Math.PI * 0.15, Math.PI * 0.85, false);
  shape.absarc(0, 0, 1.0, Math.PI * 0.85, Math.PI * 0.15, true);
  const counter = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 1.05, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, curveSegments: 48 }), front);
  counter.rotation.x = -Math.PI / 2;
  counter.position.z = 1.2;
  const topShape = new THREE.Shape();
  topShape.absarc(0, 0, 1.46, Math.PI * 0.14, Math.PI * 0.86, false);
  topShape.absarc(0, 0, 1.18, Math.PI * 0.86, Math.PI * 0.14, true);
  const ctop = new THREE.Mesh(new THREE.ExtrudeGeometry(topShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, curveSegments: 48 }), top);
  ctop.rotation.x = -Math.PI / 2;
  ctop.position.set(0, 1.08, 1.2);
  const desk = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, curveSegments: 48 }), top);
  desk.rotation.x = -Math.PI / 2;
  desk.position.set(0, 0.75, 1.2 - 0.0);
  desk.scale.set(0.93, 0.93, 1);
  g.add(counter, ctop, desk);
  // computer monitor, phone, papers, bell
  const mon = new THREE.Group();
  mon.add(at(rbox(0.5, 0.32, 0.03, 0.01, M.darkPlastic()), 0, 0.3, 0));
  const scr = canvasTex(256, 160, (c, W, H) => { c.fillStyle = '#103a5e'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff'; c.font = '700 16px Arial'; ['WARD A — NIGHT', 'Bed 1  Kid', 'Bed 2  Grandpa', 'Bed 3  Bob', 'Bed 4  IV Lady', 'ICU   Frank'].forEach((t, i) => c.fillText(t, 12, 24 + i * 22)); });
  mon.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.28), texMat(scr, { emissive: '#fff', emissiveMap: scr, emissiveIntensity: 0.8 })), 0, 0.3, 0.016));
  mon.add(at(cyl(0.02, 0.02, 0.15, M.darkPlastic()), 0, 0.08, -0.02), at(rbox(0.2, 0.015, 0.14, 0.005, M.darkPlastic()), 0, 0.01, -0.02));
  mon.position.set(-0.2, 0.78, 0.0);
  mon.rotation.y = 0.15;
  g.add(mon);
  g.add(at(rbox(0.42, 0.02, 0.14, 0.006, M.darkPlastic()), -0.2, 0.79, 0.2)); // keyboard
  const bell = new THREE.Group();
  bell.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.chrome()), 0, 0.01, 0));
  bell.add(at(cyl(0.045, 0.045, 0.012, M.darkPlastic()), 0, 0.006, 0), at(cyl(0.006, 0.006, 0.02, M.chrome()), 0, 0.055, 0));
  bell.position.set(0.3, 1.12, 0.05);
  g.add(bell);
  g.add(at(rbox(0.21, 0.004, 0.29, 0.002, mat('paper', { color: '#f7f5ef', roughness: 0.9 })), 0.35, 0.775, 0.15, 0, 0.3, 0));
  const lbl = at(label("NURSES' STATION", 0.8, 0.12, { bg: '#25365c', fg: '#ffffff', size: 0.5 }), 0, 0.85, 1.42 + 0.0);
  g.add(lbl);
  return wrap(g, 3.4);
}

export function chair() {
  const g = group('Waiting chair');
  const seatMat = mat('chairSeat', { color: '#3a6fb0', roughness: 0.5, clearcoat: 0.3 });
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group();
    c.add(at(rbox(0.48, 0.06, 0.46, 0.025, seatMat), 0, 0.45, 0));
    c.add(at(rbox(0.48, 0.45, 0.05, 0.025, seatMat), 0, 0.72, -0.22, -0.12));
    c.position.x = (i - 1) * 0.55;
    g.add(c);
  }
  g.add(at(rbox(1.7, 0.05, 0.08, 0.01, M.brushed()), 0, 0.4, 0));
  for (const x of [-0.75, 0.75]) { g.add(at(rbox(0.05, 0.4, 0.05, 0.01, M.brushed()), x, 0.2, 0)); g.add(at(rbox(0.06, 0.02, 0.5, 0.01, M.brushed()), x, 0.01, 0)); }
  return wrap(g, 2.0);
}

export function privacyCurtain() {
  const g = group('Privacy curtain (hiding spot)');
  g.add(at(cyl(0.015, 0.015, 2.2, M.brushed(), 10), 0, 2.4, 0, 0, 0, Math.PI / 2));
  const geo = new THREE.PlaneGeometry(2.0, 1.95, 80, 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.06 * Math.sin(x * 16) + 0.03 * Math.sin(x * 37 + y)); }
  geo.computeVertexNormals();
  const tex = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#8fc4b8'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 6; for (let i = -W; i < W * 2; i += 28) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); } }, { repeat: [3, 3] });
  const cur = at(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.95, sheen: 1, sheenColor: '#ffffff', side: THREE.DoubleSide })), 0, 1.4, 0);
  const mesh = at(new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.35, 40, 4), mat('mesh', { color: '#f2f2f2', roughness: 0.9, transparent: true, opacity: 0.6, side: THREE.DoubleSide })), 0, 2.2, 0);
  for (let i = 0; i < 20; i++) g.add(at(tor(0.018, 0.003, M.chrome()), -0.95 + i * 0.1, 2.39, 0, 0, Math.PI / 2));
  g.add(cur, mesh);
  return wrap(g, 2.6);
}

export function ceilingLight(o = {}) {
  const g = group('Fluorescent light');
  g.add(at(rbox(1.22, 0.06, 0.32, 0.01, M.white()), 0, 0, 0));
  const lvl = o.off ? 0 : o.dim ?? 1;
  const tubeMat = mat('fluoro' + lvl, { color: lvl ? '#ffffff' : '#9aa3a8', emissive: '#e8fbff', emissiveIntensity: 3.5 * lvl, roughness: 0.2 });
  g.add(at(cyl(0.013, 0.013, 1.15, tubeMat, 12), 0, -0.035, -0.07, 0, 0, Math.PI / 2), at(cyl(0.013, 0.013, 1.15, tubeMat, 12), 0, -0.035, 0.07, 0, 0, Math.PI / 2));
  const grid = mat('louver', { color: '#dfe5ea', metalness: 0.8, roughness: 0.3 });
  for (let i = 0; i < 9; i++) g.add(at(box(0.004, 0.03, 0.3, grid), -0.56 + i * 0.14, -0.04, 0));
  g.position.y = 1.4;
  return wrap(g, 1.6, 1.4);
}

export function drugFridge() {
  const g = group('Drug fridge (2nd syringe)');
  g.add(at(rbox(0.6, 0.85, 0.6, 0.02, M.white()), 0, 0.45, 0));
  g.add(at(box(0.5, 0.65, 0.01, M.glass()), 0, 0.5, 0.301));
  for (let r = 0; r < 3; r++) {
    g.add(at(box(0.5, 0.008, 0.5, M.chrome()), 0, 0.25 + r * 0.2, 0));
    for (let i = 0; i < 6; i++) g.add(at(cyl(0.015, 0.015, 0.06, mat('vial' + (i % 3), { color: ['#5ee0ff', '#ffe14d', '#ff7fb6'][i % 3], roughness: 0.1, transparent: true, opacity: 0.8 })), -0.2 + i * 0.08, 0.29 + r * 0.2, 0.1));
  }
  const pad = at(rbox(0.1, 0.14, 0.02, 0.01, M.darkPlastic()), 0.22, 0.72, 0.31);
  for (let i = 0; i < 9; i++) pad.add(at(rbox(0.02, 0.02, 0.01, 0.004, M.grey()), -0.025 + (i % 3) * 0.025, 0.03 - Math.floor(i / 3) * 0.025, 0.012));
  pad.add(at(cyl(0.005, 0.005, 0.005, mat('ledRed')), 0, 0.058, 0.012, Math.PI / 2));
  g.add(pad);
  g.add(at(label('MEDS 2–8°C', 0.3, 0.05, { bg: '#1d5f9e', fg: '#fff', size: 0.6 }), -0.08, 0.81, 0.302));
  return wrap(g, 1.2);
}

export function whiteboard() {
  const g = group('Rounds whiteboard');
  const tex = canvasTex(1024, 640, (c, W, H) => {
    c.fillStyle = '#fbfbf8'; c.fillRect(0, 0, W, H);
    c.font = '700 54px "Comic Sans MS", "Marker Felt", cursive'; c.fillStyle = '#1d4fb5'; c.fillText('TONIGHT\'S ROUNDS', 40, 80);
    const rows = [['Bed 1', 'Kid', 'calm down!! 😭', '#e0533c'], ['Bed 2', 'Grandpa', 'pills (he spits)', '#1d4fb5'], ['Bed 3', 'Bob', 'bedpan 💩', '#2a8f3a'], ['Bed 4', 'IV Lady', 'new IV bag', '#1d4fb5'], ['ICU', 'Frank', 'DEFIB?!', '#e0533c']];
    c.font = '600 40px "Comic Sans MS", cursive';
    rows.forEach(([b, n, t, col], i) => { c.fillStyle = '#333'; c.fillText(b, 50, 170 + i * 85); c.fillText(n, 210, 170 + i * 85); c.fillStyle = col; c.fillText(t, 450, 170 + i * 85); c.strokeStyle = '#bbb'; c.lineWidth = 2; c.beginPath(); c.moveTo(40, 190 + i * 85); c.lineTo(W - 40, 190 + i * 85); c.stroke(); });
    c.fillStyle = '#e0533c'; c.font = '700 34px "Comic Sans MS", cursive'; c.fillText('NO RUNNING!! — Head Nurse', 520, 610);
  });
  g.add(at(rbox(1.6, 1.0, 0.04, 0.012, M.brushed()), 0, 1.5, 0));
  g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.92), texMat(tex, { roughness: 0.2, clearcoat: 0.8 })), 0, 1.5, 0.021));
  g.add(at(rbox(1.4, 0.03, 0.06, 0.008, M.brushed()), 0, 0.99, 0.03));
  ['#1d4fb5', '#e0533c', '#2a8f3a'].forEach((col, i) => g.add(at(cyl(0.008, 0.008, 0.12, mat('marker' + i, { color: col, roughness: 0.4 })), -0.3 + i * 0.05, 1.015, 0.035, 0, 0, Math.PI / 2)));
  return wrap(g, 1.8, 1.5);
}

export function callBell() {
  const g = group('Call bell panel');
  g.add(at(rbox(0.12, 0.18, 0.03, 0.01, M.offwhite()), 0, 1.2, 0));
  const btn = at(cyl(0.03, 0.03, 0.02, mat('callBtn', { color: '#ff3b3b', emissive: '#ff1a1a', emissiveIntensity: 1.2, roughness: 0.3, clearcoat: 1 })), 0, 1.22, 0.02, Math.PI / 2);
  g.add(btn);
  g.add(at(label('NURSE', 0.08, 0.025, { bg: '#f2f0ea', fg: '#c8262d', size: 0.7 }), 0, 1.15, 0.016));
  const light = new THREE.PointLight('#ff3030', 0.4, 1); light.position.set(0, 1.22, 0.15); g.add(light);
  return wrap(g, 0.6, 1.2);
}

// --------- wrap: records a nice framing size + focus height ---------
function wrap(obj, size, focusY) {
  const g = new THREE.Group();
  g.name = obj.name;
  g.add(obj);
  g.userData.size = size;
  g.userData.focusY = focusY ?? null;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export const ITEMS = [
  ['syringe', 'Anesthesia syringe', syringe, 'Inject her from behind (or while she\'s stuck/slipped) → she sleeps 30 s.'],
  ['keycard', 'Keycard', keycard, 'Opens the staff exit. Random spawn every run.'],
  ['donut', 'Donut', donut, 'Throw it: she can\'t resist. Buys a few seconds.'],
  ['coffee', 'Coffee', coffee, '5 seconds of speed.'],
  ['mop', 'Mop & bucket', mop, 'Leave a wet patch. She slips.'],
  ['bedpan', 'Bedpan', bedpan, 'For Bedpan Bob. Don\'t spill it.'],
  ['pills', 'Pill cup', pillCup, 'Grandpa\'s pills. He spits out the wrong ones.'],
  ['defib', 'Defibrillator', defibrillator, 'Flatline Frank\'s QTE. CLEAR!'],
  ['masterkey', 'Master key', masterKey, 'Steal it from her cardigan while she sleeps.'],
  ['punchclock', 'Timesheet clock', punchClock, 'Punch out to win.'],
];
export const PROPS = [
  ['bed', 'Hospital bed', hospitalBed, 'Patients lie here. Hide under it, or in an empty one as a fake patient.'],
  ['lockers', 'Lockers', lockerBank, 'Hiding spot. She opens it if she saw you go in.'],
  ['laundry', 'Laundry cart', laundryCart, 'Hiding spot you can push around.'],
  ['curtain', 'Privacy curtain', privacyCurtain, 'Weak hiding spot. Hold your breath.'],
  ['narrowdoor', 'Narrow door', () => swingDoor({ narrow: true }), 'Too narrow for her hips: she gets stuck here for 3 s.'],
  ['door', 'Ward door', () => swingDoor({}), 'She hip-checks these open.'],
  ['exit', 'Staff exit', exitDoor, 'Needs the keycard. Your goal.'],
  ['station', "Nurses' station", nurseStation, 'Her home base.'],
  ['monitor', 'Heart monitor', heartMonitor, 'Beeps. Flatlines. Very loud.'],
  ['iv', 'IV stand', ivStand, 'For the IV Lady task.'],
  ['medcart', 'Medicine cart', medCart, 'Syringe can spawn here.'],
  ['fridge', 'Drug fridge', drugFridge, 'Locked. Holds the 2nd syringe.'],
  ['wheelchair', 'Wheelchair', wheelchair, 'She knocks these flying.'],
  ['vending', 'Vending machine', vendingMachine, 'The staff lounge "safe spot". She comes here for snacks.'],
  ['wetfloor', 'Wet floor sign', wetFloorSign, 'You will slip. Sorry.'],
  ['whiteboard', 'Rounds whiteboard', whiteboard, 'Shows tonight\'s tasks.'],
  ['chairs', 'Waiting chairs', chair, 'Reception area.'],
  ['callbell', 'Call bell', callBell, 'Patients ring it while you hide. Every time.'],
  ['light', 'Fluorescent light', ceilingLight, 'Flickers when she\'s near.'],
];

export { M, rbox, box, cyl, sph, tor, tube, at, group, label, texMat, caster, wrap };
