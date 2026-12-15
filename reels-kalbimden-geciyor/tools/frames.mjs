import pw from '/opt/node-tools/node_modules/playwright/index.js';
const { chromium } = pw;
import fs from 'node:fs';
import path from 'node:path';

const times = (process.argv[2] || '1').split(',').map(Number);
const outDir = process.argv[3] || '/tmp/claude-0/s/144307896324/scratchpad/kf';
fs.mkdirSync(outDir, { recursive: true });
const TL = JSON.parse(fs.readFileSync('script/timeline.json', 'utf8'));
const b = await chromium.launch({ args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const errs = [];
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
await p.goto('file://' + path.resolve('src/page.html'));
await p.evaluate(() => document.fonts.ready);
await p.evaluate(tl => window.FILM.init(tl), TL);
for (const t of times) {
  await p.evaluate(t => window.FILM.renderFrame(t), t);
  await p.locator('#c').screenshot({ path: `${outDir}/t${String(t).replace('.', '_')}.png` });
}
await b.close();
console.log(errs.length ? errs.join('\n') : 'ok -> ' + outDir);
