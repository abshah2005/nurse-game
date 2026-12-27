// Extra furniture used to dress the hospital level.
import * as THREE from 'three';
import { M, mat, rbox, box, cyl, sph, tube, at, group, label, texMat, canvasTex, wrap } from './props.js';

export function shelfUnit(o = {}) {
  const W = o.w ?? 1.2, D = o.d ?? 0.45, H = o.h ?? 1.9;
  const g = group('Shelves');
  const post = M.brushed();
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) g.add(at(box(0.035, H, 0.035, post), x, H / 2, z));
  const fill = o.fill ?? 'supplies';
  const cols = fill === 'linen' ? ['#f4f4f0', '#a9c8db', '#f4f4f0', '#f2c7d8', '#dfe8d8'] : ['#7fb2e0', '#f4f4f0', '#ffd04d', '#e0533c', '#b7d9a8', '#d8d1bf'];
  for (let i = 0; i < 5; i++) {
    const y = 0.12 + i * (H - 0.2) / 4;
    g.add(at(box(W, 0.025, D, post), 0, y, 0));
    if (i === 4) break;
    let x = -W / 2 + 0.05;
    let k = i * 3;
    while (x < W / 2 - 0.12) {
      const w = fill === 'linen' ? 0.28 : 0.1 + ((k * 37) % 7) * 0.025;
      const h = fill === 'linen' ? 0.08 * (2 + (k % 3)) : 0.12 + ((k * 13) % 5) * 0.04;
      const c = cols[k % cols.length];
      const item = fill === 'linen' ? rbox(w, h, D * 0.8, 0.03, mat('linen' + c, { color: c, roughness: 1, sheen: 1 }), 2)
        : rbox(w, h, D * 0.7, 0.008, mat('sup' + c, { color: c, roughness: 0.6 }), 1);
      g.add(at(item, x + w / 2, y + 0.013 + h / 2, 0));
      x += w + 0.02;
      k++;
    }
  }
  return wrap(g, 2);
}

export function table(o = {}) {
  const W = o.w ?? 1.2, D = o.d ?? 0.7;
  const g = group('Table');
  g.add(at(rbox(W, 0.04, D, 0.015, mat('tableTop', { color: o.color ?? '#e8e2d4', roughness: 0.4, clearcoat: 0.5 })), 0, 0.74, 0));
  for (const x of [-W / 2 + 0.06, W / 2 - 0.06]) for (const z of [-D / 2 + 0.06, D / 2 - 0.06]) g.add(at(cyl(0.02, 0.02, 0.72, M.brushed(), 10), x, 0.36, z));
  return wrap(g, 1.4);
}

export function desk() {
  const g = group('Desk');
  const wood = mat('deskWood', { color: '#7a5434', roughness: 0.5, clearcoat: 0.4 });
  g.add(at(rbox(1.6, 0.05, 0.8, 0.012, wood), 0, 0.75, 0));
  g.add(at(rbox(0.45, 0.72, 0.75, 0.01, wood), 0.55, 0.37, 0));
  for (let i = 0; i < 3; i++) { const d = at(rbox(0.4, 0.2, 0.02, 0.006, mat('deskDrawer', { color: '#8a6040', roughness: 0.5 })), 0.55, 0.6 - i * 0.23, 0.38); d.add(at(rbox(0.12, 0.015, 0.02, 0.006, M.brushed()), 0, 0, 0.015)); g.add(d); }
  g.add(at(rbox(0.04, 0.72, 0.75, 0.01, wood), -0.78, 0.37, 0));
  g.add(at(rbox(1.5, 0.5, 0.02, 0.005, wood), 0, 0.45, -0.38));
  // clutter: stack of files, mug, nameplate, lamp
  for (let i = 0; i < 4; i++) g.add(at(rbox(0.24, 0.025, 0.32, 0.004, mat('folder' + i, { color: ['#d8c27a', '#7fb2e0', '#e0533c', '#d8c27a'][i], roughness: 0.8 })), -0.45 + (i % 2) * 0.01, 0.79 + i * 0.026, -0.05, 0, i * 0.08, 0));
  g.add(at(cyl(0.04, 0.035, 0.1, mat('mug', { color: '#25365c', roughness: 0.3, clearcoat: 1 })), 0.2, 0.83, 0.15));
  const plate = at(label('HEAD NURSE', 0.3, 0.06, { bg: '#c9a043', fg: '#2a1c08', size: 0.55 }), 0, 0.82, 0.3, -0.35);
  g.add(plate, at(box(0.32, 0.07, 0.02, mat('plateBase', { color: '#3a2a1a' })), 0, 0.81, 0.29, -0.35));
  const lamp = new THREE.Group();
  lamp.add(at(cyl(0.07, 0.08, 0.02, M.darkPlastic()), 0, 0, 0), at(cyl(0.008, 0.008, 0.38, M.chrome()), 0, 0.19, 0));
  lamp.add(at(cyl(0.05, 0.11, 0.12, mat('lampShade', { color: '#2f6b4f', roughness: 0.4, clearcoat: 1, side: THREE.DoubleSide }), 24, true), 0.06, 0.38, 0, 0, 0, 0.5));
  lamp.position.set(-0.6, 0.775, -0.25);
  g.add(lamp);
  return wrap(g, 1.8);
}

export function officeChair() {
  const g = group('Office chair');
  const fab = mat('chairFab', { color: '#2b2f38', roughness: 0.8, sheen: 0.5 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(at(rbox(0.3, 0.03, 0.05, 0.01, M.darkPlastic()), Math.cos(a) * 0.14, 0.06, Math.sin(a) * 0.14, 0, -a, 0)); g.add(at(sph(0.025, M.rubber(), 10), Math.cos(a) * 0.28, 0.025, Math.sin(a) * 0.28)); }
  g.add(at(cyl(0.025, 0.025, 0.38, M.chrome()), 0, 0.26, 0));
  g.add(at(rbox(0.5, 0.08, 0.48, 0.035, fab), 0, 0.48, 0));
  g.add(at(rbox(0.46, 0.55, 0.07, 0.035, fab), 0, 0.82, -0.22, -0.1));
  return wrap(g, 1.2);
}

export function plant() {
  const g = group('Plant');
  g.add(at(cyl(0.18, 0.14, 0.38, mat('pot', { color: '#e8e2d4', roughness: 0.5, clearcoat: 0.3 }), 24), 0, 0.19, 0));
  g.add(at(cyl(0.17, 0.17, 0.02, mat('soil', { color: '#3a2a1e', roughness: 1 })), 0, 0.37, 0));
  const leaf = mat('leaf', { color: '#3f7f4a', roughness: 0.5, sheen: 0.4, side: THREE.DoubleSide });
  for (let i = 0; i < 16; i++) {
    const a = i * 2.399, h = 0.6 + (i % 5) * 0.12;
    const stem = tube([[0, 0.37, 0], [Math.cos(a) * 0.08, 0.37 + h * 0.5, Math.sin(a) * 0.08], [Math.cos(a) * 0.25, 0.37 + h, Math.sin(a) * 0.25]], 0.006, mat('stem', { color: '#4f6b2a' }), false, 10);
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 6), leaf);
    lf.scale.set(0.35, 0.05, 1);
    lf.position.set(Math.cos(a) * 0.3, 0.37 + h + 0.02, Math.sin(a) * 0.3);
    lf.rotation.set(0.3, -a + Math.PI / 2, -0.5);
    g.add(stem, lf);
  }
  return wrap(g, 1.4);
}

export function elevatorDoors() {
  const g = group('Elevator (out of order)');
  g.add(at(rbox(2.0, 2.6, 0.12, 0.01, M.brushed()), 0, 1.3, 0));
  const steel = mat('elevSteel', { color: '#d5d9de', metalness: 1, roughness: 0.22 });
  g.add(at(box(0.62, 2.2, 0.05, steel), -0.315, 1.1, 0.07), at(box(0.62, 2.2, 0.05, steel), 0.315, 1.1, 0.07));
  g.add(at(box(0.004, 2.2, 0.06, M.rubber()), 0, 1.1, 0.07));
  const panel = at(rbox(0.12, 0.3, 0.03, 0.01, M.brushed()), 0.85, 1.2, 0.08);
  panel.add(at(cyl(0.02, 0.02, 0.01, M.darkPlastic()), 0, 0.06, 0.018, Math.PI / 2), at(cyl(0.02, 0.02, 0.01, M.darkPlastic()), 0, -0.04, 0.018, Math.PI / 2));
  g.add(panel);
  const sign = at(label('OUT OF\nORDER', 0.36, 0.24, { bg: '#fff3a0', fg: '#c8262d', size: 0.33 }), -0.32, 1.35, 0.1, 0, 0, 0.12);
  g.add(sign);
  const tape = mat('hazTape', { color: '#f6c428', roughness: 0.5 });
  g.add(at(box(1.5, 0.08, 0.01, tape), 0, 0.9, 0.11, 0, 0, 0.35), at(box(1.5, 0.08, 0.01, tape), 0, 0.9, 0.115, 0, 0, -0.35));
  const disp = canvasTex(128, 48, (c, W, H) => { c.fillStyle = '#100'; c.fillRect(0, 0, W, H); c.fillStyle = '#ff3a2a'; c.font = '700 34px monospace'; c.fillText('E R R', 18, 36); });
  g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), texMat(disp, { emissive: '#fff', emissiveMap: disp, emissiveIntensity: 1 })), 0, 2.4, 0.065));
  return wrap(g, 2.8);
}

export function extinguisher() {
  const g = group('Fire extinguisher');
  g.add(at(cyl(0.07, 0.07, 0.42, M.red(), 20), 0, 1.0, 0));
  g.add(at(sph(0.07, M.red(), 16), 0, 1.21, 0));
  g.add(at(cyl(0.02, 0.02, 0.06, M.darkPlastic()), 0, 1.29, 0));
  g.add(tube([[0, 1.3, 0], [0.08, 1.28, 0.04], [0.1, 1.1, 0.06], [0.08, 0.9, 0.05]], 0.008, M.rubber()));
  g.add(at(rbox(0.12, 0.03, 0.04, 0.01, M.darkPlastic()), 0.03, 1.33, 0, 0, 0, -0.3));
  g.add(at(label('FIRE', 0.08, 0.1, { bg: '#ffffff', fg: '#c8262d', size: 0.4 }), 0, 1.0, 0.071));
  return wrap(g, 0.8, 1.0);
}

export function wallClock() {
  const g = group('Clock');
  const face = canvasTex(256, 256, (c) => {
    c.fillStyle = '#fbf8ef'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill();
    c.fillStyle = '#222';
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, l = i % 5 ? 6 : 18; c.save(); c.translate(128, 128); c.rotate(a); c.fillRect(-1.5, -118, 3, l); c.restore(); }
    c.font = '700 22px Arial'; c.textAlign = 'center'; c.fillText('03:13', 128, 190);
  });
  g.add(at(cyl(0.17, 0.17, 0.04, M.darkPlastic(), 32), 0, 0, 0, Math.PI / 2));
  const f = at(new THREE.Mesh(new THREE.CircleGeometry(0.155, 40), texMat(face, { clearcoat: 1 })), 0, 0, 0.021);
  g.add(f);
  const hands = new THREE.Group();
  hands.name = 'clockHands';
  hands.add(at(box(0.008, 0.08, 0.004, M.darkPlastic()), 0, 0.035, 0), at(box(0.006, 0.12, 0.004, M.darkPlastic()), 0, 0.05, 0.004));
  hands.position.z = 0.024;
  g.add(hands);
  return wrap(g, 0.5, 0);
}

export function wallSign(text, o = {}) {
  const w = o.w ?? 0.9, h = o.h ?? 0.22;
  const g = group('Sign');
  g.add(at(rbox(w + 0.03, h + 0.03, 0.02, 0.008, mat('signBack', { color: o.border ?? '#e9eef0' })), 0, 0, 0));
  g.add(at(label(text, w, h, { bg: o.bg ?? '#25365c', fg: o.fg ?? '#ffffff', size: o.size ?? 0.5 }), 0, 0, 0.011));
  return g;
}

export function counter(w = 3) {
  const g = group('Reception counter');
  g.add(at(rbox(w, 1.05, 0.6, 0.02, mat('stationFront', { color: '#7aa6a0', roughness: 0.5, clearcoat: 0.3 })), 0, 0.525, 0));
  g.add(at(rbox(w + 0.1, 0.04, 0.75, 0.012, mat('stationTop', { color: '#efece4', roughness: 0.35, clearcoat: 0.5 })), 0, 1.07, 0.05));
  g.add(at(rbox(w - 0.1, 0.03, 0.45, 0.01, mat('stationTop')), 0, 0.76, -0.45));
  g.add(at(label('RECEPTION', 0.9, 0.16, { bg: '#7aa6a0', fg: '#ffffff', size: 0.6 }), 0, 0.78, 0.301));
  return wrap(g, w);
}

export function couch() {
  const g = group('Couch');
  const v = mat('couchVinyl', { color: '#6b4a5a', roughness: 0.45, clearcoat: 0.4 });
  g.add(at(rbox(1.9, 0.22, 0.8, 0.06, v, 4), 0, 0.3, 0));
  for (const x of [-0.47, 0.47]) g.add(at(rbox(0.92, 0.16, 0.7, 0.07, v, 4), x, 0.48, 0.03));
  g.add(at(rbox(1.9, 0.5, 0.2, 0.08, v, 4), 0, 0.7, -0.32, -0.12));
  for (const x of [-1, 1]) g.add(at(rbox(0.18, 0.45, 0.8, 0.07, v, 4), x * 0.95, 0.55, 0));
  for (const x of [-0.85, 0.85]) for (const z of [-0.3, 0.3]) g.add(at(cyl(0.025, 0.02, 0.18, M.chrome(), 8), x, 0.09, z));
  return wrap(g, 2.0);
}

export function handrail(len) {
  const g = group('Handrail');
  const r = at(rbox(len, 0.08, 0.06, 0.03, mat('rail', { color: '#9a7a5a', roughness: 0.45, clearcoat: 0.6 })), 0, 0.95, 0.06);
  g.add(r);
  for (let x = -len / 2 + 0.3; x <= len / 2 - 0.3; x += 1.5) g.add(at(box(0.04, 0.04, 0.06, M.brushed()), x, 0.95, 0.02));
  return g;
}

export function nightWindow(w = 1.6, h = 1.3) {
  const g = group('Window');
  const sky = canvasTex(512, 384, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#050b1a'); gr.addColorStop(1, '#14263f');
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 80; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.7})`; c.fillRect(Math.random() * W, Math.random() * H * 0.6, 1.5, 1.5); }
    c.fillStyle = '#f4f0d8'; c.beginPath(); c.arc(W * 0.75, H * 0.25, 28, 0, 7); c.fill();
    c.fillStyle = '#050b1a'; c.beginPath(); c.arc(W * 0.75 + 12, H * 0.25 - 6, 25, 0, 7); c.fill();
    // city silhouette
    c.fillStyle = '#03060d';
    let x = 0; while (x < W) { const bw = 20 + Math.random() * 50, bh = 40 + Math.random() * 120; c.fillRect(x, H - bh, bw, bh); for (let k = 0; k < 6; k++) { if (Math.random() > 0.5) { c.fillStyle = '#e8c56a'; c.fillRect(x + 4 + Math.random() * (bw - 10), H - bh + 8 + Math.random() * (bh - 16), 4, 5); c.fillStyle = '#03060d'; } } x += bw + 2; }
  });
  g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: sky })), 0, 0, -0.02));
  const frame = mat('winFrame', { color: '#e9eef0', roughness: 0.4 });
  g.add(at(box(w + 0.1, 0.06, 0.1, frame), 0, h / 2, 0), at(box(w + 0.1, 0.08, 0.16, frame), 0, -h / 2, 0.03));
  g.add(at(box(0.06, h, 0.1, frame), -w / 2, 0, 0), at(box(0.06, h, 0.1, frame), w / 2, 0, 0), at(box(0.04, h, 0.06, frame), 0, 0, 0));
  // blinds, half down
  const slat = mat('blind', { color: '#dfe5e8', roughness: 0.5, metalness: 0.2 });
  for (let i = 0; i < 10; i++) g.add(at(box(w, 0.035, 0.005, slat), 0, h / 2 - 0.05 - i * 0.05, 0.04, 0.9));
  return g;
}

export function trashBin() {
  const g = group('Bin');
  g.add(at(cyl(0.17, 0.14, 0.5, mat('binBody', { color: '#c8262d', roughness: 0.4, clearcoat: 0.4 }), 24), 0, 0.25, 0));
  g.add(at(cyl(0.18, 0.18, 0.04, mat('binBody'), 24), 0, 0.52, 0));
  g.add(at(label('☣', 0.12, 0.12, { bg: '#c8262d', fg: '#fff', size: 0.8 }), 0, 0.3, 0.165));
  return wrap(g, 0.6);
}

export function bedsideTable() {
  const g = group('Bedside table');
  g.add(at(rbox(0.45, 0.75, 0.45, 0.02, mat('bedside', { color: '#e8ebee', roughness: 0.4, clearcoat: 0.4 })), 0, 0.42, 0));
  g.add(at(rbox(0.38, 0.16, 0.02, 0.008, mat('drawerBlue', { color: '#4f88b8', roughness: 0.4 })), 0, 0.65, 0.23));
  g.add(at(cyl(0.035, 0.03, 0.11, mat('jug', { color: '#cfe8ff', roughness: 0.1, transparent: true, opacity: 0.7 })), 0.1, 0.85, 0));
  g.add(at(rbox(0.1, 0.13, 0.04, 0.01, mat('card', { color: '#ffb3c8' })), -0.1, 0.86, 0.05, 0, 0.3, 0));
  for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) g.add(at(sph(0.02, M.rubber(), 8), x, 0.02, z));
  return wrap(g, 0.9);
}

export function ivBag() {
  const g = group('IV bag');
  const bag = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 6, 16), mat('ivBag', { color: '#eaf6ff', roughness: 0.1, transparent: true, opacity: 0.55, clearcoat: 1 }));
  bag.scale.z = 0.35; bag.rotation.z = Math.PI / 2; bag.position.y = 0.035;
  const fluid = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.09, 6, 16), mat('ivFluid', { color: '#d6f0ff', roughness: 0.05, transparent: true, opacity: 0.6 }));
  fluid.scale.z = 0.3; fluid.rotation.z = Math.PI / 2; fluid.position.y = 0.03;
  const lbl = at(label('SALINE', 0.07, 0.04, { bg: '#ffffff', fg: '#1d5f9e', size: 0.5 }), 0, 0.058, 0, -Math.PI / 2);
  const port = at(cyl(0.008, 0.008, 0.04, mat('ivPort', { color: '#ff9a2e' })), 0.13, 0.035, 0, 0, 0, Math.PI / 2);
  g.add(bag, fluid, lbl, port);
  return wrap(g, 0.3);
}
