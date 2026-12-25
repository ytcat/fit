'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'../adventure/oldtown.js'),'utf8'),g=s.slice(s.indexOf('  const rendererRetryWalk ='),s.indexOf('  function showFairWalkRetry(')),w=s.slice(s.indexOf('  function startStoryWalk(id)'),s.indexOf('  /** After a story event:'));
async function test({step='buy_heavy_bag',id=step,available=true,open=false,changeProfile=false,paid=false}){
 const calls={panel:[],arrive:[],before:[],open:[],covers:[]};let profile='p';
 const F={storyWalk:()=>({step}),available:()=>available,open:async o=>{calls.open.push(o);if(changeProfile)profile='q';return open;},arrive:(...a)=>calls.arrive.push(a)};
 const ctx={FWalk:()=>F,walkFilms:{},window:{},rg:()=>({store:{current:()=>({id:profile})},retryPaidBagWalk:()=>paid}),closeBeat(){},cleanup(){},needsWalkFilm:()=>false,showFairWalkRetry:(...a)=>calls.panel.push(a.slice(1)),coverWhile:fn=>{const p=fn();calls.covers.push(p);return p;},before:(...a)=>calls.before.push(a),gameCtx:()=>({})};
 const gate=vm.runInNewContext(g+w+'; walkGate',ctx),ret=gate(id);await Promise.all(calls.covers);
 return {ret,calls};
}
(async()=>{
 let r=await test({available:false});assert.equal(r.ret,true);assert.equal(r.calls.panel.length,1);assert.equal(r.calls.open.length,0);
 r=await test({available:false,step:'docks_fight'});assert.equal(r.ret,true);assert.equal(r.calls.panel.length,1);assert.equal(r.calls.open.length,0);
 for(const step of ['advanced_training','market_robber','fair_back_gym']){r=await test({available:false,step});assert.equal(r.ret,true);assert.equal(r.calls.panel.length,1);assert.equal(r.calls.arrive.length,0);assert.equal(r.calls.before.length,0);}
 r=await test({step:'market_robber',id:'buy_heavy_bag'});assert.equal(r.ret,false);
 r=await test({});assert.equal(r.calls.panel.length,1);assert.equal(r.calls.arrive.length,0);
 r=await test({open:true});assert.equal(r.calls.open.length,1);assert.equal(r.calls.panel.length,0);assert.equal(r.calls.arrive.length,0);
 r=await test({changeProfile:true});assert.equal(r.calls.panel.length,0);assert.equal(r.calls.arrive.length,0);
 for(const step of ['fair_kai','fair_back_gym']){r=await test({step});assert.equal(r.calls.panel.length,1);assert.equal(r.calls.arrive.length,0)}
 r=await test({step:'bag_drill',paid:true});assert.equal(r.calls.open.length,0);assert.equal(r.calls.arrive.length,0);
 r=await test({step:'docks_fight'});assert.equal(r.calls.panel.length,1);assert.equal(r.calls.arrive.length,0);assert.equal(r.calls.before.length,0);
 for(const step of ['advanced_training','market_robber']){r=await test({step});assert.equal(r.calls.panel.length,1);assert.equal(r.calls.arrive.length,0);assert.equal(r.calls.before.length,0);r=await test({step,open:true});assert.equal(r.calls.open.length,1);assert.equal(r.calls.panel.length,0);assert.equal(r.calls.arrive.length,0);}
 console.log('PASS 17 exact route cases: unavailable/success/failure/stale profile, existing fair and paid-bag, unrelated route preserved');
})().catch(e=>{console.error(e);process.exitCode=1})
