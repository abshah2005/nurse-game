// Drive the gallery and screenshot a list of selections.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(new URL('../..', import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const [, , out = '/tmp/g', shotsArg = '[]', w = '1280', h = '800'] = process.argv;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text()); });
await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\/(.*)$/, (r) => r.fulfill({ body: fs.readFileSync(path.join(root, 'node_modules/three', r.request().url().replace(/^.*three@[^/]+\//, ''))), contentType: 'text/javascript' }));
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.goto(`http://localhost:${server.address().port}/index.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
for (const s of JSON.parse(shotsArg)) {
  await page.evaluate(async (s) => {
    const G = window.__gallery;
    G.controls.autoRotate = false;
    if (s.lineup) await G.lineup(); else if (s.kind) G.select(s.kind, s.id, s.clip);
    if (s.tab) document.getElementById('t-' + s.tab).click();
  }, s);
  await page.waitForFunction(() => document.getElementById('loading').style.display === 'none', null, { timeout: 120000 });
  await page.waitForTimeout(s.wait ?? 1500);
  if (s.face) await page.click('#camFace');
  if (s.orbit) await page.evaluate((o) => { const G = window.__gallery; const c = G.controls; const off = G.camera.position.clone().sub(c.target); const r = off.length(); const az = Math.atan2(off.x, off.z) + o; G.camera.position.set(c.target.x + Math.sin(az) * Math.hypot(off.x, off.z), G.camera.position.y, c.target.z + Math.cos(az) * Math.hypot(off.x, off.z)); c.update(); }, s.orbit);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}-${s.name}.png` });
  console.log('shot', s.name);
}
await browser.close(); server.close();
