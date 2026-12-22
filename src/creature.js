// A Gzowo animal: one plump soft body, short dense fur, bead eyes, stub paws.
// The same class drives the local player, remote players and residents; it only
// needs pos / vel / yaw / flags and works out all secondary motion by itself.
import * as THREE from '../lib/three.module.min.js';
import { Blob } from './blob.js';
import { fuzzy } from './fur.js';
import { SPECIES, PALETTE } from './look.js';
import { hatFor, hairFor, beardFor, neckFor, faceFor, bodyFor, suitFor, shoeFor } from './wear.js';

const V = THREE.Vector3;
const _v = new V(), _w = new V(), _u = new V(), UP = new V(0, 1, 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const ang = (d, x, y, z) => { const l = Math.hypot(x, y, z); return Math.acos(clamp((d.x * x + d.y * y + d.z * z) / l, -1, 1)); };
const oval = (d, x, y, z, rx, ry) => Math.hypot((d.x - x) / rx, (d.y - y) / ry) + (d.z * z < 0 ? 9 : 0);

const mixS = (v, lo, mid, hi) => v < 10 ? lo + (mid - lo) * v / 10 : mid + (hi - mid) * (v - 10) / 10; // slider 0..20
const noise = (d) => Math.sin(d.x * 4.1 + 1.3) * Math.sin(d.y * 3.7 + .4) * Math.sin(d.z * 4.3 + 2.1) + .45 * Math.sin(d.x * 7 + d.y * 6) * Math.sin(d.z * 8 + 1);
const DOTS = (() => { const l = []; for (let i = 0; i < 64; i++) { const y = 1 - (i + .5) / 32, r = Math.sqrt(1 - y * y), a = i * 2.39996; l.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return l; })();
const dotD = (d) => { let m = -1, k = 0; for (let i = 0; i < 64; i++) { const q = DOTS[i], c = d.x * q[0] + d.y * q[1] + d.z * q[2]; if (c > m) { m = c; k = i; } } return [Math.acos(Math.min(1, m)), k]; };
const K0 = new THREE.Color(0x2c2632);
const PATTERNS = [null,
  (d, c, A) => c.copy(A),
  (d, c, A, B) => c.copy(A).lerp(B, ss(1.05, .95, oval(d, 0, -.25, 1, .6, .62))),
  (d, c, A, B) => c.copy(A).lerp(B, ss(.05, .2, Math.sin(d.y * 13 + Math.sin(d.x * 5 + 1) * 1.1 + Math.abs(d.x) * 3) - .25 - .6 * ss(.7, .95, d.z))),
  (d, c, A, B) => c.copy(A).lerp(B, ss(.09, .13, noise(d))),
  (d, c, A, B, C) => c.copy(A).lerp(K0, dotD(d)[0] < .115 && d.z < .72 ? 1 : 0),
  (d, c, A, B) => c.copy(A).lerp(B, ss(.55, -.7, d.y)),
  (d, c) => c.setHSL((((d.y + 1) * .46) % 1 + 1) % 1, .9, .53),
  (d, c) => { const f = Math.hypot(d.x / .72, (d.y + .02) / .7); if (d.z > 0 && f < 1) { c.set(f > .93 ? 0xf6ffd9 : 0xff6470); const t = Math.atan2(d.y + .02, d.x); for (const [r, n] of [[.42, 7], [.7, 12]]) { const u = t * n / 6.2832, w = (u - Math.round(u)) * 6.2832 / n * r, q = f - r; if (w * w / .0009 + q * q / .0036 < 1) c.copy(K0); } } else c.set(Math.sin(Math.atan2(d.x, d.z) * 9 + Math.sin(d.y * 9) * .7) > .2 ? 0x2f7d43 : 0x66bf58); },
  (d, c, A) => { const [a, k] = dotD(d), w = .13 + (k % 3) * .02; c.copy(A); if (a < w * .55) c.multiplyScalar(.72); else if (a < w && Math.sin(Math.atan2(d.y, d.x + d.z) * 3 + k) > -.55) c.copy(K0); },
];

// Body volumes. plump: a ball that sags a little; dome: round top, straight sides, flat bottom.
const plump = (w, h, sag = .1, z = .96) => (d, o) => {
  const k = w * (1 + sag * (-d.y * .8 + .1)), y = d.y < -.55 ? -.55 + (d.y + .55) * .72 : d.y;
  o.set(d.x * k, y * h, d.z * k * z);
};
const dome = (w, h, p = 4, z = .96) => (d, o) => {
  const t = Math.max(0, -d.y), r = Math.sqrt(Math.max(1e-6, 1 - t * t)), k = w * (t > 0 ? Math.pow(Math.max(0, 1 - Math.pow(t, p)), 1 / p) / r : 1);
  o.set(d.x * k, d.y * h * (t > 0 ? .8 : 1), d.z * k * z);
};

// Every animal is one shape, one or two flat colours and a single signature feature.
const solid = (d, c, A) => c.copy(A);
const SPEC = {
  bobr: { shape: plump(1, .98, .14), eye: [.155, .47, .098], nose: [.31, .1, .07, .075, 0x3a2622], mouth: [.2, .085], teeth: 1, paws: 'C', feet: 'C', paint: solid },
  borsuk: {
    shape: plump(1.05, .94, .1), eye: [.15, .43, .095], nose: [.27, .085, .062, .07, 0x2d2730], mouth: [.13, .07], paws: 'C', feet: 'C',
    paint(d, c, A, B, C) { const x = Math.abs(d.x); c.copy(B).lerp(A, ss(.1, .07, d.y)).lerp(C, ss(.235, .265, x) * ss(.52, .49, x) * ss(.07, .1, d.y) * ss(-.5, -.46, d.z)); },
  },
  lis: {
    shape: plump(.98, .97, .1), eye: [.16, .43, .098], nose: [.27, .08, .06, .075, 0x3a2529], mouth: [.13, .055], paws: 'C', feet: 'C',
    paint(d, c, A, B) { c.copy(A).lerp(B, ss(1.02, .98, oval(d, 0, -.36, 1, .74, .56))); },
  },
  zajac: { shape: dome(.8, 1.16, 3.4), eye: [.15, .5, .1], nose: [.35, .078, .058, .07, 0xff8d9c], mouth: [.25, .055], paws: 'A', feet: 'A', paint: solid },
  kret: { shape: dome(.96, .98, 3), eye: [.15, .55, .066], nose: [.32, .16, .135, .19, 0xff9fae], mouth: [.1, .07], paws: 'C', feet: 'C', bigPaws: 1, paint: solid },
  dzik: { shape: plump(1.14, .9, .06, 1.02), eye: [.17, .5, .092], snout: 1, mouth: [.02, .09], paws: 'D', feet: 'D', paint: solid },
  zaba: { shape: plump(1.16, .8, .1, .98), eye: [.4, .93, .125], bumps: 1, mouth: [.3, .34], paws: 'A', feet: 'A', frog: 1, short: .6, paint: solid },
  jez: {
    shape: dome(1.02, 1, 3), eye: [.15, .36, .098], nose: [.2, .08, .066, .1, 0x33262a], mouth: [.07, .06], paws: 'B', feet: 'B',
    paint(d, c, A, B) { c.copy(A).lerp(B, ss(.86, .82, ang(d, 0, .02, 1))); },
    fur: (d) => .8 + 3 * ss(.86, 1, ang(d, 0, .02, 1)) * ss(-.95, -.5, d.y), den: 26,
  },
};

const MAT = {}, mat = (key, make) => MAT[key] || (MAT[key] = make());
const gloss = (c, r) => mat('g' + c + r, () => new THREE.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: 1 }));
const matte = (c) => mat('m' + c, () => new THREE.MeshLambertMaterial({ color: c }));
const basic = (c) => mat('b' + c, () => new THREE.MeshBasicMaterial({ color: c }));
const GEO = {}, geo = (key, make) => GEO[key] || (GEO[key] = make());
const ball = (r, sx = 1, sy = 1, sz = 1, seg = 20) => geo(['e', r, sx, sy, sz, seg].join(), () => new THREE.SphereGeometry(r, seg, Math.round(seg * .7)).scale(sx, sy, sz));
const part = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };

function makeEye(kind, r, s, lidC) {
  const g = new THREE.Group(), open = new THREE.Group(), R = +r.toFixed(3), white = basic(0xffffff), googly = kind === 1 || kind === 2;
  if (googly) {
    open.add(part(ball(1, 1, 1, .8, 26), gloss(0xfffdf6, .2))); const p = new THREE.Group(); p.add(part(ball(.5, 1, 1, .4, 20), gloss(0x140d12, .06)), part(ball(.13, 1, 1, .5, 10), white, .16, .2, .17)); g.userData.pupil = p; g.userData.off = kind === 1 ? [-s * .42, -.06] : s > 0 ? [.36, .34] : [-.3, -.4]; open.add(p); open.scale.setScalar(R * 1.25);
  } else if (kind === 7) { open.add(part(geo('eyeh', () => { const h = new THREE.Shape(); h.moveTo(0, -.95); h.bezierCurveTo(-1.6, .2, -.95, 1.2, 0, .5); h.bezierCurveTo(.95, 1.2, 1.6, .2, 0, -.95); return new THREE.ExtrudeGeometry(h, { depth: .3, bevelSize: .15, bevelThickness: .18, bevelSegments: 4, curveSegments: 14 }); }), gloss(0xff3f63, .15)), part(ball(.17, 1, 1, .4, 10), white, -.45, .42, .5)); open.scale.setScalar(R * 1.15); }
  else { open.add(part(ball(1, 1, 1.04, .84, 28), gloss(0x140d12, .08)), part(ball(.2, 1, 1, .5, 12), white, .3, .42, .7)); open.scale.setScalar(R); }
  if (kind === 4 || kind === 5) { const l = part(geo('lid', () => new THREE.SphereGeometry(1.13, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.08, .86)), matte(lidC)); l.rotation.set(kind === 4 ? .22 : .1, 0, kind === 5 ? s * .52 : -s * .06); l.position.y = kind === 4 ? .08 : .22; open.add(l); }
  if (kind === 6) for (let i = 0; i < 3; i++) { const l = part(geo('lash', () => new THREE.CapsuleGeometry(.07, .5, 4, 8).translate(0, 1.22, 0)), matte(0x241a22), 0, 0, .28); l.rotation.z = -s * (.42 + i * .36); open.add(l); }
  const arc = (up) => part(geo('arc' + up, () => { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 5 - 1; p.push(new V(t * 1.05, (up ? 1 : -1) * (1 - t * t) * .62, 0)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 14, .19, 7); }), matte(0x2a1c22), 0, 0, R * .55);
  const happy = arc(true), shut = arc(false); happy.scale.setScalar(R); shut.scale.setScalar(R); happy.visible = shut.visible = false; g.add(open, happy, shut); Object.assign(g.userData, { open, happy, shut, R: open.scale.x });
  return g;
}

function makeMouth(w, frog, kind) {
  if (kind === 3) w = .34; if (kind === 6) w = .3; if (kind === 5) w = Math.max(w, .16);
  const g = new THREE.Group(), grin = frog || kind === 3 || kind === 5 || kind === 6 || kind === 2, W2 = +w.toFixed(3);
  if (kind === 2) w = Math.max(w, .15);
  const line = part(geo('ml' + W2 + (grin ? 'g' : ''), () => { const p = []; for (let i = 0; i <= 28; i++) { const t = i / 14 - 1; p.push(grin ? new V(t * w, t * t * w * (frog ? .18 : .42), -t * t * w * .16) : new V(t * w, -Math.abs(Math.sin(t * Math.PI)) * w * .5, 0)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 84, grin ? .016 : .011, 6); }), matte(0x4a2a2c));
  const hole = part(ball(1, 1, 1, 1, 24), matte(0x5e2030)), tongue = part(ball(1, 1, 1, 1, 18), matte(0xff8c95)); hole.castShadow = tongue.castShadow = line.castShadow = false; g.add(line, hole, tongue);
  const tt = [], ivory = gloss(0xfffaf0, .3), tooth = (x, y, tw, th, m = ivory) => { const t = part(geo('tooth' + tw + '|' + th, () => { const b = new THREE.BoxGeometry(tw, th, .045, 4, 4, 1), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const e = Math.abs(p.getX(i)) / tw * 2, low = p.getY(i) < 0 ? 1 : 0; p.setY(i, p.getY(i) * (1 - low * .22 * e * e)); } b.computeVertexNormals(); return b; }), m, x, y, .022); t.userData.y = y; g.add(t); tt.push(t); };
  const cy = (x) => grin ? (x / w) ** 2 * w * (frog ? .18 : .42) : 0;
  if (kind === 8) { tooth(-.05, -.05, .094, .16); tooth(.05, -.05, .094, .16); } // the beaver's own teeth
  if (kind === 1) { tooth(-.062, -.1, .118, .21); tooth(.062, -.1, .118, .21); }
  if (kind === 2) for (const s of [-1, 1]) { const f = part(geo('fang', () => new THREE.ConeGeometry(.032, .13, 10).rotateX(Math.PI)), ivory, s * .085, cy(.085) - .06, .02); f.userData.y = f.position.y; g.add(f); tt.push(f); }
  if (kind === 3) for (let i = -3; i <= 3; i++) tooth(i * .076, cy(i * .076) - .035, .07, .085);
  if (kind === 5) for (let i = -1; i <= 1; i++) tooth(i * .075, cy(i * .075) - .035, .068, .08, i === 1 ? gloss(0xffc22e, .18) : ivory);
  if (kind === 6) { const gum = part(geo('gum', () => new THREE.CapsuleGeometry(.1, .4, 6, 18).rotateZ(Math.PI / 2).scale(1, 1.25, .35)), gloss(0xff7f8f, .3), 0, -.05, 0); g.add(gum); for (let j = 0; j < 2; j++) for (let i = -3; i <= 3; i++) tooth(i * .071, -.008 - j * .088, .066, .08); line.visible = false; }
  if (kind === 4) { const t = part(geo('lick', () => { const q = new THREE.SphereGeometry(1, 20, 16).scale(.105, .23, .035).translate(0, -.16, 0), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (Math.abs(p.getX(i)) < .02 ? -.008 : 0) + p.getY(i) * p.getY(i) * .5); q.computeVertexNormals(); return q; }), gloss(0xff7389, .35), 0, -.01, .02); g.add(t); g.userData.lick = t; }
  if (kind === 7) { const c = new THREE.Group(); c.add(part(ball(.13, 1.25, .85, .35), gloss(0x74c7f2, .3)), part(geo('pring', () => new THREE.TorusGeometry(.075, .02, 8, 24)), gloss(0xffd34a, .3), 0, -.03, .08), part(ball(.05, 1, 1, .7), gloss(0xffd34a, .3), 0, .02, .05)); c.position.set(0, -.02, .07); g.add(c); g.userData.pacifier = c; }
  Object.assign(g.userData, { w, line, hole, tongue, tt, kind });
  return g;
}

export class Creature {
  constructor(look, { detail = 18, shells = 22, paint = 128 } = {}) {
    this.root = new THREE.Group(); this.pivot = new THREE.Group(); this.root.add(this.pivot);
    this.pos = new V(); this.vel = new V(); this.pv = new V(); this.yaw = 0;
    this.ground = true; this.anim = ''; this.puff = false; this.swim = false; this.spin = 0; this.ball = false;
    this.t = Math.random() * 10; this.phase = 0; this.blink = 2; this.talk = 0; this.gape = 0; this.open = 0;
    this.lookAt = null; this.lx = 0; this.ly = 0; this.wander = [0, 0, 0];
    this.beat = () => this.t * 1.9; this.onStep = null; this.lean = new THREE.Vector2(); this.sit = 0;
    this.paw = [0, 1].map(() => ({ r: .4, s: 0, vr: 0, vs: 0 })); this.feet = [new V(), new V()];
    this.detail = detail; this.shells = shells; this.paintN = paint;
    this.setLook(look);
  }

  setLook(look) {
    const key = JSON.stringify(look); if (key === this.lookKey) return; this.lookKey = key; const L = this.look = { ...look };
    const sp = SPECIES[L.species], S = SPEC[sp.id], id = sp.id, col = (v, d) => new THREE.Color(v ? PALETTE[v - 1] : d);
    const A = col(L.colA, sp.tones[0][0]), B = col(L.colB, sp.tones[0][1]), C = col(L.colC, sp.tones[0][2]), D = A.clone().multiplyScalar(.62), tones = { A, B, C, D }, hex = (k) => '#' + tones[k].getHexString();
    const cloth = () => L.wearC ? PALETTE[L.wearC - 1] : null, hair = '#' + col(L.hairC, 0x6b4029).getHexString(), one = L.eyes === 3, bumps = S.bumps && !one; this.S = S;
    // Figure
    const fat = mixS(L.fat, .7, 1, 1.4), tall = mixS(L.tall, .66, 1, 1.5), butt = mixS(L.butt, -.35, 0, 1), belly = mixS(L.belly, -.3, 0, 1), top = mixS(L.top, -.42, 0, .5), LEG = this.LEG = mixS(L.legs, .1, .24, 1.3), pawK = mixS(L.paws, .5, 1, 2.3), footK = mixS(L.feet, .6, 1, 2.1);
    const lum = (c) => c.r * .3 + c.g * .59 + c.b * .11, same = Math.abs(lum(A) - lum(B)) < .2, B2 = L.pat && same && !L.colB ? (lum(A) > .22 ? K0 : new THREE.Color(0xfff3df)) : B;
    const suit = suitFor(L.suit, cloth()), pat = PATTERNS[L.pat] || S.paint;
    const shape = (d, o) => {
      S.shape(d, o); const back = ss(.25, .95, -d.z * .86 - d.y * .42), front = ss(.2, 1, d.z * .82 - d.y * .42), k = 1 + top * ss(-.35, .85, d.y) - top * .3 * ss(.1, -.9, d.y);
      o.x *= k; o.z *= k; const cleft = ss(.0, .3, Math.abs(d.x)); if (butt > 0) { o.z -= butt * .62 * back * (.35 + .65 * cleft); o.x += Math.sign(d.x) * butt * .3 * back * cleft; o.y += butt * .1 * back; } else o.z -= butt * .5 * back;
      o.z += belly * .6 * front; if (belly > 0) o.y -= belly * .12 * front; o.x *= fat; o.z *= fat; o.y *= tall; if (suit && suit.cover(d)) o.addScaledVector(d, .025);
    };
    // Face layout
    let [ex, ey, er] = S.eye; const eS = mixS(L.eyeS, .4, 1, 2.3), eX = mixS(L.eyeX, .5, 1, 2.1), eY = mixS(L.eyeY, -.3, 0, .34); if (one) { ex = 0; if (S.bumps) { ey = .4; er = .1; } er *= 1.75; } er = Math.min(er * eS, bumps ? .3 : .36);
    if (!one) ex = Math.max(ex * (bumps ? 1 + (eX - 1) * .5 : eX), er * .98); ey += bumps ? eY * .3 : eY; const nk = L.nose, nS = mixS(L.noseS, .45, 1, 2.4), ownNose = S.nose || (S.snout && [.16]), ny = (ownNose ? ownNose[0] : .27) - (one ? Math.max(0, er - .13) * .7 : 0) + (S.nose || S.snout ? 0 : -.02), hasNose = nk ? nk !== 1 : !!ownNose; let my = S.mouth[0]; if (hasNose && nS > 1) my -= (nS - 1) * .06; if (nk && nk !== 1 && !S.frog) my = Math.min(my, ny - .16); if ([1, 2, 3, 5, 6].includes(L.mouth)) my -= .07;
    const near = [[ex, ey, 1, er * 1.45], [-ex, ey, 1, er * 1.45], [0, my, 1, .12 + (L.mouth === 3 || L.mouth === 6 ? .14 : 0)]]; if (bumps) near.splice(0, 2); if (hasNose) near.push([0, ny, 1, (S.snout && !nk ? .26 : .14) * Math.max(.7, nS)]);
    const furK = mixS(L.fur, .12, 1, 3.6), len = .078 * (L.fur > 10 ? 1 + (L.fur - 10) * .075 : S.short || 1) * furK, dens = (S.den || 42) * mixS(L.fur, 1.2, 1, .58);
    const fur = (d) => { let f = S.fur ? (L.fur > 14 ? 1 + (S.fur(d) - 1) * .4 : S.fur(d)) : 1; for (const [x, y, z, r] of near) f *= .35 + .65 * ss(r * .7, r * 1.7, ang(d, x, y, z)); if (hLen) { const h = hairy(d); f += (hLen * (.5 + .5 * f) - f) * h; } if (suit && suit.cover(d)) f = 0; return f; };
    // Hair that hugs the head is painted on the skin and simply grows longer there
    const HT = L.hair, hc = new THREE.Color(hair), hl = (ey + er * 1.15) / Math.hypot(1, ey + er) + .05, back = [0, 0, .3, -.12, 0, .05, 0, -.45, .2, .2][HT], hLen = [0, 0, 1.2, 1.9, 0, .8, 2.4, 1.9, .9, .7][HT] * .1 / len;
    const hairy = (d) => !hLen ? 0 : HT === 6 ? ss(.08, .13, d.y) * ss(.66, .6, d.y) * ss(.42, .34, d.z) : ss(0, .035, d.y - (back + (Math.max(hl, .3) - back) * ss(HT === 7 ? .1 : -.1, .6, d.z))) * (HT === 5 && Math.abs(d.x) < .03 ? 0 : 1);
    const spec = {
      detail: this.detail, shells: this.shells, paint: this.paintN, fur, furLen: len, density: dens, shape, paintKey: [L.species, L.colA, L.colB, L.colC, L.pat, L.suit, L.suit ? L.wearC : 0, HT && [HT, L.hairC, L.eyes, L.eyeS, L.eyeY]].join(),
      color: (d, c) => { if (suit && suit.cover(d)) { suit.paint(d, c); return 1; } pat(d, c, A, B2, C, D); if (hLen) c.lerp(hc, hairy(d)); return 0; },
    };
    if (!this.blob) { this.blob = new Blob(spec); this.pivot.add(this.blob.mesh); } else { this.blob.clearParts(); this.blob.build(spec); }
    this.blob.comb.y = -.35 - Math.max(0, furK - 1) * .75;
    const b = this.blob, H = b.maxY - b.minY;
    this.H = H; this.C = LEG + H / 2; this.height = LEG + H; this.pivot.position.y = this.C; this.bodyY = LEG - b.minY - this.C; b.mesh.position.y = this.bodyY;
    let R = .2, Wm = 0; for (let i = 0; i < b.n; i++) { const x = Math.abs(b.rest[i * 3]), y = b.rest[i * 3 + 1]; Wm = Math.max(Wm, x); if (Math.abs(y - (b.maxY - .14)) < .06) R = Math.max(R, x); } R = Math.min(R, .8); this.wide = Wm;
    const waist = (y) => { const f = (x, z) => { const i = b.nearest(_v.set(x, y, z).normalize()) * 3; return Math.max(Math.abs(b.rest[i]), Math.abs(b.rest[i + 2])); }; return { x: f(1, 0), z: Math.max(f(0, 1), f(0, -1)) }; };

    // Ears and tail, each on a spring so they flop
    this.wob = []; this.flaps = [];
    const hang = (obj, dir, base, soft, o = {}) => { const a = b.attach(obj, dir, { lift: -.04, follow: dir[2] < -.5 ? .5 : .12, normal: [0, .1, 1], ...o }); a.spin.set(...base); this.wob.push({ a, base, x: 0, z: 0, vx: 0, vz: 0, soft }); return a; };
    const fz = (g, c, o) => fuzzy(g, hex(c), { len: .05, density: 15, shells: 9, ...o });
    const ek = L.ears || ({ bobr: 2, jez: 2, borsuk: 2, lis: 3, zajac: 4, dzik: 9 }[id] || 1), natural = !L.ears, eK = mixS(L.earS, .5, 1, 2.2);
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.scale.setScalar(eK);
      if (ek === 2) {
        const r = natural ? .12 : .18, o = fz(ball(r, 1, 1, .6), natural && id === 'borsuk' ? 'C' : 'A'), low = natural && id === 'jez'; o.position.y = .05; g.add(o); if (!natural) g.add(part(ball(+(r * .62).toFixed(3), 1, 1, .3), matte(hex('B')), 0, .055, r * .46));
        hang(g, [s * (low ? .5 : .56), low ? .62 : .84, low ? .52 : .2], [0, 0, -s * .1], .3, { normal: [s * .2, .1, 1] });
      } else if (ek === 3) {
        const cn = (r, h, key) => geo(key, () => { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push(new THREE.Vector2(r * Math.pow(1 - t, .72) * (1 + .15 * Math.sin(t * 3)), t * h)); } return new THREE.LatheGeometry(p, 20).scale(1, 1, .5); });
        g.add(fz(cn(.2, .4, 'foxE'), 'A')); hang(g, [s * .52, .83, .16], [0, 0, -s * .2], .35, { normal: [s * .12, .1, 1] });
      } else if (ek === 4) {
        g.add(fz(geo('hare', () => new THREE.CapsuleGeometry(.12, .72, 8, 18).scale(1, 1, .55).translate(0, .44, 0)), 'A')); hang(g, [s * .26, .95, .1], [-.1, 0, -s * .1], 1.5);
      } else if (ek === 5) {
        g.add(fz(geo('eleph', () => { const q = new THREE.SphereGeometry(1, 26, 18).scale(.42, .5, .07).translate(.36, 0, 0), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) + Math.sin(x * 4) * .08 - x * .12); } q.computeVertexNormals(); return q; }), 'A', { len: .035 }), part(geo('elephI', () => new THREE.SphereGeometry(1, 22, 14).scale(.3, .37, .03).translate(.36, 0, .06)), matte('#ffb3b8'))); if (s < 0) { g.children[0].scale.x = -1; g.children[1].scale.x = -1; g.children[0].material = g.children[0].material; }
        hang(g, [s * .86, .42, .1], [0, 0, 0], 1.6, { normal: [s * .1, 0, 1] });
      } else if (ek === 6) { const h = part(geo('horn', () => { const c = new THREE.CatmullRomCurve3([new V(0, -.08, 0), new V(.12, .14, 0), new V(.04, .44, 0)]), t = new THREE.TubeGeometry(c, 14, .12, 14), p = t.attributes.position; for (let i = 0; i < p.count; i++) { const q = c.getPoint(clamp((p.getY(i) + .08) / .52, 0, 1)), k = 1 - ss(-.05, .46, p.getY(i)) * .88; p.setX(i, q.x + (p.getX(i) - q.x) * k); p.setZ(i, p.getZ(i) * k); } t.computeVertexNormals(); return t; }), gloss(0xffe9c2, .45)); if (s < 0) h.rotation.y = Math.PI; g.add(h); hang(g, [s * .5, .86, .2], [0, 0, 0], 0); }
      else if (ek === 7) { const st = part(geo('ant', () => new THREE.CylinderGeometry(.022, .03, .6, 8).translate(0, .3, 0)), matte(hex('D'))), p = fuzzy(ball(.11), hex('C'), { len: .05, density: 8, shells: 7 }); p.position.y = .63; g.add(st, p); hang(g, [s * .28, .95, .2], [.15, 0, -s * .3], 2.2); }
      else if (ek === 8) { const m = matte('#8a5a3c'), br = (x, y, r, l, rz) => { const o = part(geo('br' + l, () => new THREE.CapsuleGeometry(.05, l, 5, 10).translate(0, l / 2, 0)), m, s * x, y, 0); o.rotation.z = -s * rz; g.add(o); }; br(0, 0, 0, .5, .55); br(.26, .4, 0, .42, -.15); br(.14, .2, 0, .26, -.5); br(.27, .5, 0, .26, .95); hang(g, [s * .42, .88, .15], [0, 0, 0], .15); }
      else if (ek === 9) { const e = fz(geo('boarE', () => { const q = new THREE.SphereGeometry(.17, 16, 12).scale(.85, 1.25, .4), p = q.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * (1 - p.getY(i) * 2.4)); q.computeVertexNormals(); return q; }), 'D'); e.position.y = .1; g.add(e); hang(g, [s * .58, .78, .24], [.35, 0, -s * .55], .5); }
      if (bumps) { const o = fuzzy(ball(+(.15 + er * .77).toFixed(3)), hex('A'), { len: .035, density: 18, shells: 7 }), h = new THREE.Group(); h.add(o); b.attach(h, [s * ex, ey, .42], { lift: .02, follow: .3, normal: [0, 0, 1] }); }
    }
    const tail = new THREE.Group(), tk = L.tail || ({ bobr: 2, lis: 3, zaba: 1, jez: 1 }[id] || 4), tK = mixS(L.tailS, .5, 1, 2.3), tn = !L.tail; tail.scale.setScalar(tK); const ty = butt > .3 ? -.12 : -.42;
    if (tk === 2) { tail.add(part(geo('beaverT', () => { const q = new THREE.SphereGeometry(.36, 26, 16).scale(.95, .2, 1.45).translate(0, 0, .45), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + .012 * Math.sin(p.getX(i) * 42 + p.getZ(i) * 42) + .012 * Math.sin(p.getX(i) * 42 - p.getZ(i) * 42)); q.computeVertexNormals(); return q; }), gloss(+('0x' + C.getHexString()), .75))); hang(tail, [0, -.55, -.82], [.1, 0, 0], .8, { normal: [0, .05, -1] }); }
    else if (tk === 3) { const mk = (z0, z1, r, key) => geo(key, () => { const q = new THREE.SphereGeometry(1, 20, 18), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getZ(i) + 1) / 2, z = z0 + (z1 - z0) * t; p.setXYZ(i, p.getX(i) * r, p.getY(i) * r + Math.pow(z, 1.8) * .42, z); } q.computeVertexNormals(); return q; }); tail.add(fuzzy(mk(0, 1, .27, 'foxTa'), hex('A'), { len: .09, density: 17, shells: 12 }), fuzzy(mk(.68, 1.2, .2, 'foxTb'), hex('B'), { len: .1, density: 14, shells: 12 })); hang(tail, [0, ty, -.9], [0, 0, 0], 1.3, { normal: [0, .1, -1] }); }
    else if (tk === 4) { tail.add(fuzzy(ball(tn && id !== 'zajac' ? .1 : .19), hex(id === 'zajac' ? 'B' : tn && id === 'kret' ? 'C' : tn ? 'D' : 'B'), { len: .07, density: 13, shells: 9 })); hang(tail, [0, ty, -.92], [0, 0, 0], .8, { normal: [0, .1, -1] }); }
    else if (tk === 5) { tail.add(part(geo('spr', () => { const p = []; for (let i = 0; i <= 60; i++) { const t = i / 60; p.push(new V(Math.cos(t * 28) * .1, Math.sin(t * 28) * .1, t * .62)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 130, .026, 7); }), gloss(0xc9ced8, .3))); const p = fuzzy(ball(.13), hex('B'), { len: .06, density: 8, shells: 7 }); p.position.z = .7; tail.add(p); hang(tail, [0, ty, -.9], [0, 0, 0], 2, { normal: [0, .2, -1] }); }
    else if (tk === 6) { tail.add(part(geo('curl', () => { const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40; p.push(new V(Math.sin(t * 9) * .1 * t * 1.5, (1 - Math.cos(t * 9)) * .1, t * .34)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 70, .035, 8); }), matte(id === 'dzik' ? hex('A') : '#f7a9a5'))); hang(tail, [0, ty, -.92], [0, 0, 0], 1.2, { normal: [0, .1, -1] }); }

    // Eyes and brows
    this.eyes = (one ? [1] : [-1, 1]).map((s) => {
      const e = makeEye(L.eyes, er, s, hex('A'));
      if (bumps) b.attach(e, [s * ex, ey, .42], { lift: .12 + er * .88, follow: .3, normal: [s * .22, .05, 1] }).offset.y = .015;
      else b.attach(e, [s * ex, ey, 1], { lift: .012 + Math.max(0, er - .12) * .12, follow: .7, normal: [s * ex * .8, ey * .55, 1] });
      if (L.eyes === 8) for (const [dx, dy, q] of [[.62, 1.5, .55], [1.75, .75, .48]]) b.attach(makeEye(0, er * q, s, 0), [s * (ex + er * dx), ey + er * dy, 1], { lift: .012, follow: .7 });
      return e;
    }); this.eyeR = er;
    if (L.brow) {
      const mk = (w, h) => fuzzy(geo('brow' + w + h, () => new THREE.SphereGeometry(1, 16, 12).scale(w, h, .05)), hair, { len: L.brow === 4 ? .1 : .045, density: 10, shells: 8 }), y = ey + er * (bumps ? .3 : 1.5) + .06, z = bumps ? .55 : 1;
      if (L.brow === 3) { b.attach(mk(+Math.min(.5, ex + er * 1.2).toFixed(2), .05), [0, y - .02, z], { lift: .05 + (bumps ? .3 : er * .4), follow: .5 }); }
      else for (const s of [-1, 1]) { const o = mk(+Math.min(.22, er * 1.15 + .02).toFixed(2), L.brow === 4 ? .07 : .034), a = b.attach(o, [s * Math.max(ex, .14), y + (L.brow === 1 ? .1 : 0), z], { lift: .05 + (bumps ? .3 : er * .4), follow: .5 }); a.spin.z = s * (L.brow === 2 ? .45 : L.brow === 1 ? -.25 : -.1); }
    }

    // Nose
    if (hasNose) {
      const g = new THREE.Group(); g.scale.setScalar(nS); let lift = .02;
      if (!nk && S.nose) { const [, rx, ry, rz, cc] = S.nose, own = id === 'kret' || id === 'zajac'; g.add(part(ball(1, rx, ry, rz, 24), gloss(own ? +('0x' + C.getHexString()) : cc, own ? .55 : .3))); if (id === 'kret') { lift = .09; this.nostrils(g, .045, .02, rz * .93); } }
      else if ((!nk && S.snout) || nk === 5) { lift = .06; g.add(part(ball(.24, 1.12, .82, .62, 30), gloss(id === 'dzik' ? +('0x' + C.getHexString()) : 0xf7a39c, .6))); this.nostrils(g, .085, 0, .142, .042); }
      else if (nk === 2) { lift = .08; g.add(part(ball(.14, 1, 1, .95, 24), gloss(0xf23b3b, .15))); }
      else if (nk === 3) { lift = .06; g.add(part(geo('kinol', () => { const q = new THREE.SphereGeometry(.15, 24, 20).scale(.95, 1.35, 1.05), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - Math.max(0, p.getY(i)) * 2.1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k + (p.getY(i) < 0 ? .03 : 0)); } q.computeVertexNormals(); return q; }), gloss(+('0x' + A.clone().lerp(new THREE.Color(0xff8a80), .55).getHexString()), .5), 0, -.05)); this.nostrils(g, .05, -.17, .1, .024); }
      else if (nk === 4 || nk === 6) { const long = nk === 6; g.add(part(geo('stick' + nk, () => { const q = new THREE.CapsuleGeometry(long ? .05 : .09, long ? .8 : .42, 6, 16, 1), p = q.attributes.position, h = long ? .45 : .3; q.rotateX(Math.PI / 2); for (let i = 0; i < p.count; i++) { const t = (p.getZ(i) + h) / (2 * h), k = long ? 1 - t * .25 : 1.1 - t * .85; p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k + (long ? t * .05 : -t * .06)); p.setZ(i, p.getZ(i) + h * .9); } q.computeVertexNormals(); return q; }), gloss(long ? 0xd9a566 : 0xff8630, .55))); }
      else if (nk === 7) g.add(part(ball(.05, 1.2, .9, .8), gloss(0x2d2730, .3)));
      b.attach(g, [0, ny, 1], { lift, follow: .7 });
    }
    if (S.snout) for (const s of [-1, 1]) { const t = part(geo('tusk', () => new THREE.ConeGeometry(.04, .17, 12).translate(0, .06, 0)), gloss(0xfff6e2, .35)); b.attach(t, [s * (.2 + (nk ? 0 : (nS - 1) * .2)), .1 - Math.max(0, nS - 1) * .05, 1], { lift: .05, follow: .7 }).spin.set(.25, 0, -s * .25); }
    if (S.nostrils && !hasNose) { const g = new THREE.Group(); this.nostrils(g, .06, 0, 0, .017); b.attach(g, [0, .42, 1], { lift: .03 }); }
    this.mouth = makeMouth(S.mouth[1], S.frog && !L.mouth, L.mouth || (S.teeth ? 8 : 0)); b.attach(this.mouth, [0, my, 1], { lift: .028 + len * .12, follow: .85 });

    // Stub paws glued to the flanks, legs from under the belly
    if (this.limbs) for (const o of this.limbs) this.pivot.remove(o);
    const big = S.bigPaws ? 1.35 : 1, sleeve = L.suit === 3 || L.suit === 5; this.paw.forEach((q) => { q.r = .4; });
    this.arms = [1, -1].map((s) => {
      const g = new THREE.Group(); g.add(part(geo('paw' + big, () => new THREE.SphereGeometry(.16, 22, 18).scale(.62 * big, 1.3 * big, .95 * big).translate(0, -.14 * big, 0)), matte(hex(S.paws)))); g.scale.setScalar(pawK);
      return b.attach(g, [s * .9, bumps ? .02 : -.04, .42], { lift: id === 'jez' ? .06 : -.05, follow: 0, normal: [0, 0, 1] });
    });
    const legM = L.suit === 3 || L.suit === 5 || L.suit === 6 ? null : S.frog ? 'A' : S.feet, legC = legM ? null : new THREE.Color(cloth() ?? [0, 0, 0, 0x2f58c8, 0, 0x2c2a38, 0x4a7fd0][L.suit]), legG = geo('leg', () => new THREE.CapsuleGeometry(.15, .1, 6, 16));
    this.legs = [0, 1].map(() => { const g = new THREE.Group(), l = part(legG, matte(legM ? hex(legM) : '#' + legC.getHexString())), th = LEG > .5 ? 1 - Math.min(.35, (LEG - .5) * .45) : 1; l.scale.set(th, 1, th); g.add(l); g.userData.l = l; return g; });
    this.shoes = [0, 1].map(() => { const g = shoeFor(L.shoes, cloth()) || new THREE.Group(); if (!L.shoes) g.add(part(geo('foot', () => { const q = new THREE.SphereGeometry(.16, 22, 14).scale(1.02, .62, 1.14).translate(0, .02, .02), p = q.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -.055) p.setY(i, -.055); q.computeVertexNormals(); return q; }), matte(hex(S.feet)))); g.scale.setScalar(footK); return g; });
    this.footK = footK; this.hipX = Math.max(.2, Math.min(.5, .36 * fat)); this.limbs = [...this.legs, ...this.shoes]; this.pivot.add(...this.limbs);

    // Hair and clothes
    const low = Math.min(my, .12) - .27 - (L.mouth === 4 ? .1 : 0); this.hatCtx = { b, R, cloth, brow: bumps ? .5 : Math.max(0, ey + er * 1.1 - .56) };
    this.hairA = hairFor(L.hair, { b, R, hair, len }); for (const a of [this.hairA || []].flat()) this.wob.push({ a, base: [0, 0, 0], x: 0, z: 0, vx: 0, vz: 0, soft: L.hair === 5 ? 1.3 : L.hair === 1 || L.hair === 4 || L.hair === 2 ? .5 : .12 });
    this.hatA = hatFor(L.hat, this.hatCtx); if (this.hatA && L.hair && L.hat !== 5 && [1, 2, 4, 8, 9].includes(L.hair)) this.hatA.offset.y += [0, .42, .55, 0, .35, 0, 0, 0, .2, .36][L.hair] * R / .5;
    beardFor(L.beard, { b, hair, my, ny: hasNose ? ny : my + .14, len, eye: [ex, ey, er] }); neckFor(L.neck, { b, low, cloth, len }); const cape = bodyFor(L.body, { b, cloth, len, waist }); if (cape) this.wob.push({ a: cape, base: [0, 0, 0], x: 0, z: 0, vx: 0, vz: 0, soft: 1.6 }); faceFor(L.face, { b, eye: [ex, ey, er, bumps], one, cloth });
    if (L.body === 5) for (const a of b.anchors) if (a.obj.userData.flap) this.flaps.push(a);
    this.crown = null; if (this.wantCrown) { this.wantCrown = false; this.setCrown(true); }
    this.pitch = [300, 230, 420, 620, 260, 150, 200, 520][L.species] * Math.pow(2, (L.voice - 10) / 8);
    this.wasGround = this.ground; b.follow();
  }

  nostrils(g, x, y, z, r = .028) { for (const s of [-1, 1]) { const n = part(ball(r, .8, 1.15, .4, 12), matte(0x6e3038), s * x, y, z); n.castShadow = false; g.add(n); } }

  setCrown(on) { // temporary crown for the current king of the island
    if (on === !!this.wantCrown) return; this.wantCrown = on;
    if (on) { if (this.hatA) this.hatA.obj.visible = false; this.crown = hatFor(8, this.hatCtx); }
    else if (this.crown) {
      this.blob.mesh.remove(this.crown.obj); this.blob.anchors.splice(this.blob.anchors.indexOf(this.crown), 1); this.crown = null;
      if (this.hatA) this.hatA.obj.visible = true;
    }
  }

  // World-space hit: the skin dents where it was struck and the whole body reels.
  hit(dirWorld, power) {
    _v.copy(dirWorld).applyAxisAngle(_u.set(0, 1, 0), -this.yaw);
    this.blob.dent(_v.negate(), power * 1.1, .95);
    this.lean.x += clamp(-_v.z * power * .05, -.5, .5); this.lean.y += clamp(_v.x * power * .05, -.5, .5);
    this.gape = .35;
  }

  headWorld(out, extra = .45) { return out.set(this.pos.x, this.pos.y + this.height + extra + (this.look.hat || this.look.hair || this.look.ears === 4 || (this.look.species === 3 && !this.look.ears) ? .5 : 0), this.pos.z); }

  update(dt, near = true) {
    this.t += dt;
    const b = this.blob, t = this.t, sp = Math.hypot(this.vel.x, this.vel.z), sit = this.anim === 'sit' || this.anim === 'sleep';
    _w.copy(this.vel).sub(this.pv); // velocity change in body space feeds the jelly
    const hard = _w.length(); if (hard > 14) _w.multiplyScalar(14 / hard);
    const dvY = _w.y; _w.applyAxisAngle(_u.set(0, 1, 0), -this.yaw);
    const dvx = _w.x, dvz = _w.z;
    if (near) b.inertia(_w.set(dvx, dvY * .35, dvz), .42);
    if (this.ground && !this.wasGround) { const im = clamp(-this.pv.y, 0, 22); b.squashV -= im * .62; if (im > 3) b.dent(_v.set(0, -1, .1), -im * .12, 1.2); }
    if (!this.ground && this.wasGround && this.vel.y > 3) b.squashV += 5.5;
    this.wasGround = this.ground; this.pv.copy(this.vel);
    for (const w of this.wob) {
      w.vx += (-w.x * 130 - w.vx * 7) * dt - dvz * .16 * w.soft - dvY * .1 * w.soft; w.vz += (-w.z * 130 - w.vz * 7) * dt + dvx * .16 * w.soft;
      w.x = clamp(w.x + w.vx * dt, -.9, .9); w.z = clamp(w.z + w.vz * dt, -.9, .9); w.a.spin.set(w.base[0] + w.x, w.base[1], w.base[2] + w.z);
    }

    // Waddle
    const moving = this.ground && sp > .4 && !this.swim, prev = this.phase;
    if (moving) { this.phase += dt * (7 + sp * 1.25); if (Math.floor(prev / Math.PI) !== Math.floor(this.phase / Math.PI)) { b.squashV -= .7 + sp * .08; this.onStep?.(sp); } }
    const beat = this.beat(), hop = Math.abs(Math.sin(beat * Math.PI));
    let py = 0, px = 0, rz = 0, rx = 0, ry = 0, sq = 1 + Math.sin(t * 2.1) * .014, inf = 1, open = 0;
    const dance = this.anim === 'dance' && this.ground, cheer = this.anim === 'cheer', laugh = this.anim === 'laugh', love = this.anim === 'love';
    if (dance) {
      const bar = Math.floor(beat / 4) % 4, s = Math.sin(beat * Math.PI);
      sq = .88 + hop * .24; px = s * .16; rz = -s * .22; open = .2;
      if (bar === 1) ry = Math.sin(beat * Math.PI / 2) * .8; if (bar === 2) py = hop * .4; if (bar === 3) ry = (beat % 4) / 4 * Math.PI * 2;
    }
    if (cheer && this.ground) { py = Math.abs(Math.sin(t * 9)) * .45; open = .7; }
    if (laugh) { b.squashV += Math.sin(t * 34) * 44 * dt; rx = -.18; open = .6 + Math.sin(t * 17) * .3; if (near && Math.random() < dt * 14) b.dent(_v.set(Math.random() - .5, -.3, 1), .8, .8); }
    if (moving) { py += Math.abs(Math.sin(this.phase)) * .1; rz += Math.sin(this.phase) * .11; rx += clamp(sp * .014, 0, .18); }
    if (this.swim) { py += Math.sin(t * 2.3) * .07; rz += Math.sin(t * 1.7) * .05; rx += clamp(sp * .05, 0, .3); }
    if (this.puff) inf = 1.28;
    this.sit = damp(this.sit, sit ? 1 : 0, 10, dt);
    if (this.anim === 'sleep') { sq = .88 + Math.sin(t * 1.5) * .05; rx += .1; }
    if (!this.ground && !this.puff && !this.swim) sq = clamp(1 + this.vel.y * .012, .9, 1.16);
    b.squashTarget = sq; b.inflateTarget = inf; b.bulgeTarget = this.ball ? 1 : 0;
    _v.copy(this.vel).applyAxisAngle(_u.set(0, 1, 0), -this.yaw).multiplyScalar(-.085); _v.y -= .3; _v.clampLength(0, 1.1); b.comb.lerp(_v, 1 - Math.exp(-9 * dt));
    this.lean.multiplyScalar(Math.exp(-5 * dt));
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw + ry;
    const P = this.pivot; P.position.set(px, this.C + py - this.sit * (this.LEG - .06), 0); P.rotation.set(rx + this.spin + this.lean.x, 0, rz + this.lean.y);

    // Paws: raise (away from the body) and swing (forward), sprung
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, q = this.paw[i], ph = this.phase + (i ? Math.PI : 0); let r = .34 + Math.sin(t * 2.1 + i) * .03, w = -.1;
      if (moving) { r = .5; w = Math.sin(ph) * .75; } if (!this.ground) { r = this.vel.y > 0 ? .7 : 2.1; w = 0; } if (this.puff) { r = 1.5 + Math.sin(t * 16) * .35; w = 0; }
      if (this.swim) { r = .9; w = -.9 + Math.sin(t * (3 + sp) + i * Math.PI) * .8; } if (sit) { r = .1; w = -.75; } if (this.anim === 'wave' && !i) { r = 2.45 + Math.sin(t * 13) * .4; w = -.25; }
      if (cheer) { r = 2.5 + Math.sin(t * 18 + i) * .25; w = -.1; } if (laugh) { r = -.1; w = -1.1; } if (love) { r = -.45; w = -1.35; }
      if (dance) { const up = (Math.floor(beat) + i) % 2; r = up ? 2.4 : .6; w = up ? -.2 : -.5; }
      q.vr += ((r - q.r) * 260 - q.vr * 17) * dt + dvY * -.12; q.vs += ((w - q.s) * 260 - q.vs * 17) * dt; q.r += q.vr * dt; q.s += q.vs * dt;
      this.arms[i].spin.set(q.s, 0, s * q.r);
      const LEG = this.LEG, foot = this.feet[i], base = LEG - this.C; let fx = s * this.hipX, fy = -this.C - py * (moving ? 1 : .3) + .06 * this.footK, fz = .1, fr = 0;
      if (moving) { fz = .06 + Math.sin(ph) * (.16 + sp * .03) * (1 + LEG * .8); fy += Math.max(0, Math.cos(ph)) * (.1 + sp * .016) * (1 + LEG); fr = -Math.cos(ph) * .35; }
      if (!this.ground) { fy = base - .14 - LEG * .35; fz = -.05; fr = .5; } if (this.swim) { fz = -.2 + Math.sin(t * 9 + i * Math.PI) * .2; fy = base - .12 - LEG * .3; fr = .8; } if (this.puff && !this.swim) { fy = base - .04 + Math.sin(t * 14 + i * 3) * .05; fz = .05; }
      if (this.sit > .01) { const k = this.sit; fz += (.7 + LEG * .75 - fz) * k; fy += (base + .1 - fy) * k; fr += (-1.3 - fr) * k; }
      foot.x = damp(foot.x, fx, 28, dt); foot.y = damp(foot.y, fy, 28, dt); foot.z = damp(foot.z, fz, 28, dt);
const sh = this.shoes[i]; sh.position.copy(foot); sh.rotation.set(damp(sh.rotation.x, fr, 20, dt), s * .12, 0);
      _v.set(s * this.hipX * .9, base + .12, this.sit * .4); _w.copy(foot); _w.y += .04; _u.copy(_v).sub(_w); const ll = Math.max(.05, _u.length()), lg = this.legs[i]; lg.position.copy(_v).add(_w).multiplyScalar(.5); lg.quaternion.setFromUnitVectors(UP, _u.divideScalar(ll)); lg.userData.l.scale.y = (ll + .18) / .4;
    }
    if (near) b.update(dt);

    // Face
    this.blink -= dt; if (this.blink < -.12) this.blink = 1.6 + Math.random() * 4;
    this.wander[2] -= dt; if (this.wander[2] < 0) this.wander = [(Math.random() - .5) * 1.1, (Math.random() - .5) * .5, .7 + Math.random() * 2];
    let gx = this.wander[0], gy = this.wander[1];
    if (this.lookAt) { _v.copy(this.lookAt).sub(this.pos); _v.y -= this.height * .7; _v.applyAxisAngle(_u.set(0, 1, 0), -this.yaw); if (_v.z > -.5) { gx = Math.atan2(_v.x, Math.max(.3, _v.z)); gy = Math.atan2(_v.y, Math.hypot(_v.x, _v.z)); } }
    this.lx = damp(this.lx, clamp(gx, -1, 1), 14, dt); this.ly = damp(this.ly, clamp(gy, -.7, .7), 14, dt);
    const happy = laugh || cheer || love, shut = this.anim === 'sleep', bl = this.blink < 0 ? .1 : 1;
    for (const e of this.eyes) { const u = e.userData; u.open.visible = !happy && !shut; u.happy.visible = happy; u.shut.visible = shut; u.open.scale.set(u.R, u.R * bl, u.R); const q = u.pupil; if (q) q.position.set(clamp(u.off[0] + this.lx * .3, -.5, .5), clamp(u.off[1] + this.ly * .3, -.5, .5), .66); else u.open.position.set(this.lx * this.eyeR * .3, this.ly * this.eyeR * .26, 0); }
    for (const a of this.flaps) a.spin.y = a.obj.userData.flap * (.25 + Math.sin(t * (this.ground ? 3 : 26)) * (this.ground ? .12 : .6));
    this.talk = Math.max(0, this.talk - dt); this.gape = Math.max(0, this.gape - dt);
    if (this.talk) open = Math.max(open, .15 + .5 * Math.abs(Math.sin(t * 13))); if (this.gape) open = 1; if (!this.ground && !this.swim && this.vel.y < -9) open = Math.max(open, .8);
    if (shut) open = .12 + Math.sin(t * 1.5) * .06;
    this.open = damp(this.open, open, 20, dt);
    const m = this.mouth.userData, o = this.open, quiet = !m.kind && !this.S.frog || m.kind === 8 || m.kind === 7, teeth = m.kind === 6, show = o > .08 && !teeth && m.kind !== 7; m.hole.visible = show; m.tongue.visible = show && m.kind !== 8 && m.kind !== 1; m.line.visible = !show && !teeth && !quiet;
    if (teeth) { const k = o * .07; m.tt.forEach((q, i) => { q.position.y = q.userData.y - (i > 6 ? k * 2 : 0); }); }
    else if (show) { const w = Math.min(m.w * 1.15, .36), h = o * Math.min(.18, .06 + w * .55); m.hole.scale.set(w, h, .035); m.hole.position.y = -h * .55; m.tongue.scale.set(w * .62, h * .4, .035); m.tongue.position.set(0, -h * 1.0, .012); for (const q of m.tt) q.position.y = q.userData.y + (m.kind === 3 || m.kind === 5 ? -q.userData.y * .7 : .012); } else for (const q of m.tt) q.position.y = q.userData.y;
    if (m.lick) { m.lick.rotation.x = -.1 + Math.sin(t * 7) * .06 - clamp(this.vel.y * .04, -.9, .9); m.lick.rotation.z = Math.sin(t * 5.3) * .1; } if (m.pacifier) m.pacifier.position.z = .07 + Math.max(0, Math.sin(t * 6)) * .025;
  }

  setQuality(k) { this.blob.setShells(Math.round(this.shells * k)); }
  dispose() { this.root.removeFromParent(); this.blob.dispose(); }
}
