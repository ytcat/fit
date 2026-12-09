const { chromium } = require('playwright');
const [page, out, query = '', w = '512', h = '768'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: +w, height: +h } }), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(`file://${page}?${query}`); await p.waitForFunction(() => window.__view, null, { timeout: 300000 });
  const info = await p.evaluate(() => window.__view); await p.screenshot({ path: out });
  console.log(out, JSON.stringify(info), errors.length ? errors : 'clean'); await b.close();
})().catch(e => { console.error(String(e).slice(0, 300)); process.exit(1); });
