// Durağan kadraj denemesi: node render/still.mjs '<json dizisi>' --out dir --scale 0.5
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import fs from 'node:fs';
import path from 'node:path';
import { startServer } from './serve.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const specs = JSON.parse(fs.readFileSync(arg('spec', 'render/specs.json'), 'utf8'));
const outDir = arg('out', 'out/sheets');
const scale = parseFloat(arg('scale', '1'));
fs.mkdirSync(outDir, { recursive: true });

const { server, port } = await startServer(0);
const browser = await chromium.launch({ headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push('ERR: ' + m.text()); });
await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
await page.waitForFunction('window.__READY__ === true', { timeout: 90000 }).catch(() => {});
if (!await page.evaluate(() => !!window.__READY__)) { console.error(errs.join('\n')); process.exit(1); }

for (const s of specs) {
  await page.evaluate(sp => window.still(sp), s);
  const canvas = await page.$('canvas');
  const buf = await canvas.screenshot({ type: 'png', scale: 'css' });
  fs.writeFileSync(path.join(outDir, s.name + '.png'), buf);
  console.log('->', s.name);
}
if (errs.length) console.log(errs.slice(0, 10).join('\n'));
await browser.close(); server.close();
