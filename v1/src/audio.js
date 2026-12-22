// Sound: recorded one-shots, two ambience beds and a small synth groove for the
// dance floor that follows the server clock, so everyone dances to the same bar.
const FILES = { jump: 3, land: 4, slam: 3, boing: 3, kick: 3, step: 6, gulp: 3, puff: 2, whoosh: 3, cheer: 2, whistle: 0, coin: 3, win: 0, fail: 0, tick: 2, splash: 3, rustle: 4 };
export const BPM = 114;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Sound {
  constructor() { this.buf = {}; this.ctx = null; this.on = localStorage.getItem('floofs.sound') !== '0'; this.ear = [0, 0, 0]; this.next = null; this.danceVol = 0; }

  async start() { // must be called from a user gesture
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = c.createGain(); this.master.gain.value = this.on ? .9 : 0; const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.music.connect(this.lp).connect(this.master);
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
    const load = async (f) => { const r = await fetch('assets/sfx/' + f); return c.decodeAudioData(await r.arrayBuffer()); };
    this.beds = {};
    for (const [k, f] of [['fire', 'fire.m4a'], ['shore', 'shore.m4a'], ['wind', 'wind.m4a']]) load(f).then((b) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = .06; s.loopEnd = b.duration - .06; g.gain.value = 0; s.connect(g).connect(this.master); s.start(); this.beds[k] = g; }).catch(() => {});
    for (const k in FILES) { this.buf[k] = []; for (let i = 1; i <= Math.max(1, FILES[k]); i++) load(FILES[k] ? `${k}_${i}.mp3` : `${k}.mp3`).then((b) => this.buf[k].push(b)).catch(() => {}); }
  }

  toggle() { this.on = !this.on; localStorage.setItem('floofs.sound', this.on ? '1' : '0'); if (this.ctx) this.master.gain.setTargetAtTime(this.on ? .9 : 0, this.ctx.currentTime, .05); return this.on; }

  play(name, vol = 1, rate = 1, pos = null) {
    const L = this.buf[name]; if (!this.ctx || !L?.length || !this.on) return;
    let v = vol, pan = 0;
    if (pos) { const dx = pos.x - this.ear[0], dz = pos.z - this.ear[1], d = Math.hypot(dx, dz); v *= 1 / (1 + (d / 7) ** 2); pan = clamp((dx * Math.cos(this.ear[2]) - dz * Math.sin(this.ear[2])) / 14, -.8, .8); }
    if (v < .015) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = L[Math.random() * L.length | 0]; s.playbackRate.value = rate * (.94 + Math.random() * .12); g.gain.value = v; p.pan.value = pan; s.connect(g).connect(p).connect(this.master); s.start();
  }

  // Every animal talks in its own pitch: short vowel blips.
  voice(pitch, vol, pos, n = 1) {
    if (!this.ctx || !this.on) return; const c = this.ctx, d = pos ? Math.hypot(pos.x - this.ear[0], pos.z - this.ear[1]) : 0, v = vol / (1 + (d / 7) ** 2); if (v < .01) return;
    for (let i = 0; i < n; i++) {
      const t = c.currentTime + i * .09, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), p = pitch * (.85 + Math.random() * .4);
      o.type = 'triangle'; o.frequency.setValueAtTime(p, t); o.frequency.exponentialRampToValueAtTime(p * (Math.random() < .5 ? 1.35 : .72), t + .08); f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 900; f.Q.value = 1.2;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .5, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + .09); o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + .1);
    }
  }

  beat(ms) { return ms / 60000 * BPM; }

  update(x, z, yaw, near, serverMs) {
    this.ear = [x, z, yaw]; if (!this.ctx) return; const c = this.ctx, T = c.currentTime;
    const set = (k, v) => this.beds[k]?.gain.setTargetAtTime(v, T, .3); set('fire', .9 * Math.exp(-near.fire / 6)); set('shore', .8 * Math.exp(-Math.max(0, near.shore) / 12)); set('wind', .22);
    const dv = Math.exp(-near.dance / 11); this.music.gain.setTargetAtTime(dv * .5, T, .2); this.lp.frequency.setTargetAtTime(300 + 14000 * Math.max(0, 1 - near.dance / 16) ** 2, T, .2);
    // Look-ahead scheduler in sixteenths
    const b = this.beat(serverMs) * 4, spb = 60 / BPM / 4; if (this.next === null || Math.abs(this.next - b) > 8) this.next = Math.ceil(b);
    while (this.next < b + .16 / spb) { if (dv > .03) this.step(this.next, Math.max(T, T + (this.next - b) * spb)); this.next++; }
  }

  step(n, t) {
    const s = n % 16, bar = Math.floor(n / 16), ch = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 65]][bar % 4], fill = bar % 8 === 7, f = (m) => 440 * 2 ** ((m - 69) / 12);
    if (s % 4 === 0) this.kick(t); if (s % 8 === 4) this.hit(t, .3, 1800, .13); if (s % 4 === 2) this.hit(t, .16, 8000, .05); if (s % 2 && bar % 2) this.hit(t, .06, 9500, .025); if (fill && s > 11) this.hit(t, .2, 2600, .06);
    const bl = [0, null, null, 0, null, null, 12, null, 0, null, 7, null, null, 0, 10, null][s]; if (bl !== null && bl !== undefined) this.tone(f(ch[0] - 24 + bl), t, .17, 'sawtooth', .28, 420);
    if ([3, 6, 11, 14].includes(s)) for (const m of ch) this.tone(f(m + 12), t, .13, 'square', .045, 2600);
    const mel = [76, null, 79, null, 81, null, null, 79, null, 76, null, 74, null, null, 72, null], mel2 = [72, null, null, 74, null, 76, null, null, 79, null, 76, null, 74, null, null, null], q = (bar % 4 < 2 ? mel : mel2)[s]; if (bar % 8 >= 2 && q) this.tone(f(q), t, .2, 'triangle', .22, 5000);
  }
  tone(fr, t, len, type, v, cut) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = type; o.frequency.value = fr; l.type = 'lowpass'; l.frequency.setValueAtTime(cut, t); l.frequency.exponentialRampToValueAtTime(cut * .4, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(l).connect(g).connect(this.music); o.start(t); o.stop(t + len + .02); }
  kick(t) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(44, t + .11); g.gain.setValueAtTime(.85, t); g.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(g).connect(this.music); o.start(t); o.stop(t + .25); }
  hit(t, v, fr, len) { const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), h = c.createBiquadFilter(); s.buffer = this.noise; h.type = 'highpass'; h.frequency.value = fr; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(h).connect(g).connect(this.music); s.start(t, Math.random() * .5, len + .02); }
}
