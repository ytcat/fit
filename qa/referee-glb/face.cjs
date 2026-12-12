// Rhino referee face check (GOTR-0172): head close-ups in the real game code at the moments the face moves:
// neutral, blink, left-ear flick, right-ear flick, alert (nod, ears forward). node qa/referee-glb/face.cjs <out dir> [glb url]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [out = '/tmp/ref-face', url] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const SHOTS = [['neutral', 2.0, 0], ['blink', 5.12, 0], ['earL', 6.3 + .16, 0], ['earR', 4.36, 0], ['alert', 2.0, 1]], VIEWS = [['front', 0], ['q34', .7], ['side', 1.45]];
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 400, height: 400 } }), errors = [];
  p.setDefaultTimeout(600000); p.on('pageerror', e => errors.push(e.message));
  if (url) await p.addInitScript(u => { window.__refUrl = u; }, url);
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => window.RhinoReferee && window.app?.engine);
  console.log(JSON.stringify(await p.evaluate(async () => {
    if (window.__refUrl) RhinoReferee.MODEL.url = window.__refUrl;
    await RhinoReferee.loadModel(); const ref = new RhinoReferee();
    for (let i = 0; i < 200 && !ref.model && !RhinoReferee.MODEL.failed; i++) await new Promise(r => setTimeout(r, 50));
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(400, 400); r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0x59616e, 1);
    const s = new THREE.Scene(); s.add(ref.root); s.add(new THREE.HemisphereLight(0xfff4e8, 0x3a3530, .75)); const l = new THREE.DirectionalLight(0xffffff, .9); l.position.set(2, 4, 3); s.add(l);
    window.__f = { ref, r, s, c: new THREE.PerspectiveCamera(28, 1, .05, 50) }; return { model: !!ref.model, face: Object.keys(ref.model?.face || {}) };
  })));
  for (const [name, t, alert] of SHOTS) for (const [view, a] of VIEWS) {
    const u = await p.evaluate(([t, alert, a]) => {
      const { ref, r, s, c } = window.__f, V = (x, y, z) => new THREE.Vector3(x, y, z);
      ref.update(t, null, 1, { alert, lookAt: V(0, 1.9, 3) });
      const hp = ref.model.B.head.getWorldPosition(V()); hp.y += .12;
      c.position.set(hp.x + Math.sin(a) * 1.3, hp.y + .05, hp.z + Math.cos(a) * 1.3); c.lookAt(hp); r.render(s, c); return r.domElement.toDataURL('image/png');
    }, [t, alert, a]);
    fs.writeFileSync(path.join(out, `${name}-${view}.png`), Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log(errors.length ? errors : 'clean'); await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
