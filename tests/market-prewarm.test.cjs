const test=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../adventure/free-walk/free-walk.js'),'utf8');
const functions=source.slice(source.indexOf('  function marketApproachReady'),source.indexOf('  function guide(ms)'));
function fixture(changes={}, globals={}) {
 const loaded=[], queue=[];
 const skin=(name,state='idle')=>({state:()=>state,load:async()=>loaded.push(name)});
 const run={camVX:1,camVZ:0,opts:{},s:{x:47,z:0},ticket:{step:'market_robber',target:'market_stall'},destination:'market_stall',town:{targets:{market_stall:{x:0,z:0}}},...changes};
 const c=vm.createContext({run,navigator:{onLine:true},document:{hidden:false},Core:()=>({ARRIVE:4}),window:{FangModel:skin('fang'),HazelModel:skin('hazel')},tickets:()=>({still:()=>true}),setTimeout:(cb)=>queue.push(cb),...globals});
 vm.runInContext(functions,c);return {c,loaded,queue,start:()=>vm.runInContext('warmMarketApproach(run)',c),drain:()=>{for(const cb of queue.splice(0))cb();}};
}
const count=(name,R,G,n=0)=>{const f=fixture(R,G);f.start();f.drain();test.equal(f.loaded.length,n,name);};
count('ordinary live route',null,null,2);
count('manual exact live route',{userNav:{story:true,id:'market_stall',step:'market_robber'}},null,2);
count('manual arbitrary waypoint',{userNav:{story:false,id:'market_stall'}});
count('manual unrelated live route',{userNav:{story:true,id:'otto',step:'buy_heavy_bag'}});
count('other current story',{ticket:{step:'docks_fight',target:'docks_quay'}});
count('stale ticket',null,{tickets:()=>({still:()=>false})});
count('Save-Data',null,{navigator:{onLine:true,connection:{saveData:true}}});
count('offline',null,{navigator:{onLine:false}});
count('hidden',null,{document:{hidden:true}});
count('not moving',{camVX:0,camVZ:0});
count('invalid camera travel',{camVX:undefined});
count('within ring',{s:{x:4,z:0}});
count('outside 64m',{s:{x:64.01,z:0}});
count('boundary 64m',{s:{x:64,z:0}},null,2);
for(const key of ['closed','lost','busy','launched','cityMap','shopOpen','manualFinished','pavilionView','fairChoiceOpen','mysteryOpen'])count(key,{[key]:true});
for(const key of ['maze','arcade'])for(const flag of ['active',key==='maze'?'pending':'busy'])count(key+'.'+flag,{[key]:{[flag]:true}});
count('arrival replay',{opts:{arrivalReplay:true}});
const f=fixture();f.start();f.start();test.equal(f.queue.length,1);f.drain();f.start();test.equal(f.queue.length,0);test.deepEqual(f.loaded,['fang','hazel']);
for(const change of [c=>c.run.closed=true,c=>c.run.ticket={...c.run.ticket},c=>c.navigator.onLine=false,c=>c.run=null]){
 const f=fixture();f.start();change(f.c);f.drain();test.deepEqual(f.loaded,[]);
}
console.log('PASS 30+ exact-source scope and delayed recheck cases, including stationary/Save-Data/offline/arbitrary pin/closed/replaced ticket');
