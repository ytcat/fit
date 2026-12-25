'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const s=fs.readFileSync(path.join(root,'adventure/adventure-ui.js'),'utf8');
let observer;
if(baseline){const line=s.split('\n').find(x=>x.includes("new MutationObserver(() => handle.setAttribute('aria-expanded'"));assert(line);observer=line;}
else{
 const begin=s.indexOf('      if(!cardObserver){'),end=s.indexOf('\n    }\n    function setTime',begin);
 assert(begin>=0&&end>begin);observer=s.slice(begin,end);
}
const clear=baseline?'':s.split('\n').find(x=>x.includes('cardObserver?.disconnect();cardObserver=null;'));if(!baseline)assert(clear);
let current=null,opened=false;const callbacks=[];
const card={querySelector:s=>{assert.equal(s,'.adv-handle');return current;},classList:{contains:s=>s==='open'&&opened}};
class Observer {
 constructor(callback){this.callback=callback;this.active=false;callbacks.push(this);}
 observe(target,opts){assert.equal(target,card);assert.equal(opts.attributes,true);assert.deepEqual(opts.attributeFilter,['class']);this.active=true;}
 disconnect(){this.active=false;}
}
const f=new Function('card','MutationObserver',`
 let cardObserver=null;
 return {select(handle){${observer}},close(){${clear}}};
`)(card,Observer);
const make=()=>({expanded:'false',setAttribute(key,val){assert.equal(key,'aria-expanded');this.expanded=val;}});
const retired=[];
for(let n=0;n<5;n++){const handle=make();if(current)retired.push(current);current=handle;f.select(handle);}
assert.equal(callbacks.length,baseline?5:1);
opened=true;for(const o of callbacks)if(o.active)o.callback();
assert.equal(current.expanded,'true');
assert.deepEqual(retired.map(h=>h.expanded),Array(4).fill(baseline?'true':'false'));
f.close();assert.equal(callbacks.filter(o=>o.active).length,baseline?5:0);
console.log(baseline?'REPRODUCED':'PASS',{created:callbacks.length,activeAfterClose:callbacks.filter(o=>o.active).length,retired:retired.map(h=>h.expanded)});
