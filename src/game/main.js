// CODE BROWN — Phase 2 test build: hospital map + first-person movement.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildLevel, updateDoors, createLightPool, roomAt, cullChunks } from './level.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createNurse } from './nurse.js';
import { SPAWN, NURSE_START, PATROL, BEDS } from './layout.js';
import { instanceChar, applyNameTag, blobShadow } from '../render/characters.js';
import { createAnimator } from '../anim/humanoid-anim.js';
import { canvasTex } from '../models/props.js';

const $ = (id) => document.getElementById(id);
const store = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const settings = {
  name: store.get('codebrown.nurseName', 'Gertrude'),
  sensitivity: +store.get('codebrown.sens', '1'),
  invertY: store.get('codebrown.invertY', '0') === '1',
  mode: 'patrol',
};
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) { document.body.classList.add('touch'); $('keysDesk').hidden = true; $('keysTouch').hidden = false; }

// ---------------------------------------------------------------- renderer
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 0.95;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#03090b');
scene.fog = new THREE.Fog('#03090b', 6, 24);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.1;
scene.add(new THREE.HemisphereLight('#7fa8c4', '#1a2224', 0.22));
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 60);
scene.add(camera);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- world
const level = buildLevel(scene, isTouch ? { seg: 1, k: 0.5 } : { seg: 2, k: 0.65 });
const updateLights = createLightPool(scene, level, isTouch ? 6 : 8);

const ui = {
  touchZone: $('touch'), btnRun: $('bRun'), btnLook: $('bLook'), btnCrouch: $('bCrouch'), btnAct: $('bAct'),
  showStick(x, y, dx, dy) { const s = $('stick'); s.style.display = 'block'; s.style.left = x + 'px'; s.style.top = y + 'px'; s.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; },
  hideStick() { $('stick').style.display = 'none'; },
  onUnlock() { if (playing) pause(); },
};
const input = createInput(canvas, ui);
const player = createPlayer(camera, level.colliders, SPAWN, settings);
player.teleport(SPAWN.x, SPAWN.z, SPAWN.yaw);

// ---------------------------------------------------------------- characters
const actors = []; // {model, anim, x, z}
let nurse = null;
const CHAR_IDS = ['matron', 'kid', 'grandpa', 'bob', 'ivlady', 'frank'];
const sizes = { matron: 3.0, kid: 2.0, grandpa: 1.8, bob: 1.9, ivlady: 2.4, frank: 1.7 };
const got = {};
function progress(id, e) {
  got[id] = e.total ? e.loaded / e.total : Math.min(0.99, e.loaded / (sizes[id] * 1048576));
  const tot = CHAR_IDS.reduce((s, k) => s + (got[k] || 0) * sizes[k], 0), all = CHAR_IDS.reduce((s, k) => s + sizes[k], 0);
  $('loadbar').firstElementChild.style.width = Math.round((tot / all) * 100) + '%';
  $('loadtxt').textContent = `Loading characters… ${(tot).toFixed(1)} / ${all.toFixed(1)} MB`;
}
async function loadCharacters() {
  const models = await Promise.all(CHAR_IDS.map((id) => instanceChar(id, progress)));
  const byId = Object.fromEntries(CHAR_IDS.map((id, i) => [id, models[i]]));
  // patients in their beds
  for (const b of BEDS) {
    const m = byId[b.patient];
    const anim = createAnimator(m, b.patient);
    const sc = anim.params.scale, hipsY = anim.bones.hips.userData.restPos.y;
    if (b.pose === 'lieBed') { m.position.set(b.x, 0.6, b.z + 0.85 * sc + 0.05); anim.params.lift = 0.28; }
    else m.position.set(b.x, 0.76 - (hipsY - 0.12 * sc), b.z - 0.42);
    anim.play(b.pose, 0);
    anim.state.prev = null;
    scene.add(m);
    actors.push({ model: m, anim, x: b.x, z: b.z, phase: Math.random() * 10 });
  }
  // the Head Nurse
  const nm = byId.matron;
  applyNameTag(nm, settings.name, canvasTex);
  const na = createAnimator(nm, 'matron');
  const shadow = blobShadow(0.55, 0.5);
  nm.add(shadow);
  scene.add(nm);
  nurse = createNurse(nm, na, level, { start: NURSE_START, patrol: PATROL });
  nurse.onCatch = caught;
  actors.push({ model: nm, anim: na, nurse: true });
}

// ---------------------------------------------------------------- HUD
let roomName = '', roomTimer = 0;
function showRoom(name) { $('room').textContent = name; $('room').style.opacity = 1; roomTimer = 2.2; }
function caught() {
  $('flash').style.opacity = 1;
  player.shake = 0.6;
  setTimeout(() => { $('flash').style.opacity = 0; }, 1200);
  setTimeout(() => { nurse.reset(NURSE_START.x, NURSE_START.z); }, 600);
}
const modeLabel = { patrol: 'patrolling', chase: 'CHASING YOU', frozen: 'frozen' };
function setMode(m) {
  settings.mode = m;
  $('sMode').value = m;
  $('modeTxt').textContent = modeLabel[m];
  nurse?.setMode(m);
}

// ---------------------------------------------------------------- menus
let playing = false;
function start() {
  $('title').hidden = true; $('pause').hidden = true;
  playing = true;
  input.requestLock();
}
function pause() {
  playing = false;
  $('pause').hidden = false;
  $('sName').value = settings.name;
  $('sSens').value = settings.sensitivity;
  $('sInv').checked = settings.invertY;
  $('sMode').value = settings.mode;
  $('stats').textContent = `${renderer.info.render.calls} draw calls · ${Math.round(renderer.info.render.triangles / 1000)}k triangles · ${fps.toFixed(0)} fps`;
  if (document.pointerLockElement) document.exitPointerLock();
}
$('startBtn').addEventListener('click', start);
$('resumeBtn').addEventListener('click', start);
$('pauseBtn').addEventListener('click', pause);
$('respawnBtn').addEventListener('click', () => { player.teleport(SPAWN.x, SPAWN.z, SPAWN.yaw); start(); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' && playing && isTouch) pause(); if (e.code === 'KeyP') playing ? pause() : start(); });
$('sName').addEventListener('input', (e) => { settings.name = e.target.value.trim() || 'Gertrude'; store.set('codebrown.nurseName', settings.name); if (nurse) applyNameTag(actors.find((a) => a.nurse).model, settings.name, canvasTex); });
$('sSens').addEventListener('input', (e) => { settings.sensitivity = +e.target.value; store.set('codebrown.sens', settings.sensitivity); });
$('sInv').addEventListener('change', (e) => { settings.invertY = e.target.checked; store.set('codebrown.invertY', e.target.checked ? '1' : '0'); });
$('sMode').addEventListener('change', (e) => setMode(e.target.value));

// ---------------------------------------------------------------- loop
const timer = new THREE.Timer();
let fps = 60, t = 0;
function loop() {
  requestAnimationFrame(loop);
  timer.update();
  const dt = Math.min(timer.getDelta(), 1 / 20);
  t += dt;
  fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  input.update();
  if (playing) {
    player.update(dt, input);
    nurse?.update(dt, t, player);
  } else {
    // idle camera sway behind the menus
    player.update(0, { consumeLook: () => ({ x: 0, y: 0 }), move: { x: 0, y: 0 }, lookBack: false });
  }
  const agents = [player];
  if (nurse) agents.push(nurse);
  updateDoors(level, agents, dt);
  updateLights(camera, dt, t);
  cullChunks(level, player.x, player.z, 22);
  for (const a of actors) {
    const d = a.nurse ? 0 : Math.hypot(a.x - player.x, a.z - player.z);
    a.model.visible = d < 21;
    if (d > 14) continue;
    a.anim.update(dt);
  }
  // HUD
  const r = roomAt(player.x, player.z);
  if (r && r.name !== roomName) { roomName = r.name; if (playing) showRoom(r.name); }
  if (roomTimer > 0 && (roomTimer -= dt) <= 0) $('room').style.opacity = 0;
  $('stam').style.opacity = player.stamina < 0.98 ? 1 : 0;
  $('stam').firstElementChild.style.width = player.stamina * 100 + '%';
  $('stam').classList.toggle('tired', player.exhausted);
  $('lbv').style.opacity = player.lookBack * 0.8;
  const exit = level.doors.find((d) => d.exit);
  const nearExit = Math.hypot(player.x - exit.x, player.z - exit.z) < 1.6;
  $('prompt').textContent = nearExit ? '🔒 Staff exit: you need the keycard (Phase 4)' : '';
  $('prompt').style.opacity = nearExit ? 1 : 0;
  renderer.render(scene, camera);
}

// boot
const restore = (d = {}) => { if (d.x !== undefined) player.teleport(d.x, d.z, d.yaw); };
window.claude?.hot?.ready ? window.claude.hot.ready(restore) : restore(window.claude?.hot?.data ?? {});
window.claude?.hot?.snapshot?.(() => ({ x: player.x, z: player.z, yaw: player.yaw }));
loop();
loadCharacters().then(() => {
  setMode(settings.mode);
  $('loadbar').firstElementChild.style.width = '100%';
  $('loadtxt').textContent = 'Ready.';
  $('startBtn').disabled = false;
  $('startBtn').textContent = isTouch ? '▶ Start' : '▶ Click to start';
}).catch((e) => { $('loadtxt').textContent = 'Could not load the characters: ' + e.message; });
window.__game = { player, level, camera, scene, renderer, setMode, start, pause, nurse: () => nurse, settings, ready: () => !!nurse };
