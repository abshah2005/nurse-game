// Shared building blocks for characters.
import { smooth } from '../bake.mjs';

// Skin split into: body (5mm), head (2.5mm) and hands (2.8mm) with hidden overlaps.
export function skinLayers({ parts, lm, color, mat, bodyTarget = 16000, headTarget = 11000, handTarget = 2600, wristCover = true, neckCut }) {
  const S = lm.headScale / (lm.headScale || 1);
  const ny = neckCut ?? lm.neckY;
  const H = lm.H, hs = lm.headScale;
  const rN = (x, z) => Math.hypot(x, z + 0.01);
  const wr = [1, -1].map((sd) => ({ sd, w: [lm.wristL[0] * sd, lm.wristL[1], lm.wristL[2]], d: [lm.dirL[0] * sd, lm.dirL[1], lm.dirL[2]] }));
  const along = (W, x, y, z) => (x - W.w[0]) * W.d[0] + (y - W.w[1]) * W.d[1] + (z - W.w[2]) * W.d[2];
  const armX = lm.shX + 0.12;
  const grow = (ps, g) => ps.map((p) => (p.op === 'sub' ? p : { ...p, inflate: (p.inflate || 0) + g }));
  const body = {
    name: 'skin', target: bodyTarget, k: 0.02, mat, parts, color,
    clip: (x, y, z) => {
      const a = Math.max(ny - 0.005 - y, rN(x, z) - 0.115 * hs);
      const b = ny + 0.05 - y;
      let u = Math.min(a, b);
      for (const W of wr) u = Math.min(u, Math.max(-along(W, x, y, z), armX - x * W.sd));
      return -u;
    },
  };
  const head = {
    name: 'skin_head', target: headTarget, k: 0.02, mat, color, parts: grow(parts, 0.0004),
    bounds: [[H[0] - 0.2 * hs, ny - 0.06, H[2] - 0.2 * hs], [H[0] + 0.2 * hs, H[1] + 0.2 * hs, H[2] + 0.2 * hs]], h: 0.0025,
    clip: (x, y, z) => Math.min(Math.max(ny - 0.035 - y, rN(x, z) - 0.125 * hs), ny + 0.02 - y),
  };
  const hands = wr.map((W) => ({
    name: 'skin_hand' + (W.sd > 0 ? '_L' : '_R'), target: handTarget, k: 0.02, mat, color, parts: grow(parts.filter((p) => p.tags.includes('hand') || p.tags.includes('forearm')), 0.0004),
    bounds: [[W.w[0] - 0.17, W.w[1] - 0.17, W.w[2] - 0.12], [W.w[0] + 0.17, W.w[1] + 0.12, W.w[2] + 0.12]], h: 0.0028,
    clip: (x, y, z) => Math.max(-(wristCover ? 0.025 : 0.04) - along(W, x, y, z), armX - x * W.sd),
    ao: 0.8,
  }));
  return [body, head, ...hands];
}

export function browLayer(lm, color, size, bounds) {
  const H = lm.H, hs = lm.headScale;
  const parts = [1, -1].map((sd) => ({
    t: 'ell', c: [H[0] + sd * 0.04 * hs, H[1] + 0.034 * hs, H[2] + 0.1 * hs], r: [0.027 * hs * size, 0.0062 * hs * size, 0.0095 * hs], rot: [-8, sd * 14, sd * lm.brow], bone: 'head', k: 0.004,
  }));
  return { name: 'brows', target: 900, k: 0.004, bounds, h: 0.0022, parts, mat: { color, rough: 0.7, sheen: 0.8, sheenColor: '#ffffff' } };
}

export function jawOverride(H, hs) {
  return (x, y, z, s, bi) => {
    const head = bi.get('head'), jaw = bi.get('jaw');
    if (s[head] < 0.5) return;
    const dy = (y - H[1]) / hs, dz = (z - H[2]) / hs, dx = Math.abs(x - H[0]) / hs;
    const j = (1 - smooth(-0.072, -0.062, dy + 0.15 * dx * dx / 0.05)) * smooth(-0.02, 0.04, dz) * (1 - smooth(0.06, 0.09, dx)) * smooth(-0.16, -0.12, dy);
    if (j <= 0) return;
    s[jaw] = Math.max(s[jaw], j * s[head]);
    s[head] *= 1 - j;
  };
}

// Hair strands radiating from a point B along an axis: returns phase function.
export function hairGrooves(B, axis, N) {
  const l = Math.hypot(...axis); const A = axis.map((v) => v / l);
  let e1 = [1, 0, 0];
  const dp = e1[0] * A[0]; e1 = [1 - dp * A[0], -dp * A[1], -dp * A[2]];
  const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1);
  const e2 = [A[1] * e1[2] - A[2] * e1[1], A[2] * e1[0] - A[0] * e1[2], A[0] * e1[1] - A[1] * e1[0]];
  return (x, y, z) => {
    const v = [x - B[0], y - B[1], z - B[2]];
    return Math.atan2(v[0] * e2[0] + v[1] * e2[1] + v[2] * e2[2], v[0] * e1[0] + v[1] * e1[1] + v[2] * e1[2]) * N;
  };
}

// ---------------------------------------------------------------------------
import { hex, lerp3 } from '../bake.mjs';
import { inflated, vec } from '../humanoid.mjs';

export function headBox(lm, pad = 0.2) {
  const H = lm.H, hs = lm.headScale;
  return [[H[0] - pad * hs, H[1] - pad * hs, H[2] - pad * hs], [H[0] + pad * hs, H[1] + pad * hs, H[2] + pad * hs]];
}

// Paint function for skin: lips, blush, stubble, age spots, socks, sweat sheen, pallor.
export function makeSkinColor(lm, o) {
  const H = lm.H, hs = lm.headScale;
  const skin = hex(o.skin), lips = hex(o.lips ?? '#9b5a4e'), blush = hex(o.blush ?? '#c9705e');
  const stub = o.stubble ? hex(o.stubbleColor ?? '#3b302a') : null;
  const socks = o.socks ? hex(o.socks) : null;
  const sockTop = o.sockTop ?? 0.13;
  return (x, y, z) => {
    let c = skin;
    if (socks) c = lerp3(c, socks, 1 - smooth(sockTop - 0.005, sockTop + 0.005, y));
    if (o.stockings) c = lerp3(c, hex(o.stockings), 1 - smooth(0.36, 0.42, y));
    const dx = (x - lm.mouth[0]) / hs, dy = (y - lm.mouth[1]) / hs, dz = (z - lm.mouth[2]) / hs;
    const mw = o.mouthW ?? 0.028;
    const lipT = (1 - smooth(mw * 0.85, mw * 1.1, Math.abs(dx))) * (1 - smooth(0.007, 0.012, Math.abs(dy + 0.001))) * smooth(-0.002, 0.004, dz);
    c = lerp3(c, lips, lipT * (o.lipAmt ?? 0.7));
    for (const sd of [1, -1]) {
      const d = Math.hypot(x - (H[0] + sd * 0.055 * hs), y - (H[1] - 0.025 * hs), z - (H[2] + 0.09 * hs));
      c = lerp3(c, blush, (o.blushAmt ?? 0.2) * (1 - smooth(0.0, 0.04 * hs, d)));
    }
    if (o.noseRed) {
      const dn = Math.hypot(x - H[0], y - (H[1] - 0.027 * hs), z - (H[2] + 0.135 * hs));
      c = lerp3(c, blush, o.noseRed * (1 - smooth(0, 0.028 * hs, dn)));
    }
    if (stub) {
      const hy = (y - H[1]) / hs, hz = (z - H[2]) / hs;
      const jaw = smooth(-0.02, -0.045, hy) * smooth(-0.02, 0.03, hz) * (1 - smooth(-0.15, -0.12, -hy) * 0) * smooth(-0.17, -0.13, hy);
      const notLip = 1 - lipT;
      const n = 0.75 + 0.25 * Math.sin(x * 2100) * Math.sin(y * 1900) * Math.sin(z * 1700);
      c = lerp3(c, stub, jaw * notLip * (o.stubble ?? 0.4) * n);
    }
    if (o.spots) {
      const n = Math.sin(x * 173 + 1.3) * Math.sin(y * 151 + 0.7) * Math.sin(z * 191 + 2.1);
      if (n > 0.82 && y > lm.neckY - 0.2) c = lerp3(c, hex('#6b4a36'), (n - 0.82) * 3.5);
    }
    return c;
  };
}

export const skinMatFor = (color, o = {}) => ({ color, rough: o.rough ?? 0.55, sheen: 0.3, sheenColor: '#ff9f80', sheenRough: 0.4, clearcoat: o.sweat ?? 0, clearcoatRough: 0.35 });

// Hospital gown: torso + knee-length skirt + short sleeves, printed pattern.
export function gownLayer(parts, lm, o = {}) {
  const hemY = o.hem ?? lm.hipJ[1] * 0.55;
  const base = hex(o.color ?? '#b7cfe0'), print = hex(o.print ?? '#5c7fa8');
  const S = lm.S ?? 1;
  const skirt = { t: 'cone', a: [0, lm.pelvisY - 0.02 * S, -0.01 * S], b: [0, hemY - 0.02 * S, -0.01 * S], r1: (0.2 + 0.08 * lm.HIP) * lm.G * (o.wide ?? 1) * S, r2: (0.2 + 0.05 * lm.HIP) * (o.wide ?? 1) * S, bone: 'hips', k: 0.08 * S };
  const sleeve = (sd, f) => {
    const a = [lm.shoulderL[0] * sd, lm.shoulderL[1], lm.shoulderL[2]];
    const d = [lm.dirL[0] * sd, lm.dirL[1], lm.dirL[2]];
    return { t: 'cone', a: vec.add(a, vec.mul(d, -0.03 * S)), b: vec.add(a, vec.mul(d, 0.17 * S)), r1: (0.068 * lm.LIMB + 0.016) * S, r2: (0.055 * lm.LIMB + 0.014) * S, bone: 'upperarm' + f, k: 0.03 * S, clip: [{ n: d, p: vec.add(a, vec.mul(d, 0.12 * S)) }] };
  };
  const subs = [{ t: 'cyl', c: [0, lm.neckY + 0.05 * S, -0.005], h: 0.1 * S, r: (0.062 * (lm.LIMB ** 0.3) + 0.012) * S * Math.max(1, (lm.headScale / S) * 0.7), bone: 'neck', op: 'sub', k: 0.01 }];
  if (o.openFront) subs.push({ t: 'box', c: [0, lm.chestY - 0.02, 0.28], s: [o.openFront, 0.2, 0.2], bone: 'chest', op: 'sub', k: 0.015 });
  const pattern = o.pattern ?? 'diamond';
  return {
    name: o.name ?? 'gown', target: o.target ?? 8000, k: 0.03, shell: 0.012,
    mat: { color: o.color ?? '#b7cfe0', rough: 0.9, sheen: 0.7, sheenColor: '#ffffff', sheenRough: 0.6 },
    weightParts: [...parts.filter((p) => p.op !== 'sub' && !p.lid), { ...skirt, sigma: 0.05, clip: [{ n: [0, 1, 0], p: [0, lm.pelvisY - 0.12, 0] }] }],
    parts: [...inflated(parts, ['torso'], 0.012), ...inflated(parts, ['thigh'], 0.016), skirt, sleeve(1, '_L'), sleeve(-1, '_R'), ...inflated(parts, ['shoulder'], 0.014), ...subs],
    clipY: [hemY, lm.neckY + 0.04],
    displace: (x, y) => 0.0014 * Math.sin(Math.atan2(x, 0.25) * 16 + y * 5) * smooth(hemY + 0.04, hemY + 0.15, y) * (1 - smooth(lm.pelvisY - 0.05, lm.pelvisY + 0.05, y)),
    color: (x, y, z) => {
      let t = 0;
      if (pattern === 'diamond') {
        const u = x * 55, v = y * 55;
        t = Math.abs(Math.sin(u + v)) < 0.18 || Math.abs(Math.sin(u - v)) < 0.18 ? 1 : 0;
        if (Math.sin((u + v) * 0.5) > 0.98 && Math.sin((u - v) * 0.5) > 0.6) t = 1;
      } else if (pattern === 'dots') {
        const u = x * 60 + (Math.floor(y * 60 / Math.PI) % 2) * 1.57, v = y * 60;
        t = Math.sin(u) > 0.8 && Math.sin(v) > 0.8 ? 1 : 0;
      } else if (pattern === 'stars') {
        const u = Math.sin(x * 45 + z * 20) * Math.sin(y * 45), w = Math.sin(x * 23 - y * 31 + z * 11);
        t = u > 0.86 ? 1 : w > 0.97 ? 0.6 : 0;
      }
      let c = lerp3(base, print, t * (o.printAmt ?? 0.8));
      if (o.binding !== false) c = lerp3(c, hex('#f0f0ea'), 1 - smooth(hemY + 0.01, hemY + 0.016, y)); // hem binding
      return c;
    },
    colorWeight: 0.6,
  };
}

export function feetLayer(lm, o = {}) {
  const parts = [];
  const name = o.name ?? 'shoes';
  for (const [sd, f] of [[1, '_L'], [-1, '_R']]) {
    const ax = lm.ankle[0] * sd, S = o.scale ?? 1;
    if (o.style === 'sneaker') {
      parts.push({ t: 'box', c: [ax, 0.018 * S, 0.035 * S], s: [0.046 * S, 0.018 * S, 0.125 * S], round: 0.016 * S, bone: 'foot' + f, k: 0.01 });
      parts.push({ t: 'ell', c: [ax, 0.05 * S, 0.055 * S], r: [0.047 * S, 0.04 * S, 0.1 * S], bone: 'foot' + f, k: 0.025 });
      parts.push({ t: 'cone', a: [ax, 0.05 * S, -0.04 * S], b: [ax, 0.09 * S, -0.015 * S], r1: 0.046 * S, r2: 0.042 * S, bone: 'foot' + f, k: 0.03 });
    } else { // slipper
      parts.push({ t: 'box', c: [ax, 0.016 * S, 0.04 * S], s: [0.05 * S, 0.016 * S, 0.125 * S], round: 0.015 * S, bone: 'foot' + f, k: 0.01 });
      parts.push({ t: 'ell', c: [ax, 0.045 * S, 0.075 * S], r: [0.052 * S, 0.038 * S, 0.085 * S], bone: 'foot' + f, k: 0.03 });
    }
    parts.push({ t: 'cyl', c: [ax, 0.15 * S, -0.012 * S], h: 0.06 * S, r: 0.036 * S * (lm.LIMB ** 1.3), bone: 'shin' + f, op: 'sub', k: 0.01 });
  }
  const main = hex(o.color ?? '#f2f2f2'), sole = hex(o.sole ?? '#3a3a3a'), acc = hex(o.accent ?? '#e0533c');
  return {
    name, target: o.target ?? 3000, k: 0.02, parts,
    mat: { color: o.color ?? '#f2f2f2', rough: o.rough ?? 0.5, sheen: o.fuzzy ? 1 : 0.2, sheenColor: '#ffffff', sheenRough: 0.5, clearcoat: o.fuzzy ? 0 : 0.3 },
    displace: o.fuzzy ? (x, y, z) => 0.0015 * Math.sin(x * 900) * Math.sin(y * 800) * Math.sin(z * 950) : undefined,
    color: (x, y, z) => {
      if (y < (o.soleH ?? 0.012) * (o.scale ?? 1)) return sole;
      if (o.style === 'sneaker') {
        const side = Math.abs(Math.abs(x) - lm.ankle[0]) > 0.035 * (o.scale ?? 1);
        if (side && Math.abs((y - 0.045 * (o.scale ?? 1)) - (z * 0.25)) < 0.008) return acc;
      }
      return main;
    },
  };
}

// Simple hair: cap of given radii clipped by a hairline, optional bald top.
export function hairLayer(lm, o = {}) {
  const H = lm.H, hs = lm.headScale;
  const color = hex(o.color ?? '#2a211c'), color2 = hex(o.color2 ?? o.color ?? '#2a211c');
  const parts = [{ t: 'ell', c: [H[0], H[1] + 0.016 * hs, H[2] - 0.014 * hs], r: [0.108 * hs * (o.wide ?? 1), 0.121 * hs * (o.tall ?? 1), 0.12 * hs], bone: 'head', k: 0.02 }, ...(o.extra || [])];
  const groove = hairGrooves(o.whorl ?? [H[0], H[1] + 0.1 * hs, H[2] - 0.08 * hs], o.axis ?? [0, -0.2, 1], o.grooveN ?? 32);
  return {
    name: o.name ?? 'hair', target: o.target ?? 5000, k: 0.02, bounds: headBox(lm, 0.24), h: o.h ?? 0.0028,
    mat: { color: o.color ?? '#2a211c', rough: o.rough ?? 0.45, sheen: o.sheen ?? 1, sheenColor: o.sheenColor ?? '#ffffff', sheenRough: 0.35 },
    parts,
    clip: (x, y, z) => {
      const dz = (z - H[2]) / hs, dy = (y - H[1]) / hs, dx = Math.abs(x - H[0]) / hs;
      let T = dz > 0.02 ? 0.03 + ((o.front ?? 0.075) - 0.03) * Math.min(1, (dz - 0.02) / 0.08) - 0.12 * Math.max(0, dx - 0.06) : 0.03 + (o.nape ?? 0.95) * (dz - 0.02);
      if (o.keep && o.keep(dx, dy, dz, (x - H[0]) / hs)) return -1;
      let v = (T - dy) * hs;
      if (o.baldTop) v = Math.max(v, -((o.baldTop - dy) * hs + 0.02 * Math.max(0, dz) * hs)); // remove crown
      if (o.clip) v = Math.max(v, o.clip(dx, dy, dz));
      return v;
    },
    displace: o.smoothHair ? undefined : (x, y, z) => (o.grooveAmp ?? 0.0012) * Math.sin(groove(x, y, z)),
    color: (x, y, z) => lerp3(color, color2, 0.5 + 0.5 * Math.sin(groove(x, y, z) * 1.6 + Math.sin(x * 250) * 2)),
    colorWeight: 0.3,
  };
}
