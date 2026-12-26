'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.argv[2]),mode=process.argv[3];assert(['baseline','candidate'].includes(mode));
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
async function exercise({ui,shell,career,domain,catalog,SeedStore,baseline,assert}) {
 class Node {constructor(tag,value=''){this.tag=tag;this.textContent=value;this.children=[];this.attrs={};this.dataset={};this.classList={add:()=>{}};}
  append(...items){this.children.push(...items);this.firstChild=this.children[0];}
  querySelector(tag){return this.children.find(x=>x.tag===tag)||null;}
  setAttribute(k,v){this.attrs[k]=v;}}
 const el=(tag,cls,value)=>new Node(tag,value),button=(value,fn)=>{const n=el('button','',value);n.onclick=fn;return n;};
 const actualChange=shell.match(/async function change\(a,\{silent=false,notifyIf=null\}=\{\}\)\{[^\n]+/)[0];
 const out=[];
 for(const lang of ['en','he','ru']){
   const raw=new Map();let blocked=false;
   const storage={getItem:k=>raw.get(k)??null,setItem:(k,v)=>{if(blocked)throw Error('injected denied save');raw.set(k,String(v));},removeItem:k=>raw.delete(k)};
   const seeded=new SeedStore(storage); seeded.create('Arena selection QA',false,'lion');
   let queue=[];const win={GameDomain:domain,GameVenues:{catalog},navigator:{locks:{request:(name,cb)=>new Promise((resolve,reject)=>queue.push({name,run:()=>{try{resolve(cb());}catch(e){reject(e);}}}))}}};
   new Function('window',career)(win);
   const store=new win.CareerProgress.CareerStore(storage),originalId=store.current().id,wallet=JSON.stringify(store.wallet());
   let applied=[],painted=0,notices=[];
   const change=new Function('store','apply','paint','notify',actualChange+';return change')(store,()=>applied.push(store.game().venue),()=>painted++,m=>notices.push(m));
   new Function('window',ui)(win);
   const modal=el('dialog');modal.isConnected=modal.open=true;const top=el('header');top.append(el('h2'));modal.append(top);
   win.GameVenuesUI.render({modal,store,app:{lang},el,button,change});const grid=modal.children[2],detail=modal.children[3];
   const find=id=>grid.children.find(c=>c.dataset.venueId===id),selected=()=>grid.children.filter(c=>c.attrs['aria-pressed']==='true').map(c=>c.dataset.venueId).join(',');
   const release=async result=>{assert(queue.length===1,'exact storage queue receives one write');assert(queue[0].name==='ringfighter-career-v1:atomic','actual storage lock');queue.shift().run();await result;for(let i=0;i<8;i++)await Promise.resolve();};
   assert(selected()==='default','initial selected');
   let result=find('neon_strip').onclick();
   assert(store.game().venue==='default'&&selected()==='default','pending choice never marked saved');
   await release(result);
   assert(store.game().venue==='neon_strip'&&applied[0]==='neon_strip'&&painted===1,'actual venue commit and apply');
   const expected=baseline?'default':'neon_strip';
   assert(selected()===expected,'post-commit selected actual '+selected()+' expected '+expected);
   assert(detail.textContent===catalog.find(v=>v.id===expected).description[lang],'post-commit description');
   assert(store.current().id===originalId&&JSON.stringify(store.wallet())===wallet,'unchanged player and wallet');
   out.push({lang,stored:store.game().venue,badge:selected(),description:detail.textContent});
   // A denied write leaves the saved arena unchanged and never selects the rejected item.
   result=find('harbor_dome').onclick();blocked=true;await release(result);blocked=false;
   assert(store.game().venue==='neon_strip'&&selected()!=='harbor_dome'&&applied.length===1&&notices.length===1,'failed write does not show success');
   // A denied write after closing must not inject a late error into the next screen.
   result=find('harbor_dome').onclick();modal.open=modal.isConnected=false;blocked=true;await release(result);blocked=false;
   assert(notices.length===(baseline?2:1),'closed gallery leaked notice '+notices.length);
 }
 return out;
}
exercise({ui:read('game-venues-ui.js'),shell:read('game-shell.js'),career:read('career-progress.js'),domain:require(path.join(root,'game-domain.js')),catalog:require(path.join(root,'game-venues.js')).catalog,SeedStore:require(path.join(root,'career-progress.js')).CareerStore,baseline:mode==='baseline',assert}).then(rows=>{
 console.log('VENUE_SOURCE',mode,JSON.stringify(rows));console.log(mode==='baseline'?'REPRODUCED actual queued store commits but visible venue badge stays stale; late error leaks after close':'PASS exact queued store commit refreshes venue badge and description, rejected write does not select and closed dialog is quiet');
}).catch(e=>{console.error(e);process.exitCode=1;});
