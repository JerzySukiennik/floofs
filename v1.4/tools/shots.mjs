// Publicity shots: a dressed-up player in the real game, no interface. usage: node shots.mjs url outPrefix
import { createRequire } from 'module'; const pw = createRequire(import.meta.url)(process.env.PW || 'playwright');
const [, , url = 'http://127.0.0.1:8794/', out = 'site'] = process.argv;
const b = await pw.chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
p.on('console', m => m.type() === 'error' && console.log('console', m.text().slice(0, 300))); p.on('pageerror', e => console.log('ERR', e.message));
const S = [
  { look: 'Janusz', at: [-1.6, .2, 6.6], yaw: .25, cam: { yaw: .1, pitch: .17, dist: 7.6 }, anim: 'wave' },
  { look: 'Nurek', at: [.6, .2, 7.6], yaw: .3, cam: { yaw: .12, pitch: .16, dist: 6.4 }, anim: 'wave' },
  { look: 'Baletnica', at: [-19, .4, -7], yaw: .2, cam: { yaw: .15, pitch: .2, dist: 8.4 }, anim: 'dance' },
  { look: 'Nurek', at: [1.2, .2, 6.6], yaw: -.35, cam: { yaw: -.6, pitch: .15, dist: 6.4 }, anim: 'wave' },
  { look: 'Rockmen', at: [-1, .2, 8], yaw: .15, cam: { yaw: 0, pitch: .15, dist: 7 }, anim: 'dance' },
];
await p.goto(url + '?shot&q=4&t=0.2'); await p.waitForFunction('window.ready', null, { timeout: 60000 });
await p.evaluate(async () => { await G.enter(''); document.head.insertAdjacentHTML('beforeend', '<style>#hud,#toast,#tags{display:none!important}</style>'); });
for (const [i, s] of S.entries()) {
  await p.evaluate(async (s) => { const L = await import('./src/look.js'), P = L.PRESETS.find((q) => q[0] === s.look); G.wear(L.blank(P[1]), { noise: null }); G.me.pos.set(...s.at); G.me.vel.set(0, 0, 0); G.me.yaw = s.yaw; G.set(s.cam); G.me.emote(s.anim); }, s);
  await p.waitForTimeout(1300); await p.evaluate((s) => { G.me.yaw = s.yaw; G.set(s.cam); }, s); await p.waitForTimeout(500); await p.screenshot({ path: `${out}_${i}.png` });
}
await b.close();
