// Parametric stylized-realistic humanoid built from SDF parts.
// Faces +Z, Y up, character's LEFT is +X. Rest pose: A-pose (arms ~45° down).
//
// Options (all multipliers default 1 = "Head Nurse" proportions):
//   s      overall scale            girth  torso width/depth
//   hips   hip shelves + bottom     belly  belly size        bust  chest/bust size
//   limb   limb thickness           head   head size (relative)
//   legs   leg length               neck   neck thickness
//   face: { jowls, nose, noseW, brow (deg, + = angry), lids (0..1 heaviness), mouth: 'frown'|'flat'|'smile'|'scream'|'o',
//           chin, cheeks, ears, lipFull, bags }

const v = (...a) => a;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const mirX = (p) => [-p[0], p[1], p[2]];

export function humanoid(o = {}) {
  const S = o.s ?? 1, G = o.girth ?? 1, HIP = o.hips ?? 1, BEL = o.belly ?? 1, BUST = o.bust ?? 1;
  const LIMB = o.limb ?? 1, HEAD = o.head ?? 1, LEGS = o.legs ?? 1, NECK = o.neck ?? 1;
  const F = { jowls: 1, nose: 1, noseW: 1, brow: 18, lids: 0.6, mouth: 'frown', chin: 1, cheeks: 1, ears: 1, lipFull: 1, bags: 1, ...(o.face || {}) };
  const ARM = (o.armAngle ?? 45) * Math.PI / 180;

  // ---- landmarks (unscaled, then scaled by S at the end) ----
  const legLen = 0.84 * LEGS; // hip joint height
  const ankleY = 0.075;
  const kneeY = ankleY + (legLen - ankleY) * 0.49;
  const hipX = 0.085 + 0.045 * Math.min(HIP, 1.2);
  const pelvisY = legLen + 0.08;
  const torsoUp = pelvisY - 0.92; // shift upper body if legs longer/shorter
  const waistY = 1.06 + torsoUp, chestY = 1.23 + torsoUp, shY = 1.355 + torsoUp, neckY = 1.40 + torsoUp;
  const shX = 0.12 + 0.07 * G;
  const H = [0, 1.535 + torsoUp, 0.015]; // head centre (before head scaling)
  const upLen = 0.27, foLen = 0.245;
  const dirL = [Math.sin(ARM), -Math.cos(ARM), 0];
  const shoulderL = [shX, shY - 0.02, 0];
  const elbowL = add(shoulderL, mul(dirL, upLen));
  const wristL = add(elbowL, mul(dirL, foLen));
  const hipJ = [hipX, legLen, 0];
  const knee = [hipX - 0.012, kneeY, 0.015];
  const ankle = [hipX - 0.025, ankleY, -0.01];
  const toe = [hipX - 0.02, 0.03, 0.13];

  const parts = [];
  const P = (part, tags) => { part.tags = tags; parts.push(part); return part; };
  const LR = (fn, tags) => { // fn(side: 1|-1, sfx) -> part
    for (const [sd, sfx] of [[1, '_L'], [-1, '_R']]) P(fn(sd, sfx), tags);
  };
  const sx = (p, sd) => [p[0] * sd, p[1], p[2]];

  // ---- torso ----
  P({ t: 'ell', c: [0, pelvisY, 0], r: [0.2 * G, 0.15, 0.16 * G], bone: 'hips', k: 0.06 }, ['torso', 'hips']);
  if (HIP > 0.05) {
    LR((sd, f) => ({ t: 'ell', c: [sd * (0.08 + 0.09 * HIP), pelvisY - 0.02, -0.005], r: [0.08 + 0.06 * HIP, 0.1 + 0.04 * HIP, 0.1 + 0.06 * HIP], bone: 'jig_hip' + f, k: 0.07 }), ['torso', 'hips']);
    LR((sd, f) => ({ t: 'ell', c: [sd * (0.07 + 0.03 * HIP), pelvisY - 0.04, -0.06 - 0.05 * HIP], r: [0.08 + 0.06 * HIP, 0.09 + 0.05 * HIP, 0.07 + 0.06 * HIP], bone: 'jig_hip' + f, k: 0.06 }), ['torso', 'hips', 'butt']);
  }
  P({ t: 'ell', c: [0, waistY + 0.01, 0], r: [0.165 * G, 0.12, 0.13 * G], bone: 'spine', k: 0.07 }, ['torso']);
  if (BEL > 0.05) P({ t: 'ell', c: [0, waistY - 0.04, 0.04 + 0.045 * BEL], r: [0.12 + 0.07 * BEL * G, 0.09 + 0.05 * BEL, 0.08 + 0.07 * BEL], bone: 'jig_belly', k: 0.07 }, ['torso', 'belly']);
  P({ t: 'ell', c: [0, chestY + 0.01, -0.01], r: [0.175 * G, 0.15, 0.125 * G], bone: 'chest', k: 0.06 }, ['torso']);
  P({ t: 'ell', c: [0, shY - 0.03, -0.035], r: [0.16 * G, 0.07, 0.09 * G], bone: 'chest', k: 0.05 }, ['torso']);
  if (BUST > 0.05) {
    P({ t: 'ell', c: [0, chestY - 0.025, 0.05 + 0.02 * BUST], r: [0.13 + 0.05 * BUST * G, 0.06 + 0.04 * BUST, 0.06 + 0.05 * BUST], bone: 'jig_bust', k: 0.05 }, ['torso', 'bust']);
    LR((sd) => ({ t: 'ell', c: [sd * 0.072, chestY - 0.035, 0.06 + 0.04 * BUST], r: [0.06 + 0.035 * BUST, 0.055 + 0.035 * BUST, 0.05 + 0.035 * BUST], bone: 'jig_bust', k: 0.05 }), ['torso', 'bust']);
  } else {
    LR((sd) => ({ t: 'ell', c: [sd * 0.07, chestY, 0.06], r: [0.08, 0.06, 0.05], bone: 'chest', k: 0.05 }), ['torso']); // pecs
  }
  // ---- neck ----
  P({ t: 'cone', a: [0, neckY - 0.05, -0.012], b: [0, H[1] - 0.07, -0.005], r1: 0.066 * NECK * Math.sqrt(G), r2: 0.054 * NECK, bone: 'neck', k: 0.04 }, ['neck']);
  // ---- arms ----
  LR((sd, f) => ({ t: 'sph', c: sx([shX + 0.005, shY - 0.025, 0], sd), r: 0.066 * LIMB, bone: 'clav' + f, k: 0.05 }), ['arm', 'shoulder']);
  LR((sd, f) => ({ t: 'cone', a: sx(shoulderL, sd), b: sx(elbowL, sd), r1: 0.06 * LIMB, r2: 0.045 * LIMB, bone: 'upperarm' + f, k: 0.03 }), ['arm', 'upperarm']);
  if (LIMB > 0.9) LR((sd, f) => ({ t: 'cone', a: sx(add(shoulderL, [-0.01, -0.03, -0.022]), sd), b: sx(add(elbowL, [0, 0.02, -0.018]), sd), r1: 0.05 * LIMB, r2: 0.03, bone: 'upperarm' + f, k: 0.03 }), ['arm', 'upperarm']); // bingo wings
  LR((sd, f) => ({ t: 'cone', a: sx(elbowL, sd), b: sx(wristL, sd), r1: 0.044 * LIMB, r2: 0.03 * LIMB, bone: 'forearm' + f, k: 0.02 }), ['arm', 'forearm']);
  LR((sd, f) => ({ t: 'ell', c: sx(add(elbowL, mul(dirL, 0.07)), sd), r: [0.045 * LIMB, 0.06, 0.04 * LIMB], rot: [0, 0, sd * ARM * 180 / Math.PI], bone: 'forearm' + f, k: 0.03 }), ['arm', 'forearm']);
  // ---- hands (palm in the plane of arm-dir and Z, palm faces the body) ----
  const nPalm = [-Math.cos(ARM), -Math.sin(ARM), 0]; // towards body for left
  const HS = 0.95 + 0.1 * LIMB;
  const handPart = (sd, f) => {
    const out = [];
    const W = (p) => sx(p, sd);
    const base = add(wristL, mul(dirL, 0.012));
    out.push({ t: 'ell', c: W(add(base, mul(dirL, 0.045 * HS))), r: [0.017 * HS, 0.05 * HS, 0.042 * HS], rot: [0, 0, sd * (ARM * 180 / Math.PI)], bone: 'hand' + f, k: 0.012 });
    const fingers = [[0.028, 0.068, 0.0085], [0.009, 0.076, 0.009], [-0.01, 0.072, 0.0088], [-0.027, 0.058, 0.0078]];
    for (const [zo, len, r] of fingers) {
      const k0 = add(add(base, mul(dirL, 0.085 * HS)), [0, 0, zo * HS]);
      const mid = add(add(k0, mul(dirL, len * 0.55 * HS)), mul(nPalm, 0.01));
      const tip = add(add(k0, mul(dirL, len * HS)), mul(nPalm, 0.03));
      out.push({ t: 'cone', a: W(k0), b: W(mid), r1: r * HS * LIMB ** 0.3, r2: r * 0.92 * HS, bone: 'hand' + f, k: 0.006 });
      out.push({ t: 'cone', a: W(mid), b: W(tip), r1: r * 0.92 * HS, r2: r * 0.8 * HS, bone: 'hand' + f, k: 0.004 });
    }
    const th0 = add(add(base, mul(dirL, 0.025)), [0, 0, 0.03 * HS]);
    const th1 = add(add(th0, mul(dirL, 0.035 * HS)), add([0, 0, 0.032 * HS], mul(nPalm, 0.018)));
    const th2 = add(add(th1, mul(dirL, 0.025 * HS)), add([0, 0, 0.016 * HS], mul(nPalm, 0.012)));
    out.push({ t: 'cone', a: W(th0), b: W(th1), r1: 0.014 * HS, r2: 0.011 * HS, bone: 'hand' + f, k: 0.01 });
    out.push({ t: 'cone', a: W(th1), b: W(th2), r1: 0.011 * HS, r2: 0.0095 * HS, bone: 'hand' + f, k: 0.004 });
    return out;
  };
  for (const [sd, f] of [[1, '_L'], [-1, '_R']]) for (const p of handPart(sd, f)) P(p, ['hand']);
  // ---- legs ----
  LR((sd, f) => ({ t: 'cone', a: sx(hipJ, sd), b: sx(knee, sd), r1: (0.085 + 0.04 * Math.min(HIP, 1.3)) * LIMB, r2: 0.062 * LIMB, bone: 'thigh' + f, k: 0.05 }), ['leg', 'thigh']);
  LR((sd, f) => ({ t: 'sph', c: sx(add(knee, [0, 0, 0.006]), sd), r: 0.06 * LIMB, bone: 'shin' + f, k: 0.03 }), ['leg']);
  LR((sd, f) => ({ t: 'cone', a: sx(knee, sd), b: sx(ankle, sd), r1: 0.058 * LIMB, r2: 0.038 * LIMB ** 1.3, bone: 'shin' + f, k: 0.03 }), ['leg', 'shin']);
  LR((sd, f) => ({ t: 'ell', c: sx(add(knee, [0.004, -0.13 * LEGS, -0.03]), sd), r: [0.052 * LIMB, 0.09 * LEGS, 0.055 * LIMB], bone: 'shin' + f, k: 0.04 }), ['leg', 'shin']);
  LR((sd, f) => ({ t: 'cone', a: sx(add(ankle, [0, 0.01, -0.02]), sd), b: sx(toe, sd), r1: 0.035, r2: 0.03, bone: 'foot' + f, k: 0.03 }), ['foot']);
  LR((sd, f) => ({ t: 'ell', c: sx(add(ankle, [0, -0.04, 0.05]), sd), r: [0.04, 0.025, 0.085], bone: 'foot' + f, k: 0.03 }), ['foot']);

  // ---- head (scaled around H by HEAD) ----
  const headStart = parts.length;
  const h = (x, y, z) => [H[0] + x, H[1] + y, H[2] + z];
  const hp = (part) => P(part, ['head']);
  hp({ t: 'ell', c: h(0, 0.012, -0.012), r: [0.1, 0.115, 0.112], bone: 'head', k: 0.03 });
  hp({ t: 'ell', c: h(0, -0.035, 0.02), r: [0.088 + 0.012 * F.jowls, 0.08, 0.092], bone: 'head', k: 0.04 });
  hp({ t: 'ell', c: h(0, -0.072, 0.045), r: [0.05 + 0.012 * F.chin, 0.035, 0.06], bone: 'jaw', k: 0.03 }); // jaw / chin mass
  hp({ t: 'sph', c: h(0, -0.088, 0.085), r: 0.024 * F.chin, bone: 'jaw', k: 0.03 });
  if (F.jowls > 0.1) {
    for (const sd of [1, -1]) hp({ t: 'ell', c: h(sd * 0.058, -0.075, 0.045), r: [0.035 * F.jowls + 0.01, 0.035 * F.jowls + 0.008, 0.035 * F.jowls + 0.01], bone: 'head', k: 0.035 });
    hp({ t: 'ell', c: h(0, -0.108, 0.035), r: [0.06 * F.jowls, 0.03 * F.jowls + 0.005, 0.05 * F.jowls], bone: 'jaw', k: 0.04 }); // double chin
  }
  for (const sd of [1, -1]) hp({ t: 'ell', c: h(sd * 0.052, -0.022, 0.078), r: [0.034 * F.cheeks, 0.03 * F.cheeks, 0.03 * F.cheeks], bone: 'head', k: 0.03 });
  // nose
  const N = F.nose, NW = F.noseW;
  hp({ t: 'cone', a: h(0, 0.016, 0.1), b: h(0, -0.022, 0.118 + 0.012 * N), r1: 0.009 * NW, r2: 0.013 * N * NW, bone: 'head', k: 0.012 });
  hp({ t: 'sph', c: h(0, -0.026, 0.118 + 0.014 * N), r: 0.016 * N, bone: 'head', k: 0.012 });
  for (const sd of [1, -1]) hp({ t: 'sph', c: h(sd * 0.015 * NW * N, -0.033, 0.11 + 0.008 * N), r: 0.0115 * N * NW, bone: 'head', k: 0.01 });
  // brows (angry slant: inner end lower)
  for (const sd of [1, -1]) hp({ t: 'ell', c: h(sd * 0.04, 0.03, 0.093), r: [0.03, 0.011, 0.014], rot: [0, 0, sd * F.brow], bone: 'head', k: 0.015 });
  // eye sockets
  const eyeC = (sd) => h(sd * 0.039, 0.006, 0.088);
  if (!F.closed) for (const sd of [1, -1]) hp({ t: 'sph', c: add(eyeC(sd), [0, 0, 0.012]), r: 0.02, bone: 'head', op: 'sub', k: 0.008 });
  // upper lids (heavy = grumpy) and lower bags
  if (F.closed) for (const sd of [1, -1]) {
    hp({ t: 'ell', c: add(eyeC(sd), [0, 0.001, 0.0]), r: [0.02, 0.0135, 0.0155], bone: 'head', k: 0.01, lid: true });
    hp({ t: 'ell', c: add(eyeC(sd), [0, -0.002, 0.0155]), r: [0.016, 0.0011, 0.004], rot: [0, 0, sd * -8], bone: 'head', op: 'sub', k: 0.002 });
  }
  else for (const sd of [1, -1]) {
    const lidY = 0.017 - 0.011 * F.lids;
    hp({ t: 'ell', c: add(eyeC(sd), [0, lidY, 0.001]), r: [0.021, 0.0115, 0.0205], rot: [0, 0, sd * F.brow * 0.5], bone: 'head', k: 0.004, lid: true });
    if (F.bags > 0) hp({ t: 'ell', c: add(eyeC(sd), [0, -0.0175, 0.006]), r: [0.017, 0.006 * F.bags + 0.002, 0.011], bone: 'head', k: 0.006 });
  }
  // lips & mouth
  const LF = F.lipFull;
  const mouthY = -0.064;
  const mwL = F.mouthW ?? 0.028;
  hp({ t: 'ell', c: h(0, mouthY + 0.0065, 0.104), r: [mwL * 0.95, 0.007 * LF, 0.012], bone: 'head', k: 0.006 });
  hp({ t: 'ell', c: h(0, mouthY - 0.0075, 0.1), r: [mwL * 0.85, 0.0075 * LF, 0.012], bone: 'jaw', k: 0.006 });
  const corner = F.mouth === 'smile' ? 0.006 : F.mouth === 'frown' ? -(F.frown ?? 0.008) : 0;
  const mw = F.mouthW ?? 0.028;
  if (F.mouth === 'scream' || F.mouth === 'o') {
    const big = F.mouth === 'scream';
    hp({ t: 'ell', c: h(0, mouthY - (big ? 0.012 : 0.004), 0.11), r: [big ? 0.024 : 0.012, big ? 0.022 : 0.011, 0.03], bone: 'jaw', op: 'sub', k: 0.006 });
  } else {
    hp({ t: 'ell', c: h(0, mouthY, 0.113), r: [mw * 0.72, 0.0024, 0.014], bone: 'head', op: 'sub', k: 0.002 });
    for (const sd of [1, -1]) hp({ t: 'cone', a: h(sd * mw * 0.55, mouthY, 0.11), b: h(sd * mw, mouthY + corner, 0.102), r1: 0.0024, r2: 0.0018, bone: 'head', op: 'sub', k: 0.002 });
  }
  if ((F.age ?? 0) > 0) {
    const A = F.age;
    // smile lines (nasolabial folds) and a frown crease between the brows
    for (const sd of [1, -1]) hp({ t: 'cone', a: h(sd * 0.024, -0.03, 0.112), b: h(sd * (mw + 0.01), mouthY - 0.012, 0.1), r1: 0.0022 * A, r2: 0.0018 * A, bone: 'head', op: 'sub', k: 0.007 });
    for (const sd of [1, -1]) hp({ t: 'cone', a: h(sd * 0.006, 0.022, 0.108), b: h(sd * 0.008, 0.042, 0.104), r1: 0.0016 * A, r2: 0.0012 * A, bone: 'head', op: 'sub', k: 0.004 });
  }
  // ears
  for (const sd of [1, -1]) hp({ t: 'ell', c: h(sd * 0.1, -0.005, -0.005), r: [0.013, 0.03 * F.ears, 0.02 * F.ears], rot: [0, sd * -20, sd * -8], bone: 'head', k: 0.008 });

  // scale head parts around H
  for (let i = headStart; i < parts.length; i++) scalePart(parts[i], HEAD, H);
  const HEADc = H.slice();

  // ---- bones ----
  const hd = (x, y, z) => add(H, mul([x, y, z], HEAD));
  const bones = [
    ['root', null, [0, 0, 0]],
    ['hips', 'root', [0, pelvisY, 0]],
    ['jig_hip_L', 'hips', [0.12 * Math.max(HIP, 0.5), pelvisY - 0.04, -0.06]],
    ['jig_hip_R', 'hips', [-0.12 * Math.max(HIP, 0.5), pelvisY - 0.04, -0.06]],
    ['spine', 'hips', [0, waistY, 0]],
    ['jig_belly', 'spine', [0, waistY - 0.04, 0.08]],
    ['chest', 'spine', [0, chestY, 0]],
    ['jig_bust', 'chest', [0, chestY - 0.03, 0.08]],
    ['neck', 'chest', [0, neckY, -0.012]],
    ['head', 'neck', hd(0, -0.065, -0.01)],
    ['jaw', 'head', hd(0, -0.03, 0.0)],
    ['clav_L', 'chest', [0.05, shY - 0.03, -0.01]],
    ['upperarm_L', 'clav_L', shoulderL],
    ['forearm_L', 'upperarm_L', elbowL],
    ['hand_L', 'forearm_L', wristL],
    ['clav_R', 'chest', [-0.05, shY - 0.03, -0.01]],
    ['upperarm_R', 'clav_R', mirX(shoulderL)],
    ['forearm_R', 'upperarm_R', mirX(elbowL)],
    ['hand_R', 'forearm_R', mirX(wristL)],
    ['thigh_L', 'hips', hipJ],
    ['shin_L', 'thigh_L', knee],
    ['foot_L', 'shin_L', ankle],
    ['thigh_R', 'hips', mirX(hipJ)],
    ['shin_R', 'thigh_R', mirX(knee)],
    ['foot_R', 'shin_R', mirX(ankle)],
  ].map(([name, parent, pos]) => ({ name, parent, pos: mul(pos, S) }));

  for (const p of parts) scalePart(p, S, [0, 0, 0]);
  const sc = (p) => mul(p, S);
  return {
    parts, bones, S,
    lm: {
      H: sc(HEADc), headScale: HEAD * S, brow: F.brow, eyeL: sc(add(HEADc, mul([0.039, 0.006, 0.088], HEAD))), eyeR: sc(add(HEADc, mul([-0.039, 0.006, 0.088], HEAD))),
      mouth: sc(add(HEADc, mul([0, mouthY, 0.1], HEAD))),
      shoulderL: sc(shoulderL), elbowL: sc(elbowL), wristL: sc(wristL), dirL, nPalm, arm: ARM,
      hipJ: sc(hipJ), knee: sc(knee), ankle: sc(ankle), toe: sc(toe),
      pelvisY: pelvisY * S, waistY: waistY * S, chestY: chestY * S, shY: shY * S, neckY: neckY * S,
      shX: shX * S, G, HIP, BEL, BUST, LIMB, S,
    },
  };
}

export function scalePart(p, f, o) {
  const sp = (q) => [o[0] + (q[0] - o[0]) * f, o[1] + (q[1] - o[1]) * f, o[2] + (q[2] - o[2]) * f];
  if (p.c) p.c = sp(p.c);
  if (p.a) p.a = sp(p.a);
  if (p.b) p.b = sp(p.b);
  if (typeof p.r === 'number') p.r *= f; else if (p.r) p.r = p.r.map((x) => x * f);
  if (p.r1) p.r1 *= f;
  if (p.r2) p.r2 *= f;
  if (p.s) p.s = p.s.map((x) => x * f);
  if (p.R) p.R *= f;
  if (p.h) p.h *= f;
  if (p.round) p.round *= f;
  if (p.k) p.k *= f;
  if (p.inflate) p.inflate *= f;
  if (p.clip) p.clip = p.clip.map((c) => ({ n: c.n, p: sp(c.p) }));
}

// Helpers for clothing: copy parts with given tags, inflated.
export function inflated(parts, tags, inflate, extra = {}) {
  return parts
    .filter((p) => p.op !== 'sub' && p.tags.some((t) => tags.includes(t)))
    .map((p) => ({ ...p, inflate: (p.inflate || 0) + inflate, ...extra }));
}
export const vec = { add, mul, mirX };
