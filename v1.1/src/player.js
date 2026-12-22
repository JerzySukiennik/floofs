// Local player physics: running, puffing, bonking, bouncing, swimming.
import * as THREE from '../lib/three.module.min.js';
import { LINE, ISLAND, WATER, height } from './world.js';

const V = THREE.Vector3, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const G = 24; export const R = .82, girth = (c) => clamp((c.wide || 1) * .8, .62, 1.2);

export class Player {
  constructor(creature, world, fx) {
    this.c = creature; this.w = world; this.fx = fx; this.pos = creature.pos; this.vel = creature.vel; this.yaw = 0; this.anim = ''; this.animT = 0;
    this.ground = false; this.coyote = 0; this.jumpAge = 9; this.air = 1; this.bonkT = 0; this.bonkCd = 0; this.slam = false; this.spin = 0; this.spinV = 0; this.kingT = 0; this.chain = 0; this.apex = 0; this.best = 0; this.swim = false; this.flags = 0; this.ball = false; this.lateY = 0; this.tapped = false;
  }
  spawn(x, z) { this.pos.set(x, height(x, z) + .2, z); this.vel.set(0, 0, 0); }
  emote(a) { this.anim = this.anim === a && (a === 'dance' || a === 'sit' || a === 'sleep') ? '' : a; this.animT = { wave: 2.2, laugh: 2.4, cheer: 2.6, love: 2.4 }[a] || 1e9; }

  update(dt, inp, camYaw, others) {
    const { pos, vel, w } = this, fx = this.fx; let mx = inp.x, mz = inp.z; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
    const s = Math.sin(camYaw), c = Math.cos(camYaw), wx = mx * c + mz * s, wz = -mx * s + mz * c;
    this.jumpAge += dt; if (inp.jumpHit) { this.jumpAge = 0; if (this.lateY > 0) { this.lateY = 0; vel.y = Math.min(29, vel.y * 1.25 + 1.2); fx('perfect'); } } this.lateY -= dt; this.coyote -= dt; this.bonkCd -= dt; this.bonkT -= dt; this.animT -= dt;
    if (this.animT < 0 || (this.anim && (m > .3 || inp.jumpHit) && this.anim !== 'wave')) { this.anim = ''; this.animT = 1e9; }

    // Horizontal
    const max = this.swim ? 4.6 : this.ball ? 6.2 : 7.6, acc = this.swim ? 14 : this.ground ? (this.onIsl ? 26 : 46) : 17;
    if (this.bonkT <= 0) {
      const tx = wx * max, tz = wz * max, k = m > .05 ? acc : this.ground ? (this.onIsl ? 12 : 34) : this.swim ? 7 : this.chain ? 14 : 3, dx = tx - vel.x, dz = tz - vel.z, d = Math.hypot(dx, dz), q = Math.min(d, k * dt); if (d > 1e-4) { vel.x += dx / d * q; vel.z += dz / d * q; }
    }
    if (m > .1) { let dy = Math.atan2(wx, wz) - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.yaw += dy * (1 - Math.exp(-13 * dt)); }

    // Jump, puff, bonk
    if (this.jumpAge < .13 && (this.coyote > 0 || this.swim) && !this.chain) { vel.y = this.swim ? 8.8 : 10.2; this.ground = false; this.coyote = 0; this.jumpAge = 9; this.swim = false; fx('jump'); }
    this.puff = inp.jump && !this.ground && !this.swim && !this.slam && !this.chain && vel.y < 1.5 && this.air > 0; if (this.puff) { if (!this.wasPuff) fx('puff'); this.air -= dt / 2.2; } this.wasPuff = this.puff;
    if (inp.bonkHit && this.bonkCd <= 0 && !this.swim) {
      const sup = w.support(pos.x, pos.z, pos.y, 0).y;
      if (!this.ground && pos.y - sup > 1.9 && !this.chain) { this.slam = true; vel.set(0, -24, 0); this.spinV = 0; this.spin = 0; fx('whoosh'); this.bonkCd = .5; }
      else { this.bonkT = .34; this.bonkCd = .75; vel.x = Math.sin(this.yaw) * 14.5; vel.z = Math.cos(this.yaw) * 14.5; if (this.ground) vel.y = 3.2; this.spin = 0; this.spinV = Math.PI * 2 / .42; fx('whoosh'); this.anim = ''; }
    }
    if (this.spinV) { this.spin += this.spinV * dt; if (this.spin > Math.PI * 2) { this.spin = 0; this.spinV = 0; } }

    // Vertical
    const wasY = pos.y, bed = height(pos.x, pos.z), deep = bed < WATER - .62; const wasSwim = this.swim;
    if (deep && pos.y < WATER - .5 && vel.y < 6) { this.swim = true; vel.y += ((WATER - .72 - pos.y) * 60 - vel.y * 7) * dt; if (!wasSwim) { fx('splash', -this.impactV); this.slam = false; } } else this.swim = this.swim && deep && pos.y < WATER - .35 && vel.y < 6;
    if (!this.swim) vel.y -= G * dt * (this.puff ? .25 : vel.y > 0 && !inp.jump && !this.chain && this.free ? 1.5 : 1); if (this.puff && vel.y < -2.1) vel.y += (-2.1 - vel.y) * Math.min(1, dt * 8);
    vel.y = Math.max(vel.y, -34); this.impactV = vel.y; pos.addScaledVector(vel, dt);

    // Slack line: bounce by timing the jump right at the lowest point
    const ly = LINE.y + height(1, LINE.z), onL = pos.x > LINE.x0 + .3 && pos.x < LINE.x1 - .3 && Math.abs(pos.z - LINE.z) < .8; let bounced = false;
    if (onL && vel.y <= 0 && wasY >= ly - .02 && pos.y <= ly) {
      const hit = this.jumpAge < .2, v = Math.abs(vel.y); vel.y = clamp(v * (hit ? 1.12 : .86) + (hit ? 1.6 : 0), 7.2, 29); pos.y = ly; this.chain++; this.lateY = hit ? 0 : .13; this.jumpAge = 9; this.slam = false; this.ground = false; bounced = true; w.twang(pos.x, 5 + v * .7); this.c.blob.squashV -= 3 + v * .3; this.air = 1; fx(hit ? 'perfect' : 'boing', v);
    }
    if (this.chain) { const stay = Math.abs(wz) > .6 ? 0 : 1; vel.z += ((LINE.z - pos.z) * 22 - vel.z * 6) * dt * stay; // steering sideways steps off the line
      if (m < .1) vel.x += (clamp(pos.x, LINE.x0 + 2, LINE.x1 - 2) - pos.x) * 9 * dt; const h = pos.y - ly; if (h > this.apex) this.apex = h; }

    // Ground and props
    const n = w.collide(pos, R, 1.6, vel, this.bonkT > 0 ? .7 : 0); if (n && n.s > 5) { this.c.hit(_v.set(n.x, 0, n.z), n.s * .7); fx('bump', n.s); if (this.bonkT > 0) this.bonkT = 0; }
    const sup = w.support(pos.x, pos.z, wasY, .28), y = Math.max(sup.y, height(pos.x, pos.z)); this.onIsl = false; const was = this.ground; this.ground = false;
    if (!bounced && pos.y <= y + .02 && vel.y <= .5 && !(this.swim && y < WATER - .62)) {
      const h = sup.hit, im = -vel.y; pos.y = y;
      if (h?.bounce) { vel.y = h.bounce * (inp.jump ? 1.12 : 1); if (h.sv !== undefined) h.sv = -11; this.c.blob.squashV -= 6; this.air = 1; this.slam = false; this.free = false; fx('boing', im); }
      else {
        vel.y = 0; this.ground = true; this.coyote = .1; this.air = 1; this.free = true; if (h?.soft) this.onIsl = true;
        if (!was) { if (this.slam) { this.slam = false; this.c.blob.squashV -= 14; fx('slam'); } else fx('land', im); if (this.chain) { this.best = this.apex; fx('chain', this.apex); this.chain = 0; this.apex = 0; } }
        if (h?.hot) { vel.y = 11; vel.x = (pos.x || .1) * 5; vel.z = (pos.z || .1) * 5; this.ground = false; this.free = false; fx('hot'); }
      }
    } else if (was && vel.y <= 0 && !this.swim && pos.y - y < .35 && this.bonkT <= 0) { pos.y = y; this.ground = true; this.coyote = .1; if (sup.hit?.soft) this.onIsl = true; }
    if (this.swim && this.chain) { this.chain = 0; this.apex = 0; }
    this.kingT = this.onIsl && Math.hypot(pos.x - ISLAND.x, pos.z - ISLAND.z) < ISLAND.r + .4 ? this.kingT + dt : this.onIsl || (!this.ground && !this.swim && this.kingT) ? this.kingT : 0;
    pos.x = clamp(pos.x, -57, 57); pos.z = clamp(pos.z, -74, 53);

    // Other animals are soft obstacles you can also trampoline on
    for (const o of others) {
      const p = o.c.pos, dx = pos.x - p.x, dz = pos.z - p.z, d = Math.hypot(dx, dz) || .01, top = p.y + o.c.height, RR = girth(this.c) + girth(o.c) + .12; if (d > RR || pos.y > top + .1 || pos.y + 1.8 < p.y) continue;
      if (vel.y < -1 && pos.y > p.y + o.c.height * .55 && d < 1.25) { const sl = this.slam; vel.y = inp.jump ? 13.5 : 9.5; this.slam = false; this.ground = false; this.free = false; o.c.blob.squashV -= sl ? 15 : 8; fx('head', o); continue; }
      const nx = dx / d, nz = dz / d, push = (RR - d) * (o.solid ? 1 : .6), vn = vel.x * nx + vel.z * nz; pos.x += nx * push; pos.z += nz * push;
      if (vn < 0) { vel.x -= nx * vn; vel.z -= nz * vn; if (vn < -3.5 && !(o.touch > 0)) { o.touch = .3; this.c.hit(_v.set(nx, 0, nz), Math.min(6, -vn * .5)); o.c.hit(_v.set(-nx, 0, -nz), Math.min(9, -vn * .8)); if (this.bonkT > 0) { this.bonkT = 0; vel.x = nx * 5; vel.z = nz * 5; vel.y = 4; fx('bonk', o, -nx, -nz); } else fx('nudge', o, -nx, -nz); } }
    }
    const q = this.c; q.yaw = this.yaw; q.ground = this.ground; q.anim = this.anim; q.puff = this.puff; q.swim = this.swim; q.spin = this.spin; q.ball = this.ball;
    this.flags = (this.ground ? 1 : 0) | (this.puff ? 2 : 0) | (this.swim ? 4 : 0) | (this.ball ? 8 : 0) | (this.spinV ? 16 : 0);
  }
  knock(x, z, p = 1) { this.vel.x += x * 12 * p; this.vel.z += z * 12 * p; this.vel.y = Math.max(this.vel.y, 5.5 * p); this.ground = false; this.coyote = 0; this.free = false; this.bonkT = Math.max(this.bonkT, .18); this.anim = ''; }
}
const _v = new V();
