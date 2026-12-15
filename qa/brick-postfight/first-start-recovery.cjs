'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js');
const modes=(process.argv[2]||'legacy,reload,continue').split(',');
async function seed(finished){
 const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
 await store.withWrite(()=>store.create('Disposable Bruno Continuity QA'));
 for(const step of (finished?['dream_arrival','dream_gym_talk']:['dream_arrival'])) {
  const r=await store.actionAsync({type:'adventure',adventure:'story',step});
  assert.equal(r.ok,true,JSON.stringify(r));
 }
 return {key:store.key,value:data.get(store.key),id:store.current().id,coins:store.wallet().coins};
}
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  for(const mode of modes){
   const negative=mode==='before-bruno';
   const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
   p.setDefaultTimeout(95000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   const kv=await seed(!negative);
   await p.addInitScript(kv=>{if(!localStorage.getItem(kv.key))localStorage.setItem(kv.key,kv.value);localStorage.setItem('shadowbox-language','en');},kv);
   const load={waitUntil:'domcontentloaded',timeout:120000};
   await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',load);
   await p.waitForFunction(()=>window.ringfighterGame?.store.current()&&app.engine.renderer,null,{timeout:150000,polling:250});
   const wanted=negative?'dream_gym_talk':'first_brick';
   if(mode==='continue'||negative){
    await p.locator('.first-menu [data-entry=adventure]').tap();
    await p.locator('.first-menu [data-adventure-action=continue]').tap();
   }else{
    const kind=mode==='legacy'?'film':'first-brick-start';
    const saved=await p.evaluate(kind=>{gotrBoot.adventure(ringfighterGame.store.current().id);gotrBoot.checkpoint(kind);return JSON.parse(sessionStorage.getItem('gotr.adventure.handoff'))?.kind;},kind);
    assert.equal(saved,kind);
    await p.reload(load);
   }
   await p.waitForFunction(()=>!!(window.FreeWalk?.qa.town||document.querySelector('dialog[data-gym-prompt="first_brick"][open]')||document.querySelector('dialog.game-dialog[open]')),null,{timeout:150000,polling:300});
   const state=()=>p.evaluate(()=>({id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,
    step:FreeWalk.storyPlan().step,outcome:StoryFlow.firstBrick(ringfighterGame.store.game())||null,
    town:!!FreeWalk.qa.town,run:AdventureOldTown.run?.id||null,
    bout:!!app.engine.arena?.fightView?.storyFight}));
   assert.deepEqual(await state(),{id:kv.id,coins:kv.coins,step:wanted,outcome:null,town:negative,run:null,bout:false});
   if(!negative){
    const dialog=p.locator('dialog[data-gym-prompt="first_brick"][open]');
    assert.equal(await dialog.evaluate(d=>d.matches(':modal')&&d.querySelector('.sf-beat-main').textContent.trim()==='Fight ▶'),true);
    await dialog.getByRole('button',{name:'Fight ▶',exact:true}).tap();
    await p.waitForFunction(()=>window.AdventureOldTown?.run?.id==='first_brick'&&app.engine.arena?.fightView?.storyFight&&!document.querySelector('.sf-gym-transition[open]'),null,{timeout:90000,polling:250});
    assert.deepEqual(await state(),{id:kv.id,coins:kv.coins,step:wanted,outcome:null,town:false,run:'first_brick',bout:true});
    assert.equal(await p.evaluate(()=>{const v=app.engine.arena.fightView;return v.match.firstBrickFighter===v.careerEntry.species&&v.gymFight?.ring===false;}),true);
    const goal=p.locator('#storyFightHud #advGoal');
    await goal.getByText('First fight: Brick · Box one round with Brick.',{exact:true}).waitFor({state:'visible'});
    assert.equal(await p.locator('#advGoal .adv-goal-quit').count(),0,'First Brick must not mount a map exit in its objective');
    if(mode==='continue'){
     const skip=goal.locator('[data-dev-skip-mission="first_brick"]'),confirm=p.locator('dialog.sf-dev-skip-dialog[open]');
     await skip.tap();
     await confirm.getByRole('button',{name:'Cancel',exact:true}).tap();
     assert.equal(await confirm.count(),0);
     assert.deepEqual(await state(),{id:kv.id,coins:kv.coins,step:wanted,outcome:null,town:false,run:'first_brick',bout:true});
    }
   }
   assert.deepEqual(errors,[]);console.log(mode,'PASS',JSON.stringify(await state()));await p.close();
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
