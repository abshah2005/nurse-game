// Rigid accessories built from three.js geometry, in rest-pose world coordinates.
// Each helper returns objects or [{bone, obj}] entries for bake.mjs.

const M = (THREE, color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, ...o });

function orient(THREE, obj, n) {
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n).normalize());
}

export function eyes(THREE, lm, o = {}) {
  const r = o.size ?? 0.016;
  const out = [];
  for (const [side, c] of [['L', lm.eyeL], ['R', lm.eyeR]]) {
    const g = new THREE.Group();
    g.name = 'eye_' + side;
    g.position.set(c[0], c[1], c[2] + 0.002);
    const white = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), M(THREE, o.white ?? '#f3efe8', { roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }));
    white.name = 'eyeWhite';
    const irisGeo = new THREE.SphereGeometry(r * 1.004, 28, 6, 0, Math.PI * 2, 0, 0.5);
    irisGeo.rotateX(Math.PI / 2);
    const iris = new THREE.Mesh(irisGeo, M(THREE, o.iris ?? '#5a3b22', { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 }));
    iris.name = 'iris';
    const pupGeo = new THREE.SphereGeometry(r * 1.008, 20, 4, 0, Math.PI * 2, 0, 0.22);
    pupGeo.rotateX(Math.PI / 2);
    const pupil = new THREE.Mesh(pupGeo, M(THREE, '#0a0706', { roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02 }));
    pupil.name = 'pupil';
    g.add(white, iris, pupil);
    if (o.tears) {
      const tear = new THREE.Mesh(new THREE.SphereGeometry(r * 0.35, 12, 10), M(THREE, '#bfe6ff', { roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.7, clearcoat: 1 }));
      tear.scale.set(1, 1.5, 0.7);
      tear.position.set(0, -r * 1.25, r * 0.6);
      tear.name = 'tear';
      g.add(tear);
    }
    out.push({ bone: 'head', obj: g });
  }
  return out;
}

export function mouthInterior(THREE, lm, o = {}) {
  const hs = lm.headScale;
  const m = lm.mouth;
  const cav = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), M(THREE, '#3a0d12', { roughness: 0.6 }));
  cav.scale.set(0.024 * hs, (o.open ? 0.026 : 0.016) * hs, 0.02 * hs);
  cav.position.set(m[0], m[1] - (o.open ? 0.01 : 0.002) * hs, m[2] - 0.006 * hs);
  cav.name = 'mouthCavity';
  const teethMat = M(THREE, '#f1ead8', { roughness: 0.25, clearcoat: 0.6 });
  const up = new THREE.Mesh(new THREE.BoxGeometry(0.03 * hs, 0.007 * hs, 0.008 * hs), teethMat);
  up.position.set(m[0], m[1] + 0.002 * hs, m[2] + 0.002 * hs);
  up.name = 'teethUpper';
  const lo = new THREE.Mesh(new THREE.BoxGeometry(0.026 * hs, 0.006 * hs, 0.007 * hs), teethMat);
  lo.position.set(m[0], m[1] - (o.open ? 0.024 : 0.009) * hs, m[2] - 0.001 * hs);
  lo.name = 'teethLower';
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), M(THREE, '#b4505a', { roughness: 0.4, clearcoat: 0.5 }));
  tongue.scale.set(0.016 * hs, 0.006 * hs, 0.016 * hs);
  tongue.position.set(m[0], m[1] - (o.open ? 0.022 : 0.008) * hs, m[2] - 0.01 * hs);
  tongue.name = 'tongue';
  return [{ bone: 'head', obj: cav }, { bone: 'head', obj: up }, { bone: 'jaw', obj: lo }, { bone: 'jaw', obj: tongue }];
}

export function catEyeGlasses(THREE, lm, ctx, o = {}) {
  const hs = lm.headScale, H = lm.H;
  const bridge = ctx.front(H[0], lm.eyeL[1]);
  const z0 = (bridge ? bridge.p[2] : lm.eyeL[2] + 0.03 * hs) + 0.006 * hs;
  const frameMat = M(THREE, o.frame ?? '#5a1420', { roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  const lensMat = new THREE.MeshPhysicalMaterial({ color: '#dfefff', roughness: 0.02, transparent: true, opacity: 0.18, clearcoat: 1, depthWrite: false });
  const g = new THREE.Group();
  g.name = 'glasses';
  // cat-eye outline (left lens, x outward = +)
  const pts2 = [[-0.013, 0.004], [-0.011, -0.012], [0.006, -0.016], [0.021, -0.008], [0.028, 0.008], [0.033, 0.018], [0.018, 0.016], [0.0, 0.013], [-0.011, 0.012]];
  for (const sd of [1, -1]) {
    const cx = lm.eyeL[0] * sd, cy = lm.eyeL[1];
    const curvePts = pts2.map(([x, y]) => {
      const X = cx + sd * x * hs, Y = cy + y * hs;
      const Z = z0 - Math.abs(X) * Math.abs(X) * 1.8 / hs;
      return new THREE.Vector3(X, Y, Z);
    });
    const curve = new THREE.CatmullRomCurve3(curvePts, true, 'centripetal');
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.0022 * hs, 8, true), frameMat));
    // thicker top wing
    const wing = new THREE.CatmullRomCurve3(curvePts.slice(3, 8), false, 'centripetal');
    g.add(new THREE.Mesh(new THREE.TubeGeometry(wing, 24, 0.0032 * hs, 8, false), frameMat));
    const shape = new THREE.Shape(curve.getPoints(48).map((p) => new THREE.Vector2(p.x, p.y)));
    const lens = new THREE.Mesh(new THREE.ShapeGeometry(shape), lensMat);
    lens.position.z = z0 - 0.0015 * hs - (cx * cx) * 1.8 / hs;
    lens.renderOrder = 2;
    g.add(lens);
    // temple arm to the ear
    const hinge = curvePts[4];
    const ear = new THREE.Vector3(sd * 0.104 * hs, H[1] + 0.004 * hs, H[2] - 0.01 * hs);
    const tip = new THREE.Vector3(sd * 0.1 * hs, H[1] - 0.02 * hs, H[2] - 0.035 * hs);
    const arm = new THREE.CatmullRomCurve3([hinge, new THREE.Vector3(sd * 0.1 * hs, hinge.y + 0.002, (hinge.z + ear.z) / 2), ear, tip]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(arm, 24, 0.0018 * hs, 6, false), frameMat));
  }
  const b0 = new THREE.Vector3(lm.eyeL[0] - 0.013 * hs, lm.eyeL[1] + 0.006 * hs, z0);
  const b1 = new THREE.Vector3(0, lm.eyeL[1] + 0.011 * hs, z0 + 0.002 * hs);
  const b2 = new THREE.Vector3(-b0.x, b0.y, z0);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([b0, b1, b2]), 16, 0.002 * hs, 6, false), frameMat));
  const out = [{ bone: 'head', obj: g }];
  if (o.chain) {
    const gold = M(THREE, '#d4af37', { metalness: 1, roughness: 0.25 });
    const ny = lm.neckY;
    const pts = [
      [0.1 * hs, H[1] - 0.02 * hs, H[2] - 0.035 * hs], [0.095, ny + 0.03, 0.0], [0.08, ny - 0.03, 0.05], [0.0, ny - 0.07, 0.085],
      [-0.08, ny - 0.03, 0.05], [-0.095, ny + 0.03, 0.0], [-0.1 * hs, H[1] - 0.02 * hs, H[2] - 0.035 * hs],
    ].map((p) => new THREE.Vector3(...p));
    const chain = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.0012, 5, false), gold);
    chain.name = 'glassesChain';
    out.push({ bone: 'neck', obj: chain });
  }
  return out;
}

export function clipboard(THREE, lm) {
  const g = new THREE.Group();
  g.name = 'clipboard';
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.31, 0.007), M(THREE, '#7a4f2c', { roughness: 0.55, clearcoat: 0.4 }));
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.27, 0.002), M(THREE, '#f7f5ef', { roughness: 0.9 }));
  paper.position.set(0, -0.012, -0.0045);
  // printed lines on the chart
  const lineMat = M(THREE, '#5a6b8a', { roughness: 0.9 });
  for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(i % 3 === 0 ? 0.16 : 0.12, 0.003, 0.0005), lineMat);
    l.position.set(i % 3 === 0 ? -0.01 : -0.03, 0.08 - i * 0.022, -0.0058);
    g.add(l);
  }
  const red = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.0005), M(THREE, '#c0262d'));
  red.position.set(0.055, -0.11, -0.0058);
  g.add(red);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.012), M(THREE, '#c9ccd1', { metalness: 1, roughness: 0.28 }));
  clip.position.set(0, 0.142, -0.006);
  g.add(board, paper, clip);
  // orient: local X -> world Z, local Y -> -arm dir, local Z -> palm normal
  const d = new THREE.Vector3(...lm.dirL), n = new THREE.Vector3(...lm.nPalm);
  const X = new THREE.Vector3(0, 0, 1), Y = d.clone().negate(), Z = n.clone();
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  const w = new THREE.Vector3(...lm.wristL);
  g.position.copy(w).addScaledVector(d, 0.17).addScaledVector(n, 0.03).add(new THREE.Vector3(0, 0, 0.03));
  return g;
}

// Name tag: front face mesh is called "NameTag" with UVs; the game paints the chosen name on it.
export function nameTag(THREE, ctx, x, y, o = {}) {
  const h = ctx.front(x, y);
  const g = new THREE.Group();
  g.name = 'nameTagGroup';
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.028, 0.004), M(THREE, o.back ?? '#1e2a48', { roughness: 0.4, clearcoat: 0.6 }));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.079, 0.022), new THREE.MeshPhysicalMaterial({ name: 'NameTag', color: '#ffffff', roughness: 0.35, clearcoat: 0.5 }));
  face.name = 'NameTag';
  face.position.z = 0.0021;
  g.add(back, face);
  g.position.set(...h.p);
  const n = new THREE.Vector3(...h.n); n.y *= 0.6; n.normalize();
  g.position.addScaledVector(n, 0.003);
  orient(THREE, g, n.toArray());
  return g;
}

export function fobWatch(THREE, ctx, x, y) {
  const h = ctx.front(x, y);
  const g = new THREE.Group();
  g.name = 'fobWatch';
  const gold = M(THREE, '#d4af37', { metalness: 1, roughness: 0.22 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 28), gold);
  body.rotation.x = Math.PI / 2;
  body.position.y = -0.03;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.0135, 28), M(THREE, '#fbf8ef', { roughness: 0.2, clearcoat: 1 }));
  face.position.set(0, -0.03, 0.0042);
  const hand1 = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.009, 0.0005), M(THREE, '#111'));
  hand1.position.set(0, -0.026, 0.0046);
  const hand2 = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.001, 0.0005), M(THREE, '#111'));
  hand2.position.set(0.003, -0.03, 0.0046);
  const pin = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.0015, 8, 16), gold);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 0.002), M(THREE, '#25365c', { roughness: 0.8 }));
  strap.position.y = -0.012;
  g.add(body, face, hand1, hand2, pin, strap);
  g.position.set(...h.p);
  g.position.addScaledVector(new THREE.Vector3(...h.n), 0.004);
  const n = new THREE.Vector3(...h.n); n.y *= 0.4; n.normalize();
  orient(THREE, g, n.toArray());
  return g;
}

export function pen(THREE, ctx, x, y) {
  const h = ctx.front(x, y);
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.11, 12), M(THREE, '#1f4fb5', { roughness: 0.3, clearcoat: 1 }));
  const c = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.04, 0.004), M(THREE, '#c9ccd1', { metalness: 1, roughness: 0.3 }));
  c.position.set(0, 0.03, 0.005);
  g.add(p, c);
  g.position.set(h.p[0], h.p[1] + 0.03, h.p[2] - 0.004);
  return g;
}

export function buttons(THREE, ctx, list, bone, color, r) {
  const mat = M(THREE, color, { roughness: 0.3, clearcoat: 1 });
  return list.map(([x, y]) => {
    const h = ctx.front(x, y);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.5, 16), mat);
    b.rotation.x = Math.PI / 2;
    const g = new THREE.Group();
    g.add(b);
    g.position.set(...h.p);
    g.position.addScaledVector(new THREE.Vector3(...h.n), r * 0.15);
    orient(THREE, g, h.n);
    return { bone, obj: g };
  });
}

export function syringeMesh(THREE, scale = 1) {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: '#e8f4ff', roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 20, 1, true), glass);
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.0078, 0.0078, 0.05, 16), M(THREE, '#69e0ff', { emissive: '#1ab0e0', emissiveIntensity: 0.6, roughness: 0.1 }));
  liquid.position.y = -0.012;
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.06, 8), M(THREE, '#f5f5f5'));
  plunger.position.y = 0.055;
  const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.003, 20), M(THREE, '#f5f5f5'));
  thumb.position.y = 0.085;
  const flange = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.003, 0.012), M(THREE, '#f5f5f5'));
  flange.position.y = 0.04;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.01, 12), M(THREE, '#f2a33a'));
  hub.position.y = -0.045;
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.04, 6), M(THREE, '#d0d4da', { metalness: 1, roughness: 0.2 }));
  needle.position.y = -0.07;
  g.add(barrel, liquid, plunger, thumb, flange, hub, needle);
  g.scale.setScalar(scale);
  return g;
}

// Traditional starched nurse cap: curved front band + folded top.
export function nurseCap(THREE, lm, ctx, o = {}) {
  const H = lm.H, hs = lm.headScale;
  const top = ctx.hit([H[0], H[1] + 0.4, H[2] + 0.03 * hs], [0, -1, 0], 1);
  const g = new THREE.Group();
  g.name = 'nurseCap';
  const white = new THREE.MeshPhysicalMaterial({ color: '#f7f7f3', roughness: 0.55, sheen: 0.5, side: THREE.DoubleSide });
  const stripeMat = new THREE.MeshPhysicalMaterial({ color: o.stripe ?? '#25365c', roughness: 0.6, side: THREE.DoubleSide });
  const R = 0.083 * hs;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R, 0.05 * hs, 48, 1, true, -Math.PI * 0.58, Math.PI * 1.16), white);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.004, R * 1.012, 0.008 * hs, 48, 1, true, -Math.PI * 0.58, Math.PI * 1.16), stripeMat);
  stripe.position.y = -0.016 * hs;
  // folded top: a curved panel
  const shape = new THREE.Shape();
  shape.moveTo(-0.07 * hs, 0); shape.quadraticCurveTo(0, 0.012 * hs, 0.07 * hs, 0);
  shape.lineTo(0.06 * hs, -0.07 * hs); shape.quadraticCurveTo(0, -0.08 * hs, -0.06 * hs, -0.07 * hs); shape.closePath();
  const fold = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 2 }), white);
  fold.rotation.x = -Math.PI / 2 - 0.55;
  fold.scale.set(0.95, 0.8, 1);
  fold.position.set(0, 0.022 * hs, 0.05 * hs);
  g.add(band, stripe, fold);
  const p = top ? top.p : [H[0], H[1] + 0.13 * hs, H[2]];
  g.position.set(p[0], p[1] - 0.012 * hs, p[2] - 0.01 * hs);
  g.rotation.x = -0.42;
  return { bone: 'head', obj: g };
}
