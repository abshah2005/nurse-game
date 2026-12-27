// The five patients.
import { humanoid, inflated, vec } from '../humanoid.mjs';
import { hex, lerp3, smooth } from '../bake.mjs';
import { eyes, mouthInterior } from '../accessories.mjs';
import { electrodes, curlers, cannula, sweat, teddy } from '../accessories2.mjs';
import { skinLayers, browLayer, jawOverride, makeSkinColor, skinMatFor, gownLayer, feetLayer, hairLayer, headBox, hairGrooves } from './common.mjs';

const wp = (parts) => parts.filter((p) => p.op !== 'sub' && !p.lid);
function base(name, title, b, layers, acc, extra = {}) {
  const { bones, parts, lm } = b;
  return {
    name, h: extra.h ?? 0.005 * (b.S < 0.8 ? 0.75 : 1),
    bounds: extra.bounds ?? [[-0.62 * b.S, -0.01, -0.36 * b.S], [0.62 * b.S, 1.9 * b.S, 0.4 * b.S]],
    bones, weightParts: wp(parts), layers,
    weightOverride: jawOverride(lm.H, lm.headScale),
    userData: { title, ...extra.userData },
    accessories: acc,
  };
}
const socksLayerColor = '#f2c230';

// ---------- GRANDPA (Bed 2): skinny, bald, huge white moustache ----------
export function grandpa() {
  const b = humanoid({
    s: 0.97, girth: 0.82, hips: 0.2, belly: 0.55, bust: 0, limb: 0.72, head: 1.05, legs: 1.0, neck: 0.75,
    face: { jowls: 0.6, nose: 1.35, noseW: 1.0, brow: 6, lids: 0.7, mouth: 'flat', mouthW: 0.026, chin: 0.9, cheeks: 0.7, lipFull: 0.6, bags: 1.6, age: 1.3, ears: 1.35 },
  });
  const { parts, lm } = b; const H = lm.H, hs = lm.headScale;
  const color = makeSkinColor(lm, { skin: '#9c6b4e', lips: '#7a4a40', lipAmt: 0.4, blushAmt: 0.1, spots: true, socks: socksLayerColor, noseRed: 0.15 });
  const tufts = hairLayer(lm, {
    color: '#f1f0ec', color2: '#bdbbb6', front: 0.03, baldTop: 0.035, wide: 1.05, target: 3000, grooveN: 26,
    clip: (dx, dy, dz) => (dz > 0.06 ? 1 : -1) * 0.01,
    extra: [1, -1].map((sd) => ({ t: 'ell', c: [H[0] + sd * 0.095 * hs, H[1] + 0.005 * hs, H[2] - 0.035 * hs], r: [0.03 * hs, 0.04 * hs, 0.06 * hs], bone: 'head', k: 0.03 })),
  });
  const stache = {
    name: 'moustache', target: 2200, k: 0.01, bounds: headBox(lm), h: 0.0022,
    mat: { color: '#f4f3ef', rough: 0.6, sheen: 1, sheenColor: '#ffffff' },
    parts: [1, -1].map((sd) => ({ t: 'cone', a: [H[0] + sd * 0.004 * hs, H[1] - 0.045 * hs, H[2] + 0.122 * hs], b: [H[0] + sd * 0.05 * hs, H[1] - 0.07 * hs, H[2] + 0.095 * hs], r1: 0.013 * hs, r2: 0.006 * hs, bone: 'head', k: 0.01 })),
    displace: (x, y, z) => 0.0007 * Math.sin((y - H[1]) * 1400 + Math.abs(x) * 300),
  };
  const brows = browLayer(lm, '#e8e6e0', 1.4, headBox(lm));
  const layers = [...skinLayers({ parts, lm, color, mat: skinMatFor('#9c6b4e'), bodyTarget: 11000, wristCover: false }), brows, stache, tufts,
    gownLayer(parts, lm, { color: '#b9d3e6', print: '#4f78a8', pattern: 'diamond' })];
  return base('Grandpa', 'Grandpa (Bed 2)', b, layers, (THREE, ctx) => [...eyes(THREE, lm, { iris: '#5b4a3a', size: 0.016 * hs }), ...mouthInterior(THREE, lm)], { userData: { pose: 'sitBed' } });
}

// ---------- SCREAMING KID: big head, open screaming mouth, tears, arm cast ----------
export function kid() {
  const b = humanoid({
    s: 0.6, girth: 0.95, hips: 0.35, belly: 0.75, bust: 0, limb: 0.95, head: 1.5, legs: 0.88, neck: 0.9,
    face: { jowls: 0.2, nose: 0.75, noseW: 1.0, brow: -22, lids: 0.15, mouth: 'scream', chin: 0.8, cheeks: 1.4, lipFull: 1.2, bags: 0, age: 0, ears: 1.1 },
  });
  const { parts, lm } = b; const H = lm.H, hs = lm.headScale;
  const color = makeSkinColor(lm, { skin: '#b07a56', lips: '#b35a55', lipAmt: 0.55, blushAmt: 0.45, blush: '#d0584a', noseRed: 0.3, socks: '#7fd1ff', sockTop: 0.075 });
  // messy spiky hair
  const spikes = [];
  for (let i = 0; i < 14; i++) {
    const az = (i / 14) * Math.PI * 2, el = 0.5 + 0.35 * Math.sin(i * 2.3);
    const d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * 0.8 - 0.2];
    const base0 = [H[0] + d[0] * 0.09 * hs, H[1] + 0.02 * hs + d[1] * 0.09 * hs, H[2] - 0.01 * hs + d[2] * 0.09 * hs];
    const tip = [base0[0] + d[0] * 0.05 * hs, base0[1] + d[1] * 0.06 * hs + 0.01 * hs, base0[2] + d[2] * 0.05 * hs];
    spikes.push({ t: 'cone', a: base0, b: tip, r1: 0.022 * hs, r2: 0.004 * hs, bone: 'head', k: 0.02 });
  }
  const hair = hairLayer(lm, { color: '#110c0a', color2: '#2a1d17', front: 0.065, target: 4500, extra: spikes, grooveN: 22, sheen: 0.35, rough: 0.6, sheenColor: '#8a6a5a' });
  const cast = {
    name: 'cast', target: 1600, k: 0.02,
    mat: { color: '#f5f3ee', rough: 0.95, sheen: 0.4 },
    parts: inflated(parts.filter((p) => p.bone === 'forearm_R' || (p.bone === 'hand_R' && p.t === 'ell')), ['forearm', 'hand'], 0.014 * b.S / 0.6),
    clip: (x, y, z) => { // from just below the elbow to the knuckles
      const e = [-lm.elbowL[0], lm.elbowL[1], lm.elbowL[2]], d = [-lm.dirL[0], lm.dirL[1], lm.dirL[2]];
      const t = (x - e[0]) * d[0] + (y - e[1]) * d[1] + (z - e[2]) * d[2];
      return Math.max(0.03 * b.S - t, t - 0.2 * b.S / 0.6 * 0.6 - 0.07);
    },
    color: (x, y, z) => { // marker doodles
      const n = Math.sin(x * 400) * Math.sin(y * 380 + z * 200);
      return n > 0.85 ? hex('#ff4f7a') : n < -0.88 ? hex('#3b8de2') : Math.sin(x * 250 + y * 900) > 0.97 ? hex('#2bbd5a') : hex('#f5f3ee');
    },
  };
  const brows = browLayer(lm, '#1c1512', 1.1, headBox(lm, 0.24));
  const layers = [...skinLayers({ parts, lm, color, mat: skinMatFor('#b07a56', { sweat: 0.25 }), bodyTarget: 9000, headTarget: 12000, wristCover: false }), brows, hair, cast,
    gownLayer(parts, lm, { color: '#fff3b0', print: '#ff9f1c', pattern: 'stars', hem: lm.hipJ[1] * 0.45, printAmt: 1 })];
  return base('Kid', 'Screaming Kid', b, layers, (THREE, ctx) => [
    ...eyes(THREE, lm, { iris: '#3a2416', size: 0.0165 * hs, tears: true }),
    ...mouthInterior(THREE, lm, { open: true }),
    { bone: 'hand_L', obj: (() => { const t = teddy(THREE); t.scale.setScalar(1.1); t.position.set(lm.wristL[0] + lm.dirL[0] * 0.06, lm.wristL[1] + lm.dirL[1] * 0.06 - 0.02, 0.06); return t; })() },
  ], { userData: { pose: 'tantrum' } });
}

// ---------- BEDPAN BOB: big belly, sweaty red face, comb-over, stubble ----------
export function bob() {
  const b = humanoid({
    s: 1.0, girth: 1.18, hips: 0.55, belly: 1.75, bust: 0.35, limb: 1.15, head: 1.04, legs: 0.95, neck: 1.25,
    face: { jowls: 1.3, nose: 1.1, noseW: 1.25, brow: -16, lids: 0.3, mouth: 'o', chin: 1.0, cheeks: 1.3, lipFull: 1.1, bags: 0.8, age: 0.6 },
  });
  const { parts, lm } = b; const H = lm.H, hs = lm.headScale;
  const color = makeSkinColor(lm, { skin: '#c98f6c', lips: '#a35a50', lipAmt: 0.45, blushAmt: 0.55, blush: '#d4574a', noseRed: 0.4, stubble: 0.5 });
  const comb = hairLayer(lm, {
    color: '#2b211b', color2: '#4a3a30', front: 0.03, baldTop: 0.04, target: 3500, axis: [1, 0.1, 0], whorl: [H[0] - 0.2, H[1] + 0.09 * hs, H[2]], grooveN: 60, wide: 0.99, sheen: 0.5,
    keep: (dx, dy, dz, sx) => dy > 0.03 && sx > -0.11 && sx < 0.1 && [-0.03, 0.0, 0.03, 0.055].some((zc) => Math.abs(dz - zc - 0.08 * sx) < 0.007),
  });
  const stripes = (x, y, z) => { const c = Math.sin(x * 90) > 0.6 ? hex('#5a8f5c') : hex('#cfe3c8'); return lerp3(c, hex('#f0f0ea'), 1 - smooth(lm.hipJ[1] * 0.55 + 0.01, lm.hipJ[1] * 0.55 + 0.016, y)); };
  const gown = gownLayer(parts, lm, { color: '#cfe3c8', print: '#5a8f5c', pattern: 'dots', wide: 1.12 });
  gown.color = stripes;
  const brows = browLayer(lm, '#2b211b', 1.3, headBox(lm));
  const layers = [...skinLayers({ parts, lm, color, mat: skinMatFor('#c98f6c', { sweat: 0.7 }), bodyTarget: 13000, wristCover: false }), brows, comb, gown];
  return base('Bob', 'Bedpan Bob', b, layers, (THREE, ctx) => [...eyes(THREE, lm, { iris: '#2f4a6a', size: 0.016 * hs }), ...mouthInterior(THREE, lm), ...sweat(THREE, lm, ctx, 7)], { userData: { pose: 'lieBed' } });
}

// ---------- IV LADY: curlers, pink robe, chatty smile ----------
export function ivlady() {
  const b = humanoid({
    s: 0.94, girth: 0.92, hips: 0.85, belly: 0.6, bust: 0.75, limb: 0.82, head: 1.03, legs: 0.95, neck: 0.85,
    face: { jowls: 0.7, nose: 0.95, noseW: 0.95, brow: -4, lids: 0.45, mouth: 'smile', mouthW: 0.027, chin: 0.95, cheeks: 1.15, lipFull: 0.9, bags: 1.0, age: 1.0 },
  });
  const { parts, lm } = b; const H = lm.H, hs = lm.headScale;
  const color = makeSkinColor(lm, { skin: '#d4a07c', lips: '#d2416a', lipAmt: 0.85, blushAmt: 0.45, blush: '#e46b8a', spots: false });
  const hair = hairLayer(lm, { color: '#5a3a2c', color2: '#7a5040', front: 0.07, target: 3500, wide: 1.06, tall: 1.03 });
  // fluffy pink robe: long, open front, long sleeves
  const robeHem = lm.knee[1] - 0.12;
  const robe = {
    name: 'robe', target: 10000, k: 0.04, shell: 0.016,
    mat: { color: '#f2a6c4', rough: 1, sheen: 1, sheenColor: '#ffe0ee', sheenRough: 0.8 },
    weightParts: [...wp(parts), { t: 'cone', a: [0, lm.pelvisY, -0.01], b: [0, robeHem, -0.02], r1: 0.27, r2: 0.25, bone: 'hips', sigma: 0.05, clip: [{ n: [0, 1, 0], p: [0, lm.pelvisY - 0.12, 0] }] }],
    parts: [
      ...inflated(parts, ['torso'], 0.035), ...inflated(parts, ['shoulder', 'upperarm'], 0.03), ...inflated(parts, ['forearm'], 0.026),
      { t: 'cone', a: [0, lm.pelvisY, -0.01], b: [0, robeHem, -0.02], r1: 0.27 * 0.94, r2: 0.25 * 0.94, bone: 'hips', k: 0.08 },
      { t: 'box', c: [0, lm.chestY - 0.25, 0.3], s: [0.04, 0.45, 0.2], bone: 'chest', op: 'sub', k: 0.01 },
      { t: 'box', c: [0, lm.neckY - 0.02, 0.2], s: [0.08, 0.13, 0.12], rot: [25, 0, 0], bone: 'chest', op: 'sub', k: 0.02 },
      { t: 'cyl', c: [0, lm.neckY + 0.06, -0.01], h: 0.1, r: 0.075, bone: 'neck', op: 'sub', k: 0.01 },
      ...[1, -1].map((sd) => ({ t: 'sph', c: [(lm.wristL[0] + lm.dirL[0] * 0.13) * sd, lm.wristL[1] + lm.dirL[1] * 0.13, 0], r: 0.15, bone: 'hand' + (sd > 0 ? '_L' : '_R'), op: 'sub', k: 0.002 })),
    ],
    clipY: [robeHem, lm.neckY + 0.06],
    displace: (x, y, z) => 0.0025 * Math.sin(x * 600) * Math.sin(y * 550) * Math.sin(z * 620) + 0.002 * Math.sin(Math.atan2(x, z) * 10 + y * 4),
    color: (x, y, z) => { const c = hex('#f2a6c4'); const n = 0.9 + 0.1 * Math.sin(x * 800) * Math.sin(y * 700); return [c[0] * n, c[1] * n, c[2] * n]; },
  };
  const gown = gownLayer(parts, lm, { color: '#e6e0f2', print: '#8f78b8', pattern: 'dots', binding: false });
  gown.hideUnder = [['robe', 0.0015]];
  const slippers = feetLayer(lm, { style: 'slipper', color: '#ffd1e3', sole: '#c97a98', fuzzy: true, target: 2600 });
  const brows = browLayer(lm, '#4a3024', 0.9, headBox(lm));
  const layers = [...skinLayers({ parts, lm, color, mat: skinMatFor('#d4a07c'), bodyTarget: 11000 }), brows, hair, robe, gown, slippers];
  return base('IVLady', 'IV Lady', b, layers, (THREE, ctx) => [
    ...eyes(THREE, lm, { iris: '#3d5a3a', size: 0.016 * hs }), ...mouthInterior(THREE, lm),
    ...curlers(THREE, lm, ctx), cannula(THREE, lm, 'L'),
  ], { userData: { pose: 'sitBed' } });
}

// ---------- FLATLINE FRANK: pale, eyes shut, electrodes, open gown ----------
export function frank() {
  const b = humanoid({
    s: 1.02, girth: 0.95, hips: 0.35, belly: 0.9, bust: 0.15, limb: 0.9, head: 1.02, legs: 1.0, neck: 0.95,
    face: { jowls: 0.6, nose: 1.0, noseW: 1.0, brow: 0, lids: 1.0, closed: true, mouth: 'o', chin: 1.0, cheeks: 0.8, lipFull: 0.8, bags: 1.4, age: 0.8 },
  });
  const { parts, lm } = b; const H = lm.H, hs = lm.headScale;
  const color = makeSkinColor(lm, { skin: '#b5a597', lips: '#8a7a86', lipAmt: 0.5, blushAmt: 0.0, socks: socksLayerColor });
  const hair = hairLayer(lm, { color: '#8a8580', color2: '#5e5a56', front: 0.02, baldTop: 0.02, target: 2400,
    extra: [1, -1].map((sd) => ({ t: 'ell', c: [H[0] + sd * 0.095 * hs, H[1] + 0.0, H[2] - 0.04 * hs], r: [0.025 * hs, 0.035 * hs, 0.06 * hs], bone: 'head', k: 0.03 })) });
  const brows = browLayer(lm, '#5e5a56', 1.0, headBox(lm));
  const gown = gownLayer(parts, lm, { color: '#d8dde3', print: '#8090a0', pattern: 'diamond', openFront: 0.06 });
  const layers = [...skinLayers({ parts, lm, color, mat: skinMatFor('#b5a597', { rough: 0.65 }), bodyTarget: 12000, wristCover: false }), brows, hair, gown];
  return base('Frank', 'Flatline Frank', b, layers, (THREE, ctx) => [
    ...mouthInterior(THREE, lm),
    ...electrodes(THREE, ctx, [[0.035, lm.chestY + 0.03], [-0.035, lm.chestY + 0.0], [0.03, lm.chestY - 0.08], [-0.03, lm.chestY - 0.12]]),
  ], { userData: { pose: 'lieBed' } });
}
