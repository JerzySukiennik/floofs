import { createRequire } from 'module'; const pw = createRequire(import.meta.url)(process.env.PW || 'playwright');
const b = await pw.chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
p.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 900))); p.on('pageerror', e => console.log('ERR', e.message, e.stack?.split('\n')[1]));
const t = process.argv[2] || '0.2', only = process.argv[3]?.split(',');
await p.goto(`http://127.0.0.1:8794/?local&shot&q=4&t=${t}`); await p.waitForFunction('window.ready', null, { timeout: 60000 });
await p.evaluate(async () => { G.frame.manual = 1; await G.enter(''); G.me.anim = ''; });
const V = { fire: [3, 8, .1, .32, 9], dance: [-21, -7, .2, .34, 9], pitch: [22, 10, .6, .34, 11], line: [1, 31, .15, .16, 11], beach: [6, -24, .25, .3, 10], island: [-12, -46.8, .3, .32, 10], cabin: [18, 26, 3.6, .22, 10], hill: [-33, 26, 2.3, .4, 14] };
for (const [k, [x, z, yaw, pitch, dist]] of Object.entries(V)) { if (only && !only.includes(k)) continue; await p.evaluate(([x, z, yaw, pitch, dist]) => { const m = G.me; m.pos.set(x, G.world.support(x, z, 9).y + .1, z); m.vel.set(0, 0, 0); m.yaw = yaw + .5; G.set({ yaw, pitch, dist }); G.step(70); G.render(); }, [x, z, yaw, pitch, dist]); await p.waitForTimeout(200); await p.evaluate(() => G.render()); await p.screenshot({ path: `t_${k}.png` }); }
await b.close();
