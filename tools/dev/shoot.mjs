// Render a GLB (or the gallery) from several angles with headless Chromium.
// Usage: node tools/dev/shoot.mjs <page-url-path> <outPrefix> [views json]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(new URL('../..', import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.json': 'application/json', '.css': 'text/css', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const port = server.address().port;
const [, , pagePath = '/viewer/dev.html', out = '/tmp/shot', viewsArg] = process.argv;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
// serve CDN three from node_modules
await page.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\/(.*)$/, (route) => {
  const rel = route.request().url().replace(/^.*three@[^/]+\//, '');
  const f = path.join(root, 'node_modules/three', rel);
  route.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript' });
});
await page.goto(`http://localhost:${port}${pagePath}`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
const views = viewsArg ? JSON.parse(viewsArg) : [{ name: 'front' }];
for (const v of views) {
  await page.evaluate((v) => window.__view(v), v);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${out}-${v.name}.png` });
  console.log('shot', `${out}-${v.name}.png`);
}
await browser.close();
server.close();
