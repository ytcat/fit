// Record outer-shell boundary loops (a closed inner loop is a visible fabric hole).
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..','..','..');process.chdir(root);
const src=fs.readFileSync('qa/bruno-head/tools/towel-fit.cjs','utf8').split('const inner = new Map();')[0];
// Keep exactly the same rig creation and fake loading as the CPU fit checker.
new Function('require','__dirname',src+`
const g=towel.geometry, p=g.attributes.position, I=g.index.array, B=new Map();
for(let i=0;i<I.length;i+=3){
 const v=[I[i],I[i+1],I[i+2]];if(v.some(k=>k>=T.outer))continue;
 for(let k=0;k<3;k++){
  const a=v[k],b=v[(k+1)%3],key=[Math.min(a,b),Math.max(a,b)].join(':');
  const m=B.get(key);if(m)m.n++;else B.set(key,{a,b,n:1});
 }
}
const E=[...B.values()].filter(e=>e.n===1), A=new Map();
for(const {a,b} of E){if(!A.has(a))A.set(a,[]);if(!A.has(b))A.set(b,[]);A.get(a).push(b);A.get(b).push(a);}
const seen=new Set(), loops=[];
for(const i of A.keys()){
 if(seen.has(i))continue;
 const group=[],todo=[i];seen.add(i);
 while(todo.length){const k=todo.pop();group.push(k);for(const v of A.get(k))if(!seen.has(v)){seen.add(v);todo.push(v);}}
 const avg=group.reduce((u,v)=>u.add(new THREE.Vector3().fromBufferAttribute(p,v)),new THREE.Vector3()).multiplyScalar(1/group.length);
 loops.push({vertices:group.length,closed:group.every(k=>A.get(k).length===2),centroid:avg.toArray().map(x=>+x.toFixed(5)),ids:group});
}
console.log(JSON.stringify(loops.sort((a,b)=>b.vertices-a.vertices)));
`)(require,__dirname);
