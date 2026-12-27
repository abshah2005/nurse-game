// More accessories: stethoscope, lanyard, electrodes, curlers, cannula, sweat, cast doodles.
const M = (THREE, color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, ...o });
const V = (THREE, a) => new THREE.Vector3(...a);
function orient(THREE, obj, n) { obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n).normalize()); }

export function stethoscope(THREE, lm, ctx) {
  const tube = M(THREE, '#1d1d22', { roughness: 0.35, clearcoat: 0.8 });
  const steel = M(THREE, '#cfd3d8', { metalness: 1, roughness: 0.2 });
  const ny = lm.neckY;
  // around the back of the neck, hanging down the chest on both sides
  const pL = ctx.front(0.075, lm.chestY - 0.06), pR = ctx.front(-0.075, lm.chestY - 0.03);
  const pts = [
    [pL.p[0] + 0.004, pL.p[1], pL.p[2] + 0.008], [0.08, ny - 0.02, 0.07], [0.075, ny + 0.02, 0.0], [0.04, ny + 0.03, -0.075], [0, ny + 0.03, -0.085],
    [-0.04, ny + 0.03, -0.075], [-0.075, ny + 0.02, 0.0], [-0.08, ny - 0.02, 0.07], [pR.p[0] - 0.004, pR.p[1], pR.p[2] + 0.008],
  ].map((p) => V(THREE, p));
  const g = new THREE.Group();
  g.name = 'stethoscope';
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.0045, 8, false), tube));
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.012, 24), steel);
  bell.position.set(pL.p[0] + 0.004, pL.p[1] - 0.025, pL.p[2] + 0.012);
  bell.rotation.x = Math.PI / 2;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.025, 8), steel);
  stem.position.set(pL.p[0] + 0.004, pL.p[1] - 0.01, pL.p[2] + 0.01);
  for (const p of [pR]) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), M(THREE, '#222'));
    tip.position.set(p.p[0] - 0.004, p.p[1] - 0.004, p.p[2] + 0.01);
    g.add(tip);
  }
  g.add(bell, stem);
  return [{ bone: 'chest', obj: g }];
}

export function lanyard(THREE, lm, ctx) {
  const strap = M(THREE, '#e0533c', { roughness: 0.8 });
  const ny = lm.neckY;
  const badge = ctx.front(-0.03, lm.chestY - 0.12);
  const pts = [[0.055, ny + 0.0, 0.05], [0.07, ny + 0.03, -0.04], [0, ny + 0.035, -0.08], [-0.07, ny + 0.03, -0.04], [-0.055, ny + 0.0, 0.05], [badge.p[0], badge.p[1] + 0.04, badge.p[2] + 0.01]].map((p) => V(THREE, p));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.003, 4, false), strap));
  const pts2 = [[0.055, ny + 0.0, 0.05], [badge.p[0], badge.p[1] + 0.04, badge.p[2] + 0.01]].map((p) => V(THREE, p));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 20, 0.003, 4, false), strap));
  const card = new THREE.Group();
  const c = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.002), M(THREE, '#ffffff', { roughness: 0.3, clearcoat: 1 }));
  const photo = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.0005), M(THREE, '#8a6a52'));
  photo.position.set(-0.01, 0.015, 0.0012);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.0005), M(THREE, '#2f8f8a'));
  stripe.position.set(0, -0.033, 0.0012);
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.003, 0.0005), M(THREE, '#333'));
  t1.position.set(0.014, 0.02, 0.0012);
  const t2 = t1.clone(); t2.position.y = 0.012;
  const word = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.0005), M(THREE, '#e0533c'));
  word.position.set(0, -0.012, 0.0012); // "INTERN"
  card.add(c, photo, stripe, t1, t2, word);
  card.position.set(badge.p[0], badge.p[1], badge.p[2] + 0.006);
  orient(THREE, card, badge.n);
  card.name = 'idBadge';
  g.add(card);
  return [{ bone: 'chest', obj: g }];
}

export function penlight(THREE, ctx, x, y) {
  const h = ctx.front(x, y);
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 10), M(THREE, '#e8e8e8', { metalness: 0.6, roughness: 0.3 }));
  const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 10), M(THREE, '#d23b3b', { roughness: 0.3, clearcoat: 1 }));
  p2.position.x = 0.012;
  g.add(p, p2);
  g.position.set(h.p[0], h.p[1] + 0.035, h.p[2] - 0.003);
  return { bone: 'chest', obj: g };
}

export function electrodes(THREE, ctx, spots) {
  const pad = M(THREE, '#f2f2ee', { roughness: 0.7 });
  const nub = M(THREE, '#c9ccd1', { metalness: 1, roughness: 0.3 });
  const wireCols = ['#e23b3b', '#f2d03b', '#3b8de2', '#3bbf5a'];
  return spots.map(([x, y], i) => {
    const h = ctx.front(x, y);
    const g = new THREE.Group();
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.002, 20), pad);
    d.rotation.x = Math.PI / 2;
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.005, 10, 8), nub);
    n.position.z = 0.003;
    const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(THREE, [0, 0, 0.004]), V(THREE, [0.01, -0.02, 0.012]), V(THREE, [0.02, -0.06, 0.008])]), 12, 0.0018, 5, false), M(THREE, wireCols[i % 4], { roughness: 0.4 }));
    g.add(d, n, wire);
    g.position.set(...h.p);
    orient(THREE, g, h.n);
    return { bone: 'chest', obj: g };
  });
}

export function curlers(THREE, lm, ctx, colors = ['#ff8fb8', '#8fd3ff', '#ffe08f']) {
  const H = lm.H, hs = lm.headScale;
  const out = [];
  const g = new THREE.Group();
  g.name = 'curlers';
  let i = 0;
  for (const [az, el] of [[0, 55], [-35, 40], [35, 40], [-70, 20], [70, 20], [0, 25], [-20, 70], [20, 70], [180, 40], [140, 30], [-140, 30], [110, 10], [-110, 10], [180, 10]]) {
    const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
    const dir = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    const h = ctx.hit([H[0] + dir[0] * 0.4, H[1] + dir[1] * 0.4, H[2] + dir[2] * 0.4], dir.map((v) => -v), 0.5);
    if (!h) continue;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * hs, 0.016 * hs, 0.05 * hs, 16, 1, false), M(THREE, colors[i++ % colors.length], { roughness: 0.35, clearcoat: 0.6 }));
    c.position.set(h.p[0] + h.n[0] * 0.01, h.p[1] + h.n[1] * 0.01, h.p[2] + h.n[2] * 0.01);
    // axis tangent to the head, roughly horizontal
    const tan = new THREE.Vector3(h.n[2], 0, -h.n[0]).normalize();
    if (tan.lengthSq() < 0.01) tan.set(1, 0, 0);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
    g.add(c);
  }
  out.push({ bone: 'head', obj: g });
  return out;
}

export function cannula(THREE, lm, side = 'L') {
  const s = side === 'L' ? 1 : -1;
  const w = lm.wristL, d = lm.dirL;
  const g = new THREE.Group();
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.004, 0.03), M(THREE, '#f2efe6', { roughness: 0.9 }));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.02, 10), M(THREE, '#ff9a2e', { roughness: 0.3 }));
  hub.rotation.z = Math.PI / 2;
  hub.position.y = 0.004;
  const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(THREE, [0.01, 0.004, 0]), V(THREE, [0.05, 0.02, 0.0]), V(THREE, [0.08, 0.08, -0.02]), V(THREE, [0.1, 0.25, -0.05])]), 30, 0.0016, 5, false), new THREE.MeshPhysicalMaterial({ color: '#e8f6ff', roughness: 0.1, transparent: true, opacity: 0.6 }));
  g.add(tape, hub, line);
  // back of the hand: palm normal points to the body, so back of hand is opposite
  const pos = [(w[0] + d[0] * 0.05 + Math.cos(Math.PI / 4) * 0.022) * s, w[1] + d[1] * 0.05 + Math.sin(Math.PI / 4) * 0.022, w[2]];
  g.position.set(...pos);
  g.rotation.z = s * (Math.PI / 4);
  return { bone: 'hand_' + side, obj: g };
}

export function sweat(THREE, lm, ctx, n = 6) {
  const H = lm.H, hs = lm.headScale;
  const mat = new THREE.MeshPhysicalMaterial({ color: '#dff3ff', roughness: 0.02, transparent: true, opacity: 0.55, clearcoat: 1 });
  const g = new THREE.Group();
  g.name = 'sweat';
  const spots = [[-0.04, 0.06], [0.03, 0.07], [0.065, 0.03], [-0.07, 0.02], [0.0, 0.075], [-0.02, 0.05], [0.05, 0.055]];
  for (const [x, y] of spots.slice(0, n)) {
    const h = ctx.front(H[0] + x * hs, H[1] + y * hs);
    if (!h) continue;
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.0045 * hs, 10, 8), mat);
    d.scale.set(1, 1.4, 0.6);
    d.position.set(h.p[0], h.p[1], h.p[2] + 0.002);
    g.add(d);
  }
  return [{ bone: 'head', obj: g }];
}

export function teddy(THREE) {
  const fur = M(THREE, '#a0703f', { roughness: 0.95, sheen: 1, sheenColor: '#e8c49a' });
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 16), fur); body.scale.set(1, 1.15, 0.9);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.035, 20, 16), fur); head.position.y = 0.065;
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.013, 12, 10), fur); ear.position.set(sx * 0.026, 0.093, 0); g.add(ear);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.03, 4, 8), fur); arm.position.set(sx * 0.048, 0.01, 0.01); arm.rotation.z = sx * 0.6; g.add(arm);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.025, 4, 8), fur); leg.position.set(sx * 0.025, -0.05, 0.015); leg.rotation.x = 1.2; g.add(leg);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), M(THREE, '#111', { roughness: 0.1 })); eye.position.set(sx * 0.012, 0.072, 0.031); g.add(eye);
  }
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), M(THREE, '#d9b48a', { roughness: 0.9 })); snout.position.set(0, 0.058, 0.03); snout.scale.z = 0.7;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), M(THREE, '#222')); nose.position.set(0, 0.062, 0.04);
  g.add(body, head, snout, nose);
  g.name = 'teddy';
  return g;
}
