// DOM interface: menu, HUD, name tags and speech bubbles.
import * as THREE from '../lib/three.module.min.js';
import { Creature } from './creature.js';
import { PARTS, TABS, PRESETS, PALETTE, SPECIES, blank, encode } from './look.js';
const $ = (id) => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const EMOTES = [['wave', '👋', 'Hej'], ['dance', '🕺', 'Taniec'], ['laugh', '😂', 'Śmiech'], ['sit', '🪵', 'Siad'], ['sleep', '💤', 'Drzemka'], ['love', '❤️', 'Lubię'], ['cheer', '🎉', 'Hura']];
const hex = (c) => '#' + c.toString(16).padStart(6, '0'), VIEW = { eyes: 'face', nose: 'face', mouth: 'face', brow: 'face', face: 'face', ears: 'hair', hair: 'hair', hat: 'hair', beard: 'beard', tail: 'back', shoes: 'feet', body: 'body' };
export const PHRASES = ['Hej!', 'Chodź na wyspę!', 'Gramy w piłkę?', 'Na parkiet!', 'Kto wyżej na linie?', 'Siadamy przy ognisku', 'Goń mnie!', 'Haha!', 'Sorki!', 'Super!', 'Tak!', 'Nie!', 'Pa pa!'];

export class UI {
  constructor() {
    Object.assign(this, { menu: $('menu'), hud: $('hud'), name: $('name'), dice: $('dice'), go: $('go'), mk: $('mk'), jn: $('jn'), code: $('code'), bWear: $('bWear'), bHelp: $('bHelp'), undo: $('undo'), plain: $('plain'), rename2: $('rename2'), edit: $('edit'), done: $('done'), dice2: $('dice2'), bSnd: $('bSnd'), help: $('help') }); this.t = new Map(); this.v = new THREE.Vector3(); this.jobs = []; this.cache = new Map();
    $('parts').addEventListener('scroll', () => this.queue(), { passive: true, capture: true });
    for (const t of TABS) { const b = el('button', '', t.label); b.setAttribute('role', 'tab'); b.dataset.t = t.id; b.onclick = () => this.onTab(t.id); $('tabs').append(b); }
    EMOTES.forEach(([a, e, l], i) => { const b = el('button'); b.textContent = e; b.title = `${l} (${i + 1})`; b.setAttribute('aria-label', l); b.onclick = () => { this.onEmote(a); b.blur(); }; $('emotes').append(b); });
    const c = el('button'); c.textContent = '💬'; c.title = 'Gadaj (T)'; c.setAttribute('aria-label', 'Gadaj'); c.onclick = () => { $('phrases').hidden ? this.openSay() : this.closeSay(); c.blur(); }; $('emotes').append(c);
    for (const p of PHRASES) { const b = el('button', '', p); b.onclick = () => { this.onSay(p); this.closeSay(); }; $('phrases').append(b); }
    $('say').onsubmit = (e) => { e.preventDefault(); const i = $('say').firstElementChild; this.onSay(i.value); i.value = ''; this.closeSay(); };
  }
  free(on) { this.isFree = on; } // typed chat only among people who shared a code
  openSay() { $('phrases').hidden = false; if (this.isFree) { $('say').hidden = false; $('say').firstElementChild.focus(); } } closeSay() { $('phrases').hidden = $('say').hidden = true; $('say').firstElementChild.blur(); }

  // ---------- editor: every choice is a live portrait of your own animal ----------
  build(tab, look, locked, on, undos) {
    this.tab = tab; this.tiles = []; this.sync_ = []; for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.t === tab); const box = $('parts'); box.replaceChildren(); box.scrollTop = 0; box.dataset.tab = tab;
    const tile = (o, name, make, view, press, click, why) => { const b = el('button', why ? 'tile lock' : 'tile'), c = el('canvas'); c.width = c.height = this.S; b.append(c, el('span', '', name)); if (why) b.append(el('small', '', why)); b.onclick = click; o.append(b); this.tiles.push({ c, make, view, b }); if (press) this.sync_.push((l) => b.setAttribute('aria-pressed', press(l))); };
    for (const k of TABS.find((t) => t.id === tab).keys) {
      const w = el('div', 'part'), P = PARTS[k];
      if (k === 'presets') { const o = el('div', 'grid'); w.append(el('h3', '', 'Gotowe wariaty'), o); for (const [n, p] of PRESETS) tile(o, n, () => blank(p), 'full', null, () => on.preset(p)); }
      else if (P.slider) {
        w.className = 'part slide'; const i = el('input'); i.type = 'range'; i.min = 0; i.max = 20; i.setAttribute('aria-label', P.label); let was = -1; const go = () => { if (+i.value !== was) on.slide(k, was = +i.value); };
        i.onpointerdown = () => { on.slideStart(); }; i.oninput = go; i.ondblclick = () => { i.value = 10; go(); }; w.append(el('h3', '', P.label), el('small', '', P.slider[0]), i, el('small', '', P.slider[1])); this.sync_.push((l) => { i.value = was = l[k]; i.style.setProperty('--v', l[k] / 20); });
      } else if (P.color) {
        const o = el('div', 'dots'); w.append(el('h3', '', P.label), o); for (let i = 0; i <= PALETTE.length; i++) { const b = el('button', i ? '' : 'own'); b.setAttribute('aria-label', i ? 'Kolor ' + i : 'Naturalny'); b.onclick = () => on.pick(k, i); if (i) b.style.background = hex(PALETTE[i - 1]); o.append(b); this.sync_.push((l) => { b.setAttribute('aria-pressed', l[k] === i); if (!i && k !== 'wearC') b.style.background = hex(k === 'hairC' ? 0x6b4029 : SPECIES[l.species].tones[0]['colA colB colC'.split(' ').indexOf(k)]); }); }
      } else { const o = el('div', 'grid'); w.append(el('h3', '', P.label), o); P.opts.forEach((n, i) => { const why = locked(k, i); tile(o, n, (l) => ({ ...l, [k]: i }), VIEW[k] === 'body' ? (i > 3 ? 'back' : 'full') : VIEW[k] || 'full', (l) => l[k] === i, () => on.pick(k, i, locked(k, i)), why); }); }
      box.append(w);
    }
    this.sync(look, undos);
  }
  sync(look, undos) { this.look = look; for (const f of this.sync_) f(look); this.undo.disabled = !undos; clearTimeout(this.qt); this.qt = setTimeout(() => this.queue(), this.tiles.some((t) => !t.key) ? 0 : 160); }
  queue() { // only what is on screen, only what changed
    if (!this.cam || !this.look || !this.isEdit) return; const R = $('parts').getBoundingClientRect(); this.jobs = [];
    for (const t of this.tiles) { const r = t.b.getBoundingClientRect(); if (r.bottom < R.top - 90 || r.top > R.bottom + 90 || r.right < R.left - 90 || r.left > R.right + 160) continue; const l = t.make(this.look), key = encode(l) + t.view; if (t.key === key) continue; const hit = this.cache.get(key); if (hit) { t.c.getContext('2d').drawImage(hit, 0, 0); t.key = key; } else this.jobs.push({ t, l, key }); }
  }
  studio(gl, env, mobile) {
    this.S = mobile ? 128 : 144; this.gl = gl; const s = this.sc = new THREE.Scene(); s.environment = env; s.environmentIntensity = .75; s.background = new THREE.Color(0xcdeafd); s.add(new THREE.HemisphereLight(0xe6f3ff, 0xd8c49a, 1.7)); const d = new THREE.DirectionalLight(0xfff0d8, 1.9); d.position.set(3, 5, 6); s.add(d);
    this.cam = new THREE.PerspectiveCamera(20, 1, .1, 60); this.model = new Creature(blank(), { detail: mobile ? 9 : 11, shells: mobile ? 10 : 13, paint: 64 }); s.add(this.model.root); this.slow = mobile; this.f = 0;
  }
  shoot() { // one portrait a frame, drawn in a corner of the game canvas before the real frame
    if (!this.jobs.length || (this.slow && ++this.f % 2)) return; const { t, l, key } = this.jobs.shift(), c = this.model, { gl, S, cam } = this; c.setLook(l); c.pos.set(0, 0, 0); c.vel.set(0, 0, 0); c.ground = true; c.anim = ''; c.lookAt = null; c.yaw = t.view === 'back' ? 2.55 : t.view === 'face' ? .02 : .16; for (let i = 0; i < 5; i++) c.update(1 / 24); c.ly = c.lx = 0;
    const H = c.height, B = c.LEG + c.H * .5; let y = H * .5 + .1, h = Math.max(H + .7, c.wide * 2 + .9); if (t.view === 'face') { y = c.LEG + c.H * .6; h = Math.max(1.05, Math.min(1.5, c.H * .66)); } else if (t.view === 'hair') { y = c.LEG + c.H * .8; h = 2.7; } else if (t.view === 'beard') { y = B; h = 1.9; } else if (t.view === 'feet') { y = .5; h = 1.7; }
    const D = h / 2 / Math.tan(cam.fov * Math.PI / 360) + .6; cam.position.set(0, y + D * .1, D); cam.lookAt(0, y, 0);
    const pr = gl.getPixelRatio(), q = S / pr; gl.setViewport(0, 0, q, q); gl.setScissor(0, 0, q, q); gl.setScissorTest(true); gl.render(this.sc, cam); gl.setScissorTest(false); const z = gl.getSize(new THREE.Vector2()); gl.setViewport(0, 0, z.x, z.y);
    const o = el('canvas'); o.width = o.height = S; const x = o.getContext('2d'); x.fillStyle = '#cdeafd'; x.fillRect(0, 0, S, S); x.drawImage(gl.domElement, 0, gl.domElement.height - S, S, S, 0, 0, S, S); this.cache.set(key, o); if (this.cache.size > 260) this.cache.delete(this.cache.keys().next().value); t.c.getContext('2d').drawImage(o, 0, 0); t.key = key;
  }
  play() { this.menu.hidden = true; this.hud.hidden = false; this.editing(false); } wear() { this.menu.hidden = false; this.hud.hidden = true; this.editing(true); }
  editing(on) { this.isEdit = on; this.menu.classList.toggle('edit', on); if (on) this.queue(); else this.jobs = []; }
  room(n, c) { const r = $('room'); r.textContent = n; r.hidden = !n; r.title = `Zwierzaków: ${c}`; } count(n) { $('count').lastElementChild.textContent = n + '/20'; }
  toast(t, ms = 2400) { const o = $('toast'); o.textContent = t; o.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => o.classList.remove('on'), ms); }
  meter(b, s) { const m = $('meter'); m.hidden = b === null; if (b !== null) { m.firstElementChild.textContent = b; m.lastElementChild.textContent = s; } } meterPing() { $('meter').firstElementChild.animate?.([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); }

  addTag(id, n, npc) { this.dropTag(id); const o = el('div', 'tag'), i = el('div'), b = el('div', 'b'), m = el('div', 'n', n); b.hidden = true; i.append(b, m); o.append(i); $('tags').append(o); this.t.set(id, { o, b, m, n, npc, until: 0 }); }
  dropTag(id) { this.t.get(id)?.o.remove(); this.t.delete(id); } rename(id, n) { const t = this.t.get(id); if (t) t.m.textContent = t.n = n; } nameOf(id) { return this.t.get(id)?.n || 'Ktoś'; }
  bubble(id, x, big, ms) { const t = this.t.get(id); if (!t) return; t.b.textContent = x; t.b.className = big ? 'b big' : 'b'; t.b.hidden = true; void t.b.offsetWidth; t.b.hidden = false; t.until = performance.now() + ms; }
  tags(cam, find, on, eye) { const now = performance.now(), W = innerWidth, H = innerHeight; for (const [id, t] of this.t) { const c = find(id); if (!c || !on || !c.root.visible) { t.o.hidden = true; continue; } c.headWorld(this.v); const d = this.v.distanceTo(eye); this.v.project(cam); const far = d > (t.npc ? 16 : 40); if (now > t.until) t.b.hidden = true; t.m.hidden = id === 'me' || (t.npc && !t.b.hidden && false); if (this.v.z > 1 || far || Math.abs(this.v.x) > 1.2) { t.o.hidden = true; continue; } t.o.hidden = false; const s = Math.max(.62, Math.min(1, 12 / d)); t.o.style.transform = `translate(${((this.v.x + 1) / 2 * W).toFixed(1)}px, ${((1 - this.v.y) / 2 * H).toFixed(1)}px) scale(${s.toFixed(3)})`; t.o.style.zIndex = 1000 - (d * 10 | 0); } }
}
