'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');const root=process.argv[2]||require('node:path').resolve(__dirname,'..'),base=process.argv[3]==='baseline';
const src=fs.readFileSync(root+'/index.html','utf8');const code=src.split('<script>').find(s=>s.includes('window.gotrBoot=')).split('</script>')[0];
const m=new Map();const h={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
const use=(type='navigate',now=1e6,discard=false)=>{const window={uiSay:()=>''};vm.runInNewContext(code,{window,document:{documentElement:null,wasDiscarded:discard},sessionStorage:h,localStorage:h,location:{search:''},performance:{getEntriesByType:()=>[{type}]},Date:{now:()=>now}});return window.gotrBoot};
const set=(kind,id='one')=>{const x=use();x.adventure(id);x.checkpoint(kind);};
set('arrival');assert.equal(use().recover('one'),base?null:'arrival');assert.equal(use().recover('one'),null);
for(const kind of ['map','film','brick','market','otto-entry','docks-entry','fair-home']){set(kind);assert.equal(use().recover('one'),null);}
set('arrival');assert.equal(use('navigate',1e6+600001).recover('one'),null);
set('arrival');assert.equal(use().recover('different'),null);
set('arrival');use().adventure(null);assert.equal(use().recover('one'),null);
set('arrival');assert.equal(use('reload').recover('one'),'arrival');
console.log(base?'REPRODUCED arrival recovery lost on same-tab navigate classification':'PASS only same-profile unexpired arrival can recover navigate classification; explicit Home and other transitions preserved');
