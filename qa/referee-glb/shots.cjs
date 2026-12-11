// Rhino referee model QA (GOTR-0172): in the real game page, the referee (RhinoReferee, the rigged GLB once it loads) in its
// poses from five views, one sheet per pose. node qa/referee-glb/shots.cjs <out dir> [glb url override]
//   poses: rest, count (hand up, counting), raise (winner's wrist overhead), reach (hand out to the side), step (mid stride)
//   views: front, 3/4, side, back, low (chest height looking up from 1.2 m)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [out = '/tmp/ref-shots', url] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 400, height: 600 } }), errors = [];
  p.setDefaultTimeout(600000); p.on('pageerror', e => errors.push(e.message));
  if (url) await p.addInitScript(u => { window.__refUrl = u; }, url);
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => window.RhinoReferee && window.EQUIPMENT_SURFACES && window.app?.engine);
  const info = await p.evaluate(async () => {
    if (window.__refUrl) RhinoReferee.MODEL.url = window.__refUrl; else RhinoReferee.MODEL.ready = true;
    await RhinoReferee.loadModel(); const ref = new RhinoReferee();
    for (let i = 0; i < 200 && !ref.model && !RhinoReferee.MODEL.failed; i++) await new Promise(r => setTimeout(r, 50));
    window.__ref = ref; return { model: !!ref.model, failed: RhinoReferee.MODEL.failed };
  });
  const POSES = { rest: { g: null }, count: { g: [.32, 1.76, .27], s: 1 }, raise: { g: [.30, 2.12, .30], s: 1 }, reach: { g: [-.62, 1.25, .35], s: -1 }, step: { g: null, step: .25 } };
  const VIEWS = { front: [0, 1.15, 4.2, 1.0], q34: [.8, 1.15, 4.2, 1.0], side: [Math.PI / 2, 1.15, 4.2, 1.0], back: [Math.PI, 1.15, 4.2, 1.0], low: [.35, 1.2, 2.0, 1.55] };
  for (const [pose, P] of Object.entries(POSES)) {
    const shots = [];
    for (const [view, [a, h, d, look]] of Object.entries(VIEWS)) {
      shots.push(await p.evaluate(([P, a, h, d, look]) => {
        const ref = window.__ref, r = window.__qr || (window.__qr = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })); r.setSize(400, 600); r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0x6d7480, 1);
        const s = new THREE.Scene(); s.add(ref.root); s.add(new THREE.HemisphereLight(0xfff4e8, 0x3a3530, .75)); const l = new THREE.DirectionalLight(0xffffff, .9); l.position.set(2, 4, 3); s.add(l);
        const V = (x, y, z) => new THREE.Vector3(x, y, z); ref.root.updateMatrixWorld(true);
        if (ref.step) ref.step(P.step || 0, P.step ? 1 : 0);
        ref.update(1, P.g ? ref.root.localToWorld(V(...P.g)) : null, P.s || 1, { hold: 1, lookAt: V(0, 1.6, 3) });
        const c = new THREE.PerspectiveCamera(32, 400 / 600, .05, 50); c.position.set(Math.sin(a) * d, h, Math.cos(a) * d); c.lookAt(0, look, 0); r.render(s, c);
        const u = r.domElement.toDataURL('image/png'); s.remove(ref.root); return u;
      }, [P, a, h, d, look]));
    }
    shots.forEach((u, i) => fs.writeFileSync(path.join(out, `${pose}-${Object.keys(VIEWS)[i]}.png`), Buffer.from(u.split(',')[1], 'base64')));
  }
  console.log(JSON.stringify(info), errors.length ? errors : 'clean'); await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
