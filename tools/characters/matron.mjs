// HEAD NURSE (default name "Gertrude") — the hero model.
import { humanoid, inflated, vec } from '../humanoid.mjs';
import { hex, lerp3, smooth } from '../bake.mjs';
import { eyes, mouthInterior, catEyeGlasses, clipboard, nameTag, fobWatch, buttons, pen, nurseCap } from '../accessories.mjs';
import { skinLayers, browLayer, jawOverride, hairGrooves } from './common.mjs';

export default function matron() {
  const body = humanoid({
    s: 1, girth: 1.02, hips: 1.5, belly: 0.75, bust: 1.15, limb: 1.1, head: 1.06, legs: 0.97, neck: 1.1,
    face: { jowls: 1.25, nose: 1.15, noseW: 1.1, brow: 24, lids: 0.85, mouth: 'frown', frown: 0.013, mouthW: 0.03, chin: 1.1, cheeks: 1.05, lipFull: 0.7, bags: 1.3, age: 1 },
  });
  const { parts, bones, lm } = body;
  const H = lm.H, hs = lm.headScale;
  const skinTone = hex('#c48a66'), lipstick = hex('#8a2f3a'), blush = hex('#c9705e');
  const stocking = hex('#ece6dc');
  const NAVY = '#25365c', WHITE = '#f2f0ea';

  const skinColor = (x, y, z) => {
    let c = skinTone;
    c = lerp3(c, stocking, 1 - smooth(0.36, 0.42, y)); // compression stockings
    const dx = (x - lm.mouth[0]) / hs, dy = (y - lm.mouth[1]) / hs, dz = (z - lm.mouth[2]) / hs;
    const lipT = (1 - smooth(0.024, 0.031, Math.abs(dx))) * (1 - smooth(0.007, 0.012, Math.abs(dy + 0.001 + 0.25 * dx * dx / 0.03))) * smooth(-0.002, 0.004, dz);
    c = lerp3(c, lipstick, lipT);
    for (const sd of [1, -1]) {
      const d = Math.hypot(x - (H[0] + sd * 0.055 * hs), y - (H[1] - 0.025 * hs), z - (H[2] + 0.09 * hs));
      c = lerp3(c, blush, 0.3 * (1 - smooth(0.0, 0.035 * hs, d)));
    }
    const dn = Math.hypot(x - H[0], y - (H[1] - 0.027 * hs), z - (H[2] + 0.135 * hs));
    c = lerp3(c, blush, 0.25 * (1 - smooth(0, 0.025 * hs, dn)));
    // darker eyelids (old-school eyeshadow)
    for (const e of [lm.eyeL, lm.eyeR]) {
      const d = Math.hypot(x - e[0], (y - e[1] - 0.012 * hs) * 1.6, z - e[2] - 0.015 * hs);
      c = lerp3(c, hex('#8a6a78'), 0.35 * (1 - smooth(0.006 * hs, 0.016 * hs, d)));
    }
    return c;
  };
  const skinMat = { color: '#c48a66', rough: 0.55, sheen: 0.3, sheenColor: '#ff9f80', sheenRough: 0.4 };
  const skins = skinLayers({ parts, lm, color: skinColor, mat: skinMat, bodyTarget: 16000 });

  // Uniform dress (navy) — torso shell + skirt tapering under the huge hips + short sleeves
  const skirtTop = lm.pelvisY - 0.02, hemY = 0.4;
  const sleeve = (sd, f) => {
    const a = [lm.shoulderL[0] * sd, lm.shoulderL[1], lm.shoulderL[2]];
    const d = [lm.dirL[0] * sd, lm.dirL[1], lm.dirL[2]];
    return { t: 'cone', a: vec.add(a, vec.mul(d, -0.03)), b: vec.add(a, vec.mul(d, 0.16)), r1: 0.078, r2: 0.068, bone: 'upperarm' + f, k: 0.03, clip: [{ n: d, p: vec.add(a, vec.mul(d, 0.13)) }] };
  };
  const skirtCone = { t: 'cone', a: [0, skirtTop, -0.02], b: [0, hemY - 0.02, -0.005], r1: 0.29, r2: 0.205, bone: 'hips', k: 0.1 };
  const dress = {
    weightParts: [...parts.filter((p) => p.op !== 'sub' && !p.lid), { ...skirtCone, sigma: 0.05, clip: [{ n: [0, 1, 0], p: [0, lm.pelvisY - 0.12, 0] }] }],
    name: 'dress', target: 9000, k: 0.03, shell: 0.014,
    mat: { color: NAVY, rough: 0.85, sheen: 0.6, sheenColor: '#6f86b8', sheenRough: 0.5 },
    parts: [
      ...inflated(parts, ['torso'], 0.012),
      ...inflated(parts, ['thigh'], 0.018),
      { t: 'cone', a: [0, skirtTop, -0.02], b: [0, hemY - 0.02, -0.005], r1: 0.29, r2: 0.205, bone: 'hips', k: 0.1 },
      { t: 'cyl', c: [0, lm.neckY + 0.05, -0.005], h: 0.1, r: 0.07, bone: 'neck', op: 'sub', k: 0.01 },
    ],
    clipY: [hemY, lm.neckY + 0.03],
    hideUnder: [['cardigan', 0.0015]],
    displace: (x, y) => 0.0012 * Math.sin(Math.atan2(x, 0.3) * 14 + y * 6) * smooth(hemY + 0.05, hemY + 0.12, y) * (1 - smooth(0.8, 0.9, y)),
    color: (x, y, z) => {
      let c = hex(NAVY);
      const belt = smooth(lm.waistY - 0.035, lm.waistY - 0.03, y) * (1 - smooth(lm.waistY + 0.012, lm.waistY + 0.017, y));
      c = lerp3(c, hex(WHITE), belt);
      c = lerp3(c, hex(WHITE), 1 - smooth(hemY + 0.014, hemY + 0.017, y)); // hem piping
      c = lerp3(c, hex(WHITE), smooth(lm.neckY - 0.03, lm.neckY - 0.022, y) * (1 - smooth(0.09, 0.1, Math.hypot(x, z)))); // white collar band
      return c;
    },
  };

  // Cardigan (dusty mauve knit) — open front, long sleeves, stops at the waist so the hips show
  const cardHem = lm.waistY - 0.06;
  const card = {
    name: 'cardigan', target: 10000, k: 0.03, shell: 0.016,
    mat: { color: '#8e5c74', rough: 0.95, sheen: 1.0, sheenColor: '#d6a4bb', sheenRough: 0.7 },
    parts: [
      ...inflated(parts.filter((p) => !p.tags.includes('butt')), ['torso'], 0.03),
      ...inflated(parts, ['shoulder', 'upperarm'], 0.022),
      ...inflated(parts, ['forearm'], 0.018),
      { t: 'box', c: [0, lm.chestY - 0.1, 0.32], s: [0.045, 0.42, 0.2], bone: 'chest', op: 'sub', k: 0.012 },
      { t: 'box', c: [0, lm.neckY + 0.02, 0.2], s: [0.08, 0.12, 0.12], rot: [30, 0, 0], bone: 'chest', op: 'sub', k: 0.02 },
      { t: 'cyl', c: [0, lm.neckY + 0.06, -0.01], h: 0.1, r: 0.08, bone: 'neck', op: 'sub', k: 0.01 },
      ...[1, -1].map((sd) => ({ t: 'sph', c: [(lm.wristL[0] + lm.dirL[0] * 0.152) * sd, lm.wristL[1] + lm.dirL[1] * 0.152, 0], r: 0.15, bone: 'hand' + (sd > 0 ? '_L' : '_R'), op: 'sub', k: 0.002 })),
    ],
    clipY: [cardHem, lm.neckY + 0.06],
    displace: (x, y, z) => 0.0011 * Math.sin(Math.atan2(x, z) * 46),
    color: (x, y, z) => {
      const c = hex('#8e5c74');
      const n = 0.9 + 0.1 * Math.sin(Math.atan2(x, z) * 92) * (0.6 + 0.4 * Math.sin(y * 420));
      const band = y < cardHem + 0.03 ? 0.85 : 1;
      return [c[0] * n * band, c[1] * n * band, c[2] * n * band];
    },
  };

  // Clogs (white orthopaedic)
  const clogParts = [];
  for (const [sd, f] of [[1, '_L'], [-1, '_R']]) {
    const ax = lm.ankle[0] * sd;
    clogParts.push({ t: 'box', c: [ax, 0.022, 0.035], s: [0.052, 0.022, 0.122], round: 0.02, bone: 'foot' + f, k: 0.01 });
    clogParts.push({ t: 'ell', c: [ax, 0.06, 0.06], r: [0.054, 0.046, 0.1], bone: 'foot' + f, k: 0.03 });
    clogParts.push({ t: 'cone', a: [ax, 0.05, -0.04], b: [ax, 0.085, -0.01], r1: 0.052, r2: 0.046, bone: 'foot' + f, k: 0.03 });
    for (let i = 0; i < 5; i++) clogParts.push({ t: 'sph', c: [ax + (i - 2) * 0.016, 0.1, 0.075 + Math.abs(i - 2) * -0.008], r: 0.0045, bone: 'foot' + f, op: 'sub', k: 0.002 }); // air holes
  }
  const clogs = {
    name: 'clogs', target: 3600, k: 0.02,
    mat: { color: '#f2f2ef', rough: 0.35, clearcoat: 0.6, clearcoatRough: 0.25 },
    parts: [...clogParts, ...[1, -1].map((sd) => ({ t: 'cyl', c: [lm.ankle[0] * sd, 0.15, -0.01], h: 0.06, r: 0.044, bone: 'shin' + (sd > 0 ? '_L' : '_R'), op: 'sub', k: 0.01 }))],
    color: (x, y) => (y < 0.013 ? hex('#9c9c97') : hex('#f2f2ef')),
  };

  // Hair: grey, swept back into a big bun
  const B = [H[0], H[1] + 0.085 * hs, H[2] - 0.105 * hs];
  const hairParts = [
    { t: 'ell', c: [H[0], H[1] + 0.018 * hs, H[2] - 0.02 * hs], r: [0.106 * hs, 0.12 * hs, 0.118 * hs], bone: 'head', k: 0.02 },
    ...[1, -1].map((sd) => ({ t: 'ell', c: [H[0] + sd * 0.07 * hs, H[1] + 0.035 * hs, H[2] - 0.03 * hs], r: [0.05 * hs, 0.058 * hs, 0.08 * hs], rot: [0, 0, sd * -15], bone: 'head', k: 0.04 })),
    ...[1, -1].map((sd) => ({ t: 'ell', c: [H[0] + sd * 0.05 * hs, H[1] + 0.075 * hs, H[2] + 0.02 * hs], r: [0.05 * hs, 0.04 * hs, 0.07 * hs], bone: 'head', k: 0.04 })), // swept waves
    { t: 'ell', c: [H[0], H[1] + 0.02 * hs, H[2] - 0.08 * hs], r: [0.09 * hs, 0.1 * hs, 0.06 * hs], bone: 'head', k: 0.04 },
    { t: 'sph', c: B, r: 0.06 * hs, bone: 'head', k: 0.035 },
    { t: 'tor', c: B, R: 0.046 * hs, r: 0.021 * hs, rot: [55, 0, 0], bone: 'head', k: 0.014 },
  ];
  const groove = hairGrooves(B, [0, -0.25, 1], 30);
  const hair = {
    name: 'hair', target: 8000, k: 0.02, bounds: headBounds(H, hs), h: 0.0028,
    mat: { color: '#b8b6b2', rough: 0.45, sheen: 1, sheenColor: '#ffffff', sheenRough: 0.3 },
    parts: hairParts,
    clip: (x, y, z) => {
      const dz = (z - H[2]) / hs, dy = (y - H[1]) / hs, dx = Math.abs(x - H[0]) / hs;
      if (Math.hypot(x - B[0], y - B[1], z - B[2]) < 0.088 * hs) return -1;
      // hairline: rounded front with a slight widow's peak, down over the temples, low at the nape
      const front = 0.072 - 0.18 * dx * dx / 0.01 * 0.1 + 0.01 * Math.exp(-dx * dx / 0.0004);
      const T = dz > 0.02 ? 0.03 + (front - 0.03) * Math.min(1, (dz - 0.02) / 0.08) : 0.03 + 0.95 * (dz - 0.02);
      return (T - dy) * hs;
    },
    displace: (x, y, z) => {
      const d = Math.hypot(x - B[0], y - B[1], z - B[2]);
      if (d < 0.075 * hs) return 0.0012 * Math.sin(Math.atan2(y - B[1], x - B[0]) * 3 + d * 800);
      return 0.0011 * Math.sin(groove(x, y, z)) + 0.0006 * Math.sin(groove(x, y, z) * 2.7 + 1.3);
    },
    color: (x, y, z) => {
      const t = 0.5 + 0.5 * Math.sin(groove(x, y, z) * 1.7 + Math.sin(x * 240) * 2);
      return lerp3(hex('#e2e0db'), hex('#8f8c87'), t * 0.42);
    },
    colorWeight: 0.3,
  };

  const brows = browLayer(lm, '#6a645e', 1.25, headBounds(H, hs));

  const weightParts = parts.filter((p) => p.op !== 'sub' && !p.lid);
  return {
    name: 'HeadNurse', h: 0.005,
    bounds: [[-0.66, -0.01, -0.38], [0.66, 1.84, 0.4]],
    bones, weightParts,
    layers: [...skins, brows, dress, card, clogs, hair],
    weightOverride: jawOverride(H, hs),
    userData: { title: 'Head Nurse', height: 1.68 },
    accessories: (THREE, ctx) => [
      ...eyes(THREE, lm, { iris: '#4a3626', size: 0.0165 * hs }),
      ...mouthInterior(THREE, lm),
      ...catEyeGlasses(THREE, lm, ctx, { frame: '#5a1420', chain: true }),
      nurseCap(THREE, lm, ctx, { stripe: NAVY }),
      { bone: 'hand_L', obj: clipboard(THREE, lm) },
      { bone: 'jig_bust', obj: nameTag(THREE, ctx, -0.12, lm.chestY + 0.035) },
      { bone: 'jig_bust', obj: fobWatch(THREE, ctx, 0.12, lm.chestY + 0.05) },
      { bone: 'chest', obj: pen(THREE, ctx, 0.15, lm.chestY - 0.07) },
      ...buttons(THREE, ctx, [[0, lm.chestY - 0.07], [0, lm.chestY - 0.14], [0, lm.waistY - 0.09]], 'jig_belly', '#e9dfcf', 0.009),
    ],
  };
}

export function headBounds(H, hs) {
  return [[H[0] - 0.2 * hs, H[1] - 0.2 * hs, H[2] - 0.2 * hs], [H[0] + 0.2 * hs, H[1] + 0.2 * hs, H[2] + 0.2 * hs]];
}
export { jawOverride };
