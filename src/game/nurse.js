// Head Nurse AI.
// States: patrol → idle (at a place) | investigate (noise / glimpse) → alert (shout) → chase
//         → (lost you) toLast → search → checkGo/checking (hiding spots) → fakeLeave → waitAway → back
//         catch (got you) · stuck (narrow door, overlay) · frozen (debug)
import { findPath, navCellType, losClear, roomAt } from './level.js';
import { collideCircle } from './player.js';
import { FIND_CHANCE } from './hiding.js';
import { POIS } from './layout.js';

export const AI = {
  fov: (62 * Math.PI) / 180,   // half angle
  range: 15, rangeCrouch: 8, darkMul: 0.7, nearSense: 1.3,
  speed: { patrol: 1.35, investigate: 1.9, search: 1.8, toLast: 3.4, chase: 4.3, leave: 1.6 },
  catchDist: 0.9, loseTime: 3.2, eye: 1.5,
  // difficulty knobs (set by difficulty.js)
  spotMul: 1, hearMul: 1, findMul: 1, checks: 3, fakeLeave: 0.45, stuckMul: 1, breathBonus: 0.3, searchRadius: 7, intuition: 0.12, alertTime: 0.85,
  sleepTime: 30, enrageTime: 20,
};
const DARK = new Set(['wardA', 'icu']);
const LABELS = {
  patrol: 'patrolling', idle: 'patrolling', investigate: 'heard something…', look: 'heard something…', alert: 'SPOTTED YOU!', chase: 'CHASING YOU',
  toLast: 'looking for you', search: 'SEARCHING', checkGo: 'SEARCHING', checking: 'checking a hiding spot…', fakeLeave: 'leaving…?', waitAway: 'leaving…?',
  catch: 'GOT YOU', frozen: 'frozen', stuck: 'STUCK IN THE DOOR',
  asleep: 'ASLEEP 💤', waking: 'waking up…', slipped: 'SLIPPED!', eating: 'eating a donut 🍩',
};

export function createNurse(model, anim, level, opts) {
  const n = {
    x: opts.start.x, z: opts.start.z, yaw: Math.PI, speed: 0, state: 'patrol', mode: 'normal',
    path: null, pi: 0, timer: 0, susp: 0, last: null, lost: 0, checks: [], knownSpot: null, heardBreath: null,
    stuck: 0, stuckCool: 0, repath: 0, wdFails: 0, enraged: 0, slipCool: 0, hasKey: true, running: false, head: 0, poi: -1, returned: false, sees: false,
  };
  const spots = opts.spots;
  const world = opts.world;

  // ---------------------------------------------------------- movement
  function goTo(x, z) { n.path = findPath(level.nav, n.x, n.z, x, z); n.pi = 1; n.goal = { x, z }; return !!n.path; }
  function move(dt, speed, turnRate = 4) {
    // watchdog: no progress for 2.5 s → re-plan (and nudge if it keeps happening)
    n.wd = (n.wd || 0) + dt;
    if (n.wd > 2.5) {
      if (n.wdPos && Math.hypot(n.x - n.wdPos.x, n.z - n.wdPos.z) < 0.3 && n.goal) {
        const tgt = n.path && n.path[n.pi];
        if (n.wdFails++ > 0 && tgt) { n.x += (tgt.x - n.x) * 0.5; n.z += (tgt.z - n.z) * 0.5; }
        goTo(n.goal.x, n.goal.z);
      } else n.wdFails = 0;
      n.wd = 0; n.wdPos = { x: n.x, z: n.z };
    }
    let target = n.path && n.path[n.pi];
    while (target && Math.hypot(target.x - n.x, target.z - n.z) < 0.25) { n.pi++; target = n.path[n.pi]; }
    if (!target) { n.speed *= 0.8; return true; }
    const dx = target.x - n.x, dz = target.z - n.z;
    const want = Math.atan2(dx, dz);
    let dy = want - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    n.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * turnRate);
    const turnSlow = Math.max(0.25, Math.cos(Math.min(Math.abs(dy), 1.5)));
    n.speed += (speed * turnSlow - n.speed) * (1 - Math.exp(-5 * dt));
    n.x += Math.sin(n.yaw) * n.speed * dt;
    n.z += Math.cos(n.yaw) * n.speed * dt;
    collideCircle(walls, n, 0.22);
    // wet floor: down she goes
    if (n.slipCool <= 0 && world.items?.puddleAt(n.x, n.z)) {
      n.resume = n.state === 'chase' ? 'chase' : 'patrol';
      setState('slipped', 2.8); n.speed = 0; n.slipCool = 6; world.onSlip?.(); return 'slip';
    }
    // narrow door: her hips!
    if (navCellType(level.nav, n.x, n.z) === 2 && n.stuckCool <= 0) {
      n.stuck = (n.speed > 2.5 ? 2.4 : 1.7) * AI.stuckMul;
      const d = level.doors.filter((q) => q.narrow).sort((a, b) => Math.hypot(a.x - n.x, a.z - n.z) - Math.hypot(b.x - n.x, b.z - n.z))[0];
      if (d) { n.x = d.x; n.z = d.z; n.yaw = d.a === 'h' ? (Math.cos(n.yaw) >= 0 ? 0 : Math.PI) : (Math.sin(n.yaw) >= 0 ? Math.PI / 2 : -Math.PI / 2); }
      n.onStuck?.(d);
    }
    return false;
  }
  const walls = level.colliders.filter((c) => c.wall);
  function face(x, z, dt, rate = 5) {
    const want = Math.atan2(x - n.x, z - n.z);
    let dy = want - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    n.yaw += Math.sign(dy) * Math.min(Math.abs(dy), dt * rate);
  }
  function setState(s, t = 0) { n.state = s; n.timer = t; n.path = null; }

  // ---------------------------------------------------------- senses
  function canSee(p, ignoreHide = false) {
    const dx = p.x - n.x, dz = p.z - n.z, d = Math.hypot(dx, dz);
    if (!ignoreHide && p.hide) {
      if (p.hide.type === 'curtain') { if (d > 2.6) return false; }
      else if (p.hide.type === 'fake') { if (!(p.fakeMoved > 0 && d < 6)) return false; }
      else return false;
    }
    const room = roomAt(p.x, p.z);
    let range = (p.crouch ? AI.rangeCrouch : AI.range) * (room && DARK.has(room.id) ? AI.darkMul : 1);
    if (d > range) return false;
    const fx = Math.sin(n.yaw + n.head), fz = Math.cos(n.yaw + n.head);
    const cos = (dx * fx + dz * fz) / (d || 1);
    if (d > AI.nearSense && cos < Math.cos(AI.fov)) return false;
    if (d <= AI.nearSense && p.crouch && cos < 0) return false; // sneaking right behind her
    return losClear(level.sight, n.x, n.z, p.x, p.z, p.crouch && !p.hide ? 4 : 2, 0.35);
  }

  function hear(p) {
    let best = null;
    for (const e of world.noises) {
      const d = Math.hypot(e.x - n.x, e.z - n.z);
      const r = (losClear(level.sight, n.x, n.z, e.x, e.z, 1, 0.3) ? e.r : e.r * 0.55) * AI.hearMul;
      if (d <= r && (!best || e.r > best.r)) best = e;
    }
    return best;
  }

  // ---------------------------------------------------------- decisions
  function pickPOI() {
    const opts2 = POIS.map((p, i) => [p, i]).filter(([, i]) => i !== n.poi);
    const tot = opts2.reduce((s, [p]) => s + p[2], 0);
    let r = Math.random() * tot;
    for (const [p, i] of opts2) { r -= p[2]; if (r <= 0) { n.poi = i; return p; } }
    return opts2[0][0];
  }
  function startSearch(x, z, maxChecks = AI.checks) {
    setState('search', 2.2);
    n.searchAt = { x, z };
    n.checked = new Set();
    const near = spots.filter((s) => Math.hypot(s.x - x, s.z - z) < AI.searchRadius).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    n.checks = near.slice(0, maxChecks);
    // "how did she KNOW?!" — sometimes she just goes for your spot
    const ps = n.player?.hide;
    if (ps && !n.checks.includes(ps) && Math.hypot(ps.x - x, ps.z - z) < 14 && Math.random() < AI.intuition) n.checks.splice(Math.min(1, n.checks.length), 0, ps);
    for (const pri of [n.heardBreath, n.knownSpot]) if (pri) { n.checks = [pri, ...n.checks.filter((s) => s !== pri)]; }
  }
  function nextCheck() {
    // heard breathing from a spot? check that one next
    if (n.heardBreath && !n.checked?.has(n.heardBreath)) n.checks = [n.heardBreath, ...n.checks.filter((q) => q !== n.heardBreath)];
    const s = n.checks.shift();
    if (s) (n.checked ||= new Set()).add(s);
    if (!s) {
      if (!n.returned && Math.random() < AI.fakeLeave) { // pretend to leave, then come back (ragebait)
        const far = POIS.filter((p) => { const d = Math.hypot(p[0] - n.x, p[1] - n.z); return d > 5 && d < 12; });
        const p = far[Math.floor(Math.random() * far.length)];
        if (p && goTo(p[0], p[1])) { n.state = 'fakeLeave'; return; }
      }
      n.returned = false; n.knownSpot = null; n.heardBreath = null;
      setState('patrol');
      return;
    }
    n.checkSpot = s;
    setState('checkGo');
    goTo(s.check.x, s.check.z);
  }
  function catchPlayer(reason, spot) {
    setState('catch', 99);
    n.speed = 0;
    world.onCatch(reason, spot);
  }

  // ---------------------------------------------------------- update
  n.update = (dt, t, p) => {
    n.player = p;
    n.stuckCool = Math.max(0, n.stuckCool - dt);
    if (n.mode === 'frozen') { n.speed = 0; anim.play('idle'); place(); return; }
    if (n.state === 'catch') { face(p.x, p.z, dt, 8); anim.play(n.catchAnim || 'grab', 0.15); place(); return; }
    n.slipCool = Math.max(0, n.slipCool - dt);
    n.enraged = Math.max(0, n.enraged - dt);
    if (n.state === 'asleep') {
      n.timer -= dt; n.speed = 0; n.sees = false;
      anim.play('sleep', 0.5);
      if (n.timer <= 0) { setState('waking', 1.8); world.onWake?.(); }
      place(); return;
    }
    if (n.state === 'waking') {
      n.timer -= dt; n.speed = 0;
      anim.play('shout', 0.4);
      if (n.timer <= 0) { n.enraged = AI.enrageTime; n.searchAt = { x: p.x, z: p.z }; setState('toLast'); goTo(p.x + (Math.random() - 0.5) * 4, p.z + (Math.random() - 0.5) * 4); }
      place(); return;
    }
    if (n.state === 'slipped' || n.state === 'eating') {
      n.timer -= dt; n.speed = 0;
      anim.play(n.state === 'slipped' ? 'slipped' : 'eat', 0.25);
      n.sees = n.state === 'eating' && canSee(p);
      if (n.timer <= 0) {
        if (n.resume === 'chase' && n.last) { setState('chase'); n.repath = 0; }
        else setState('patrol');
      }
      place(); return;
    }

    // stuck in a narrow door: wiggle until free (she still sees and shouts)
    if (n.stuck > 0) {
      n.stuck -= dt;
      anim.play('stuck', 0.15);
      n.speed = 0;
      n.sees = canSee(p);
      if (n.sees && n.state === 'chase') { n.last = { x: p.x, z: p.z }; n.lost = 0; }
      if (n.stuck <= 0) { n.stuckCool = 2.5; n.path = null; n.repath = 0; }
      place();
      return;
    }

    // --- senses
    n.head = ['idle', 'look', 'search', 'checking', 'waitAway'].includes(n.state) ? Math.sin(t * 1.3) * 0.8 : n.state === 'patrol' ? Math.sin(t * 0.6) * 0.25 : 0;
    const sees = n.sees = n.mode === 'chase' ? !p.hide : canSee(p);
    const d = Math.hypot(p.x - n.x, p.z - n.z);
    if (sees) {
      const room = roomAt(p.x, p.z);
      const range = (p.crouch ? AI.rangeCrouch : AI.range) * (room && DARK.has(room.id) ? AI.darkMul : 1);
      const close = Math.max(0, 1 - d / range);
      let rate = (0.35 + 1.7 * close * close) * AI.spotMul * (n.enraged > 0 ? 2 : 1);
      if (p.running) rate *= 1.6;
      if (p.crouch) rate *= 0.6;
      if (d < 2.6 || n.state === 'search' || n.state === 'checking') rate *= 3;
      n.susp = Math.min(1, n.susp + rate * dt);
    } else if (n.state !== 'chase') n.susp = Math.max(0, n.susp - 0.3 * dt);
    const heard = n.mode === 'chase' ? null : hear(p);
    // breathing while hidden right next to her
    if (p.hide && !p.holding && d < 2.3 && p.hide.type !== 'curtain') n.heardBreath = p.hide;

    for (const dn of world.items?.donuts || []) {
      if (!dn.landed || dn.ignored) continue;
      const dd = Math.hypot(dn.x - n.x, dn.z - n.z);
      if (dd < 1.1 || (n.state === 'chase' && dd < 2.2)) {
        if (n.state === 'chase' && Math.random() > 0.7 + (AI.donutLove ?? 0)) { dn.ignored = true; continue; }
        n.resume = n.state === 'chase' ? 'chase' : 'patrol';
        world.items.removeDonut(dn);
        setState('eating', AI.eatTime ?? 6); world.onEat?.();
        place(); return;
      }
    }
    const calm = ['patrol', 'idle', 'investigate', 'look', 'search', 'checkGo', 'checking', 'fakeLeave', 'waitAway', 'toLast'];
    if (calm.includes(n.state)) {
      if (n.susp >= 1 || n.mode === 'chase') { setState('alert', n.mode === 'chase' ? 0.5 : AI.alertTime); n.alertedAt = t; world.onSpotted?.(); }
      else if (sees && n.susp > 0.35 && !['investigate', 'checking'].includes(n.state)) { setState('investigate'); goTo(p.x, p.z); n.invAt = { x: p.x, z: p.z }; }
      else if (heard && ['patrol', 'idle', 'look', 'fakeLeave', 'waitAway', 'search'].includes(n.state)) { setState('investigate'); goTo(heard.x, heard.z); n.invAt = { x: heard.x, z: heard.z }; n.susp = Math.max(n.susp, 0.3); }
    }

    let walkSpeed = 0;
    switch (n.state) {
      case 'patrol': {
        if (!n.path) { const poi = pickPOI(); if (!goTo(poi[0], poi[1])) n.path = null; }
        if (move(dt, AI.speed.patrol * (n.enraged > 0 ? 1.6 : 1), 3.5) === true) setState('idle', n.enraged > 0 ? 0.6 : 2 + Math.random() * 3);
        walkSpeed = AI.speed.patrol;
        break;
      }
      case 'idle': case 'look': case 'waitAway': {
        n.timer -= dt; n.speed = 0;
        if (n.timer <= 0) {
          if (n.state === 'look') { Math.random() < 0.5 ? startSearch(n.x, n.z, 1) : setState('patrol'); }
          else if (n.state === 'waitAway') { n.returned = true; setState('toLast'); goTo(n.searchAt.x, n.searchAt.z); }
          else setState('patrol');
        }
        break;
      }
      case 'investigate': {
        if (!n.path && n.invAt) goTo(n.invAt.x, n.invAt.z);
        if (move(dt, AI.speed.investigate, 4.5) === true) setState('look', 2.5);
        walkSpeed = AI.speed.investigate;
        break;
      }
      case 'alert': {
        n.timer -= dt; n.speed = 0;
        face(p.x, p.z, dt, 8);
        if (n.timer <= 0) { setState('chase'); n.last = { x: p.x, z: p.z }; n.lost = 0; n.repath = 0; }
        break;
      }
      case 'chase': {
        if (sees) {
          n.last = { x: p.x + (p.vx || 0) * 0.4, z: p.z + (p.vz || 0) * 0.4 };
          n.lost = 0;
        } else n.lost += dt;
        // she watched you hide → she knows exactly where you are
        if (p.hide && n.knownSpot === p.hide) { n.checkSpot = p.hide; setState('checkGo'); goTo(p.hide.check.x, p.hide.check.z); break; }
        n.repath -= dt;
        if (n.repath <= 0 || !n.path) { n.repath = 0.35; goTo(n.last.x, n.last.z); }
        const arrived = move(dt, AI.speed.chase + (n.enraged > 0 ? 0.6 : 0), 7) === true;
        if (n.state !== 'chase') break;
        walkSpeed = AI.speed.chase;
        if (sees && !p.hide && d < AI.catchDist) { catchPlayer(p.running ? 'Running in the corridors' : 'Wandering around during your shift'); break; }
        if (!sees && (n.lost > AI.loseTime || arrived)) { if (arrived || n.lost > AI.loseTime + 2) { n.susp = 0.6; startSearch(n.last.x, n.last.z); } }
        break;
      }
      case 'toLast': {
        if (move(dt, n.returned ? AI.speed.search : AI.speed.toLast, 5) === true) startSearch(n.x, n.z, n.returned ? 1 : AI.checks);
        walkSpeed = AI.speed.search;
        break;
      }
      case 'search': {
        n.timer -= dt; n.speed = 0;
        if (n.timer <= 0) nextCheck();
        break;
      }
      case 'checkGo': {
        const s = n.checkSpot;
        if (move(dt, n.knownSpot === s ? AI.speed.chase * 0.8 : AI.speed.search, 5) === true) setState('checking', n.knownSpot === s ? 0.5 : 1.3);
        walkSpeed = AI.speed.search;
        break;
      }
      case 'checking': {
        const s = n.checkSpot;
        face(s.x, s.z, dt, 6);
        n.timer -= dt; n.speed = 0;
        if (n.timer <= 0) {
          if (p.hide === s) {
            let chance = FIND_CHANCE[s.type] * AI.findMul;
            if (s.type === 'fake' && p.fakeMoved > 0) chance = 1;
            if (p.holding) chance *= 0.4;
            if (n.heardBreath === s) chance += AI.breathBonus;
            if (n.knownSpot === s) chance = 1;
            if (Math.random() < chance) { catchPlayer(REASON[s.type], s); break; }
          }
          nextCheck();
        }
        break;
      }
      case 'fakeLeave': {
        if (move(dt, AI.speed.leave, 4) === true) setState('waitAway', 3.5 + Math.random() * 1.5);
        walkSpeed = AI.speed.leave;
        break;
      }
    }

    // --- animation
    n.running = n.speed > 2.2;
    if (n.state === 'alert') anim.play('shout', 0.15);
    else if (['search', 'look', 'checking', 'waitAway'].includes(n.state)) anim.play('search', 0.3);
    else if (n.speed < 0.15) anim.play('idle', 0.4);
    else {
      anim.params.speed = Math.max(0.6, n.speed / AI.speed.patrol);
      anim.params.wiggle = n.running ? 1.5 : 1.15;
      anim.play(n.running ? 'run' : 'walk', 0.25);
    }
    place();
  };
  const REASON = {
    locker: 'Hiding in a locker during your shift', bed: 'Lying under a patient\u2019s bed (unprofessional)', cart: 'Sitting in the dirty laundry',
    curtain: 'Hiding behind a curtain like a child', fake: 'Pretending to be a patient',
  };
  function place() { model.position.set(n.x, 0, n.z); model.rotation.y = n.yaw; }

  n.label = () => (n.stuck > 0 ? LABELS.stuck : (n.enraged > 0 && !['asleep', 'waking'].includes(n.state) ? '😡 ENRAGED · ' : '') + (LABELS[n.state] || n.state));
  // anesthesia: works from behind, or while she's stuck / slipped / eating
  n.inject = (p) => {
    const dx = p.x - n.x, dz = p.z - n.z, d = Math.hypot(dx, dz);
    if (d > 1.8 || ['asleep', 'waking', 'catch'].includes(n.state)) return 'far';
    const cos = (dx * Math.sin(n.yaw) + dz * Math.cos(n.yaw)) / (d || 1);
    const vulnerable = cos < -0.17 || n.stuck > 0 || ['slipped', 'eating'].includes(n.state);
    if (!vulnerable) { n.susp = 1; n.last = { x: p.x, z: p.z }; setState('alert', 0.4); return 'slap'; }
    n.stuck = 0; n.enraged = 0; n.susp = 0; n.knownSpot = null; n.heardBreath = null;
    setState('asleep', AI.sleepTime);
    return 'asleep';
  };
  n.playerHid = (p, spot) => { // called when the player gets into a hiding spot
    const seen = canSee(p, true) || (n.state === 'chase' && !n.lost && Math.hypot(p.x - n.x, p.z - n.z) < 10) || (n.susp > 0.5 && Math.hypot(p.x - n.x, p.z - n.z) < 8);
    if (seen) n.knownSpot = spot;
  };
  n.setMode = (m) => { n.mode = m; if (m === 'chase') { setState('alert', 0.5); } else if (n.state === 'chase' || n.state === 'alert') setState('patrol'); };
  n.reset = (x, z) => { n.catchAnim = null; n.x = x; n.z = z; n.speed = 0; n.stuck = 0; n.susp = 0; n.enraged = 0; n.slipCool = 0; n.knownSpot = null; n.heardBreath = null; n.returned = false; n.checks = []; setState('patrol'); place(); };
  n.setState = setState;
  n.canSee = canSee;
  place();
  return n;
}
