'use strict';
const assert=require('node:assert/strict'),T=require('../assets/vendor/three.min.js');
global.THREE=T;global.window=global;global.self=global;
global.document={createElement(){return {getContext(){return new Proxy({}, {get(_,k){
 if(k==='measureText')return ()=>({width:10});
 if(k==='getImageData')return ()=>({data:new Uint8ClampedArray(4)});
 if(String(k).startsWith('create'))return ()=>({addColorStop(){}});
 return ()=>{};
 }});}};}};
require('../adventure/gloryland-map.js');
require('../adventure/story/story-sets.js');
require('../adventure/free-walk/market-stall-detail.js');
require('../adventure/free-walk/free-walk-sets.js');
const scene=new T.Scene(), map={layout:{blocks:[],marketFrame:{o:[17,-24],U:[1,0],Wv:[0,1]},blockY:.5,landY:.08,landmarks:{}}};
for(const time of ['day','night']){
 const walk=FreeWalkSets.build({map,scene,lang:'en',tier:'low',time});
 const market=walk.sets.find(s=>s.id==='market').set;
 const group=market.group, h=market.objects.marketParasols;
 const cloth=group.children.find(o=>o.userData.marketParasolCloth);
 const awning=group.children.find(o=>o.userData.marketCanopy);
 const rig=group.getObjectByName('Market parasol ribs, braces and fittings');
 const mast=group.getObjectByName('Market anchored parasol masts');
 const sectionBeforePole=6.34+.23;
 const passages=FreeWalkMarketStalls.banks.flatMap(({side,x})=>{
  const row=side<0?[...x,0].sort((a,b)=>a-b):x;
  return row.slice(1).map((b,i)=>[side,(row[i]+b)/2]);
 });
 assert.equal(passages.length,25);
 for(const [side,u] of passages)for(const d of [-.30,0,.30])
  assert.ok(h.every(p=>Math.hypot(u+d-p.x,Math.max(0,Math.abs(p.z)-sectionBeforePole))>1.03||
    Math.sign(p.z)!==side),'new masts cannot be in any tested passage or its erosion margin');
 assert.ok(h.every(p=>walk.discs.some(d=>Math.abs(d[0]-(117+p.x))<.01&&Math.abs(d[1]-(-72+p.z))<.01&&d[2]===.25)));
 const bounds=o=>{o.geometry.computeBoundingBox();return o.geometry.boundingBox;};
 const split=(o,x,z)=>{const p=o.geometry.attributes.position,out=[];
  for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i)-x,p.getZ(i)-z)<1.4)out.push([p.getX(i),p.getY(i),p.getZ(i)]);
  return out;
 };
 assert.equal(h.length,3); assert.ok(cloth&&!cloth.userData.fwSolid && rig&&!rig.userData.fwSolid && mast.userData.fwSolid);
 assert.ok(bounds(cloth).min.y>2.399&&bounds(cloth).max.y<3.10);
 assert.ok(![...cloth.geometry.attributes.normal.array].some(x=>!Number.isFinite(x)));
 assert.ok(bounds(mast).min.y>=-.001&&bounds(mast).min.y<.001);
 for(const {x,z,radius} of h){
  const skin=split(cloth,x,z), hardware=split(rig,x,z), pole=split(mast,x,z);
  assert.ok(skin.length>600&&hardware.length>1000&&pole.length>90);
  assert.ok(skin.every(([x,y,z])=>Math.abs(z)>6.35&&y>=2.399));
  assert.ok(Math.min(...pole.map(v=>v[1]))<.001&&Math.max(...pole.map(v=>v[1]))>=3.075);
  assert.ok(hardware.some(v=>v[1]<2.31)&&hardware.some(v=>v[1]>3.12));
  assert.ok(radius<=1.31&&Math.abs(z)-radius>Math.max(Math.abs(bounds(awning).min.z),Math.abs(bounds(awning).max.z))+.20);
  const local=FreeWalkMarketStalls.banks.find(b=>b.side===Math.sign(z)).x;
  const row=z<0?[...local,0].sort((a,b)=>a-b):local;
  assert.ok(row.slice(1).every((b,i)=>Math.abs(x-(row[i]+b)/2)>1));
 }
 const triangles=[cloth,rig,mast].map(m=>m.geometry.attributes.position.count/3);
 assert.ok(triangles[0]<1100&&triangles[1]<4600&&triangles[2]<400, JSON.stringify(triangles));
 console.log(time, JSON.stringify({triangles, headroom:bounds(cloth).min.y}));
 walk.dispose();
}
console.log('PASS day/night THREE mesh: three ground-bolted fabric canopies, separate rib fittings, headroom, no awning or passage overlap');
