// PLAYER — intern nurse in teal scrubs (scrub cap, stethoscope, lanyard).
import { humanoid, inflated, vec } from '../humanoid.mjs';
import { hex, lerp3, smooth } from '../bake.mjs';
import { eyes, mouthInterior } from '../accessories.mjs';
import { skinLayers, browLayer, jawOverride, makeSkinColor, skinMatFor, feetLayer, hairLayer, headBox } from './common.mjs';
import { stethoscope, lanyard, penlight } from '../accessories2.mjs';

export default function intern() {
  const b = humanoid({
    s: 1.0, girth: 0.84, hips: 0.3, belly: 0.12, bust: 0.35, limb: 0.82, head: 1.0, legs: 1.05, neck: 0.85,
    face: { jowls: 0, nose: 0.92, noseW: 0.95, brow: -14, lids: 0.15, mouth: 'flat', mouthW: 0.024, chin: 0.9, cheeks: 0.85, lipFull: 1.0, bags: 0.5, age: 0 },
  });
  const { parts, bones, lm } = b;
  const H = lm.H, hs = lm.headScale;
  const TEAL = '#2f8f8a';
  const color = makeSkinColor(lm, { skin: '#a8714f', lips: '#8e4f45', lipAmt: 0.5, blushAmt: 0.12, mouthW: 0.024 });
  const skins = skinLayers({ parts, lm, color, mat: skinMatFor('#a8714f'), bodyTarget: 12000, wristCover: false });
  const shirtHem = lm.pelvisY - 0.06;
  const sleeve = (sd, f) => {
    const a = [lm.shoulderL[0] * sd, lm.shoulderL[1], lm.shoulderL[2]];
    const d = [lm.dirL[0] * sd, lm.dirL[1], lm.dirL[2]];
    return { t: 'cone', a: vec.add(a, vec.mul(d, -0.03)), b: vec.add(a, vec.mul(d, 0.17)), r1: 0.068, r2: 0.058, bone: 'upperarm' + f, k: 0.03, clip: [{ n: d, p: vec.add(a, vec.mul(d, 0.13)) }] };
  };
  const scrubColor = (x, y, z) => {
    const c = hex(TEAL);
    const n = 0.95 + 0.05 * Math.sin(x * 700 + y * 300);
    return [c[0] * n, c[1] * n, c[2] * n];
  };
  const top = {
    name: 'scrubTop', target: 8000, k: 0.03, shell: 0.012,
    mat: { color: TEAL, rough: 0.9, sheen: 0.6, sheenColor: '#9fe0d8' },
    parts: [
      ...inflated(parts, ['torso'], 0.016), sleeve(1, '_L'), sleeve(-1, '_R'), ...inflated(parts, ['shoulder'], 0.016),
      { t: 'cyl', c: [0, lm.neckY + 0.05, -0.005], h: 0.1, r: 0.068, bone: 'neck', op: 'sub', k: 0.01 },
      { t: 'box', c: [0, lm.neckY - 0.02, 0.16], s: [0.07, 0.1, 0.1], rot: [0, 0, 45], bone: 'chest', op: 'sub', k: 0.01 }, // V-neck
    ],
    clipY: [shirtHem, lm.neckY + 0.04],
    displace: (x, y) => 0.001 * Math.sin(Math.atan2(x, 0.2) * 12 + y * 20) * smooth(shirtHem, shirtHem + 0.2, y),
    color: (x, y, z) => {
      let c = scrubColor(x, y, z);
      // chest pocket outline
      const px = x - 0.08, py = y - (lm.chestY - 0.04);
      if (Math.abs(px) < 0.045 && Math.abs(py) < 0.05 && (Math.abs(Math.abs(px) - 0.045) < 0.003 || Math.abs(py - 0.05) < 0.003) && z > 0) c = lerp3(c, hex('#1f6a66'), 1);
      return c;
    },
  };
  const pants = {
    name: 'scrubPants', target: 7000, k: 0.03, shell: 0.012,
    mat: { color: TEAL, rough: 0.9, sheen: 0.6, sheenColor: '#9fe0d8' },
    parts: [...inflated(parts, ['hips'], 0.014), ...inflated(parts, ['thigh'], 0.016), ...inflated(parts, ['shin', 'leg'], 0.022)],
    clipY: [0.085, lm.waistY - 0.02],
    hideUnder: [['scrubTop', 0.002]],
    displace: (x, y, z) => 0.0012 * Math.sin(y * 70 + Math.sin(x * 40) * 3),
    color: scrubColor,
  };
  const shoes = feetLayer(lm, { style: 'sneaker', color: '#f4f4f4', sole: '#2c2c30', accent: '#ff5a3c', target: 3600 });
  // scrub cap with print
  const cap = hairLayer(lm, {
    name: 'scrubCap', color: '#3b6fb6', color2: '#3b6fb6', smoothHair: true, front: 0.08, nape: 0.7, target: 4000,
    extra: [{ t: 'ell', c: [H[0], H[1] + 0.02 * hs, H[2] - 0.11 * hs], r: [0.07 * hs, 0.06 * hs, 0.04 * hs], bone: 'head', k: 0.04 }],
  });
  cap.mat = { color: '#3b6fb6', rough: 0.85, sheen: 0.6 };
  cap.color = (x, y, z) => {
    const u = Math.sin(x * 160) * Math.sin(y * 160 + z * 80);
    let c = hex('#3b6fb6');
    if (u > 0.7) c = hex('#ffd04d'); else if (u < -0.85) c = hex('#ff7a8a');
    const dy = (y - H[1]) / hs, dz = (z - H[2]) / hs;
    if (dz > 0 && Math.abs(dy - (0.03 + 0.5 * dz) - 0.0) < 0.008) c = hex('#2d5694'); // band
    return c;
  };
  cap.colorWeight = 0.5;
  const brows = browLayer(lm, '#231a15', 1.0, headBox(lm));
  return {
    name: 'Intern', h: 0.005,
    bounds: [[-0.62, -0.01, -0.3], [0.62, 1.86, 0.34]],
    bones, weightParts: parts.filter((p) => p.op !== 'sub' && !p.lid),
    layers: [...skins, brows, top, pants, shoes, cap],
    weightOverride: jawOverride(H, hs),
    userData: { title: 'You (Intern)', height: 1.72 },
    accessories: (THREE, ctx) => [
      ...eyes(THREE, lm, { iris: '#3b2414', size: 0.016 * hs }),
      ...mouthInterior(THREE, lm),
      ...stethoscope(THREE, lm, ctx),
      ...lanyard(THREE, lm, ctx),
      penlight(THREE, ctx, 0.08, lm.chestY - 0.02),
    ],
  };
}
