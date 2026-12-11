// Pipeline only: the current procedural referee (fight-referee.js) in an A-pose on white, front/right/back 512x768, rendered in
// the real game page (its surfaces load there). node qa/referee-glb/guide.cjs <out dir> [arm reach]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [out = '/tmp/ref-guide', arm = '.62'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 512, height: 768 } });
  p.setDefaultTimeout(600000); p.on('pageerror', e => console.log('page error', e.message));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => window.RhinoReferee && window.EQUIPMENT_SURFACES && window.app?.engine);
  for (const [name, yaw] of [['front', 0], ['right', Math.PI / 2], ['back', Math.PI]]) {
    const url = await p.evaluate(([yaw, a]) => {
      const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(512, 768); r.setClearColor(0xffffff, 1); r.outputEncoding = THREE.sRGBEncoding;
      const s = new THREE.Scene(), ref = new RhinoReferee(); s.add(ref.root); ref.root.rotation.y = yaw; ref.root.updateMatrixWorld(true);
      s.add(new THREE.HemisphereLight(0xffffff, 0x888888, .9)); const d = new THREE.DirectionalLight(0xffffff, .8); d.position.set(1, 3, 4); s.add(d);
      const V = (x, y, z) => new THREE.Vector3(x, y, z);
      ref.update(0, { '-1': ref.root.localToWorld(V(-a, 1.0, .02)), '1': ref.root.localToWorld(V(a, 1.0, .02)) }, 1, { hold: 1 });
      const bb = new THREE.Box3().setFromObject(ref.root), h = (bb.max.y - bb.min.y) * 1.06, cy = (bb.max.y + bb.min.y) / 2, w = h * 512 / 768;
      const c = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, .1, 40); c.position.set(0, cy, 12); c.lookAt(0, cy, 0); r.render(s, c); window.__bb = [bb.min.y, bb.max.y];
      const u = r.domElement.toDataURL('image/png'); r.dispose(); return u;
    }, [yaw, +arm]);
    fs.writeFileSync(path.join(out, 'g_' + name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log('guide', out, await p.evaluate(() => window.__bb)); await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
