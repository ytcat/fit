'use strict';
// lean-draw.js: the drawn twin of a subdivided character mesh (a quarter of the triangles, no cracks, follows every change)
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),root=path.join(__dirname,'..');
global.window=global;global.THREE=require(path.join(root,'assets/vendor/three.min.js'));
vm.runInThisContext(fs.readFileSync(path.join(root,'lean-draw.js'),'utf8'));
// a grid of triangles subdivided the way boxing-coach-v2.js does it
function grid(n){const p=[],idx=[],at=(x,y)=>y*(n+1)+x;for(let y=0;y<=n;y++)for(let x=0;x<=n;x++)p.push(x,y,0);for(let y=0;y<n;y++)for(let x=0;x<n;x++)idx.push(at(x,y),at(x+1,y),at(x,y+1),at(x+1,y),at(x+1,y+1),at(x,y+1));
 const e=new Map(),mid=(a,b)=>{const k=Math.min(a,b)+':'+Math.max(a,b);if(!e.has(k)){e.set(k,p.length/3);p.push((p[a*3]+p[b*3])/2,(p[a*3+1]+p[b*3+1])/2,0);}return e.get(k);},fine=[];
 for(let i=0;i<idx.length;i+=3){const [a,b,c]=idx.slice(i,i+3),ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);fine.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);}return {p,idx,fine};}
const area=(p,t)=>{let s=0;for(let i=0;i<t.length;i+=3){const [a,b,c]=[t[i]*3,t[i+1]*3,t[i+2]*3],v=((p[b]-p[a])*(p[c+1]-p[a+1])-(p[b+1]-p[a+1])*(p[c]-p[a]))/2;assert(v>0,'a joined triangle keeps its winding');s+=v;}return s;};
const g=grid(40);assert.deepEqual([...LeanDraw.join(Uint32Array.from(g.fine))],g.idx,'a clean subdivision joins back to the authored triangles');
// every third fine triangle of a corner region cut away: same covered area, and no vertex left on an edge of a neighbour (T junction)
const cut=[];for(let t=0;t<g.fine.length;t+=3){const c=[0,1,2].map(k=>g.fine[t+k]);if(g.p[c[0]*3]<12&&t%9===0)continue;cut.push(...c);}
const joined=LeanDraw.join(Uint32Array.from(cut));assert(joined.length<cut.length*.6);assert(Math.abs(area(g.p,joined)-area(g.p,cut))<1e-6,'same surface');
const used=new Set(joined),edges=new Set();for(let i=0;i<joined.length;i+=3)for(let k=0;k<3;k++)edges.add([joined[i+k],joined[i+(k+1)%3]].sort((a,b)=>a-b).join());
const where=new Map([...used].map(v=>[g.p[v*3]+','+g.p[v*3+1],v]));for(const e of edges){const [a,b]=e.split(',').map(Number),m=where.get((g.p[a*3]+g.p[b*3])/2+','+(g.p[a*3+1]+g.p[b*3+1])/2);assert(m===undefined,'no vertex in the middle of an edge');}
assert.equal(LeanDraw.join(Uint32Array.from(g.idx)),null,'a mesh that was never subdivided is left alone');
// the mesh hands out the twin only while a wrapped renderer draws, and the twin follows index, attribute and version changes
LeanDraw.minTriangles=100;const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));geo.setIndex(g.fine);const fine=geo.index;
const mesh=LeanDraw.adopt(new THREE.Mesh(geo,new THREE.MeshBasicMaterial()));let seen;const r=LeanDraw.install({render(){seen=mesh.geometry;}});
r.render();assert.equal(mesh.geometry,geo);assert.notEqual(seen,geo);assert.equal(seen.index.count,g.idx.length);assert.equal(seen.attributes.position.count,41*41,'only the vertices that are left');
const twin=seen,v=twin.attributes.position.version;geo.attributes.position.setX(0,-5);geo.attributes.position.needsUpdate=true;r.render();assert.equal(seen,twin);assert.equal(seen.attributes.position.getX(0),-5);assert(seen.attributes.position.version>v,'a changed attribute is uploaded again');
geo.setAttribute('color',new THREE.Float32BufferAttribute(g.p,3));r.render();assert(seen.attributes.color);geo.deleteAttribute('color');r.render();assert(!seen.attributes.color);
geo.setIndex(cut);r.render();assert.equal(seen.index.count,joined.length);const all=new Set(joined);assert(seen.attributes.position.count<=Math.max(...all)+1);
geo.attributes.position.setX(0,0);geo.attributes.position.needsUpdate=true;r.render();for(let i=0;i<joined.length;i++)assert.equal(seen.attributes.position.getX(seen.index.getX(i)),geo.attributes.position.getX(joined[i]));
geo.setIndex(fine);r.render();assert.equal(seen.index.count,g.idx.length);let gone=0;seen.addEventListener('dispose',()=>gone++);geo.dispose();assert.equal(gone,1,'freed with the mesh');
const plain=new THREE.PlaneGeometry(1,1,30,30);mesh.geometry=plain;r.render();assert.equal(seen,plain);LeanDraw.enabled=false;mesh.geometry=geo;r.render();assert.equal(seen,geo);
// a painted edge keeps its midpoints; the plain part of the surface is still joined, without cracks
const paint=g.p.map((_,i)=>g.p[i-i%3]<20.4?1:0),kept=LeanDraw.join(Uint32Array.from(g.fine),new THREE.Float32BufferAttribute(paint,3),new THREE.Float32BufferAttribute(g.p,3));
assert(kept.length>g.idx.length&&kept.length<g.idx.length*1.2,'only the triangles along the painted edge stay fine');assert(Math.abs(area(g.p,kept)-1600)<1e-6);
// a place dresses its fighters in the scene's onBeforeRender, inside render(): that code works on the full mesh, three draws the twin, and the
// scene's own hook is back in its place (the lion lost his face in the street rounds, 2026-12-25)
LeanDraw.enabled=true;mesh.geometry=new THREE.BufferGeometry();mesh.geometry.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));mesh.geometry.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.fine),1));
{const full=mesh.geometry,scene=new THREE.Scene();let inHook=null,inDraw=null,nested=null,lost=false;
 const q={domElement:null,render(sc){if(lost)return;sc.onBeforeRender(this,sc);inDraw=mesh.geometry;}};LeanDraw.install(q);
 const hook=function(re,sc){assert.equal(this,scene);assert.equal(sc.onBeforeRender,hook,'the hook finds itself on the scene');inHook=mesh.geometry;if(!nested){const other=new THREE.Scene();q.render(other);nested=inDraw;assert.equal(mesh.geometry,full,'a picture drawn inside the hook leaves it on the full mesh');}};
 scene.onBeforeRender=hook;q.render(scene);assert.equal(inHook,full,'dressing sees the full mesh');assert.notEqual(inDraw,full,'three draws the twin');assert.notEqual(nested,full);assert.equal(mesh.geometry,full);assert.equal(scene.onBeforeRender,hook);
 lost=true;q.render(scene);assert.equal(scene.onBeforeRender,hook,'a lost context leaves the hook in place');lost=false;
 const next=()=>{};scene.onBeforeRender=function(){scene.onBeforeRender=next;};q.render(scene);assert.equal(scene.onBeforeRender,next,'a hook that replaces itself stays replaced');
 const bare=new THREE.Scene();q.render(bare);assert(!Object.prototype.hasOwnProperty.call(bare,'onBeforeRender'));}
console.log('lean-draw ok');
