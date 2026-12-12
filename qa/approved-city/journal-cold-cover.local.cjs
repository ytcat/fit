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
  const mode=process.env.COLD_MODE||'slow';
  if(mode==='reduced')await page.emulateMedia({reducedMotion:'reduce'});
  let fetchStart=0,fetchDone=0,fetches=0;
  await page.route('**/notebook-cover-en.webp*',async route=>{
   if(!fetchStart)fetchStart=Date.now();fetches++;
   if(mode==='missing'){await route.abort('failed');return;}
   const response=await route.fetch();
   await new Promise(r=>setTimeout(r,1750));
   fetchDone=Date.now();
   await route.fulfill({response});
  });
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
   await wait(()=>window.FreeWalk&&window.app?.engine?.coach?.anatomy&&window.CityMystery);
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
  await page.goto(url,{waitUntil:'domcontentloaded'});await enter();
  const keys=await page.evaluate(()=>Object.keys(FreeWalk.qa.mysteryAnchors));assert.equal(keys.length,14);
  const story=()=>page.evaluate(()=>{const st=ringfighterGame.store;return {id:st.current().id,coins:st.wallet().coins,adventure:st.game().adventure};});
  const before=await story();
  const hud=await page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const book=rect('[data-cm-journal]'),logo=rect('.cm-brand-mark'),nav=rect('.fw-nav');
   return {bookLeft:book.left,bookTop:book.top,bookRight:book.right,logoBottom:logo.bottom,navLeft:nav.left,navVisible:nav.width>0};
  });
  assert.ok(hud.bookLeft<36&&hud.bookTop>=hud.logoBottom&&(!hud.navVisible||hud.bookRight<hud.navLeft),JSON.stringify(hud));
  // The real displayed HUD leads the player to tap; allow a short reading pause.
  await page.waitForTimeout(2450);
  if(mode==='slow') await page.evaluate(()=>{
   const panel=document.querySelector('[data-cm-panel]');
   const states=window.qaJournalOpening=[];
   const observer=new MutationObserver(records=>{
    // A loaded cover can move waiting -> growing in the same task.
    // The next record's old value is the intermediate state in that case.
    records.forEach((record,i)=>{
     const stage=i+1<records.length?records[i+1].oldValue:panel.getAttribute('data-cm-opening');
     const mode=stage||'open';
     if(states.at(-1)?.mode===mode)return;
     const art=panel.querySelector('.cm-book-opening-cover');
     states.push({mode,t:performance.now(),src:art?.currentSrc||art?.src});
     if(mode==='open')observer.disconnect();
    });
   });
   observer.observe(panel,{attributes:true,attributeFilter:['data-cm-opening'],attributeOldValue:true});
  });
  const beforeTap=Date.now();
  await tap('[data-cm-journal]');
  console.log('cover load before tap?',fetchStart>0&&fetchStart<beforeTap,'response before tap?',fetchDone>0&&fetchDone<beforeTap);
  assert.equal(await page.locator('[data-cm-panel]').isVisible(),true);
  if(mode!=='slow'){
   await page.waitForFunction(()=>!document.querySelector('[data-cm-panel]').hasAttribute('data-cm-opening'));
   assert.equal(await page.locator('.cm-book-opening-cover').count(),0);
   assert.ok(mode==='reduced'?fetches===0:fetches>=1&&fetches<=2,'at most one interactive retry for failed warm asset');
   await tap('[data-cm-close]');
   assert.equal(await page.locator('.fw-view-tools').evaluate(x=>x.inert),false);
   assert.deepEqual(await story(),before);
   console.log('PASS '+mode+' cover falls back to an operable, cleanly closable journal');
   return;
  }
  assert.equal(await page.locator('[data-cm-journal]').evaluate(n=>n.parentElement.matches('dialog.free-walk[data-cm-journal-active=yes]')),true);
  assert.equal(await page.locator('.cm-brand-mark').isVisible(),true);
  assert.equal(await page.locator('.cm-journal-name').count(),0,'title belongs on the cover');
  await page.waitForFunction(()=>window.qaJournalOpening.at(-1)?.mode==='open',null,{timeout:9500});
  const trace=await page.evaluate(()=>qaJournalOpening.filter(x=>x.mode!=='waiting'));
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
  assert.ok(fetchStart&&fetchStart<beforeTap&&fetchDone<beforeTap,'cold cover prep starts only when real HUD is available, before tap');
  assert.deepEqual(await story(),before);
  console.log('PASS real mobile tap on slow first cover, unskipped animation and no mutated progression');
 }finally{if(browser)await browser.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
