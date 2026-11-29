'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve, boot } = require('./serve.cjs');

(async () => {
  const output = process.argv[2], mode = process.argv[3] || 'day';
  assert.ok(['day', 'evening-fallback'].includes(mode));
  const fallback = mode === 'evening-fallback';
  const server = await serve(), browser = await chromium.launch({
    executablePath: process.env.GOTR_CHROMIUM_EXECUTABLE,
  });
  try {
    const page = await browser.newPage({ viewport:{width:393,height:852}, hasTouch:true, isMobile:true });
    let skipped = 0;
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    if (fallback) await page.route('**/gloryland-street-props.glb*', route => { skipped++; return route.abort(); });
    await boot(page, 'http://127.0.0.1:' + server.address().port, 'en', 'Docks bin QA');
    await page.evaluate(look => FreeWalk.open({start:'docks', look}), fallback ? 'evening' : 'day');
    await page.waitForFunction(() => !!FreeWalk.qa.town && !FreeWalk.snapshot().busy, null, {timeout:220000});
    const result = await page.evaluate(({ capture }) => {
      const t = FreeWalk.qa.town, dock = t.scene.getObjectByName('walk set docks');
      const V = THREE.Vector3;
      const at = (x,y,z) => dock.localToWorld(new V(x,y,z));
      t.scene.updateMatrixWorld(true);
      const solids = [];
      dock.traverse(o => { if (o.isMesh && ['street', 'props (gloss)'].includes(o.name)) solids.push(o); });
      const origin = at(6.4, 1.2, .85);
      const ray = new THREE.Raycaster(origin, new V(0,-1,0), 0, 1.3);
      const top = ray.intersectObjects(solids, false)[0]?.point.y - dock.position.y;
      const walkable = (x,z) => { const p = at(x,0,z); return t.grid.allowed(p.x,p.z); };
      const corridor = [-3.7,0,3.7].flatMap(x => Array.from({length:19}, (_,i) => walkable(x,-6+i*.5)));
      const quay = Array.from({length:13}, (_,i) => walkable(4 + i*.35, 2.35));
      const target = t.targets.docks_quay;
      let image;
      if (capture) {
        const camera = new THREE.PerspectiveCamera(57,393/852,.08,420);
        camera.position.copy(at(3.45,1.75,4.95)); camera.lookAt(at(6.25,1.15,.4));
        const r = new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
        r.setSize(393,852); r.outputEncoding = THREE.sRGBEncoding; r.render(t.scene,camera);
        image = r.domElement.toDataURL(); r.dispose(); r.forceContextLoss();
      }
      return { top, authored:!!CityAssets.propKit(CityAssets.cached(['props'],false))?.get('Bin'), solid:!walkable(6.4,.85), corridor, quay,
        arrival:t.grid.allowed(target.x,target.z), touch:navigator.maxTouchPoints, width:innerWidth, image };
    }, {capture:!!output});
    const { image, ...proof } = result;
    console.log(JSON.stringify({ mode, skipped, ...proof }));
    if (output) {
      fs.mkdirSync(output, {recursive:true});
      fs.writeFileSync(path.join(output, mode+'.png'), Buffer.from(image.split(',')[1], 'base64'));
    }
    assert.equal(result.width,393);
    assert.ok(result.touch && result.arrival);
    assert.equal(skipped > 0, fallback);
    assert.equal(result.authored, !fallback);
    assert.ok(result.top > .7 && result.top < 1.05, 'actual bin geometry is at the expected spot and height');
    assert.ok(result.solid, 'the bin is not walk-through');
    assert.ok(result.corridor.every(Boolean) && result.quay.every(Boolean), 'entrance and quay lane stay open');
    assert.deepEqual(errors,[]);
    console.log('PASS dockside bin: geometry and pedestrian clearance');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
