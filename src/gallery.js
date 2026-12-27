// Phase 1 model gallery.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createStage, enableShadows } from './render/stage.js';
import { createAnimator } from './anim/humanoid-anim.js';
import { ITEMS, PROPS, hospitalBed, swingDoor, canvasTex } from './models/props.js';

const $ = (id) => document.getElementById(id);
const store = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

const CHARS = [
  { id: 'matron', title: 'Head Nurse', line: 'The boss. Hunts you all night.', desc: 'Enormous hips with spring jiggle, cat-eye glasses on a gold chain, clipboard, fob watch, squeaky clogs. Her name tag shows the name you type below.',
    clips: [['idle', 'Idle'], ['walk', 'Patrol walk'], ['run', 'Chase run'], ['stuck', 'Stuck in door'], ['shout', 'Spotted you!'], ['grab', 'Caught you'], ['search', 'Searching'], ['sleep', 'Asleep (💉)'], ['rest', 'Rest pose']] },
  { id: 'intern', title: 'You (Intern)', line: 'The player. Scared.', desc: 'Teal scrubs, scrub cap, stethoscope, ID badge. In game you mostly see your hands (first person); the full body is used for the caught replay.',
    clips: [['nurseIdle', 'Nervous idle'], ['sneak', 'Crouch sneak'], ['sprint', 'Panic sprint'], ['rest', 'Rest pose']] },
  { id: 'grandpa', title: 'Grandpa', line: 'Bed 2 · spits out pills', desc: 'Skinny, bald, enormous white moustache, very judgemental eyebrows.', clips: [['bed:sitBed', 'In bed'], ['nurseIdle', 'Standing'], ['rest', 'Rest pose']] },
  { id: 'kid', title: 'Screaming Kid', line: 'Bed 1 · calm them down', desc: 'Arm in a doodled cast, teddy in hand, mouth permanently open. The scream brings the Head Nurse running.', clips: [['tantrum', 'Tantrum'], ['bed:sitBed', 'In bed'], ['rest', 'Rest pose']] },
  { id: 'bob', title: 'Bedpan Bob', line: 'Bed 3 · bedpan, NOW', desc: 'Big belly, sweaty red face, comb-over and stubble. Embarrassed "o" mouth.', clips: [['bed:lieBed', 'In bed'], ['nurseIdle', 'Standing'], ['rest', 'Rest pose']] },
  { id: 'ivlady', title: 'IV Lady', line: 'Bed 4 · new IV bag', desc: 'Hair curlers, fluffy pink robe, fuzzy slippers, cannula on her hand. Never stops talking.', clips: [['bed:sitBed', 'In bed'], ['nurseIdle', 'Standing'], ['rest', 'Rest pose']] },
  { id: 'frank', title: 'Flatline Frank', line: 'ICU · defibrillator QTE', desc: 'Pale, eyes shut, wired up with ECG electrodes, gown open at the chest.', clips: [['bed:lieBed', 'In bed'], ['rest', 'Rest pose']] },
];

// ---------- stage ----------
const canvas = $('c');
const st = createStage(canvas, { fov: 32, exposure: 1.05 });
const { scene, camera, renderer } = st;
scene.background = new THREE.Color('#0c2226');
scene.fog = new THREE.Fog('#0c2226', 12, 30);
const floorTex = canvasTex(512, 512, (g, W, H) => {
  g.fillStyle = '#5d706d'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const v = 112 + ((i * 7 + j * 13) % 5) * 5;
    g.fillStyle = `rgb(${v - 14},${v + 6},${v})`;
    g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
    if ((i + j) % 3 === 0) { g.fillStyle = 'rgba(80,110,105,.08)'; g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
  }
}, { repeat: [12, 12] });
const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 96), new THREE.MeshPhysicalMaterial({ map: floorTex, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
// cyclorama backdrop
const cyc = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 8, 96, 1, true, Math.PI * 0.6, Math.PI * 0.8), new THREE.MeshStandardMaterial({ color: '#1b4a4f', roughness: 0.95, side: THREE.BackSide }));
cyc.position.set(0, 4, 0);
scene.add(cyc);
st.key.shadow.camera.left = -4; st.key.shadow.camera.right = 4; st.key.shadow.camera.top = 3; st.key.shadow.camera.bottom = -1;
st.key.shadow.camera.updateProjectionMatrix();
const spot = new THREE.SpotLight('#cfefff', 18, 12, 0.6, 0.6, 1.5);
spot.position.set(0, 5.5, 1.5);
scene.add(spot, spot.target);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.2;
controls.minDistance = 0.25;
controls.maxDistance = 14;
controls.maxPolarAngle = Math.PI * 0.53;

const root = new THREE.Group();
scene.add(root);

// ---------- loading ----------
const loader = new GLTFLoader();
const glbCache = new Map();
function loadChar(id) {
  if (!glbCache.has(id)) {
    glbCache.set(id, new Promise((res, rej) => loader.load(`assets/models/${id}.glb`, (g) => res(g), (e) => {
      if (e.total) $('loading').textContent = `Loading ${id}… ${Math.round((e.loaded / e.total) * 100)}%`;
      else $('loading').textContent = `Loading ${id}… ${(e.loaded / 1048576).toFixed(1)} MB`;
    }, rej)));
  }
  return glbCache.get(id);
}
async function instance(id) {
  const g = await loadChar(id);
  const m = g.scene.clone(true);
  // SkinnedMesh clone needs rebinding to cloned bones
  const bones = {};
  m.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  m.traverse((o) => {
    if (o.isSkinnedMesh) {
      const sk = o.skeleton;
      const nb = sk.bones.map((b) => bones[b.name]);
      o.bind(new THREE.Skeleton(nb, sk.boneInverses), o.bindMatrix);
    }
  });
  enableShadows(m);
  return m;
}

// ---------- name tag ----------
let nurseName = store.get('codebrown.nurseName', 'Gertrude');
$('nname').value = nurseName;
function nameTagTexture(name) {
  return canvasTex(512, 140, (g, W, H) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#25365c'; g.fillRect(0, 0, W, 38);
    g.fillStyle = '#fff'; g.font = '800 26px Arial'; g.textAlign = 'center'; g.fillText('HEAD NURSE', W / 2, 28);
    g.fillStyle = '#111'; let fs = 74; g.font = `900 ${fs}px Arial`;
    while (g.measureText(name).width > W - 30 && fs > 20) { fs -= 4; g.font = `900 ${fs}px Arial`; }
    g.textBaseline = 'middle'; g.fillText(name, W / 2, 92);
  });
}
function applyName(model) {
  model?.traverse((o) => {
    if (o.isMesh && o.name === 'NameTag') {
      o.material = o.material.clone();
      o.material.map?.dispose();
      o.material.map = nameTagTexture(nurseName || 'Gertrude');
      o.material.needsUpdate = true;
    }
  });
}

// ---------- current view ----------
let cur = { kind: 'chars', id: 'matron', clip: 'idle' };
let actors = []; // {model, anim}
let extras = [];
let zzz = null;

function clearRoot() {
  root.clear();
  actors = [];
  extras = [];
  zzz = null;
}
function frame(obj, o = {}) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const h = Math.max(size.y, size.x * 0.75, 0.25);
  const dist = (o.dist ?? 1.15) * h / Math.tan((camera.fov * Math.PI) / 360);
  const ty = o.ty ?? c.y;
  controls.target.set(c.x, ty, c.z);
  const az = o.az ?? 0.45, el = o.el ?? 0.12;
  camera.position.set(c.x + Math.sin(az) * dist * Math.cos(el), ty + dist * Math.sin(el), c.z + Math.cos(az) * dist * Math.cos(el));
  controls.update();
}

async function showChar(id, clip) {
  const def = CHARS.find((c) => c.id === id);
  clip = clip ?? def.clips[0][0];
  $('loading').style.display = 'grid';
  $('loading').textContent = `Loading ${def.title}…`;
  const model = await instance(id);
  if (cur.id !== id) return;
  clearRoot();
  $('loading').style.display = 'none';
  root.add(model);
  if (id === 'matron') applyName(model);
  const anim = createAnimator(model, id);
  anim.params.wiggle = +$('wig').value;
  anim.params.jiggle = +$('jig').value;
  actors.push({ model, anim, id });
  setClip(clip, true);
  frameChar(model, id, clip);
  info(def.title, def.desc, model);
  renderClips(def.clips, clip);
  $('nurseRow').style.display = id === 'matron' ? 'flex' : 'none';
}

function frameChar(model, id, clip) {
  if (clip && clip.startsWith('bed:')) return frame(root, { dist: 0.62, el: 0.42, az: 0.9, ty: 0.95 });
  if (clip === 'sleep') return frame(model, { dist: 1.3, el: 0.55, az: 0.7, ty: 0.3 });
  frame(model, { ty: id === 'kid' ? 0.5 : 0.86, dist: 0.95, el: 0.1 });
}

function setClip(clip, initial) {
  cur.clip = clip;
  const a = actors[0];
  if (!a) return;
  // remove situational extras
  for (const e of extras) root.remove(e);
  extras = [];
  zzz = null;
  a.model.position.set(0, 0, 0);
  a.model.rotation.set(0, 0, 0);
  const hipsY = a.anim.bones.hips.userData.restPos.y;
  if (clip.startsWith('bed:')) {
    const pose = clip.slice(4);
    const bed = hospitalBed();
    bed.rotation.y = Math.PI;
    root.add(bed); extras.push(bed);
    a.anim.play(pose, initial ? 0 : 0.3);
    if (pose === 'lieBed') { a.model.position.set(0, 0.6, 0.85 * a.anim.params.scale + 0.05); a.anim.params.lift = 0.28; }
    else { a.model.position.set(0, 0.76 - (hipsY - 0.12 * a.anim.params.scale), -0.42); }
    a.anim.state.prev = null; a.anim.state.fade = 1;
  } else {
    a.anim.play(clip, initial ? 0 : 0.35);
    if (clip === 'stuck') {
      const door = swingDoor({ narrow: true, open: -1.4 });
      door.position.set(0, 0, -0.05);
      root.add(door); extras.push(door);
    }
    if (clip === 'sleep') {
      zzz = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const t = canvasTex(128, 128, (g) => { g.fillStyle = '#ffffff'; g.font = '900 100px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 64, 64); });
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
        s.scale.setScalar(0.12 + i * 0.05);
        s.userData.i = i;
        zzz.add(s);
      }
      root.add(zzz); extras.push(zzz);
    }
  }
  document.querySelectorAll('#clips .chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.clip === clip)));
  if (!initial && (clip.startsWith('bed:') || clip === 'sleep' || cur.lastFramed?.startsWith?.('bed:') || cur.lastFramed === 'sleep')) frameChar(a.model, a.id, clip);
  cur.lastFramed = clip;
  snap();
}

function renderClips(clips, active) {
  $('clips').innerHTML = '<label>Animation</label>' + clips.map(([k, l]) => `<button class="chip" data-clip="${k}" aria-pressed="${k === active}">${l}</button>`).join('');
  $('ctrls').style.display = clips.length ? 'flex' : 'none';
}

function info(title, desc, obj) {
  $('iname').textContent = title;
  $('idesc').textContent = desc;
  let tris = 0;
  obj?.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  $('istats').textContent = tris ? `${Math.round(tris).toLocaleString()} triangles` : '';
}

function showThing(list, id) {
  const e = list.find((x) => x[0] === id);
  clearRoot();
  $('loading').style.display = 'none';
  const obj = e[2]();
  root.add(obj);
  const isItem = list === ITEMS;
  if (isItem && obj.userData.size < 0.7) {
    // little pedestal for small items
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.6, 48), new THREE.MeshPhysicalMaterial({ color: '#d9e4e1', roughness: 0.4, clearcoat: 0.5 }));
    ped.position.y = 0.3; ped.castShadow = ped.receiveShadow = true;
    root.add(ped); extras.push(ped);
    obj.position.y = 0.6;
    obj.scale.setScalar(Math.min(3, 0.3 / obj.userData.size * 1.6));
  }
  frame(obj, { dist: 0.75, ty: obj.userData.focusY ?? undefined, el: 0.25 });
  info(e[1], e[3], obj);
  renderClips([], null);
  $('nurseRow').style.display = 'none';
}

async function lineup() {
  cur = { kind: 'lineup', id: 'lineup' };
  markList();
  $('loading').style.display = 'grid';
  const order = ['intern', 'grandpa', 'kid', 'matron', 'bob', 'ivlady', 'frank'];
  const models = await Promise.all(order.map((id) => instance(id)));
  if (cur.id !== 'lineup') return;
  clearRoot();
  $('loading').style.display = 'none';
  models.forEach((m, i) => {
    const id = order[i];
    m.position.x = (i - 3) * 0.95;
    m.position.z = id === 'matron' ? 0.3 : 0;
    root.add(m);
    if (id === 'matron') applyName(m);
    const anim = createAnimator(m, id);
    anim.play(id === 'matron' ? 'idle' : id === 'kid' ? 'tantrum' : id === 'intern' ? 'nurseIdle' : 'nurseIdle', 0);
    anim.params.wiggle = +$('wig').value; anim.params.jiggle = +$('jig').value;
    actors.push({ model: m, anim, id });
  });
  frame(root, { dist: 0.3, ty: 0.85, az: 0.0, el: 0.06 });
  info('The cast', 'Everyone in the game, to scale. Head Nurse in the middle, obviously.', root);
  renderClips([], null);
  $('nurseRow').style.display = 'flex';
}

// ---------- list / tabs ----------
let tab = 'chars';
function renderList() {
  const rows = tab === 'chars' ? CHARS.map((c) => [c.id, c.title, c.line]) : (tab === 'items' ? ITEMS : PROPS).map((x) => [x[0], x[1], x[3]]);
  $('list').innerHTML = rows.map(([id, t, l]) => `<button data-id="${id}"><b>${t}</b><span>${l}</span></button>`).join('');
  markList();
}
function markList() {
  document.querySelectorAll('#list button').forEach((b) => b.setAttribute('aria-current', String(cur.kind === tab && b.dataset.id === cur.id)));
}
function select(kind, id, clip) {
  cur = { kind, id, clip };
  markList();
  if (kind === 'chars') showChar(id, clip);
  else showThing(kind === 'items' ? ITEMS : PROPS, id);
  snap();
}
for (const [btn, t] of [['t-chars', 'chars'], ['t-items', 'items'], ['t-props', 'props']]) {
  $(btn).addEventListener('click', () => {
    tab = t;
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.id === btn)));
    renderList();
  });
}
$('list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) select(tab, b.dataset.id); });
$('list').addEventListener('keydown', (e) => {
  if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const bs = [...document.querySelectorAll('#list button')];
  const i = bs.indexOf(document.activeElement);
  const n = bs[Math.max(0, Math.min(bs.length - 1, i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1)))];
  if (n) { e.preventDefault(); n.focus(); n.scrollIntoView({ block: 'nearest', inline: 'nearest' }); select(tab, n.dataset.id); }
});
$('clips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) setClip(b.dataset.clip); });
$('nname').addEventListener('input', (e) => {
  nurseName = e.target.value.trim() || 'Gertrude';
  store.set('codebrown.nurseName', nurseName);
  for (const a of actors) if (a.id === 'matron') applyName(a.model);
  snap();
});
$('wig').addEventListener('input', (e) => actors.forEach((a) => (a.anim.params.wiggle = +e.target.value)));
$('jig').addEventListener('input', (e) => actors.forEach((a) => (a.anim.params.jiggle = +e.target.value)));
$('spin').addEventListener('click', (e) => { controls.autoRotate = !controls.autoRotate; e.currentTarget.setAttribute('aria-pressed', String(controls.autoRotate)); });
$('lineup').addEventListener('click', lineup);
$('camFace').addEventListener('click', () => {
  const a = actors.find((x) => x.id === cur.id) || actors[0];
  if (!a) return;
  const head = a.anim.bones.head;
  const p = new THREE.Vector3(); head.getWorldPosition(p);
  controls.target.copy(p).add(new THREE.Vector3(0, 0.07 * a.anim.params.scale, 0));
  camera.position.copy(controls.target).add(new THREE.Vector3(0.25, 0.04, 0.75).multiplyScalar(a.anim.params.scale * (a.id === 'kid' ? 1.1 : 1)));
  controls.update();
});
$('camFull').addEventListener('click', () => { if (cur.kind === 'chars' && actors[0]) frame(actors[0].model, { ty: cur.id === 'kid' ? 0.6 : 0.9, dist: 0.62 }); else if (root.children[0]) frame(root.children[0], { dist: 0.75, el: 0.25 }); });

// ---------- hot reload state ----------
function snap() { window.claude?.hot?.snapshot?.(() => ({ kind: cur.kind, id: cur.id, clip: cur.clip, tab })); }

// ---------- loop ----------
const clock = new THREE.Clock();
function resize() { st.resize(); }
new ResizeObserver(resize).observe(canvas);
resize();
function loop() {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  const t = clock.elapsedTime;
  for (const a of actors) a.anim.update(dt);
  if (zzz && actors[0]) {
    const head = actors[0].anim.bones.head;
    const p = new THREE.Vector3(); head.getWorldPosition(p);
    zzz.children.forEach((s) => {
      const k = (t * 0.5 + s.userData.i / 3) % 1;
      s.position.set(p.x + 0.1 + k * 0.25, p.y + 0.15 + k * 0.5, p.z + Math.sin(k * 6) * 0.05);
      s.material.opacity = Math.sin(k * Math.PI);
    });
  }
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();

// boot
function start(d = {}) {
  tab = d.tab ?? 'chars';
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.id === 't-' + tab)));
  renderList();
  if (d.kind === 'lineup') lineup();
  else select(d.kind ?? 'chars', d.id ?? 'matron', d.clip);
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
window.__gallery = { select, setClip, lineup, camera, controls, frame, actors: () => actors, cur: () => cur };
window.__ready = true;
