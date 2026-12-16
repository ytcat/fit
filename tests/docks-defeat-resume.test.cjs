'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(process.env.GOTR_OLDTOWN_SOURCE||'adventure/oldtown.js','utf8');
const test=require('node:test');
const mk=()=>({append(){},remove(){},setAttribute(){},querySelector:()=>null,style:{},classList:{add(){},remove(){}}});
function fixture({arrived=true,won=false,saved=true,replay=false}={}){
 let checkpoint=null, attempt=null;const records=[],storage=new Map(),document={body:mk(),documentElement:{dir:'ltr'},querySelector:()=>null,getElementById:()=>null,createElement:mk};
 const store={current:()=>({id:'dock-profile'}),game:()=>({}),actionAsync:async a=>{records.push(a);return {ok:saved,coins:0};}};
 const view={careerEntry:{species:'lion'},match:{result:{winner:won?'lion':'rabbit'},fighters:{lion:{},rabbit:{skill:0,power:1,tempo:1}}}};
 const window={app:{engine:{arena:{},career:{},stage:mk()}},FreeWalk:{storyArrived:id=>id==='docks_fight'&&arrived},
   AdventureProgress:{dreamDone:()=>replay,freeMode:()=>false},StoryFlow:{copy:{en:{goal:'Goal: {t}'}},find:id=>({id,title:{en:'Docks fight'},goal:{en:'Win'}})},
   gotrBoot:{checkpoint(k){checkpoint=k;}},GameDomain:{freeMode:()=>false}};
 vm.runInNewContext(source,{window,document,console,performance,setTimeout:()=>0,clearTimeout(){},localStorage:{setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
 return {records,storage,checkpoint:()=>checkpoint,async play(){
   const ctx={store,change:async()=>true,startFight:()=>{window.app.engine.arena.fightView=view;}};
   assert.equal(await window.AdventureOldTown.storyFightStart(ctx,'docks_fight'),true);
   attempt=checkpoint;
   await window.AdventureOldTown.storyFightDone(view);
   return attempt;
 }};
}
test('Docks loss preserves an arrived player retry and records no story result',async()=>{
 const f=fixture();
 assert.equal(await f.play(),'docks-entry');
 assert.equal(f.checkpoint(),'docks-entry');
 assert.deepEqual(f.records,[]);assert.equal(f.storage.size,0);
});
test('A first Docks win keeps the established paid-victory film recovery',async()=>{
 const f=fixture({won:true});
 await f.play();assert.equal(f.checkpoint(),'film');
 assert.equal(f.records.length,1);assert.equal(f.records[0].outcome,'won');
 assert.equal(f.storage.get('gotr.adv.docks-victory.dock-profile'),'1');
});
test('A failed win write falls back to the arrived Docks retry',async()=>{
 const f=fixture({won:true,saved:false});
 await f.play();assert.equal(f.checkpoint(),'docks-entry');assert.equal(f.storage.size,0);
});
test('A Docks loss without a persisted arrival does not invent a recovery point',async()=>{
 const f=fixture({arrived:false});
 assert.equal(await f.play(),null);assert.equal(f.checkpoint(),null);
});
