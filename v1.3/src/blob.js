// Soft body: every skin vertex is a damped spring around its rest position,
// coupled to its neighbours so a poke travels through the body as a wave.
import * as THREE from '../lib/three.module.min.js';
import { furMaterial, shellsOf } from './fur.js';

const V = THREE.Vector3;
const _a = new V(), _b = new V(), _c = new V(), _x = new V(), _y = new V(), _z = new V();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();

const topoCache = new Map();
function topology(detail) {
  if (topoCache.has(detail)) return topoCache.get(detail);
  const src = new THREE.IcosahedronGeometry(1, detail).attributes.position;
  const map = new Map(), dirs = [], index = [];
  for (let i = 0; i < src.count; i++) {
    const x = src.getX(i), y = src.getY(i), z = src.getZ(i);
    const key = Math.round(x * 5e3) + ',' + Math.round(y * 5e3) + ',' + Math.round(z * 5e3);
    let id = map.get(key);
    if (id === undefined) { id = dirs.length / 3; map.set(key, id); dirs.push(x, y, z); }
    index.push(id);
  }
  const n = dirs.length / 3, sets = Array.from({ length: n }, () => new Set());
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i], b = index[i + 1], c = index[i + 2];
    sets[a].add(b).add(c); sets[b].add(a).add(c); sets[c].add(a).add(b);
  }
  const nb = new Int32Array(n * 6), nc = new Uint8Array(n);
  sets.forEach((s, i) => { let k = 0; for (const j of s) if (k < 6) nb[i * 6 + k++] = j; nc[i] = k; });
  const t = { n, dirs: new Float32Array(dirs), index: new THREE.BufferAttribute(new Uint16Array(index), 1), nb, nc };
  topoCache.set(detail, t);
  return t;
}

export class Blob {
  // o: detail, shape(dir, out), color(dir, out), fur(dir), furLen, density, shells
  constructor(o) {
    const t = topology(o.detail ?? 15), n = t.n;
    this.t = t; this.n = n;
    const f3 = () => new Float32Array(n * 3);
    this.rest = f3(); this.d = f3(); this.v = f3(); this.lap = f3(); this.pos = f3();
    this.bulgeW = new Float32Array(n); this.weight = new Float32Array(n);
    this.k = 330; this.kn = 1700; this.damp = 6.5;
    this.squash = 1; this.squashV = 0; this.squashTarget = 1;
    this.inflate = 1; this.inflateV = 0; this.inflateTarget = 1;
    this.bulge = 0; this.bulgeV = 0; this.bulgeTarget = 0;
    this.comb = new V(0, -.35, 0);
    this.uniforms = {
      uLen: { value: .13 }, uDensity: { value: 26 }, uComb: { value: this.comb }, uTint: { value: new THREE.Vector4(1, .25, .15, 0) }, uSkin: { value: null },
    };
    const N = this.paintN = o.paint ?? 128; this.faces = [0, 1, 2, 3, 4, 5].map(() => new THREE.DataTexture(new Uint8Array(N * N * 4), N, N));
    const sk = this.skinTex = new THREE.CubeTexture(this.faces); sk.colorSpace = THREE.SRGBColorSpace; sk.generateMipmaps = true; sk.minFilter = THREE.LinearMipmapLinearFilter; sk.magFilter = THREE.LinearFilter; this.uniforms.uSkin.value = sk;
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.norAttr = new THREE.BufferAttribute(f3(), 3).setUsage(THREE.DynamicDrawUsage);
    this.nor = this.norAttr.array;
    this.furAttr = new THREE.BufferAttribute(new Float32Array(n), 1);
    g.setIndex(t.index);
    g.setAttribute('position', this.posAttr); g.setAttribute('normal', this.norAttr);
    g.setAttribute('aRest', new THREE.BufferAttribute(t.dirs, 3));
    g.setAttribute('aFur', this.furAttr);
    g.setAttribute('aShell', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.boundingSphere = new THREE.Sphere(new V(), 2.6);
    this.index = t.index.array;
    this.furMat = furMaterial(this.uniforms);
    this.mesh = new THREE.Mesh(g, furMaterial(this.uniforms, { skin: true }));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.maxShells = o.shells ?? 22;
    this.shellGeo = shellsOf(g, this.maxShells); this.shells = this.maxShells;
    const sm = new THREE.Mesh(this.shellGeo, this.furMat); sm.receiveShadow = true;
    this.mesh.add(sm); this.shellMesh = sm;
    this.anchors = []; this.rings = [];
    this.build(o);
  }

  // Re-shape and re-colour in place (used live by the creature editor).
  build(o) {
    const { n, t } = this; if (o.paintKey !== this.paintKey) { this.paintKey = o.paintKey; this.paint(o); }
    let minY = 9, maxY = -9;
    for (let i = 0; i < n; i++) {
      _a.fromArray(t.dirs, i * 3);
      this.furAttr.array[i] = o.fur ? o.fur(_a) : 1;
      const w = Math.max(0, _a.z * .75 - _a.y * .45 - .2); this.bulgeW[i] = Math.min(1, w * 1.5);
      o.shape(_a, _b); _b.toArray(this.rest, i * 3);
      minY = Math.min(minY, _b.y); maxY = Math.max(maxY, _b.y);
    }
    for (let i = 0; i < n; i++) this.weight[i] = .15 + .85 * (this.rest[i * 3 + 1] - minY) / (maxY - minY);
    this.minY = minY; this.maxY = maxY;
    this.uniforms.uLen.value = o.furLen ?? .13; this.uniforms.uDensity.value = o.density ?? 26;
    this.furAttr.needsUpdate = true;
    this.pos.set(this.rest); this.d.fill(0); this.v.fill(0);
    this.normals();
  }

  // Fur pattern and clothes go into a cube texture: crisp edges, no seams.
  paint(o) {
    const N = this.paintN, c = new THREE.Color(), d = new V();
    for (let f = 0; f < 6; f++) {
      const D = this.faces[f].image.data;
      for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k += 4) {
        const s = (i + .5) / N * 2 - 1, q = (j + .5) / N * 2 - 1;
        if (f === 0) d.set(1, -q, -s); else if (f === 1) d.set(-1, -q, s); else if (f === 2) d.set(s, 1, q); else if (f === 3) d.set(s, -1, -q); else if (f === 4) d.set(s, -q, 1); else d.set(-s, -q, -1);
        d.normalize(); const cloth = o.color(d, c); c.convertLinearToSRGB();
        D[k] = Math.max(0, Math.min(1, c.r)) * 255; D[k + 1] = Math.max(0, Math.min(1, c.g)) * 255; D[k + 2] = Math.max(0, Math.min(1, c.b)) * 255; D[k + 3] = cloth ? 255 : 0;
      }
    }
    this.skinTex.needsUpdate = true;
  }

  setShells(n) {
    n = Math.max(4, Math.min(this.maxShells, n | 0));
    if (n === this.shells) return;
    this.shells = n;
    const at = this.shellGeo.attributes.aShell;
    for (let i = 0; i < n; i++) at.array[i] = (i + 1) / n;
    at.needsUpdate = true; this.shellGeo.instanceCount = n;
  }

  nearest(dir) {
    let best = 0, bd = -9; const D = this.t.dirs;
    for (let i = 0; i < this.n; i++) {
      const d = D[i * 3] * dir.x + D[i * 3 + 1] * dir.y + D[i * 3 + 2] * dir.z;
      if (d > bd) { bd = d; best = i; }
    }
    return best;
  }

  clearParts() {
    for (const a of this.anchors) this.mesh.remove(a.obj);
    for (const r of this.rings) { this.mesh.remove(r.mesh); r.g.dispose(); }
    this.anchors.length = this.rings.length = 0;
  }

  // Glue an object to the skin: it rides the surface and leans with the normal.
  attach(obj, dir, { lift = 0, follow = .7, normal = null } = {}) {
    const i = this.nearest(_a.set(...dir).normalize());
    const a = { obj, i, lift, follow, n0: normal ? new V(...normal).normalize() : new V().fromArray(this.nor, i * 3), offset: new V(), spin: new THREE.Euler() };
    this.anchors.push(a); this.mesh.add(obj);
    return a;
  }

  // Belt, scarf or strap that hugs the deforming body.
  addRing(plane, offset, width, mat, lift = .1, M = 56) {
    const p = new V(...plane).normalize(), u = new V(0, 1, 0).cross(p);
    if (u.lengthSq() < .01) u.set(1, 0, 0); u.normalize();
    const w = new V().crossVectors(p, u), D = this.t.dirs, s = [];
    const R = Math.sqrt(Math.max(.05, 1 - offset * offset));
    for (let j = 0; j < M; j++) {
      const th = j / M * Math.PI * 2;
      _a.copy(u).multiplyScalar(Math.cos(th) * R).addScaledVector(w, Math.sin(th) * R).addScaledVector(p, offset).normalize();
      const near = [];
      for (let i = 0; i < this.n; i++) {
        const d = 1 - (D[i * 3] * _a.x + D[i * 3 + 1] * _a.y + D[i * 3 + 2] * _a.z);
        if (d < .035) near.push([d, i]);
      }
      near.sort((a, b) => a[0] - b[0]);
      const e = near.slice(0, 5), sum = e.reduce((q, x) => q + 1 / (x[0] + 2e-3), 0);
      s.push(e.map(([d, i]) => [i, 1 / (d + 2e-3) / sum]));
    }
    const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(new Float32Array((M + 1) * 12), 3), idx = [];
    for (let j = 0; j < M; j++) for (let k = 0; k < 4; k++) {
      const a = j * 4 + k, b = j * 4 + (k + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4);
    }
    g.setAttribute('position', pa); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new V(), 3);
    const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true;
    this.mesh.add(mesh);
    this.rings.push({ mesh, p, s, M, width, lift, g, pa });
    return mesh;
  }

  // Poke from a local direction; power in m/s, positive pushes inwards.
  dent(dir, power, radius = .8) {
    this.idle = false;
    const D = this.t.dirs, v = this.v, c0 = Math.cos(radius);
    const l = Math.hypot(dir.x, dir.y, dir.z) || 1, x = dir.x / l, y = dir.y / l, z = dir.z / l;
    for (let i = 0, j = 0; i < this.n; i++, j += 3) {
      const c = D[j] * x + D[j + 1] * y + D[j + 2] * z;
      if (c > c0) {
        const f = (c - c0) / (1 - c0), w = f * f * (3 - 2 * f) * power;
        v[j] -= x * w; v[j + 1] -= y * w; v[j + 2] -= z * w;
      } else if (c > c0 - .5) { // the rim bulges, so it reads as volume pushed aside
        const w = (1 - (c0 - c) / .5) * power * .16;
        v[j] += D[j] * w; v[j + 1] += D[j + 1] * w; v[j + 2] += D[j + 2] * w;
      }
    }
  }

  // The body changed velocity by dv (local space), the flesh lags behind.
  inertia(dv, amt = .5) {
    const v = this.v, W = this.weight, x = dv.x * amt, y = dv.y * amt, z = dv.z * amt;
    if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 2e-3) return; this.idle = false;
    for (let i = 0, j = 0; i < this.n; i++, j += 3) {
      const w = W[i]; v[j] -= x * w; v[j + 1] -= y * w; v[j + 2] -= z * w;
    }
  }

  pop(p) { this.idle = false; const v = this.v, D = this.t.dirs; for (let j = 0; j < v.length; j++) v[j] += D[j] * p; }

  update(dt) {
    // Flesh at rest is skipped; it would only decay into slow denormal numbers. Others get one step.
    const sub = (this.lite ? 1 : 2) + (dt > .02 ? 1 : 0), h = Math.min(dt, .034) / sub; let e = 0;
    const { n, d, v, lap, rest, pos, bulgeW } = this, { nb, nc, dirs } = this.t;
    const { k, kn, damp } = this, dampF = Math.exp(-damp * h), N3 = n * 3;
    for (let s = 0; s < sub; s++) {
      this.squashV += ((this.squashTarget - this.squash) * 260 - this.squashV * 9) * h; this.squash += this.squashV * h;
      this.inflateV += ((this.inflateTarget - this.inflate) * 240 - this.inflateV * 12) * h; this.inflate += this.inflateV * h;
      this.bulgeV += ((this.bulgeTarget - this.bulge) * 280 - this.bulgeV * 11) * h; this.bulge += this.bulgeV * h;
      if (this.idle) continue;
      for (let i = 0, j = 0; i < n; i++, j += 3) {
        let x = 0, y = 0, z = 0; const c = nc[i], b = i * 6;
        for (let q = 0; q < c; q++) { const o = nb[b + q] * 3; x += d[o]; y += d[o + 1]; z += d[o + 2]; }
        lap[j] = x / c - d[j]; lap[j + 1] = y / c - d[j + 1]; lap[j + 2] = z / c - d[j + 2];
      }
      for (let j = 0; j < N3; j++) {
        v[j] = (v[j] + (lap[j] * kn - d[j] * k) * h) * dampF;
        d[j] += v[j] * h + lap[j] * .06; // laplacian term keeps the skin smooth
        if (d[j] > .5) { d[j] = .5; v[j] *= .3; } else if (d[j] < -.5) { d[j] = -.5; v[j] *= .3; }
        const a = v[j] < 0 ? -v[j] : v[j]; if (a > e) e = a;
      }
    }
    if (!this.idle && e < 4e-3) { this.idle = true; d.fill(0); v.fill(0); }
    if (this.squash < .45) { this.squash = .45; this.squashV *= -.2; } else if (this.squash > 1.6) this.squash = 1.6;
    const sy = this.squash * this.inflate, sx = this.inflate / Math.sqrt(this.squash), base = this.minY, bk = this.bulge * .55;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const w = bulgeW[i] * bk;
      pos[j] = rest[j] * sx + d[j] + dirs[j] * w;
      pos[j + 1] = (rest[j + 1] - base) * sy + base + d[j + 1] + dirs[j + 1] * w * .6;
      pos[j + 2] = rest[j + 2] * sx + d[j + 2] + dirs[j + 2] * w;
      if (pos[j + 1] < base - .1) pos[j + 1] = base - .1;
    }
    this.normals();
    this.follow();
  }

  normals() {
    const { pos, nor, index } = this; nor.fill(0);
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      nor[a] += x; nor[a + 1] += y; nor[a + 2] += z; nor[b] += x; nor[b + 1] += y; nor[b + 2] += z; nor[c] += x; nor[c + 1] += y; nor[c + 2] += z;
    }
    for (let j = 0; j < nor.length; j += 3) {
      const l = 1 / (Math.sqrt(nor[j] * nor[j] + nor[j + 1] * nor[j + 1] + nor[j + 2] * nor[j + 2]) || 1);
      nor[j] *= l; nor[j + 1] *= l; nor[j + 2] *= l;
    }
    this.posAttr.needsUpdate = this.norAttr.needsUpdate = true;
  }

  skin(i, p, nrm) { // smoothed point and normal around vertex i
    const { pos, nor } = this, { nb, nc } = this.t;
    p.fromArray(pos, i * 3); nrm.fromArray(nor, i * 3);
    for (let q = 0; q < nc[i]; q++) {
      const o = nb[i * 6 + q] * 3;
      p.x += pos[o]; p.y += pos[o + 1]; p.z += pos[o + 2]; nrm.x += nor[o]; nrm.y += nor[o + 1]; nrm.z += nor[o + 2];
    }
    p.multiplyScalar(1 / (nc[i] + 1)); nrm.normalize();
  }

  follow() {
    for (const a of this.anchors) {
      this.skin(a.i, _a, _b);
      _z.copy(a.n0).lerp(_b, a.follow).normalize();
      _x.set(0, 1, 0).cross(_z); if (_x.lengthSq() < 1e-4) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x);
      _m.makeBasis(_x, _y, _z);
      a.obj.quaternion.setFromRotationMatrix(_m).multiply(_q.setFromEuler(a.spin));
      a.obj.position.copy(_a).addScaledVector(_z, a.lift + a.offset.z).addScaledVector(_x, a.offset.x).addScaledVector(_y, a.offset.y);
    }
    const { pos, nor } = this;
    for (const r of this.rings) {
      const P = r.pa.array;
      for (let j = 0; j <= r.M; j++) {
        _a.set(0, 0, 0); _b.set(0, 0, 0);
        for (const [i, w] of r.s[j % r.M]) {
          const q = i * 3;
          _a.x += pos[q] * w; _a.y += pos[q + 1] * w; _a.z += pos[q + 2] * w; _b.x += nor[q] * w; _b.y += nor[q + 1] * w; _b.z += nor[q + 2] * w;
        }
        _b.normalize(); _c.copy(r.p).addScaledVector(_b, -r.p.dot(_b)).normalize();
        for (let q = 0; q < 4; q++) {
          const w = r.width * (q === 0 ? .5 : q === 1 ? .44 : q === 2 ? -.44 : -.5), l = q === 1 || q === 2 ? r.lift : -.05, o = j * 12 + q * 3;
          P[o] = _a.x + _c.x * w + _b.x * l; P[o + 1] = _a.y + _c.y * w + _b.y * l; P[o + 2] = _a.z + _c.z * w + _b.z * l;
        }
      }
      r.pa.needsUpdate = true; r.g.computeVertexNormals();
    }
  }

  dispose() {
    this.clearParts(); this.mesh.geometry.dispose(); this.shellGeo.dispose(); this.mesh.material.dispose(); this.furMat.dispose(); this.skinTex.dispose();
  }
}
