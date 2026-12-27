// First-person controller. yaw 0 = looking north (-z). Forward = (-sin yaw, -cos yaw).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const TUNING = {
  walk: 2.6, run: 5.3, crouch: 1.3, accel: 14, eye: 1.62, eyeCrouch: 1.02, radius: 0.3,
  staminaTime: 6.5, staminaRegen: 4.5, regenDelay: 0.8, lookBackTime: 0.17, fov: 72, fovRun: 80,
};

export function collideCircle(colliders, p, r) {
  let hit = null;
  for (let it = 0; it < 3; it++) {
    let any = false;
    for (const c of colliders) {
      if (c.skip) continue;
      const cx = Math.max(c.x0, Math.min(p.x, c.x1)), cz = Math.max(c.z0, Math.min(p.z, c.z1));
      const dx = p.x - cx, dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; hit = { nx: dx / d, nz: dz / d, c }; }
        else { // centre inside the box: push out along the shortest axis
          const l = p.x - c.x0, rr = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, rr, t, b);
          if (m === l) p.x = c.x0 - r; else if (m === rr) p.x = c.x1 + r; else if (m === t) p.z = c.z0 - r; else p.z = c.z1 + r;
          hit = { nx: 0, nz: 0, c };
        }
        any = true;
      }
    }
    if (!any) break;
  }
  return hit;
}

export function createPlayer(camera, colliders, spawn, settings) {
  const p = {
    x: spawn.x, z: spawn.z, yaw: spawn.yaw, pitch: 0, vx: 0, vz: 0, speed: 0,
    eye: TUNING.eye, crouch: false, stamina: 1, exhausted: false, regenWait: 0,
    lookBack: 0, bob: 0, stumble: 0, shake: 0, running: false, roll: 0,
  };
  const arms = buildArms();
  camera.add(arms.group);

  p.breath = 1; p.holding = false; p.hide = null; p.fakeMoved = 0;
  p.update = (dt, input) => {
    const look = input.consumeLook();
    const sens = 0.0022 * (settings.sensitivity ?? 1);
    // breath (only matters while hiding)
    p.holding = !!(p.hide && input.breath && p.breath > 0);
    if (p.holding) { p.breath -= dt / 7; if (p.breath <= 0) { p.breath = 0; p.holding = false; p.onGasp?.(); p.gaspLock = 2.5; } }
    else p.breath = Math.min(1, p.breath + dt / 4);
    if (p.gaspLock > 0) { p.gaspLock -= dt; p.holding = false; }
    if (p.forceLook) { // caught: camera turns to face her
      const f = p.forceLook;
      let dy = f.yaw - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      p.yaw += dy * (1 - Math.exp(-8 * dt)); p.pitch += (f.pitch - p.pitch) * (1 - Math.exp(-8 * dt));
      p.shake = Math.max(p.shake, 0.15);
      if (p.knock) { // hip-bumped across the room
        const K = p.knock; K.t += dt;
        const k = Math.min(1, K.t / 0.55), e = 1 - (1 - k) ** 3;
        const land = Math.max(0, Math.min(1, (K.t - 0.45) / 0.25));
        camera.position.set(p.x + K.dx * 2.4 * e, p.eye + Math.sin(k * Math.PI) * 0.35 - (p.eye - 0.32) * land, p.z + K.dz * 2.4 * e);
        camera.rotation.set(-0.15 - 0.6 * land + Math.sin(K.t * 20) * 0.05 * (1 - land), p.yaw + K.spin * e, K.spin * 0.8 * e + 1.2 * land, 'YXZ');
        arms.group.visible = false;
        return;
      }
      camera.position.set(p.x, p.eye, p.z);
      camera.rotation.set(p.pitch + (Math.random() - 0.5) * 0.02, p.yaw + (Math.random() - 0.5) * 0.02, 0, 'YXZ');
      arms.group.visible = false;
      return;
    }
    if (p.hide) {
      const h = p.hide, c = h.cam;
      const lim = h.type === 'fake' ? 0.5 : h.type === 'bed' ? 0.6 : 0.75;
      p.hy = Math.max(-lim, Math.min(lim, (p.hy || 0) - look.x * sens));
      p.hp = Math.max(-0.35, Math.min(0.35, (p.hp || 0) - look.y * sens * (settings.invertY ? -1 : 1)));
      if (h.type === 'fake' && Math.hypot(look.x, look.y) > 2) p.fakeMoved = 0.7;
      p.fakeMoved = Math.max(0, p.fakeMoved - dt);
      const br = p.holding ? 0 : Math.sin(performance.now() / 600) * 0.006;
      p.shake = Math.max(0, p.shake - dt);
      const sh = p.shake * 0.04 * (settings.shake === false ? 0 : 1) + (p.holding ? (1 - p.breath) * 0.006 : 0);
      camera.position.set(c.x, c.y + br, c.z);
      camera.rotation.set(c.pitch + p.hp + (Math.random() - 0.5) * sh, c.yaw + p.hy + (Math.random() - 0.5) * sh, 0, 'YXZ');
      camera.fov += (66 - camera.fov) * (1 - Math.exp(-5 * dt)); camera.updateProjectionMatrix();
      p.speed = 0; p.running = false; p.lookBack = 0;
      arms.group.visible = false;
      return;
    }
    p.yaw -= look.x * sens;
    p.pitch -= look.y * sens * (settings.invertY ? -1 : 1);
    p.pitch = Math.max(-1.35, Math.min(1.35, p.pitch));

    p.crouch = input.crouch || input.crouchHold;
    const mv = input.move;
    const wantsRun = input.run && mv.y > 0.2 && !p.crouch && !p.exhausted && p.stamina > 0;
    p.running = wantsRun && p.speed > 1.5;
    p.boost = Math.max(0, (p.boost || 0) - dt);
    let target = p.crouch ? TUNING.crouch : wantsRun ? TUNING.run * (p.boost > 0 ? 1.3 : 1) : TUNING.walk * (p.boost > 0 ? 1.2 : 1);
    if (p.stumble > 0) target *= 0.3;
    const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw);
    // forward = (-sin, -cos), right = (cos, -sin)
    const wx = (-sin * mv.y + cos * mv.x) * target, wz = (-cos * mv.y - sin * mv.x) * target;
    const a = 1 - Math.exp(-TUNING.accel * dt);
    p.vx += (wx - p.vx) * a; p.vz += (wz - p.vz) * a;
    const ox = p.x, oz = p.z;
    p.x += p.vx * dt; p.z += p.vz * dt;
    const hit = collideCircle(colliders, p, TUNING.radius);
    p.speed = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-4);
    // stumble when you run into something while looking back
    if (hit && p.running && p.lookBack > 0.5 && p.stumble <= 0 && (Math.abs(hit.nx * p.vx + hit.nz * p.vz) > 1.5)) { p.stumble = 0.55; p.shake = 0.5; p.onStumble?.(); }
    p.stumble = Math.max(0, p.stumble - dt);
    // stamina
    if (p.boost > 0) { p.stamina = 1; p.exhausted = false; }
    else if (p.running) { p.stamina -= dt / TUNING.staminaTime; p.regenWait = TUNING.regenDelay; if (p.stamina <= 0) { p.stamina = 0; p.exhausted = true; } }
    else if ((p.regenWait -= dt) <= 0) { p.stamina = Math.min(1, p.stamina + dt / TUNING.staminaRegen); if (p.stamina > 0.35) p.exhausted = false; }
    // look back
    const lbT = input.lookBack ? 1 : 0;
    p.lookBack += Math.sign(lbT - p.lookBack) * Math.min(Math.abs(lbT - p.lookBack), dt / TUNING.lookBackTime);
    const lb = p.lookBack * p.lookBack * (3 - 2 * p.lookBack);
    // camera
    const eyeT = p.crouch ? TUNING.eyeCrouch : TUNING.eye;
    p.eye += (eyeT - p.eye) * (1 - Math.exp(-10 * dt));
    const sp = p.speed;
    p.bob += sp * dt * (p.running ? 2.05 : 2.3);
    const amp = p.crouch ? 0.018 : p.running ? 0.06 : 0.032;
    const k = Math.min(1, sp / 2);
    const bobY = Math.abs(Math.sin(p.bob)) * amp * k * 1.4 - amp * k * 0.7, bobX = Math.cos(p.bob) * amp * 0.6 * k;
    p.shake = Math.max(0, p.shake - dt);
    const sh = p.shake * 0.05 * (settings.shake === false ? 0 : 1);
    camera.position.set(p.x + Math.cos(p.yaw) * bobX, p.eye + bobY, p.z - Math.sin(p.yaw) * bobX);
    p.roll += ((-mv.x * 0.025) + (look.x * -0.00015) - p.roll) * (1 - Math.exp(-6 * dt));
    camera.rotation.set(p.pitch * (1 - lb * 0.6) + (Math.random() - 0.5) * sh - lb * 0.06, p.yaw + Math.PI * lb + (Math.random() - 0.5) * sh, p.roll + (Math.random() - 0.5) * sh * 0.5 + lb * 0.05, 'YXZ');
    const fovT = (p.running ? TUNING.fovRun : TUNING.fov) + lb * 6;
    camera.fov += (fovT - camera.fov) * (1 - Math.exp(-5 * dt));
    camera.updateProjectionMatrix();
    arms.update(dt, p, lb);
  };
  p.teleport = (x, z, yaw) => { p.x = x; p.z = z; p.yaw = yaw ?? p.yaw; p.vx = p.vz = 0; };
  p.enterHide = (spot) => { p.hide = spot; p.hy = 0; p.hp = 0; p.preHide = { x: p.x, z: p.z }; p.x = spot.x; p.z = spot.z; p.breath = Math.max(p.breath, 0.6); };
  p.exitHide = () => {
    const s = p.hide; if (!s) return;
    p.hide = null; p.x = s.exit.x; p.z = s.exit.z;
    p.yaw = s.cam.yaw + (p.hy || 0); p.pitch = 0; p.crouch = false;
  };
  return p;
}

// ---------- first-person arms (teal scrub sleeves, brown skin) ----------
function buildArms() {
  const group = new THREE.Group();
  group.name = 'fpArms';
  const skin = new THREE.MeshPhysicalMaterial({ color: '#a8714f', roughness: 0.55, sheen: 0.3, sheenColor: '#ff9f80' });
  const scrub = new THREE.MeshPhysicalMaterial({ color: '#2f8f8a', roughness: 0.9, sheen: 0.6, sheenColor: '#9fe0d8' });
  const mk = (side) => {
    const arm = new THREE.Group();
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.22, 6, 14), skin);
    fore.rotation.x = Math.PI / 2; fore.position.z = -0.13;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 16, 1, true), scrub);
    sleeve.rotation.x = Math.PI / 2; sleeve.position.z = 0.03;
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.03, 0.085, 3, 0.014), skin);
    hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.045, 4, 8), skin);
      f.rotation.x = Math.PI / 2 - 0.5; f.position.set(-0.027 + i * 0.018, -0.012, -0.06 + Math.abs(i - 1.5) * 0.004);
      hand.add(f);
    }
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.035, 4, 8), skin);
    th.rotation.set(Math.PI / 2 - 0.3, 0, side * 0.9); th.position.set(side * -0.045, 0, -0.02);
    hand.add(th);
    hand.position.z = -0.3;
    arm.add(fore, sleeve, hand);
    arm.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.renderOrder = 10; } });
    return arm;
  };
  const L = mk(-1), R = mk(1);
  group.add(L, R);
  let t = 0, vis = 0;
  return {
    group,
    update(dt, p, lb) {
      t += dt;
      // Arms stay just below the frame while walking; they pump into view when you sprint.
      const k = Math.min(1, p.speed / 5);
      const run = p.running ? 1 : 0;
      vis += ((run ? 1 : 0) - vis) * (1 - Math.exp(-8 * dt));
      const breathe = Math.sin(t * (p.exhausted ? 6 : 1.6)) * (p.exhausted ? 0.01 : 0.003);
      for (const [arm, s] of [[L, -1], [R, 1]]) {
        const ph = Math.sin(p.bob + (s > 0 ? 0 : Math.PI));
        const up = Math.max(0, ph) * vis;
        arm.position.set(s * 0.2, -0.5 + vis * 0.16 + up * 0.14 + breathe, -0.16 - up * 0.08);
        arm.rotation.set(0.9 + up * 0.5, s * -0.35, s * 0.25);
      }
      group.visible = vis > 0.02 && lb < 0.35;
    },
  };
}
