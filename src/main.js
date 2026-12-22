import * as THREE from '../lib/three.module.min.js';
import { World, height, PLACES, WATER, DANCE, ISLAND, LINE, PITCH } from './world.js';
import { Creature } from './creature.js';
import { Player } from './player.js';
import { Balls } from './balls.js';
import { Residents } from './residents.js';
import { Particles } from './fx.js';
import { Sound } from './audio.js';
import { Net } from './net.js';
import { firebase } from './config.js';
import { UI, PHRASES } from './ui.js';
import { decode, encode, blank, cuteLook, randomLook, randomName, cleanName, cleanText, UNLOCKS, NEED_TEXT, PARTS, PRESETS, KEYS, TABS, neutral } from './look.js';

const V = THREE.Vector3, Q = new URLSearchParams(location.search), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const touch = matchMedia('(pointer: coarse)').matches || Q.has('touch'), mobile = touch; document.body.classList.toggle('touch', touch);

// Save
const save = Object.assign({ look: null, name: '', buttons: [], height: 0, king: 0, goals: 0, dance: 0, swim: 0 }, JSON.parse(localStorage.getItem('floofs.save') || '{}'));
const keep = () => localStorage.setItem('floofs.save', JSON.stringify(save));
let look = save.look?.length === KEYS.length ? decode(save.look) : cuteLook(); save.name = cleanName(save.name) || randomName();
const have = (need) => need === 'buttons' ? save.buttons.length : save[need] || 0;
const locked = (part, i) => { const u = UNLOCKS[part + ':' + i]; return u && have(u.need) < u.n ? NEED_TEXT[u.need](u.n) : ''; };
const allowed = (l) => { for (const k of KEYS) if (locked(k, l[k])) l[k] = neutral(k); return l; }; look = allowed(look);

// Renderer
const canvas = document.getElementById('gl'), gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: Q.has('shot') });
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.VSMShadowMap; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, .1, 420), pm = new THREE.PMREMGenerator(gl);
{ const e = new THREE.Scene(); e.background = new THREE.Color(0x9fd0f2); const a = (c, x, y, z, r) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); e.add(m); }; a(0xffffff, 5, 8, 5, 3); a(0xfff0d8, -7, 5, 3, 2); a(0x9ac760, 0, -22, 0, 20); scene.environment = pm.fromScene(e, .03).texture; scene.environmentIntensity = .75; }

const world = new World(scene, mobile), parts = new Particles(scene), snd = new Sound(), net = new Net();
const me = new Player(new Creature(look, { detail: mobile ? 13 : 18, shells: mobile ? 15 : 22 }), world, fx); scene.add(me.c.root);
const residents = new Residents(scene, mobile), peers = new Map(), balls = new Balls(scene, world, net, fx), ui = new UI();
const beat = () => snd.beat(net.now()); me.c.beat = beat;
me.spawn(2.6, 9.2); me.yaw = .15; me.c.ground = true;

// Until the game has its own database, visitors play alone with the residents and see no room buttons.
const solo = !firebase && !Q.get('emu') && !Q.has('local'); document.body.classList.toggle('solo', solo);
let mode = 'menu', camYaw = 0, camPitch = .2, camDist = 7.4, shake = 0, tab = 'animal', room = '', priv = false, king = null, scoreA = 0, scoreB = 0, idleCam = 9;
const inp = { x: 0, z: 0, jump: false, jumpHit: false, bonkHit: false }, keys = new Set(), focus = new V(), eye = new V(0, 5, 20), tgt = new V(), _v = new V(), _h = new V();

// ---------- effects ----------
function fx(k, a, b, c) {
  const p = me.pos, sand = p.z < -24 ? 0xf6dfae : 0xb5dc7c;
  if (k === 'jump') { snd.play('jump', .5, 1.1, p); parts.ring(p.x, p.y, p.z, 7, 2, sand, .22); } else if (k === 'puff') snd.play('puff', .3, 1.2, p); else if (k === 'whoosh') snd.play('whoosh', .55, .9, p);
  else if (k === 'land') { if (a > 4) { snd.play('land', Math.min(.8, a * .05), 1, p); parts.ring(p.x, p.y, p.z, 8, 2.4, sand, .25); } } else if (k === 'bump') { snd.play('land', .5, .9, p); if (a > 9) shake = .2; }
  else if (k === 'boing') { snd.play('boing', .8, .75, p); snd.play('jump', .3, .6, p); } else if (k === 'perfect') { snd.play('coin', .35, .7 + Math.min(1, me.chain * .07), p); snd.play('boing', .7, .7, p); parts.ring(p.x, p.y, p.z, 10, 4, 0xffd34a, .2, 3); ui.meterPing(); }
  else if (k === 'slam') { snd.play('slam', 1, .9, p); shake = .55; parts.ring(p.x, p.y, p.z, 26, 7, sand, .4, 2.5, .8); balls.blast(p.x, p.z, 5.5, 12); net.event('z', p.x, p.z); slamAt(p.x, p.z, me); }
  else if (k === 'splash') { const s = clamp((a || 4) / 12, .3, 1.4); snd.play('splash', .4 + s * .5, 1.15 - s * .25, p); parts.splash(p.x, WATER, p.z, s); if (mode === 'play' && !save.swim) { save.swim = 1; unlocked(); } }
  else if (k === 'hot') { snd.play('fail', .6); me.c.gape = .7; parts.ring(p.x, p.y + .6, p.z, 16, 3, 0xff8a2f, .25, 5, .8, -1); ui.toast('Aua! Ognisko grzeje.'); }
  else if (k === 'head') { snd.play('boing', .9, .9, p); squeak(a); if (!a.npc) net.event('h', a.id); }
  else if (k === 'bonk') { snd.play('slam', .7, 1.35, p); squeak(a); shake = .22; parts.ring((p.x + a.c.pos.x) / 2, p.y + 1, (p.z + a.c.pos.z) / 2, 12, 4, 0xfff3c4, .24, 2, .4); if (a.npc) residents.knock(a, b, c); else net.event('k', a.id, b, c); }
  else if (k === 'nudge') { snd.play('land', .4, 1.2, p); if (Math.random() < .5) squeak(a); }
  else if (k === 'chain') { if (a > 2) { ui.toast(a > save.height ? `Nowy rekord: ${a.toFixed(1)} m` : `${a.toFixed(1)} m`); if (a > save.height) { save.height = Math.round(a * 10) / 10; net.record(save.name, save.height); snd.play('win', .4); unlocked(); } } }
  else if (k === 'kick') snd.play('kick', Math.min(1, .3 + b * .05), 1.2, a.pos); else if (k === 'ballhit') snd.play('boing', Math.min(.5, b * .04), 1.2, a.pos);
  else if (k === 'gulp') { snd.play('gulp', .8, .8, p); me.ball = true; me.c.gape = .3; me.c.blob.dent(_v.set(0, .3, 1), 2.5); } else if (k === 'spit') { snd.play('gulp', .9, 1.4, p); me.ball = false; me.c.gape = .35; me.c.blob.squashV += 5; } else if (k === 'lost') me.ball = false; else if (k === 'nothing') { me.c.gape = .35; snd.voice(me.c.pitch, .4, null, 2); }
  else if (k === 'goal') { net.goal(a); net.event('g', a); goal(a); save.goals++; unlocked(); }
}
const squeak = (o) => snd.voice(o.c.pitch * 1.5, .5, o.c.pos, 1);
function slamAt(x, z, by) { for (const r of residents.list) push(r, x, z, (dx, dz, k) => residents.knock(r, dx, dz, k)); if (by !== me) push(me, x, z, (dx, dz, k) => { if (me.ground) me.knock(dx, dz, k * .7); }); }
function push(o, x, z, f) { const p = o.c.pos, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < 4.6 && d > .05) { const k = 1 - d / 5.5; o.c.hit(_v.set(dx / d, 0, dz / d), 8 * k); f(dx / d, dz / d, k); } }
function goal(side) { const x = PITCH.x + (side === 'b' ? -1 : 1) * PITCH.hx; parts.confetti(x, 2, PITCH.z, 90); snd.play('whistle', .6, 1, _v.set(x, 0, PITCH.z)); snd.play('cheer', .7, 1, _v); if (Math.hypot(me.pos.x - PITCH.x, me.pos.z - PITCH.z) < 26) ui.toast(side === 'a' ? 'Gol dla niebieskich!' : 'Gol dla czerwonych!'); }
let known = new Set(Object.keys(UNLOCKS).filter((k) => !locked(...k.split(':'))));
function unlocked() { keep(); for (const k of Object.keys(UNLOCKS)) { const [p, i] = k.split(':'); if (!known.has(k) && !locked(p, i)) { known.add(k); ui.toast(`Nowe ubranko: ${PARTS[p].opts[i]}. Zajrzyj do szafy.`, 4200); snd.play('win', .5); parts.confetti(me.pos.x, me.pos.y + 2.4, me.pos.z, 40); } } }

// ---------- network ----------
net.on('join', (p) => { for (const b of balls.list) b.sent = 0; // show the newcomer where the balls are
  const c = new Creature(decode(p.l), { detail: mobile ? 9 : 13, shells: mobile ? 9 : 15, paint: 96 }); c.beat = beat; scene.add(c.root); const o = { id: p.id, c, p, s: {}, touch: 0, solid: false, spin: 0 }; peers.set(p.id, o); ui.addTag(p.id, cleanName(p.n) || 'Zwierzak'); if (mode === 'play') ui.toast(`${cleanName(p.n) || 'Ktoś'} wpada do Gzowa`); roomPill(); })
  .on('leave', (id) => { const o = peers.get(id); if (!o) return; o.c.dispose(); peers.delete(id); ui.dropTag(id); roomPill(); })
  .on('look', (p) => { peers.get(p.id)?.c.setLook(decode(p.l)); ui.rename(p.id, cleanName(p.n) || 'Zwierzak'); })
  .on('chat', (p, t) => { const o = peers.get(p.id); if (o && (priv || PHRASES.includes(t) || Object.values(EMO).includes(t))) bubble(o, cleanText(t)); }) // strangers can only use the ready-made lines
  .on('event', (p, k, a) => {
    const o = peers.get(p.id); if (!o) return;
    if (k === 'k') { const x = clamp(+a[1] || 0, -1, 1), z = clamp(+a[2] || 0, -1, 1), t = a[0] === net.id ? me : peers.get(a[0]); if (t) { t.c.hit(_v.set(x, 0, z), 8); snd.play('slam', .7, 1.35, t.c.pos); parts.ring(t.c.pos.x, t.c.pos.y + 1, t.c.pos.z, 12, 4, 0xfff3c4, .24, 2, .4); } if (t === me) { me.knock(x, z); shake = .35; snd.voice(me.c.pitch * 1.5, .6, null, 1); } }
    else if (k === 'h') { const t = a[0] === net.id ? me : peers.get(a[0]); if (t) { t.c.blob.squashV -= 9; snd.play('boing', .8, .9, t.c.pos); } }
    else if (k === 'z') { const x = +a[0] || 0, z = +a[1] || 0; if (Math.hypot(x - o.c.pos.x, z - o.c.pos.z) < 5) { snd.play('slam', 1, .9, o.c.pos); parts.ring(x, o.c.pos.y, z, 24, 7, 0xd9dca8, .4, 2.5, .8); slamAt(x, z, o); } }
    else if (k === 'g') goal(a[0]);
  })
  .on('ball', (i, s) => balls.recv(i, s)).on('top', (l) => world.drawTop('Najwyżej na linie', l.map((r) => ({ n: cleanName(r.n) || 'Zwierzak', v: +r.v || 0 }))))
  .on('score', (k, v) => { if (k === 'a') scoreA = v; else scoreB = v; world.drawScore(scoreA, scoreB); if (v >= 10) { if (mode === 'play') { ui.toast(k === 'a' ? 'Niebiescy wygrywają mecz!' : 'Czerwoni wygrywają mecz!', 4000); parts.confetti(PITCH.x, 6, PITCH.z, 120); } if (net.isHost()) setTimeout(() => { net.kv.set('g/a', 0); net.kv.set('g/b', 0); }, 3000); } });
const roomPill = () => ui.room(priv ? `Pokój ${room}` : '', peers.size + 1);
function bubble(o, t) { if (!t) return; const big = [...t].length <= 2; ui.bubble(o === me ? 'me' : o.id, t, big, big ? 2600 : 2600 + t.length * 60); o.c.talk = big ? .3 : Math.min(2, .4 + t.length * .04); snd.voice(o.c.pitch, .4, o === me ? null : o.c.pos, big ? 1 : Math.min(9, 2 + t.length / 5)); }

// ---------- menu and wardrobe ----------
const undo = []; let turn = 0, saveT = 0;
function wear(l, { noise = 'rustle', from = null } = {}) { if (from !== 'slide') { undo.push(look); if (undo.length > 40) undo.shift(); } look = allowed({ ...l }); me.c.setLook(look); me.c.blob.squashV += from === 'slide' ? 1.2 : 5; me.c.blob.pop?.(from === 'slide' ? .3 : 1); if (noise) snd.play(noise, .5); clearTimeout(saveT); saveT = setTimeout(() => { save.look = encode(look); keep(); }, 300); ui.sync(look, undo.length); }
const BACK = new Set(['tail', 'tailS', 'butt']), hello = () => snd.voice(me.c.pitch, .5, null, 3);
const paintMenu = () => ui.build(tab, look, locked, {
  pick(k, i, why) { if (why) { ui.toast(why); snd.play('fail', .4); return; } wear({ ...look, [k]: i }, { noise: k === 'species' ? 'gulp' : 'rustle' }); if (k === 'species') hello(); else if (Math.random() < .3) { me.emote(['laugh', 'cheer', 'wave'][Math.random() * 3 | 0]); hello(); } if (BACK.has(k) || (k === 'body' && i > 3)) turn = 2.2; },
  slideStart() { undo.push(look); },
  slide(k, v) { wear({ ...look, [k]: v }, { noise: null, from: 'slide' }); snd.play('tick', .25, .6 + v * .05); if (k === 'voice') hello(); if (BACK.has(k)) turn = 1.6; },
  preset(p) { wear(blank(p), { noise: 'gulp' }); hello(); me.emote('cheer'); },
}, undo.length);
ui.onTab = (t) => { tab = t; snd.play('tick', .5); paintMenu(); };
ui.undo.onclick = () => { const l = undo.pop(); if (!l) return; const n = undo.length; wear(l); undo.length = n; ui.sync(look, n); };
ui.plain.onclick = () => { const l = { ...look }; for (const k of TABS.find((t) => t.id === tab).keys) if (k !== 'species' && k in l) l[k] = neutral(k); wear(l); };
ui.name.value = save.name; const readName = () => { const n = cleanName(ui.name.value); if (!n) { ui.toast('To imię nie przejdzie, wymyśl inne'); ui.name.value = save.name; return false; } save.name = n; ui.name.value = n; keep(); return true; };
ui.edit.onclick = () => { ui.editing(true); snd.play('tick', .5); }; ui.done.onclick = () => { if (mode === 'wear') enter(); else { ui.editing(false); tab = 'animal'; paintMenu(); snd.play('coin', .3); } };
ui.dice2.onclick = ui.dice.onclick = () => { wear(randomLook(), { noise: 'gulp' }); hello(); me.emote(Math.random() < .5 ? 'laugh' : 'cheer'); };
ui.rename2.onclick = () => { ui.name.value = save.name = randomName(); keep(); snd.play('tick', .5); };
const code = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUWZ'[Math.random() * 20 | 0]).join('');
async function enter(r) {
  if (!readName()) return; snd.start(); if (mode === 'wear') { net.profile({ n: save.name, l: encode(look) }); ui.play(); mode = 'play'; ui.rename('me', save.name); snd.play('coin', .3); return; }
  if (mode !== 'menu') return; mode = 'joining'; ui.go.textContent = 'Wchodzę…'; save.look = encode(look); keep(); priv = !!r;
  const kind = await net.connect(), lost = kind === 'local' && !solo && !Q.has('local');
  if (lost && priv) { net.kv = null; mode = 'menu'; ui.go.textContent = 'Graj'; ui.toast('Brak połączenia. Spróbuj za chwilę.', 4000); return; }
  room = await net.join(r, { n: save.name, l: encode(look) }); if (priv) history.replaceState(null, '', '?pokoj=' + room); ui.addTag('me', save.name); ui.play(); mode = 'play'; roomPill(); ui.free(priv); me.vel.y = 9; me.ground = false; camYaw = 0; snd.play('win', .35); if (save.height) net.record(save.name, save.height);
  setTimeout(() => ui.toast(lost ? 'Brak połączenia, grasz solo' : priv ? `Kod pokoju: ${room}. Wyślij znajomym.` : touch ? 'Idź do ogniska i zagadaj!' : 'WASD chodzi, spacja skacze, Shift wali z bańki', 5000), 700);
}
// Play goes to the room in the code field (an invite link fills it in), or to a public one when it is empty.
const typed = () => { const c = ui.code.value.trim().toUpperCase(); if (solo || !c || /^[A-Z]{4}$/.test(c)) enter(solo ? '' : c); else ui.toast('Kod to 4 litery'); };
ui.go.onclick = typed; ui.mk.onclick = () => enter(code()); ui.jn.onsubmit = (e) => { e.preventDefault(); ui.code.value.trim() ? typed() : ui.toast('Wpisz kod od znajomego'); };
if (Q.get('pokoj')) ui.code.value = Q.get('pokoj').toUpperCase().slice(0, 4);
ui.bWear.onclick = () => { if (mode !== 'play') return; mode = 'wear'; me.anim = ''; ui.wear(); paintMenu(); }; ui.bHelp.onclick = () => ui.help.showModal(); ui.bSnd.onclick = () => ui.bSnd.setAttribute('aria-pressed', snd.toggle()); ui.bSnd.setAttribute('aria-pressed', snd.on);
const EMO = { wave: '👋', dance: '', laugh: '😂', sit: '', sleep: '💤', love: '❤️', cheer: '🎉' };
ui.onEmote = (a) => { if (mode !== 'play') return; me.emote(a); snd.play('tick', .4); if (EMO[a] && me.anim) { net.chat(EMO[a]); bubble(me, EMO[a]); } if (a === 'cheer') { snd.play('cheer', .3, 1.3); parts.confetti(me.pos.x, me.pos.y + 2.3, me.pos.z, 24); } if (a === 'laugh') snd.voice(me.c.pitch * 1.2, .5, null, 9); };
ui.onSay = (t) => { t = cleanText(t); if (!t) return; net.chat(t); bubble(me, t); };

// ---------- input ----------
const typing = () => /INPUT/.test(document.activeElement?.tagName) || ui.help.open;
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { ui.closeSay(); if (ui.isEdit) ui.done.onclick(); return; } if (typing() || e.metaKey || e.ctrlKey) return; if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (mode !== 'play') { if (e.code === 'Enter') enter(''); return; }
  if (e.code === 'Space') inp.jumpHit = true; if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') inp.bonkHit = true; if (e.code === 'KeyE') balls.gobble(me); if (/^Digit[1-7]$/.test(e.code)) ui.onEmote(['wave', 'dance', 'laugh', 'sit', 'sleep', 'love', 'cheer'][+e.code[5] - 1]); if (e.code === 'KeyT' || e.code === 'Enter') { e.preventDefault(); ui.openSay(); }
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const ptr = new Map(), stick = document.getElementById('stick'), knob = stick.firstElementChild; let stickId = null; const st = { x: 0, z: 0, jump: false };
canvas.addEventListener('pointerdown', (e) => { snd.start(); ui.closeSay(); document.activeElement?.blur(); canvas.setPointerCapture(e.pointerId); if (touch && mode === 'play' && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .4 && stickId === null) { stickId = e.pointerId; moveStick(e); } else ptr.set(e.pointerId, [e.clientX, e.clientY]); });
canvas.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) return moveStick(e); const p = ptr.get(e.pointerId); if (!p) return; const k = touch ? .0072 : .0052; if (mode === 'menu' || mode === 'wear') me.yaw += (e.clientX - p[0]) * .01; else { camYaw -= (e.clientX - p[0]) * k; camPitch = clamp(camPitch + (e.clientY - p[1]) * k, -.12, 1.25); idleCam = 0; } p[0] = e.clientX; p[1] = e.clientY; });
const up = (e) => { ptr.delete(e.pointerId); if (e.pointerId === stickId) { stickId = null; st.x = st.z = 0; knob.style.transform = ''; } }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
function moveStick(e) { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 46, z = (e.clientY - r.top - r.height / 2) / 46; const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; } st.x = x; st.z = z; knob.style.transform = `translate(${x * 40}px, ${z * 40}px)`; }
for (const b of document.querySelectorAll('#touch button')) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('on'); snd.start(); if (b.dataset.k === 'jump') { inp.jumpHit = true; st.jump = true; } else if (b.dataset.k === 'bonk') inp.bonkHit = true; else balls.gobble(me); }); const f = () => { b.classList.remove('on'); if (b.dataset.k === 'jump') st.jump = false; }; b.addEventListener('pointerup', f); b.addEventListener('pointercancel', f); b.addEventListener('pointerleave', f); }
canvas.addEventListener('wheel', (e) => { camDist = clamp(camDist + e.deltaY * .006, 4.2, 13); }, { passive: true });

// ---------- quality: measured, never guessed ----------
const Q_LEVELS = mobile ? [[1, .5], [1.25, .65], [1.6, .85], [2, 1]] : [[.8, .5], [1, .65], [1.25, .8], [1.5, 1], [2, 1]]; let ql = Q.has('q') ? +Q.get('q') : mobile ? 2 : 3, acc = 0, cnt = 0, good = 0, qFix = Q.has('q');
function quality() { const [d, f] = Q_LEVELS[ql]; gl.setPixelRatio(Math.min(d, devicePixelRatio || 1, d)); fur = f; me.c.setQuality(Math.max(.7, f)); resize(); } let fur = 1;
function resize() { const w = innerWidth, h = innerHeight; gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < .8 ? 58 : 45; cam.updateProjectionMatrix(); parts.h.value = h * gl.getPixelRatio() * .9; } addEventListener('resize', resize);
function pace(dt) { if (qFix || document.hidden || mode !== 'play' || dt > .25) return; acc += dt; cnt++; if (acc < 1.6) return; const f = cnt / acc; acc = cnt = 0; if (f < 43 && ql > 0) { ql--; good = 0; quality(); } else if (f > 57 && ql < Q_LEVELS.length - 1 && !quality.cap) { if (++good > 5) { good = 0; ql++; quality(); quality.up = performance.now(); } } if (f < 43 && quality.up && performance.now() - quality.up < 8000) quality.cap = true; }

// ---------- loop ----------
const others = []; let danceT = 0;
function tick(dt, now) {
  const play = mode === 'play'; if (play && !typing()) { inp.x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + st.x; inp.z = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + st.z; inp.jump = keys.has('Space') || st.jump; } else inp.x = inp.z = 0, inp.jump = inp.jumpHit = inp.bonkHit = false;
  if (tick.bot) tick.bot(inp, dt); world.setTime(Q.has('t') ? +Q.get('t') * 720000 : net.now()); others.length = 0;
  for (const o of peers.values()) {
    const s = net.sample(o.p, o.s), c = o.c; if (!s) continue; o.touch -= dt; const far = Math.hypot(s.x - c.pos.x, s.z - c.pos.z) > 6; c.pos.set(s.x, s.y, s.z); c.vel.set(s.vx, s.vy, s.vz); if (far) c.pv.copy(c.vel); let dy = s.yaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * Math.min(1, dt * 18); c.ground = !!(s.fl & 1); c.puff = !!(s.fl & 2); c.swim = !!(s.fl & 4); c.ball = !!(s.fl & 8); if (s.fl & 16) c.spin = (c.spin + dt * 15) % 6.283; else c.spin = 0; c.anim = s.an; o.kt = s.kt;
    o.gone = performance.now() - o.p.seen > 14000; c.root.visible = !o.gone; if (!o.gone) others.push(o);
  }
  for (const r of residents.list) others.push(r);
  me.update(dt, inp, camYaw, others); inp.jumpHit = inp.bonkHit = false; residents.update(dt, me, (x, z, y) => world.support(x, z, y, 0).y, (r, t) => { if (play) bubble(r, t); }, beat);
  // Eyes go to whoever is close
  let nd = 7, no = null; for (const o of others) { const d = o.c.pos.distanceTo(me.pos); if (d < nd) { nd = d; no = o; } if (!o.npc) o.c.lookAt = d < 7 ? me.c.headWorld(o.l || (o.l = new V()), -.7) : null; } me.c.lookAt = mode === 'menu' || mode === 'wear' ? cam.position : no ? no.c.headWorld(_h, -.7) : null;
  me.c.update(dt); const hold = new Map();
  for (const o of others) { const d = o.c.pos.distanceTo(cam.position), n = d < 34; o.c.setQuality(fur * clamp(1.25 - d / 30, .35, 1)); o.c.blob.lite = true; o.c.update(dt, n); hold.set(o.id, o.c.pos); }
  balls.update(dt, me, hold, now); if (!me.ball && balls.mine) balls.mine.held = false, balls.mine = null;
  // King of the island
  let k = me.kingT > 1 ? me : null, kt = me.kingT; for (const o of peers.values()) if (!o.gone && o.kt > Math.max(1, kt)) { k = o; kt = o.kt; } if (k !== king) { king?.c.setCrown(false); king = k; king?.c.setCrown(true); if (king && play && Math.hypot(me.pos.x - ISLAND.x, me.pos.z - ISLAND.z) < 30) ui.toast(king === me ? 'Jesteś królem wyspy!' : `${ui.nameOf(king.id)} jest królem wyspy`); if (king === me) snd.play('win', .4); } if (king === me && me.kingT > save.king) { const b = Math.floor(save.king); save.king = me.kingT; if (Math.floor(me.kingT) !== b) unlocked(); }
  if (play && me.anim === 'dance' && Math.abs(me.pos.x - DANCE.x) < DANCE.h && Math.abs(me.pos.z - DANCE.z) < DANCE.h) { danceT += dt; if (danceT > 4 && !save.dance) { save.dance = 1; unlocked(); } }
  if (play) world.buttons.forEach((b, i) => { if (b.userData.got = save.buttons.includes(i)) b.visible = false; else if ( _v.copy(me.pos).setY(me.pos.y + 1).distanceTo(b.position) < 1.75) { save.buttons.push(i); snd.play('coin', .7); parts.confetti(b.position.x, b.position.y, b.position.z, 18); ui.count(save.buttons.length); ui.toast(save.buttons.length === 20 ? 'Masz wszystkie guziki!' : `Guzik ${save.buttons.length} z 20`); unlocked(); } });
  if (me.chain) ui.meter(me.apex.toFixed(1) + ' m', me.chain < 3 ? 'Hop dokładnie przy linie!' : `Seria ${me.chain}`); else if (king === me) ui.meter(Math.floor(me.kingT) + ' s', 'na tronie'); else ui.meter(null);
  if (Math.random() < dt * 9) parts.add((Math.random() - .5) * .6, 1.4, (Math.random() - .5) * .6, (Math.random() - .5) * .5, 1.6 + Math.random(), (Math.random() - .5) * .5, .07, 1.6, 0xffb84a, -.6); if (Math.random() < dt * 1.3) parts.add(world.smoke.x, world.smoke.y, world.smoke.z, .25, .8, .1, .7, 3.4, 0xf4eee6, -.05);
  if (me.swim && Math.hypot(me.vel.x, me.vel.z) > 1.5 && Math.random() < dt * 16) parts.add(me.pos.x, WATER + .05, me.pos.z, (Math.random() - .5) * 2, 1.5, (Math.random() - .5) * 2, .2, .5, 0xe8fbff, 8);
  parts.update(dt);

  // Camera
  if (mode === 'menu' || mode === 'joining' || mode === 'wear') {
    const land = innerWidth > innerHeight, ed = ui.isEdit, side = ed && (innerWidth > 820 && land || innerHeight < 560), a = mode === 'wear' ? camYaw : 0, H = me.c.height + (look.hat || look.hair ? .45 : 0) + (look.ears === 4 || look.ears === 7 || (look.species === 3 && !look.ears) ? .7 : 0); turn -= dt;
    const zoom = turn > 0 ? 0 : !ed ? 0 : tab === 'face' ? 1 : tab === 'hair' ? .55 : 0, fit = Math.max(land ? 6.2 : 9, H * (land ? 2.35 : 4)) * (ed ? 1 : .98), d = fit + ((land ? 4.4 : 7) - fit) * zoom, cy = H * .5 + (me.c.LEG + me.c.H * (tab === 'hair' ? .75 : .62) - H * .5) * zoom;
    if (!ptr.size) { let q = a + (turn > 0 ? 2.5 : .12) - me.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); me.yaw += q * Math.min(1, dt * (turn > 0 ? 7 : 3)); }
    const sx = side ? d * .27 : 0, sy = cy - (side ? .05 : ed ? d * .27 : d * (land ? .03 : .1)); tgt.set(me.pos.x + Math.cos(a) * sx, me.pos.y + sy, me.pos.z - Math.sin(a) * sx); _v.set(tgt.x + Math.sin(a) * d, me.pos.y + cy + (ed ? .5 : .1), tgt.z + Math.cos(a) * d); const k2 = 1 - Math.exp(-6 * dt); focus.lerp(tgt, k2); eye.lerp(_v, k2);
  } else {
    idleCam += dt; const sp = Math.hypot(me.vel.x, me.vel.z); if (sp > 2 && idleCam > 1.4 && !me.chain) { const f = Math.sin(Math.atan2(me.vel.x, me.vel.z) - camYaw - Math.PI); camYaw += f * dt * .55 * Math.min(1, sp / 7); }
    const air = me.chain ? clamp(me.pos.y * .5, 0, 7) : 0, d = camDist + air, y = me.pos.y + clamp(me.c.height * .6, 1.2, 1.9); tgt.set(me.pos.x, me.chain ? Math.max(2.5, y - 1) : y, me.pos.z); focus.x += (tgt.x - focus.x) * (1 - Math.exp(-14 * dt)); focus.z += (tgt.z - focus.z) * (1 - Math.exp(-14 * dt)); focus.y += (tgt.y - focus.y) * (1 - Math.exp(-(me.chain ? 12 : 8) * dt));
    const cp = Math.cos(camPitch), ex = focus.x + Math.sin(camYaw) * cp * d, ez = focus.z + Math.cos(camYaw) * cp * d; eye.set(ex, Math.max(focus.y + Math.sin(camPitch) * d, height(ex, ez) + .7, WATER + .5), ez);
  }
  shake = Math.max(0, shake - dt * 1.8); cam.position.copy(eye); if (shake) cam.position.add(_v.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(shake * .5)); cam.lookAt(focus);
  world.update(dt, me.pos, beat(), cam.position); snd.update(me.pos.x, me.pos.z, camYaw, { fire: Math.hypot(me.pos.x, me.pos.z), dance: Math.hypot(me.pos.x - DANCE.x, me.pos.z - DANCE.z), shore: me.pos.z + 32 }, net.now()); net.state({ pos: me.pos, vel: me.vel, yaw: me.yaw, flags: me.flags, anim: me.anim, kingT: me.kingT }, now);
  ui.tags(cam, (id) => id === 'me' ? me.c : id.startsWith('npc:') ? residents.list.find((r) => r.id === id).c : peers.get(id)?.c, mode === 'play', cam.position);
}
me.c.onStep = (sp) => { if (mode === 'play') snd.play('step', .1 + sp * .012, 1.15); };
for (const r of residents.list) ui.addTag(r.id, r.name, true);

let last = performance.now();
function frame(now) { requestAnimationFrame(frame); if (frame.manual) return; const real = (now - last) / 1000; last = now; let dt = Math.min(real, .1); pace(real); while (dt > 0) { const s = Math.min(dt, 1 / 30); tick(s, now); dt -= s; } if (mode !== 'play') ui.shoot(); gl.render(scene, cam); }

quality(); ui.count(save.buttons.length);
const G = window.G = { me, world, net, peers, residents, balls, cam, gl, scene, tick, frame, save, snd, ui, render: () => gl.render(scene, cam), step(n, dt = 1 / 60) { for (let i = 0; i < n; i++) tick(dt, performance.now()); gl.render(scene, cam); }, enter, set(o) { if ('yaw' in o) camYaw = o.yaw; if ('pitch' in o) camPitch = o.pitch; if ('dist' in o) camDist = o.dist; }, get ql() { return ql; }, get look() { return look; }, wear, tab: (t) => ui.onTab(t), get mode() { return mode; } };
document.fonts.load('600 20px Fredoka', 'Aą').finally(() => { world.drawScore(0, 0); world.drawTop('Najwyżej na linie', []); });
setTimeout(() => { focus.copy(me.pos); for (let i = 0; i < 40; i++) tick(1 / 30, performance.now()); ui.studio(gl, scene.environment, mobile); paintMenu(); gl.render(scene, cam); document.body.classList.remove('loading'); ui.menu.hidden = false; window.ready = 1; last = performance.now(); requestAnimationFrame(frame); }, 30);
