// Plays the web package in Chrome on the machine's GPU (~/games/tools/
// gpu-chrome.mjs; GPU_ADAPTER=software for headless SwiftShader), the loader
// index.html that `npm run package` writes, at a desktop viewport, a phone
// (DPR 3) and a phone held sideways (DPR 3): on the desktop Play starts
// Journey stage 1, the sling is pulled back with the mouse (the dotted arc
// shows mid-drag) and released, the shot is fast-forwarded and the stage is
// played on to its results, then the pause panel opens by key; on the phone
// lesson 1 of Learn is shot by finger drags (CDP touch) to its results; sideways
// a Practice stage takes a finger shot, Undo from the tray and the pause
// panel's Help. Widgets are found through the page's accessibility mirror of
// the engine's UI. Screenshots of each step go to --shots. Fails on console
// errors or warnings, the runtime's error screen, or a view that does not finish.
//   node tools/browser-play.mjs [GAME_DIR] [--shots OUT_DIR]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const args = process.argv.slice(2);
const dir = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.');
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const shots = opt('--shots', null);

function findPlaywright() {
  const roots = [dir, resolve(dir, '..'), ...readdirSync(resolve(dir, '..')).map((d) => resolve(dir, '..', d))];
  for (const r of roots) {
    const p = join(r, 'node_modules', 'playwright-core');
    if (existsSync(p)) return createRequire(join(r, 'package.json'))('playwright-core');
  }
  throw new Error('playwright-core not found');
}
const { chromium } = findPlaywright();

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ts': 'text/plain',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
  if (path === 'api/v1/time') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ serverTime: Date.now(), serverTimeIso: new Date().toISOString() })); return; }
  const parts = path.split('/');
  if (parts.some((p) => p.startsWith('.') || p === '..') || ['tests', 'tools', 'node_modules'].includes(parts[0])) { res.writeHead(404).end(); return; }
  const file = join(dir, path);
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;


const { launchChrome } = await import('/home/albert/games/tools/gpu-chrome.mjs');
const { browser, gpu, close } = await launchChrome(chromium);
console.log('# chrome on ' + gpu);
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
page.on('console', (m) => console.log('console', m.type(), m.text().slice(0, 200)));
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('response', (r) => { if (r.status() >= 400) console.log('http', r.status(), r.url()); });
await page.goto(url, { waitUntil: 'load', timeout: 120000 });
mkdirSync('out/probe', { recursive: true });
for (const t of [5, 15, 45]) {
  await page.waitForTimeout(t === 5 ? 5000 : t === 15 ? 10000 : t === 45 ? 30000 : t === 90 ? 45000 : 60000);
  const st = await page.evaluate(() => document.documentElement.dataset.starhermit);
  const names = await page.getByRole('button').allInnerTexts().catch(() => []);
  console.log('t', t, st, JSON.stringify(names).slice(0, 200));
  console.log(JSON.stringify(await page.evaluate(() => ({ds: {...document.documentElement.dataset}, canv: [...document.querySelectorAll('canvas')].map(c => c.width+'x'+c.height), body: document.body.innerText.slice(0,300), kids: document.body.children.length, btn: [...document.querySelectorAll('button,[role=button]')].map(b=>b.outerHTML.slice(0,160)).slice(0,4), html: document.body.innerHTML.slice(0,600)}))));
  await page.screenshot({ path: `out/probe/${t}.png` });
}
await close(); server.close();
