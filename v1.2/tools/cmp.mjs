// close-ups in the game itself: node cmp.mjs → c_*.png
import { createRequire } from 'module'; const pw = createRequire(import.meta.url)(process.env.PW || 'playwright');
const b = await pw.chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 720, height: 1000 } });
p.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 600))); p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('http://127.0.0.1:8794/?local&shot&q=4&t=' + (process.argv[2] || .2)); await p.waitForFunction('window.ready', null, { timeout: 60000 });
await p.evaluate(async () => { G.frame.manual = 1; await G.enter(''); G.ui.hud.style.display = 'none'; document.getElementById('toast').style.display = 'none'; const { blank } = await import('/src/look.js'); window.blank = blank; });
const V = [[2, 15, 14, .5, .1, 5.2, .5], [3, -4, 16, .1, .12, 6, .4], [0, 25, 11, -.3, .12, 6.5, .5], [7, -20, -2, .2, .15, 6, .4], [4, 10, -25, .1, .1, 5.6, .5], [6, 3, 20, 3.4, .1, 5.8, 2.9]];
for (let i = 0; i < V.length; i++) { await p.evaluate(([sp, x, z, yaw, pitch, dist, my]) => { G.wear(blank({ species: sp }), { noise: null }); const m = G.me; m.pos.set(x, G.world.support(x, z, 9).y, z); m.vel.set(0, 0, 0); m.yaw = my + yaw; G.set({ yaw, pitch, dist }); G.step(70); }, V[i]); await p.waitForTimeout(250); await p.evaluate(() => G.render()); await p.screenshot({ path: `c_${i}.png` }); }
await b.close();
