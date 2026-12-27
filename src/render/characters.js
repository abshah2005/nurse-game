// Shared GLB character loading + skinned cloning.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map();
export function loadChar(id, onProgress) {
  if (!cache.has(id)) cache.set(id, new Promise((res, rej) => loader.load(`assets/models/${id}.glb`, res, (e) => onProgress?.(id, e), rej)));
  return cache.get(id);
}
export async function instanceChar(id, onProgress) {
  const g = await loadChar(id, onProgress);
  const m = g.scene.clone(true);
  const bones = {};
  m.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  m.traverse((o) => {
    if (o.isSkinnedMesh) o.bind(new THREE.Skeleton(o.skeleton.bones.map((b) => bones[b.name]), o.skeleton.boneInverses), o.bindMatrix);
    if (o.isMesh) {
      o.frustumCulled = false;
      // transmission forces a second full-scene render pass: fake it with plain transparency
      for (const m of [].concat(o.material)) if (m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = Math.min(m.opacity ?? 1, 0.6); }
    }
  });
  return m;
}
export function nameTagTexture(name, canvasTex) {
  return canvasTex(512, 140, (g, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#25365c'; g.fillRect(0, 0, W, 38);
    g.fillStyle = '#fff'; g.font = '800 26px Arial'; g.textAlign = 'center'; g.fillText('HEAD NURSE', W / 2, 28);
    g.fillStyle = '#111'; let fs = 74; g.font = `900 ${fs}px Arial`;
    while (g.measureText(name).width > W - 30 && fs > 20) { fs -= 4; g.font = `900 ${fs}px Arial`; }
    g.textBaseline = 'middle'; g.fillText(name, W / 2, 92);
  });
}
export function applyNameTag(model, name, canvasTex) {
  model?.traverse((o) => {
    if (o.isMesh && o.name === 'NameTag') {
      o.material = o.material.clone();
      o.material.map?.dispose();
      o.material.map = nameTagTexture(name || 'Gertrude', canvasTex);
      o.material.needsUpdate = true;
    }
  });
}
// soft round contact shadow
let blobTex = null;
export function blobShadow(radius = 0.5, opacity = 0.45) {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1;
  return m;
}
