// Builds the hospital from layout.js: geometry, doors, lights, colliders, nav grid.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as P from '../models/props.js';
import * as F from '../models/furniture.js';
import { canvasTex, mat, rbox, box, at, label, ceilingLight, DETAIL } from '../models/props.js';
import { H, T, DOOR_H, BOUNDS, ROOMS, WALLS, OPENINGS, DOORS, PROPS, BEDS, RAILS, FLICKER } from './layout.js';

const BUILDERS = { ...P, ...F };
const PUBLIC = new Set(['corridor', 'southCorridor', 'westHall', 'eastHall', 'station', 'lobby', 'reception']);

// ---------------------------------------------------------------- textures
function noise(g, W, Hh, n, a, col = '0,0,0') {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${col},${Math.random() * a})`; g.fillRect(Math.random() * W, Math.random() * Hh, 1 + Math.random() * 2, 1 + Math.random() * 2); }
}
function wallTexture() {
  // 2 m wide × 3 m tall tile
  return canvasTex(512, 768, (g, W, Hh) => {
    const y = (m) => Hh - (m / H) * Hh;
    g.fillStyle = '#d6d0bf'; g.fillRect(0, 0, W, Hh);              // upper cream
    const grd = g.createLinearGradient(0, 0, 0, y(1.0)); grd.addColorStop(0, 'rgba(0,0,0,.10)'); grd.addColorStop(0.15, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, W, y(1.0));
    g.fillStyle = '#93c2b2'; g.fillRect(0, y(1.0), W, y(0) - y(1.0)); // lower mint wainscot
    g.fillStyle = '#6f9c8e'; g.fillRect(0, y(1.03), W, y(0.97) - y(1.03)); // chair-rail line
    g.fillStyle = '#3e5450'; g.fillRect(0, y(0.12), W, y(0) - y(0.12)); // skirting
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, y(0.12), W, 2);
    const ao = g.createLinearGradient(0, y(0.5), 0, y(0.12)); ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(0,0,0,.16)');
    g.fillStyle = ao; g.fillRect(0, y(0.5), W, y(0.12) - y(0.5));
    noise(g, W, Hh, 2500, 0.06);
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(80,70,50,.035)'; g.fillRect(Math.random() * W, y(2.6), 3 + Math.random() * 8, y(1.1) - y(2.6)); } // faint grime streaks
  }, { repeat: [1, 1] });
}
function floorTexture(kind) {
  return canvasTex(512, 512, (g, W, Hh) => {
    if (kind === 'terrazzo') {
      g.fillStyle = '#b9c2bb'; g.fillRect(0, 0, W, Hh);
      for (let i = 0; i < 2600; i++) { const c = ['#8e9a92', '#d8ddd6', '#6f7c76', '#c9b9a0', '#a3aea6'][i % 5]; g.fillStyle = c; g.beginPath(); g.arc(Math.random() * W, Math.random() * Hh, 0.8 + Math.random() * 2.4, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(60,70,65,.35)'; g.lineWidth = 2; g.strokeRect(0, 0, W, Hh);
    } else if (kind === 'vinyl') {
      g.fillStyle = '#a9c6bf'; g.fillRect(0, 0, W, Hh);
      noise(g, W, Hh, 5000, 0.12, '255,255,255'); noise(g, W, Hh, 4000, 0.1);
      g.strokeStyle = 'rgba(70,100,95,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, Hh / 2); g.lineTo(W, Hh / 2); g.stroke();
    } else if (kind === 'wood') {
      for (let i = 0; i < 8; i++) { const v = 120 + ((i * 37) % 5) * 10; g.fillStyle = `rgb(${v + 40},${v + 8},${v - 30})`; g.fillRect(0, i * 64, W, 64); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * 64, W, 2); g.fillRect(((i * 211) % W), i * 64, 2, 64); for (let k = 0; k < 30; k++) { g.fillStyle = 'rgba(60,30,10,.08)'; g.fillRect(0, i * 64 + Math.random() * 64, W, 1); } }
    } else if (kind === 'carpet') {
      g.fillStyle = '#3c4a6a'; g.fillRect(0, 0, W, Hh); noise(g, W, Hh, 12000, 0.25); noise(g, W, Hh, 6000, 0.12, '160,180,220');
    } else { // tile
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#cfd3cf' : '#b9beba'; g.fillRect(i * 128, j * 128, 128, 128); }
      noise(g, W, Hh, 3000, 0.08); g.strokeStyle = 'rgba(80,90,85,.5)'; g.lineWidth = 3;
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, Hh); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(W, i * 128); g.stroke(); }
    }
  }, { repeat: [1, 1] });
}
function ceilingTexture() {
  return canvasTex(256, 256, (g, W, Hh) => {
    g.fillStyle = '#e4e3dc'; g.fillRect(0, 0, W, Hh);
    noise(g, W, Hh, 3000, 0.15);
    g.strokeStyle = '#b8bab4'; g.lineWidth = 6; g.strokeRect(0, 0, W, Hh);
  }, { repeat: [1, 1] });
}

// ---------------------------------------------------------------- helpers
function worldUV(geo, uScale = 0.5, vMode = 'height') {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    if (ny > 0.5) { uv[i * 2] = x * uScale; uv[i * 2 + 1] = z * uScale; }
    else { uv[i * 2] = (nx > 0.5 ? z : x) * uScale; uv[i * 2 + 1] = vMode === 'height' ? y / H : y * uScale; }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
function boxAt(x0, y0, z0, x1, y1, z1) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
const gapsOn = (a, c, lo, hi) => [
  ...OPENINGS.filter(([oa, oc, f, t]) => oa === a && oc === c && f < hi && t > lo).map(([, , f, t]) => [f, t, 'open']),
  ...DOORS.filter((d) => d.a === a && (a === 'h' ? d.z : d.x) === c && (a === 'h' ? d.x : d.z) > lo && (a === 'h' ? d.x : d.z) < hi)
    .map((d) => { const m = a === 'h' ? d.x : d.z; return [m - d.w / 2, m + d.w / 2, 'door']; }),
].sort((p, q) => p[0] - q[0]);

export function roomAt(x, z) {
  return ROOMS.find((r) => x >= r.r[0] && x <= r.r[2] && z >= r.r[1] && z <= r.r[3]) || null;
}

// ---------------------------------------------------------------- build
export function buildLevel(scene, o = {}) {
  DETAIL.seg = o.seg ?? 2; DETAIL.k = o.k ?? 0.6;
  const level = { colliders: [], doors: [], fixtures: [], flickers: [], staticRoot: new THREE.Group(), dynamicRoot: new THREE.Group(), beds: [] };
  const { staticRoot, dynamicRoot } = level;
  scene.add(staticRoot, dynamicRoot);

  // ---- walls (+ headers above gaps, + door frames)
  const wallGeos = [], trimGeos = [];
  for (const [a, c, lo, hi] of WALLS) {
    const gaps = gapsOn(a, c, lo, hi);
    let s = lo;
    const segs = [];
    for (const [g0, g1, kind] of gaps) {
      if (g0 > s) segs.push([s, g0]);
      s = g1;
      const top = kind === 'door' ? DOOR_H : 2.6;
      if (a === 'h') wallGeos.push(boxAt(g0, top, c - T / 2, g1, H, c + T / 2)); else wallGeos.push(boxAt(c - T / 2, top, g0, c + T / 2, H, g1));
      if (kind === 'door') { // frame trim
        const fw = 0.06, fd = T + 0.05;
        if (a === 'h') trimGeos.push(boxAt(g0 - fw, 0, c - fd / 2, g0, DOOR_H + fw, c + fd / 2), boxAt(g1, 0, c - fd / 2, g1 + fw, DOOR_H + fw, c + fd / 2), boxAt(g0 - fw, DOOR_H, c - fd / 2, g1 + fw, DOOR_H + fw, c + fd / 2));
        else trimGeos.push(boxAt(c - fd / 2, 0, g0 - fw, c + fd / 2, DOOR_H + fw, g0), boxAt(c - fd / 2, 0, g1, c + fd / 2, DOOR_H + fw, g1 + fw), boxAt(c - fd / 2, DOOR_H, g0 - fw, c + fd / 2, DOOR_H + fw, g1 + fw));
      }
    }
    if (hi > s) segs.push([s, hi]);
    for (const [s0, s1] of segs) {
      const e0 = s0 === lo ? T / 2 : 0, e1 = s1 === hi ? T / 2 : 0;
      if (a === 'h') { wallGeos.push(boxAt(s0 - e0, 0, c - T / 2, s1 + e1, H, c + T / 2)); level.colliders.push({ x0: s0 - e0, z0: c - T / 2, x1: s1 + e1, z1: c + T / 2, wall: true }); }
      else { wallGeos.push(boxAt(c - T / 2, 0, s0 - e0, c + T / 2, H, s1 + e1)); level.colliders.push({ x0: c - T / 2, z0: s0 - e0, x1: c + T / 2, z1: s1 + e1, wall: true }); }
    }
  }
  const wallTex = wallTexture();
  wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
  const wallMesh = new THREE.Mesh(mergeGeometries(wallGeos.map((g) => worldUV(g.toNonIndexed()))), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85 }));
  wallMesh.name = 'walls';
  staticRoot.add(wallMesh);
  staticRoot.add(new THREE.Mesh(mergeGeometries(trimGeos), mat('doorFrame', { color: '#d8dde2', roughness: 0.5 })));

  // ---- floors (per room) + ceiling
  const floorMats = {};
  for (const r of ROOMS) {
    const [x0, z0, x1, z1] = r.r;
    if (!floorMats[r.floor]) {
      const t = floorTexture(r.floor); t.wrapS = t.wrapT = THREE.RepeatWrapping;
      floorMats[r.floor] = new THREE.MeshPhysicalMaterial({ map: t, roughness: r.floor === 'carpet' ? 0.95 : r.floor === 'wood' ? 0.5 : 0.35, clearcoat: r.floor === 'carpet' ? 0 : 0.7, clearcoatRoughness: 0.18 });
    }
    const g = boxAt(x0, -0.05, z0, x1, 0, z1);
    const scale = r.floor === 'terrazzo' ? 0.5 : r.floor === 'tile' ? 0.8 : r.floor === 'wood' ? 0.4 : 0.35;
    staticRoot.add(new THREE.Mesh(worldUV(g.toNonIndexed(), scale), floorMats[r.floor]));
  }
  const ct = ceilingTexture(); ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
  const ceil = new THREE.Mesh(worldUV(boxAt(BOUNDS.x0, H, BOUNDS.z0, BOUNDS.x1, H + 0.05, BOUNDS.z1).toNonIndexed(), 1 / 0.6), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.9 }));
  staticRoot.add(ceil);

  // ---- handrails
  for (const [a, x0, x1, z, rot] of RAILS) { const r = F.handrail(x1 - x0); r.position.set((x0 + x1) / 2, 0, z); r.rotation.y = rot; staticRoot.add(r); }

  // ---- doors
  for (const d of DOORS) level.doors.push(buildDoor(d, staticRoot, dynamicRoot));

  // ---- props
  for (const [name, x, z, rot, o = {}] of PROPS) {
    const fn = BUILDERS[name];
    if (!fn) { console.warn('missing builder', name); continue; }
    const obj = o.opts ? fn(o.opts) : fn();
    obj.traverse((c) => { if (c.isLight) c.userData.kill = true; });
    obj.traverse((c) => { if (c.userData.kill) c.parent?.remove(c); });
    obj.position.set(x, o.y ?? 0, z);
    obj.rotation.y = rot;
    staticRoot.add(obj);
    if (o.solid !== false) addCollider(level, obj, name);
    else if (name === 'privacyCurtain') { obj.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(obj); level.sightOnly = level.sightOnly || []; level.sightOnly.push({ x0: bb.min.x, z0: bb.min.z, x1: bb.max.x, z1: bb.max.z, h: 2.4 }); }
  }
  // beds
  for (const b of BEDS) {
    const bed = P.hospitalBed();
    bed.position.set(b.x, 0, b.z);
    bed.rotation.y = b.rot ?? Math.PI;
    bed.traverse((c) => { if (c.isLight) c.parent.remove(c); });
    staticRoot.add(bed);
    addCollider(level, bed, 'bed');
    const sign = F.wallSign(b.label, { w: 0.4, h: 0.12, size: 0.6 });
    if (b.rot === -Math.PI / 2) { sign.position.set(0.11, 2.05, b.z); sign.rotation.y = Math.PI / 2; }
    else sign.position.set(b.x, 2.05, 0.11);
    staticRoot.add(sign);
    level.beds.push(b);
  }
  // signs above doors
  for (const d of DOORS) {
    if (!d.sign) continue;
    const s = F.wallSign(d.sign, { w: Math.max(0.6, d.sign.length * 0.075), h: 0.18, bg: d.narrow ? '#c8262d' : '#25365c' });
    const pub = publicSide(d);
    if (d.a === 'h') { s.position.set(d.x, 2.5, d.z + pub * (T / 2 + 0.012)); s.rotation.y = pub > 0 ? 0 : Math.PI; }
    else { s.position.set(d.x + pub * (T / 2 + 0.012), 2.5, d.z); s.rotation.y = pub > 0 ? Math.PI / 2 : -Math.PI / 2; }
    staticRoot.add(s);
  }
  // corridor wayfinding signs
  const way = [['← WARD A · ICU      LOUNGE · OFFICE →', 22, 12.89, Math.PI, 2.2], ['EXIT →', 38, 12.89, Math.PI, 0.6], ['← RECEPTION', 5, 10.11, 0, 0.8]];
  for (const [t, x, z, r, w] of way) { const s = F.wallSign(t, { w, h: 0.16, bg: '#2f8f8a', size: 0.55 }); s.position.set(x, 2.3, z); s.rotation.y = r; staticRoot.add(s); }

  // ---- ceiling light fixtures (auto grid per room)
  for (const r of ROOMS) {
    const [x0, z0, x1, z1] = r.r;
    const w = x1 - x0, h = z1 - z0;
    const nx = Math.max(1, Math.round(w / 3.6)), nz = Math.max(1, Math.round(h / 3.6));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = x0 + (i + 0.5) * w / nx, z = z0 + (j + 0.5) * h / nz;
      const flicker = FLICKER.some(([fx, fz]) => Math.hypot(fx - x, fz - z) < 1.9);
      const n = level.fixtures.length;
      const dead = !flicker && (r.id === 'corridor' || r.id === 'southCorridor') && n % 4 === 3;
      const night = ['wardA', 'icu'].includes(r.id) ? 0.4 : r.id === 'office' ? 0.7 : 1;
      const fx = ceilingLight({ off: dead, dim: night < 1 ? night : undefined });
      fx.position.set(x, H - 1.4 - 0.035, z);
      fx.rotation.y = w >= h ? 0 : Math.PI / 2;
      const f = { x, z, y: H - 0.3, flicker, room: r.id, obj: fx, level: dead ? 0 : night };
      if (dead) { level.fixtures.push(f); staticRoot.add(fx); continue; }
      if (flicker) {
        fx.traverse((c) => { if (c.isMesh && c.material.name !== undefined && c.material.emissiveIntensity > 1) { c.material = c.material.clone(); f.mat = c.material; } });
        dynamicRoot.add(fx);
        level.flickers.push(f);
      } else staticRoot.add(fx);
      level.fixtures.push(f);
    }
  }

  level.nav = buildNav(level);
  level.sight = buildSight(level);
  batchStatic(staticRoot, level);
  return level;
}

function publicSide(d) {
  if (d.a === 'h') { const r = roomAt(d.x, d.z + 0.5); return r && PUBLIC.has(r.id) ? 1 : -1; }
  const r = roomAt(d.x + 0.5, d.z); return r && PUBLIC.has(r.id) ? 1 : -1;
}

function addCollider(level, obj, name) {
  obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(obj);
  if (!isFinite(b.min.x)) return;
  level.colliders.push({ x0: b.min.x + 0.03, z0: b.min.z + 0.03, x1: b.max.x - 0.03, z1: b.max.z - 0.03, h: b.max.y, name });
}

// ---------------------------------------------------------------- doors
function buildDoor(d, staticRoot, dynamicRoot) {
  const w = d.w;
  const leafMat = d.exit ? mat('exitDoor', { color: '#3f7f52', roughness: 0.45, clearcoat: 0.4 })
    : d.narrow ? mat('doorNarrow', { color: '#d4693e', roughness: 0.45, clearcoat: 0.4 })
      : d.office ? mat('doorOffice', { color: '#5a3a26', roughness: 0.4, clearcoat: 0.5 })
        : mat('doorLeaf', { color: '#6f9fb8', roughness: 0.45, clearcoat: 0.4 });
  const leaf = new THREE.Group();
  const L = w - 0.03;
  leaf.add(at(rbox(L, DOOR_H - 0.03, 0.045, 0.008, leafMat), L / 2, (DOOR_H - 0.03) / 2, 0));
  if (!d.narrow) {
    leaf.add(at(rbox(L * 0.36, 0.42, 0.05, 0.01, P.M.steel()), L / 2, 1.45, 0));
    leaf.add(at(box(L * 0.32, 0.38, 0.052, P.M.glass()), L / 2, 1.45, 0));
  } else {
    leaf.add(at(label('STAFF\nONLY', 0.34, 0.2, { bg: '#c8262d', fg: '#fff', size: 0.36 }), L / 2, 1.5, 0.024));
    leaf.add(at(label('STAFF\nONLY', 0.34, 0.2, { bg: '#c8262d', fg: '#fff', size: 0.36 }), L / 2, 1.5, -0.024, 0, Math.PI, 0));
  }
  leaf.add(at(rbox(L - 0.05, 0.25, 0.05, 0.01, P.M.brushed()), L / 2, 0.15, 0));
  for (const s of [1, -1]) leaf.add(at(rbox(0.12, 0.25, 0.006, 0.003, mat('pushPlate', { color: '#e0e3e6', metalness: 0.8, roughness: 0.3 })), L - 0.12, 1.1, s * 0.026));
  const merged = mergeByMaterial(leaf);
  merged.traverse((c) => { if (c.isMesh) c.userData.dynamic = true; });
  const pivot = new THREE.Group();
  const hx = d.a === 'h' ? d.x - w / 2 + 0.015 : d.x, hz = d.a === 'h' ? d.z : d.z - w / 2 + 0.015;
  pivot.position.set(hx, 0, hz);
  const base = d.a === 'h' ? 0 : -Math.PI / 2;
  pivot.rotation.y = base;
  pivot.add(merged);
  dynamicRoot.add(pivot);
  if (d.exit) {
    const s = F.wallSign('EXIT ➜', { w: 0.5, h: 0.16, bg: '#0f8f3a', size: 0.62 });
    s.traverse((c) => { if (c.isMesh && c.material.map) { c.material = c.material.clone(); c.material.emissive = new THREE.Color('#ffffff'); c.material.emissiveMap = c.material.map; c.material.emissiveIntensity = 1.3; } });
    s.position.set(d.x - T / 2 - 0.012, 2.5, d.z); s.rotation.y = -Math.PI / 2;
    staticRoot.add(s);
    const reader = at(rbox(0.03, 0.14, 0.09, 0.01, P.M.darkPlastic()), d.x - T / 2 - 0.015, 1.2, d.z + w / 2 + 0.25);
    reader.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), mat('ledRed', { color: '#ff2a2a', emissive: '#ff2a2a', emissiveIntensity: 2 })), -0.016, 0.05, 0));
    staticRoot.add(reader);
  }
  return { ...d, pivot, base, angle: 0, target: 0, idle: 0, locked: !!d.exit };
}

export function updateDoors(level, agents, dt) {
  for (const d of level.doors) {
    if (d.locked) continue;
    let near = null, best = 1.35;
    for (const a of agents) {
      const dist = Math.hypot(a.x - d.x, a.z - d.z);
      if (dist < best) { best = dist; near = a; }
    }
    if (near) {
      d.idle = 0;
      if (Math.abs(d.target) < 0.01) { // decide swing direction from the side they're on
        const side = d.a === 'h' ? (near.z < d.z ? -1 : 1) : (near.x < d.x ? 1 : -1);
        d.target = side * 1.45;
        level.onDoorOpen?.(d, near);
      }
    } else if ((d.idle += dt) > 1.4) d.target = 0;
    const sp = near?.running ? 7 : 4;
    d.angle += Math.max(-sp * dt, Math.min(sp * dt, d.target - d.angle));
    d.pivot.rotation.y = d.base + d.angle;
  }
}

function mergeByMaterial(obj) {
  obj.updateMatrixWorld(true);
  const by = new Map();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!by.has(o.material)) by.set(o.material, []);
    by.get(o.material).push(g);
  });
  const out = new THREE.Group();
  for (const [m, geos] of by) out.add(new THREE.Mesh(mergeGeometries(geos), m));
  return out;
}

// ---------------------------------------------------------------- lights
export function createLightPool(scene, level, n = 8) {
  const slots = [];
  for (let i = 0; i < n; i++) {
    const l = new THREE.PointLight('#dcefff', 0, 8, 2);
    scene.add(l);
    slots.push({ l, f: null, next: null, k: 0 });
  }
  let timer = 0;
  const BASE = 7;
  return function update(cam, dt, t, haunt) {
    timer -= dt;
    if (timer <= 0) {
      timer = 0.25;
      const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
      const scored = level.fixtures.filter((f) => f.level > 0 || f.flicker).map((f) => {
        const dx = f.x - cam.position.x, dz = f.z - cam.position.z;
        const d = Math.hypot(dx, dz);
        const front = (dx * fwd.x + dz * fwd.z) / (d || 1);
        return [d - front * 1.5, f];
      }).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
      const keep = new Set(scored);
      const free = [];
      for (const s of slots) { if (s.f && keep.has(s.f)) { keep.delete(s.f); s.next = null; } else free.push(s); }
      const want = [...keep];
      free.forEach((s, i) => { s.next = want[i] || null; });
    }
    for (const s of slots) {
      if (s.next !== null && s.next !== s.f) { // fade out then move
        s.k -= dt / 0.2;
        if (s.k <= 0) { s.k = 0; s.f = s.next; s.next = null; if (s.f) s.l.position.set(s.f.x, s.f.y, s.f.z); }
      } else if (s.f) s.k = Math.min(1, s.k + dt / 0.25);
      let fl = s.f ? s.f.level : 0;
      if (haunt && s.f && haunt.k > 0.55 && Math.hypot(s.f.x - haunt.x, s.f.z - haunt.z) < 5.5) fl *= Math.sin(t * 23 + s.f.x * 3) + Math.sin(t * 7.7 + s.f.z) > -0.4 ? 1 : 0.06;
      s.l.intensity = BASE * s.k * fl;
    }
    // flicker
    for (const f of level.flickers) {
      const on = Math.sin(t * 13.7 + f.x) + Math.sin(t * 3.1 + f.z * 2) + (Math.sin(t * 0.7 + f.x) > 0.6 ? -2.5 : 0.8) > 0 ? 1 : 0.08;
      f.level = on;
      if (f.mat) f.mat.emissiveIntensity = 3.5 * on;
    }
  };
}

// ---------------------------------------------------------------- nav grid
export const CELL = 0.25;
function buildNav(level) {
  const nx = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / CELL), nz = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / CELL);
  const grid = new Uint8Array(nx * nz); // 0 free, 1 blocked, 2 narrow door, 3 door
  const mark = (x0, z0, x1, z1, v) => {
    const i0 = Math.max(0, Math.floor(x0 / CELL)), i1 = Math.min(nx - 1, Math.floor(x1 / CELL));
    const j0 = Math.max(0, Math.floor(z0 / CELL)), j1 = Math.min(nz - 1, Math.floor(z1 / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) grid[i + j * nx] = v;
  };
  for (const c of level.colliders) { const pad = c.wall ? 0.32 : 0.34; mark(c.x0 - pad, c.z0 - pad, c.x1 + pad, c.z1 + pad, 1); }
  for (const d of level.doors) {
    if (d.exit) continue;
    const hw = d.w / 2 - 0.05;
    if (d.a === 'h') mark(d.x - hw, d.z - 0.5, d.x + hw, d.z + 0.5, 3); else mark(d.x - 0.5, d.z - hw, d.x + 0.5, d.z + hw, 3);
    if (d.narrow) { if (d.a === 'h') mark(d.x - hw, d.z - 0.12, d.x + hw, d.z + 0.12, 2); else mark(d.x - 0.12, d.z - hw, d.x + 0.12, d.z + hw, 2); }
  }
  // re-block solid props that ended up on door cells
  return { nx, nz, grid, cell: CELL, doors: level.doors.filter((d) => !d.exit).map((d) => ({ a: d.a, x: d.x, z: d.z, w: d.w })) };
}

// Line-of-sight grids: walls only (hearing), tall blockers (standing), low blockers (crouching)
function buildSight(level) {
  const cell = 0.2, nx = Math.ceil(BOUNDS.x1 / cell), nz = Math.ceil(BOUNDS.z1 / cell);
  const g = new Uint8Array(nx * nz); // bit1 wall, bit2 tall, bit4 low
  const mark = (c, bit) => {
    const i0 = Math.max(0, Math.floor(c.x0 / cell)), i1 = Math.min(nx - 1, Math.floor(c.x1 / cell));
    const j0 = Math.max(0, Math.floor(c.z0 / cell)), j1 = Math.min(nz - 1, Math.floor(c.z1 / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) g[i + j * nx] |= bit;
  };
  for (const c of level.colliders) {
    if (c.wall) mark(c, 1 | 2 | 4);
    else if ((c.h ?? 0) > 1.45) mark(c, 2 | 4);
    else if ((c.h ?? 0) > 0.75) mark(c, 4);
  }
  for (const c of level.sightOnly || []) mark(c, 2 | 4);
  return { g, nx, nz, cell };
}
// bit: 1 walls, 2 standing, 4 crouching. Skips `skip` metres at both ends.
export function losClear(sight, ax, az, bx, bz, bit = 2, skip = 0.35) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.15);
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = t * d;
    if (s < skip || d - s < skip) continue;
    const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    const ci = Math.floor(x / sight.cell), cj = Math.floor(z / sight.cell);
    if (ci < 0 || cj < 0 || ci >= sight.nx || cj >= sight.nz) return false;
    if (sight.g[ci + cj * sight.nx] & bit) return false;
  }
  return true;
}

export function navBlocked(nav, x, z) {
  const i = Math.floor(x / nav.cell), j = Math.floor(z / nav.cell);
  if (i < 0 || j < 0 || i >= nav.nx || j >= nav.nz) return true;
  return nav.grid[i + j * nav.nx] === 1;
}
export function navCellType(nav, x, z) {
  const i = Math.floor(x / nav.cell), j = Math.floor(z / nav.cell);
  if (i < 0 || j < 0 || i >= nav.nx || j >= nav.nz) return 1;
  return nav.grid[i + j * nav.nx];
}

export function findPath(nav, sx, sz, tx, tz) {
  const { nx, nz, grid, cell } = nav;
  const clampFree = (x, z) => {
    let i = Math.floor(x / cell), j = Math.floor(z / cell);
    if (i >= 0 && j >= 0 && i < nx && j < nz && grid[i + j * nx] !== 1) return i + j * nx;
    for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const ii = i + di, jj = j + dj;
      if (ii >= 0 && jj >= 0 && ii < nx && jj < nz && grid[ii + jj * nx] !== 1) return ii + jj * nx;
    }
    return -1;
  };
  const s = clampFree(sx, sz), t = clampFree(tx, tz);
  if (s < 0 || t < 0) return null;
  const N = nx * nz;
  const gS = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = [];
  const push = (n, f) => { heap.push([f, n]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top[1]; };
  const ti = t % nx, tj = (t / nx) | 0;
  const hfn = (n) => { const dx = Math.abs((n % nx) - ti), dz = Math.abs(((n / nx) | 0) - tj); return (dx + dz) + (Math.SQRT2 - 2) * Math.min(dx, dz); };
  gS[s] = 0; push(s, hfn(s));
  const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  let found = false, iter = 0;
  while (heap.length && iter++ < 40000) {
    const n = pop();
    if (closed[n]) continue;
    if (n === t) { found = true; break; }
    closed[n] = 1;
    const i = n % nx, j = (n / nx) | 0;
    for (const [di, dj, c] of nb) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
      const m = ii + jj * nx;
      if (grid[m] === 1 || closed[m]) continue;
      if (di && dj && (grid[i + di + j * nx] === 1 || grid[i + (j + dj) * nx] === 1)) continue;
      const g = gS[n] + c;
      if (g < gS[m]) { gS[m] = g; came[m] = n; push(m, g + hfn(m)); }
    }
  }
  if (!found) return null;
  const cells = [];
  for (let n = t; n !== -1; n = came[n]) cells.push(n);
  cells.reverse();
  const pts = cells.map((n) => ({ x: ((n % nx) + 0.5) * cell, z: (((n / nx) | 0) + 0.5) * cell, type: grid[n] }));
  // walk through the middle of doorways
  if (nav.doors) for (const p of pts) {
    if (p.type < 2) continue;
    const d = nav.doors.find((q) => (q.a === 'h' ? Math.abs(p.x - q.x) < q.w / 2 && Math.abs(p.z - q.z) < 0.6 : Math.abs(p.z - q.z) < q.w / 2 && Math.abs(p.x - q.x) < 0.6));
    if (d) { if (d.a === 'h') p.x = d.x; else p.z = d.z; p.anchor = true; }
  }
  // string-pull smoothing (keep door cells as anchors so she goes straight through)
  const out = [pts[0]];
  let a = 0;
  while (a < pts.length - 1) {
    let b = pts.length - 1;
    while (b > a + 1 && !lineFree(nav, pts[a], pts[b])) b--;
    for (let k = a + 1; k < b; k++) if (pts[k].anchor) { b = k; break; }
    out.push(pts[b]);
    a = b;
  }
  return out;
}
function lineFree(nav, p, q) {
  const d = Math.hypot(q.x - p.x, q.z - p.z), n = Math.ceil(d / 0.1);
  for (let i = 1; i < n; i++) {
    const x = p.x + (q.x - p.x) * i / n, z = p.z + (q.z - p.z) * i / n;
    if (navBlocked(nav, x, z)) return false;
    // keep a little clearance
    if (navBlocked(nav, x + 0.15, z) || navBlocked(nav, x - 0.15, z) || navBlocked(nav, x, z + 0.15) || navBlocked(nav, x, z - 0.15)) return false;
  }
  return true;
}

// ---------------------------------------------------------------- static batching
function batchStatic(root, level) {
  root.updateMatrixWorld(true);
  const groups = new Map(); // key: room|material
  const keep = [];
  const big = [];
  const tmp = new THREE.Box3(), c = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || o.userData.dynamic) return;
    if (Array.isArray(o.material)) { keep.push(o); return; }
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    g.computeBoundingBox();
    g.boundingBox.getCenter(c);
    const size = g.boundingBox.getSize(new THREE.Vector3());
    if (size.x > 12 || size.z > 12) { big.push(new THREE.Mesh(g, o.material)); return; } // walls/ceiling stay whole
    const room = roomAt(c.x, c.z)?.id ?? 'none';
    const key = room + '|' + o.material.uuid;
    if (!groups.has(key)) groups.set(key, { room, mat: o.material, geos: [] });
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    groups.get(key).geos.push(g);
  });
  const kept = keep.map((o) => { const m = o.clone(); o.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.userData.room = roomAt(m.position.x, m.position.z)?.id ?? 'none'; return m; });
  root.clear();
  const chunks = {};
  const chunk = (room) => chunks[room] || (chunks[room] = Object.assign(new THREE.Group(), { name: 'chunk:' + room }));
  for (const { room, mat: m, geos } of groups.values()) {
    const merged = mergeGeometries(geos);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, m);
    mesh.matrixAutoUpdate = false;
    chunk(room).add(mesh);
  }
  kept.forEach((m) => chunk(m.userData.room).add(m));
  big.forEach((m) => { m.matrixAutoUpdate = false; root.add(m); });
  for (const k in chunks) root.add(chunks[k]);
  level.chunks = Object.entries(chunks).map(([room, g]) => ({ room, g, r: ROOMS.find((x) => x.id === room)?.r }));
}

// Hide rooms that are far away (fog hides them anyway)
export function cullChunks(level, x, z, far = 20) {
  for (const ch of level.chunks) {
    if (!ch.r) continue;
    const dx = Math.max(ch.r[0] - x, 0, x - ch.r[2]), dz = Math.max(ch.r[1] - z, 0, z - ch.r[3]);
    ch.g.visible = Math.hypot(dx, dz) < far;
  }
}
