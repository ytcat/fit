'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const src=fs.readFileSync('index.html','utf8');
const boot=src.match(/<script>\s*(\/\* GOTR[^]*?)<\/script>/g)?.find(s=>s.includes('window.gotrBoot='))||src.split('<script>').find(s=>s.includes('window.gotrBoot=')).split('</script>')[0];
const code=boot.replace(/^<script>/,'').replace(/<\/script>$/,'');
const storage=new Map();
const use=(type,now=1e6,wasDiscarded=false)=>{
 const window={uiSay:()=>''},holder={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 vm.runInNewContext(code,{window,document:{documentElement:null,wasDiscarded},sessionStorage:holder,localStorage:holder,location:{search:''},performance:{getEntriesByType:()=>[{type}]},Date:{now:()=>now}});
 return window.gotrBoot;
};
const fresh=use('navigate');fresh.adventure('one');
assert.equal(use('reload').recover('one'),null,'ordinary reload with no pending 3D transition still starts on Home');
for(const kind of ['map','film','arrival','brick','brick-rematch','first-brick-start','market','market-entry','otto-entry','docks-entry','advanced-entry','bag','prep']){
 use('navigate').checkpoint(kind);
 assert.equal(use('reload').recover('one'),kind);
 assert.equal(use('reload').recover('one'),null,'only one automatic attempt');
}
const cases=[
 ['fresh page',()=>use('navigate'), 'one'],
 ['expired',()=>use('reload',1e6+600001), 'one'],
 ['different profile',()=>use('reload'), 'two'],
 ['explicit Home',()=>{fresh.adventure(null);return use('reload');}, 'one']
];
for(const [why,newBoot,id] of cases){
 fresh.adventure('one');fresh.checkpoint('first-brick-start');
 assert.equal(newBoot().recover(id),null,why);
}
fresh.adventure('one');fresh.checkpoint('map');assert.equal(use('navigate',1e6,true).recover('one'),'map');
fresh.adventure('one');fresh.checkpoint('otto-entry');assert.equal(use('navigate',1e6,true).recover('one'),'otto-entry','discarded same tab may restore the real Otto arrival');
fresh.adventure('one');fresh.checkpoint('otto-entry');assert.equal(use('reload').recover('two'),null,'Otto arrival may not transfer to another profile');
console.log('PASS bounded same-tab Adventure recovery: map, film and arrival, without changing fresh Home');
