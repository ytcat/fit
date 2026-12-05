'use strict';
const fs = require('node:fs');
const { chromium } = require('playwright'), { serve, boot } = require('/home/user/fit/qa/free-walk-city/serve.cjs');
const OUT = process.env.OUT || __dirname + '/base';
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await serve(), browser = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 540, height: 960 }, serviceWorkers: 'block' });
    p.on('pageerror', e => console.log('PAGEERROR', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('CE', m.text().slice(0, 200)); });
    await boot(p, 'http://127.0.0.1:' + server.address().port, 'en', 'Cap'); console.log('booted');
    const info = await p.evaluate(async () => {
      const e = app.engine, data = e.roster?.data || e.arena?.data, T = THREE;
      const rigs = {};
      rigs.lion_kit = new LionCoach(data, { species: 'lion' });
      rigs.lion_street = new LionCoach(data, { species: 'lion' }); StoryCast.outfit(rigs.lion_street, 'street');
      try { rigs.fang = StoryCast.rig('fang', e); await StoryCast.headReady?.('fang', 20000); } catch (x) { console.error('fang', x.message); }
      const scene = new T.Scene(); scene.background = new T.Color(0x2a3540);
      scene.add(new T.HemisphereLight(0xdfe8ff, 0x40362c, 1.0));
      const key = new T.DirectionalLight(0xfff1dc, 1.6); key.position.set(2.5, 5, 4); scene.add(key);
      const rim = new T.DirectionalLight(0xbfd8ff, .8); rim.position.set(-3, 4, -4); scene.add(rim);
      const fl = new T.Mesh(new T.CircleGeometry(3, 48), new T.MeshStandardMaterial({ color: 0x555b60, roughness: .9 })); fl.rotation.x = -Math.PI / 2; scene.add(fl);
      const cam = new T.PerspectiveCamera(30, 540 / 960, .1, 50);
      const r = e.renderer; const old = r.render; 
      window.CAP = { rigs, scene, cam, shot(name, view, t, move) {
        for (const k in rigs) { const rt = rigs[k].root; if (k === name) { scene.add(rt); rt.visible = true; rt.position.set(0, 0, 0); rt.rotation.set(0, 0, 0); } else rt.parent === scene && scene.remove(rt); }
        const c = rigs[name]; try { c.update(t ?? 0, move || 'guard', 'one_two', {}); } catch (x) { console.error('upd', x.message); }
        const V = { front: [0, 1.25, 7.2, 1.15], q: [3.6, 1.5, 6.2, 1.15], side: [7.2, 1.25, 0, 1.15], back: [-2.5, 1.5, -6.8, 1.15], head: [.8, 2.0, 2.6, 1.9], face: [0, 1.95, 2.0, 1.92], torso: [1, 1.5, 3.2, 1.35], legs: [1.5, .8, 3.6, .55] }[view];
        cam.position.set(V[0], V[1], V[2]); cam.lookAt(0, V[3], 0); r.setPixelRatio(2); r.setSize(540, 960, false); cam.aspect = 540 / 960; cam.updateProjectionMatrix();
        r.setRenderTarget(null); r.render(scene, cam); return r.domElement.toDataURL('image/jpeg', .93); } };
      return { keys: Object.keys(rigs), fangJ: rigs.fang && Object.keys(rigs.fang.joints || {}).length, lj: Object.keys(rigs.lion_kit.joints).join(','), outfits: StoryCast.outfits };
    });
    console.log(JSON.stringify(info));
    for (const name of info.keys) for (const view of (process.env.VIEWS || 'front,q,side,back,head,face,torso,legs').split(',')) {
      const d = await p.evaluate(([n, v]) => CAP.shot(n, v, 0, 'guard'), [name, view]);
      fs.writeFileSync(`${OUT}/${name}_${view}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    }
    for (const name of info.keys) { const d = await p.evaluate(([n]) => CAP.shot(n, 'q', .45, 'jab'), [name]); fs.writeFileSync(`${OUT}/${name}_jab.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
