// Procedural animation for the baked humanoid rigs + spring "jiggle" bones.
// Bone frames are world-aligned at rest, character faces +Z.
//  rx>0 swings a leg/arm backwards, shin rx>0 bends the knee.
//  arm 'flex' bends the elbow forward, arm 'down' lowers the A-pose arm toward the body.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const ARM = (45 * Math.PI) / 180;
const uL = new THREE.Vector3(Math.cos(ARM), Math.sin(ARM), 0);
const uR = new THREE.Vector3(Math.cos(ARM), -Math.sin(ARM), 0);
const fwdL = new THREE.Vector3(0, 0, 1);

const ease = (x) => x * x * (3 - 2 * x);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------- clip library: each returns a pose {bone:[rx,ry,rz]} + extras ----------
// helper to set arm pose: down (toward body), swing (forward +), flex (elbow), twist
function arm(p, side, down, swing, flex, twist = 0, out = 0) {
  const s = side === 'L' ? 1 : -1;
  p['upperarm_' + side] = [-swing, twist * s, -down * s + out * s];
  p['forearm_' + side] = { flex };
}
function leg(p, side, thigh, knee, foot, spread = 0) {
  const s = side === 'L' ? 1 : -1;
  p['thigh_' + side] = [thigh, 0, spread * s];
  p['shin_' + side] = [knee, 0, 0];
  p['foot_' + side] = [foot, 0, 0];
}

export const CLIPS = {
  rest: () => ({}),

  idle: (t, o) => {
    const p = {};
    const br = Math.sin(t * 1.6);
    const shift = Math.sin(t * 0.45);
    p.hips = [0, 0.05 * shift, -0.035 * shift];
    p.spine = [0.02 * br, -0.03 * shift, 0.02 * shift];
    p.chest = [-0.03 * br, 0, 0.01 * shift];
    p.neck = [0.05, 0.25 * Math.sin(t * 0.37), 0];
    p.head = [0.06 + 0.03 * Math.sin(t * 0.7), 0.2 * Math.sin(t * 0.37 + 0.5), 0.05 * Math.sin(t * 0.3)];
    arm(p, 'L', 0.5, 0.25, 1.55, 0.35);            // clipboard held up
    // right hand on the hip
    arm(p, 'R', 0.15, -0.35, 1.7, -0.6, 0.1);
    p.hand_R = [0, 0, 0.6];
    const tap = Math.max(0, Math.sin(t * 7)) * (Math.sin(t * 0.5) > 0.3 ? 1 : 0);
    leg(p, 'L', 0.02 * shift, 0.05, -0.05 - tap * 0.25);
    leg(p, 'R', -0.02 * shift, 0.05 + 0.05 * Math.max(0, -shift), 0);
    p.pos = { hips: [0.025 * shift, -0.006 + 0.003 * br, 0] };
    p.jaw = [0.02 + 0.02 * Math.max(0, Math.sin(t * 3.1)) * (Math.sin(t * 0.8) > 0.6 ? 1 : 0), 0, 0];
    p.breath = br;
    return p;
  },

  walk: (t, o) => {
    const p = {};
    const f = o.speed ?? 1;
    const ph = t * TAU * 0.85 * f;
    const s = Math.sin(ph), c = Math.cos(ph);
    const W = o.wiggle ?? 1;
    // legs
    leg(p, 'L', -0.42 * s, 0.1 + 0.55 * Math.max(0, Math.sin(ph + 1.3)), 0.25 * s - 0.1);
    leg(p, 'R', 0.42 * s, 0.1 + 0.55 * Math.max(0, Math.sin(ph + 1.3 + Math.PI)), -0.25 * s - 0.1);
    // THE WIGGLE: hip roll + yaw, strongly exaggerated
    p.hips = [0.04, 0.22 * W * s, 0.16 * W * s];
    p.pos = { hips: [0.05 * W * s, -0.012 - 0.018 * Math.abs(c), 0] };
    p.spine = [0.05, -0.15 * W * s, -0.1 * W * s];
    p.chest = [0.02, -0.08 * W * s, -0.05 * W * s];
    p.neck = [0.04, 0.05 * s, 0.02 * s];
    p.head = [0.04, 0.05 * s, 0.04 * s];
    arm(p, 'L', 0.55, 0.3 + 0.15 * s, 1.4, 0.3); // clipboard
    arm(p, 'R', 0.62, 0.45 * s, 0.5 + 0.2 * Math.max(0, s), 0);
    p.jaw = [0.02, 0, 0];
    return p;
  },

  run: (t, o) => {
    const p = {};
    const ph = t * TAU * 1.45;
    const s = Math.sin(ph), c = Math.cos(ph);
    const W = o.wiggle ?? 1.4;
    leg(p, 'L', -0.62 * s - 0.05, 0.25 + 1.1 * Math.max(0, Math.sin(ph + 1.1)), 0.35 * s - 0.15);
    leg(p, 'R', 0.62 * s - 0.05, 0.25 + 1.1 * Math.max(0, Math.sin(ph + 1.1 + Math.PI)), -0.35 * s - 0.15);
    p.hips = [0.18, 0.3 * W * s, 0.22 * W * s];
    p.pos = { hips: [0.07 * W * s, -0.03 + 0.05 * Math.abs(c), 0.02] };
    p.spine = [0.12, -0.2 * W * s, -0.14 * W * s];
    p.chest = [0.08, -0.12 * W * s, -0.06 * W * s];
    p.neck = [-0.05, 0.06 * s, 0];
    p.head = [-0.12, 0.06 * s, 0.05 * s];
    arm(p, 'L', 0.35, 0.9 + 0.7 * s, 1.3, 0.2, 0.2);   // clipboard waving
    arm(p, 'R', 0.35, 0.9 - 0.7 * s, 1.5, 0.0, 0.2);
    p.hand_R = [0, 0, -0.4]; // finger-pointing-ish
    // shouting
    p.jaw = [0.32 + 0.12 * Math.sin(t * 9), 0, 0];
    return p;
  },

  stuck: (t, o) => {
    const p = {};
    const ph = t * TAU * 2.6;
    const s = Math.sin(ph);
    p.hips = [0.1, 0.35 * s, 0.25 * s];
    p.pos = { hips: [0.1 * s, -0.02, 0] };
    p.spine = [0.25, -0.2 * s, -0.15 * s];
    p.chest = [0.15, -0.1 * s, -0.05 * s];
    p.neck = [-0.1, 0, 0];
    p.head = [-0.15, 0.25 * Math.sin(t * 3), 0.1 * s];
    leg(p, 'L', -0.2 + 0.25 * Math.max(0, s), 0.3 + 0.4 * Math.max(0, s), -0.2, 0.08);
    leg(p, 'R', -0.2 + 0.25 * Math.max(0, -s), 0.3 + 0.4 * Math.max(0, -s), -0.2, 0.08);
    // arms flailing forward/up, pushing the door frame
    arm(p, 'L', -0.2 + 0.25 * Math.sin(t * 8), 1.6 + 0.3 * Math.sin(t * 7), 0.4, 0.3, 0.3);
    arm(p, 'R', -0.2 + 0.25 * Math.sin(t * 8 + 2), 1.6 + 0.3 * Math.sin(t * 7 + 1.5), 0.4, -0.3, 0.3);
    p.jaw = [0.25 + 0.1 * Math.sin(t * 6), 0, 0];
    return p;
  },

  shout: (t, o) => { // spotted you: lean in, point
    const p = {};
    const k = ease(clamp(t * 3, 0, 1));
    p.hips = [0.05 * k, 0, 0];
    p.spine = [0.12 * k, 0, 0];
    p.chest = [0.1 * k, -0.15 * k, 0];
    p.neck = [-0.05, 0, 0];
    p.head = [-0.15 * k + 0.04 * Math.sin(t * 14), 0.08, 0];
    arm(p, 'L', 0.55, 0.3, 1.4, 0.3);
    arm(p, 'R', 0.1, 1.45 * k, 0.15, -0.2);
    p.jaw = [0.38 * k + 0.08 * Math.sin(t * 11), 0, 0];
    leg(p, 'L', -0.15 * k, 0.15 * k, 0.05);
    leg(p, 'R', 0.15 * k, 0.12, -0.05);
    return p;
  },

  grab: (t, o) => { // caught you
    const p = {};
    const k = ease(clamp(t * 2.5, 0, 1));
    p.hips = [0.1 * k, 0, 0];
    p.spine = [0.2 * k, 0, 0];
    p.chest = [0.15 * k, 0, 0];
    p.head = [-0.2 * k, 0, 0];
    arm(p, 'L', 0.1, 1.5 * k, 0.6 * k, 0.3, 0.1);
    arm(p, 'R', 0.1, 1.5 * k, 0.6 * k, -0.3, 0.1);
    p.jaw = [0.3 * k, 0, 0];
    leg(p, 'L', -0.35 * k, 0.3 * k, 0.05);
    leg(p, 'R', 0.2 * k, 0.15 * k, -0.1);
    return p;
  },

  search: (t, o) => { // looking around, hand on hip
    const p = CLIPS.idle(t, o);
    const look = Math.sin(t * 0.9);
    p.neck = [0.02, 0.5 * look, 0];
    p.head = [-0.05, 0.35 * look, 0.06 * look];
    p.chest = [0, 0.15 * look, 0];
    p.jaw = [0.03, 0, 0];
    return p;
  },

  sleep: (t, o) => { // collapsed on her back, snoring, belly heaving
    const p = {};
    const br = Math.sin(t * 1.3);
    p.root = { rot: [-Math.PI / 2, 0, 0], pos: [0, 0.27 * (o.scale ?? 1), 0] };
    p.spine = [-0.08 * br * 0.3, 0, 0];
    p.chest = [-0.05 * br * 0.3, 0, 0];
    p.neck = [0.15, 0.6, 0];
    p.head = [0.1, 0.4, 0.1];
    arm(p, 'L', -0.3, -0.2, 0.5, 0.4);
    arm(p, 'R', 0.1, -0.1, 0.3, -0.4);
    leg(p, 'L', -0.05, 0.1, 0.5, 0.12);
    leg(p, 'R', -0.1, 0.25, 0.5, 0.05);
    p.jaw = [0.22 + 0.12 * br, 0, 0];
    p.breath = br * 2.5;
    return p;
  },

  slipped: (t, o) => { // fell on her backside on a wet floor, flailing
    const p = {};
    const k = ease(clamp(t * 4, 0, 1)), f = Math.sin(t * 9);
    p.pos = { hips: [0, -0.66 * k, -0.05 * k] };
    p.hips = [-0.25 * k, 0, 0.05 * f];
    p.spine = [-0.2 * k, 0, 0.04 * f];
    p.chest = [-0.15 * k, 0.1 * f, 0];
    p.neck = [0.1, 0.2 * Math.sin(t * 4), 0];
    p.head = [0.15, 0.25 * Math.sin(t * 3), 0.1 * f];
    leg(p, 'L', -1.45 * k, 0.15 + 0.2 * Math.max(0, f), 0.3, 0.12);
    leg(p, 'R', -1.35 * k, 0.15 + 0.2 * Math.max(0, -f), 0.3, 0.12);
    arm(p, 'L', -0.4 + 0.3 * f, 0.4 + 0.4 * f, 0.4, 0.3, 0.3);
    arm(p, 'R', -0.4 - 0.3 * f, 0.4 - 0.4 * f, 0.4, -0.3, 0.3);
    p.jaw = [0.3 + 0.1 * Math.sin(t * 7), 0, 0];
    return p;
  },
  hipcheck: (t, o) => { // THE HIP BUMP
    const p = {};
    const s = Math.sin(t * 7.5);
    p.hips = [0.1, 0.95 * s, 0.55 * s];
    p.pos = { hips: [0.16 * s, -0.04, 0] };
    p.spine = [0.1, -0.5 * s, -0.3 * s];
    p.chest = [0.05, -0.2 * s, -0.1 * s];
    p.head = [-0.1, 0.3 * s, 0];
    arm(p, 'L', 0.2, -0.3, 1.8, 0.6, 0.15); p.hand_L = [0, 0, -0.6]; // hands on hips
    arm(p, 'R', 0.2, -0.3, 1.8, -0.6, 0.15); p.hand_R = [0, 0, 0.6];
    leg(p, 'L', -0.2, 0.25, 0.05, 0.1); leg(p, 'R', 0.1, 0.2, 0, 0.1);
    p.jaw = [0.25, 0, 0];
    return p;
  },
  eat: (t, o) => { // distracted by a donut: munch munch
    const p = CLIPS.idle(t, o);
    const c = Math.max(0, Math.sin(t * 9));
    arm(p, 'R', 0.3, 1.05, 2.15 + 0.1 * c, -0.5);
    p.hand_R = [0, 0, 0];
    p.head = [0.12 + 0.04 * c, 0.05, 0];
    p.jaw = [0.05 + 0.18 * c, 0, 0];
    return p;
  },
  // --- patient poses ---
  sitBed: (t, o) => {
    const p = {};
    const br = Math.sin(t * 1.4);
    p.hips = [-0.15, 0, 0];
    p.spine = [-0.05 + 0.02 * br, 0, 0];
    p.chest = [0.05, 0, 0];
    p.neck = [0.1, 0.15 * Math.sin(t * 0.3), 0];
    p.head = [0.08, 0.1 * Math.sin(t * 0.3 + 1), 0];
    leg(p, 'L', -1.4, 0.15, 0.2, 0.05);
    leg(p, 'R', -1.4, 0.15, 0.2, 0.05);
    arm(p, 'L', 0.65, 0.2, 0.6, 0.3);
    arm(p, 'R', 0.65, 0.2, 0.6, -0.3);
    p.pos = { hips: [0, 0, 0] };
    p.breath = br;
    return p;
  },
  lieBed: (t, o) => {
    const p = {};
    const br = Math.sin(t * 1.2);
    p.root = { rot: [-Math.PI / 2, 0, 0], pos: [0, (o.lift ?? 0.2) * (o.scale ?? 1), 0] };
    p.neck = [0.25, 0.15 * Math.sin(t * 0.2), 0];
    p.head = [0.15, 0.1, 0];
    arm(p, 'L', 0.7, 0.05, 0.2, 0.3);
    arm(p, 'R', 0.7, 0.05, 0.2, -0.3);
    leg(p, 'L', 0, 0.05, 0.6, 0.02);
    leg(p, 'R', 0, 0.05, 0.6, 0.02);
    p.breath = br;
    return p;
  },
  tantrum: (t, o) => { // screaming kid: fists, stomping
    const p = {};
    const s = Math.sin(t * 11), s2 = Math.sin(t * 5.5);
    p.hips = [0.05, 0.1 * s2, 0.05 * s];
    p.spine = [-0.15, 0, 0.05 * s];
    p.chest = [-0.1, 0.05 * s2, 0];
    p.neck = [-0.25, 0, 0];
    p.head = [-0.35 + 0.05 * s, 0.15 * s2, 0.08 * s];
    arm(p, 'L', 0.1 + 0.3 * s, 0.4 + 0.5 * s, 1.6, 0.3, 0.2);
    arm(p, 'R', 0.1 - 0.3 * s, 0.4 - 0.5 * s, 1.6, -0.3, 0.2);
    leg(p, 'L', -0.4 * Math.max(0, s2), 0.6 * Math.max(0, s2), 0);
    leg(p, 'R', -0.4 * Math.max(0, -s2), 0.6 * Math.max(0, -s2), 0);
    p.jaw = [0.1 + 0.04 * Math.sin(t * 17), 0, 0];
    return p;
  },
  nurseIdle: (t, o) => { // player intern: nervous idle
    const p = {};
    const br = Math.sin(t * 2.2);
    const look = Math.sin(t * 0.8);
    p.spine = [0.02 * br, 0, 0];
    p.neck = [0, 0.35 * look, 0];
    p.head = [0, 0.3 * look, 0];
    arm(p, 'L', 0.62, 0.15, 0.4, 0.2);
    arm(p, 'R', 0.62, 0.15, 0.4, -0.2);
    leg(p, 'L', 0, 0.04, -0.02);
    leg(p, 'R', 0, 0.04, -0.02);
    p.pos = { hips: [0, -0.004 + 0.003 * br, 0] };
    p.jaw = [0.04, 0, 0];
    return p;
  },
  sneak: (t, o) => {
    const p = {};
    const ph = t * TAU * 0.7, s = Math.sin(ph);
    p.hips = [0.25, 0.05 * s, 0.03 * s];
    p.pos = { hips: [0, -0.16, 0] };
    p.spine = [0.25, 0, 0];
    p.chest = [0.1, 0, 0];
    p.head = [-0.3, 0.2 * Math.sin(t * 0.9), 0];
    leg(p, 'L', -0.65 - 0.3 * s, 0.9 + 0.3 * Math.max(0, Math.sin(ph + 1.2)), 0.1);
    leg(p, 'R', -0.65 + 0.3 * s, 0.9 + 0.3 * Math.max(0, -Math.sin(ph + 1.2)), 0.1);
    arm(p, 'L', 0.45, 0.6, 1.4, 0.3);
    arm(p, 'R', 0.45, 0.6, 1.4, -0.3);
    return p;
  },
  sprint: (t, o) => { // player: panicked run
    const p = CLIPS.run(t * 1.1, { wiggle: 0.35 });
    p.jaw = [0.2, 0, 0];
    p.head = [-0.05, 0.3 * Math.sin(t * 1.3), 0];
    return p;
  },
};

// ---------- jiggle springs ----------
const JIGGLE = {
  jig_hip_L: { k: 95, c: 5.5, amp: 1.0, rot: 1.6 },
  jig_hip_R: { k: 95, c: 5.5, amp: 1.0, rot: 1.6 },
  jig_belly: { k: 130, c: 6.5, amp: 0.8, rot: 1.0 },
  jig_bust: { k: 160, c: 7.5, amp: 0.7, rot: 0.9 },
};

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _m = new THREE.Matrix4();

export function createAnimator(model, kind = 'matron', opts = {}) {
  const bones = {};
  model.traverse((o) => { if (o.isBone) { bones[o.name] = o; o.userData.restPos = o.position.clone(); o.userData.restQuat = o.quaternion.clone(); } });
  const eyes = { L: model.getObjectByName('eye_L'), R: model.getObjectByName('eye_R') };
  const rootObj = bones.root;
  const scale = opts.scale ?? (bones.hips ? bones.hips.userData.restPos.y / 0.89 : 1);
  const state = { clip: opts.clip ?? 'idle', prev: null, fade: 1, fadeDur: 0.3, t: 0, params: { wiggle: 1, speed: 1, jiggle: 1, scale, ...opts.params } };
  const springs = {};
  for (const name in JIGGLE) if (bones[name]) springs[name] = { off: new THREE.Vector3(), vel: new THREE.Vector3(), last: null, lastV: new THREE.Vector3(), cfg: JIGGLE[name] };
  let blinkT = 2;

  function applyPose(pose, w, acc) {
    for (const name in pose) {
      if (name === 'pos' || name === 'root' || name === 'breath') continue;
      const v = pose[name];
      const a = acc[name] || (acc[name] = { r: [0, 0, 0], flex: 0, w: 0 });
      if (Array.isArray(v)) { a.r[0] += v[0] * w; a.r[1] += v[1] * w; a.r[2] += v[2] * w; }
      else if (v.flex !== undefined) a.flex += v.flex * w;
    }
    if (pose.pos) for (const n in pose.pos) {
      const a = acc['@' + n] || (acc['@' + n] = [0, 0, 0]);
      a[0] += pose.pos[n][0] * w * scale; a[1] += pose.pos[n][1] * w * scale; a[2] += pose.pos[n][2] * w * scale;
    }
    if (pose.root) {
      const a = acc['#root'] || (acc['#root'] = { rot: [0, 0, 0], pos: [0, 0, 0] });
      for (let i = 0; i < 3; i++) { a.rot[i] += pose.root.rot[i] * w; a.pos[i] += pose.root.pos[i] * w; }
    }
    acc.breath = (acc.breath || 0) + (pose.breath || 0) * w;
  }

  function update(dt, tAbs) {
    state.t = tAbs ?? state.t + dt;
    const t = state.t;
    if (state.fade < 1) state.fade = Math.min(1, state.fade + dt / state.fadeDur);
    const acc = {};
    const pr = state.params;
    if (state.prev && state.fade < 1) applyPose(CLIPS[state.prev](t, pr), 1 - ease(state.fade), acc);
    applyPose(CLIPS[state.clip](t, pr), state.prev && state.fade < 1 ? ease(state.fade) : 1, acc);
    // reset & apply
    for (const n in bones) {
      const b = bones[n];
      b.position.copy(b.userData.restPos);
      b.quaternion.copy(b.userData.restQuat);
    }
    for (const n in acc) {
      if (n[0] === '@') { const b = bones[n.slice(1)]; if (b) b.position.add(_v.set(...acc[n])); continue; }
      if (n === '#root' || n === 'breath') continue;
      const b = bones[n]; if (!b) continue;
      const a = acc[n];
      _e.set(a.r[0], a.r[1], a.r[2], 'XYZ');
      b.quaternion.setFromEuler(_e);
      if (a.flex) {
        const ax = n.endsWith('_L') ? uL : uR;
        _q.setFromAxisAngle(ax, -a.flex);
        b.quaternion.multiply(_q);
      }
    }
    if (acc['#root'] && rootObj) {
      const r = acc['#root'];
      rootObj.quaternion.setFromEuler(_e.set(r.rot[0], r.rot[1], r.rot[2]));
      rootObj.position.set(r.pos[0], r.pos[1], r.pos[2]);
    }
    // breathing: chest/belly scale
    if (bones.jig_belly) { const s = 1 + 0.012 * (acc.breath || 0); bones.jig_belly.scale.set(s, s, s); }
    // eyes: blink-free darting
    blinkT -= dt;
    if (eyes.L && eyes.R) {
      const ex = 0.12 * Math.sin(t * 0.7) + (acc.head ? -acc.head.r[1] * 0.4 : 0);
      for (const e of [eyes.L, eyes.R]) e.rotation.set(0.05, ex, 0);
    }
    // jiggle springs (world-space acceleration of the parent, applied in parent space)
    model.updateMatrixWorld(true);
    const jig = pr.jiggle;
    for (const n in springs) {
      const S = springs[n], b = bones[n];
      const wp = _v.setFromMatrixPosition(b.matrixWorld).clone();
      if (S.last && dt > 0) {
        const vel = wp.clone().sub(S.last).divideScalar(dt);
        const accW = vel.clone().sub(S.lastV).divideScalar(dt);
        S.lastV.copy(vel);
        _m.copy(b.parent.matrixWorld).invert();
        const accL = accW.transformDirection(_m).multiplyScalar(accW.length() ? 1 : 0);
        const mag = vel.clone().sub(S.lastV).length();
        accL.setLength(Math.min(accW.length(), 60));
        const { k, c, amp } = S.cfg;
        const steps = 4, h = dt / steps;
        for (let i = 0; i < steps; i++) {
          const a = S.off.clone().multiplyScalar(-k).addScaledVector(S.vel, -c).addScaledVector(accL, -1);
          S.vel.addScaledVector(a, h);
          S.off.addScaledVector(S.vel, h);
        }
        S.off.clampLength(0, 0.045);
        S.mag = mag;
      } else if (dt > 0) { S.lastV.set(0, 0, 0); }
      S.last = wp;
      const o = S.off.clone().multiplyScalar(jig * S.cfg.amp * scale);
      b.position.add(o);
      _e.set(o.z * S.cfg.rot * 6, 0, -o.x * S.cfg.rot * 6);
      b.quaternion.multiply(_q.setFromEuler(_e));
    }
  }

  function play(name, fade = 0.3) {
    if (!CLIPS[name] || name === state.clip) return;
    state.prev = state.clip;
    state.clip = name;
    state.fade = fade > 0 ? 0 : 1;
    state.fadeDur = fade || 0.001;
  }
  return { update, play, state, bones, params: state.params };
}
