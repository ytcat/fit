'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('adventure/free-walk/free-walk-sets.js','utf8');
const town=fs.readFileSync('adventure/free-walk/free-walk-town.js','utf8');
function harness(){
 const asked=[],peek=[],window={StorySets:{ready:async()=>({})},
  CityAssets:{ready:async(ms,list)=>{asked.push(Array.from(list));return {};},cached:list=>{peek.push(Array.from(list));throw new Error('peek recorded');}},
  GlorylandMap:{kit:{}}};
 const context=vm.createContext({window,performance,setTimeout:()=>1,clearTimeout(){},setInterval,clearInterval,console});
 vm.runInContext(code,context);
 const start=town.indexOf('  const preparation = new Map();');
 const end=town.indexOf('  window.FreeWalkTown =',start);
 const prepare=vm.runInContext(town.slice(start,end)+'\nprepare',context);
 return {window,asked,peek,prepare};
}
test('low does not start unused station or old-town GLBs; full still starts both and does not reuse low scope',async()=>{
 const {window,asked,prepare}=harness();
 const low=prepare(40,null,'low');A.equal(prepare(40,null,'low'),low);await low;
 const high=prepare(40,null,'high');A.notEqual(high,low);await high;
 A.equal(asked.length,2);A.deepEqual(asked[1].filter(k=>!asked[0].includes(k)),['oldtown','station']);
 A.ok(asked[0].includes('hazelStall'));A.ok(asked[0].includes('bus'));A.ok(asked[0].includes('dockProps'));
 A.deepEqual(Array.from(window.FreeWalkSets.modelNames('low')),['hazelStall','props','marketProps','dockProps','stopProps']);
});
