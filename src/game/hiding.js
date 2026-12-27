// Hiding spots: lockers, under beds, laundry carts, behind curtains, fake patient in an empty bed.
import { PROPS, BEDS, CURTAIN_SPOTS } from './layout.js';

// chance she finds you when she checks the spot you're in (before breath modifiers)
export const FIND_CHANCE = { locker: 0.55, bed: 0.45, cart: 0.5, curtain: 0.9, fake: 0.12 };
export const LABEL = { locker: 'Hide in locker', bed: 'Hide under the bed', cart: 'Hide in laundry cart', curtain: 'Hide behind curtain', fake: 'Lie in bed (fake patient)' };
export const NOISE = { locker: 3.5, bed: 1.5, cart: 2.5, curtain: 1, fake: 1.5 };

const yawFacing = (fx, fz) => Math.atan2(-fx, -fz); // player yaw whose forward is (fx, fz)

function freePoint(level, cx, cz, dirs, dist) {
  for (const [dx, dz] of dirs) {
    const x = cx + dx * dist, z = cz + dz * dist;
    const blocked = level.colliders.some((c) => x > c.x0 - 0.3 && x < c.x1 + 0.3 && z > c.z0 - 0.3 && z < c.z1 + 0.3);
    if (!blocked) return { x, z, dx, dz };
  }
  return { x: cx + dirs[0][0] * dist, z: cz + dirs[0][1] * dist, dx: dirs[0][0], dz: dirs[0][1] };
}

export function buildSpots(level) {
  const spots = [];
  for (const [name, x, z, rot] of PROPS) {
    if (name === 'lockerBank') {
      const ax = Math.cos(rot), az = -Math.sin(rot), fx = Math.sin(rot), fz = Math.cos(rot);
      for (let i = 0; i < 4; i++) {
        const lx = x + ax * (i - 1.5) * 0.43, lz = z + az * (i - 1.5) * 0.43;
        spots.push({
          type: 'locker', x: lx, z: lz,
          cam: { x: lx + fx * 0.3, y: 1.58, z: lz + fz * 0.3, yaw: yawFacing(fx, fz), pitch: -0.05 },
          exit: { x: lx + fx * 0.75, z: lz + fz * 0.75 }, check: { x: lx + fx * 0.85, z: lz + fz * 0.85 },
        });
      }
    } else if (name === 'laundryCart') {
      const e = freePoint(level, x, z, [[Math.sin(rot), Math.cos(rot)], [-Math.sin(rot), -Math.cos(rot)], [Math.cos(rot), -Math.sin(rot)], [-Math.cos(rot), Math.sin(rot)]], 0.95);
      spots.push({ type: 'cart', x, z, cam: { x, y: 0.82, z, yaw: yawFacing(e.dx, e.dz), pitch: 0.05 }, exit: e, check: e });
    }
  }
  for (const b of BEDS) {
    const r = b.rot ?? Math.PI;
    const hx = Math.sin(r), hz = Math.cos(r);      // towards the head end
    const sx = Math.cos(r), sz = -Math.sin(r);     // across the bed
    const e = freePoint(level, b.x, b.z, [[sx, sz], [-sx, -sz]], 0.85);
    spots.push({ type: 'bed', x: b.x, z: b.z, cam: { x: b.x, y: 0.26, z: b.z, yaw: yawFacing(e.dx, e.dz), pitch: 0.02 }, exit: e, check: e, crouchOnly: true });
    if (!b.patient) {
      spots.push({
        type: 'fake', x: b.x + hx * 0.5, z: b.z + hz * 0.5,
        cam: { x: b.x + hx * 0.62, y: 0.98, z: b.z + hz * 0.62, yaw: yawFacing(-hx, -hz), pitch: 0.42 },
        exit: e, check: { x: e.x - hx * 0.4, z: e.z - hz * 0.4 },
      });
    }
  }
  for (const [x, z, yaw] of CURTAIN_SPOTS) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    spots.push({ type: 'curtain', x, z, cam: { x, y: 1.55, z, yaw, pitch: 0 }, exit: { x, z }, check: { x: x + fx, z: z + fz } });
  }
  for (const s of spots) s.label = LABEL[s.type];
  return spots;
}

// Spot the player can use right now (close, in front of them)
export function spotInReach(spots, p) {
  let best = null, bd = 1.5;
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
  for (const s of spots) {
    const tx = s.type === 'curtain' ? s.x : s.x, tz = s.z;
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d > bd) continue;
    if (d > 0.35 && (dx * fx + dz * fz) / d < 0.35) continue; // must face it
    if (s.crouchOnly && !p.crouch) continue;
    best = s; bd = d;
  }
  return best;
}
