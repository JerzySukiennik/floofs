// Networking. A tiny key-value layer (set / remove / watch) with two backends:
// Firebase RTDB for the real thing and BroadcastChannel for local play.
import { firebase, ROOT, SDK, ROOM_CAP } from './config.js';

const Q = new URLSearchParams(location.search);
export const ANIMS = ['', 'wave', 'dance', 'laugh', 'sit', 'sleep', 'love', 'cheer'];

class LocalKV {
  constructor() { this.data = {}; this.w = []; this.mine = new Set(); this.offset = 0; this.kind = 'local'; }
  async open(room) {
    this.ch = new BroadcastChannel('floofs-' + room); this.ch.onmessage = ({ data: m }) => {
      if (m.t === 'hi') { for (const k in this.data) this.ch.postMessage({ t: 's', k, v: this.data[k] }); } else if (m.t === 's') this.apply(m.k, m.v);
    };
    this.ch.postMessage({ t: 'hi' }); addEventListener('pagehide', () => this.close()); await new Promise((r) => setTimeout(r, 120));
  }
  close() { for (const k of this.mine) for (const q in this.data) if (q.startsWith(k)) this.ch.postMessage({ t: 's', k: q, v: null }); this.ch.close(); }
  apply(k, v) { const had = k in this.data; if (v === null) { if (!had) return; delete this.data[k]; } else this.data[k] = v; for (const [p, f] of this.w) if (k.startsWith(p)) f(k.slice(p.length).split('/'), v); }
  set(k, v) { this.apply(k, v); this.ch.postMessage({ t: 's', k, v }); }
  watch(p, f) { p += '/'; this.w.push([p, f]); for (const k in this.data) if (k.startsWith(p)) f(k.slice(p.length).split('/'), this.data[k]); }
  own(k) { this.mine.add(k); }
  add(k, n) { this.set(k, (this.data[k] || 0) + n); }
  async count() { return 0; }
  top(v) { const t = JSON.parse(localStorage.getItem('floofs.top') || '{}'); if (v && (!t[v.id] || t[v.id].v < v.v)) { t[v.id] = { n: v.n, v: v.v }; localStorage.setItem('floofs.top', JSON.stringify(t)); } this.onTop?.(Object.values(t)); }
  watchTop(f) { this.onTop = f; this.top(); }
}

class FireKV {
  constructor(cfg, emu) { this.cfg = cfg; this.emu = emu; this.offset = 0; this.kind = 'online'; }
  async init() {
    const [a, d] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-database.js')]); this.d = d;
    this.db = d.getDatabase(a.initializeApp(this.cfg)); if (this.emu) d.connectDatabaseEmulator(this.db, '127.0.0.1', +this.emu);
    d.onValue(d.ref(this.db, '.info/serverTimeOffset'), (s) => { this.offset = s.val() || 0; });
    await Promise.race([new Promise((r) => { const off = d.onValue(d.ref(this.db, '.info/connected'), (s) => { if (s.val()) { r(); setTimeout(() => off(), 0); } }); }), new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 9000))]);
  }
  r(k) { return this.d.ref(this.db, `${ROOT}/rooms/${this.room}/${k}`); }
  // The database is shared with other games, so a tab left in the background gives its connection back.
  async open(room) {
    this.room = room; let t = 0, off = false;
    document.addEventListener('visibilitychange', () => { clearTimeout(t); if (document.hidden) t = setTimeout(() => { off = true; this.d.goOffline(this.db); }, 45000); else if (off) { off = false; this.d.goOnline(this.db); } });
  }
  set(k, v) { this.d.set(this.r(k), v).catch(() => {}); }
  add(k, n) { this.d.set(this.r(k), this.d.increment(n)).catch(() => {}); }
  own(k) { this.d.onDisconnect(this.r(k)).remove(); this.d.onValue(this.d.ref(this.db, '.info/connected'), (s) => { if (s.val()) { this.d.onDisconnect(this.r(k)).remove(); this.back?.(); } }); addEventListener('pagehide', () => this.d.remove(this.r(k))); }
  watch(p, f) { // two-level tree: child/field
    const { onChildAdded, onChildChanged, onChildRemoved } = this.d, r = this.r(p), last = {};
    const emit = (s) => { const v = s.val(), k = s.key; if (v && typeof v === 'object') { const o = last[k] || {}; for (const q in v) if (o[q] !== v[q]) f([k, q], v[q]); last[k] = v; } else f([k], v); };
    onChildAdded(r, emit); onChildChanged(r, emit); onChildRemoved(r, (s) => { delete last[s.key]; f([s.key], null); });
  }
  async count(room) { const s = await this.d.get(this.d.ref(this.db, `${ROOT}/rooms/${room}/p`)); return s.size ?? 0; }
  top(v) { const r = this.d.ref(this.db, `${ROOT}/top/${v.id}`); this.d.get(r).then((s) => { if (!s.exists() || s.val().v < v.v) this.d.set(r, { n: v.n, v: v.v }); }).catch(() => {}); }
  watchTop(f) { const { query, ref, orderByChild, limitToLast, onValue } = this.d; onValue(query(ref(this.db, `${ROOT}/top`), orderByChild('v'), limitToLast(6)), (s) => { const l = []; s.forEach((c) => { l.push(c.val()); }); f(l); }); }
}

const r2 = (x) => Math.round(x * 100) / 100;

export class Net {
  constructor() {
    this.id = Math.random().toString(36).slice(2, 10); let u = localStorage.getItem('floofs.uid'); if (!u) localStorage.setItem('floofs.uid', u = Math.random().toString(36).slice(2, 12)); this.uid = u;
    this.peers = new Map(); this.h = {}; this.seq = 0; this.sent = 0; this.last = ''; this.ready = false;
  }
  on(k, f) { this.h[k] = f; return this; }
  now() { return Date.now() + (this.kv?.offset || 0); }

  async connect() {
    const emu = Q.get('emu'), cfg = emu ? { projectId: 'demo-floofs', databaseURL: `http://127.0.0.1:${emu}?ns=demo-floofs-default-rtdb` } : firebase;
    if (cfg && !Q.has('local')) { try { const k = new FireKV(cfg, emu); await k.init(); this.kv = k; } catch (e) { console.warn('offline', e.message); } }
    this.kv ||= new LocalKV(); return this.kv.kind; // 'local' although a server is set means there is no connection
  }

  async join(room, me) {
    const kv = this.kv; if (!room) { room = 'gzowo1'; for (let i = 1; i <= 9; i++) if (await kv.count('gzowo' + i).catch(() => 0) < ROOM_CAP) { room = 'gzowo' + i; break; } }
    this.room = room; this.me = me; await kv.open(room); const base = 'p/' + this.id; kv.own(base);
    const hello = () => { kv.set(base + '/n', this.me.n); kv.set(base + '/l', this.me.l); this.last = ''; }; kv.back = hello; hello();
    kv.watch('p', ([id, f], v) => {
      if (id === this.id) return; if (v === null) { if (!f || f === 'n') { this.peers.delete(id); this.h.leave?.(id); } return; }
      let p = this.peers.get(id); if (!p) this.peers.set(id, p = { id, n: '', l: '', buf: [], seen: performance.now(), in: false });
      if (f === 's') { const a = String(v).split(',').map(Number); if (a.length < 11 || a.some((q) => !Number.isFinite(q))) return; p.seen = performance.now(); p.buf.push({ x: a[0], y: a[1], z: a[2], yaw: a[3], vx: a[4], vy: a[5], vz: a[6], fl: a[7], an: ANIMS[a[8]] || '', kt: a[9], t: a[10] }); if (p.buf.length > 12) p.buf.shift(); }
      else if (f === 'n') p.n = String(v).slice(0, 16); else if (f === 'l') { p.l = String(v).slice(0, 48); if (p.in) this.h.look?.(p); }
      else if (f === 'e' && p.in) { const a = String(v).split('|'); if (a[0] !== p.es) { p.es = a[0]; this.h.event?.(p, a[1], a.slice(2)); } } else if (f === 'e') p.es = String(v).split('|')[0];
      else if (f === 'c') { const i = String(v).indexOf('|'), q = String(v).slice(0, i); if (p.in && q !== p.cs) this.h.chat?.(p, String(v).slice(i + 1, i + 82)); p.cs = q; }
      if (!p.in && p.n && p.l && p.buf.length) { p.in = true; this.h.join?.(p); }
    });
    kv.watch('b', ([i], v) => v && this.h.ball?.(+i, String(v))); kv.watch('g', ([k], v) => this.h.score?.(k, v || 0)); kv.watchTop((l) => this.h.top?.(l.filter((r) => r && r.v > 0).sort((a, b) => b.v - a.v)));
    this.ready = true; return room;
  }

  // Sends at most 9 times a second and only when something changed. Alone in a room it only leaves a sign of life.
  state(p, now) {
    if (!this.ready || now - this.sent < (this.peers.size ? this.gap : 4000)) return; const s = [r2(p.pos.x), r2(p.pos.y), r2(p.pos.z), r2(p.yaw), r2(p.vel.x), r2(p.vel.y), r2(p.vel.z), p.flags, ANIMS.indexOf(p.anim), Math.round(p.kingT)].join();
    if (s === this.last && now - this.sent < 4000) return; this.last = s; this.sent = now; this.kv.set(`p/${this.id}/s`, s + ',' + Math.round(this.now()));
  }
  profile(me) { this.me = me; if (this.ready) { this.kv.set(`p/${this.id}/n`, me.n); this.kv.set(`p/${this.id}/l`, me.l); } }
  event(type, ...a) { if (this.ready) this.kv.set(`p/${this.id}/e`, [++this.seq + '' + (Date.now() % 1000), type, ...a.map((x) => typeof x === 'number' ? r2(x) : x)].join('|')); }
  chat(t) { if (this.ready) this.kv.set(`p/${this.id}/c`, ++this.seq + '' + (Date.now() % 1000) + '|' + t); }
  ball(i, s) { if (this.ready && this.peers.size) this.kv.set('b/' + i, s); }
  goal(k) { if (this.ready) this.kv.add('g/' + k, 1); }
  record(n, v) { if (this.ready) this.kv.top({ id: this.uid, n, v: Math.round(v * 10) / 10 }); }

  get gap() { return this.peers.size > 4 ? 160 : 110; } // a crowded room talks a little slower
  // Position of a peer a moment ago, blended between two snapshots.
  sample(p, out) {
    const t = this.now() - this.gap - 60, b = p.buf; if (!b.length) return null; let i = b.length - 1; while (i > 0 && b[i].t > t) i--; const a = b[i], c = b[i + 1];
    if (c && a.t <= t) { const k = Math.min(1, (t - a.t) / Math.max(1, c.t - a.t)), far = Math.hypot(c.x - a.x, c.z - a.z) > 8; if (far) return Object.assign(out, c); let dy = c.yaw - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const m = (q) => a[q] + (c[q] - a[q]) * k; return Object.assign(out, { x: m('x'), y: m('y'), z: m('z'), yaw: a.yaw + dy * k, vx: m('vx'), vy: m('vy'), vz: m('vz'), fl: a.fl, an: a.an, kt: a.kt }); }
    const e = Math.max(0, Math.min(.25, (t - a.t) / 1000)); return Object.assign(out, a, { x: a.x + a.vx * e, z: a.z + a.vz * e, y: a.fl & 1 ? a.y : Math.max(-3, a.y + a.vy * e - 12 * e * e) });
  }
  isHost() { for (const id of this.peers.keys()) if (id < this.id && this.peers.get(id).in) return false; return true; }
}
