'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
global.THREE=require('../../assets/vendor/three.min.js');
global.window=global;global.location={search:''};
Object.defineProperty(globalThis,'navigator',{value:{deviceMemory:2},configurable:true});
const ctx=()=>new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?((w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)})):k==='measureText'?()=>({width:14}):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop(){}}):()=>{}});
global.document={createElement:()=>({getContext:ctx})};
global.ArenaSets=require('../../arena-sets.js');
global.FreeWalkCore=require('../../adventure/free-walk/free-walk-core.js');
for(const f of ['gloryland-map.js','story/dog-walker.js','free-walk/venue-attendants.js','free-walk/free-walk-town.js'])require('../../adventure/'+f);
const renderer={domElement:{height:852},capabilities:{getMaxAnisotropy:()=>1}};
const source=fs.readFileSync(require.resolve('../../adventure/gloryland-map.js'),'utf8');
const [rows,layout,step,walls]=new Function(source.slice(source.indexOf('const FAIR_MAZE_LINKS'),source.indexOf('function fairMaze(W,y)'))+'return [FAIR_MAZE_LINKS,FAIR_MAZE,MAZE_STEP,fairMazeWallLines()];')();
const W=11,H=6,graph=Array.from({length:W*H},()=>[]);
const center=(i,S)=>[(layout.bounds.x0+(i%W+.5)*step)*S,(layout.bounds.z0+(Math.floor(i/W)+.5)*step)*S];
const from=({x,z})=>Math.floor((x-layout.bounds.x0)/step)+W*Math.floor((z-layout.bounds.z0)/step);
const start=from(layout.start),stamp=from(layout.checkpoint),exit=from({...layout.exit,x:layout.start.x});
let edges=0;
assert.equal(rows.length,H);assert.ok(rows.every(row=>/^[0-3]{11}$/.test(row)));
const expected=[];
for(let a=0;a<graph.length;a++)for(const [flag,d,onGrid] of [[1,1,a%W<W-1],[2,W,a+W<graph.length]]){
 const open=!!(Number(rows[Math.floor(a/W)][a%W])&flag);
 if(!onGrid){assert.equal(open,false,'no open edge through outer perimeter');continue;}
 const b=a+d;expected.push([a,b,open]);
 if(open){graph[a].push(b);graph[b].push(a);edges++;}
}
function walk(start,skip=-1,omit=[]){
 const distances=new Map([[start,0]]),choices=new Map([[start,1]]),prev=new Map(),queue=[start];
 for(const a of queue)for(const b of graph[a])if(b!==skip&&!((a===omit[0]&&b===omit[1])||(a===omit[1]&&b===omit[0]))){
  if(!distances.has(b)){queue.push(b);distances.set(b,distances.get(a)+1);choices.set(b,0);prev.set(b,a);}
  if(distances.get(b)===distances.get(a)+1)choices.set(b,choices.get(b)+choices.get(a));
 }
 return {distances,choices,prev};
}
const before=walk(start),after=walk(stamp);
const lengths=[before.distances.get(stamp),after.distances.get(exit)],routes=[before.choices.get(stamp),after.choices.get(exit)];
assert.equal(before.distances.size,66,'every cell has a way back');
assert.equal(walk(start,stamp).distances.has(exit),false,'no structural checkpoint bypass');
function detour(a,b,route,base){
 let best=Infinity;
 for(let here=b;here!==a;here=route.prev.get(here)){
  const other=route.prev.get(here);
  best=Math.min(best,walk(a,-1,[here,other]).distances.get(b)??Infinity);
 }
 assert.ok(best<=base+8,'an effective alternate route, not an ornamental side loop');
 return best;
}
const detours=[detour(start,stamp,before,lengths[0]),detour(stamp,exit,after,lengths[1])];
assert.ok(graph.filter(g=>g.length===1).length>=12,'convincing cul-de-sacs');
assert.ok(graph.filter(g=>g.length>=3).length>=16,'frequent decisions');
assert.ok(lengths[0]+lengths[1]>=38&&lengths[0]+lengths[1]<=43,'comparable time budget to original 41 links');
assert.ok(walls.length<=56,'total hedge segments no higher than baseline');
assert.equal(walls.filter(w=>w[4]).length,6,'six perimeter segments retained');
for(const time of ['day','night']){
 const town=FreeWalkTown.build({renderer,time,quality:'low',defer:true});
 try{
  const {grid,S}=town;assert.deepEqual(town.map.layout.fairMaze,layout);
  const inside=(x,z)=>x>layout.bounds.x0&&x<layout.bounds.x1&&z>layout.bounds.z0&&z<layout.bounds.z1;
  const nodes=new Map(),same=(a,b)=>a===b||graph[a].includes(b);
  const [x0,z0]=[layout.bounds.x0*S,layout.bounds.z0*S];
  for(let j=Math.floor((z0-grid.z0)/grid.cell);j<grid.nz;j++){
   const z=grid.z0+(j+.5)*grid.cell;if(z>=layout.bounds.z1*S)break;
   for(let i=Math.floor((x0-grid.x0)/grid.cell);i<grid.nx;i++){
    const x=grid.x0+(i+.5)*grid.cell;if(x>=layout.bounds.x1*S)break;
    if(inside(x/S,z/S)&&grid.allowed(x,z))nodes.set(j*grid.nx+i,from({x:x/S,z:z/S}));
   }
  }
  const seed=Math.floor((layout.start.z*S-grid.z0)/grid.cell)*grid.nx+Math.floor((layout.start.x*S-grid.x0)/grid.cell);
  const flood=skip=>{
   assert.ok(nodes.has(seed),'paid spawning point is clear');
   const seen=new Set([seed]),cells=new Set(),queue=[seed],crossed=new Set();
   for(const a of queue){
    const A=nodes.get(a);cells.add(A);
    for(const b of [a-1,a+1,a-grid.nx,a+grid.nx]){
     const B=nodes.get(b);if(B===undefined||B===skip)continue;
     assert.ok(same(A,B),time+' real floor must not leak through a hedge '+A+'→'+B);
     if(A!==B)crossed.add([Math.min(A,B),Math.max(A,B)].join(','));
     if(!seen.has(b)){seen.add(b);queue.push(b);}
    }
   }
   return {cells,crossed};
  };
  const real=flood(-1);
  assert.equal(real.cells.size,66,time+' every lane/dead end is reachable on the production floor');
  assert.equal(flood(stamp).cells.has(exit),false,time+' no physical bypass');
  for(const [a,b,want] of expected)assert.equal(real.crossed.has(a+','+b),want,time+' physical opening '+a+'→'+b);
  assert.ok(grid.allowed(layout.entrance.x*S,layout.entrance.z*S));
  assert.ok(grid.allowed(layout.exit.x*S,layout.exit.z*S));
 }finally{town.destroy();}
}
console.log(JSON.stringify({cells:66,edges,shortestLegs:lengths,shortestAlternatives:routes,detours,deadEnds:graph.filter(g=>g.length===1).length,branchCells:graph.filter(g=>g.length>=3).length,visualWalls:walls.length,dayAndNightRasterEdges:expected.length}));
