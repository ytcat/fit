// Current rendered rig, exact authored head solid and outer towel vertices.
// Distance-only sample, not an exhaustive all-triangle collision certificate.
'use strict';
const {open}=require('./serve.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const {p,close}=await open({viewport:{width:393,height:852}});
 try{
  const proof=await p.evaluate(async()=>{
   const T=THREE,a=StoryCast.rig('bruno',app.engine), H=StoryCast.market.heads.bruno;
   if(await H.ready(20000)!=='ready'||!H.on(a,true))throw Error('authored head not active');
   const model=a.castHead.group, c=a.castTowel.alt, src=a.castTowel.src;
   let head;model.traverse(o=>{if(o.isMesh&&o.userData.part==='brunoHead')head=o;});
   if(!head||!c.visible)throw Error('towel/head renderer missing');
   const V=()=>new T.Vector3(), P=head.geometry.attributes.position,I=head.geometry.index, rows=[];
   const tri=new T.Triangle(),tmp=V(),tag=c.geometry.attributes.position;
   const ar={L:{at:[-.55,2,.25],w:1,pole:[-1,-.3,-.2],palm:[0,0,1],turn:.5,paw:'grip'}};
   const poses={stand:{},talk:{talk:1,look:{yaw:.35,pitch:-.18}},walk:{walk:1,look:{yaw:-.36,pitch:0}},
    'left reach':{arms:{L:'hips',R:'hips'},reach:ar},'right reach':{arms:{L:'hips',R:'hips'},reach:{R:{...ar.L,at:[.55,2,.25],pole:[1,-.3,-.2]}}}, cross:{arms:{L:'cross',R:'cross2'}} };
   for(const [pose,st] of Object.entries(poses)){
    DreamPose.reset(a);
    for(let k=0;k<=30;k++){
     const t=2+k/30;
     DreamPose.civil(a,{t,dt:1/30,dist:st.walk?t*1.25:0,...st});
     if(st.talk)StoryCast.talk(a,.9);
    }
    a.syncSkin();AvatarAnatomy.update(a);a.root.updateMatrixWorld(true);
    // glTF jaw morph is evaluated in actual model coordinates as rendered.
    const R=head.geometry.morphAttributes.position||[], weights=head.morphTargetInfluences||[];
    const verts=Array.from({length:P.count},(_,i)=>{
     const q=V().fromBufferAttribute(P,i);
     for(let j=0;j<R.length;j++)if(weights[j])q.addScaledVector(V().fromBufferAttribute(R[j],i).sub(head.geometry.morphTargetsRelative?V():V().fromBufferAttribute(P,i)),weights[j]);
     return q;
    });
    const seq=Array.from({length:(I?.count||P.count)/3},(_,k)=>{
     const [a,b,c]=[0,1,2].map(j=>verts[I?I.getX(k*3+j):k*3+j]);
     return [a,b,c,new T.Box3().setFromPoints([a,b,c])];
    });
    let min=.06, count=0,near=0,touch=0;
    for(let v=0;v<src.length;v++){
     if(src[v]<0||tag.getY(v)<1.60)continue;
     const q=head.worldToLocal(c.localToWorld(a.skinPoint(c,v,V())));count++;
     let best=.06;
     for(const [A,B,C,box] of seq){
      if(box.distanceToPoint(q)>best)continue;
      tri.set(A,B,C).closestPointToPoint(q,tmp);best=Math.min(best,tmp.distanceTo(q));
     }
     min=Math.min(min,best);if(best<.005)near++;if(best<.001)touch++;
    }
    rows.push({pose,count,minimum:Number(min.toFixed(5)),under5mm:near,under1mm:touch});
   }
   return rows;
  });
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(proof,null,2)+'\n');
  console.log(JSON.stringify(proof));
  assert.equal(proof.length,6);assert.ok(proof.every(r=>r.count>=800));
  if(proof.some(r=>r.under1mm))throw Error('outer towel contacts head at sampled joins');
  console.log('PASS sampled towel to actual head surface clearance');
 }finally{await close();}
})().catch(e=>{console.error(e);process.exitCode=1});
