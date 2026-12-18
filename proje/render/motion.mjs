// §13 HAREKET ÖLÇÜMÜ: karakter maskesi içinde kareler arası piksel değişimi.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import fs from 'node:fs';
import { startServer } from './serve.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const f0 = parseInt(arg('from', '0')), f1 = parseInt(arg('to', '359'));
const out = arg('out', 'out/hareket_raporu.json');

const { server, port } = await startServer(0);
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
await page.waitForFunction('window.__READY__ === true', { timeout: 90000 });

const res = {};
for (const who of ['genc', 'golge']) {
  const key = who === 'genc' ? 'hero' : 'golge';
  const series = [];
  let prev = null;
  for (let f = f0; f <= f1; f++) {
    const m = await page.evaluate(([fr, w]) => window.F.maskOf(fr, w), [f, key]);
    let area = 0; for (const v of m) area += v;
    let chg = 0;
    if (prev) for (let i = 0; i < m.length; i++) if (m[i] !== prev[i]) chg++;
    series.push({ f, area, chg, r: prev ? +(chg / Math.max(1, area)).toFixed(5) : null });
    prev = m;
  }
  res[who] = series;
}
fs.writeFileSync(out, JSON.stringify(res));
console.log('yazıldı', out);
await browser.close(); server.close();
