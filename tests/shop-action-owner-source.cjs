'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const roots=process.argv.slice(2).map(x=>path.resolve(x));assert.equal(roots.length,2);
const read=(src,a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,a);return src.slice(i,j)};
function harness(src,domain,Shop,store){
 const club=read(src,'  function club(outlet){','  function ottoWelcome');
 const guard=club.slice(club.indexOf('{')+1,club.indexOf('   modal.classList.add'));
 const change=read(src,'  async function change(a,','  function close()');
 const say=read(club,'   function say(message)','   function badges()');
 const after=read(club,'   function after(item)','   function choose(item');
 const free=read(club,"    if(state==='free')act(s.free,","    else if(state==='price')");
 const wear=read(club,'   async function wear(item)','   function after(item)');
 const actualItem=domain.catalog.find(c=>c.id==='gloves_midnight'),other=domain.catalog.find(c=>c.id==='gloves_jade');
 const fn=new vm.Script(`(function(GameDomain,Shop,store,actualItem,other){
   let modal={open:true,isConnected:true,notices:[],querySelector(){return null}},ownerBefore=modal,selected=actualItem,busy=false;
   const current=()=>store.current(),game=()=>store.game(),coinsNow=()=>store.wallet().coins;
   const stateOf=(...args)=>Shop.state(...args,true),s={free:'Get free',got:'Added: {name}'},fill=(text,v)=>text.replace('{name}',v.name),nameOf=item=>item.id;
   let queued,preview=game().equipment.gloves,refresh=0;
   const action=store.actionAsync=(a)=>{const profile=current()?.id;return new Promise(resolve=>{queued=fail=>resolve(fail?{ok:false,error:'Quota'}:profile===current()?.id?store.gameAction(a):{ok:false,error:'Choose a player first.'})})};
   function apply(){preview=game().equipment.gloves}function paint(){}
   function notify(message){modal?.notices.push(message)}
   function badges(){refresh++}function tryOn(item){if(item?.slot==='gloves')preview=item.id}function show(){}
   const act=(label,fn)=>{globalThis.tap=fn;return {classList:{add(){}}}};
   const state='free',item=actualItem;
   const e={coach:{species:'lion'}};
   ${guard}\n${change}\n${say}\n${after}\n${wear}\n${free}
   return {tap:()=>globalThis.tap(),wear:()=>wear(item),leave(){ownerBefore.open=false;ownerBefore.isConnected=false;modal={open:true,isConnected:true,notices:[],querySelector(){return null}};apply()},
      selectOther(){selected=other;preview=other.id},selectOtherProfile(){store.select(store.data.profiles[1].id);apply()},release(fail=false){queued(fail)},state:()=>({preview,refresh,notices:[...modal.notices],old:[...ownerBefore.notices]})}
 })`);
 return fn.runInNewContext({setTimeout:()=>{}})(domain,Shop,store,actualItem,other);
}
(async()=>{
 for(const [i,root] of roots.entries()){
  const D=require(path.join(root,'game-domain.js')),Shop=require(path.join(root,'game-shell.js')),C=require(path.join(root,'career-progress.js')).CareerStore,src=fs.readFileSync(path.join(root,'game-shell.js'),'utf8');
  function state(){const map=new Map(),store=new C({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});const p=store.create('QA Owner',false,'lion');assert(store.award({id:'qa-session1',profileId:p.id,species:'lion',mode:'heavy',seconds:60,hits:30,attempts:40}));store.create('QA Two');store.select(p.id);return store;}
  for(const scenario of ['abandoned-success','abandoned-failure','retained','changed-selection','retained-failure','changed-profile']){
   const store=state(),h=harness(src,D,Shop,store),coins=store.wallet().coins,pending=h.tap();
   if(scenario.startsWith('abandoned'))h.leave();
   if(scenario==='changed-selection')h.selectOther();
   if(scenario==='changed-profile')h.selectOtherProfile();
   h.release(scenario.endsWith('-failure'));await pending;
   const value=h.state(),ok=!scenario.endsWith('-failure')&&scenario!=='changed-profile'; console.log(i?'candidate':'baseline',scenario,JSON.stringify(value));
   assert.equal(store.game().inventory.includes('gloves_midnight'),ok);assert.equal(store.game().equipment.gloves,'gloves_default');
   assert.equal(store.game().ledger.filter(a=>a.id==='purchase:gloves_midnight').length,ok?1:0);
   assert.equal(store.wallet().coins,scenario==='changed-profile'?0:coins-(ok&&!D.freeMode()?25:0));
   if(scenario==='abandoned-success'||scenario==='abandoned-failure'||scenario==='changed-profile'){
    assert.equal(value.preview,i?'gloves_default':'gloves_midnight');
    assert.equal(value.refresh,i?0:1);assert.equal(value.notices.length,i?0:1);
   }else if(scenario==='retained'||scenario==='retained-failure'){
    assert.equal(value.preview,'gloves_midnight');assert.equal(value.refresh,1);assert.equal(value.notices.length,1)
   }else{assert.equal(value.preview,i?'gloves_jade':'gloves_midnight');}
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1});
