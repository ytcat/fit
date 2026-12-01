'use strict';
const assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{execFileSync}=require('node:child_process'),vm=require('node:vm'),fs=require('node:fs');
const THREE=require('../../assets/vendor/three.min.js');
const FILE='adventure/gloryland-map.js', BEFORE='20acfc58712a627dd26e1876f5ef356edced0fea';
const before=execFileSync('git',['show',BEFORE+':'+FILE],{encoding:'utf8'}),after=fs.readFileSync(FILE,'utf8');
function digest(code,time){
 const hash=createHash('sha256'),paint=createHash('sha256');
 const record=(key,args)=>paint.update(JSON.stringify([key,...args])+'\n');
 const ctx=()=>new Proxy({}, {set:(a,k,v)=>(a[k]=v,record('='+k,[v]),true),get:(o,k)=>{
  if(k in o)return o[k];
  if(k==='createImageData'||k==='getImageData')return (w,h)=>({data:new Uint8ClampedArray((w||1)*(h||1)*4)});
  if(k==='measureText')return ()=>({width:14});
  if(/^create(Linear|Radial)Gradient$/.test(k))return (...a)=>{record(k,a);return {addColorStop(...v){record('stop',v);}}};
  return (...a)=>{record(k,a);if(k==='createPattern')return 'pattern';};
 }});
 const window={THREE}, document={createElement:()=>({getContext:ctx})};
 vm.runInNewContext(code,{window,document,THREE,location:{search:''},navigator:{deviceMemory:2}},{filename:FILE});
 const city=window.GlorylandMap.build(new THREE.Scene(),{time,quality:'low',walk:false});
 const bytes=a=>{if(a)hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));};
 city.group.updateMatrixWorld(true);
 city.group.traverse(o=>{
  if(!o.geometry)return;
  hash.update(o.name+'|'+o.type+'|'+o.matrixWorld.elements.join(',')+'|'+(o.count??0)+'\n');
  for(const k of Object.keys(o.geometry.attributes).sort()) {hash.update(k);bytes(o.geometry.attributes[k].array);}
  bytes(o.geometry.index?.array);bytes(o.instanceMatrix?.array);bytes(o.instanceColor?.array);
 });
 const places=JSON.stringify(city.places), totals=JSON.stringify(city.stats());
 city.dispose();
 return {geometry:hash.digest('hex'),paint:paint.digest('hex'),places,totals};
}
for(const time of ['day','night'])assert.deepEqual(digest(after,time),digest(before,time),'original overhead scene geometry, paint, marker list and counts remain identical: '+time);
console.log('PASS unchanged overhead city geometry, texture drawing, and places versus public 2.17.1 (day and night)');
