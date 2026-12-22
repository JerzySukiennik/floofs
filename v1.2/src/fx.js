// One pooled point cloud for dust, splashes, confetti and sparks.
import * as THREE from '../lib/three.module.min.js';
const N = 420;
export class Particles {
  constructor(scene) {
    const g = new THREE.BufferGeometry(); this.p = new Float32Array(N * 3).fill(-99); this.c = new Float32Array(N * 4); this.s = new Float32Array(N); this.v = new Float32Array(N * 3); this.life = new Float32Array(N); this.max = new Float32Array(N).fill(1); this.g = new Float32Array(N); this.size = new Float32Array(N); this.i = 0;
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('siz', new THREE.BufferAttribute(this.s, 1)); this.geo = g; this.h = { value: 800 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: this.h }, vertexShader: 'attribute vec4 col; attribute float siz; uniform float h; varying vec4 c; void main(){ c = col; vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = siz * h / -q.z; }', fragmentShader: 'varying vec4 c; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(c.rgb * (1.08 - d * .35), c.a * smoothstep(.5, .4, d));\n#include <colorspace_fragment>\n}' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; scene.add(o); this.col = new THREE.Color();
  }
  add(x, y, z, vx, vy, vz, size, life, color, grav = 9) { const i = this.i = (this.i + 1) % N; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.life[i] = this.max[i] = life; this.size[i] = size; this.g[i] = grav; this.col.set(color); this.c.set([this.col.r, this.col.g, this.col.b, 1], i * 4); }
  ring(x, y, z, n, sp, color, size = .3, up = 1.5, life = .6, grav = 3) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, q = sp * (.5 + Math.random() * .6); this.add(x + Math.cos(a) * .4, y + .1, z + Math.sin(a) * .4, Math.cos(a) * q, up * Math.random(), Math.sin(a) * q, size * (.6 + Math.random() * .7), life * (.6 + Math.random() * .6), color, grav); } }
  confetti(x, y, z, n = 70) { const C = [0xff6f61, 0xffd34a, 0x4e93e6, 0x7fd6b0, 0xff8db5, 0xffffff]; for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, q = Math.random() * 6; this.add(x, y, z, Math.cos(a) * q, 6 + Math.random() * 7, Math.sin(a) * q, .16 + Math.random() * .12, 1.6 + Math.random(), C[k % 6], 10); } }
  splash(x, y, z, k) { for (let i = 0; i < 12 + k * 14; i++) { const a = Math.random() * 6.283, q = 1 + Math.random() * 3 * k; this.add(x + Math.cos(a) * .7, y, z + Math.sin(a) * .7, Math.cos(a) * q, (2 + Math.random() * 6) * k, Math.sin(a) * q, .14 + Math.random() * .2, .5 + Math.random() * .5, i % 3 ? 0xe8fbff : 0xa9e6ee, 13); } }
  update(dt) {
    for (let i = 0; i < N; i++) { if (this.life[i] <= 0) { this.s[i] = 0; continue; } this.life[i] -= dt; const j = i * 3, k = Math.max(0, this.life[i] / this.max[i]); this.v[j + 1] -= this.g[i] * dt; this.v[j] *= .985; this.v[j + 2] *= .985; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.s[i] = this.size[i] * (.45 + .55 * k); this.c[i * 4 + 3] = Math.min(1, k * 2.5); }
    for (const a of ['position', 'col', 'siz']) this.geo.attributes[a].needsUpdate = true;
  }
}
