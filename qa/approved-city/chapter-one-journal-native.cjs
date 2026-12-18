'use strict';
// Preserved profile checkpoint; actual app entry, dialog buttons and touch inspect.
// QA-only teleports place the player at widely spaced, authored evidence anchors.
const assert = require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js');
(async()=>{
 const s=await serve();let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const data=new Map(), store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Chapter One QA'));
  for(const step of ['dream_arrival','dream_gym_talk','first_brick','clean_gym','night_shadow','night_bag','dream_apology','market_robber','buy_heavy_bag']){
   const m=A.missions.find(x=>x.id===step), req=step==='clean_gym'?{adventure:'gym-delivery',pairs:12,play:1}:m?{adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:step==='market_robber'?{outcome:'won'}:{})};
   const r=await store.actionAsync({type:'adventure',...req});assert.ok(r.ok,step+': '+r.error);
  }
  const id=store.current().id;
  data.set('gotr.adv.intro.'+id,'1');
  data.set('gotr-scene-'+id+':dream_offer','1');
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(data=>{for(const[k,v]of data)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  const url='http://127.0.0.1:'+s.address().port+'/?gfx=low', wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:120000,polling:125});
  const enter=async()=>{
   await wait(()=>window.FreeWalk&&window.app?.engine?.renderer&&window.CityMystery);
   if(process.env.GOTR_SNAPSHOT_ONLY==='1')await page.evaluate(()=>{
    const build=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};
    app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};
   });
   await page.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
   await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
   await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
  };
  const move=async clue=>{
   const at=await page.evaluate(clue=>{const at=FreeWalk.qa.mysteryAnchors[clue];return !!at&&FreeWalk.qa.teleport(at.x,at.z);},clue);
   assert.equal(at,true,'walkable evidence '+clue);
  };
  const tap=sel=>page.locator(sel).tap({timeout:40000});
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});await enter();
  const keys=await page.evaluate(()=>Object.keys(FreeWalk.qa.mysteryAnchors));
  assert.ok(!keys.includes('medal')&&keys.includes('trophy'));
  assert.equal(await page.locator('[data-cm-panel]').isVisible(),false,'saved win records without opening the book');
  await page.waitForFunction(id=>JSON.parse(localStorage.getItem('gotr.mystery.v2.'+id)||'{}').found?.includes('medal'),id);
  assert.equal(await page.locator('[data-cm-inspect=medal]').count(),0);
  assert.ok(!keys.includes('photo')&&!keys.includes('gloves'),'obsolete photo/crest anchors are not mounted');
  const story=()=>page.evaluate(()=>{const st=ringfighterGame.store;return {id:st.current().id,coins:st.wallet().coins,adventure:st.game().adventure};});
  const before=await story();
  const hud=await page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const book=rect('[data-cm-journal]'),logo=rect('.cm-brand-mark'),nav=rect('.fw-nav');
   return {bookLeft:book.left,bookTop:book.top,bookRight:book.right,logoBottom:logo.bottom,navLeft:nav.left,navVisible:nav.width>0};
  });
  assert.ok(hud.bookLeft<36&&hud.bookTop>=hud.logoBottom&&(!hud.navVisible||hud.bookRight<hud.navLeft),JSON.stringify(hud));
  await tap('[data-cm-journal]');
  assert.equal(await page.locator('[data-cm-panel]').isVisible(),true);
  await page.waitForFunction(()=>document.querySelector('[data-cm-panel]').hasAttribute('data-cm-opening'),null,{timeout:3500});
  assert.equal(await page.locator('[data-cm-journal]').evaluate(n=>n.parentElement.matches('dialog.free-walk[data-cm-journal-active=yes]')),true);
  assert.equal(await page.locator('.cm-brand-mark').isVisible(),true);
  assert.equal(await page.locator('.cm-journal-name').count(),0,'title belongs on the cover');
  await page.waitForFunction(()=>document.querySelector('[data-cm-panel]').dataset.cmOpening==='growing',null,{timeout:2000});
  const trace=await page.evaluate(()=>new Promise(resolve=>{
   const states=[],p=document.querySelector('[data-cm-panel]');
   let prior='',base=performance.now();
   function frame(timestamp){
    const mode=p.dataset.cmOpening||'open',art=p.querySelector('.cm-book-opening-cover');
    if(mode!==prior){states.push({mode,t:timestamp-base,src:art?.currentSrc});prior=mode;}
    if(mode==='growing'||mode==='playing'||mode==='revealing')requestAnimationFrame(frame);
    else resolve(states);
   }
   requestAnimationFrame(frame);
  }));
  assert.deepEqual(trace.map(x=>x.mode),['growing','playing','revealing','open']);
  assert.match(trace[1].src,/notebook-hinge-en\.webp/);
  assert.ok(trace[1].t-trace[0].t>1100&&trace[1].t-trace[0].t<1900,JSON.stringify(trace));
  assert.ok(trace[2].t-trace[1].t>=590&&trace[2].t-trace[1].t<=880,JSON.stringify(trace));
  console.log('PASS independent 1.44s growth and 0.68s hinged opening',JSON.stringify(trace));
  assert.equal(await page.locator('.fw-view-tools').evaluate(x=>x.inert),true);
  const origin=await page.locator('[data-cm-panel]').evaluate(el=>{
   const parent=el.parentElement.getBoundingClientRect(), icon=el.parentElement.querySelector('.cm-journal-book').getBoundingClientRect();
   return [parent.left+parent.width/2+parseFloat(el.style.getPropertyValue('--cm-open-from-x'))-icon.left-icon.width/2,
           parent.top+parent.height/2+parseFloat(el.style.getPropertyValue('--cm-open-from-y'))-icon.top-icon.height/2];
  });
  assert.ok(origin.every(x=>Math.abs(x)<=2),JSON.stringify(origin));
  await page.waitForFunction(()=>!document.querySelector('[data-cm-panel]').hasAttribute('data-cm-opening'),null,{timeout:7000});
  assert.equal(await page.locator('img.cm-book-opening-cover').count(),0);
  console.log('PASS Journal top-left HUD, approved Blender image decodes and detaches on time');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.fw-view-tools').evaluate(x=>x.inert),false);
  const collect=async clue=>{
   await move(clue);await tap('[data-cm-inspect="'+clue+'"]');
   assert.equal(await page.locator('[data-cm-clue="'+clue+'"]').count(),1);
   await tap('[data-cm-close]');
  };
  assert.equal(await page.locator('[data-cm-inspect=medal]').count(),0);
  await collect('trophy');
  await collect('trophy_tag');
  await move('trophy_end');
  const cityPosition=()=>page.evaluate(()=>{const f=FreeWalk.snapshot();return [f.s.x,f.s.z,f.mapOpen];});
  const casePosition=await cityPosition();
  await tap('[data-cm-inspect="trophy_end"]');
  const close=page.locator('[data-cm-panel][data-cm-view=case] [data-cm-close]');
  const corner=await close.evaluate(button=>{
   const outer=button.closest('[data-cm-panel]').getBoundingClientRect(),target=button.getBoundingClientRect();
   return {top:target.top-outer.top,right:outer.right-target.right,width:target.width,height:target.height,glyph:getComputedStyle(button,'::after').content};
  });
  assert.ok(corner.top<=18&&corner.right<=18&&corner.width>=44&&corner.height>=44&&corner.glyph==='"×"',JSON.stringify(corner));
  await close.tap();
  await page.locator('[data-cm-panel]').waitFor({state:'hidden',timeout:3500});
  assert.deepEqual(await cityPosition(),casePosition,'closing the evidence case keeps the player on the same street and does not open the map');
  await tap('[data-cm-inspect="trophy_end"]');
  console.log('PASS real city evidence × closes from the journal corner without moving the player');
  await tap('[data-cm-answer="0"]');
  assert.ok((await page.locator('.cm-feedback').textContent()).trim(),'wrong answer has feedback');
  assert.equal(await page.locator('[data-cm-clue=trophy_end]').count(),0,'wrong answer does not record');
  await tap('[data-cm-answer="1"]');
  assert.match(await page.locator('.cm-evidence').textContent(),/184/);
  await tap('[data-cm-confirm="trophy_end"]');
  assert.equal(await page.locator('[data-cm-clue="trophy_end"]').count(),1);
  assert.equal(await page.locator('[data-cm-clue]').count(),1,'only one recorded clue is visible');
  assert.equal(await page.locator('.cm-book-count').textContent(),'01 / 04');
  assert.equal(await page.locator('[data-cm-prev],[data-cm-next]').count(),0,'no visible pagination buttons');
  await tap('[data-cm-pin="trophy_end"]');
  const touchWire=await page.context().newCDPSession(page);
  const swipe=async(dx,dy)=>{
   const paper=await page.locator('.cm-book-page .cm-book-text').boundingBox();
   assert.ok(paper);const x=Math.round(paper.x+paper.width/2),y=Math.round(paper.y+paper.height/2);
   const stream=(type,pts)=>touchWire.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
   await stream('touchStart',[{x,y,id:1}]);
   for(let i=1;i<=5;i++)await stream('touchMove',[{x:x+dx*i/5,y:y+dy*i/5,id:1}]);
   await stream('touchEnd',[]);
  };
  await swipe(-82,5);
  await wait(()=>!!document.querySelector('[data-cm-clue="trophy_tag"]'));
  assert.equal(await page.locator('.cm-book-count').textContent(),'02 / 04');
  assert.equal(await page.locator('[data-cm-clue="trophy_tag"]').getAttribute('data-cm-turn'),'next');
  await swipe(2,55);
  assert.equal(await page.locator('[data-cm-clue="trophy_tag"]').count(),1,'vertical gesture does not turn');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('[data-cm-clue="trophy_end"]').count(),1);
  await tap('[data-cm-tab=index]');
  assert.equal(await page.locator('[data-cm-goto]').count(),4,'contents only include recorded clues');
  assert.equal(await page.locator('[data-cm-goto=photo],[data-cm-goto=gloves]').count(),0);
  await tap('[data-cm-goto=medal]');
  assert.equal(await page.locator('[data-cm-clue=medal]').count(),1);
  assert.equal(await page.locator('[data-cm-panel] [data-cm-map]').count(),0,'older clues cannot open the map');
  assert.equal(await page.locator('.cm-book-kicker').textContent(),'Market','clue location remains readable');
  assert.equal(await page.evaluate(()=>FreeWalk.snapshot().mapOpen),false);
  await tap('[data-cm-tab=index]');await tap('[data-cm-tab=theory]');
  assert.equal(await page.locator('[data-cm-clue]').count(),0,'notes are separate from evidence');
  await page.locator('[data-cm-panel] textarea').fill('My test observation');
  await tap('[data-cm-close]');
  assert.deepEqual(await story(),before,'optional cases do not touch story or wallet');
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gotr.mystery.v2.'+ringfighterGame.store.current().id)));
  const saved=await state();assert.deepEqual(saved.found,['medal','trophy','trophy_tag','trophy_end']);assert.deepEqual(saved.pins,['trophy_end']);
  const locale=async(lang,expected)=>{
   await page.evaluate(l=>app.setLanguage(l),lang);
   await wait(expected=>document.querySelector('[data-cm-journal]').getAttribute('aria-label')===expected,expected);
   await tap('[data-cm-journal]');
   assert.equal(await page.locator('#cm-heading').textContent(),expected);
   assert.match(await page.locator('.cm-journal-book').getAttribute('src'),new RegExp('notebook-icon-'+lang+'\\.webp'));
   assert.equal(await page.locator('[data-cm-panel]').evaluate(n=>getComputedStyle(n).direction),'ltr');
   await tap('[data-cm-close]');
  };
  await locale('he','יומן רמזים');await locale('ru','Дневник улик');await locale('en','Clue journal');
  await page.reload({waitUntil:'domcontentloaded'});await enter();assert.deepEqual(await state(),saved);
  await tap('[data-cm-journal]');await tap('[data-cm-tab=index]');await tap('[data-cm-tab=theory]');assert.equal(await page.locator('[data-cm-panel] textarea').inputValue(),'My test observation');
  assert.deepEqual(errors,[]);
  if(process.env.GOTR_JOURNAL_SHOT)await page.screenshot({path:process.env.GOTR_JOURNAL_SHOT,timeout:15000});
  console.log('PASS Journal UI: active anchors and retired photo trail, native tap, correct/wrong deduction, no story/wallet change, pin/theory reload, EN/HE/RU; movement simulated only to position fixtures.');
 }finally{if(browser)await browser.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
