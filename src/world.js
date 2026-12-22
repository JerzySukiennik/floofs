// Toy Gzowo: one smooth green ground, big round hills, hay bales, the Narew and a
// few large single-colour toys. Everything is one shape and one flat colour.
import * as THREE from '../lib/three.module.min.js';
import { furMaterial, furAttributes, furShared, fuzzy } from './fur.js';

const V = THREE.Vector3, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

export const WATER = -.55;
export const PLACES = {
  fire: [0, 0], dance: [-21, -9], pitch: [27, 9], line: [1, 27], dock: [15, -34], island: [-12, -52], cabin: [21, 38], hill: [-35, 29],
};
export const LINE = { x0: -6, x1: 8, z: 27, y: 1.7 };
export const ISLAND = { x: -12, z: -52, r: 5.2, y: .35 };
export const PITCH = { x: 27, z: 9, hx: 13, hz: 8, goalW: 3, goalH: 2.7 };
export const DANCE = { x: -21, z: -9, h: 5 };

const wave = (x, z) => Math.sin(x * .11 + 1) * Math.cos(z * .13) + .5 * Math.sin(x * .23 + z * .17 + 2);
const DUNES = [[-35, 29, 8.5, 11.4], [46, 36, 4.2, 10], [-50, -8, 3.6, 9], [50, -14, 3.4, 8], [-8, 48, 3.6, 10]]; // x, z, height, radius

export function height(x, z) {
  const flat = Math.min(
    ss(9, 22, Math.hypot(x, z)), ss(8, 18, Math.hypot(x + 21, z + 9)), ss(0, 10, Math.max(Math.abs(x - 27) - 15, Math.abs(z - 9) - 10)),
    ss(0, 9, Math.max(Math.abs(x - 1) - 9, Math.abs(z - 27) - 3)), ss(5, 14, Math.hypot(x - 21, z - 38)));
  let h = wave(x, z) * .5 * flat + .1;
  for (const [dx, dz, dh, r] of DUNES) h += dh * Math.exp(-((x - dx) ** 2 + (z - dz) ** 2) / (r * r));
  h += 3 * ss(54, 80, Math.max(Math.abs(x), z));
  const b = ss(-24, -34, z); h = lerp(h, -.05 + .1 * Math.sin(x * .2), b);
  h -= 3.4 * ss(-33, -47, z + Math.sin(x * .09) * 1.8);
  h += 6 * ss(-74, -90, z);
  return h;
}

const GRASS = new THREE.Color(0x8fc250), SAND = new THREE.Color(0xf7dca6);
const std = (color, roughness = .6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: .6, ...o });
const C = {
  wood: std(0xb97a4c, .8), cream: std(0xfff1d8), red: std(0xf0574c, .5), white: std(0xfffaf0, .5), dark: std(0x3a3448),
  blue: std(0x4a8ff0, .5), yellow: std(0xffcb3f, .5), pink: std(0xff8fb8, .5), mint: std(0x7ad9b4, .5), lilac: std(0xa98cf2, .5),
};
const GEO = { box: new THREE.BoxGeometry(1, 1, 1) };

export class World {
  constructor(scene, mobile) {
    this.scene = scene; this.mobile = mobile; this.cyl = []; this.box = []; this.pads = []; this.anim = []; this.t = 0;
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(mobile ? 1536 : 2048); this.sun.shadow.normalBias = .06; this.sun.shadow.bias = -.0004; this.sun.shadow.radius = 9; this.sun.shadow.blurSamples = mobile ? 10 : 16;
    Object.assign(this.sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 110 });
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.Fog(0xcfe9f7, 60, 230);
    this.terrain(); this.sky(); this.water(); this.trees(); this.bales();
    this.campfire(); this.dance(); this.pitch(); this.line(); this.dock(); this.island(); this.cabin(); this.padsAndToys();
  }

  add(o, x = 0, y = 0, z = 0) { o.position.set(x, y, z); this.scene.add(o); return o; }
  mesh(g, m, x, y, z, parent = this.scene, cast = true) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; }

  // One smooth ground. The only detail is a fine clay-like grain in the shader.
  ground_(m, shoreOn = 1) {
    m.onBeforeCompile = (s) => {
      s.uniforms.uGrass = { value: GRASS }; s.uniforms.uSand = { value: SAND };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW; uniform vec3 uGrass, uSand; float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+1.), f.x), f.y); }
        float grain(vec2 p){ return nn(p * 15.) * .55 + nn(p * 34. + 7.) * .45; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 gp = vW.xz + vW.y * .35; float px = max(length(dFdx(vW.xz)), length(dFdy(vW.xz))), fine = 1. - smoothstep(.012, .05, px);
        float shore = smoothstep(-24.6, -25.2, vW.z + sin(vW.x * .21) * 1.4) * step(-78., vW.z) * ${shoreOn}.;
        diffuseColor.rgb = mix(uGrass, uSand, shore);
        float patchy = smoothstep(.5, .66, nn(gp * .55) * .55 + nn(gp * 2.3 + 11.) * .3 + nn(gp * 7. + 3.) * .15);
        diffuseColor.rgb *= .97 + .07 * patchy + (grain(gp) - .5) * .09 * fine;`)
        .replace('#include <normal_fragment_maps>', `
        { float e = .012, g0 = grain(gp); vec2 gr = vec2(grain(gp + vec2(e, 0.)) - g0, grain(gp + vec2(0., e)) - g0) / e;
          normal = normalize(normal - (viewMatrix * vec4(gr.x, 0., gr.y, 0.))  .xyz * .013 * fine); }`);
    };
    return m;
  }

  terrain() {
    const N = 150, S = 190, g = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2), p = g.attributes.position, m = this.groundM = this.ground_(new THREE.MeshLambertMaterial());
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i) - 12; p.setZ(i, z); p.setY(i, height(x, z)); }
    g.computeVertexNormals(); const o = this.mesh(g, m, 0, 0, 0, this.scene, false); this.ground = o;
    // Big round hills close the horizon
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 48, 24), this.ground_(new THREE.MeshLambertMaterial(), 0), 13), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    im.material.onBeforeCompile = ((f) => (s) => { f(s); s.vertexShader = s.vertexShader.replace('modelMatrix * vec4(position, 1.)', 'modelMatrix * instanceMatrix * vec4(position, 1.)'); })(im.material.onBeforeCompile);
    [[-88, 10, 24, 9], [-80, 44, 20, 7], [-66, 76, 26, 10], [-28, 88, 24, 7], [6, 92, 30, 9], [44, 84, 24, 7.5], [76, 60, 24, 10], [90, 24, 22, 7], [86, -12, 26, 9], [-90, -24, 22, 6.5], [-60, -106, 34, 9], [-2, -112, 40, 11], [58, -106, 34, 8.5]]
      .forEach(([x, z, r, h], i) => im.setMatrixAt(i, m4.compose(new V(x, 0, z), q, new V(r, h, r)))); im.receiveShadow = true; im.frustumCulled = false; this.scene.add(im);
  }

  sky() {
    this.skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new V(0, 1, 0) }, sunC: { value: new THREE.Color() }, night: { value: 0 } };
    const o = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, sun, sunC; uniform float night;
        float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main(){ vec3 n = normalize(d); float y = max(n.y, 0.); vec3 c = mix(low, mid, smoothstep(0., .22, y)); c = mix(c, top, smoothstep(.15, .75, y));
          float s = max(dot(n, sun), 0.); c += sunC * (pow(s, 900.) * 3. + pow(s, 24.) * .22 + pow(s, 5.) * .1);
          vec3 q = n * 120., f = fract(q) - .5; float r = h(floor(q)); c += night * step(.992, r) * smoothstep(.3, .0, length(f)) * smoothstep(.05, .3, y) * 1.4;
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }));
    o.renderOrder = -10; o.frustumCulled = false; this.scene.add(o); this.skyMesh = o;
  }

  // Instanced puffs with fur shells: tree crowns, bushes and clouds.
  puffs(list, { len, density, shells, cast = true, fog = true, glow = 0 }) {
    const base = furAttributes(new THREE.SphereGeometry(1, 16, 11)), n = list.length, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    const u = { uLen: { value: len }, uDensity: { value: density }, uComb: { value: new V(0, -.5, 0) }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) } }, mats = [furMaterial(u, { skin: true }), furMaterial(u)]; for (const m of mats) { m.fog = fog; if (glow) { m.emissive.set(0xffffff); m.emissiveIntensity = glow; } }
    const make = (count, first) => {
      const g = new THREE.BufferGeometry(); g.setIndex(base.index); for (const k in base.attributes) if (k !== 'aShell') g.setAttribute(k, base.attributes[k]);
      const im = new THREE.InstancedMesh(g, mats[first ? 0 : 1], n * count), sh = new Float32Array(n * count);
      list.forEach((p, i) => { m4.compose(new V(p[0], p[1], p[2]), q.setFromEuler(e.set(0, p[0] * 3 + p[2], 0)), new V(p[3], p[4], p[3])); col.set(p[5]); for (let s = 0; s < count; s++) { im.setMatrixAt(i * count + s, m4); im.setColorAt(i * count + s, col); sh[i * count + s] = first ? 0 : (s + 1) / count; } });
      g.setAttribute('aShell', new THREE.InstancedBufferAttribute(sh, 1)); im.receiveShadow = true; im.frustumCulled = false; return im;
    };
    const a = make(1, true), b = make(shells, false); a.castShadow = cast; const grp = new THREE.Group(); grp.add(a, b); this.scene.add(grp); return grp;
  }

  trees() { // one egg on a white birch trunk, placed by hand so every view stays empty
    this.padSpots = [[-13, 13], [35, -14], [12, 33], [-46, 4]];
    const G = [0x2f9a63, 0x3bab6b], T = [[-14, -20, 1.25], [-31, 7, 1.1], [-27, 14, 1.45], [13, 17.5, 1.1], [44, -3, 1.3], [30, 27, 1.2], [-18, 33, 1.3], [-9, 42, 1.1], [36, 45, 1.3], [24, -20, 1.1], [-44, -16, 1.4], [49, 22, 1.15],
      [-66, 26, 2], [-70, -6, 2.3], [-50, 58, 2.2], [-14, 66, 2.1], [22, 64, 2.4], [60, 40, 2], [68, 4, 2.3], [-34, -92, 2.6], [22, -94, 2.8], [66, -88, 2.4]], out = [], tr = [];
    T.forEach(([x, z, s], i) => { const far = i > 11, y = height(x, z) + (z < -80 ? 1.5 : 0); out.push([x, y + 3.9 * s, z, 1.75 * s, 2.45 * s, G[i % 2]]); tr.push([x, y, z, s]); if (!far) this.cyl.push({ x, z, r: .42 * s, y0: y - 1, y1: y + 6.2 * s }); });
    this.puffs(out, { len: .06, density: 22, shells: this.mobile ? 6 : 10 });
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(.3, .36, 2.6, 20), C.white, tr.length), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    tr.forEach(([x, y, z, s], i) => im.setMatrixAt(i, m.compose(new V(x, y + 1 * s, z), q, new V(s, s, s)))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.scene.add(im);
    const cl = [[-70, 46, -120, 9], [26, 58, -130, 7], [96, 44, -80, 8], [120, 50, 40, 9], [60, 60, 110, 8], [-50, 48, 120, 9], [-125, 52, 30, 8]].map(([x, y, z, r]) => [x, y, z, r, r * .5, 0xffffff]);
    this.clouds = this.puffs(cl, { len: .1, density: 9, shells: 7, cast: false, fog: false, glow: .8 }); this.clouds.children.forEach((c) => c.receiveShadow = false);
  }

  bales() { // round hay bales, small ones to climb and giant ones on the horizon
    const geo = (() => { const p = [], R = 1, h = .72, e = .2; p.push(new THREE.Vector2(0, -h)); for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI / 2; p.push(new THREE.Vector2(R - e + Math.cos(a) * e, -h + e + Math.sin(a) * e)); } for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push(new THREE.Vector2(R - e + Math.cos(a) * e, h - e + Math.sin(a) * e)); } p.push(new THREE.Vector2(0, h)); return new THREE.LatheGeometry(p, 48).rotateZ(Math.PI / 2); })();
    for (const [x, z, r, a] of [[-10.5, -11, 1.5, .5], [-7.6, -13.4, 1.5, -.35], [29, 32, 1.6, 1.1], [-26, 22, 1.7, .2], [42, 12, 1.6, 1.5], [9, 40, 1.6, -.4], [40, -20, 1.6, .8], [-40, 12, 1.7, 2.2], [-64, -8, 8, .35], [66, 24, 9, -.5], [-24, 72, 9, 1.2], [46, 66, 7, 2]]) {
      const y = height(x, z), far = r > 5, o = fuzzy(geo.clone(), 0xf7c548, { len: far ? .012 : .045, density: far ? 60 : 30, shells: far ? 4 : 9 }); o.position.set(x, y + r * .93, z); o.rotation.y = a; o.scale.setScalar(r); this.scene.add(o);
      if (!far) this.box.push({ x, z, hx: .72 * r, hz: .72 * r, yaw: a, y0: y - 1, y1: y + r * 1.93 });
    }
  }

  water() {
    const g = new THREE.PlaneGeometry(190, 76, 95, 44).rotateX(-Math.PI / 2), p = g.attributes.position, dep = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { p.setZ(i, p.getZ(i) - 66); p.setY(i, WATER); dep[i] = WATER - height(p.getX(i), p.getZ(i)); }
    g.setAttribute('aDep', new THREE.BufferAttribute(dep, 1));
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .12, transparent: true, envMapIntensity: 1.1 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = furShared.uTime;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDep; varying float vD; varying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD = aDep; vP = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying float vD; varying vec2 vP; uniform float uTime;
        float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hh(i), hh(i+vec2(1,0)), f.x), mix(hh(i+vec2(0,1)), hh(i+1.), f.x), f.y); }
        float wv(vec2 p){ return nn(p * .5 + vec2(uTime * .5, uTime * .12)) + .5 * nn(p * 1.2 - vec2(uTime * .3, uTime * .5)); }`)
        .replace('#include <color_fragment>', `
        float dd = smoothstep(.0, 2.2, vD); diffuseColor = vec4(mix(vec3(.36, .86, .93), vec3(.05, .50, .80), dd), mix(.75, .96, dd));
        float foam = 1. - smoothstep(.05, .09, vD - .07 * sin(uTime * .9) - .05 * wv(vP)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), foam); diffuseColor.a = max(diffuseColor.a, foam);`)
        .replace('#include <normal_fragment_maps>', `
        { float e = .25; vec2 gr = vec2(wv(vP + vec2(e, 0.)) - wv(vP - vec2(e, 0.)), wv(vP + vec2(0., e)) - wv(vP - vec2(0., e))) / (2. * e);
          normal = normalize(normal - (viewMatrix * vec4(gr.x, 0., gr.y, 0.)).xyz * .12); }`);
    };
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = -1; this.scene.add(o);
  }

  campfire() {
    const g = new THREE.Group(); g.position.y = height(0, 0); this.scene.add(g); this.fireG = g;
    for (const a of [.4, 1.97]) { const l = this.mesh(new THREE.CapsuleGeometry(.24, 1.7, 8, 20).rotateZ(Math.PI / 2), C.wood, 0, a > 1 ? .5 : .2, 0, g); l.rotation.y = a; }
    const drop = new THREE.LatheGeometry(Array.from({ length: 21 }, (_, i) => { const t = i / 20; return new THREE.Vector2(Math.sin(Math.PI * Math.pow(t, .62)) * (1 - t * .35) * .62, t * 2); }), 28);
    this.flames = [[0xff6a2c, 1], [0xffc53a, .62]].map(([c, s], i) => { const m = new THREE.Mesh(drop, new THREE.MeshBasicMaterial({ color: c })); m.position.set(0, .45, i * .3); m.userData.s = s; g.add(m); return m; });
    this.fireL = new THREE.PointLight(0xff8c3a, 20, 22, 1.7); this.fireL.position.set(0, 1.8, 0); g.add(this.fireL);
    this.cyl.push({ x: 0, z: 0, r: 1.15, y0: -2, y1: .7, hot: true }); this.seats = [];
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * 6.283 + .62, x = Math.cos(a) * 4.5, z = Math.sin(a) * 4.5, y = height(x, z), l = this.mesh(new THREE.CapsuleGeometry(.46, 1.7, 10, 24).rotateZ(Math.PI / 2), C.wood, x, y + .22, z); l.rotation.y = Math.PI / 2 - a;
      this.box.push({ x, z, hx: 1.25, hz: .42, yaw: Math.PI / 2 - a, y0: y - 1, y1: y + .64 }); this.seats.push({ x, z });
    }
  }

  dance() { // one big disc that slowly changes colour and breathes with the beat
    const { x, z, h } = DANCE, y = this.danceY = height(x, z) + .22; this.disc = new THREE.MeshStandardMaterial({ roughness: .35, emissive: 0xffffff, emissiveIntensity: .1 }); this.disc2 = this.disc.clone();
    const slab = (r, t) => { const p = [new THREE.Vector2(0, -t)], e = .12; p.push(new THREE.Vector2(r, -t)); for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push(new THREE.Vector2(r - e + Math.cos(a) * e, -e + Math.sin(a) * e)); } p.push(new THREE.Vector2(0, 0)); return new THREE.LatheGeometry(p, 72); };
    this.mesh(slab(h + .3, .6), this.disc, x, y - .02, z); this.mesh(new THREE.CircleGeometry(h * .55, 60).rotateX(-Math.PI / 2), this.disc2, x, y, z, this.scene, false);
    this.cyl.push({ x, z, r: h + .2, y0: -2, y1: y, soft: true }); this.speakers = [];
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(x + s * 3.6, y - .1, z - 6.4); g.rotation.y = -s * .3; this.scene.add(g);
      this.mesh(new THREE.CapsuleGeometry(.85, 1.1, 10, 28).scale(1, 1, .75), C.dark, 0, 1.3, 0, g); this.speakers.push(this.mesh(new THREE.SphereGeometry(.56, 28, 18).scale(1, 1, .4), C.yellow, 0, 1.25, .56, g));
      this.cyl.push({ x: g.position.x, z: g.position.z, r: .85, y0: -2, y1: y + 2.6 });
    }
    this.danceL = new THREE.PointLight(0xff77cc, 0, 18, 1.6); this.danceL.position.set(x, 4, z); this.scene.add(this.danceL);
  }

  pitch() {
    const P = PITCH, y = height(P.x, P.z) + .06;
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(P.x + s * P.hx, y - .05, P.z); g.rotation.y = s * -Math.PI / 2; this.scene.add(g); // local +z points to the pitch
      const m = s < 0 ? C.blue : C.red, W = P.goalW, H = P.goalH, tube = (pts) => this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p)), false, 'catmullrom', .08), 80, .17, 14), m, 0, 0, 0, g);
      tube([[-W, 0, 0], [-W, H - .3, 0], [-W + .3, H, 0], [W - .3, H, 0], [W, H - .3, 0], [W, 0, 0]]); tube([[-W, .1, 0], [-W, .1, -1.6], [W, .1, -1.6], [W, .1, 0]]);
      const pts = [], v = (a, b) => pts.push(...a, ...b); for (let i = 0; i <= 10; i++) { const x = -W + i / 10 * 2 * W; v([x, H, 0], [x, .1, -1.6]); } for (let j = 0; j <= 5; j++) { const k = j / 5; v([-W, H * (1 - k) + .1 * k, -1.6 * k], [W, H * (1 - k) + .1 * k, -1.6 * k]); }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 })));
      for (const q of [-1, 1]) this.cyl.push({ x: P.x + s * P.hx, z: P.z + q * W, r: .14, y0: -2, y1: y + H, post: true });
      this.box.push({ x: P.x + s * (P.hx + 1.7), z: P.z, hx: .15, hz: W, yaw: 0, y0: -2, y1: 1.8, net: true });
    }
    this.board = this.sign(P.x, P.z - P.hz - 2.6, 5, 2.1, 0); this.drawScore(0, 0);
  }

  sign(x, z, w, h, ry, lift = 1.5) {
    const y = height(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; this.scene.add(g);
    this.mesh(new THREE.CapsuleGeometry(.2, lift + h * .5, 8, 18), C.white, 0, (lift + h * .5) / 2, -.2, g);
    const b = this.mesh(GEO.box, C.white, 0, lift + h / 2, 0, g); b.scale.set(w + .3, h + .3, .14);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tx })); f.position.set(0, lift + h / 2, .08); f.receiveShadow = true; g.add(f);
    this.box.push({ x, z, hx: w / 2, hz: .15, yaw: ry, y0: y - 1, y1: y + lift + h });
    return { cv, tx, c: cv.getContext('2d') };
  }
  drawScore(a, b) {
    const { cv, c, tx } = this.board, W = cv.width, H = cv.height; c.fillStyle = '#fffaf0'; c.fillRect(0, 0, W, H);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 130px Fredoka, sans-serif'; c.fillStyle = '#4a8ff0'; c.fillText(a, W * .24, H * .56); c.fillStyle = '#f0574c'; c.fillText(b, W * .76, H * .56); c.fillStyle = '#d9cdbd'; c.fillText(':', W / 2, H * .5); tx.needsUpdate = true;
  }
  drawTop(title, rows) {
    const { cv, c, tx } = this.top, W = cv.width; c.fillStyle = '#fffaf0'; c.fillRect(0, 0, W, cv.height); c.fillStyle = '#4a3140'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = '700 46px Fredoka, sans-serif'; c.fillText(title, 28, 44);
    c.font = '600 36px Fredoka, sans-serif'; if (!rows.length) { c.globalAlpha = .6; c.fillText('Jeszcze nikt nie skakał', 28, 110); c.globalAlpha = 1; }
    rows.slice(0, 6).forEach((r, i) => { const y = 100 + i * 46; c.fillStyle = i ? '#6d5262' : '#e0603f'; c.textAlign = 'left'; c.fillText(`${i + 1}. ${r.n}`, 28, y, W - 180); c.textAlign = 'right'; c.fillText(r.v.toFixed(1) + ' m', W - 28, y); }); tx.needsUpdate = true;
  }

  line() {
    const L = LINE; for (const x of [L.x0, L.x1]) {
      const y = height(x, L.z), s = x === L.x0 ? -1 : 1; const p = this.mesh(new THREE.CapsuleGeometry(.24, L.y + 1.1, 6, 16), C.red, x + s * .2, y + L.y / 2 + .3, L.z); p.rotation.z = -s * .1;
      this.cyl.push({ x: x + s * .2, z: L.z, r: .35, y0: -2, y1: y + L.y + .9 });
    }
    const n = 40, g = new THREE.BufferGeometry(); this.lineP = new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3); const idx = []; for (let i = 0; i < n; i++) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    g.setAttribute('position', this.lineP); g.setIndex(idx); this.lineG = g; this.lineS = { x: 1, d: 0, v: 0, on: false };
    const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffd23c, roughness: .5, side: THREE.DoubleSide })); o.castShadow = true; o.frustumCulled = false; this.scene.add(o);
    this.top = this.sign(-9.5, 22.8, 3.8, 2.9, .5, 1.1); this.drawTop('Najwyżej na linie', []);
  }
  twang(x, d) { this.lineS.x = x; this.lineS.v = -d; }

  dock() {
    const x = 15; this.mesh(GEO.box, C.wood, x, .24, -39.6).scale.set(3.1, .24, 15.4);
    for (const z of [-34, -46.4]) for (const s of [-1, 1]) { this.mesh(new THREE.CapsuleGeometry(.24, 3.4, 8, 18), C.wood, x + s * 1.5, -.75, z); this.cyl.push({ x: x + s * 1.5, z, r: .2, y0: -5, y1: 1.15 }); }
    this.box.push({ x, z: -39.6, hx: 1.55, hz: 7.7, yaw: 0, y0: .05, y1: .36 }); this.pad(x, -45.6, 1.2, .36, 15, C.yellow); this.floaties = [];
    for (const [fx, fz, m] of [[3, -44, C.red], [-27, -45, C.yellow]]) { const f = this.mesh(new THREE.TorusGeometry(1.25, .5, 20, 40).rotateX(Math.PI / 2), m, fx, WATER + .1, fz); this.floaties.push(f); this.cyl.push({ x: fx, z: fz, r: 1.55, y0: -5, y1: WATER + .5, bounce: 10, obj: f }); }
  }

  island() {
    const I = ISLAND, g = new THREE.Group(); g.position.set(I.x, 0, I.z); this.scene.add(g); this.isl = g;
    this.mesh(new THREE.TorusGeometry(I.r - .6, .75, 22, 72).rotateX(Math.PI / 2), C.pink, 0, I.y - .55, 0, g); this.mesh(new THREE.CylinderGeometry(I.r - .6, I.r - .6, .5, 60), C.yellow, 0, I.y - .27, 0, g).castShadow = false;
    this.cyl.push({ x: I.x, z: I.z, r: I.r, y0: -5, y1: I.y, soft: true, obj: g });
  }

  cabin() { // an A-frame drawn with five shapes
    const [x, z] = PLACES.cabin, y = height(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.PI; this.scene.add(g); // front faces the campfire (-z)
    const W = 3.4, H = 5.4, D = 3.1, tri = (w, h, d, r) => { const f = new THREE.Shape(); f.moveTo(-w, 0); f.lineTo(w, 0); f.lineTo(0, h); f.closePath(); return new THREE.ExtrudeGeometry(f, { depth: d, bevelSize: r, bevelThickness: r, bevelSegments: 6 }).translate(0, 0, -d / 2); };
    this.mesh(tri(W, H, D * 2 - .3, .32), C.red, 0, 0, 0, g); this.mesh(tri(W - .5, H - .85, D * 2 + .5, .05), C.cream, 0, 0, 0, g);
    this.mesh(new THREE.CapsuleGeometry(.72, .9, 10, 28).scale(1, 1, .2), C.blue, 0, .9, D + .22, g); this.mesh(new THREE.SphereGeometry(.12, 16, 12), C.yellow, .42, .95, D + .42, g);
    this.win = std(0xffe9a8, .4, { emissive: 0xffc95e, emissiveIntensity: 0 }); this.mesh(new THREE.SphereGeometry(.5, 28, 18).scale(1, 1, .3), this.win, 0, 3, D + .24, g); this.mesh(new THREE.CapsuleGeometry(.4, 1.3, 8, 20), C.white, 1.3, H * .74, -1.2, g);
    this.box.push({ x, z, hx: W - .1, hz: D, yaw: 0, y0: -2, y1: y + 1.7 }, { x, z, hx: 2.1, hz: D, yaw: 0, y0: 0, y1: y + 3.3 }, { x, z, hx: .7, hz: D, yaw: 0, y0: 0, y1: y + H });
    this.smoke = new V(x - 1.3, y + 5.3, z + 1.2);
  }

  pad(x, z, r, y, power, m) {
    const g = new THREE.Group(); g.position.set(x, y, z); this.scene.add(g); this.mesh(new THREE.SphereGeometry(r, 48, 24).scale(1, .52, 1), m, 0, .12 * r, 0, g);
    const p = { x, z, r: r * .93, y0: y - 2, y1: y + .56 * r, bounce: power, obj: g, sq: 0, sv: 0 }; this.cyl.push(p); this.pads.push(p);
  }

  padsAndToys() {
    const [a, b, c, d] = this.padSpots; this.pad(...a, 2.3, height(...a), 19, C.pink); this.pad(...b, 2.1, height(...b), 17, C.blue); this.pad(...c, 1.8, height(...c), 18, C.lilac); this.pad(...d, 2.3, height(...d), 24, C.red);
    // Coat buttons hidden around Gzowo
    const T = (x, z, h = 1.1) => [x, height(x, z) + h, z];
    this.buttonPos = [T(-35, 29, 1.2), [-13, 12, 13], [35, 10.5, -14], [21, height(21, 38) + 6.8, 38], [15, 5.5, -48], [-12, 2, -52], [1, 9.5, 27], T(48, 32), T(-48, -16), T(-46, 44), [-46, 15, 4],
      T(3, -29), [24, WATER + 1.5, -45], [3, WATER + 1.5, -44], T(21, 46), [27, 4.6, 9], T(-3.5, -13), T(47, -20), [-21, 4.2, -9], [15, WATER + .3, -58]];
    const bg = new THREE.CylinderGeometry(.46, .46, .13, 30).rotateX(Math.PI / 2), rg = new THREE.TorusGeometry(.4, .085, 10, 30), hg = new THREE.CylinderGeometry(.065, .065, .145, 12).rotateX(Math.PI / 2), cs = [C.red];
    this.buttons = this.buttonPos.map((p, i) => { const g = new THREE.Group(); g.position.set(...p); this.scene.add(g); const m = cs[0]; this.mesh(bg, m, 0, 0, 0, g); this.mesh(rg, m, 0, 0, 0, g); for (const u of [-1, 1]) for (const v of [-1, 1]) this.mesh(hg, C.dark, u * .12, v * .12, 0, g, false); return g; });
  }

  // One full day lasts 12 minutes and is the same for everybody (server clock).
  setTime(ms) {
    const T = (ms / 720000) % 1, K = SKY; let i = K.findIndex((k) => k.t > T); if (i < 0) i = K.length; const a = K[(i - 1 + K.length) % K.length], b = K[i % K.length];
    const span = ((b.t - a.t) + 1) % 1 || 1, f = ss(0, 1, (((T - a.t) + 1) % 1) / span), mix = (k, out) => out.set(a[k]).lerp(_c.set(b[k]), f), num = (k) => lerp(a[k], b[k], f);
    const U = this.skyU; mix('top', U.top.value); mix('mid', U.mid.value); mix('low', U.low.value); mix('sun', U.sunC.value); mix('sun', this.sun.color); this.sun.intensity = num('si'); mix('hs', this.hemi.color); mix('hg', this.hemi.groundColor); this.hemi.intensity = num('hi');
    mix('low', this.scene.fog.color); mix('rim', furShared.uRim.value); this.night = num('n'); U.night.value = this.night;
    const el = num('el'), az = num('az'); this.sunDir = (this.sunDir || new V()).set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)); U.sun.value.copy(this.sunDir);
    this.fireL.intensity = 8 + this.night * 60; this.win.emissiveIntensity = this.night * 1.6; this.danceL.intensity = this.night * 40; for (const c of this.clouds.children) { c.material.color.setScalar(1 - this.night * .35); c.material.emissiveIntensity = .8 - this.night * .5; }
  }

  update(dt, focus, beat, cam) {
    this.t += dt; const t = this.t; furShared.uTime.value = t;
    this.sun.target.position.copy(focus); this.sun.position.copy(focus).addScaledVector(this.sunDir, 50); this.skyMesh.position.copy(cam); this.clouds.rotation.y = t * .004;
    this.flames.forEach((f, i) => { const s = f.userData.s; f.scale.set(s * (1 + .06 * Math.sin(t * 7 + i * 2)), s * (1 + .1 * Math.sin(t * 9 + i) + .05 * Math.sin(t * 17)), s * (1 + .06 * Math.cos(t * 6 + i))); f.rotation.z = Math.sin(t * 4 + i) * .07; }); this.fireL.intensity *= .92 + .12 * Math.sin(t * 13) * Math.sin(t * 7.3);
    const bar = Math.floor(beat / 8), bp = beat % 1, k = ss(0, .12, beat / 8 % 1), at = (m, o) => { m.color.copy(DP[(bar + o + 4) % 5]).lerp(_c.copy(DP[(bar + o) % 5]), k); m.emissive.copy(m.color); m.emissiveIntensity = .1 + this.night * .5 + .07 * (1 - bp); }; at(this.disc, 0); at(this.disc2, 1);
    for (const s of this.speakers) s.scale.setScalar(1 + .12 * Math.pow(1 - bp, 3)); this.danceL.color.copy(this.disc.color);
    for (const p of this.pads) { p.sv += (-p.sq * 300 - p.sv * 7) * dt; p.sq += p.sv * dt; p.obj.scale.set(1 - p.sq * .4, 1 + p.sq, 1 - p.sq * .4); }
    this.floaties.forEach((f, i) => { f.position.y = WATER + .1 + Math.sin(t * 1.3 + i * 2) * .07; f.rotation.set(Math.sin(t + i) * .05, 0, Math.cos(t * .8 + i) * .05); }); this.isl.rotation.set(Math.sin(t * .7) * .012, 0, Math.cos(t * .6) * .012);
    this.buttons.forEach((g, i) => { if (!g.userData.got) { g.visible = g.position.distanceToSquared(focus) < 480; g.rotation.y = t * 1.6 + i; g.position.y = this.buttonPos[i][1] + Math.sin(t * 2 + i) * .1; } });
    const L = this.lineS, s = L; s.v += (-s.d * 420 - s.v * 5) * dt; s.d = clamp(s.d + s.v * dt, -1.2, 1); const P = this.lineP.array; for (let i = 0; i <= 40; i++) { const x = lerp(LINE.x0, LINE.x1, i / 40), k = x < s.x ? (x - LINE.x0) / Math.max(.5, s.x - LINE.x0) : (LINE.x1 - x) / Math.max(.5, LINE.x1 - s.x), y = LINE.y + height(1, LINE.z) + s.d * Math.sin(k * Math.PI / 2); P.set([x, y, LINE.z - .22, x, y, LINE.z + .22], i * 6); } this.lineP.needsUpdate = true; this.lineG.computeVertexNormals();
  }

  // Highest surface below the feet (with a small step-up allowance).
  support(x, z, feet, pad = .3) {
    let y = height(x, z), hit = null; const top = feet + .38;
    for (const c of this.cyl) if (c.y1 <= top && c.y1 > y) { const dx = x - c.x, dz = z - c.z, r = c.r + (c.soft ? .1 : pad); if (dx * dx + dz * dz < r * r) { y = c.y1; hit = c; } }
    for (const b of this.box) if (b.y1 <= top && b.y1 > y) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < b.hx + pad && Math.abs(lz) < b.hz + pad) { y = b.y1; hit = b; } }
    return { y, hit };
  }

  // Push a vertical capsule/sphere out of props. Returns the last contact normal.
  collide(p, r, h, v, rest = 0) {
    let n = null; const hitN = (nx, nz, d, o) => { p.x += nx * d; p.z += nz * d; const vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= nx * vn * (1 + rest); v.z -= nz * vn * (1 + rest); n = { x: nx, z: nz, s: -vn, o }; } };
    for (const c of this.cyl) { if (p.y + .38 >= c.y1 || p.y + h < c.y0) continue; const dx = p.x - c.x, dz = p.z - c.z, R = c.r + r, d2 = dx * dx + dz * dz; if (d2 < R * R && d2 > 1e-6) { const d = Math.sqrt(d2); hitN(dx / d, dz / d, R - d, c); } }
    for (const b of this.box) {
      if (p.y + .38 >= b.y1 || p.y + h < b.y0) continue; const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = p.x - b.x, dz = p.z - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c, qx = clamp(lx, -b.hx, b.hx), qz = clamp(lz, -b.hz, b.hz); let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), push;
      if (d > r) continue; if (d < 1e-4) { if (b.hx - Math.abs(lx) < b.hz - Math.abs(lz)) { ex = Math.sign(lx) || 1; ez = 0; push = b.hx - Math.abs(lx) + r; } else { ex = 0; ez = Math.sign(lz) || 1; push = b.hz - Math.abs(lz) + r; } } else { ex /= d; ez /= d; push = r - d; }
      hitN(ex * c + ez * s, -ex * s + ez * c, push, b);
    }
    return n;
  }
}

const _c = new THREE.Color(), DP = [0xff7a68, 0xffcf4d, 0x7fd6b0, 0x6cb4f2, 0xff9cc4].map((c) => new THREE.Color(c));
const SKY = [
  { t: 0, top: 0x159cec, mid: 0x35aef6, low: 0x7cc8ff, sun: 0xfff6e8, si: 3.15, hs: 0xe4f2ff, hg: 0xdfe3cf, hi: 1.5, rim: 0xe2f3ff, n: 0, el: .74, az: .85 },
  { t: .5, top: 0x159cec, mid: 0x35aef6, low: 0x7cc8ff, sun: 0xfff2dc, si: 3.15, hs: 0xe4f2ff, hg: 0xdfe3cf, hi: 1.5, rim: 0xe2f3ff, n: 0, el: .62, az: -.6 },
  { t: .64, top: 0xf78f8a, mid: 0xffb087, low: 0xffd58f, sun: 0xffc07a, si: 3.1, hs: 0xffe6d6, hg: 0xdcc6a4, hi: 1.75, rim: 0xffd9a8, n: .15, el: .4, az: -1 },
  { t: .72, top: 0x3b3f9a, mid: 0x5a5cc0, low: 0x8f86dc, sun: 0xc3cbff, si: 1.5, hs: 0xa9b3f5, hg: 0x6a6f9a, hi: 1.25, rim: 0x9fb0ff, n: 1, el: .75, az: .4 },
  { t: .88, top: 0x3b3f9a, mid: 0x5a5cc0, low: 0x8f86dc, sun: 0xc3cbff, si: 1.5, hs: 0xa9b3f5, hg: 0x6a6f9a, hi: 1.25, rim: 0x9fb0ff, n: 1, el: .65, az: .9 },
  { t: .95, top: 0xf6a0b4, mid: 0xffc0ae, low: 0xffe0b0, sun: 0xffd3a0, si: 2.8, hs: 0xffece4, hg: 0xdccdb0, hi: 1.6, rim: 0xffe0c0, n: .1, el: .45, az: 1.05 },
];
