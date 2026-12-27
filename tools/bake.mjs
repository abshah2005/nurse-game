// Bake an SDF character definition into a rigged, vertex-coloured GLB.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { MeshoptSimplifier } from 'meshoptimizer';
import { Grid, compilePart, applyPart, mapField, surfaceNets } from './sdf.mjs';

// --- Node polyfills for GLTFExporter ---
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) { blob.arrayBuffer().then((b) => { this.result = b; this.onloadend?.({ target: this }); this.onload?.({ target: this }); }); }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((b) => {
        this.result = 'data:' + (blob.type || 'application/octet-stream') + ';base64,' + Buffer.from(b).toString('base64');
        this.onloadend?.({ target: this }); this.onload?.({ target: this });
      });
    }
  };
}

const hex = (c) => { const col = new THREE.Color(c); return [col.r, col.g, col.b]; };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
export { hex, lerp3 };

function buildField(grid, layer) {
  const f = grid.newField(1);
  const margin = layer.margin ?? 0.06;
  const parts = layer.parts;
  for (const p of parts) if ((p.op || 'add') === 'add') applyPart(grid, f, compilePart(p), 'add', p.k ?? layer.k ?? 0.02, margin);
  for (const p of parts) if (p.op === 'sub') applyPart(grid, f, compilePart(p), 'sub', p.k ?? 0.005, 0.01);
  const clipFn = (v, x, y, z) => {
    if (layer.clipY) v = Math.max(v, layer.clipY[0] - y, y - layer.clipY[1]);
    if (layer.clip) v = Math.max(v, layer.clip(x, y, z));
    return v;
  };
  // solid = region this layer covers (used to hide layers underneath)
  const solid = f.slice();
  mapField(grid, solid, clipFn);
  if (layer.displace) mapField(grid, f, (v, x, y, z) => (Math.abs(v) < 0.03 ? v + layer.displace(x, y, z) : v));
  if (layer.shell) { const t = layer.shell; mapField(grid, f, (v) => Math.max(v, -(v + t))); }
  mapField(grid, f, clipFn);
  return { f, solid };
}

function simplify(mesh, targetTris, colorFn, colorWeight = 1.5) {
  let { positions, indices } = mesh;
  if (indices.length / 3 > targetTris) {
    if (colorFn) {
      const n = positions.length / 3;
      const A = new Float32Array(n * 3);
      for (let v = 0; v < n; v++) {
        const c = colorFn(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2], 0, 0, 0);
        A[v * 3] = c[0]; A[v * 3 + 1] = c[1]; A[v * 3 + 2] = c[2];
      }
      const [ni] = MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, A, 3, [colorWeight, colorWeight, colorWeight], null, targetTris * 3, 0.05, []);
      indices = ni;
    } else {
      const [ni] = MeshoptSimplifier.simplify(indices, positions, 3, targetTris * 3, 0.05, []);
      indices = ni;
    }
  }
  // compact
  const remap = new Int32Array(positions.length / 3).fill(-1);
  const np = [];
  const out = new Uint32Array(indices.length);
  for (let i = 0; i < indices.length; i++) {
    const v = indices[i];
    if (remap[v] < 0) { remap[v] = np.length / 3; np.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]); }
    out[i] = remap[v];
  }
  return { positions: new Float32Array(np), indices: out };
}

function bakeAO(grid, comb, P, N, strength = 1) {
  const steps = [0.008, 0.02, 0.04, 0.075, 0.12];
  const ao = new Float32Array(P.length / 3);
  for (let v = 0; v < ao.length; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    const nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
    let occ = 0, w = 1, tw = 0;
    for (const s of steps) {
      const d = grid.sample(comb, x + nx * s, y + ny * s, z + nz * s);
      occ += w * Math.max(0, (s - d) / s);
      tw += w; w *= 0.75;
    }
    ao[v] = Math.max(0.28, Math.min(1, 1 - (occ / tw) * 1.6 * strength));
  }
  return ao;
}

function skinWeights(P, wparts, boneIndex, sigma, override) {
  const n = P.length / 3;
  const J = new Uint16Array(n * 4), W = new Float32Array(n * 4);
  const scores = new Float32Array(boneIndex.size);
  for (let v = 0; v < n; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    scores.fill(0);
    for (const cp of wparts) {
      const d = cp.fn(x, y, z);
      const s = Math.exp(-Math.max(d, 0) / (cp.part.sigma ?? sigma));
      const b = boneIndex.get(cp.part.bone);
      if (b === undefined) throw new Error('unknown bone ' + cp.part.bone);
      if (s > scores[b]) scores[b] = s;
    }
    if (override) override(x, y, z, scores, boneIndex);
    // top 4
    const top = [];
    for (let b = 0; b < scores.length; b++) if (scores[b] > 1e-4) top.push([scores[b], b]);
    top.sort((a, b) => b[0] - a[0]);
    top.length = Math.min(4, top.length);
    if (!top.length) top.push([1, 0]);
    // sharpen: drop weak influences relative to the strongest
    const mx = top[0][0];
    let sum = 0;
    for (const t of top) { t[0] = Math.max(0, t[0] - mx * 0.08); sum += t[0]; }
    for (let i = 0; i < 4; i++) {
      if (i < top.length) { J[v * 4 + i] = top[i][1]; W[v * 4 + i] = sum > 0 ? top[i][0] / sum : i === 0 ? 1 : 0; }
    }
  }
  return { J, W };
}

// Ray-cast helpers on the combined field so accessories sit on the real surface.
export function makeCtx(grid, f) {
  const g = [0, 0, 0];
  const hit = (o, d, maxT = 1) => {
    const l = Math.hypot(...d); d = d.map((x) => x / l);
    const step = grid.h * 0.5;
    let prev = 0;
    for (let t = 0; t < maxT; t += step) {
      const v = grid.sample(f, o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t);
      if (v < 0) {
        let a = prev, b = t;
        for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (grid.sample(f, o[0] + d[0] * m, o[1] + d[1] * m, o[2] + d[2] * m) < 0) b = m; else a = m; }
        const p = [o[0] + d[0] * b, o[1] + d[1] * b, o[2] + d[2] * b];
        grid.grad(f, p[0], p[1], p[2], g);
        return { p, n: g.slice() };
      }
      prev = t;
    }
    return null;
  };
  // hit from the front (+Z looking back)
  const front = (x, y) => hit([x, y, grid.min[2] + (grid.nz - 1) * grid.h - 0.001], [0, 0, -1], 2);
  return { hit, front };
}

export async function bakeCharacter(def) {
  await MeshoptSimplifier.ready;
  const t0 = Date.now();
  const grid = new Grid(def.bounds[0], def.bounds[1], def.h);
  const comb = grid.newField(1);
  const layers = [];
  const solids = new Map();
  for (const layer of def.layers) {
    const lg = layer.bounds ? new Grid(layer.bounds[0], layer.bounds[1], layer.h ?? def.h) : grid;
    const { f, solid } = buildField(lg, layer);
    solids.set(layer.name, { g: lg, s: solid });
    layers.push({ layer, f, g: lg });
  }
  // hide parts of a layer that sit under another layer (prevents poke-through)
  for (const L of layers) {
    for (const [other, gap] of L.layer.hideUnder || []) {
      const { g: og, s } = solids.get(other);
      if (og === L.g) { for (let i = 0; i < L.f.length; i++) L.f[i] = Math.max(L.f[i], -(s[i] + gap)); }
      else mapField(L.g, L.f, (v, x, y, z) => Math.max(v, -(og.sample(s, x, y, z) + gap)));
    }
  }
  for (const { f, g } of layers) {
    if (g === grid) { for (let i = 0; i < f.length; i++) if (f[i] < comb[i]) comb[i] = f[i]; }
    else mapField(grid, comb, (v, x, y, z) => Math.min(v, g.sample(f, x, y, z)));
  }
  // bones
  const bones = new Map();
  const boneIndex = new Map();
  const boneList = [];
  for (const b of def.bones) {
    const bone = new THREE.Bone();
    bone.name = b.name;
    const parent = b.parent ? bones.get(b.parent) : null;
    const pp = b.parent ? def.bones.find((x) => x.name === b.parent).pos : [0, 0, 0];
    bone.position.set(b.pos[0] - pp[0], b.pos[1] - pp[1], b.pos[2] - pp[2]);
    if (parent) parent.add(bone);
    bone.userData.rest = b.pos;
    bones.set(b.name, bone);
    boneIndex.set(b.name, boneList.length);
    boneList.push(bone);
  }
  const root = boneList[0];
  const group = new THREE.Group();
  group.name = def.name;
  const armature = new THREE.Group();
  armature.name = 'Armature';
  armature.add(root);
  group.add(armature);
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(boneList);

  const wparts = def.weightParts.map(compilePart);
  let tris = 0;
  for (const { layer, f, g: lg } of layers) {
    let mesh = surfaceNets(lg, f);
    mesh = simplify(mesh, layer.target || 8000, layer.color, layer.colorWeight);
    const P = mesh.positions;
    const n = P.length / 3;
    const N = new Float32Array(P.length);
    const g = [0, 0, 0];
    for (let v = 0; v < n; v++) {
      lg.grad(f, P[v * 3], P[v * 3 + 1], P[v * 3 + 2], g);
      N[v * 3] = g[0]; N[v * 3 + 1] = g[1]; N[v * 3 + 2] = g[2];
    }
    const ao = bakeAO(grid, comb, P, N, layer.ao ?? 1);
    const C = new Float32Array(P.length);
    const base = hex(layer.mat.color);
    for (let v = 0; v < n; v++) {
      const col = layer.color ? layer.color(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) : base;
      const a = ao[v];
      C[v * 3] = col[0] * a; C[v * 3 + 1] = col[1] * a; C[v * 3 + 2] = col[2] * a;
    }
    const { J, W } = skinWeights(P, layer.weightParts ? layer.weightParts.map(compilePart) : wparts, boneIndex, def.sigma ?? 0.02, def.weightOverride);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    geo.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    const m = layer.mat;
    const mat = new THREE.MeshPhysicalMaterial({
      name: layer.name, color: 0xffffff, vertexColors: true,
      roughness: m.rough ?? 0.6, metalness: m.metal ?? 0,
      sheen: m.sheen ?? 0, sheenRoughness: m.sheenRough ?? 0.6, sheenColor: new THREE.Color(m.sheenColor ?? 0xffffff),
      clearcoat: m.clearcoat ?? 0, clearcoatRoughness: m.clearcoatRough ?? 0.3,
      side: layer.shell ? THREE.DoubleSide : THREE.FrontSide,
    });
    const sm = new THREE.SkinnedMesh(geo, mat);
    sm.name = layer.name;
    sm.bind(skeleton, new THREE.Matrix4());
    group.add(sm);
    tris += mesh.indices.length / 3;
  }
  // rigid accessories (built in rest-pose world coordinates)
  if (def.accessories) {
    const ctx = makeCtx(grid, comb);
    const items = def.accessories(THREE, ctx);
    for (const { bone, obj } of items) {
      const b = bones.get(bone);
      if (!b) throw new Error('accessory bone ' + bone);
      const r = b.userData.rest;
      obj.position.x -= r[0]; obj.position.y -= r[1]; obj.position.z -= r[2];
      b.add(obj);
      obj.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    }
  }
  group.userData = { kind: 'character', ...(def.userData || {}) };
  const glb = await new Promise((res, rej) => new GLTFExporter().parse(group, res, rej, { binary: true }));
  return { glb: Buffer.from(glb), tris, ms: Date.now() - t0 };
}
