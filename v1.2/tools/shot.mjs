// usage: node shot.mjs url out.png "js" [w h]
import { createRequire } from 'module'; import fs from 'fs';
const req = createRequire(import.meta.url); let pw; for (const p of ['playwright', '/usr/local/lib/node_modules/playwright', process.env.PW, process.env.PW || 'playwright'].filter(Boolean)) try { pw = req(p); break } catch {}
const [, , url, out, js, w = 1280, h = 800] = process.argv;
const b = await pw.chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1500))); p.on('pageerror', e => console.log('ERR', e.message, e.stack?.split('\n')[1]));
await p.goto(url); await p.waitForFunction('window.ready', null, { timeout: 40000 }).catch(e => console.log('no ready'));
if (js) console.log(JSON.stringify(await p.evaluate(js)));
await p.screenshot({ path: out }); await b.close();
