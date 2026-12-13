'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const A=require('../adventure-progress.js'),SF=require('../adventure/story-flow.js');
const {CareerStore}=require('../career-progress.js');
class Element{
 constructor(){this.children=[];this.classList={remove(){}};this.style={};this.dataset={};this.isConnected=true;}
 append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);this.isConnected=false;}
 setAttribute(){}
 getBoundingClientRect(){return {width:393,height:852,top:0,bottom:852};}
}
function check(lang,mode,outcome,delayedTraining=false){
 const storage=new Map(),store=new CareerStore({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)});
 store.create('Fight navigation disposable fixture');
 const body=new Element(),launches=[],find=(n,id)=>n.id===id?n:n.children.map(x=>find(x,id)).find(Boolean);
 const document={body,documentElement:{dir:lang==='he'?'rtl':'ltr'},createElement:()=>new Element(),querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>find(body,id)};
 const window={AdventureProgress:A,StoryFlow:SF,app:{lang,engine:{targetMode:mode,arena:{fightView:mode==='fight'?{storyFight:false,match:{result:{winner:outcome==='loss'?'rabbit':'lion'}}}:null}}},
   ringfighterGame:{store,open:tab=>launches.push(tab)}};
 vm.runInNewContext(fs.readFileSync(process.env.OLDTOWN_PATH||'adventure/oldtown.js','utf8'),{window,document,performance,setTimeout:()=>1,setInterval:()=>1,clearInterval:()=>{}});
 const before=storage.get(store.key);
 assert.equal(window.AdventureOldTown.reward({award:{xp:2,coins:5,unlocks:[]},data:{mode:delayedTraining?'heavy':mode,result:outcome}}),true);
 assert.equal(window.AdventureOldTown.toastLog.length,2,'XP and coins feedback remains');
 const bar=document.getElementById('advNext');
 if(mode==='fight'){
  if(bar)for(const action of bar.children)action.onclick();
  assert.deepEqual(launches,[],'standalone Fight result exposed a link to Adventure');
  assert.equal(bar,undefined,'fight-specific result UI already provides rematch');
 }else{
  assert.ok(bar,'this targeted fix preserves the existing non-fight flow');
  bar.children[0].onclick();
  assert.deepEqual(launches,['adventure']);
 }
 assert.equal(storage.get(store.key),before,'rendering reward navigation does not modify story or wallet');
}
for(const lang of ['en','he','ru']){
 for(const outcome of ['win','loss','draw'])check(lang,'fight',outcome);
 check(lang,'fight',null,true); // a prior training payout arrives while the ordinary bout is active
 check(lang,'heavy',null);
}
console.log('PASS standalone Fight Win/Loss/Draw x HE/EN/RU: no Adventure next or map; reward feedback intact; training path unchanged.');
