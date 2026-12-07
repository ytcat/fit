// node qa/dock-crew/shot.cjs <port> <out.png> <query> [w] [h]
const { chromium } = require('playwright');
const [port, out, query = '', w = '900', h = '600'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: +w, height: +h } }), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(`http://127.0.0.1:${port}/qa/dock-crew/${process.env.PAGE||"view"}.html?${query}`); await p.waitForFunction(() => window.__view, null, { timeout: 300000 });
  const info = await p.evaluate(() => window.__view); await p.screenshot({ path: out });
  console.log(out, JSON.stringify(info), errors.length ? errors : 'clean'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
