'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(process.argv[2]||path.join(__dirname,'..')),runtime=path.resolve(process.argv[3]||base),baseline=process.argv[4]==='baseline';
const Three=require(path.join(base,'assets/vendor/three.min.js')),Core=require(path.join(base,'adventure/free-walk/free-walk-core.js')),MazeDomain=require(path.join(base,'adventure/fair-maze-domain.js'));
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function node(tag){
 const children=[], classes=new Set();
 return {tagName:tag,children,hidden:false,style:{},classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x),contains:x=>classes.has(x)},append(...a){children.push(...a)},setAttribute(){},get textContent(){return this.text||''},set textContent(t){this.text=t}};
}
function surface(rect={left:0,top:0,width:500,right:500,bottom:600}){
 const listeners={},held=new Set(),n=node('div');
 return {...n,getBoundingClientRect:()=>rect,addEventListener(type,fn){listeners[type]=fn;},setPointerCapture:id=>held.add(id),hasPointerCapture:id=>held.has(id),releasePointerCapture:id=>held.delete(id),
 event(type,x,y,id=1){let prevent=false;listeners[type]?.({pointerId:id,clientX:x,clientY:y,button:0,pointerType:'touch',target:{closest:()=>false},preventDefault(){prevent=true;}});return prevent;}};
}
async function scenario(failed){
 let clock=100000,freezeEvents=[],relocations=[],actions=[];
 const win={FreeWalkCore:Core,FairMazeDomain:MazeDomain};
 const context={window:win,THREE:Three,performance,document:{readyState:'loading',addEventListener(){},createElement:node},Date:class extends Date{static now(){return clock}},crypto:require('node:crypto').webcrypto};
 vm.createContext(context);
 vm.runInContext(fs.readFileSync(path.join(base,'adventure/story/dream-pose.js'),'utf8'),context);
 const s=fs.readFileSync(path.join(runtime,'adventure/free-walk/free-walk.js'),'utf8'),tail=s.lastIndexOf('})();');
 vm.runInContext(s.slice(0,tail)+'window.entryTest={bindMovement,step,setRun(r){run=r}};'+s.slice(tail),context);
 vm.runInContext(fs.readFileSync(path.join(runtime,'adventure/free-walk/fair-maze.js'),'utf8'),context);
 const {bindMovement,step,setRun}=win.entryTest;
 const host=surface(),pad=surface(),stick=surface({left:16,top:480,width:125}),thumb=surface(),glow=surface(),mazeHost=node('div');
 const cell=.25,n=240,grid=Core.grid({x0:-30,z0:-30,cell,nx:n,nz:n,heights:new Float32Array(n*n),walk:new Uint8Array(n*n).fill(1)});
 const actor={x:0,z:0,ry:Math.PI,walking:false};
 const R={yaw:0,camYaw:0,keys:new Set(),analog:[0,0],full:0,poseT:0,zoom:1,zoomTarget:1,groundY:0,turn:Math.PI,
 rig:{root:new Three.Group()},blob:{position:new Three.Vector3()},s:actor,last:{hud:1e9,guide:1e9,save:1e9},town:{grid,update(){}},center:new Three.Vector3(),camera:new Three.PerspectiveCamera()};
 setRun(R);const release=bindMovement(R,host,pad,stick,thumb,glow);
 const viewTools=node('div'),nav=node('div'),routeHelp=node('div'),keysHint=node('div'),lookPad=node('div'),shop=node('button'),back=node('button');
 const parts=[host,viewTools,nav,routeHelp,pad,keysHint,lookPad,shop,back];
 let mysteryTicks=0;R.mystery={tick:()=>mysteryTicks++};
 const first=s.indexOf('        freezeEntry(on) {'),last=s.indexOf('        accessible:p=>',first);
 const exactFreeze=first<0?null:new Function('R','host','viewTools','nav','routeHelp','pad','keysHint','lookPad','shop','back','release','setRun','return ({'+s.slice(first,last)+'}).freezeEntry;')(R,host,viewTools,nav,routeHelp,pad,keysHint,lookPad,shop,back,release,on=>R.runOn=on);
 assert.equal(!!exactFreeze,!baseline);
 const a=s.indexOf('    const down = ev => {'),b=s.indexOf('    const up = ev =>',a);
 const keyboard=new Function('R','atOtto','enterOtto','lockedView','zoomBy',s.slice(a,b)+';return down;')(R,()=>false,()=>{},()=>false,()=>{});
 const lease=deferred(),write=deferred(),game={ledger:[]},profile={id:'maze-player'},wallet=()=>20+game.ledger.reduce((n,t)=>n+t.coins,0);
 let unlocked=0;
 const store={current:()=>profile,atomic:true,mazeLease:()=>lease.promise,actionAsync:async a=>{
  actions.push(a.move);await write.promise;
  if(failed)return {ok:false,error:'Browser storage is unavailable'};
  return {ok:true,...MazeDomain.apply(game,a,profile,wallet(),clock)};
 }};
 const layout={bounds:{x0:5,x1:9,z0:5,z1:9},entrance:{x:0,z:0},start:{x:5.2,z:5.2},checkpoint:{x:7,z:7},exit:{x:4.8,z:5.3}};
 R.maze=win.FairMaze.mount({host:mazeHost,store,layout,S:3,lang:()=>'en',position:()=>R.s,accessible:()=>true,
  freezeEntry:exactFreeze?on=>{freezeEvents.push(on);exactFreeze(on);}:undefined,
  relocate(p,ry){relocations.push({from:{x:R.s.x,z:R.s.z},to:p});Object.assign(R.s,p,{ry,walking:false});return true;}
 });
 const panel=mazeHost.children[0],primary=panel.children[2];
 R.maze.tick();assert.equal(primary.textContent,'Enter maze');
 await primary.onclick();assert.equal(primary.textContent,'Pay 5 coins and start');assert.equal(wallet(),20);
 clock+=400;
 const paying=primary.onclick();assert.equal(R.maze.pending,true);assert.equal(R.maze.active,false);
 assert.equal(primary.disabled,true);
 let prevented=false;
 keyboard({code:'ArrowUp',preventDefault(){prevented=true;}});
 const keyAccepted=R.keys.has('ArrowUp');R.keys.clear();
 assert.equal(keyAccepted,baseline);assert.equal(prevented,baseline);
 assert.equal(parts.every(x=>x.inert===true),!baseline);
 let ms=2000;
 const walk=frames=>{for(let k=0;k<frames;k++)step(1/60,ms+=17,false)};
 // Attempt a real captured street-pad gesture while Web Lock acquisition is pending.
 const captured=pad.event('pointerdown',68,540);pad.event('pointermove',68,495);walk(90);
 const beforeLease={x:R.s.x,z:R.s.z,span:near(R.s,{x:0,z:0}),pending:R.maze.pending,wallet:wallet(),captured,buttonHidden:primary.hidden};
 lease.resolve(()=>unlocked++);await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(actions,['start']);assert.equal(wallet(),20);
 // Continue trying to walk while the asynchronous paid start transaction is pending.
 walk(90);pad.event('pointerup',68,495);
 const beforeWrite={x:R.s.x,z:R.s.z,span:near(R.s,{x:0,z:0}),pending:R.maze.pending,wallet:wallet()};
 write.resolve();await paying;
 const settled={x:R.s.x,z:R.s.z,pending:R.maze.pending,active:R.maze.active,wallet:wallet(),unlocked,relocations,freezeEvents};
 MazeDomain.validate(game);
 if(!baseline){assert.ok(parts.every(x=>x.inert===false));assert.equal(mysteryTicks,2);}
 console.log(failed?'FAILED SAVE':'CONFIRMED SAVE',JSON.stringify({keyAccepted,beforeLease,beforeWrite,settled}));
 assert.equal(beforeLease.pending,true);assert.equal(beforeWrite.pending,true);assert.equal(beforeWrite.wallet,20);
 if(baseline){
  assert.equal(beforeLease.captured,true);assert.ok(beforeLease.span>2.76);assert.ok(beforeWrite.span>5,'street moves despite paid-entry pending');
  if(!failed){assert.equal(settled.wallet,15);assert.ok(near(relocations[0].from,{x:0,z:0})>5,'charged and relocated from a different street position');}
  else {assert.equal(settled.wallet,20);assert.equal(relocations.length,0);assert.equal(unlocked,1);}
 }else{
  assert.equal(beforeLease.captured,false);assert.equal(beforeLease.span,0);assert.equal(beforeWrite.span,0);assert.deepEqual(freezeEvents,[true,false]);
  if(!failed){assert.equal(settled.wallet,15);assert.equal(settled.active,true);assert.deepEqual(relocations[0].from,{x:0,z:0});}
  else {assert.equal(settled.wallet,20);assert.equal(settled.active,false);assert.equal(unlocked,1);assert.equal(relocations.length,0);
   // Fresh street touch is usable after an unsuccessful transaction.
   assert.equal(pad.event('pointerdown',68,540,2),true);pad.event('pointermove',68,495,2);walk(30);pad.event('pointerup',68,495,2);assert.ok(near(R.s,{x:0,z:0})>.25);
  }
 }
}
(async()=>{await scenario(false);await scenario(true);console.log(baseline?'REPRODUCED street displacement and distant paid maze relocation':'PASS pending paid maze entry owns controls; fee and retry semantics preserved')})().catch(e=>{console.error(e);process.exitCode=1});
