// Items: random spawns, pickups, inventory and their effects.
import * as THREE from 'three';
import * as P from '../models/props.js';
import { ivBag } from '../models/furniture.js';
import { ITEM_SPAWNS } from './layout.js';
import { navBlocked } from './level.js';

export const ITEMS = {
  syringe: { icon: '💉', name: 'Anesthesia syringe', build: P.syringe, key: '1', use: true, hint: 'Sneak up BEHIND her (or catch her stuck or slipped) and press 1' },
  donut: { icon: '🍩', name: 'Donut', build: P.donut, key: '2', use: true, hint: 'Press 2 to throw it. She can\u2019t resist.' },
  coffee: { icon: '☕', name: 'Coffee', build: P.coffee, key: '3', use: true, hint: 'Press 3: 6 seconds of turbo running' },
  mop: { icon: '🧹', name: 'Mop', build: P.mop, key: '4', use: true, uses: 3, hint: 'Press 4 to leave a wet puddle. She slips on it.' },
  keycard: { icon: '🪪', name: 'Keycard', build: P.keycard, hint: 'Opens the staff exit' },
  masterKey: { icon: '🗝️', name: 'Master key', build: P.masterKey, hint: 'Opens the staff exit and the drug fridge' },
  pills: { icon: '💊', name: 'Grandpa\u2019s pills', build: P.pillCup, hint: 'Bring them to Grandpa (Bed 2)' },
  bedpan: { icon: '🥣', name: 'Clean bedpan', build: P.bedpan, hint: 'Bring it to Bob (Bed 3)' },
  ivBag: { icon: '💧', name: 'IV bag', build: ivBag, hint: 'Bring it to the IV Lady (Bed 4)' },
  defib: { icon: '⚡', name: 'Defibrillator', build: P.defibrillator, hint: 'Bring it to Frank (ICU)' },
};
export const USE_KEYS = { Digit1: 'syringe', Digit2: 'donut', Digit3: 'coffee', Digit4: 'mop' };

let sparkTex = null;
function sparkle() {
  if (!sparkTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(255,230,140,.6)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    sparkTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(0.35);
  return s;
}

export function createItems(scene, level, rand = Math.random) {
  const W = { pickups: [], inv: {}, mopUses: 0, patches: [], donuts: [], root: new THREE.Group() };
  scene.add(W.root);

  W.spawnAll = () => {
    W.root.clear();
    W.pickups = []; W.inv = {}; W.mopUses = 0; W.patches = []; W.donuts = [];
    for (const [id, cfg] of Object.entries(ITEM_SPAWNS)) {
      const pts = cfg.at.slice();
      for (let i = 0; i < cfg.count && pts.length; i++) {
        const k = Math.floor(rand() * pts.length);
        const [x, z, y, r] = pts.splice(k, 1)[0];
        W.addPickup(id, x, z, y, r);
      }
    }
  };
  W.addPickup = (id, x, z, y = 0, r = 0) => {
    const obj = ITEMS[id].build();
    obj.traverse((c) => { if (c.isLight) c.visible = false; });
    obj.position.set(x, y, z);
    obj.rotation.y = r;
    const sp = sparkle();
    sp.position.set(x, y + (id === 'mop' ? 1.2 : 0.35), z);
    W.root.add(obj, sp);
    const pk = { id, x, z, y, obj, sp, taken: false, phase: rand() * 6 };
    W.pickups.push(pk);
    return pk;
  };
  W.take = (pk) => {
    pk.taken = true;
    if (pk.id === 'mop') { // leave the bucket behind
      for (const c of pk.obj.children[0].children) if (Math.abs(c.position.x - 0.45) > 0.01) c.visible = false; // keep the bucket
      W.mopUses += ITEMS.mop.uses;
    } else pk.obj.visible = false;
    pk.sp.visible = false;
    W.inv[pk.id] = (W.inv[pk.id] || 0) + 1;
  };
  W.has = (id) => (W.inv[id] || 0) > 0;
  W.spend = (id) => { if (W.inv[id] > 0) W.inv[id]--; };
  W.give = (id) => { W.inv[id] = (W.inv[id] || 0) + 1; };

  // pickup the player can reach (close, roughly in front)
  W.inReach = (p) => {
    let best = null, bd = 1.5;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (const pk of W.pickups) {
      if (pk.taken) continue;
      const dx = pk.x - p.x, dz = pk.z - p.z, d = Math.hypot(dx, dz);
      if (d > bd) continue;
      if (d > 0.7 && (dx * fx + dz * fz) / d < 0.3) continue;
      best = pk; bd = d;
    }
    return best;
  };

  // ---- effects
  const patchMat = new THREE.MeshPhysicalMaterial({ color: '#9fd2ff', roughness: 0.02, transparent: true, opacity: 0.45, clearcoat: 1, depthWrite: false });
  W.placePuddle = (x, z, life = 60) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.7, 28), patchMat);
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.015, z); m.scale.set(1, 0.8 + rand() * 0.4, 1); m.renderOrder = 1;
    W.root.add(m);
    W.patches.push({ x, z, r: 0.65, life, mesh: m });
  };
  W.throwDonut = (p, onLand) => {
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    let d = 0.6;
    while (d < 6 && !navBlocked(level.nav, p.x + fx * (d + 0.2), p.z + fz * (d + 0.2))) d += 0.2;
    const x = p.x + fx * d, z = p.z + fz * d;
    const obj = P.donut();
    obj.position.set(p.x + fx * 0.4, 1.3, p.z + fz * 0.4);
    W.root.add(obj);
    W.donuts.push({ x, z, obj, t: 0, sx: obj.position.x, sz: obj.position.z, landed: false, onLand });
  };
  W.update = (dt, t) => {
    for (const pk of W.pickups) if (!pk.taken) pk.sp.material.opacity = 0.5 + 0.5 * Math.sin(t * 3 + pk.phase);
    for (let i = W.patches.length - 1; i >= 0; i--) {
      const q = W.patches[i];
      q.life -= dt;
      q.mesh.material.opacity = 0.45;
      if (q.life < 5) q.mesh.scale.multiplyScalar(1 - dt * 0.15);
      if (q.life <= 0) { W.root.remove(q.mesh); W.patches.splice(i, 1); }
    }
    for (const d of W.donuts) {
      if (d.landed) continue;
      d.t += dt / 0.55;
      const k = Math.min(1, d.t);
      d.obj.position.set(d.sx + (d.x - d.sx) * k, 1.3 * (1 - k) + Math.sin(k * Math.PI) * 0.6 + 0.0, d.sz + (d.z - d.sz) * k);
      d.obj.rotation.x += dt * 12;
      if (k >= 1) { d.landed = true; d.obj.rotation.set(0, 0, 0); d.obj.position.y = 0; d.onLand?.(d); }
    }
  };
  W.removeDonut = (d) => { W.root.remove(d.obj); W.donuts.splice(W.donuts.indexOf(d), 1); };
  W.puddleAt = (x, z) => W.patches.find((q) => Math.hypot(q.x - x, q.z - z) < q.r);
  return W;
}
