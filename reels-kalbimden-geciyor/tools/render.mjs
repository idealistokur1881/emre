import pw from '/opt/node-tools/node_modules/playwright/index.js';
const { chromium } = pw;
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const from = +(args.from ?? 0), to = +(args.to ?? 0);
const outDir = args.out || 'build/frames';
fs.mkdirSync(outDir, { recursive: true });
const TL = JSON.parse(fs.readFileSync('script/timeline.json', 'utf8'));
const FPS = TL.fps;

const b = await chromium.launch({ args: ['--no-sandbox', '--disable-lcd-text'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const errs = [];
p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
await p.goto('file://' + path.resolve('src/page.html'));
await p.evaluate(() => document.fonts.ready);
await p.evaluate(tl => window.FILM.init(tl), TL);
if (args.nosub) await p.evaluate(() => { window.NOSUB = true; });

const t0 = Date.now();
for (let f = from; f < to; f++) {
  const data = await p.evaluate(f => {
    window.FILM.renderFrame(f / 30);
    return document.getElementById('c').toDataURL('image/jpeg', 0.94);
  }, f);
  fs.writeFileSync(`${outDir}/f${String(f).padStart(5, '0')}.jpg`,
    Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'));
  if ((f - from) % 60 === 0) {
    const el = (Date.now() - t0) / 1000;
    process.stdout.write(`[${from}-${to}] ${f}  ${el.toFixed(0)}s\n`);
  }
}
await b.close();
if (errs.length) { console.error(errs.slice(0, 5).join('\n')); process.exit(1); }
console.log(`bitti ${from}-${to} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
