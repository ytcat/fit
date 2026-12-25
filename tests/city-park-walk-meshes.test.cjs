'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path');
const root=process.env.GOTRFIX||path.resolve(__dirname,'..');
const free=fs.readFileSync(path.join(root,'adventure/free-walk/free-walk.js'),'utf8');
const town=fs.readFileSync(path.join(root,'adventure/free-walk/free-walk-town.js'),'utf8');
const closeSrc=free.slice(free.indexOf("  function close(how"),free.indexOf("  function snapshot()",free.indexOf("  function close(how")));
const parkSrc=town.slice(town.indexOf('    function park() {'),town.indexOf('    function resume(defer)'));
assert.ok(closeSrc.includes('R.town?.dispose()')&&parkSrc.includes('scene.traverse'));
function exercise(){
 const counter={};
 const disposable=(name,params={})=>({...params,dispose(){counter[name]=(counter[name]||0)+1}});
 const ring={geometry:disposable('ring geometry'),material:disposable('ring material')};
 const blob={geometry:disposable('blob geometry'),material:disposable('blob material',{map:disposable('blob map',{isTexture:true})})};
 const ground={geometry:disposable('town geometry'),material:disposable('town material',{map:disposable('town map',{isTexture:true})})};
 const scene={children:[],add(...ms){for(const m of ms){this.children.push(m);m.parent=this}},remove(m){const i=this.children.indexOf(m);if(i>=0){this.children.splice(i,1);m.parent=null;}},traverse(fn){for(const m of this.children)fn(m);}};
 scene.add(ground,ring,blob);
 const park=Function('scene','keep','walkers',`let parkedAt=0,shoreAngler=null,fairStaff=null,fairFamilies=null,look=null,dress=null; ${parkSrc}; return park`)(scene,{},[]);
 const R={e:{renderer:{domElement:{removeEventListener(){}}}},d:{close(){},remove(){}},town:{scene,dispose:park},ringMesh:ring,blob,unlisten(){}};
 const window={dispatchEvent(){}};
 const close=Function('R','window',`let run=R;const leavePavilion=()=>{},save=()=>{},dropCarry=()=>{},paintEntry=()=>{},game=()=>null,tickets=()=>null; ${closeSrc};return close`)(R,window);
 close('quiet');
 return {counter,ringDetached:!ring.parent,blobDetached:!blob.parent,refsCleared:R.ringMesh==null&&R.blob==null,townChildren:scene.children.length,groundKept:scene.children.includes(ground)};
}
const got=exercise();console.log(JSON.stringify(got));assert.deepEqual(got,{counter:{'ring geometry':1,'ring material':1,'blob geometry':1,'blob map':1,'blob material':1,'town geometry':1,'town map':1},ringDetached:true,blobDetached:true,refsCleared:true,townChildren:1,groundKept:true});