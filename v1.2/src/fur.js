// Shell fur shared by creatures, trees, hats and the plush meadow look.
// One base mesh (aShell = 0, opaque) plus N instanced shells that are cut into
// strands and blended from the inside out, so it stays soft at any distance.
import * as THREE from '../lib/three.module.min.js';

export const furShared = {
  uRim: { value: new THREE.Color(0xbfe4ff) },
  uTime: { value: 0 },
};

// skin: the opaque base mesh. The shells use a second, blended copy of the material.
export function furMaterial(uniforms, { vertexColors = false, color = 0xffffff, skin = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors, color, transparent: !skin });
  if (uniforms.uSkin) m.defines = { SKIN: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, furShared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aShell; attribute vec3 aRest; attribute float aFur;
        uniform float uLen; uniform vec3 uComb;
        varying float vH; varying vec3 vRest; varying float vFur;`)
      .replace('#include <begin_vertex>', `
        vH = aShell; vRest = aRest; vFur = aFur;
        float L = uLen * aFur;
        vec3 flow = uComb - normal * dot(uComb, normal);
        vec3 transformed = position + normal * L * aShell + flow * L * aShell * aShell;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vH; varying vec3 vRest; varying float vFur;
        uniform float uDensity; uniform vec3 uRim; uniform vec4 uTint;
        #ifdef SKIN
        uniform samplerCube uSkin;
        #endif
        float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.), f.x), f.y); }
        float hair(vec2 uv, float aa, out float tone){
          vec2 id = floor(uv), f = fract(uv) - .5; float r = h21(id); tone = h21(id + 17.3);
          f -= (vec2(tone, h21(id + 41.7)) - .5) * .5;
          float tall = .4 + .6 * r, rad = .42 * (1. - vH / tall * .9), d = length(f);
          return vH > tall ? 0. : 1. - smoothstep(rad - aa, rad + aa, d);
        }
        vec2 cubeUV(vec3 d){
          vec3 a = abs(d); vec2 r; float o;
          if (a.x > a.y && a.x > a.z) { r = d.zy / a.x; o = d.x > 0. ? 0. : 7.; }
          else if (a.y > a.z) { r = d.xz / a.y; o = d.y > 0. ? 14. : 21.; }
          else { r = d.xy / a.z; o = d.z > 0. ? 28. : 35.; }
          return atan(r) * 1.2732 + o;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uTint.rgb, uTint.a);
        float shade = 1., cloth = 0.;
        #ifdef SKIN
        vec4 skin = textureCube(uSkin, vRest); diffuseColor.rgb *= skin.rgb; cloth = skin.a;
        if (cloth > .5 && vH > 0.) discard;
        #endif
        if (cloth > .5) { vec2 w = cubeUV(normalize(vRest)) * 64.; float q = clamp(1.4 - fwidth(w.x) * 1.5, 0., 1.); shade = 1. - .07 * q * (.5 + .5 * sin(w.x * 6.28) * sin(w.y * 6.28)); }
        else if (vH > 0.) {
          vec2 uv = cubeUV(normalize(vRest)) * uDensity;
          vec2 fw = fwidth(uv); float blur = clamp(max(fw.x, fw.y) * 1.3 - .45, 0., 1.), aa = clamp(max(fw.x, fw.y) * .6, .01, .3);
          // Clumps: tips lean together, following a slow noise field
          vec2 n = vec2(vn(uv * .23), vn(uv * .23 + 31.7)) - .5;
          uv += n * vH * 1.1;
          float r2, r3;
          float strand = max(hair(uv, aa, r2), hair(mat2(.8, .6, -.6, .8) * uv + 57.3, aa, r3)); r2 = mix(r2, r3, .5) + n.x * .8;
          float cover = 1. - smoothstep(.12, .5, vH + (r2 - .5) * .2);
          float al = mix(strand, cover, blur);
          al *= 1. - vH * vH * .25; if (al < .1 || vFur < .03) discard;
          diffuseColor.a = al;
          shade = mix(.95, 1.04, vH) * mix(1., .955 + .09 * r2, 1. - blur);
        } else shade = mix(1., .97, clamp(vFur * 2., 0., 1.));
        diffuseColor.rgb *= shade;`)
      .replace('#include <opaque_fragment>', `
        float fres = pow(1. - clamp(dot(normalize(vViewPosition), normalize(normal)), 0., 1.), 2.6);
        outgoingLight += diffuseColor.rgb * uRim * fres * .1 * (1. - vH);
        #include <opaque_fragment>`);
  };
  return m;
}

export function shellsOf(g, count) {
  const ig = new THREE.InstancedBufferGeometry();
  ig.setIndex(g.index);
  for (const k in g.attributes) if (k !== 'aShell') ig.setAttribute(k, g.attributes[k]);
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  for (let i = 0; i < count; i++) attr.array[i] = (i + 1) / count;
  ig.setAttribute('aShell', attr);
  ig.boundingSphere = g.boundingSphere;
  ig.instanceCount = count;
  return ig;
}

// Adds the attributes the fur shader needs to any roundish geometry.
export function furAttributes(g) {
  const p = g.attributes.position, n = p.count, rest = new Float32Array(n * 3), fur = new Float32Array(n).fill(1), v = new THREE.Vector3();
  g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()), s = g.boundingBox.getSize(new THREE.Vector3());
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, i).sub(c); v.set(v.x / s.x, v.y / s.y, v.z / s.z).normalize().toArray(rest, i * 3);
  }
  g.setAttribute('aRest', new THREE.BufferAttribute(rest, 3));
  g.setAttribute('aFur', new THREE.BufferAttribute(fur, 1));
  g.setAttribute('aShell', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.computeBoundingSphere();
  return g;
}

const matCache = new Map();
function sharedMat(color, len, density) {
  const key = color + '|' + len + '|' + density;
  if (!matCache.has(key)) { const u = {
    uLen: { value: len }, uDensity: { value: density }, uComb: { value: new THREE.Vector3(0, -.3, 0) }, uTint: { value: new THREE.Vector4(0, 0, 0, 0) },
  }; matCache.set(key, [furMaterial(u, { color, skin: true }), furMaterial(u, { color })]); }
  return matCache.get(key);
}

// Fuzzy static prop: ears, tails, pom-poms, hands.
export function fuzzy(geo, color, { len = .07, density = 12, shells = 9, shadow = true } = {}) {
  if (!geo.attributes.aRest) furAttributes(geo);
  const [skin, fur] = sharedMat(color, len, density), m = new THREE.Mesh(geo, skin), s = new THREE.Mesh(shellsOf(geo, shells), fur);
  m.castShadow = shadow; m.receiveShadow = s.receiveShadow = true;
  m.add(s); m.userData.shells = s;
  return m;
}
