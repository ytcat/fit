'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../adventure/free-walk/city-mystery.js'),'utf8');
// Exercise the actual mounted city journal save and tick path. A fake clock
// advances time while a tiny DOM adapter supplies the real mount controls.
function run(initial,done){
 const doc={activeElement:null};
 class E {
  constructor(tag){this.tagName=tag.toUpperCase();this.hidden=false;this.disabled=false;this.dataset={};this.attrs={};this.children=[];this.style={setProperty(){},removeProperty(){}};this.classList={add(){}};}
  append(...cs){this.children.push(...cs)}
  setAttribute(k,v){this.attrs[k]=String(v)}
  getAttribute(k){return this.attrs[k]??null}
  addEventListener(){}
  focus(){doc.activeElement=this}
 }
 doc.createElement=t=>new E(t);
 const key='gotr.mystery.v2.qa',stored=new Map([[key,JSON.stringify(initial)]]),attempts=[];
 let denied=true,now=100;
 class Clock extends Date {static now(){return now;}}
 const window={matchMedia:()=>({matches:true}),localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>{if(k===key){attempts.push({now,denied,book:JSON.parse(v)});if(denied)throw Error('QA journal denial')}stored.set(k,v)}}};
 const module={exports:{}};vm.runInNewContext(source,{window,document:doc,module,Date:Clock});
 const R={d:new E('div'),opts:{},s:{x:0,z:0}};
 const journal=module.exports.mount({R,lang:()=>'en',pause:()=>{},complete:k=>done.includes(k),profile:'qa'});
 const book=()=>JSON.parse(stored.get(key));
 journal.bind({targets:{}});
 const afterBind={attempts:attempts.length,book:book(),hasMedal:journal.has('medal'),hasFather:journal.has('father_letter')};
 now=5099;journal.tick();const beforeRetry=attempts.length;
 now=5100;journal.tick();journal.tick();const secondFailure=attempts.length;
 denied=false;
 // Even after recovery, a hidden city must not write while inactive.
 R.busy=true;now=10500;journal.tick();const parked=attempts.length;
 R.busy=false;journal.tick();const recovered={attempts:attempts.length,book:book()};
 now=20500;journal.tick();return {afterBind,beforeRetry,secondFailure,parked,recovered,finalAttempts:attempts.length};
}
test('automatic Market medal saves on recovery without changing existing notes or needing another user edit',()=>{
 const initial={found:['father_letter'],pins:[],deduced:[],theory:'Keep this note.'};
 const r=run(initial,['dream_arrival','market_robber']);
 assert.deepEqual(r.afterBind,{attempts:1,book:initial,hasMedal:true,hasFather:true});
 assert.equal(r.beforeRetry,1);assert.equal(r.secondFailure,2);assert.equal(r.parked,2);
 assert.deepEqual(r.recovered,{attempts:3,book:{...initial,found:['father_letter','medal']}});
 assert.equal(r.finalAttempts,3);
});
test('ordinary arrival recovery uses the same bounded retry and preserves other evidence ordering',()=>{
 const initial={found:['medal'],pins:['medal'],deduced:[],theory:'Existing note.'};
 const r=run(initial,['dream_arrival','market_robber']);
 assert.deepEqual(r.afterBind,{attempts:1,book:initial,hasMedal:true,hasFather:true});
 assert.deepEqual(r.recovered,{attempts:3,book:{...initial,found:['father_letter','medal']}});
 assert.equal(r.finalAttempts,3);
});
