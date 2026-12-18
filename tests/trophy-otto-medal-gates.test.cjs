'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {rows,ready,placeEvidence,readState,notebookPages,marketStoryClue}=require('../adventure/free-walk/city-mystery.js');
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
test('Hazel’s film hint enters the journal once after a saved win, without a street marker',()=>{
 const film=scenes.dream_market_reward;
 a.deepEqual(film.carry.recoveredMedal,{from:5.02,to:6.24});
 a.ok(film.carry.handbag.at(-1).t<film.carry.recoveredMedal.from);
 a.equal(core.walkFor('buy_heavy_bag').from,'market_stall');
 a.equal(core.walkFor('buy_heavy_bag').to,'otto');
 const before=readState('{"found":["father_letter"],"pins":["father_letter"],"theory":"Keep this"}');
 a.equal(marketStoryClue(before,()=>false),before,'fresh save, loss and pre-fight cannot see the clue');
 const recovered=marketStoryClue(before,storyOnly);
 a.deepEqual(recovered,{...before,found:['father_letter','medal']});
 a.equal(marketStoryClue(recovered,storyOnly),recovered,'no duplicate on replay, reload or existing save');
 a.equal(marketStoryClue(readState(JSON.stringify(recovered)),storyOnly).found.length,2);
 a.equal(ready('display',recovered.found,storyOnly),true);
 const market={x:440.18,z:-104.25},targets={market_stall:market,otto:{x:473.17,z:-100.82},kai_tent:{x:400.15,z:-325.16}};
 const anchors=placeEvidence({targets,grid:{allowed:()=>true},blocked:()=>false});
 a.equal(anchors.medal,undefined,'no post at Hazel’s stall in any story state');
 a.equal(anchors.display.location,'kai_tent','keep the existing comparison route for now');
});
