'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve, boot } = require('../free-walk-city/serve.cjs');
(async () => {
  const server = await serve(), browser = await chromium.launch({
    executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE, args:['--no-sandbox','--enable-unsafe-swiftshader'],
  });
  try {
    const p = await browser.newPage({ viewport:{width:393,height:852}, reducedMotion:'reduce', isMobile:true, hasTouch:true });
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await boot(p, 'http://localhost:'+server.address().port, 'en', 'Delivery Layout QA');
    await p.evaluate(() => {
      const Base=THREE.WebGLRenderer;
      THREE.WebGLRenderer=class extends Base {
        constructor(...a){super(...a);const draw=this.render.bind(this);this.render=(scene,cam)=>{
          if(cam.isPerspectiveCamera&&scene.getObjectByName('Boxing storage rack')){
            const span=z=>new THREE.Vector3(1,0,z).project(cam).x-new THREE.Vector3(0,0,z).project(cam).x;
            window.stockroomPerspective=span(6)/span(-4);
          }
          return draw(scene,cam);
        };}
      };
      GymDelivery.open({lang:'en'});
    });
    const cartons=p.locator('dialog.gym-delivery[open] .gym-delivery-carton');
    await cartons.nth(23).waitFor();
    for (const [w,h] of [[393,852],[375,667],[393,650]]) {
      await p.setViewportSize({width:w,height:h});
      await p.waitForTimeout(250);
      const m = await p.evaluate(() => {
        const view=document.querySelector('.gym-delivery-viewport').getBoundingClientRect(), r=document.querySelector('.gym-delivery-handler').getBoundingClientRect();
        const targets=[...document.querySelectorAll('.gym-delivery-carton')];
        const body={left:r.left+31/192*r.width,right:r.left+164/192*r.width,top:r.top+6/256*r.height,bottom:r.top+237/256*r.height};
        const hit=targets.every(e=>{const a=e.getBoundingClientRect();return e===document.elementFromPoint(a.left+a.width/2,a.top+a.height/2);});
        const underAvatar=targets.some(e=>{const a=e.getBoundingClientRect();return a.left<body.right&&a.right>body.left&&a.top<body.bottom-4&&a.bottom>body.top;});
        return {body,perspective:window.stockroomPerspective,viewport:{left:view.left,right:view.right,top:view.top,height:view.height}, hit, underAvatar,
          minTouch:Math.min(...targets.flatMap(e=>{const r=e.getBoundingClientRect();return [r.width,r.height];})),sprite:getComputedStyle(document.querySelector('.gym-delivery-handler')).backgroundImage,
          cartonMedianWidth:targets.map(e=>e.getBoundingClientRect().width).sort((a,b)=>a-b)[12]};
      });
      console.log(w,h,JSON.stringify(m));
      assert.ok(m.body.left > w*.62 && m.body.right <= m.viewport.right);
      assert.ok(m.body.top >= m.viewport.top + m.viewport.height*.60 && m.body.bottom <= m.viewport.top + m.viewport.height - 10);
      assert.ok((m.body.bottom-m.body.top)/m.cartonMedianWidth > 1.7, 'person reads at a believable size next to cartons');
      assert.ok(m.perspective > 1.22 && m.minTouch >= 42, 'real perspective and legible touch targets');
      assert.ok(m.hit && !m.underAvatar, 'all carton touch targets stay clear of the figure');
      assert.match(m.sprite,/lion-stocktake-rear\.webp/);
      if(process.argv[2]) await p.screenshot({path:path.join(process.argv[2],`stockroom-${w}x${h}.png`)});
    }
    await cartons.nth(3).tap();
    assert.ok(await p.locator('.gym-delivery-inspect').isVisible());
    if(process.argv[2]) await p.screenshot({path:path.join(process.argv[2],'stockroom-open.png')});
    assert.deepEqual(errors,[]);
    console.log('PASS lower-right rear-view character, three phone sizes, all 24 carton hits and inspection');
  } finally { await browser.close();server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
