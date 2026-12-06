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
      const originalKit=GymDeliveryArt.kit;
      GymDeliveryArt.kit=(T)=>{
        const art=originalKit(T), pieces=Array.from({length:24},(_,i)=>art.pos(i));
        let narrowestGap=Infinity;
        for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++){
          const a=pieces[i],b=pieces[j];
          const dx=Math.abs(a.x-b.x)-(a.footW*a.scale+b.footW*b.scale)/2;
          const dz=Math.abs(a.z-b.z)-(a.footD*a.scale+b.footD*b.scale)/2;
          narrowestGap=Math.min(narrowestGap,Math.max(dx,dz));
        }
        window.stockroomCartonGap=narrowestGap;
        return art;
      };
      const Base=THREE.WebGLRenderer;
      THREE.WebGLRenderer=class extends Base {
        constructor(...a){super(...a);const draw=this.render.bind(this);this.render=(scene,cam)=>{
          if(cam.isPerspectiveCamera&&scene.getObjectByName('Boxing storage rack')){
            const span=z=>new THREE.Vector3(1,0,z).project(cam).x-new THREE.Vector3(0,0,z).project(cam).x;
            window.stockroomPerspective=span(6)/span(-4);
            window.stockroomLockerClear=!!scene.getObjectByName('Gym lockers')&&!scene.getObjectByName('Hanging boxing glove');
          }
          return draw(scene,cam);
        };}
      };
      app.audio.muted=true;
      window.deliveryAudioVoices=0;
      const createOscillator=AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator=function(){
        window.deliveryAudioVoices++;
        return createOscillator.call(this);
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
        const body={left:r.left+33/192*r.width,right:r.left+164/192*r.width,top:r.top+6/256*r.height,bottom:r.top+238/256*r.height};
        const hit=targets.every(e=>{const a=e.getBoundingClientRect();return e===document.elementFromPoint(a.left+a.width/2,a.top+a.height/2);});
        const underAvatar=targets.some(e=>{const a=e.getBoundingClientRect();return a.left<body.right&&a.right>body.left&&a.top<body.bottom-4&&a.bottom>body.top;});
        return {body,perspective:window.stockroomPerspective,cartonGap:window.stockroomCartonGap,lockerClear:window.stockroomLockerClear,viewport:{left:view.left,right:view.right,top:view.top,height:view.height}, hit, underAvatar,
          minTouch:Math.min(...targets.flatMap(e=>{const r=e.getBoundingClientRect();return [r.width,r.height];})),sprite:getComputedStyle(document.querySelector('.gym-delivery-handler')).backgroundImage,
          cartonMedianWidth:targets.map(e=>e.getBoundingClientRect().width).sort((a,b)=>a-b)[12]};
      });
      console.log(w,h,JSON.stringify(m));
      assert.ok(m.body.left > w*.62 && m.body.right <= m.viewport.right);
      assert.ok(m.body.top >= m.viewport.top + m.viewport.height*.60 && m.body.bottom <= m.viewport.top + m.viewport.height - 10);
      assert.ok((m.body.bottom-m.body.top)/m.cartonMedianWidth > 1.7, 'person reads at a believable size next to cartons');
      assert.ok(m.perspective > 1.22 && m.minTouch >= 42, 'real perspective and legible touch targets');
      assert.ok(m.lockerClear && m.cartonGap > .09, 'locker retained without wall gloves; no intersecting carton flap sweeps');
      assert.ok(m.hit && !m.underAvatar, 'all carton touch targets stay clear of the figure');
      assert.match(m.sprite,/lion-stocktake-cartons\.webp/);
      if(process.argv[2]) await p.screenshot({path:path.join(process.argv[2],`stockroom-${w}x${h}.png`)});
    }
    await cartons.nth(3).tap();
    assert.ok(await p.locator('.gym-delivery-inspect').isVisible());
    if(process.argv[2]) await p.screenshot({path:path.join(process.argv[2],'stockroom-open.png')});
    assert.equal(await p.evaluate(()=>window.deliveryAudioVoices),0,'muted game audio silences a carton tap');
    await p.evaluate(()=>{app.audio.muted=false;});
    await cartons.nth(4).tap();
    assert.ok(await p.evaluate(()=>window.deliveryAudioVoices)>0,'unmuting restores the carton sound');
    await p.getByRole('button',{name:'Leave',exact:true}).tap();
    assert.deepEqual(errors,[]);
    console.log('PASS lower-right inward-facing character, three phone sizes, all 24 carton hits and inspection');
  } finally { await browser.close();server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
