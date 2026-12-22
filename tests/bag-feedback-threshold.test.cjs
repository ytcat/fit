const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const CallCore=require('../adventure/story/call-core.js');
const s=fs.readFileSync(process.argv[2]||'adventure/oldtown.js','utf8');
const fragment=s.slice(s.indexOf('  const BAG_CALL ='),s.indexOf('  function paintStrip()'));
for(const lang of ['en','he','ru']){
 const run={caller:{view:()=>state}};
 function mk(tag,name,textContent){return {id:name,tag,textContent,children:[],dataset:{},style:{},setAttribute(){},append(...x){this.children.push(...x);},replaceChildren(){this.children=[];}};}
 const host=mk('div','stage');
 const document={getElementById:id=>host.children.find(x=>x.id===id),body:{classList:{add(){}}}};
 const text=vm.runInNewContext(fragment+'\npaintCalls',{window:{app:{engine:{stage:host}},CallCore},document,run,mk,L:(...args)=>args,T:args=>args[['en','he','ru'].indexOf(lang)],term:x=>x,CALL_WORD:{uppercut:'Uppercut',hook:'Hook'},lang:()=>lang,fill:(x,p)=>x.replace(/\{(\w+)\}/g,(_,k)=>p[k])});
 const next=(kind,prior,power,t)=>({kind:'bag',share:.5,at:0,seq:[kind],power:true,waiting:false,flash:{why:'soft',t,ok:false,contactPower:power,seq:[prior]}});
 let state=next('uppercut','hook',.4727517116,1);
 const last=()=>host.children[0].children.at(-1);
 text();assert.equal(last().dataset.state,'short');assert.match(last().textContent,/47\/48/,lang);
 state=next('hook','uppercut',.4023682527,2);
 text();assert.equal(last().dataset.state,'short');assert.match(last().textContent,/40\/45/,lang);
 state={...state,seq:['uppercut'],flash:null};
 text();assert.equal(last().dataset.state,'guide');assert.match(last().textContent,/45/,lang);
 state={...state,waiting:true,seq:['hook']};
 text();assert.equal(last().dataset.state,'waiting');
}
console.log('PASS EN/HE/RU: previous weak hit uses its own threshold; next cue stays correct');
