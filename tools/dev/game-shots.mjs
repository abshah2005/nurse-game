// Drive the game page headlessly. Usage: node tools/dev/game-shots.mjs out '[{name, x,z,yaw,pitch, eval, wait}]' [w h]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(new URL('../..', import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const [, , out = '/tmp/gm', shotsArg = '[]', w = '1280', h = '720', touch = ''] = process.argv;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, hasTouch: !!touch, isMobile: !!touch });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console]', m.text().slice(0, 300)); });
await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\/(.*)$/, (r) => r.fulfill({ body: fs.readFileSync(path.join(root, 'node_modules/three', r.request().url().replace(/^.*three@[^/]+\//, ''))), contentType: 'text/javascript' }));
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ body: '', contentType: 'text/css' }));
const t0 = Date.now();
await page.goto(`http://localhost:${server.address().port}/${process.env.PAGE || "index.html"}`);
await page.waitForFunction(() => window.__game && window.__game.ready(), null, { timeout: 180000 });
console.log('ready in', Date.now() - t0, 'ms');
if (process.env.TITLE) await page.screenshot({ path: `${out}-title.png` });
await page.evaluate(() => window.__game.start());
for (const s of JSON.parse(shotsArg)) {
  await page.evaluate((s) => {
    const G = window.__game;
    if (s.x !== undefined) G.player.teleport(s.x, s.z, s.yaw ?? G.player.yaw);
    if (s.pitch !== undefined) G.player.pitch = s.pitch;
    if (s.eval) (0, eval)(s.eval);
  }, s);
  if (s.keys) { for (const k of s.keys.down || []) await page.keyboard.down(k); await page.waitForTimeout(s.hold ?? 1000); if (s.during) { await page.screenshot({ path: `${out}-${s.name}.png` }); if (s.log) console.log(s.name, await page.evaluate((e) => JSON.stringify((0, eval)(e)), s.log)); } for (const k of s.keys.down || []) await page.keyboard.up(k); if (s.during) { console.log('shot', s.name); continue; } }
  await page.waitForTimeout(s.wait ?? 600);
  if (s.log) console.log(s.name, await page.evaluate((e) => JSON.stringify((0, eval)(e)), s.log));
  await page.screenshot({ path: `${out}-${s.name}.png` });
  console.log('shot', s.name);
}
await browser.close(); server.close();
