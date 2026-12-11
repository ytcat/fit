// Referee seam close-ups (GOTR-0172): node qa/referee-glb/joins.cjs <out dir> [glb url] [pose]
// One sheet per join (neck, armpit, elbow, wrist, waist, knee, ankle), five views each, at rest or in a pose (rest|raise|reach|step).
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [out = '/tmp/ref-joins', url, pose = 'rest'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 400, height: 400 } }), errors = [];
  p.setDefaultTimeout(600000); p.on('pageerror', e => errors.push(e.message));
  if (url) await p.addInitScript(u => { window.__refUrl = u; }, url);
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => window.RhinoReferee && window.EQUIPMENT_SURFACES && window.app?.engine);
  await p.evaluate(async () => {
    if (window.__refUrl) RhinoReferee.MODEL.url = window.__refUrl; else RhinoReferee.MODEL.ready = true;
    await RhinoReferee.loadModel(); const ref = new RhinoReferee();
    for (let i = 0; i < 200 && !ref.model && !RhinoReferee.MODEL.failed; i++) await new Promise(r => setTimeout(r, 50));
    window.__ref = ref;
  });
  const POSES = { rest: { g: null }, raise: { g: [.30, 2.12, .30], s: 1 }, reach: { g: [-.62, 1.25, .35], s: -1 }, step: { g: null, step: .25 } };
  const JOINS = { face: ['head', .12, .35], neck: ['head', 0, .9], armpit: ['upperL', 0, .7], elbow: ['foreL', 0, .6], wrist: ['handL', 0, .55], waist: ['hips', .12, .9], knee: ['shinL', 0, .7], ankle: ['footL', 0, .6] };
  const VIEWS = [['front', 0, 0], ['q34', .8, .1], ['side', Math.PI / 2, 0], ['back', Math.PI, 0], ['below', .5, -.55]];
  for (const [jn, [bone, dy, d]] of Object.entries(JOINS)) {
    const shots = [];
    for (const [, a, el] of VIEWS) shots.push(await p.evaluate(([P, bone, dy, d, a, el]) => {
      const ref = window.__ref, r = window.__qr || (window.__qr = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })); r.setSize(400, 400); r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0x6a7080);
      const s = new THREE.Scene(); s.add(ref.root); s.add(new THREE.HemisphereLight(0xfff4e8, 0x3a3530, .75)); const l = new THREE.DirectionalLight(0xffffff, .9); l.position.set(2, 4, 3); s.add(l);
      const V = (x, y, z) => new THREE.Vector3(x, y, z); ref.root.updateMatrixWorld(true);
      if (ref.step) ref.step(P.step || 0, P.step ? 1 : 0);
      ref.update(1, P.g ? ref.root.localToWorld(V(...P.g)) : null, P.s || 1, { hold: 1, lookAt: V(0, 1.6, 3) }); ref.root.updateMatrixWorld(true);
      const bn = ref.model.scene.getObjectByName(bone), t = new THREE.Vector3(); bn.getWorldPosition(t); t.y += dy;
      const c = new THREE.PerspectiveCamera(32, 1, .02, 50); c.position.set(t.x + Math.sin(a) * Math.cos(el) * d * 2, t.y + Math.sin(el) * d * 2, t.z + Math.cos(a) * Math.cos(el) * d * 2); c.lookAt(t); r.render(s, c);
      const u = r.domElement.toDataURL('image/png'); s.remove(ref.root); return u;
    }, [POSES[pose], bone, dy, d, a, el]));
    shots.forEach((u, i) => fs.writeFileSync(path.join(out, `${pose}-${jn}-${VIEWS[i][0]}.png`), Buffer.from(u.split(',')[1], 'base64')));
  }
  console.log(errors.length ? errors : 'clean'); await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
