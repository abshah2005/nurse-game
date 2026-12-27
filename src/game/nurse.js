// Head Nurse — Phase 2 behaviour: patrol route, optional "chase test", stuck in narrow doors.
// (Real AI with hearing/sight/search comes in Phase 3.)
import * as THREE from 'three';
import { findPath, navCellType } from './level.js';
import { collideCircle } from './player.js';

export function createNurse(model, anim, level, opts) {
  const n = {
    x: opts.start.x, z: opts.start.z, yaw: 0, speed: 0, mode: 'patrol', path: null, pi: 0, wp: 0,
    stuck: 0, stuckCool: 0, repath: 0, running: false, caughtCool: 0, state: 'walk', shout: 0,
  };
  const route = opts.patrol;
  const setPathTo = (tx, tz) => { n.path = findPath(level.nav, n.x, n.z, tx, tz); n.pi = 1; };
  setPathTo(route[0][0], route[0][1]);

  n.update = (dt, t, player) => {
    n.caughtCool = Math.max(0, n.caughtCool - dt);
    n.stuckCool = Math.max(0, n.stuckCool - dt);
    if (n.mode === 'frozen') { n.speed = 0; anim.play('idle'); place(); return; }
    // stuck in a narrow door: wiggle until free
    if (n.stuck > 0) {
      n.stuck -= dt;
      anim.play('stuck', 0.15);
      n.speed = 0;
      if (n.stuck <= 0) { n.stuckCool = 2.5; anim.play(n.mode === 'chase' ? 'run' : 'walk', 0.2); }
      place();
      return;
    }
    if (n.shout > 0) { n.shout -= dt; anim.play('shout', 0.15); place(); return; }
    const chase = n.mode === 'chase';
    if (chase) {
      n.repath -= dt;
      if (n.repath <= 0) { n.repath = 0.4; setPathTo(player.x, player.z); }
    }
    let target = n.path && n.path[n.pi];
    if (!target) {
      if (!chase) { n.wp = (n.wp + 1) % route.length; setPathTo(route[n.wp][0], route[n.wp][1]); }
      target = n.path && n.path[n.pi];
      if (!target) { place(); return; }
    }
    const dx = target.x - n.x, dz = target.z - n.z, d = Math.hypot(dx, dz);
    if (d < 0.25) { n.pi++; place(); return; }
    const want = Math.atan2(dx, dz);
    let dy = want - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    n.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * (chase ? 7 : 3.5));
    const vmax = chase ? 4.3 : 1.35;
    const turnSlow = Math.max(0.25, Math.cos(Math.min(Math.abs(dy), 1.5)));
    n.speed += (vmax * turnSlow - n.speed) * (1 - Math.exp(-5 * dt));
    n.x += Math.sin(n.yaw) * n.speed * dt;
    n.z += Math.cos(n.yaw) * n.speed * dt;
    collideCircle(level.colliders.filter((c) => c.wall), n, 0.22);
    // narrow door? (her hips!)
    if (navCellType(level.nav, n.x, n.z) === 2 && n.stuckCool <= 0) {
      n.stuck = chase ? 2.4 : 1.7;
      // wedge her hips right in the frame
      const d = level.doors.filter((q) => q.narrow).sort((a, b) => Math.hypot(a.x - n.x, a.z - n.z) - Math.hypot(b.x - n.x, b.z - n.z))[0];
      if (d) { n.x = d.x; n.z = d.z; n.yaw = d.a === 'h' ? (Math.cos(n.yaw) >= 0 ? 0 : Math.PI) : (Math.sin(n.yaw) >= 0 ? Math.PI / 2 : -Math.PI / 2); }
      n.onStuck?.(d);
    }
    n.running = chase && n.speed > 2;
    anim.params.speed = chase ? 1 : Math.max(0.5, n.speed / 1.35);
    anim.params.wiggle = chase ? 1.5 : 1.15;
    anim.play(n.running ? 'run' : 'walk', 0.25);
    // caught?
    if (chase && n.caughtCool <= 0 && Math.hypot(player.x - n.x, player.z - n.z) < 0.85) { n.caughtCool = 3; n.onCatch?.(); }
    place();
  };
  function place() {
    model.position.set(n.x, 0, n.z);
    model.rotation.y = n.yaw;
  }
  n.setMode = (m) => { n.mode = m; n.path = null; n.repath = 0; if (m === 'chase') n.shout = 0.9; if (m === 'patrol') setPathTo(route[n.wp][0], route[n.wp][1]); };
  n.reset = (x, z) => { n.x = x; n.z = z; n.speed = 0; n.path = null; n.stuck = 0; if (n.mode === 'patrol') setPathTo(route[n.wp][0], route[n.wp][1]); };
  return n;
}
