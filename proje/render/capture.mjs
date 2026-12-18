// Tek kare / seri kare yakalama. Kullanım:
//   node render/capture.mjs --frames 0,30,90 --out out/test
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import fs from 'node:fs';
import path from 'node:path';
import { startServer } from './serve.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };

const outDir = arg('out', 'out/test');
const framesArg = arg('frames', '0');
const W = parseInt(arg('w', '1080'), 10), H = parseInt(arg('h', '1920'), 10);
fs.mkdirSync(outDir, { recursive: true });

const { server, port } = await startServer(0);
const browser = await chromium.launch({
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-lcd-text',
         '--force-color-profile=srgb', '--disable-gpu-vsync'],
});
const page = await browser.newPage({ viewport: { width: Math.min(W, 1200), height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });

await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
try {
  await page.waitForFunction('window.__READY__ === true', { timeout: 60000 });
} catch (e) {
  console.error('BOOT FAILED');
  console.error(errs.join('\n'));
  await browser.close(); server.close(); process.exit(1);
}
console.log('booted ok');

const rangeArg = arg('range', null);
let frames;
if (rangeArg) {
  const [a, b] = rangeArg.split(':').map(Number);
  frames = []; for (let i = a; i <= b; i++) frames.push(i);
} else frames = framesArg.split(',').map(s => parseInt(s, 10));
for (const f of frames) {
  const t0 = Date.now();
  await page.evaluate((k) => window.renderAt(k), f);
  const canvas = await page.$('canvas');
  const buf = await canvas.screenshot({ type: 'png' });
  const fn = path.join(outDir, `f_${String(f).padStart(5, '0')}.png`);
  fs.writeFileSync(fn, buf);
  if (f % 30 === 0 || frames.length < 12) console.log(fn, (Date.now() - t0) + 'ms');
}
if (errs.length) console.log('--- messages ---\n' + errs.slice(0, 20).join('\n'));
await browser.close();
server.close();
