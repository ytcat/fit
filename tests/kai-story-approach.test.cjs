'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const W=require('../adventure/free-walk/free-walk-core.js');
const C=require('../adventure/story/dream-core.js'), M=require('../adventure/story/market-core.js');
const pts={bruno:{x:0,z:0},market_stall:{x:14,z:0},otto:{x:25,z:3},docks_quay:{x:-50,z:0}};
test('approach dialogue picks the closest real venue, not the currently pinned destination',()=>{
 assert.deepEqual(W.voicePoint({x:5,z:0},pts,new Set(),'dream_gym_talk'),{id:'bruno',copy:'streetBruno'});
 assert.deepEqual(W.voicePoint({x:5,z:0},pts,new Set(),'bag_drill'),{id:'bruno',copy:'streetBrunoReturn'});
 assert.deepEqual(W.voicePoint({x:7.9,z:0},pts,new Set(),'dream_gym_talk'),{id:'market_stall',copy:'streetMarket'});
 assert.equal(W.voicePoint({x:7.9,z:0},pts,new Set(['bruno','market_stall']),'dream_gym_talk'),null);
 assert.equal(W.voicePoint({x:60,z:0},pts,new Set(),'dream_gym_talk'),null);
 for(const k of ['streetBruno','streetBrunoReturn','streetMarket','streetOtto','streetDocks']){
  const lines=W.LANGS.map(l=>W.text(l,k)); assert.equal(new Set(lines).size,3);assert.ok(lines.every(t=>t.length>20));
 }
});
test('Fang hints, never reveals his employer prematurely; Hazel and Otto still transact at the correct price',()=>{
 const robbery=M.scenes.dream_market_robbery;
 assert.deepEqual(C.validate(robbery),[]);
 assert.match(robbery.lines.find(x=>x.who==='fang'&&x.t>8).text.en,/don’t know/);
 for(const l of robbery.lines)assert.ok(!/Kai|קאי|Кай/.test(Object.values(l.text).join(' ')));
 for(const id of ['dream_market_reward','dream_otto_shop']){
  const s=M.fill(M.scenes[id],123);
  assert.deepEqual(C.validate(s),[]);
  assert.ok(s.lines.some(l=>Object.values(l.text).every(t=>t.includes('123'))));
 }
});
