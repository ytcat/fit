'use strict';
// A saved win at the Market checkpoint; enter through Continue and open the journal with touch.
const assert = require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js');
(async()=>{
 const s=await serve();let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const data=new Map(), store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Chapter One QA'));
  for(const step of ['dream_arrival','dream_gym_talk','first_brick','clean_gym','night_shadow','night_bag','dream_apology','market_robber']){
   const m=A.missions.find(x=>x.id===step), req=step==='clean_gym'?{adventure:'gym-delivery',pairs:12,play:1}:m?{adventure:'mission',missionId:step,measured:{[m.metric]:m.thresholds[0]}}:{adventure:'story',step,...(step==='first_brick'?{outcome:'lost'}:step==='market_robber'?{outcome:'won'}:{})};
   const r=await store.actionAsync({type:'adventure',...req});assert.ok(r.ok,step+': '+r.error);
  }
  const id=store.current().id;
  data.set('gotr.adv.intro.'+id,'1');
  data.set('gotr.mystery.v2.'+id,JSON.stringify({found:['father_letter']}));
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
  const tapJournal=()=>tap('[data-cm-journal]');
  const clue=page.locator('[data-cm-clue=medal]');
  await tapJournal();
  await clue.waitFor({state:'visible',timeout:10000});
  assert.match(await clue.textContent(),/bronze medal/i);
  await tap('[data-cm-page-turn=next]');
  await page.locator('[data-cm-father=yes] [data-cm-clue=father_letter]').waitFor({state:'visible',timeout:10000});
  await tap('[data-cm-page-turn=prev]');
  await clue.waitFor({state:'visible',timeout:10000});
  await tap('[data-cm-close]');
  assert.deepEqual(await story(),before,'recording the medal does not change story progression or coins');
  await page.reload({waitUntil:'domcontentloaded'});await enter();
  await tapJournal();
  await clue.waitFor({state:'visible',timeout:10000});
  const persisted=await page.evaluate(id=>JSON.parse(localStorage.getItem('gotr.mystery.v2.'+id)),id);
  assert.equal(persisted.found.filter(x=>x==='medal').length,1);
  assert.equal(await page.locator('[data-cm-inspect=medal]').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS phone Chromium: saved Market win → actual Continue → no marker, no forced journal → tap opens medal; arrows reach and return from father’s letter; persists once after reload; story and wallet unchanged');
 }finally{if(browser)await browser.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
