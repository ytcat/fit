'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),cp=require('node:child_process');
const T=require('../../assets/vendor/three.min.js');
const filename='adventure/gloryland-map.js',head=process.argv[2]||'89169b6e1b7234afdf2e4dc079e450f8f60fcd53';
const old=cp.execFileSync('git',['show',head+':'+filename],{encoding:'utf8'});
function load(src){const x={THREE:T};x.window=x;vm.runInNewContext(src,x);return x.GlorylandMap.kit;}
const source=fs.readFileSync(filename,'utf8'),K=load(source),oldK=load(old);
const unit=(roof,w,d,ry,K,street)=>{
 K.initProtos();
 const W={solid:new K.Batch(),facade:{},roofSeams:street?new K.Batch():null};
 for(const s of Object.keys(K.FACADE))W.facade[s]=new K.Batch({uv:true,tint:true});
 K.seed(1);
 const top=K.building(W,{x:0,z:0,ry,y0:0,w,d,floors:2,style:'brick',tint:K.C('#888b60'),roof,roofH:1.3,roofColor:K.C('#78333b'),rooftop:false});
 return {W,top,frame:K.frame(0,0,ry)};
};
const attr=(g,k)=>g.attributes[k].array;
function same(a,b){for(const k of ['position','normal','color'])assert.deepEqual(attr(a,k),attr(b,k));}
const mat=new T.MeshBasicMaterial(),cast=(g,a,b)=>{
 const mesh=new T.Mesh(g,mat);mesh.updateMatrixWorld(true);
 const ray=new T.Raycaster(a,new T.Vector3().subVectors(b,a).normalize(),0,a.distanceTo(b)+.0001);
 return ray.intersectObject(mesh).length;
};
for(const roof of ['gable','hip','flat'])for(const [w,d,ry] of [[4,3,.35],[3,4,-.72]]){
 const base=unit(roof,w,d,ry,oldK,false),city=unit(roof,w,d,ry,K,true),over=unit(roof,w,d,ry,K,false);
 const g=city.W.roofSeams.geometry(),solid=city.W.solid.geometry();
 same(base.W.solid.geometry(),solid);same(base.W.solid.geometry(),over.W.solid.geometry());assert.equal(over.W.roofSeams,null);
 for(const key of Object.keys(city.W.facade))same(base.W.facade[key].geometry(),city.W.facade[key].geometry());
 if(roof==='flat'){assert.equal(city.W.roofSeams.tris,0);continue;}
 const {top,frame}=city,p=(x,y,z)=>{const [a,b]=frame.p(x,z);return new T.Vector3(a,top+y,b);};
 const sides=[[(w/2)+.077,0],[-(w/2)-.077,0],[0,(d/2)+.077],[0,-(d/2)-.077]];
 for(let i=0;i<sides.length;i++){
   const [x,z]=sides[i], end=p(x,roof==='gable'&&((w>=d)===(i<2))?1.31:.07,z);
   assert.equal(cast(solid,p(x,-.08,z),end),0,'prior upward light ray exposed underside '+roof+' side '+i);
   assert.ok(cast(g,p(x,-.08,z),end),'walking eave interrupts the same light ray '+roof+' side '+i);
 }
 if(roof==='gable')for(const sign of [-1,1]){
   const xy=(x,y,z)=>w>=d?p(x,y,z):p(z,y,x);
   const span=(Math.max(w,d)+.3)/2;
   assert.equal(cast(solid,xy(sign*(span+.8),1.245,0),xy(sign*(span-.17),1.245,0)),0,'old cap short by 0.1 at the crest');
   assert.ok(cast(g,xy(sign*(span+.8),1.245,0),xy(sign*(span-.17),1.245,0)),'ridge-side gap closes outward');
 }
 assert.ok(city.W.roofSeams.tris<25);
 console.log(roof,ry,city.W.roofSeams.tris,'underside rays blocked; collision and original map geometry unchanged');
}
