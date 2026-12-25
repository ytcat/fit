'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../adventure/free-walk/city-mystery.js'),'utf8');
// Deliberately small DOM adapter: exercises the actual mounted button's handlers,
// render branch and storage logic without claiming a browser or a native touch.
function run(lang){
 const doc={activeElement:null};
 class E {
  constructor(tag){this.tagName=tag.toUpperCase();this.hidden=false;this.disabled=false;this.dataset={};this.attrs={};this.children=[];this.style={setProperty(){},removeProperty(){}};this.classList={add(){}};this.scrollHeight=900;}
  append(...cs){this.children.push(...cs)}
  prepend(...cs){this.children.unshift(...cs)}
  replaceChildren(...cs){this.children=[...cs]}
  setAttribute(k,v){this.attrs[k]=String(v)}
  getAttribute(k){return this.attrs[k]??null}
  removeAttribute(k){delete this.attrs[k]}
  addEventListener(){}
  getBoundingClientRect(){return {top:0,left:0,width:50,height:50}}
  focus(){doc.activeElement=this}
  querySelector(s){return this.walk().find(n=>s==='h3'?n.tagName==='H3':s.startsWith('[data-cm-pin]')?n.attrs['data-cm-pin']!==undefined:s.startsWith('[data-cm-page-turn')?n.attrs['data-cm-page-turn']==='next':false)||null}
  walk(){return this.children.flatMap(x=>[x,...x.walk()])}
 }
 doc.createElement=t=>new E(t);
 const key='gotr.mystery.v2.qa',initial={found:['father_letter','medal'],pins:[],deduced:[],theory:'Keep these notes.'};
 const stored=new Map([[key,JSON.stringify(initial)]]);let fail=false;
 const window={matchMedia:()=>({matches:true}),localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>{if(fail&&k===key)throw Error('QA only journal write denial');stored.set(k,v)}}};
 const module={exports:{}};vm.runInNewContext(source,{window,document:doc,module});
 const d=new E('div'),R={d,opts:{},s:{x:0,z:0}};
 module.exports.mount({R,lang:()=>lang,pause:()=>{},complete:()=>true,profile:'qa'});
 d.walk().find(x=>x.attrs['data-cm-journal']!==undefined).onclick();
 const pin=()=>d.walk().find(x=>x.attrs['data-cm-pin']==='medal');
 const warning=()=>d.walk().find(x=>x.id==='cm-bookmark-save-error');
 function click(deny){fail=deny;pin().onclick();return {pressed:pin().attrs['aria-pressed'],described:pin().attrs['aria-describedby']??null,message:warning()?.textContent??null,role:warning()?.attrs.role??null,book:JSON.parse(stored.get(key))}}
 return {initial,denied:click(true),saved:click(false),deniedRemove:click(true),removed:click(false)};
}
for(const [lang,message] of Object.entries({en:'The bookmark could not be saved. Try again.',he:'לא ניתן לשמור את הסימון. כדאי לנסות שוב.',ru:'Не удалось сохранить закладку. Повторите попытку.'})){
 test(lang+' denied bookmark and denied removal expose feedback, and actual retries preserve other fields',()=>{
  const r=run(lang),expected=(pressed,pins,failed)=>({pressed:String(pressed),described:failed?'cm-bookmark-save-error':null,message:failed?message:null,role:failed?'alert':null,book:{...r.initial,pins}});
  assert.deepEqual(r.denied,expected(false,[],true));assert.deepEqual(r.saved,expected(true,['medal'],false));
  assert.deepEqual(r.deniedRemove,expected(true,['medal'],true));assert.deepEqual(r.removed,expected(false,[],false));
 });
}
