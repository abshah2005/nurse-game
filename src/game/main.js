// CODE BROWN — Phase 3 test build: hospital, movement, Head Nurse AI, hiding.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildLevel, updateDoors, createLightPool, roomAt, cullChunks } from './level.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createNurse, AI } from './nurse.js';
import { SPAWN, NURSE_START, BEDS } from './layout.js';
import { buildSpots, spotInReach, NOISE } from './hiding.js';
import { DIFFICULTY, applyDifficulty } from './difficulty.js';
import { instanceChar, applyNameTag, blobShadow } from '../render/characters.js';
import { createAnimator } from '../anim/humanoid-anim.js';
import { canvasTex } from '../models/props.js';

const $ = (id) => document.getElementById(id);
const store = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const settings = {
  name: store.get('codebrown.nurseName', 'Gertrude'),
  sensitivity: +store.get('codebrown.sens', '1'),
  invertY: store.get('codebrown.invertY', '0') === '1',
  mode: 'normal',
  debug: store.get('codebrown.debug', '0') === '1',
  difficulty: store.get('codebrown.difficulty', 'normal'),
};
if (!DIFFICULTY[settings.difficulty]) settings.difficulty = 'normal';
applyDifficulty(settings.difficulty);
window.__AI = AI;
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
  touchZone: $('touch'), btnRun: $('bRun'), btnLook: $('bLook'), btnCrouch: $('bCrouch'), btnAct: $('bAct'), btnBreath: $('bBreath'),
  showStick(x, y, dx, dy) { const s = $('stick'); s.style.display = 'block'; s.style.left = x + 'px'; s.style.top = y + 'px'; s.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; },
  hideStick() { $('stick').style.display = 'none'; },
  onUnlock() { if (playing) pause(); },
};
const input = createInput(canvas, ui);
const player = createPlayer(camera, level.colliders, SPAWN, settings);
player.teleport(SPAWN.x, SPAWN.z, SPAWN.yaw);
const spots = buildSpots(level);

// ---------------------------------------------------------------- noise
const world = { noises: [], onCatch: (r, s) => caught(r, s), onSpotted: () => { $('eye').classList.add('pop'); setTimeout(() => $('eye').classList.remove('pop'), 600); } };
function noise(x, z, r, kind) { world.noises.push({ x, z, r, kind }); if (settings.debug) ring(x, z, r); }
let stepPhase = 0;
player.onStumble = () => noise(player.x, player.z, 9, 'stumble');
player.onGasp = () => { noise(player.x, player.z, 6.5, 'gasp'); if (nurse && player.hide) nurse.heardBreath = player.hide; showHint('*GASP*'); };
level.onDoorOpen = (d, who) => { if (who === player && player.running) noise(d.x, d.z, 7, 'door'); };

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
    if (!b.patient) continue;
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
  nurse = createNurse(nm, na, level, { start: NURSE_START, spots, world });
  actors.push({ model: nm, anim: na, nurse: true });
  // debug: her vision cone on the floor
  const cone = new THREE.Mesh(new THREE.CircleGeometry(1, 32, Math.PI / 2 - AI.fov, AI.fov * 2), new THREE.MeshBasicMaterial({ color: '#ffd04d', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
  cone.rotation.x = -Math.PI / 2; cone.position.y = 0.03; cone.scale.setScalar(AI.range); cone.renderOrder = 2;
  cone.visible = settings.debug;
  nm.add(cone);
  nurse.cone = cone;
}

// ---------------------------------------------------------------- HUD
let roomName = '', roomTimer = 0;
function showRoom(name) { $('room').textContent = name; $('room').style.opacity = 1; roomTimer = 2.2; }
const REASONS_RUN = ['Running in the corridors', 'No running in MY hallways', 'Almost made it 🤡', 'Loitering near the exit', 'Being in the wrong ward at the wrong time'];
let strikes = 0, caughtT = 0, rings = [];
function caught(reason, spot) {
  if (state !== 'play') return;
  state = 'caught'; caughtT = 0;
  if (player.hide) { player.exitHide(); input.crouch = false; }
  const hx = nurse.x - player.x, hz = nurse.z - player.z;
  player.forceLook = { yaw: Math.atan2(-hx, -hz), pitch: -0.08 };
  // pull the player close to her
  const d = Math.hypot(hx, hz) || 1;
  player.x = nurse.x - (hx / d) * 1.05; player.z = nurse.z - (hz / d) * 1.05;
  player.shake = 0.8;
  $('flash').style.opacity = 1;
  strikes++;
  const near = Math.hypot(player.x - 44, player.z - 11.5) < 8;
  $('wReason').textContent = near ? 'Almost made it 🤡' : reason || REASONS_RUN[Math.floor(Math.random() * REASONS_RUN.length)];
  $('wBy').textContent = 'Head Nurse ' + settings.name;
  $('wStrike').textContent = strikes >= 3 ? 'Strike 3 of 3: YOU\u2019RE FIRED.' : `Strike ${strikes} of 3`;
  $('wDate').textContent = 'Night shift, 03:' + String(10 + Math.floor(Math.random() * 49)).padStart(2, '0');
  $('wBtn').textContent = strikes >= 3 ? 'Start over' : 'Back to work';
  $('writeup').classList.toggle('fired', strikes >= 3);
}
function afterWriteup() {
  $('writeup').hidden = true;
  if (strikes >= 3) strikes = 0;
  player.forceLook = null;
  player.teleport(SPAWN.x, SPAWN.z, SPAWN.yaw);
  player.stamina = 1; player.breath = 1;
  nurse.reset(NURSE_START.x, NURSE_START.z);
  state = 'play';
  start();
}
function showHint(t) { $('hint').textContent = t; $('hint').style.opacity = 1; clearTimeout(showHint.h); showHint.h = setTimeout(() => ($('hint').style.opacity = 0), 1400); }
function ring(x, z, r) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.06, r, 48), new THREE.MeshBasicMaterial({ color: '#5ad1ff', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.04, z); scene.add(m); rings.push([m, 0.6]);
}
function setMode(m) {
  settings.mode = m;
  $('sMode').value = m;
  nurse?.setMode(m);
}

// ---------------------------------------------------------------- menus
let playing = false, state = 'play';
function start() {
  if (state === 'caught') return;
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
  $('sDebug').checked = settings.debug;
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
$('sDebug').checked = settings.debug;
$('sDebug').addEventListener('change', (e) => { settings.debug = e.target.checked; store.set('codebrown.debug', e.target.checked ? '1' : '0'); if (nurse) nurse.cone.visible = settings.debug; });
$('wBtn').addEventListener('click', afterWriteup);
function setDifficulty(k) {
  settings.difficulty = k; store.set('codebrown.difficulty', k);
  const d = applyDifficulty(k);
  for (const id of ['sDiff', 'tDiff']) $(id).value = k;
  $('diffDesc').textContent = d.desc;
  if (nurse?.cone) nurse.cone.scale.setScalar(AI.range);
}
for (const id of ['sDiff', 'tDiff']) {
  $(id).innerHTML = Object.entries(DIFFICULTY).map(([k, d]) => `<option value="${k}">${d.label}</option>`).join('');
  $(id).addEventListener('change', (e) => setDifficulty(e.target.value));
}
setDifficulty(settings.difficulty);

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
  if (playing && state === 'play') {
    // interact: hide / get out
    if (input.action) {
      if (player.hide) { const s = player.hide; player.exitHide(); input.crouch = false; noise(player.x, player.z, NOISE[s.type], 'hide'); }
      else { const s = spotInReach(spots, player); if (s) { player.enterHide(s); noise(s.x, s.z, NOISE[s.type], 'hide'); nurse?.playerHid(player, s); } }
    }
    player.update(dt, input);
    // footsteps make noise
    if (!player.hide && player.speed > 0.4) {
      stepPhase += player.speed * dt;
      const stride = player.running ? 1.6 : 1.2;
      if (stepPhase > stride) { stepPhase = 0; noise(player.x, player.z, player.crouch ? 0.8 : player.running ? 10 : 4, 'step'); }
    }
    nurse?.update(dt, t, player);
    world.noises.length = 0;
  } else if (state === 'caught') {
    caughtT += dt;
    player.update(dt, input);
    nurse?.update(dt, t, player);
    if (caughtT > 0.5) $('flash').style.opacity = 0;
    if (caughtT > 1.7 && $('writeup').hidden) { $('writeup').hidden = false; if (document.pointerLockElement) document.exitPointerLock(); }
  } else {
    // idle camera behind the menus
    player.update(0, { consumeLook: () => ({ x: 0, y: 0 }), move: { x: 0, y: 0 }, lookBack: false });
  }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r[1] -= dt; r[0].material.opacity = r[1]; if (r[1] <= 0) { scene.remove(r[0]); r[0].geometry.dispose(); rings.splice(i, 1); } }
  const agents = player.hide ? [] : [player];
  if (nurse) agents.push(nurse);
  updateDoors(level, agents, dt);
  updateLights(camera, dt, t);
  cullChunks(level, player.hide ? player.hide.cam.x : player.x, player.hide ? player.hide.cam.z : player.z, 22);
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
  // prompts
  const exit = level.doors.find((d) => d.exit);
  const reach = !player.hide && state === 'play' ? spotInReach(spots, player) : null;
  let prompt = '';
  if (player.hide) prompt = '';
  else if (reach) prompt = (isTouch ? '✋ ' : 'E · ') + reach.label;
  else if (Math.hypot(player.x - exit.x, player.z - exit.z) < 1.6) prompt = '🔒 Staff exit: you need the keycard (Phase 4)';
  else {
    const crouchSpot = spots.find((s) => s.crouchOnly && Math.hypot(s.x - player.x, s.z - player.z) < 1.4 && !player.crouch);
    if (crouchSpot) prompt = (isTouch ? 'CROUCH' : 'C') + ' to hide under the bed';
  }
  $('prompt').textContent = prompt;
  $('prompt').style.opacity = prompt ? 1 : 0;
  $('bAct').style.display = isTouch && (reach || player.hide) ? 'grid' : 'none';
  $('bAct').textContent = player.hide ? 'OUT' : '✋';
  // hiding overlay + breath
  const hfx = $('hideFx');
  hfx.className = player.hide ? 'on ' + player.hide.type : '';
  $('breath').style.opacity = player.hide ? 1 : 0;
  $('breath').firstElementChild.style.width = player.breath * 100 + '%';
  $('breath').classList.toggle('holding', player.holding);
  $('hideTip').style.opacity = player.hide ? 1 : 0;
  const close = player.hide && nurse && Math.hypot(nurse.x - player.x, nurse.z - player.z) < 4.5;
  $('hideTip').textContent = close && !player.holding ? '⚠ SHE\u2019S CLOSE: HOLD YOUR BREATH!' : isTouch ? 'Hold 🫁 to hold your breath · OUT to get out' : 'Hold SPACE to hold your breath · E to get out';
  $('hideTip').style.color = close && !player.holding ? '#ffb347' : '#cfe';
  $('bBreath').style.display = isTouch && player.hide ? 'grid' : 'none';
  ['bRun', 'bLook', 'bCrouch'].forEach((id) => ($(id).style.visibility = player.hide ? 'hidden' : 'visible'));
  // her awareness
  if (nurse) {
    const chasing = ['alert', 'chase'].includes(nurse.state) || nurse.state === 'checkGo' && nurse.knownSpot;
    const eye = $('eye');
    eye.style.opacity = chasing || nurse.susp > 0.03 || ['search', 'checking', 'checkGo', 'toLast'].includes(nurse.state) ? 1 : 0;
    eye.classList.toggle('chase', chasing);
    eye.style.setProperty('--s', chasing ? 1 : nurse.susp);
    $('modeTxt').textContent = nurse.label();
  }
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
window.__game = { player, level, camera, scene, renderer, setMode, start, pause, nurse: () => nurse, settings, spots, world, noise, input, ready: () => !!nurse, state: () => state, strikes: () => strikes };
