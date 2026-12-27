// Balance bot: plays the real player + Head Nurse code at a fixed timestep (no rendering).
// Scenarios:
//   chase  — she has just spotted you 6–9 m away. Survive 90 s.
//   explore — walk between rooms for 150 s like you would while doing tasks. Do you get caught?
// Strategies: 'smart' (flees through narrow doors, breaks line of sight, hides, holds breath) and 'panic' (just runs).
import { findPath, losClear } from '/src/game/level.js';
import { POIS } from '/src/game/layout.js';
import { applyDifficulty } from '/src/game/difficulty.js';

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pathLen = (p) => { if (!p) return 1e9; let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return l; };

export function runTrials({ difficulty = 'normal', n = 40, scenario = 'chase', strategy = 'smart', seconds, seed = 1 }) {
  const G = window.__game, P = G.player, N = G.nurse(), level = G.level, world = G.world;
  applyDifficulty(difficulty);
  const realRandom = Math.random;
  Math.random = rng(seed * 7919 + (difficulty.length * 31) + (strategy.length * 7) + scenario.length);
  const dur = seconds ?? (scenario === 'chase' ? 90 : 150);
  const results = [];
  let caught = false;
  const origCatch = world.onCatch;
  world.onCatch = () => { caught = true; };
  const narrow = level.doors.filter((d) => d.narrow);
  const free = (x, z) => !level.colliders.some((c) => x > c.x0 - 0.35 && x < c.x1 + 0.35 && z > c.z0 - 0.35 && z < c.z1 + 0.35);
  try {
    for (let trial = 0; trial < n; trial++) {
      caught = false;
      P.hide = null; P.forceLook = null; P.stamina = 1; P.exhausted = false; P.breath = 1; P.crouch = false; P.vx = P.vz = 0;
      // --- set up
      let ok = false;
      for (let tries = 0; tries < 60 && !ok; tries++) {
        const poi = POIS[Math.floor(Math.random() * POIS.length)];
        const px = poi[0] + (Math.random() - 0.5) * 2, pz = poi[1] + (Math.random() - 0.5) * 2;
        if (!free(px, pz)) continue;
        if (scenario === 'chase') {
          const a = Math.random() * Math.PI * 2, d = 6 + Math.random() * 3;
          const nx = px + Math.cos(a) * d, nz = pz + Math.sin(a) * d;
          if (!free(nx, nz) || !losClear(level.sight, nx, nz, px, pz, 2, 0.3)) continue;
          P.teleport(px, pz, 0);
          N.reset(nx, nz); N.yaw = Math.atan2(px - nx, pz - nz); N.setState('alert', window.__AI?.alertTime ?? 0.85);
        } else {
          const far = POIS.filter((q) => Math.hypot(q[0] - px, q[1] - pz) > 12);
          const q = far[Math.floor(Math.random() * far.length)];
          P.teleport(px, pz, 0);
          N.reset(q[0], q[1]);
        }
        ok = true;
      }
      if (!ok) continue;
      // --- bot state
      let mode = 'flee', target = null, path = null, pi = 0, retarget = 0, unseen = 0, step = 0, hideSpot = null, visits = 0, wait = 0;
      const dt = 1 / 30;
      let t = 0;
      const goTo = (x, z) => { path = findPath(level.nav, P.x, P.z, x, z); pi = 1; target = { x, z }; };
      const pickFlee = () => {
        const cands = POIS.map((q) => ({ x: q[0], z: q[1] }));
        if (strategy === 'smart') for (const d of narrow) for (const sd of [-1, 1]) cands.push(d.a === 'h' ? { x: d.x, z: d.z + sd * 1.5, narrow: d } : { x: d.x + sd * 1.5, z: d.z, narrow: d });
        let best = null, bs = -1e9;
        for (const c of cands) {
          const mp = findPath(level.nav, P.x, P.z, c.x, c.z); if (!mp) continue;
          const my = pathLen(mp);
          if (my < 3) continue;
          // never run past her: reject routes that come within 2.5 m of her
          let close = false;
          for (const q of mp) if (Math.hypot(q.x - N.x, q.z - N.z) < 2.5) { close = true; break; }
          if (close) continue;
          const her = strategy === 'smart' ? pathLen(findPath(level.nav, N.x, N.z, c.x, c.z)) : Math.hypot(c.x - N.x, c.z - N.z);
          let score = her - my * 0.8;
          if (strategy === 'smart') score += Math.min(my, 14) * 0.3; // prefer going somewhere, not dithering
          if (c.narrow && strategy === 'smart') score += 4;
          if (score > bs) { bs = score; best = { c, mp }; }
        }
        if (best) { path = best.mp; pi = 1; target = best.c; return; }
        // nowhere good: just back away from her
        const ax = P.x - N.x, az = P.z - N.z, l = Math.hypot(ax, az) || 1;
        for (const k of [5, 3, 2]) for (const rot of [0, 0.6, -0.6, 1.2, -1.2]) {
          const c = Math.cos(rot), sn = Math.sin(rot);
          const dx = (ax * c - az * sn) / l, dz = (ax * sn + az * c) / l;
          const mp = findPath(level.nav, P.x, P.z, P.x + dx * k, P.z + dz * k);
          if (mp && mp.length > 1) { path = mp; pi = 1; return; }
        }
      };
      const trace = [];
      for (; t < dur && !caught; t += dt) {
        if (Math.round(t * 30) % 15 === 0) trace.push(`${t.toFixed(1)}:d${Math.hypot(N.x - P.x, N.z - P.z).toFixed(1)} ${N.state} p${P.x.toFixed(1)},${P.z.toFixed(1)} sp${P.speed.toFixed(1)} st${P.stamina.toFixed(2)} ${mode}${P.hide ? '[H:' + P.hide.type + ']' : ''}`);
        const input = { move: { x: 0, y: 0 }, run: false, lookBack: false, crouch: false, crouchHold: false, breath: false, consumeLook: () => ({ x: 0, y: 0 }) };
        const dN = Math.hypot(N.x - P.x, N.z - P.z);
        const hunting = ['alert', 'chase'].includes(N.state);
        const searching = ['toLast', 'search', 'checkGo', 'checking', 'investigate', 'look'].includes(N.state);
        unseen = N.sees ? 0 : unseen + dt;
        if (P.hide) {
          input.breath = dN < 4.5 && P.breath > 0.08;
          if (!hunting && !searching && dN > 14) { P.exitHide(); mode = scenario === 'chase' ? 'flee' : 'explore'; path = null; }
        } else {
          const seeHer = dN < 11 && losClear(level.sight, P.x, P.z, N.x, N.z, 2, 0.3);
          if (scenario === 'explore' && !hunting && !(searching && dN < 10) && !seeHer) {
            mode = 'explore';
            if (!path || pi >= path.length) {
              if (wait > 0) wait -= dt;
              else { const q = POIS[Math.floor(Math.random() * POIS.length)]; goTo(q[0], q[1]); visits++; wait = 2 + Math.random() * 4; }
            }
          } else if (mode !== 'hide') mode = 'flee';
          if (mode === 'flee') {
            retarget -= dt;
            if (retarget <= 0 || !path || pi >= path.length) { pickFlee(); retarget = 1.0; }
            // smart: out of sight and a hiding spot is close → hide
            if (strategy === 'smart' && unseen > 1.2 && (hunting || searching)) {
              const lk = N.last || { x: N.x, z: N.z };
              const s = G.spots.filter((q) => q.type !== 'curtain' && Math.hypot(q.exit.x - P.x, q.exit.z - P.z) < 5 && Math.hypot(q.x - lk.x, q.z - lk.z) > 7.5 && Math.hypot(q.x - N.x, q.z - N.z) > 6)
                .sort((a, b) => Math.hypot(a.exit.x - P.x, a.exit.z - P.z) - Math.hypot(b.exit.x - P.x, b.exit.z - P.z))[0];
              if (s) { hideSpot = s; mode = 'hide'; goTo(s.exit.x, s.exit.z); }
            }
          }
          if (mode === 'hide' && !N.sees && Math.hypot(hideSpot.x - P.x, hideSpot.z - P.z) < 1.3) {
            if (hideSpot.crouchOnly) P.crouch = true;
            P.enterHide(hideSpot); world.noises.push({ x: hideSpot.x, z: hideSpot.z, r: 1.5 }); N.playerHid(P, hideSpot); mode = 'hidden';
          } else if (mode === 'hide' && N.sees) { mode = 'flee'; retarget = 0; }
          // follow path
          if (!P.hide && path) {
            while (path[pi] && Math.hypot(path[pi].x - P.x, path[pi].z - P.z) < 0.35) pi++;
            const w = path[pi];
            if (w) {
              P.yaw = Math.atan2(-(w.x - P.x), -(w.z - P.z));
              input.move.y = 1;
              input.run = mode !== 'explore' || hunting;
            }
          }
        }
        P.update(dt, input);
        if (!P.hide && P.speed > 0.4) {
          step += P.speed * dt;
          if (step > (P.running ? 1.6 : 1.2)) { step = 0; world.noises.push({ x: P.x, z: P.z, r: P.crouch ? 0.8 : P.running ? 10 : 4 }); }
        }
        N.update(dt, t, P);
        world.noises.length = 0;
      }
      results.push({ caught, t: +t.toFixed(1), visits, trace: caught ? trace.slice(-24).join(' | ') : null });
    }
  } finally {
    world.onCatch = origCatch;
    Math.random = realRandom;
    P.hide = null;
  }
  const c = results.filter((r) => r.caught);
  return {
    difficulty, scenario, strategy, n: results.length,
    survived: Math.round((100 * (results.length - c.length)) / results.length) + '%',
    medianCatch: c.length ? c.map((r) => r.t).sort((a, b) => a - b)[Math.floor(c.length / 2)] + 's' : '-',
    traces: results.filter((r) => r.trace).slice(0, 3).map((r) => r.trace),
  };
}
