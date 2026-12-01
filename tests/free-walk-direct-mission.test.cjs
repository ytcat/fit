'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../adventure/free-walk/free-walk.js'),'utf8');
const begin=source.indexOf('      const goDirect=selected=>{'),end=source.indexOf('      const city=window.AdventureUI',begin);
assert.ok(begin>=0&&end>begin);
function setup({allowed=true,blocked=false,profile='p',next={id:'docks_quay',step:'docks_fight',x:3,z:8},live,nextPane=true}={}){
  const calls=[],R={profile:'p',cityMap:nextPane,s:{x:36,z:70,ry:0,walking:true,dist:25},ticket:{nonce:'old'},routeHelp:{}};
  const T={grid:{allowed:()=>allowed,height:()=>1.25},blocked:()=>blocked};
  const issue={profile:'p',target:'docks_quay',step:'docks_fight',nonce:'new'};
  const vars={R,run:R,T,profileId:()=>profile,nextMission:()=>next,
    storyNow:()=>live===undefined?issue:live,tickets:()=>({cancel:id=>calls.push(['cancel',id]),arm:id=>(calls.push(['arm',id]),issue)}),
    openYaw:()=>.27,hideCityMap:flag=>calls.push(['hide',flag]),place:snap=>calls.push(['place',snap]),
    resetRoute:()=>calls.push(['normal arrival flow']),save:()=>calls.push(['save'])};
  return {R,calls,go:vm.runInNewContext(source.slice(begin,end)+';goDirect',vars)};
}
const selected={id:'docks_quay',step:'docks_fight'};
for(const [opts,token] of [[{}, {id:'fair',step:'docks_fight'}],[{}, {...selected,step:'advanced_training'}],
  [{next:null},selected],[{profile:'other'},selected],[{allowed:false},selected],[{blocked:true},selected],[{nextPane:false},selected]]){
  const {R,calls,go}=setup(opts);go(token);assert.equal(R.s.x,36);assert.deepEqual(calls,[]);
}
const g=setup();g.go(selected);
assert.deepEqual([g.R.s.x,g.R.s.z,g.R.s.dist,g.R.s.walking,g.R.groundY,g.R.ticket.step],[3,8,25,false,1.25,'docks_fight']);
assert.equal(g.R.userNav.distance,0);assert.equal(g.R.userNav.story,true);
assert.deepEqual(g.calls,[['cancel','old'],['arm','docks_quay'],['hide',false],['place',true],['normal arrival flow'],['save']]);
const noAuto=setup({live:{boss:true}});noAuto.go(selected);assert.equal(noAuto.R.ticket,null);assert.ok(!noAuto.calls.some(x=>x[0]==='arm'));
console.log('PASS next mission direct arrival validates token, profile and walkable landing; delegates to normal arrival, never awards mission/distance');
