'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
const key='gotr.mystery.v2.case-scroll-qa',seed={found:['father_letter','trophy','trophy_tag'],pins:['trophy'],deduced:[],theory:'Keep note'};
(async()=>{
 const browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 let defects=0, scrollCases=0;
 try{
 for(const viewport of [{width:280,height:568},{width:320,height:568},{width:393,height:852},{width:568,height:320},{width:667,height:375},{width:852,height:393}])for(const locale of ['en','he','ru']){
  const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://journal.test/**',async route=>{
   const pathname=new URL(route.request().url()).pathname;
   if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>'});
   const asset=path.resolve(root,'.'+pathname);
   if(!asset.startsWith(root+path.sep)||!fs.existsSync(asset)||!fs.statSync(asset).isFile())return route.fulfill({status:404,body:''});
   return route.fulfill({contentType:{'.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'}[path.extname(asset)]||'application/octet-stream',path:asset});
  });
  await page.goto('http://journal.test/');
  for(const f of ['adventure/free-walk/free-walk.css','journal-book.css'])await page.addStyleTag({content:fs.readFileSync(path.join(root,f),'utf8')});
  await page.addScriptTag({content:fs.readFileSync(path.join(root,'adventure/free-walk/city-mystery.js'),'utf8')});
  const position=await page.evaluate(({locale,key,seed})=>{
   localStorage.setItem(key,JSON.stringify(seed));
   const d=document.createElement('dialog');d.className='free-walk';d.lang=locale;
   d.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;box-sizing:border-box;background:#252d32';
   document.body.append(d);d.showModal();
   const R={d,opts:{},s:{x:0,z:0},cityMap:null};
   const town={targets:{otto:{x:100,z:200},market_stall:{x:180,z:200}},grid:{allowed:()=>true},blocked:()=>false};
   window.qaR=R;window.qaJournal=CityMystery.mount({R,tools:{},lang:()=>locale,pause:()=>{},complete:step=>step==='buy_heavy_bag',profile:'case-scroll-qa'});
   qaJournal.bind(town);const anchor=qaJournal.anchors.trophy_end;if(!anchor)throw Error('Missing actual case anchor');
   R.s={x:anchor.x,z:anchor.z};qaJournal.tick();
   return {x:R.s.x,z:R.s.z};
  },{locale,key,seed});
  const panel=page.locator('[data-cm-panel]'),near=page.locator('[data-cm-inspect=trophy_end]');
  const state=()=>page.evaluate(k=>({map:qaR.cityMap,x:qaR.s.x,z:qaR.s.z,open:qaR.mysteryOpen,save:JSON.parse(localStorage.getItem(k))}),key);
  const open=async()=>{await near.tap();assert.equal(await panel.getAttribute('data-cm-view'),'case');};
  const rect=()=>page.evaluate(()=>{const c=document.querySelector('[data-cm-close]').getBoundingClientRect();return{x:c.left+c.width/2,y:c.top+c.height/2,w:c.width,h:c.height};});
  await open();assert.equal(await panel.locator('[data-cm-answer]').count(),3);
  const initial=await rect();
  assert(initial.w>=44&&initial.h>=44);
  // A real trusted wrong answer adds the localized feedback and lengthens
  // the case. Scroll to its end (same as a player's vertical paper scroll).
  await panel.locator('[data-cm-answer="2"]').tap();
  assert((await panel.locator('.cm-feedback').textContent()).trim().length>0);
  const m=await page.evaluate(({initial})=>{
   const p=document.querySelector('[data-cm-panel]'),scroller=p.querySelector('.cm-case-body')||p;
   scroller.scrollTop=scroller.scrollHeight;
   const r=p.getBoundingClientRect(),b=p.querySelector('[data-cm-close]').getBoundingClientRect(),h=p.querySelector('.cm-header').getBoundingClientRect();
   const hit=document.elementFromPoint(initial.x,initial.y)?.closest('[data-cm-close]');
   return {scroll:scroller.scrollTop,panelScroll:p.scrollTop,closeY:b.top+b.height/2,closeTop:b.top,bookTop:r.top,closeW:b.width,closeH:b.height,headingY:h.top,delta:initial.y-(b.top+b.height/2),hit:!!hit,overflow:scroller.scrollHeight-scroller.clientHeight};
  },{initial});
  if(m.scroll>1)scrollCases++;
  if(baseline){
   if(m.scroll>1&&m.delta>1&&!m.hit)defects++;
   if(m.hit)await page.touchscreen.tap(initial.x,initial.y);else await page.keyboard.press('Escape');
  }else{
   assert(m.panelScroll===0&&Math.abs(m.delta)<=.25&&m.hit,JSON.stringify({viewport,locale,m,initial}));
   assert(m.closeW>=44&&m.closeH>=44,JSON.stringify(m));
   await page.touchscreen.tap(initial.x,initial.y);
  }
  assert(await panel.isHidden());
  assert.deepEqual(await state(),{map:null,...position,open:false,save:seed});
  // The repair must not change the case path or unlock evidence prematurely.
  await open();await panel.locator('[data-cm-answer="1"]').tap();
  assert.equal(await panel.getAttribute('data-cm-view'),'case');
  assert.equal(await panel.locator('[data-cm-confirm=trophy_end]').count(),1);
  const deduced={...seed,deduced:['trophy_end']};
  assert.deepEqual(await state(),{map:null,...position,open:true,save:deduced});
  const evidenceClose=await rect();
  if(baseline)await page.keyboard.press('Escape');
  else await page.touchscreen.tap(evidenceClose.x,evidenceClose.y);
  assert(await panel.isHidden());assert.deepEqual(await state(),{map:null,...position,open:false,save:deduced});
  await open();assert.equal(await panel.locator('[data-cm-answer]').count(),0);
  await panel.locator('[data-cm-confirm=trophy_end]').tap();
  assert.equal(await panel.locator('[data-cm-clue]').getAttribute('data-cm-clue'),'trophy_end');
  const expected={...seed,found:[...seed.found,'trophy_end']};
  assert.deepEqual(await state(),{map:null,...position,open:true,save:expected});
  await panel.locator('[data-cm-close]').tap();assert(await panel.isHidden());
  assert.deepEqual(await state(),{map:null,...position,open:false,save:expected});assert.deepEqual(errors,[]);
  console.log(baseline?'BASELINE':'PASS',viewport.width+'x'+viewport.height,locale,JSON.stringify(m));await context.close();
 }
 assert(scrollCases>0,'No case content actually scrolled; fixture did not exercise the bug');
 if(baseline){assert(defects>0,'Expected genuine scrolling X to be displaced and untappable at its original position');console.log('REPRODUCED scrollCases='+scrollCases+' displacedClose='+defects);}
 else console.log('PASS stationary 44px close after '+scrollCases+' scroll cases; wrong/correct/evidence/close/reopen and save/location preserved');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
