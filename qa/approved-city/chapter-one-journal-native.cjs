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
  await tap('[data-cm-journal]');
  assert.equal(await page.locator('[data-cm-panel]').isVisible(),true);
  assert.equal(await page.locator('.fw-view-tools').evaluate(x=>x.inert),true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.fw-view-tools').evaluate(x=>x.inert),false);
  const collect=async clue=>{
   await move(clue);await tap('[data-cm-inspect="'+clue+'"]');
   assert.equal(await page.locator('[data-cm-clue="'+clue+'"]').count(),1);
   await tap('[data-cm-close]');
  };
  await collect('photo');
  await collect('trophy');
  await collect('trophy_tag');
  await move('trophy_end');await tap('[data-cm-inspect="trophy_end"]');
  await tap('[data-cm-answer="0"]');
  assert.ok((await page.locator('.cm-feedback').textContent()).trim(),'wrong answer has feedback');
  assert.equal(await page.locator('[data-cm-clue=trophy_end]').count(),0,'wrong answer does not record');
  await tap('[data-cm-answer="1"]');
  assert.match(await page.locator('.cm-evidence').textContent(),/184/);
  await tap('[data-cm-confirm="trophy_end"]');
  assert.equal(await page.locator('[data-cm-clue="trophy_end"]').count(),1);
  await tap('[data-cm-pin="trophy_end"]');
  await page.locator('[data-cm-panel] textarea').fill('My test observation');
  await tap('[data-cm-close]');
  assert.deepEqual(await story(),before,'optional cases do not touch story or wallet');
  const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('gotr.mystery.v2.'+ringfighterGame.store.current().id)));
  const saved=await state();assert.deepEqual(saved.found,['photo','trophy','trophy_tag','trophy_end']);assert.deepEqual(saved.pins,['trophy_end']);
  const locale=async(lang,expected)=>{
   await page.evaluate(l=>app.setLanguage(l),lang);
   await wait(expected=>document.querySelector('[data-cm-journal]').getAttribute('aria-label')===expected,expected);
   await tap('[data-cm-journal]');
   assert.equal(await page.locator('#cm-heading').textContent(),expected);
   await tap('[data-cm-close]');
  };
  await locale('he','יומן רמזים');await locale('ru','Дневник улик');await locale('en','Clue journal');
  await page.reload({waitUntil:'domcontentloaded'});await enter();assert.deepEqual(await state(),saved);
  await tap('[data-cm-journal]');assert.equal(await page.locator('[data-cm-panel] textarea').inputValue(),'My test observation');
  assert.deepEqual(errors,[]);
  if(process.env.GOTR_JOURNAL_SHOT)await page.screenshot({path:process.env.GOTR_JOURNAL_SHOT,timeout:15000});
  console.log('PASS Journal UI: 14 actual anchors, native tap, correct/wrong deduction, no story/wallet change, pin/theory reload, EN/HE/RU; movement simulated only to position fixtures.');
 }finally{if(browser)await browser.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
