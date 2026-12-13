'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {rows,ready,placeEvidence,readState,notebookPages}=require('../adventure/free-walk/city-mystery.js');
const core=require('../adventure/free-walk/free-walk-core.js');
const {scenes}=require('../adventure/story/market-core.js');
const storyOnly=id=>id==='market_robber';
test('optional trophy case waits for Otto, but a real visit or a saved purchase grants it',()=>{
 for(const [id,have] of [['trophy',[]],['trophy_tag',['trophy']],['trophy_end',['trophy','trophy_tag']]]){
  a.equal(ready(id,have,storyOnly),false);
  a.equal(ready(id,have,storyOnly,true),true);
  a.equal(ready(id,have,step=>step==='buy_heavy_bag'),true);
 }
 a.equal(ready('trophy_tag',[],storyOnly,true),false);
 const old={found:['father_letter','trophy','trophy_tag'],pins:['trophy'],deduced:['trophy_end'],theory:'old'};
 a.deepEqual(readState(JSON.stringify(old)),old);
 a.deepEqual(notebookPages(old).ids,['trophy_tag','trophy','father_letter'],'legacy entries stay in canonical saved state');
});
test('Hazel keeps the unchanged film hint and optional inspect within natural market-return reach',()=>{
 const film=scenes.dream_market_reward;
 a.deepEqual(film.carry.recoveredMedal,{from:5.02,to:6.24});
 a.ok(film.carry.handbag.at(-1).t<film.carry.recoveredMedal.from);
 a.equal(core.walkFor('buy_heavy_bag').from,'market_stall');
 a.equal(core.walkFor('buy_heavy_bag').to,'otto');
 a.equal(ready('medal',[],()=>false),false);
 a.equal(ready('medal',[],storyOnly),true);
 a.equal(ready('display',[],storyOnly),false);
 const market={x:440.18,z:-104.25},targets={market_stall:market,otto:{x:473.17,z:-100.82},kai_tent:{x:400.15,z:-325.16}};
 const sq=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
 let checked=0;
 // Natural story spawn is counter+4 m along the first navigable route
 // (or exactly the counter when the step is blocked). Check all headings.
 for(let i=0;i<32;i++){
  const r=i*Math.PI/16,spawn={x:market.x+4*Math.sin(r),z:market.z+4*Math.cos(r)};
  const blocked=(x,z)=>x<market.x-1.5&&z>market.z,grid={allowed:(x,z)=>Number.isFinite(x+z)};
  const town={targets,grid,blocked},anchors=placeEvidence(town,spawn),hint=anchors.medal;
  a.ok(hint&&sq(market,hint)<=3.351&&sq(spawn,hint)<4.2&&!blocked(hint.x,hint.z),JSON.stringify({spawn,hint}));
  a.ok(sq(hint,anchors.trophy_tag)>1.65);
  checked++;
 }
 a.equal(checked,32);
 const direct=placeEvidence({targets,grid:{allowed:()=>true},blocked:()=>false},market).medal;
 a.ok(sq(market,direct)<4.2);
 a.match(rows.medal.action.en,/Ask about the medal/);
});
