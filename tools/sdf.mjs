// Signed-distance-field sculpting + surface-nets meshing.
// Coordinates: metres, Y up, characters face +Z.

const DEG = Math.PI / 180;

export function rotMatrix(rot) {
  // Euler XYZ (degrees) -> 3x3 row-major rotation matrix R. We store the inverse (transpose).
  const [ax, ay, az] = rot.map((v) => v * DEG);
  const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
  // R = Rz * Ry * Rx  (three.js 'XYZ' order applies X first)
  const R = [
    cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz,
    cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz,
    -sy, sx * cy, cx * cy,
  ];
  // inverse = transpose
  return [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
}

// --- primitive distance functions (operate on local coords) ---
function dEll(x, y, z, a, b, c) {
  const k0 = Math.sqrt((x * x) / (a * a) + (y * y) / (b * b) + (z * z) / (c * c));
  const k1 = Math.sqrt((x * x) / (a * a * a * a) + (y * y) / (b * b * b * b) + (z * z) / (c * c * c * c));
  if (k1 < 1e-9) return -Math.min(a, b, c);
  return (k0 * (k0 - 1)) / k1;
}
function dBox(x, y, z, bx, by, bz, r) {
  const qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r, qz = Math.abs(z) - bz + r;
  const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0);
  return Math.sqrt(mx * mx + my * my + mz * mz) + Math.min(Math.max(qx, qy, qz), 0) - r;
}
function dTorus(x, y, z, R, r) {
  const q = Math.sqrt(x * x + z * z) - R;
  return Math.sqrt(q * q + y * y) - r;
}
function dCyl(x, y, z, h, r, rr) {
  // rounded cylinder along local Y, half-height h, radius r, edge round rr
  const dx = Math.sqrt(x * x + z * z) - r + rr, dy = Math.abs(y) - h + rr;
  return Math.min(Math.max(dx, dy), 0) + Math.sqrt(Math.max(dx, 0) ** 2 + Math.max(dy, 0) ** 2) - rr;
}
function dRoundCone(px, py, pz, a, b, r1, r2) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const pax = px - a[0], pay = py - a[1], paz = pz - a[2];
  const y = pax * bax + pay * bay + paz * baz;
  const z = y - l2;
  const qx = pax * l2 - bax * y, qy = pay * l2 - bay * y, qz = paz * l2 - baz * y;
  const x2 = qx * qx + qy * qy + qz * qz;
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

export function smin(a, b, k) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
export function smax(a, b, k) {
  return -smin(-a, -b, k);
}

// Prepare a part: precompute inverse rotation and bounds. Returns {fn(x,y,z), min, max}.
export function compilePart(part) {
  const inf = part.inflate || 0;
  const t = part.t;
  let fn, min, max;
  const c = part.c || [0, 0, 0];
  const M = part.rot ? rotMatrix(part.rot) : null;
  const local = (x, y, z, out) => {
    x -= c[0]; y -= c[1]; z -= c[2];
    if (M) {
      out[0] = M[0] * x + M[1] * y + M[2] * z;
      out[1] = M[3] * x + M[4] * y + M[5] * z;
      out[2] = M[6] * x + M[7] * y + M[8] * z;
    } else { out[0] = x; out[1] = y; out[2] = z; }
  };
  const L = [0, 0, 0];
  let ext; // radius of bounding sphere around c
  if (t === 'ell') {
    const [a, b, cc] = part.r;
    fn = (x, y, z) => (local(x, y, z, L), dEll(L[0], L[1], L[2], a, b, cc));
    ext = Math.max(a, b, cc);
  } else if (t === 'sph') {
    const r = part.r;
    fn = (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
    ext = r;
  } else if (t === 'box') {
    const [bx, by, bz] = part.s; const r = part.round || 0;
    fn = (x, y, z) => (local(x, y, z, L), dBox(L[0], L[1], L[2], bx, by, bz, r));
    ext = Math.hypot(bx, by, bz);
  } else if (t === 'tor') {
    const R = part.R, r = part.r;
    fn = (x, y, z) => (local(x, y, z, L), dTorus(L[0], L[1], L[2], R, r));
    ext = R + r;
  } else if (t === 'cyl') {
    const h = part.h, r = part.r, rr = part.round || 0;
    fn = (x, y, z) => (local(x, y, z, L), dCyl(L[0], L[1], L[2], h, r, rr));
    ext = Math.hypot(h, r);
  } else if (t === 'cone') {
    const a = part.a, b = part.b, r1 = part.r1, r2 = part.r2;
    fn = (x, y, z) => dRoundCone(x, y, z, a, b, r1, r2);
    min = [Math.min(a[0] - r1, b[0] - r2), Math.min(a[1] - r1, b[1] - r2), Math.min(a[2] - r1, b[2] - r2)];
    max = [Math.max(a[0] + r1, b[0] + r2), Math.max(a[1] + r1, b[1] + r2), Math.max(a[2] + r1, b[2] + r2)];
  } else throw new Error('unknown part type ' + t);
  if (!min) { min = [c[0] - ext, c[1] - ext, c[2] - ext]; max = [c[0] + ext, c[1] + ext, c[2] + ext]; }
  // optional per-part clip planes: keep side where dot(p - pt, n) <= 0
  const clips = (part.clip || []).map((cl) => {
    const n = cl.n; const l = Math.hypot(...n); return { n: n.map((v) => v / l), p: cl.p };
  });
  let f2 = fn;
  if (clips.length) {
    f2 = (x, y, z) => {
      let d = fn(x, y, z);
      for (const cl of clips) d = Math.max(d, (x - cl.p[0]) * cl.n[0] + (y - cl.p[1]) * cl.n[1] + (z - cl.p[2]) * cl.n[2]);
      return d;
    };
  }
  const f3 = inf ? (x, y, z) => f2(x, y, z) - inf : f2;
  return { fn: f3, min: min.map((v) => v - inf), max: max.map((v) => v + inf), part };
}

export class Grid {
  constructor(min, max, h) {
    this.h = h;
    this.min = min.slice();
    this.nx = Math.ceil((max[0] - min[0]) / h) + 1;
    this.ny = Math.ceil((max[1] - min[1]) / h) + 1;
    this.nz = Math.ceil((max[2] - min[2]) / h) + 1;
    this.n = this.nx * this.ny * this.nz;
  }
  idx(i, j, k) { return i + this.nx * (j + this.ny * k); }
  newField(fill = 1) { const f = new Float32Array(this.n); f.fill(fill); return f; }
  // trilinear sample
  sample(f, x, y, z) {
    const { h, nx, ny, nz } = this;
    let fx = (x - this.min[0]) / h, fy = (y - this.min[1]) / h, fz = (z - this.min[2]) / h;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= nx - 1 || fy >= ny - 1 || fz >= nz - 1) return 1;
    const i = fx | 0, j = fy | 0, k = fz | 0;
    const u = fx - i, v = fy - j, w = fz - k;
    const nxy = nx * ny;
    const b = i + nx * j + nxy * k;
    const c000 = f[b], c100 = f[b + 1], c010 = f[b + nx], c110 = f[b + nx + 1];
    const c001 = f[b + nxy], c101 = f[b + nxy + 1], c011 = f[b + nxy + nx], c111 = f[b + nxy + nx + 1];
    return (
      (c000 * (1 - u) + c100 * u) * (1 - v) * (1 - w) + (c010 * (1 - u) + c110 * u) * v * (1 - w) +
      (c001 * (1 - u) + c101 * u) * (1 - v) * w + (c011 * (1 - u) + c111 * u) * v * w
    );
  }
  grad(f, x, y, z, out) {
    const e = this.h * 0.5;
    out[0] = this.sample(f, x + e, y, z) - this.sample(f, x - e, y, z);
    out[1] = this.sample(f, x, y + e, z) - this.sample(f, x, y - e, z);
    out[2] = this.sample(f, x, y, z + e) - this.sample(f, x, y, z - e);
    const l = Math.hypot(out[0], out[1], out[2]) || 1;
    out[0] /= l; out[1] /= l; out[2] /= l;
    return out;
  }
}

// Apply a compiled part onto field f with op.
export function applyPart(grid, f, cp, op, k, margin) {
  const { h, nx, ny } = grid;
  const m = margin + k;
  const i0 = Math.max(0, Math.floor((cp.min[0] - m - grid.min[0]) / h));
  const j0 = Math.max(0, Math.floor((cp.min[1] - m - grid.min[1]) / h));
  const k0 = Math.max(0, Math.floor((cp.min[2] - m - grid.min[2]) / h));
  const i1 = Math.min(grid.nx - 1, Math.ceil((cp.max[0] + m - grid.min[0]) / h));
  const j1 = Math.min(grid.ny - 1, Math.ceil((cp.max[1] + m - grid.min[1]) / h));
  const k1 = Math.min(grid.nz - 1, Math.ceil((cp.max[2] + m - grid.min[2]) / h));
  const fn = cp.fn;
  for (let kk = k0; kk <= k1; kk++) {
    const z = grid.min[2] + kk * h;
    for (let j = j0; j <= j1; j++) {
      const y = grid.min[1] + j * h;
      let id = i0 + nx * (j + ny * kk);
      for (let i = i0; i <= i1; i++, id++) {
        const x = grid.min[0] + i * h;
        const d = fn(x, y, z);
        if (op === 'add') f[id] = smin(f[id], d, k);
        else if (op === 'sub') f[id] = smax(f[id], -d, k);
      }
    }
  }
}

// Apply a whole-field function f[id] = g(f[id], x, y, z)
export function mapField(grid, f, g) {
  const { h, nx, ny, nz } = grid;
  let id = 0;
  for (let kk = 0; kk < nz; kk++) {
    const z = grid.min[2] + kk * h;
    for (let j = 0; j < ny; j++) {
      const y = grid.min[1] + j * h;
      for (let i = 0; i < nx; i++, id++) f[id] = g(f[id], grid.min[0] + i * h, y, z);
    }
  }
}

// Naive surface nets with vertex projection. Returns {positions: Float32Array, indices: Uint32Array}
export function surfaceNets(grid, f) {
  const { nx, ny, nz, h } = grid;
  const nxy = nx * ny;
  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const b = i + nx * j + nxy * k;
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const [di, dj, dk] = corners[c];
          const v = f[b + di + nx * dj + nxy * dk];
          cv[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, cnt = 0;
        for (const [a, c] of edges) {
          const va = cv[a], vc = cv[c];
          if ((va < 0) === (vc < 0)) continue;
          const t = va / (va - vc);
          const A = corners[a], C = corners[c];
          sx += A[0] + (C[0] - A[0]) * t;
          sy += A[1] + (C[1] - A[1]) * t;
          sz += A[2] + (C[2] - A[2]) * t;
          cnt++;
        }
        cellVert[b] = pos.length / 3;
        pos.push(grid.min[0] + (i + sx / cnt) * h, grid.min[1] + (j + sy / cnt) * h, grid.min[2] + (k + sz / cnt) * h);
      }
  const idx = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, d, c, a, c, b);
    else idx.push(a, b, c, a, c, d);
  };
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const b = i + nx * j + nxy * k;
        const v0 = f[b];
        const inside0 = v0 < 0;
        // x edge
        if (j > 0 && k > 0 && (f[b + 1] < 0) !== inside0) {
          quad(cellVert[b - nx - nxy], cellVert[b - nxy], cellVert[b], cellVert[b - nx], !inside0);
        }
        // y edge: plane (z, x)
        if (i > 0 && k > 0 && (f[b + nx] < 0) !== inside0) {
          quad(cellVert[b - nxy - 1], cellVert[b - 1], cellVert[b], cellVert[b - nxy], !inside0);
        }
        // z edge: plane (x, y)
        if (i > 0 && j > 0 && (f[b + nxy] < 0) !== inside0) {
          quad(cellVert[b - 1 - nx], cellVert[b - nx], cellVert[b], cellVert[b - 1], !inside0);
        }
      }
  const positions = new Float32Array(pos);
  // project vertices onto the surface
  const g = [0, 0, 0];
  for (let v = 0; v < positions.length; v += 3) {
    for (let it = 0; it < 3; it++) {
      const x = positions[v], y = positions[v + 1], z = positions[v + 2];
      const d = grid.sample(f, x, y, z);
      grid.grad(f, x, y, z, g);
      const s = Math.max(-h, Math.min(h, d));
      positions[v] = x - g[0] * s; positions[v + 1] = y - g[1] * s; positions[v + 2] = z - g[2] * s;
    }
  }
  return { positions, indices: new Uint32Array(idx) };
}
