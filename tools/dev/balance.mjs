// Usage: node tools/dev/balance.mjs '[{"difficulty":"normal","scenario":"chase","strategy":"smart","n":30}]'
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
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\/(.*)$/, (r) => r.fulfill({ body: fs.readFileSync(path.join(root, 'node_modules/three', r.request().url().replace(/^.*three@[^/]+\//, ''))), contentType: 'text/javascript' }));
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ body: '', contentType: 'text/css' }));
await page.goto(`http://localhost:${server.address().port}/index.html`);
await page.waitForFunction(() => window.__game && window.__game.ready(), null, { timeout: 180000 });
await page.evaluate(() => { window.__game.pause(); });
for (const cfg of JSON.parse(process.argv[2] || '[]')) {
  const t0 = Date.now();
  const r = await page.evaluate(async (cfg) => (await import('/tools/dev/bot.js')).runTrials(cfg), cfg);
  console.log(JSON.stringify(r), `(${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
await browser.close(); server.close();
