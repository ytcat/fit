'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..')), baseline=process.argv[3]==='baseline', source=fs.readFileSync(path.join(root,'adventure/free-walk/free-walk.js'),'utf8');
const a=source.indexOf('    const down = ev => {'),b=source.indexOf('    const up = ev =>',a);
const c=source.indexOf('  function step(dt, ms, pose) {'),d=source.indexOf('    {\n      const K = R.keys',c);
assert(a>=0&&b>a&&c>=0&&d>c,'exact source boundaries');
function inspect(modal, closing=false){
 let options=modal,zooms=0,f=false;
 const R={keys:new Set(),town:{},d:{querySelector(selector){assert.equal(selector,'dialog.game-player-options[open]');return options?{}:null;}}};
 const run=R,Core=()=>({}),lockedView=()=>false,atOtto=()=>false,enterOtto=()=>{throw Error('unrelated action');},zoomBy=()=>zooms++;
 const {down,step}=new Function('R','run','Core','lockedView','atOtto','enterOtto','zoomBy',
  source.slice(a,b)+'\n'+source.slice(c,d)+'\nreturn true; }\nreturn {down,step};')(R,run,Core,lockedView,atOtto,enterOtto,zoomBy);
 const initial=step(1/30,10,false)===true;
 for(const code of ['ArrowUp','KeyQ','Equal'])down({code,preventDefault(){f=true}});
 const result={keys:[...R.keys],zooms,simulationContinues:initial,prevented:f};
 if(closing){options=false;R.keys.clear();down({code:'KeyW',preventDefault(){}});result.afterClose={keys:[...R.keys],simulationContinues:step(1/30,20,false)===true}}
 return result;
}
const open=inspect(true,!baseline),closed=inspect(false);
console.log('Options modal',JSON.stringify(open));console.log('Normal city',JSON.stringify(closed));
if(baseline){assert.deepEqual(open,closed);assert.deepEqual(open,{keys:['ArrowUp','KeyQ'],zooms:1,simulationContinues:true,prevented:true});console.log('REPRODUCED city keys, camera zoom and simulation continue while Options owns focus');}
else{
 assert.deepEqual(open,{keys:[],zooms:0,simulationContinues:false,prevented:false,afterClose:{keys:['KeyW'],simulationContinues:true}});
 assert.deepEqual(closed,{keys:['ArrowUp','KeyQ'],zooms:1,simulationContinues:true,prevented:true});
 console.log('PASS Options owns controls; normal city movement/camera resume unchanged');
}
