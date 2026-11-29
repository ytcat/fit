'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
const root=process.argv[2];
(async()=>{
 if(root)fs.mkdirSync(root,{recursive:true});
 const s=await serve(),b=await chromium.launch();
 try{
  for(const tier of (process.argv[3]?[process.argv[3]]:['low','high'])){
   const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(n=>Object.defineProperty(navigator,'deviceMemory',{get:()=>n}),tier==='low'?2:8);
   await boot(p,'http://127.0.0.1:'+s.address().port,'en','Bus Shelter QA');
   await p.evaluate(()=>FreeWalk.open({start:'oldtown',look:'day'}));
   await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot().busy,null,{timeout:220000});
   const res=await p.evaluate(()=>{
    const T=THREE, t=FreeWalk.qa.town,g=t.scene.getObjectByName('walk set gym'),low=t.tier==='low';
    const v=(x,y,z)=>new T.Vector3(x,y,z), world=(...a)=>g.localToWorld(v(...a)), vis=o=>{for(let a=o;a;a=a.parent)if(!a.visible)return false;return true;};
    t.scene.updateMatrixWorld(true);
    const root=low?g:g.getObjectByName('stop Shelter');
    if(!root)throw Error('authored shelter not present');
    const panes=[], solids=[];
    root.traverse(m=>{if(m.isMesh&&((low&&m.name==='Low shelter toughened glass')||m.material.name==='toughened shelter glass'))panes.push(m);});
    if(!panes.length)throw Error('glass mesh not present');
    g.traverse(m=>{if(m.isMesh&&!m.material.transparent&&vis(m))solids.push(m);});
    const look=(a,b)=>{
      const dist=a.distanceTo(b),ray=new T.Raycaster(a,b.clone().sub(a).normalize(),.003,dist+.1);
      const hit=ray.intersectObjects(panes,false)[0];
      const opaque=ray.intersectObjects(solids,false).find(h=>h.distance<=dist+.03);
      return hit?{glass:hit.distance,opaque:opaque?.distance??null}:null;
    };
    let hits=[];
    if(low){
      hits=[
       look(world(-10.53,1.21,11.6),world(-10.53,1.21,10.8)),
       look(world(-12.01,1.2,11.65),world(-11.08,1.2,11.65)),
       look(world(-6.98,1.2,11.65),world(-7.91,1.2,11.65))
      ];
    }else{
      // Two exposed plane orientations from the authored material's actual triangles.
      const used=new Set();
      for(const mesh of panes){
       const a=mesh.geometry.attributes.position,I=mesh.geometry.index,N=I?.count||a.count;
       for(let j=0;j<N&&used.size<2;j+=3){
        const vertices=[0,1,2].map(i=>v().fromBufferAttribute(a,I?I.getX(j+i):j+i).applyMatrix4(mesh.matrixWorld));
        const [A,B,C]=vertices,M=A.clone().add(B).add(C).multiplyScalar(1/3);
        const n=B.clone().sub(A).cross(C.clone().sub(A)).normalize();
        if(Math.abs(n.y)>.14||M.y<g.position.y+.6)continue;
        const local=g.worldToLocal(M.clone().add(n)).sub(g.worldToLocal(M.clone()));
        const facing=Math.abs(local.x)>Math.abs(local.z)?'side':'back';
        if(used.has(facing))continue;
        const h=look(M.clone().addScaledVector(n,.44),M.clone().addScaledVector(n,-.27));
        if(h&&h.opaque===null){hits.push({...h,facing});used.add(facing);}
       }
      }
    }
    const allowed=(x,z)=>{const q=world(x,0,z);return t.grid.allowed(q.x,q.z);};
    const material=panes[0].material;
    const arrival=(!t.targets.bus_stop?null:{x:t.targets.bus_stop.x,z:t.targets.bus_stop.z,walkable:t.grid.allowed(t.targets.bus_stop.x,t.targets.bus_stop.z)});
    const walks={front:[-10.4,-9.5,-8.6].map(x=>allowed(x,12.35)),back:allowed(-10.53,11.13),
      sides:[allowed(-11.55,11.65),allowed(-7.45,11.65)]};
    return {tier:t.tier,opacity:material.opacity,transparent:material.transparent,depthWrite:material.depthWrite,count:panes.length,hits,arrival,walks,
      width:innerWidth,height:innerHeight,touch:navigator.maxTouchPoints};
   });
   console.log(tier,JSON.stringify(res));
   assert.equal(res.tier,tier);assert.equal(res.width,393);assert.equal(res.height,852);assert.ok(res.touch);
   assert.ok(res.transparent&&res.opacity>=.16&&res.opacity<=.24&&res.arrival?.walkable);
   assert.equal(res.hits.length,tier==='low'?3:2);
   assert.ok(res.hits.every(h=>h&&h.glass>.25&&h.opaque===null));
   if(tier==='low'){
    assert.equal(res.depthWrite,false);assert.ok(res.walks.front.every(Boolean));
    assert.equal(res.walks.back,false);assert.ok(res.walks.sides.every(v=>!v));
   }
   assert.deepEqual(errors,[]);
   if(root){
    const img=await p.evaluate(()=>{
     const T=THREE,t=FreeWalk.qa.town,g=t.scene.getObjectByName('walk set gym'),camera=new T.PerspectiveCamera(52,393/852,.07,420);
     const at=(x,y,z)=>g.localToWorld(new T.Vector3(x,y,z));
     camera.position.copy(at(-7.25,1.62,15.9));camera.lookAt(at(-9.5,1.31,11.5));
     const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(393,852);R.outputEncoding=T.sRGBEncoding;
     R.render(t.scene,camera);const image=R.domElement.toDataURL();R.dispose();R.forceContextLoss();return image;
    });
    fs.writeFileSync(path.join(root,tier+'.png'),Buffer.from(img.split(',')[1],'base64'));
    fs.writeFileSync(path.join(root,tier+'.json'),JSON.stringify(res,null,2));
   }
   await p.close();
  }
  console.log('PASS exact Free Walk shelter alpha and actual through-panel frame checks');
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
