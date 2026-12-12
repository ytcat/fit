// Wolf model QA: the game GLB in the game page's three.js, both looks, at rest and at clip frames, from five views.
// node qa/wolf-glb/shots.cjs <out dir> [glb path relative to the repo root]
//   the handbag (Wolf_Bag) is shown only in the bag poses.
//   one sheet per look and pose: front, 3/4, side, back, low (looking up from 1.1 m). Looks: fight (no jacket), jacket.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [out = '/tmp/wolf-shots', glb = 'assets/models/wolf/wolf_game.glb'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const POSES = { rest: null, idle: ['Idle_Stand', .5], guard: ['Guard_Idle', .3], jab: ['Jab', .45], slip: ['Slip_Left', .5], hook: ['Hook', .5], walk: ['Walk', .3], victory: ['Victory', .6], knockout: ['Knockout', .9], talk: ['Talk', .35], roar: ['Roar', .5], run: ['Run', .3],
  shove: ['Shove', .4], snatch_reach: ['Snatch_Bag', .25, 0], snatch_pull: ['Snatch_Bag', .6, 1], hold_bag: ['Hold_Bag', .3, 1], run_bag: ['Run_Bag', .3, 1], run_bag2: ['Run_Bag', .8, 1] };
(async () => {
  const server = await require('../free-walk-city/serve.cjs').serve(), port = server.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 400, height: 600 } }), errors = [];
  p.setDefaultTimeout(600000); p.on('pageerror', e => errors.push(e.message));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => window.THREE && THREE.GLTFLoader);
  const info = await p.evaluate(async url => {
    const doc = await new Promise((res, rej) => new THREE.GLTFLoader().load(url, res, undefined, rej)); window.__w = doc; let tris = 0; const names = [];
    doc.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; names.push(o.name); tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
    window.__mx = new THREE.AnimationMixer(doc.scene); return { meshes: names, tris, clips: doc.animations.map(c => c.name) };
  }, '/' + glb);
  const VIEWS = { front: [0, 1.1, 5.0, 1.02], q34: [.8, 1.1, 5.0, 1.02], side: [Math.PI / 2, 1.1, 5.0, 1.02], back: [Math.PI, 1.1, 5.0, 1.02], low: [.35, 1.1, 2.4, 1.5] };
  for (const look of ['fight', 'jacket']) for (const [pose, P] of Object.entries(POSES)) {
    const shots = [];
    for (const [a, h, d, lookY] of Object.values(VIEWS)) shots.push(await p.evaluate(([look, P, a, h, d, lookY]) => {
      const doc = window.__w, mx = window.__mx, r = window.__qr || (window.__qr = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })); r.setSize(400, 600); r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0x6d7480, 1);
      const jk = look === 'jacket'; doc.scene.traverse(o => { if (/^Wolf_Jacket/.test(o.name)) o.visible = jk; if (/^Wolf_(Under|FurUnder)/.test(o.name)) o.visible = !jk; if (o.name === 'Wolf_Bag') o.visible = !!(P && P[2]); });
      mx.stopAllAction(); if (P) { const c = doc.animations.find(c => c.name === P[0]); const act = mx.clipAction(c); act.play(); mx.setTime(c.duration * P[1]); } else doc.scene.traverse(o => { if (o.isSkinnedMesh) o.skeleton.pose(); });
      const s = new THREE.Scene(); s.add(doc.scene); s.add(new THREE.HemisphereLight(0xfff4e8, 0x3a3530, .8)); const l = new THREE.DirectionalLight(0xffffff, .95); l.position.set(2, 4, 3); s.add(l);
      const c = new THREE.PerspectiveCamera(32, 400 / 600, .05, 50); c.position.set(Math.sin(a) * d, h, Math.cos(a) * d); c.lookAt(0, lookY, 0); r.render(s, c);
      const u = r.domElement.toDataURL('image/png'); s.remove(doc.scene); return u;
    }, [look, P, a, h, d, lookY]));
    shots.forEach((u, i) => fs.writeFileSync(path.join(out, `${look}-${pose}-${Object.keys(VIEWS)[i]}.png`), Buffer.from(u.split(',')[1], 'base64')));
  }
  console.log(JSON.stringify(info), errors.length ? errors : 'clean'); await b.close(); server.close();
})().catch(e => { console.error(e); process.exit(1); });
