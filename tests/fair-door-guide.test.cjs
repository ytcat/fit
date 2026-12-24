const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const root=process.argv[2]||path.join(__dirname,'..'),mode=process.argv[3]||'candidate';
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const C=require(path.resolve(root,'adventure/free-walk/free-walk-core.js')),N=require(path.resolve(root,'adventure/free-walk/free-walk-nav.js'));
const m=read('adventure/gloryland-map.js'),seg=m.slice(m.indexOf('function fairCanvas('),m.indexOf('// A walk-only gallery'));
class Batch {add(){}quadF(){}tri(){}}
const f=vm.runInNewContext(seg+';fairCanvas',{Math,TAU:2*Math.PI,C:x=>x,shade:x=>x,P:{},M:()=>0,beam(){},rod(){},lerp:(a,b,t)=>a+(b-a)*t,Batch});
const W={solid:new Batch(),overhead:new Batch(),walk:true,scale:3};f(W,76.5,-22.5,1.85,1.27,1.02,0,'#a93246','#f6dfc1',14,true);
const a=W.fairTentEntrance,x=a.x*3,z=a.z*3,goal={x,z:a.frontZ*3+1.12},spec={x0:210,z0:-90,cell:.5,nx:80,nz:80,heights:new Float32Array(6400).fill(.7),walk:new Uint8Array(6400).fill(1)};
C.blockDiscs(spec.walk,spec,W.fairTentWallSamples);const grid=C.grid(spec);
const s=read('adventure/free-walk/free-walk.js');let gsrc=s.slice(s.indexOf('  function guide(ms)'),s.indexOf('  function frame(delta)'));
function scenario(p,{fair=true,accepted=false,failed=false}={}){
 let next,finds=0;
 const R={s:p,destination:'kai_tent',town:{grid,S:3,targets:{kai_tent:goal},map:{route:()=>null}},dist:{},arrow:{},back:{},opts:{},plan:{step:'fair_kai'},fairAccepted:accepted};
 const nav={...N,planner:(...args)=>{const base=N.planner(...args);return {find:(...a)=>{finds++;return failed?null:base.find(...a)}}}};
 const guide=vm.runInNewContext(gsrc+';guide',{run:R,window:{FreeWalkNav:nav},Core:()=>C,warmMarketApproach(){},fairStory:()=>fair,t:(k,v)=>k+(v?.n??''),arrowTo:(r,v)=>next=v});
 return {R,step:(ms=2000)=>{guide(ms);return {next,dist:R.dist.textContent,finds}}};
}
for(const p of [{x:x+6,z},{x:x,z:z-6.5},{x:x+5,z:z-5},{x:x-6.5,z}]){
 assert(grid.allowed(p.x,p.z));assert(!N.visible(grid,p,goal));
 const q=scenario(p),first=q.step();
 assert(first.next);assert.equal(N.visible(grid,p,first.next),mode==='candidate');
 if(mode==='candidate'){assert.notEqual(first.dist,'metres'+Math.round(Math.hypot(p.x-goal.x,p.z-goal.z)));assert.equal(q.step(2200).finds,1);assert.equal(q.step(3400).finds,1);}
 else assert.equal(first.next.x,goal.x);
 console.log(mode,p,first);
}
const front={x,z:goal.z+3},direct=scenario(front).step();assert(N.visible(grid,front,goal));assert.equal(direct.next.x,goal.x);assert.equal(direct.next.z,goal.z);assert.equal(direct.finds,0);
const side={x:x+6,z};
for(const o of [{fair:false},{accepted:true}]){const r=scenario(side,o).step();assert.equal(r.next.x,goal.x);assert.equal(r.next.z,goal.z);assert.equal(r.finds,0);}
if(mode==='candidate'){
 const cached=scenario(side);cached.step();
 cached.R.s={x:x-6.5,z};
 const moved=cached.step(2200);
 assert.equal(moved.finds,1);
 assert(!moved.next||N.visible(grid,cached.R.s,moved.next),'cached path must not emit blocked green arrow within throttle');
 const q=scenario(side,{failed:true});assert.equal(q.step().next,null);assert.equal(q.step(2500).finds,1);assert.equal(q.step(3100).finds,2);assert.equal(q.step(3200).dist,'noRoute');}
console.log('PASS '+mode+' (four real tent approaches; clear front, nonfair, accepted unchanged; bounded route retry)');
