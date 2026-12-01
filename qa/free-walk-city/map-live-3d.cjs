'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {CareerStore}=require('../../career-progress.js');
const {serve}=require('./serve.cjs');

(async()=>{
  const server=await serve();
  const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  try {
    const language=process.argv[2]||'en', portrait=language!=='ru';
    const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:portrait?{width:393,height:852}:{width:852,height:393},serviceWorkers:'block'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const values=new Map(),seed=new CareerStore({getItem:key=>values.get(key)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)});
    await seed.withWrite(()=>seed.create('Disposable one-map QA'));
    assert.ok((await seed.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
    await page.addInitScript(({key,value,language})=>{
      if(!localStorage.getItem(key))localStorage.setItem(key,value);
      localStorage.setItem('shadowbox-language',language);
    },{key:seed.key,value:values.get(seed.key),language});
    await page.goto('http://localhost:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:80000});
    if(process.env.GOTR_NO_STREET_WARMUP==='1'){
      await page.waitForFunction(()=>!!window.FreeWalkTown&&window.app?.engine?.coach?.anatomy);
      await page.evaluate(()=>{const b=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=b(...a);t.ready=async()=>true;return t;};app.engine.renderer.render=()=>{};});
    }
    await page.locator('.first-menu [data-entry=adventure]').tap({timeout:90000});
    await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:90000});
    await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:120000});
    const before=await page.evaluate(()=>FreeWalk.snapshot().s);
    await page.locator('.fw-exit').tap();
    await page.locator('.adv-live-map .adv-stage canvas.adv-canvas').waitFor({state:'visible',timeout:80000});
    assert.equal(await page.locator('.fw-map-board').count(),0,'no separate schematic map');
    assert.equal(await page.locator('.adv-live-map .adv-stage canvas.adv-canvas').count(),1);
    assert.equal(await page.locator('.adv-live-map .adv-pin .adv-tag').count(),0,'compact map pins never display persistent names');
    assert.ok(await page.locator('.adv-live-map .adv-live-go').isHidden());
    await page.locator('.adv-live-next').tap();
    await page.waitForTimeout(350);
    assert.equal(await page.evaluate(()=>FreeWalk.snapshot().mapOpen),true,'one physical Next Mission tap cannot retarget to the newly visible Go');
    assert.equal(await page.evaluate(()=>FreeWalk.snapshot().manual),null,'Next Mission is a preview, not a Go action');
    try{await page.waitForFunction(()=>{
      const stage=document.querySelector('.adv-live-map .adv-stage')?.dataset;
      return +stage?.routeDots>4&&stage.routeRevealed===stage.routeDots;
    },null,{timeout:35000});}
    catch(error){
      console.log(JSON.stringify(await page.evaluate(()=>({
        caption:document.querySelector('.adv-live-caption')?.textContent,
        map:document.querySelector('.adv-stage')?.dataset,
        controls:[...document.querySelectorAll('.adv-live-actions button')].map(x=>[x.textContent,x.hidden,x.disabled]),
        walk:FreeWalk.snapshot()
      }))));
      throw error;
    }
    assert.match(await page.locator('.adv-live-caption').textContent(),language==='en'?/Bruno’s gym/:language==='he'?/ברונו/:/Бруно/);
    if(process.env.GOTR_MAP_SCREENSHOT){await page.waitForTimeout(750);await page.screenshot({path:process.env.GOTR_MAP_SCREENSHOT});}
    await page.locator('.adv-live-go').tap();
    await page.waitForFunction(()=>!FreeWalk.snapshot().mapOpen&&FreeWalk.snapshot().manual?.id==='bruno');
    const after=await page.evaluate(()=>FreeWalk.snapshot());
    assert.equal(after.s.x,before.x);assert.equal(after.s.z,before.z);
    assert.equal(after.manual.step,'dream_gym_talk');
    assert.equal(await page.locator('.adv-live-map').count(),0,'return to the same walk');
    // Reopen, choose a named storefront, then use Back without replacing the
    // committed Bruno guidance. The same world/canvas is the only map.
    await page.locator('.fw-exit').tap();
    const otto=page.locator('.adv-live-map [data-place=otto]');
    await otto.tap({timeout:80000});
    assert.equal(await otto.locator('svg').count(),1,'Otto has a shop glyph');
    assert.equal(await otto.getAttribute('aria-pressed'),'true');
    await page.waitForFunction(()=>+document.querySelector('.adv-live-map .adv-live-go').dataset.dots>2);
    assert.match(await page.locator('.adv-live-caption').textContent(),language==='en'?/Otto Boxing Shop/:language==='he'?/אוטו/:/Отто/);
    assert.equal(await page.locator('.adv-live-map canvas.adv-canvas').count(),1);
    await page.locator('.adv-live-back').tap();
    assert.equal(await page.locator('.adv-live-map').count(),0);
    const back=await page.evaluate(()=>FreeWalk.snapshot());
    assert.equal(back.manual.id,'bruno');assert.equal(back.s.x,before.x);assert.equal(back.s.z,before.z);
    // A deliberate personal destination, not the currently active story
    // step: it gets a clear terrain-following ring and finishes once.
    await page.locator('.fw-exit').tap();
    await otto.tap({timeout:80000});
    await page.waitForFunction(()=>!document.querySelector('.adv-live-go')?.disabled);
    await page.locator('.adv-live-go').tap();
    await page.waitForFunction(()=>!FreeWalk.snapshot()?.mapOpen&&FreeWalk.snapshot()?.manual?.id==='otto');
    const manual = await page.evaluate(()=>{
      const t=FreeWalk.qa.town,v=t.scene.getObjectByName('Free Walk destination ring'),q=v.geometry.attributes.position;
      let clearance=Infinity;
      for(let i=0;i<q.count;i++)clearance=Math.min(clearance,v.position.y+q.getY(i)-t.grid.height(v.position.x+q.getX(i),v.position.z+q.getZ(i)));
      return {target:FreeWalk.snapshot().manual.target,dest:v.userData.destination,clearance,step:FreeWalk.storyNow()?.step};
    });
    assert.equal(manual.dest,'otto');assert.ok(manual.clearance>.095,'band remains above walking pavers around the whole perimeter');
    assert.equal(await page.evaluate(({x,z})=>FreeWalk.qa.teleport(x,z),manual.target),true);
    await page.waitForFunction(()=>FreeWalk.snapshot()?.arrived&&!FreeWalk.snapshot()?.manual&&document.querySelector('.fw-arrow').hidden);
    assert.equal(await page.evaluate(()=>!!FreeWalk.qa.town.scene.getObjectByName('Free Walk destination ring')),false,'ring removed only after arrival');
    assert.equal(await page.evaluate(({x,z})=>FreeWalk.qa.teleport(x,z),before),true);
    await page.waitForTimeout(600);
    assert.equal(await page.locator('.fw-arrow').isHidden(),true,'walking away cannot re-arm the completed guidance');
    assert.equal(await page.evaluate(()=>FreeWalk.storyNow()?.step),manual.step,'map guidance cannot change a story step');
    await page.evaluate(()=>{FreeWalk.close('quiet');ringfighterGame.open('adventure');});
    const storyMap=page.locator('dialog.game-home[open]');
    await storyMap.locator('.adv-pin[data-place=oldtown]').tap({timeout:85000});
    await page.waitForFunction(()=>{
      const d=document.querySelector('dialog.game-home .adv-stage')?.dataset;
      return +d?.routeDots>=2&&d.routeRevealed===d.routeDots;
    },null,{timeout:35000});
    assert.ok(await storyMap.locator('.adv-card').isVisible(),'chapter details stay available alongside the route preview');
    assert.equal(await page.evaluate(()=>FreeWalk.playing),false,'pin preview never switches mode or commits movement');
    assert.deepEqual(errors,[]);
    console.log('PASS shared 3D map / localized route / Go preserves exact walking position',language);
  } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
