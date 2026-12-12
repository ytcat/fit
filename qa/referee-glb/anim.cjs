// Rhino referee animation clip (GOTR-0172): frame-by-frame close-up in the real game page (RhinoReferee + the rigged GLB):
// walk, count, reach, raise the winner's wrist, camera going round him. node qa/referee-glb/anim.cjs <out dir> [glb url] -> frames f0000.png...
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [out = '/tmp/ref-anim', url] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const FPS = 24, SEC = 14, Wd = 540, Ht = 810;
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: Wd, height: Ht } }), errors = [];
  p.setDefaultTimeout(600000); p.on('pageerror', e => errors.push(e.message));
  if (url) await p.addInitScript(u => { window.__refUrl = u; }, url);
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => window.RhinoReferee && window.app?.engine);
  console.log(JSON.stringify(await p.evaluate(async ([Wd, Ht]) => {
    if (window.__refUrl) RhinoReferee.MODEL.url = window.__refUrl;
    await RhinoReferee.loadModel(); const ref = new RhinoReferee();
    for (let i = 0; i < 200 && !ref.model && !RhinoReferee.MODEL.failed; i++) await new Promise(r => setTimeout(r, 50));
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(Wd, Ht); r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0x59616e, 1);
    const s = new THREE.Scene(); s.add(ref.root); s.add(new THREE.HemisphereLight(0xfff4e8, 0x3a3530, .75)); const l = new THREE.DirectionalLight(0xffffff, .9); l.position.set(2, 4, 3); s.add(l);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 48), new THREE.MeshLambertMaterial({ color: 0x4a5260 })); floor.rotation.x = -Math.PI / 2; s.add(floor);
    window.__a = { ref, r, s, c: new THREE.PerspectiveCamera(32, Wd / Ht, .05, 50) }; return { model: !!ref.model };
  }, [Wd, Ht])));
  for (let f = 0; f < FPS * SEC; f++) {
    const u = await p.evaluate(t => {
      const { ref, r, s, c } = window.__a, V = (x, y, z) => new THREE.Vector3(x, y, z), sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
      let g = null, side = 1, hold = 0, step = 0, ph = 0;
      ref.root.position.set(0, 0, 0); ref.root.rotation.y = 0;
      if (t < 3.5) { step = .28 * sm(t / .4) * (1 - sm((t - 3.1) / .4)); ph = t * 1.1; ref.root.position.x = -.6 + .6 * sm(t / 3.5); }                // walk in
      else if (t < 7) { const k = t - 3.5, beat = Math.max(0, Math.sin((k - .6) * Math.PI * 1.6)); g = V(.32, 1.62 + .16 * beat, .30); hold = sm(k / .6) * (1 - sm((k - 3.0) / .5)); } // counting
      else if (t < 9.5) { const k = t - 7; g = V(-.62, 1.22, .35); side = -1; hold = sm(k / .7) * (1 - sm((k - 2.0) / .5)); }             // reach to a fighter
      else { const k = t - 9.5; g = V(.30, 1.45 + .67 * sm((k - .5) / .9), .30); hold = sm(k / .5); }                                 // take the wrist, raise it
      ref.step(ph % 1, step);
      ref.update(t, g ? ref.root.localToWorld(g.clone()) : null, side, { hold, lookAt: V(0, 1.6, 3) });
      const a = .35 * Math.sin(t * .45) + (t > 9.5 ? (t - 9.5) * .5 : 0), d = 5.0 + .3 * Math.cos(t * .3);
      c.position.set(Math.sin(a) * d, 1.35, Math.cos(a) * d); c.lookAt(ref.root.position.x * .5, 1.18, 0); r.render(s, c);
      return r.domElement.toDataURL('image/png');
    }, f / FPS);
    fs.writeFileSync(path.join(out, `f${String(f).padStart(4, '0')}.png`), Buffer.from(u.split(',')[1], 'base64'));
  }
  console.log(errors.length ? errors : 'clean'); await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
