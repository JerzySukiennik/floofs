// Shared balls. Everybody simulates every ball; whoever touched one last owns it
// and streams corrections to the others.
import * as THREE from '../lib/three.module.min.js';
import { height, WATER, PITCH } from './world.js';

const V = THREE.Vector3, _q = new THREE.Quaternion(), _a = new V(), _n = new V();
const HOME = [[PITCH.x, PITCH.z, .52], [6, 11, .5], [-8, -19, .62], [9, -26, .7], [-3, -28, .6], [-30, 9, .55], [16, 24, .5]];
const PAINT = [0xffffff, 0xf0574c, 0xffcb3f, 0x5b63e8, 0xff8fb8, 0xa98cf2, 0xff8a3c];

export class Balls {
  constructor(scene, world, net, fx) {
    this.w = world; this.net = net; this.fx = fx;
    this.list = HOME.map(([x, z, r], i) => { const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 24), new THREE.MeshStandardMaterial({ color: PAINT[i], roughness: .28, envMapIntensity: .8 })); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return { i, r, mesh, pos: new V(x, height(x, z) + r, z), vel: new V(), owner: '', seq: 0, held: false, sent: 0, still: 9, sq: 0 }; });
  }
  recv(i, s) {
    const b = this.list[i]; if (!b) return; const [o, q, h, k] = s.split('|'), a = (k || '').split(',').map(Number); if (a.length < 6 || a.some((v) => !Number.isFinite(v)) || o === this.net.id) return;
    if (+q < b.seq || (+q === b.seq && o < b.owner)) return; b.owner = o; b.seq = +q; b.held = h === '1'; _a.set(a[0], a[1], a[2]).sub(b.pos); b.pos.addScaledVector(_a, _a.length() > 3 ? 1 : .4); b.vel.set(a[3], a[4], a[5]); if (this.mine === b) { this.mine = null; this.fx('lost'); }
  }
  take(b) { if (b.owner !== this.net.id) { b.owner = this.net.id; b.seq++; } b.sent = 0; }
  send(b, now) { b.sent = now; const r = (v) => Math.round(v * 100) / 100; this.net.ball(b.i, `${b.owner}|${b.seq}|${b.held ? 1 : 0}|${[b.pos.x, b.pos.y, b.pos.z, b.vel.x, b.vel.y, b.vel.z].map(r).join()}`); }

  gobble(p) { // swallow the nearest ball, or spit out the one inside
    if (this.mine) { const b = this.mine; this.mine = null; b.held = false; const s = Math.sin(p.yaw), c = Math.cos(p.yaw); b.pos.set(p.pos.x + s * 1.35, p.pos.y + 1, p.pos.z + c * 1.35); b.vel.set(s * 17 + p.vel.x * .5, 5.5 + p.vel.y * .4, c * 17 + p.vel.z * .5); this.take(b); this.send(b, performance.now()); this.fx('spit'); return; }
    let best = null, bd = 2.6; for (const b of this.list) if (!b.held) { const d = b.pos.distanceTo(_a.set(p.pos.x + Math.sin(p.yaw) * .7, p.pos.y + .7, p.pos.z + Math.cos(p.yaw) * .7)); if (d < bd) { bd = d; best = b; } }
    if (best) { this.take(best); best.held = true; this.mine = best; this.send(best, performance.now()); this.fx('gulp'); } else this.fx('nothing');
  }
  blast(x, z, r, pow) { for (const b of this.list) { const dx = b.pos.x - x, dz = b.pos.z - z, d = Math.hypot(dx, dz); if (!b.held && d < r) { this.take(b); const k = (1 - d / r) * pow; b.vel.x += dx / (d || 1) * k; b.vel.z += dz / (d || 1) * k; b.vel.y += k * .8; } } }

  update(dt, p, holders, now) {
    const host = this.net.isHost();
    for (const b of this.list) {
      const alive = b.owner === this.net.id || this.net.peers.get(b.owner)?.in, own = b.owner === this.net.id || (!alive && host);
      if (!alive && b.held) { b.held = false; b.pos.y += 1; } b.mesh.visible = !b.held; if (b.held) { const h = b.owner === this.net.id ? p.pos : holders.get(b.owner); if (h) b.pos.set(h.x, h.y + 1, h.z); if (b.owner === this.net.id && now - b.sent > 900) this.send(b, now); continue; }
      const { pos, vel, r } = b; vel.y -= 20 * dt; const wet = pos.y - r < WATER && height(pos.x, pos.z) < WATER - r * .8; if (wet) { vel.y += Math.min(1, (WATER - pos.y + r) / (2 * r)) * 48 * dt; vel.multiplyScalar(Math.exp(-1.6 * dt)); }
      pos.addScaledVector(vel, dt); _n.set(pos.x, pos.y - r, pos.z); const hit = this.w.collide(_n, r, r * 2, vel, .72); pos.x = _n.x; pos.z = _n.z; if (hit && hit.s > 2 && !hit.o.net) this.fx('ballhit', b, hit.s); if (hit?.o.net) vel.multiplyScalar(.35);
      const sup = this.w.support(pos.x, pos.z, pos.y - r, 0);
      if (pos.y - r < sup.y) {
        const im = -vel.y; pos.y = sup.y + r; if (sup.hit?.bounce) { vel.y = sup.hit.bounce * .85; if (sup.hit.sv !== undefined) sup.hit.sv = -7; } else if (vel.y < 0) vel.y = im > 1.2 ? im * .66 : 0; if (im > 3) this.fx('ballhit', b, im);
        const e = .4, sx = height(pos.x - e, pos.z) - height(pos.x + e, pos.z), sz = height(pos.x, pos.z - e) - height(pos.x, pos.z + e); if (!sup.hit) { vel.x += sx * 9 * dt; vel.z += sz * 9 * dt; } const f = Math.exp(-.75 * dt); vel.x *= f; vel.z *= f;
      }
      if (Math.abs(pos.x) > 57) { vel.x *= -.7; pos.x = Math.sign(pos.x) * 57; } if (pos.z > 53 || pos.z < -74) { vel.z *= -.7; pos.z = pos.z > 0 ? 53 : -74; }
      // Kick by the local player
      _a.set(pos.x - p.pos.x, pos.y - (p.pos.y + .95), pos.z - p.pos.z); const d = _a.length(), R = r + .92; if (d < R && d > .01) { _a.divideScalar(d); pos.addScaledVector(_a, R - d); const rel = (p.vel.x - vel.x) * _a.x + (p.vel.y - vel.y) * _a.y + (p.vel.z - vel.z) * _a.z; if (rel > .2) { const k = p.bonkT > 0 ? 1.75 : 1.28; this.take(b); vel.addScaledVector(_a, rel * k); vel.y += Math.min(6, rel * (p.bonkT > 0 ? .42 : .2)); if (rel > 2.5) { this.fx('kick', b, rel); p.c.hit(_a.clone().negate(), Math.min(5, rel * .3)); } } }
      const sp = vel.length(); if (sp > 30) vel.multiplyScalar(30 / sp); b.still = sp < .12 ? b.still + dt : 0; if (sp > .05) { _a.set(vel.z, 0, -vel.x); const l = _a.length(); if (l > .01) b.mesh.quaternion.premultiply(_q.setFromAxisAngle(_a.divideScalar(l), l * dt / r)); } b.mesh.position.copy(pos);
      if (own) {
        if (b.owner !== this.net.id) { b.owner = this.net.id; b.seq++; }
        if (b.i === 0 && !b.goal) { const lx = pos.x - PITCH.x; if (Math.abs(lx) > PITCH.hx + .15 && Math.abs(lx) < PITCH.hx + 1.7 && Math.abs(pos.z - PITCH.z) < PITCH.goalW && pos.y < PITCH.goalH + .3) { b.goal = 1.7; this.fx('goal', lx < 0 ? 'b' : 'a'); } }
        if (b.goal > 0) { b.goal -= dt; if (b.goal <= 0) { b.goal = 0; pos.set(PITCH.x, 5, PITCH.z); vel.set(0, 0, 0); this.send(b, now); } }
        // Everyone simulates the same physics, so only fast balls need frequent corrections.
        if (now - b.sent > (sp > 1.6 ? 140 : b.still < .4 ? 1800 : 8000)) this.send(b, now);
      }
    }
  }
}
