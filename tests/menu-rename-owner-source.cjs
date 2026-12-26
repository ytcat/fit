'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(process.argv[2]),menuSource=path.resolve(process.argv[3]||path.join(root,'main-menu.js')),baseline=process.argv[4]==='baseline';
const {CareerStore,displayName}=require(path.join(root,'career-progress.js'));
const menu=fs.readFileSync(menuSource,'utf8'),careerSource=fs.readFileSync(path.join(root,'career-interface.js'),'utf8');
const cut=(text,from,to)=>{const i=text.indexOf(from),j=text.indexOf(to,i);assert(i>=0&&j>i);return text.slice(i,j);};
const editorCode=cut(menu,'  function nameField(','  // A plain image crop');
const refreshCode=cut(menu,'  function refreshProfile(){','  window.GameMainMenu =');
const careerEditCode=cut(careerSource,'  function editPlayerName(','  let returningProfile');
class Element {
 constructor(tag,cls,value=''){this.tag=tag;this.cls=cls;this.textContent=value;this.value='';this.dataset={};this.children=[];this.events={};this.isConnected=true;}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(name,value){this[name]=value;}
 addEventListener(name,fn){this.events[name]=fn;}
 get all(){return [this,...this.children.flatMap(c=>c.all)];}
}
const make=(...args)=>new Element(...args);
function harness(){
 const map=new Map(),disk={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v))};
 const store=new CareerStore(disk),a=store.create('Original Fox',false,'lion'),b=store.create('Other Rabbit',false,'rabbit');store.select(a.id);
 let badge=null,queued=[];
 const actualCareer=vm.runInNewContext(careerEditCode+'\neditPlayerName;',{store,wrote:work=>new Promise((resolve,reject)=>queued.push(()=>{try{resolve(work());}catch(err){reject(err)}})),paint:()=>{}});
 const context=vm.createContext({make,button:(label,cls,action)=>{const b=make('button',cls,label);b.onclick=action;return b;},
  store:()=>store,career:()=>({editPlayerName:actualCareer}),dialog:{querySelector:selector=>selector==='.first-menu-player-name'?badge:null},
  window:{CareerProgress:{displayName},app:{lang:'en'}},words:{player:'Player name',save:'Save',saved:'Name saved.',invalid:'Invalid',saveError:'Could not save.'}});
 vm.runInContext(editorCode+'\n'+refreshCode+'\nthis.editForm=nameEditor(words);',context);
 const form=context.editForm,input=form.all.find(n=>n.tag==='input'),status=form.all.find(n=>n.cls==='first-menu-notice');
 const fill=v=>{input.value=v;input.events.input();};
 const submit=()=>form.events.submit({preventDefault(){}});
 const flush=async()=>{assert(queued.length,'genuine rename queued');queued.shift()();};
 const home=()=>{form.isConnected=false;badge=make('span','first-menu-player-name',displayName(store.current(),'en'));badge.title=badge.textContent;return badge;};
 const durable=()=>new CareerStore(disk).current().name;
 return {store,a,b,form,input,status,fill,submit,flush,home,durable};
}
(async()=>{
 // Source extracts the complete production editor, refresh helper and guarded
 // career caller. Only the DOM and delayed write queue are test fixtures.
 const t=harness();
 t.fill('Submitted name');const save=t.submit();t.fill('Unsaved newer name');await t.flush();await save;
 assert.equal(t.store.current().name,'Submitted name');assert.equal(t.durable(),'Submitted name');
 const after={draft:t.input.value,notice:t.status.textContent,hidden:t.status.hidden};
 assert.deepEqual(after,baseline?{draft:'Submitted name',notice:'Name saved.',hidden:false}:{draft:'Unsaved newer name',notice:'',hidden:true});
 console.log('DRAFT',JSON.stringify(after));
 t.fill('  Explicit second  ');const second=t.submit();await t.flush();await second;
 assert.equal(t.durable(),'Explicit second');assert.equal(t.input.value,'Explicit second');assert.equal(t.status.textContent,'Name saved.');
 // Real user navigation has re-created the Home badge before the queued write.
 const u=harness();u.fill('Name after Back');const pending=u.submit();const badge=u.home();
 assert.equal(badge.textContent,'Original Fox');await u.flush();await pending;
 assert.equal(u.durable(),'Name after Back');assert.equal(badge.textContent,baseline?'Original Fox':'Name after Back');assert.equal(badge.title,badge.textContent);
 console.log('HOME',JSON.stringify({badge:badge.textContent,stored:u.durable()}));
 // A failed earlier request must not overwrite the newer draft's status.
 const v=harness();v.fill('Other Rabbit');const duplicate=v.submit();v.fill('Correction draft');await v.flush();await duplicate;
 assert.equal(v.input.value,'Correction draft');assert.equal(v.durable(),'Original Fox');
 assert.equal(v.status.textContent,baseline?'Invalid':'');assert.equal(v.status.hidden,!baseline);
 v.fill('Other Rabbit');const duplicate2=v.submit();await v.flush();await duplicate2;
 assert.equal(v.status.textContent,'Invalid');assert.equal(v.durable(),'Original Fox');
 console.log('PASS source A/B settings queued rename + newest draft / Home badge / later explicit save / stale and current errors');
})().catch(e=>{console.error(e);process.exitCode=1});
