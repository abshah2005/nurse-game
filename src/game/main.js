// CODE BROWN — Phase 5 test build: sound, voice notes, intensity, polish.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildLevel, updateDoors, createLightPool, roomAt, cullChunks } from './level.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createNurse, AI } from './nurse.js';
import { SPAWN, NURSE_START, BEDS, PUNCH_CLOCK, DRUG_FRIDGE, WET_SIGNS } from './layout.js';
import { createItems, ITEMS, USE_KEYS } from './items.js';
import { createTasks } from './tasks.js';
import { createAudio } from './audio.js';
import { createVoices } from './voices.js';
import { losClear } from './level.js';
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
  volume: (() => { try { return { master: 0.9, music: 0.7, sfx: 0.9, voice: 1, ...JSON.parse(store.get('codebrown.volume', '{}')) }; } catch { return { master: 0.9, music: 0.7, sfx: 0.9, voice: 1 }; } })(),
  subtitles: store.get('codebrown.subs', '1') === '1',
  shake: store.get('codebrown.shake', '1') === '1',
  calm: store.get('codebrown.calm', '0') === '1', // reduce flashing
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
  onUnlock() { if (playing && !tasks.active && state === 'play') pause(); },
};
const input = createInput(canvas, ui);
const player = createPlayer(camera, level.colliders, SPAWN, settings);
player.teleport(SPAWN.x, SPAWN.z, SPAWN.yaw);
const spots = buildSpots(level);

// ---------------------------------------------------------------- noise
const world = { noises: [], onCatch: (r, s) => caught(r, s), onSpotted: () => { $('eye').classList.add('pop'); setTimeout(() => $('eye').classList.remove('pop'), 600); } };
function noise(x, z, r, kind = '') { world.noises.push({ x, z, r, kind }); if (settings.debug) ring(x, z, r); sound(x, z, r, kind); }
// what you hear for each noise she can hear
function sound(x, z, r, kind) {
  if (!audio.ready) return;
  const pos = [x, 1, z];
  const [k, sub] = kind.split(':');
  switch (k) {
    case 'step': audio.play('step', null, r > 6 ? 'run' : r < 1 ? 'crouch' : 'walk'); break;
    case 'door': break; // handled by onDoorOpen
    case 'donut': audio.play('plop', [x, 0.2, z]); break;
    case 'slip': audio.play('slipSqueak'); break;
    case 'stumble': audio.play('hipcheck'); break;
    case 'clock': audio.play('clockPunch', [x, 1.3, z]); break;
    case 'hide': audio.play(sub === 'locker' ? 'clank' : 'rustle', pos); break;
    case 'scream': if (voices.play('scream', 'kid', { pos }) !== true) audio.play('kidScream', pos); break;
    case 'spit': audio.play('plop', [x, 1, z]); break;
    case 'spill': audio.play('splash', [x, 0.8, z]); break;
    case 'shock': audio.play('zap', pos); break;
    case 'bell': audio.play('ding', [x, 1.4, z]); break;
    case 'splash': audio.play('splash', [x, 0.1, z]); break;
    case 'thud': audio.play('pssht'); break;
    case 'gasp': audio.play('gasp'); break;
  }
}
let stepPhase = 0;
player.onStumble = () => noise(player.x, player.z, 9, 'stumble');
player.onGasp = () => { noise(player.x, player.z, 6.5, 'gasp'); if (nurse && player.hide) nurse.heardBreath = player.hide; showHint('*GASP*'); };
level.onDoorOpen = (d, who) => { audio.play('door', [d.x, 1.2, d.z], !!who.running); if (who === player && player.running) noise(d.x, d.z, 7, 'door'); };

// ---------------------------------------------------------------- Phase 5: audio + voice notes
const audio = createAudio(settings);
let subT = 0;
const voices = createVoices(audio, { onSubtitle: (text, dur) => { if (!settings.subtitles || !text) return; $('subs').innerHTML = `<b>${settings.name.replace(/[<>&]/g, '')}:</b> ${text.replace(/[<>&]/g, '')}`; $('subs').style.opacity = 1; subT = dur + 0.6; } });
voices.load();
// her voice line for a moment, with a synthesized fallback when you haven't recorded one
function say(cat, fallback) {
  const r = voices.play('voice', cat);
  if (r === false && fallback) audio.play('grunt', fallback);
  return r;
}
function meme(cat) { voices.play('meme', cat); }

// ---------------------------------------------------------------- Phase 4: items, tasks, shift
const items = createItems(scene, level);
world.items = items;
const SHIFT_LEN = { easy: 16 * 60, normal: 12 * 60, hard: 10 * 60 };
const run = { time: 0, punched: false, fridge: false, stats: { spotted: 0, injections: 0, donuts: 0, puddles: 0, slips: 0 } };
const tasks = createTasks({
  noise, toast,
  onAllDone: () => { toast('✅ Rounds done! Clock out at the timesheet (east end of the main corridor).', 4); },
});
tasks.diff = 1;
world.onSpotted = () => { run.stats.spotted++; $('eye').classList.add('pop'); setTimeout(() => $('eye').classList.remove('pop'), 600); };
world.onSlip = () => { run.stats.slips++; toast('💥 She SLIPPED! Inject her now!', 2.5); audio.play('slipSqueak', [nurse.x, 0.5, nurse.z]); say('slip', 'ow'); meme('slip'); };
world.onEat = () => { toast('🍩 She\u2019s eating the donut…', 2.5); audio.play('grunt', 'huh'); };
world.onWake = () => { toast('😡 She\u2019s awake. And ANGRY.', 3); audio.setSnore(false); say('wake', 'shout'); };
function newRun() {
  strikes = 0;
  run.time = 0; run.punched = false; run.fridge = false;
  for (const k in run.stats) run.stats[k] = 0;
  items.spawnAll();
  tasks.reset();
  if (nurse) { nurse.hasKey = true; nurse.reset(NURSE_START.x, NURSE_START.z); }
  const exit = level.doors.find((d) => d.exit); exit.locked = true; exit.target = 0; exit.angle = 0;
  player.teleport(SPAWN.x, SPAWN.z, SPAWN.yaw); player.stamina = 1; player.breath = 1; player.boost = 0; player.hide = null; player.forceLook = null;
}
let toastT = 0;
function toast(msg, secs = 2.2) { const t = $('toast'); t.textContent = msg; t.style.opacity = 1; toastT = secs; }
function shiftClock() {
  const len = SHIFT_LEN[settings.difficulty] || SHIFT_LEN.normal;
  const m = Math.min(180, (run.time / len) * 180);
  return `0${3 + Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
}
function useItem(id) {
  if (state !== 'play' || player.hide || tasks.active || !items.has(id)) return;
  if (id === 'syringe') {
    const r = nurse?.inject(player) ?? 'far';
    if (r === 'far') { showHint('Get right behind her!'); return; }
    items.spend('syringe');
    if (r === 'asleep') { run.stats.injections++; toast(`💉 Night night, ${settings.name}! (30 s)`, 3); noise(nurse.x, nurse.z, 5, 'thud'); say('asleep', null); setTimeout(() => audio.setSnore(true), 1500); }
    else {
      // she slaps it out of your hand
      let x = player.x, z = player.z;
      for (let k = 0; k < 20; k++) { const a = Math.random() * Math.PI * 2, d = 2 + Math.random() * 2.5; const tx = player.x + Math.cos(a) * d, tz = player.z + Math.sin(a) * d; if (!level.colliders.some((c) => tx > c.x0 - 0.3 && tx < c.x1 + 0.3 && tz > c.z0 - 0.3 && tz < c.z1 + 0.3)) { x = tx; z = tz; break; } }
      items.addPickup('syringe', x, z, 0, Math.random() * 6);
      player.shake = 0.5; audio.play('hipcheck'); say('spotted', 'shout');
      toast('👋 *SLAP!* She knocked the syringe out of your hand!', 3);
    }
  } else if (id === 'donut') {
    items.spend('donut'); run.stats.donuts++;
    items.throwDonut(player, (d) => noise(d.x, d.z, 9, 'donut'));
  } else if (id === 'coffee') {
    items.spend('coffee'); player.boost = 6; toast('☕ TURBO NURSE (6 s)', 2); audio.play('chime');
  } else if (id === 'mop') {
    if (items.mopUses <= 0) return;
    items.mopUses--; if (items.mopUses <= 0) items.inv.mop = 0;
    run.stats.puddles++;
    items.placePuddle(player.x - Math.sin(player.yaw) * 0.9, player.z - Math.cos(player.yaw) * 0.9);
    noise(player.x, player.z, 2.5, 'splash');
    toast(`🧹 Puddle placed (${items.mopUses} left)`, 1.6);
  }
}
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (tasks.active) { if (e.code === 'KeyE' || e.code === 'Escape') { tasks.close(); input.requestLock(); return; } if (tasks.key(e.code, true)) e.preventDefault(); return; }
  if (USE_KEYS[e.code]) useItem(USE_KEYS[e.code]);
});
addEventListener('keyup', (e) => { if (tasks.active) tasks.key(e.code, false); });
$('inv').addEventListener('click', (e) => { const b = e.target.closest('[data-item]'); if (b) useItem(b.dataset.item); });
$('taskClose').addEventListener('click', () => input.requestLock());
tasks.onDone = () => { input.requestLock(); audio.play('success'); };
let slipCool = 0;

// what can the player interact with right now?
function interaction() {
  if (player.hide || tasks.active || state !== 'play') return null;
  const d = (x, z) => Math.hypot(x - player.x, z - player.z);
  if (nurse && nurse.state === 'asleep' && nurse.hasKey && d(nurse.x, nurse.z) < 1.9) return { label: 'Steal her master key 🗝️', act: () => { nurse.hasKey = false; items.give('masterKey'); toast('🗝️ Got her master key! (opens the exit and the drug fridge)', 3); } };
  const t = tasks.inReach(player);
  if (t) {
    if (t.need && !items.has(t.need)) return { label: `${t.short}: needs ${ITEMS[t.need].icon} ${ITEMS[t.need].name.toLowerCase()}`, act: null };
    return { label: t.title, act: () => { if (t.need) items.spend(t.need); tasks.diff = settings.difficulty === 'easy' ? 0.85 : settings.difficulty === 'hard' ? 1.2 : 1; tasks.open(t); if (document.pointerLockElement) document.exitPointerLock(); } };
  }
  const pk = items.inReach(player);
  if (pk) return { label: `Pick up ${ITEMS[pk.id].icon} ${ITEMS[pk.id].name}`, act: () => { items.take(pk); audio.play('chime'); toast(`${ITEMS[pk.id].icon} ${ITEMS[pk.id].name}: ${ITEMS[pk.id].hint}`, 3.2); } };
  if (d(DRUG_FRIDGE.x, DRUG_FRIDGE.z) < 1.5) {
    if (run.fridge) return { label: 'Drug fridge (empty)', act: null };
    if (!items.has('masterKey')) return { label: '🔒 Drug fridge: locked (her master key opens it)', act: null };
    return { label: 'Unlock the drug fridge 🗝️', act: () => { run.fridge = true; items.give('syringe'); toast('💉 Found a spare anesthesia syringe!', 2.5); } };
  }
  const exitD = level.doors.find((q) => q.exit);
  if (run.punched && d(exitD.x, exitD.z) < 1.9) {
    if (!items.has('keycard') && !items.has('masterKey')) return { label: '🔒 Staff exit: you need the keycard (or her master key)', act: null };
    return { label: '🚪 LEAVE', act: () => win() };
  }
  if (d(PUNCH_CLOCK.x, PUNCH_CLOCK.z) < 1.5) {
    if (run.punched) return { label: '✔ Timesheet punched. Now get OUT.', act: null };
    if (tasks.doneCount() < tasks.list.length) return { label: `Timesheet: finish your rounds first (${tasks.doneCount()}/${tasks.list.length})`, act: null };
    return { label: 'Clock out ⏱️', act: () => { run.punched = true; toast('⏱️ *KA-CHUNK* Clocked out! Now leave by the staff exit.', 3); noise(PUNCH_CLOCK.x, PUNCH_CLOCK.z, 8, 'clock'); } };
  }
  const exit = level.doors.find((q) => q.exit);
  if (d(exit.x, exit.z) < 1.9) {
    if (!run.punched) return { label: '🔒 Staff exit: clock out first', act: null };
    if (!items.has('keycard') && !items.has('masterKey')) return { label: '🔒 Staff exit: you need the keycard (or her master key)', act: null };
    return { label: '🚪 LEAVE', act: () => win() };
  }
  const s = spotInReach(spots, player);
  if (s) return { label: s.label, act: () => { player.enterHide(s); noise(s.x, s.z, NOISE[s.type], 'hide:' + s.type); nurse?.playerHid(player, s); callBell(); } };
  return null;
}
function callBell() {
  if (Math.random() > 0.3) return;
  const open = tasks.list.filter((t) => !t.done);
  const t = open[Math.floor(Math.random() * open.length)];
  if (!t) return;
  setTimeout(() => { if (player.hide) { noise(t.bed.x, t.bed.z, 11, 'bell'); toast(`🔔 ${t.bed.label} is ringing the call bell. Of course.`, 2.5); } }, 1200 + Math.random() * 2500);
}
function win() {
  state = 'won';
  audio.play('buzz', [44, 1.2, 11.5]); setTimeout(() => { audio.play('win'); meme('win'); }, 700);
  const exit = level.doors.find((q) => q.exit); exit.locked = false; exit.target = -1.45;
  if (document.pointerLockElement) document.exitPointerLock();
  const s = run.stats;
  $('winStats').innerHTML = [
    ['Clocked out at', shiftClock() + ' AM'], ['Write-ups', `${strikes} / 3`], ['Times she spotted you', s.spotted],
    ['Injections', s.injections], ['Donuts thrown', s.donuts], ['Times she slipped', s.slips],
  ].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  $('winBy').textContent = `Head Nurse ${settings.name} is NOT amused.`;
  setTimeout(() => { $('win').hidden = false; }, 900);
}
$('winBtn').addEventListener('click', () => { $('win').hidden = true; newRun(); state = 'play'; start(); });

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
function timeUp() {
  if (state !== 'play') return;
  strikes = 2;
  caught('Didn\u2019t finish the shift before 6 AM');
  $('wReason').textContent = 'Didn\u2019t finish the shift before 6 AM ⏰';
}
const REASONS_RUN = ['Running in the corridors', 'No running in MY hallways', 'Almost made it 🤡', 'Loitering near the exit', 'Being in the wrong ward at the wrong time'];
let strikes = 0, caughtT = 0, rings = [], caughtKnocked = false;
function caught(reason, spot) {
  if (state !== 'play') return;
  state = 'caught'; caughtT = 0;
  tasks.close();
  if (player.hide) { player.exitHide(); input.crouch = false; }
  const hx = nurse.x - player.x, hz = nurse.z - player.z;
  player.forceLook = { yaw: Math.atan2(-hx, -hz), pitch: -0.08 };
  // pull the player close to her
  const d = Math.hypot(hx, hz) || 1;
  player.x = nurse.x - (hx / d) * 1.05; player.z = nurse.z - (hz / d) * 1.05;
  player.shake = 0.8;
  if (!settings.calm) $('flash').style.opacity = 1;
  audio.play('boom'); meme('caught'); say('caught', 'shout');
  player.knock = null; caughtKnocked = false;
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
  if (strikes >= 3) newRun();
  player.forceLook = null; player.knock = null;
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
let warmed = false;
function start() {
  if (state === 'caught') return;
  audio.unlock(); if (!warmed) { warmed = true; voices.warm(); }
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
// sound & accessibility settings
const vol = [['vMaster', 'master'], ['vMusic', 'music'], ['vSfx', 'sfx'], ['vVoice', 'voice']];
for (const [id, k] of vol) {
  $(id).value = settings.volume[k];
  $(id).addEventListener('input', (e) => { settings.volume[k] = +e.target.value; store.set('codebrown.volume', JSON.stringify(settings.volume)); audio.setVolumes(); });
}
for (const [id, k, key] of [['sSubs', 'subtitles', 'codebrown.subs'], ['sShake', 'shake', 'codebrown.shake'], ['sCalm', 'calm', 'codebrown.calm']]) {
  $(id).checked = settings[k];
  $(id).addEventListener('change', (e) => { settings[k] = e.target.checked; store.set(key, e.target.checked ? '1' : '0'); document.body.classList.toggle('calm', settings.calm); });
}
document.body.classList.toggle('calm', settings.calm);
voices.bindUI($('voiceList'));
$('voicesBtn').addEventListener('click', () => { audio.unlock(); voices.renderUI($('voiceList')); $('voices').hidden = false; });
$('voicesClose').addEventListener('click', () => { $('voices').hidden = true; });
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
let intensity = 0, nStepDist = 0, nLast = null, nState = '', chaseVoice = 2, idleVoice = 15, beepT = 0, wasStuck = false;
function updateAudio(dt) {
  if (!nurse) return;
  // ---- intensity (0 calm … 1 chase)
  const d = Math.hypot(nurse.x - player.x, nurse.z - player.z), close = Math.max(0, 1 - d / 16);
  const st = nurse.state;
  let danger = ['alert', 'chase', 'catch'].includes(st) ? 0.78 + 0.22 * close
    : ['search', 'checkGo', 'checking', 'toLast'].includes(st) ? 0.45 + 0.25 * close
    : ['investigate', 'look', 'waitAway', 'fakeLeave'].includes(st) ? 0.3 + 0.25 * close
    : ['asleep'].includes(st) ? 0.03 : 0.08 + 0.3 * close * close;
  if (nurse.enraged > 0) danger = Math.min(1, danger + 0.15);
  if (state !== 'play') danger = st === 'catch' ? 1 : 0.1;
  intensity += (danger - intensity) * (1 - Math.exp(-(danger > intensity ? 4 : 0.8) * dt));
  if (!audio.ready) return;
  const camPos = camera.position;
  audio.updateListener(camera, nurse, losClear(level.sight, camPos.x, camPos.z, nurse.x, nurse.z, 1, 0.2));
  audio.update(dt, playing || state !== 'play' ? intensity : 0.05);
  // ---- her footsteps (heavy stomps + clog squeaks), screen shake when she's close
  if (nLast) nStepDist += Math.hypot(nurse.x - nLast.x, nurse.z - nLast.z);
  nLast = { x: nurse.x, z: nurse.z };
  const stride = nurse.running ? 1.05 : 0.72;
  if (nStepDist > stride) {
    nStepDist = 0;
    audio.play('stomp', nurse.running ? 1.3 : 0.8, Math.random() < 0.5);
    if (settings.shake && d < 7 && !player.hide) player.shake = Math.max(player.shake, (1 - d / 7) * (nurse.running ? 0.22 : 0.08));
  }
  // ---- her voice on state changes
  if (st !== nState) {
    if (st === 'alert') { say('spotted', 'shout'); meme('spotted'); if (playing) flashRun(); }
    else if ((st === 'toLast' || st === 'search') && nState === 'chase') say('lost', 'huh');
    else if ((st === 'search' || st === 'fakeLeave') && nState !== 'chase') say('search', 'grumble');
    nState = st;
  }
  if (nurse.stuck > 0 && !wasStuck) { audio.play('boing'); say('stuck', 'ow'); }
  wasStuck = nurse.stuck > 0;
  if (st === 'chase') { if ((chaseVoice -= dt) <= 0) { chaseVoice = 3 + Math.random() * 3; if (say('chase', null) === false && Math.random() < 0.5) audio.play('grunt', 'shout'); } }
  else chaseVoice = 1.2;
  if (st === 'patrol' || st === 'idle') { if ((idleVoice -= dt) <= 0) { idleVoice = 18 + Math.random() * 22; if (d < 14) say('idle', 'grumble'); } }
  // ---- heart monitors: steady beeps, Frank flatlining until you shock him
  beepT -= dt;
  if (beepT <= 0) {
    beepT = 0.85;
    const frank = tasks.list.find((q) => q.id === 'frank');
    for (const b of BEDS) {
      if (Math.hypot(b.x - player.x, b.z - player.z) > 12) continue;
      if (b.patient === 'frank' && !frank.done) audio.play('beep', [b.x - 1.2, 1.3, b.z], 1000, 0.86, 0.04);
      else if (b.patient === 'bob' || b.patient === 'frank') audio.play('beep', [b.x - 1, 1.3, b.z], 1000, 0.07, 0.035);
    }
  }
}
function flashRun() { const r = $('runFlash'); r.classList.remove('go'); void r.offsetWidth; r.classList.add('go'); audio.play('run'); }

function loop() {
  requestAnimationFrame(loop);
  timer.update();
  const dt = Math.min(timer.getDelta(), 1 / 20);
  t += dt;
  fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  input.update();
  if (playing && state === 'play') {
    // interact
    const it = interaction();
    if (input.action) {
      if (player.hide) { const s = player.hide; player.exitHide(); input.crouch = false; noise(player.x, player.z, NOISE[s.type], 'hide:' + s.type); }
      else if (it?.act) it.act();
    }
    run.time += dt;
    if (run.time >= (SHIFT_LEN[settings.difficulty] || SHIFT_LEN.normal)) timeUp();
    if (tasks.active) player.update(dt, { consumeLook: () => input.consumeLook() && { x: 0, y: 0 }, move: { x: 0, y: 0 }, lookBack: false, crouch: player.crouch });
    else player.update(dt, input);
    tasks.update(dt);
    items.update(dt, t);
    // wet floors: running over one = slip
    slipCool -= dt;
    if (player.running && slipCool <= 0 && (items.puddleAt(player.x, player.z) || WET_SIGNS.some(([x, z]) => Math.hypot(x - player.x, z - player.z) < 0.9))) {
      slipCool = 3; player.stumble = 0.8; player.shake = 0.7; noise(player.x, player.z, 8, 'slip'); toast('WHOA— wet floor!', 1.5);
    }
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
    if (caughtT > 0.75 && !caughtKnocked) { // THE HIP BUMP
      caughtKnocked = true;
      nurse.catchAnim = 'hipcheck';
      const hx = player.x - nurse.x, hz = player.z - nurse.z, l = Math.hypot(hx, hz) || 1;
      player.knock = { t: 0, dx: hx / l, dz: hz / l, spin: (Math.random() < 0.5 ? -1 : 1) * 2.2 };
      audio.play('hipcheck'); if (voices.play('scream', 'player') !== true) audio.play('playerScream');
      player.shake = settings.shake ? 1 : 0;
    }
    if (caughtT > 2.5 && $('writeup').hidden) { $('writeup').hidden = false; audio.play('stamp'); if (document.pointerLockElement) document.exitPointerLock(); }
  } else {
    // idle camera behind the menus
    player.update(0, { consumeLook: () => ({ x: 0, y: 0 }), move: { x: 0, y: 0 }, lookBack: false });
  }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r[1] -= dt; r[0].material.opacity = r[1]; if (r[1] <= 0) { scene.remove(r[0]); r[0].geometry.dispose(); rings.splice(i, 1); } }
  const agents = player.hide ? [] : [player];
  if (nurse) agents.push(nurse);
  updateDoors(level, agents, dt);
  updateLights(camera, dt, t, nurse && !settings.calm ? { x: nurse.x, z: nurse.z, k: intensity } : null);
  updateAudio(dt);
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
  const inter = playing && state === 'play' ? interaction() : null;
  const prompt = inter ? (inter.act ? (isTouch ? '✋ ' : 'E · ') : '') + inter.label : '';
  $('prompt').textContent = prompt;
  $('prompt').style.opacity = prompt ? 1 : 0;
  $('bAct').style.display = isTouch && ((inter && inter.act) || player.hide) ? 'grid' : 'none';
  $('bAct').textContent = player.hide ? 'OUT' : '✋';
  // shift HUD: clock, tasks, inventory
  if (playing || state !== 'play') {
    $('clock').textContent = shiftClock() + ' AM';
    $('clock').classList.toggle('late', run.time > (SHIFT_LEN[settings.difficulty] || 720) * 0.8);
    $('tasklist').innerHTML = tasks.list.map((q) => `<li class="${q.done ? 'done' : ''}">${q.done ? '✔' : '○'} ${q.short}</li>`).join('') +
      (tasks.doneCount() === tasks.list.length ? `<li class="${run.punched ? 'done' : 'next'}">${run.punched ? '✔' : '→'} Clock out (timesheet)</li><li class="next">→ Leave by the staff exit ${items.has('keycard') || items.has('masterKey') ? '🪪✔' : '(need 🪪 keycard)'}</li>` : '');
    const inv = Object.entries(items.inv).filter(([, n]) => n > 0);
    const html = inv.map(([id, n]) => { const d = ITEMS[id]; const c = id === 'mop' ? items.mopUses : n; return `<button class="slot${d.use ? ' use' : ''}" data-item="${id}" title="${d.name}">${d.icon}${c > 1 ? `<b>${c}</b>` : ''}${d.key && !isTouch ? `<kbd>${d.key}</kbd>` : ''}</button>`; }).join('');
    if ($('inv').dataset.h !== html) { $('inv').innerHTML = html; $('inv').dataset.h = html; }
  }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0;
  $('rage').style.opacity = nurse && nurse.enraged > 0 ? (settings.calm ? 0.4 : 0.5 + 0.3 * Math.sin(t * 6)) : 0;
  if (subT > 0 && (subT -= dt) <= 0) $('subs').style.opacity = 0;
  // intensity: vignette + her face meter
  $('danger').style.opacity = Math.max(0, (intensity - 0.3) * 0.85) * (settings.calm ? 0.6 : 0.85 + 0.15 * Math.sin(t * (4 + intensity * 6)));
  if (nurse) {
    const dN = Math.hypot(nurse.x - player.x, nurse.z - player.z);
    const near = Math.max(0, 1 - dN / 22);
    const f = $('face');
    f.style.setProperty('--k', near.toFixed(3));
    f.style.setProperty('--r', Math.min(1, intensity * 1.2).toFixed(3));
    f.classList.toggle('shake', dN < 8 && !settings.calm && nurse.state !== 'asleep');
    f.classList.toggle('zz', nurse.state === 'asleep');
  }
  $('zzz').textContent = nurse && nurse.state === 'asleep' ? `💤 ${Math.ceil(nurse.timer)}s` : '';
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
  ['bRun', 'bLook', 'bCrouch'].forEach((id) => ($(id).style.visibility = player.hide || tasks.active ? 'hidden' : 'visible'));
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
  newRun();
  $('loadbar').firstElementChild.style.width = '100%';
  $('loadtxt').textContent = 'Ready.';
  $('startBtn').disabled = false;
  $('startBtn').textContent = isTouch ? '▶ Start' : '▶ Click to start';
}).catch((e) => { $('loadtxt').textContent = 'Could not load the characters: ' + e.message; });
window.__game = { audio, voices, intensity: () => intensity, player, level, camera, scene, renderer, setMode, start, pause, nurse: () => nurse, settings, spots, world, noise, input, items, tasks, run, useItem, interaction, newRun, ready: () => !!nurse, state: () => state, strikes: () => strikes };
