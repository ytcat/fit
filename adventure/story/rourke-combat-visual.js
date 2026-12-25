/* Docks combat only. Approved Rourke head, existing fighter pose and contacts. */
(() => {
 'use strict';
 if(typeof window==='undefined'||!window.THREE)return;
const graftRourkeLook=function(rig, donor){
  const T=THREE, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
  const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
  const C=(r,g,b)=>new T.Color(r,g,b);
  let mesh; donor.scene.traverse(o=>{if(o.isSkinnedMesh&&o.material.map&&!mesh)mesh=o});
  if(!mesh)throw Error('Missing textured crocodile donor surface');
  const read=tex=>{
    if(!tex)return null;const image=tex.image,canvas=document.createElement('canvas');
    canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    return (u,v)=>{const x=clamp(Math.floor(u*canvas.width),0,canvas.width-1),y=clamp(Math.floor((tex.flipY?1-v:v)*canvas.height),0,canvas.height-1),i=(y*canvas.width+x)*4;
      return [data[i]/255,data[i+1]/255,data[i+2]/255];};
  };
  const sample=read(mesh.material.map), detail=read(mesh.material.normalMap), ga=mesh.geometry.attributes;
  const headBins=new Map(), torsoBins=new Map(), cell=.04, key=(x,y,z)=>''+x+','+y+','+z;
  for(let i=0;i<ga.position.count;i++){
    const p=V().fromBufferAttribute(ga.position,i), n=V().fromBufferAttribute(ga.normal,i);
    const head=p.y>1.685&&(p.z>.14||p.y>1.8)&&Math.abs(p.x)<.24, torso=p.y>1.06&&p.y<1.68&&Math.abs(p.x)<.43&&p.z>-.19;
    if(!head&&!torso)continue;
    const uv=[ga.uv.getX(i),ga.uv.getY(i)], sr=sample(...uv), [r,g,b]=sr;
    if(r>g*1.22&&r>g+.06||r+g+b>2.46)continue; // keep painted gums and teeth off the outer skin
    const k=key(Math.floor(p.x/cell),Math.floor(p.y/cell),Math.floor(p.z/cell)), bins=head?headBins:torsoBins;
    if(!bins.has(k))bins.set(k,[]);
    const dt=detail?detail(...uv):[.5,.5,1];
    bins.get(k).push({p,n,c:C(...sr.map(linear)),detail:Math.hypot(dt[0]-.5,dt[1]-.5)});
  }
  function find(bins,p,n){
    const x=Math.floor(p.x/cell),y=Math.floor(p.y/cell),z=Math.floor(p.z/cell),best=[null,null,null];
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)for(const s of bins.get(key(x+i,y+j,z+k))||[]){
      const dot=n.dot(s.n), d=s.p.distanceToSquared(p)+.0014*(1-dot);
      if(dot<.18||d>.013)continue;
      for(let t=0;t<3;t++)if(!best[t]||d<best[t].d){best.splice(t,0,{s,d});best.pop();break;}
    }
    const out={c:C(0,0,0),delta:0,detail:0,w:0};
    for(const it of best){if(!it)continue;const w=1/(it.d+.00055);out.c.add(it.s.c.clone().multiplyScalar(w));out.delta+=it.s.p.clone().sub(p).dot(n)*w;out.detail+=it.s.detail*w;out.w+=w;}
    if(!out.w)return null;
    out.c.multiplyScalar(1/out.w);out.delta/=out.w;out.detail/=out.w;return out;
  }
  const g=rig.skin.geometry, original={position:g.attributes.position,normal:g.attributes.normal,color:g.attributes.color};
  const next=Object.fromEntries(Object.entries(original).map(([k,v])=>[k,v.clone()]));
  const p=V(),n=V(),c=C(0,0,0), L=(x)=>x.r*.2126+x.g*.7152+x.b*.0722; let headCount=0,bodyCount=0,vertexMoves=0,maxMove=0;
  for(let i=0;i<original.position.count;i++){
    p.fromBufferAttribute(original.position,i);n.fromBufferAttribute(original.normal,i).normalize();c.fromBufferAttribute(original.color,i);
    const x=Math.abs(p.x),y=p.y,z=p.z;
    const head=smooth(1.745,1.835,y)*(1-smooth(.19,.255,x))*smooth(-.075,.12,z);
    // Neck, arm fold, hands, pants and boots remain the original geometry and color.
    const body=smooth(1.025,1.15,y)*(1-smooth(1.61,1.74,y))*(1-smooth(.25,.39,x));
    if(head>.005){
      const sampleAt=V(p.x*.96,1.84+(y-1.885)*.92,.29+(z-.12)*1.105);
      const a=find(headBins,sampleAt,n);
      if(a){
        const lip=(.046+.008*Math.exp(-(((z/.9-.33)/.07)**2))+.035*smooth(0,.14,.10-z/.9))*.9+1.84;
        const lipKeep=smooth(.012,.039,Math.abs(y-lip));
        const shade=a.c.clone().multiplyScalar(clamp((.062+L(c))/(.074+L(a.c)),.73,1.46));
        c.lerp(shade,.78*head*(.43+.57*lipKeep));
        // Warm ochre highlights from the donor, still green enough to read with the existing neck.
        const stripe=smooth(.03,.42,n.y)*smooth(.13,.25,z)*smooth(.028,.055,y-lip);
        c.multiply(C(1+.22*stripe,1-.06*stripe,1+.12*stripe));
        const micro=(a.detail-.20)*.23; c.multiplyScalar(1-micro*head);
        // Mild face refinement on the dorsal snout only, away from the lip, eyes, nostrils and neck.
        const shield=head*smooth(.16,.25,z)*(1-smooth(.37,.445,z))*smooth(.039,.070,y-lip)*smooth(.10,.75,n.y);
        const d=clamp(a.delta*.21,-.004,.006)*shield;
        if(Math.abs(d)>.00002){next.position.setXYZ(i,p.x+n.x*d,p.y+n.y*d,p.z+n.z*d);vertexMoves++;maxMove=Math.max(maxMove,Math.abs(d));}
        headCount++;
      }
    }else if(body>.005){
      const a=find(torsoBins,V(p.x*1.04,1.09+(y-1.055)*.85,z*1.08+.055),n);
      if(a){
        const shade=a.c.clone().multiplyScalar(clamp((.072+L(c))/(.067+L(a.c)),.84,2.15));
        const ventral=smooth(.06,.15,z)*(1-smooth(.13,.26,x));
        c.lerp(shade,body*mix(.62,.30,ventral));
        c.multiplyScalar(1+(.15-a.detail)*body*.19);
        bodyCount++;
      }
    }
    const upper=smooth(1.10,1.40,y)*(1-smooth(1.63,1.75,y))*(1-smooth(.62,.79,x));
    const olive=upper*(1-.68*smooth(.04,.20,z));
    c.multiply(C(1+.22*olive,1-.10*olive,1+.13*olive));
    next.color.setXYZ(i,c.r,c.g,c.b);
  }
  const temp=new T.BufferGeometry();temp.setIndex(g.index);temp.setAttribute('position',next.position);temp.computeVertexNormals();
  const nn=temp.attributes.normal;
  for(let i=0;i<next.normal.count;i++){
    if(next.position.getX(i)===original.position.getX(i)&&next.position.getY(i)===original.position.getY(i)&&next.position.getZ(i)===original.position.getZ(i))continue;
    n.fromBufferAttribute(original.normal,i).lerp(V().fromBufferAttribute(nn,i),.45).normalize();next.normal.setXYZ(i,n.x,n.y,n.z);
  }
  const eye=rig.castDocks.iris, lid=rig.castDocks.lid;
  const palette=[eye?.color.clone(),eye?.emissive.clone(),lid?.color.clone()];
  const colours=[new T.Color('#ae8739'),new T.Color('#664317').multiplyScalar(.08),new T.Color('#59603a')];
  const originalBones=rig.skeleton.bones.map(x=>x.uuid);
  return {verify:()=>originalBones.every((x,i)=>rig.skeleton.bones[i].uuid===x),stats:{headCount,bodyCount,vertexMoves,maxMove},
    set(newLook){const a=newLook?next:original;for(const [k,v] of Object.entries(a))g.setAttribute(k,v);
      const c=newLook?colours:palette;if(eye){eye.color.copy(c[0]);eye.emissive.copy(c[1]);}if(lid)lid.color.copy(c[2]);
    }};
};

const graftRourkeHead=function(rig,asset){
 const T=THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
 const oldG=rig.skin.geometry, P=oldG.attributes.position, I=oldG.index.array, N=72;
 const jawRest=V(0,.168,.265); // pivot target overwritten by the actual donor bone
 let donorJaw;
 asset.scene.updateMatrixWorld(true);
 asset.scene.traverse(o=>{if(o.isBone&&o.name==='Jaw')donorJaw=o});
 if(donorJaw)jawRest.copy(donorJaw.getWorldPosition(V()));
 const sx=.99,sy=1.03,sz=.86,dy=.055,dz=-.117, yCut=1.789;
 const toFit=p=>V(p.x*sx,p.y*sy+dy,p.z*sz+dz);
 const evalCut=p=>p.y-yCut+.22*p.z-.5*Math.max(0,Math.abs(p.x)-.18);
 const plateGLSL=`
 float neckHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float neckPlates(vec2 p){
   p/=vec2(.023,.017); p.x+=step(.5,fract(floor(p.y)*.5))*.49;
   vec2 k=floor(p),u=fract(p),v=abs(u-.5)*2.0;
   float j=neckHash(k),shape=pow(v.x,4.)+pow(v.y,4.);
   float rim=smoothstep(.62,1.08,shape);
   float crown=exp(-10.*dot(u-vec2(.37,.34),u-vec2(.37,.34)));
   return .92+.10*j+.15*crown-.28*rim;
 }
 float neckScales(vec3 p,vec3 n){
   vec3 a=pow(abs(n),vec3(4.0));a/=max(.01,dot(a,vec3(1.0)));
   return neckPlates(vec2(p.z,p.y)+vec2(.007,.0))*a.x+
     neckPlates(vec2(p.x,p.z))*a.y+
     neckPlates(vec2(p.x,p.y)+vec2(.0,.008))*a.z;
 }`;
 const lightingGLSL=`
 float neckPatch(vec3 p,vec3 center,vec3 width){
   vec3 a=(p-center)/width;
   return exp(-dot(a,a)*1.38)*(1.0-smoothstep(1.4,2.0,dot(a,a)));
 }
 float rearNeckZone(vec3 p, vec3 a, vec3 b) {
   p.x=abs(p.x);
   float n=.405*neckPatch(p,a,vec3(.106,.093,.101));
   float r=.154*neckPatch(p,b,vec3(.110,.087,.105));
   // The two local areas can touch, but the face, ventral throat, shoulders, and lower back remain unchanged.
   return max(n,r)*(1.0-smoothstep(-.040,.055,p.z))*(1.0-smoothstep(.224,.325,p.x))*
      smoothstep(1.585,1.665,p.y)*(1.0-smoothstep(1.905,1.965,p.y));
 }
 vec3 rearSkinMatch(vec3 c,vec3 p,bool donor, vec3 bodyTone,vec3 refLevel){
   float dorsal=(1.0-smoothstep(-.040,.065,p.z))*(1.0-smoothstep(.211,.315,abs(p.x)));
   float upward=smoothstep(1.655,1.727,p.y);
   float jawGuard=1.0-smoothstep(1.921,1.990,p.y);
   float neckMask=dorsal*upward*jawGuard;
   if(donor){neckMask*=.99;}else{neckMask*=.82;}
   float seamDistance=abs(p.y-1.789+.22*p.z-.5*max(0.,abs(p.x)-.18));
   float seamBand=(1.0-smoothstep(.009,.070,seamDistance))*dorsal;
   neckMask=max(neckMask,seamBand*.97);
   float y=max(.002,dot(c,vec3(.2126,.7152,.0722)));
   float referenceLevel=max(.003,donor?refLevel.x:refLevel.y);
   // One measured hue for both surfaces. Keep the neck ridges' lighting and avoid a flat painted band.
   float relief=clamp(pow(y/referenceLevel,donor ? .48 : .70),.66,1.44);
   float scute=neckScales(p,normalize(vec3(p.x,.06,p.z+.02)));
   relief=mix(relief,.995+.25*(scute-1.0),seamBand*.91);
   vec3 goal=bodyTone*relief;
   return mix(c,goal,neckMask);
 }
 // Dorsal scales: same size, phase, border, and center ridge as the stock Rourke back.
 vec2 stockRourkePlate(vec3 p){
   vec2 tile=vec2(abs(p.x)/.052,p.y/.046);
   vec2 f=fract(tile);
   float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)*(.052/.046));
   float plate=smoothstep(0.,.14,e);
   float keel=exp(-pow((f.x-.5)/.12,2.0))*smoothstep(.05,.25,f.y)*(1.-smoothstep(.75,.95,f.y));
   float m=neckHash(floor(tile));
   float center=exp(-9.4*dot((f-vec2(.43,.44))*vec2(1.27,.88),(f-vec2(.43,.44))*vec2(1.27,.88)));
   float relief=(.0032+.0070*keel+.0013*center)*plate;
   float ink=(.88+.21*m)*(.73+.27*plate)+(.22*keel+.16*center)*plate;
   return vec2(relief,ink);
 }
 float neckDorsalPlateMask(vec3 p){
   // Restrict the big scutes to the nape and rear neck. Blend down onto the first rows of the original back.
   return (1.-smoothstep(-.067,.026,p.z))*(1.-smoothstep(.155,.229,abs(p.x)))
     *smoothstep(1.707,1.758,p.y)*(1.-smoothstep(1.927,1.977,p.y));
 }
 vec3 scuteRelief(vec3 eyePoint,vec3 n,float height,float face){
   vec3 dx=dFdx(eyePoint),dy=dFdy(eyePoint),rx=cross(dy,n),ry=cross(n,dx);
   float det=dot(dx,rx)*face;
   vec3 grad=sign(det)*(dFdx(height)*rx+dFdy(height)*ry);
   return normalize(max(abs(det),.00000001)*n-grad);
 }
 vec3 neckLocator(vec3 p) {
   return vec3((p.x+.36)/.72,(p.y-1.50)/.55,(p.z+.35)/.70);
 }
 float neckSpotZones(vec3 p){
   // Tapered separate markings. They follow the original skin in bind space.
   vec3 a=vec3(abs(p.x),p.y,p.z);
   float jawFlank=.24*neckPatch(a,vec3(.105,1.822,.114),vec3(.050,.068,.074));
   float sideFold=.22*neckPatch(a,vec3(.143,1.815,.025),vec3(.043,.058,.042));
   float backFold=.17*neckPatch(a,vec3(.096,1.796,-.088),vec3(.051,.045,.047));
   float lowerSide=.13*neckPatch(a,vec3(.149,1.750,-.020),vec3(.054,.037,.046));
   return max(max(jawFlank,sideFold),max(backFold,lowerSide))
      *smoothstep(.043,.084,a.x)*(1.0-smoothstep(.170,.235,a.z))*smoothstep(1.690,1.734,a.y)
      *(1.0-smoothstep(1.872,1.900,a.y)); // keep the face and the lighter center of the throat
 }
 vec3 neckPalette(vec3 src,float mask){
   float y=dot(src,vec3(.2126,.7152,.0722));
   // Common brown/olive chroma, with an exposure toe. Compress the light line, keep light/shadow motion.
   float v=max(0.0,y);float shoulderCurve=.288*sqrt(v);
   float outY=mix(v,shoulderCurve,.76*mask);
   vec3 localColor=mix(src/max(v,.00007),vec3(1.177,.986,.609),.92*mask);
   return localColor*outY;
 }`;
 const oldp=(k)=>V().fromBufferAttribute(P,k);
 const roots=[],lower=[];
 for(let i=0;i<I.length;i+=3)for(let e=0;e<3;e++){
   const a=I[i+e],b=I[i+(e+1)%3],pa=oldp(a),pb=oldp(b),fa=evalCut(pa),fb=evalCut(pb);
   if(pa.distanceToSquared(pb)<1e-10)continue;
   for(const [h,list] of [[0,roots],[-.035,lower]]){
     if((fa<h)===(fb<h))continue;
     const t=(fa-h)/(fa-fb),q=pa.clone().lerp(pb,t);
     if(Math.abs(q.x)>.245||q.z>.26||q.z<-.245)continue;
     list.push({q,a,b,t});
   }
 }
 if(roots.length<48)throw Error('Neck seam insufficient: '+roots.length);
 const centerZ=roots.reduce((s,r)=>s+r.q.z,0)/roots.length;
 const angle=p=>Math.atan2(p.z-centerZ,p.x), rad=p=>Math.hypot(p.x,p.z-centerZ);
 const ray=(a,list)=>{const e=V(Math.cos(a),0,Math.sin(a)); let best=null, d=Infinity; for(const r of list){
    const v=V(r.q.x,0,r.q.z-centerZ), rr=v.length(); if(rr<.04)continue;
    const value=1-e.dot(v.multiplyScalar(1/rr))-.018*rr; if(value<d){d=value;best=r;}
 }return best;};
 const ring=Array.from({length:N},(_,i)=>ray(-Math.PI+i*2*Math.PI/N,roots));
 const under=Array.from({length:N},(_,i)=>ray(-Math.PI+i*2*Math.PI/N,lower)||ring[i]);
 const ref=p=>{const i=((angle(p)+Math.PI)/(2*Math.PI)*N)%N,k=Math.floor(i);return [k,(k+1)%N,i-k];};
 const node=new T.Group();node.matrixAutoUpdate=false;node.name='Approved donor face and jaw on native neck';rig.root.add(node);node.visible=false;
 const headBone=rig.joints.head, hi=rig.skeleton.bones.indexOf(headBone);
 const bindInv=rig.skeleton.boneInverses[hi].clone(); // rig’s bind -> captured stock head-local coordinates
 // The stock head bone's rest origin is used by its art and contacts.
 const stockHead=(rig.rest?.[hi]||V(0,1.84,0)).clone();stockHead.x=0;stockHead.z=0;
 function joinWidth(p){return .135-.043*smooth((p.z-.10)/.12);}
 const donorMeshes=[];asset.scene.traverse(o=>{if(o.isSkinnedMesh)donorMeshes.push(o)});
 const data=[], donorCut=[], donorAbove=[]; let smoothing=false, harmonize=false, localShade=false, rearShade=false, rearLocator=false;
 const measuredTone=V(.071,.058,.033), refLight=V(.076,.055,0);
 let rawDebug=0, rearWash=false, backPlates=false;
 const rearA=V(.105,1.82,-.09),rearB=V(.16,1.76,-.105);
 for(const mesh of donorMeshes){
    const g=mesh.geometry,{position,normal,uv,color,skinIndex,skinWeight}=g.attributes,idx=g.index.array;
    const ji=mesh.skeleton.bones.indexOf(donorJaw), A=[],B=[],U=[],Col=[],ptr=[],outIdx=[],seen=new Map();
    const getD=k=>{const p=V().fromBufferAttribute(position,k),n=V().fromBufferAttribute(normal,k),w='XYZW'.split('').reduce((s,c)=>s+(skinIndex['get'+c](k)===ji?skinWeight['get'+c](k):0),0);
      return {p,q:toFit(p),n,w,uv:uv?[uv.getX(k),uv.getY(k)]:null,c:color?[color.getX(k),color.getY(k),color.getZ(k)]:null};};
    const D=Array.from({length:position.count},(_,k)=>getD(k));
    function interpolation(a,b,t){return {p:a.p.clone().lerp(b.p,t),q:a.q.clone().lerp(b.q,t),n:a.n.clone().lerp(b.n,t).normalize(),w:T.MathUtils.lerp(a.w,b.w,t),uv:a.uv&&a.uv.map((v,i)=>T.MathUtils.lerp(v,b.uv[i],t)),c:a.c&&a.c.map((v,i)=>T.MathUtils.lerp(v,b.c[i],t))};}
    for(let i=0;i<idx.length;i+=3){
      const tri=[D[idx[i]],D[idx[i+1]],D[idx[i+2]]], poly=[];
      for(let j=0;j<3;j++){
        const a=tri[j],b=tri[(j+1)%3],ka=evalCut(a.q),kb=evalCut(b.q);
        if(ka>=0)poly.push(a);
        if(uv)for(const [h,list] of [[0,donorCut],[.043,donorAbove]]){
          if((ka<h)===(kb<h))continue;
          const q=a.q.clone().lerp(b.q,(ka-h)/(ka-kb));if(q.z<.28&&Math.abs(q.x)<.25)list.push({q});
        }
        if((ka>=0)!==(kb>=0))poly.push(interpolation(a,b,ka/(ka-kb)));
      }
      if(poly.length<3)continue;
      for(let j=1;j<poly.length-1;j++)for(const d of [poly[0],poly[j],poly[j+1]]){
        const key=[...d.q.toArray(),...d.n.toArray(),d.w,...(d.uv||[]),...(d.c||[])].map(n=>Math.round(n*1e6)).join(',');
        let j=seen.get(key);
        if(j===undefined){j=ptr.length;seen.set(key,j);A.push(d.q.x-stockHead.x,d.q.y-stockHead.y,d.q.z-stockHead.z);B.push(...V(d.n.x/sx,d.n.y/sy,d.n.z/sz).normalize().toArray());if(d.uv)U.push(...d.uv);if(d.c)Col.push(...d.c);ptr.push(d);}
        outIdx.push(j);
      }
    }
    if(!A.length)continue;
    const geom=new T.BufferGeometry();geom.setIndex(outIdx);geom.setAttribute('position',new T.Float32BufferAttribute(A,3));geom.setAttribute('normal',new T.Float32BufferAttribute(B,3));
    if(U.length)geom.setAttribute('uv',new T.Float32BufferAttribute(U,2));if(Col.length)geom.setAttribute('color',new T.Float32BufferAttribute(Col,3));
    const m=mesh.material.clone();
    if(U.length){
      geom.setAttribute('joinTint',new T.Float32BufferAttribute(new Float32Array(ptr.length*3),3));
      geom.setAttribute('joinMix',new T.Float32BufferAttribute(ptr.map(d=>(1-smooth(evalCut(d.q)/joinWidth(d.q))) * (1-smooth((d.q.z-.18)/.09))),1));
      // Same donor texture/normal maps; a local graded transition brings the neckline into the stock olive palette.
      const weights=ptr.map(d=>1-smooth(evalCut(d.q)/.096));
      const span=ptr.map(d=>1-smooth(evalCut(d.q)/joinWidth(d.q)));
      geom.setAttribute('joinRest',new T.Float32BufferAttribute(ptr.flatMap(d=>d.q.toArray()),3));
      const jm=geom.attributes.joinMix;
      geom.setAttribute('neckPack',new T.Float32BufferAttribute(ptr.flatMap((_,i)=>[weights[i],jm.getX(i)]),2));
      m.onBeforeCompile=sh=>{
        sh.uniforms.weldedJoin={value:smoothing?1:0};
        sh.uniforms.neckHarmony={value:harmonize?1:0};m.userData.neckHarmony=sh.uniforms.neckHarmony;sh.uniforms.showNeckSpots={value:localShade?1:0};m.userData.showNeckSpots=sh.uniforms.showNeckSpots;
        sh.uniforms.showRearShade={value:rearShade?1:0};sh.uniforms.showRearLocator={value:rearLocator?1:0};
        sh.uniforms.rearA={value:rearA};sh.uniforms.rearB={value:rearB};
        m.userData.rearShade=sh.uniforms.showRearShade;m.userData.rearLocator=sh.uniforms.showRearLocator;
        sh.uniforms.rearWash={value:rearWash?1:0};sh.uniforms.rawDebug={value:rawDebug};
        sh.uniforms.measuredTone={value:measuredTone};sh.uniforms.showBackPlates={value:backPlates?1:0};m.userData.showBackPlates=sh.uniforms.showBackPlates;sh.uniforms.refLight={value:refLight};
        m.userData.rearWash=sh.uniforms.rearWash;m.userData.rawDebug=sh.uniforms.rawDebug;
        m.userData.weldedJoin=sh.uniforms.weldedJoin;
        sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 joinRest;varying vec3 vJoinRest;attribute vec2 neckPack;attribute vec3 joinTint; varying float vNeckTone; varying vec3 vJoinTint; varying float vJoinMix;').replace('#include <begin_vertex>','#include <begin_vertex>\nvNeckTone=neckPack.x;vJoinTint=joinTint;vJoinMix=neckPack.y;vJoinRest=joinRest;');
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float weldedJoin; uniform float neckHarmony; uniform float showNeckSpots; uniform float showRearShade; uniform float showRearLocator; uniform vec3 rearA; uniform vec3 rearB;uniform float rearWash;uniform float rawDebug;uniform float showBackPlates;uniform vec3 measuredTone;uniform vec3 refLight; varying float vNeckTone; varying vec3 vJoinTint; varying float vJoinMix;varying vec3 vJoinRest;'+plateGLSL+lightingGLSL).replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.95,1.23,.73)+vec3(.018,.019,.002),vNeckTone*.72*(1.0-weldedJoin));\ndiffuseColor.rgb=mix(diffuseColor.rgb,vJoinTint,vJoinMix*weldedJoin*.94);\ndiffuseColor.rgb*=mix(1.0,neckScales(vJoinRest,normalize(vec3(vJoinRest.x,.055,vJoinRest.z+.025))),weldedJoin*vJoinMix*.82);');
        sh.fragmentShader=sh.fragmentShader.replace('#include <tonemapping_fragment>',`float hDist=vJoinRest.y-${yCut.toFixed(3)}+.22*vJoinRest.z-.5*max(0.,abs(vJoinRest.x)-.18);
          float harmonizeDonor=(1.0-smoothstep(.013,.126,hDist))*(1.0-smoothstep(.175,.275,vJoinRest.z));
          gl_FragColor.rgb=neckPalette(gl_FragColor.rgb,harmonizeDonor*neckHarmony);
          gl_FragColor.rgb*=1.0-showNeckSpots*neckSpotZones(vJoinRest);
          gl_FragColor.rgb*=1.0-showRearShade*rearNeckZone(vJoinRest,rearA,rearB);
          vec3 preCalib = gl_FragColor.rgb;
          if(rearWash>.5)gl_FragColor.rgb=rearSkinMatch(gl_FragColor.rgb,vJoinRest,true,measuredTone,refLight);
          vec2 dorsalBaked=stockRourkePlate(vJoinRest);
          gl_FragColor.rgb*=mix(1.0,dorsalBaked.y,showBackPlates*neckDorsalPlateMask(vJoinRest)*1.0);
          #include <tonemapping_fragment>`);
          sh.fragmentShader=sh.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\nif(rawDebug>0.5)gl_FragColor.rgb=clamp(preCalib*2.5,0.0,1.0);if(showRearLocator>0.5)gl_FragColor.rgb=neckLocator(vJoinRest);');
          sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>', T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - .91*vJoinMix*weldedJoin);')+'\nnormal=scuteRelief(-vViewPosition,normal,stockRourkePlate(vJoinRest).x*neckDorsalPlateMask(vJoinRest)*showBackPlates*1.0,faceDirection);');

      };
      m.customProgramCacheKey=()=>'donorRourkeHeadNeckTone';
    }
    const msh=new T.Mesh(geom,m);msh.frustumCulled=false;msh.castShadow=true;msh.receiveShadow=true;node.add(msh);
    data.push({geom,ptr,m});
 }
 if(data.length!==2)throw Error('Missing donor jaw/skin materials');
 const oldMarks=headBone.children.filter(o=>o.name.startsWith('Rourke:')).map(o=>[o,o.visible]);
 const cuts=[rig.skin.material,rig.skin.customDepthMaterial,rig.skin.customDistanceMaterial].filter(Boolean);
 const oldIndex=oldG.index, materialState=cuts.map(m=>[m,m.onBeforeCompile,m.customProgramCacheKey]);
 for(const [m,original,key] of materialState){
   const prior=key.call(m); m.onBeforeCompile=(s,r)=>{original?.call(m,s,r);
     s.uniforms.showDonorCut={value:0};m.userData.donorCut=s.uniforms.showDonorCut;
     if(m===rig.skin.material){
       s.uniforms.neckStockDetail={value:smoothing?1:0};
       s.uniforms.neckHarmony={value:harmonize?1:0};m.userData.neckHarmony=s.uniforms.neckHarmony;s.uniforms.showNeckSpots={value:localShade?1:0};m.userData.showNeckSpots=s.uniforms.showNeckSpots;
       s.uniforms.showRearShade={value:rearShade?1:0};s.uniforms.showRearLocator={value:rearLocator?1:0};
       s.uniforms.rearA={value:rearA};s.uniforms.rearB={value:rearB};
       m.userData.rearShade=s.uniforms.showRearShade;m.userData.rearLocator=s.uniforms.showRearLocator;
        s.uniforms.rearWash={value:rearWash?1:0};s.uniforms.rawDebug={value:rawDebug};
        s.uniforms.measuredTone={value:measuredTone};s.uniforms.showBackPlates={value:backPlates?1:0};m.userData.showBackPlates=s.uniforms.showBackPlates;s.uniforms.refLight={value:refLight};
        m.userData.rearWash=s.uniforms.rearWash;m.userData.rawDebug=s.uniforms.rawDebug;m.userData.neckStockDetail=s.uniforms.neckStockDetail;
       s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vStockNeckRest;varying vec3 vStockNeckN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvStockNeckRest=position;vStockNeckN=normal;');
       s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float neckStockDetail;uniform float neckHarmony;uniform float showNeckSpots;uniform float showRearShade;uniform float showRearLocator;uniform vec3 rearA;uniform vec3 rearB;uniform float rearWash;uniform float rawDebug;uniform float showBackPlates;uniform vec3 measuredTone;uniform vec3 refLight;varying vec3 vStockNeckRest;varying vec3 vStockNeckN;'+plateGLSL+lightingGLSL).replace('#include <color_fragment>',`#include <color_fragment>\nfloat neckLayer=(1.0-smoothstep(0.0,.070,abs(vStockNeckRest.y-${yCut.toFixed(3)}+.22*vStockNeckRest.z-.5*max(0.,abs(vStockNeckRest.x)-.18))))*(1.0-smoothstep(.20,.27,abs(vStockNeckRest.x)))*(1.0-smoothstep(.18,.27,vStockNeckRest.z));\ndiffuseColor.rgb*=mix(1.0,neckScales(vStockNeckRest,normalize(vStockNeckN)),neckStockDetail*neckLayer*.82);`);
       s.fragmentShader=s.fragmentShader.replace('#include <tonemapping_fragment>',`float hDistBody=abs(vStockNeckRest.y-${yCut.toFixed(3)}+.22*vStockNeckRest.z-.5*max(0.,abs(vStockNeckRest.x)-.18));
          float harmonizeBody=(1.0-smoothstep(.016,.151,hDistBody))*(1.0-smoothstep(.175,.275,vStockNeckRest.z))*(1.0-smoothstep(.245,.345,abs(vStockNeckRest.x)));
          gl_FragColor.rgb=neckPalette(gl_FragColor.rgb,harmonizeBody*neckHarmony);
          gl_FragColor.rgb*=1.0-showNeckSpots*neckSpotZones(vStockNeckRest);
          gl_FragColor.rgb*=1.0-showRearShade*rearNeckZone(vStockNeckRest,rearA,rearB);
          vec3 preCalib = gl_FragColor.rgb;
          if(rearWash>.5)gl_FragColor.rgb=rearSkinMatch(gl_FragColor.rgb,vStockNeckRest,false,measuredTone,refLight);
          vec2 dorsalBaked=stockRourkePlate(vStockNeckRest);
          gl_FragColor.rgb*=mix(1.0,dorsalBaked.y,showBackPlates*neckDorsalPlateMask(vStockNeckRest)*.45);
          #include <tonemapping_fragment>`);
          s.fragmentShader=s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\nif(rawDebug>0.5)gl_FragColor.rgb=clamp(preCalib*2.5,0.0,1.0);if(showRearLocator>0.5)gl_FragColor.rgb=neckLocator(vStockNeckRest);');
          s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=scuteRelief(-vViewPosition,normal,stockRourkePlate(vStockNeckRest).x*neckDorsalPlateMask(vStockNeckRest)*showBackPlates*.45,faceDirection);');
     }
     s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vDonorCut;').replace('#include <begin_vertex>',`#include <begin_vertex>\nvDonorCut=position.y-${yCut.toFixed(3)}+.22*position.z-.5*max(0.,abs(position.x)-.18);`);
     s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float showDonorCut; varying float vDonorCut;').replace('void main() {','void main() {\nif(showDonorCut>0.5 && vDonorCut>0.001) discard;');
     s.uniforms.showDonorCut.value=node.visible?1:0;
   };
   m.customProgramCacheKey=()=>prior+'-headGraftCut';
   m.needsUpdate=true;
 }
 const sampled=(list,i)=>ray(-Math.PI+i*2*Math.PI/N,list);
 const donorRing=Array.from({length:N},(_,i)=>sampled(donorCut,i)?.q.clone()||ring[i].q.clone());
 const donorUpper=Array.from({length:N},(_,i)=>sampled(donorAbove,i)?.q.clone()||donorRing[i].clone().add(V(0,.043,0)));
 function dorsalPlates(use){
   backPlates=use;
   for(const mat of [rig.skin.material,...data.map(v=>v.m)])if(mat.userData.showBackPlates)mat.userData.showBackPlates.value=use?1:0;
 }
 function rearTone(use,raw=false,calib=null){
   rearWash=use;rawDebug=raw?1:0;
   if(calib){measuredTone.fromArray(calib.tone);refLight.set(calib.headY,calib.bodyY,0);}
   for(const mat of [rig.skin.material,...data.map(v=>v.m)]){
     if(mat.userData.rearWash)mat.userData.rearWash.value=use?1:0;
     if(mat.userData.rawDebug)mat.userData.rawDebug.value=rawDebug;
   }
 }
 function rearMode(use,debug=false,anchors=null){
   rearShade=use;rearLocator=debug;
   if(anchors){rearA.fromArray(anchors[0]);rearB.fromArray(anchors[1]);}
   for(const mat of [rig.skin.material,...data.map(v=>v.m)]){
     if(mat.userData.rearShade)mat.userData.rearShade.value=use?1:0;
     if(mat.userData.rearLocator)mat.userData.rearLocator.value=debug?1:0;
   }
 }
 function useSpots(use){localShade=use;for(const mat of [rig.skin.material,...data.map(v=>v.m)])if(mat.userData.showNeckSpots)mat.userData.showNeckSpots.value=use?1:0;}
 function useColour(use){harmonize=use;for(const mat of [rig.skin.material,...data.map(v=>v.m)])if(mat.userData.neckHarmony)mat.userData.neckHarmony.value=use?1:0;}
 function useJoin(use){smoothing=use;if(rig.skin.material.userData.neckStockDetail)rig.skin.material.userData.neckStockDetail.value=use?1:0;for(const {m} of data)if(m.userData.weldedJoin)m.userData.weldedJoin.value=use?1:0;}
 const ringInfluence=data.map(({ptr})=>ptr.map(d=>{const seam=1-smooth(evalCut(d.q)/.086);return evalCut(d.q)<joinWidth(d.q)?{seam,ref:ref(d.q),h:Math.max(0,evalCut(d.q)),width:joinWidth(d.q),fade:1-smooth((d.q.z-.18)/.09)}:null}));
 const dynamic=data.map(({ptr},k)=>ptr.flatMap((d,j)=>d.w>.001||ringInfluence[k][j]?[j]:[]));
 function setMode(use){
   node.visible=use;
   for(const [o,v] of oldMarks)o.visible=!use&&v;
   for(const m of cuts)if(m.userData.donorCut)m.userData.donorCut.value=use?1:0;
 }
 let colourJoin=null;
 function tone(){
   const g=rig.skin.geometry, c=g.attributes.color;
   if(!colourJoin){
     colourJoin=c.clone();
     for(let i=0;i<colourJoin.count;i++){
       const p=V().fromBufferAttribute(g.attributes.position,i),edge=evalCut(p);
       if(edge>.001||edge<-.145)continue;
       const k=smooth((edge+.145)/.145)*(1-smooth((Math.abs(p.x)-.18)/.14));
       const r=c.getX(i),g0=c.getY(i),b=c.getZ(i),v=r*.26+g0*.57+b*.17;
       // Gray-olive desaturation preserves scute luminance but grades the stock green into the donor neck.
       colourJoin.setXYZ(i,r+(v*1.085-r)*k*.74,g0+(v*.99-g0)*k*.74,b+(v*.79-b)*k*.74);
     }
   }
   g.setAttribute('color',colourJoin);
 }
 function update(){
    rig.root.updateMatrixWorld(true);
    const rigInv=new T.Matrix4().copy(rig.root.matrixWorld).invert();
    const headMatrix=rigInv.clone().multiply(headBone.matrixWorld);
    node.matrix.copy(headMatrix);node.matrixWorldNeedsUpdate=true;
    const toHead=new T.Matrix4().copy(headMatrix).invert();
    const normalsToHead=new T.Matrix3().getNormalMatrix(toHead);
    const seam=ring.map(r=>rig.skinPoint(rig.skin,r.a,V()).lerp(rig.skinPoint(rig.skin,r.b,V()),r.t));
    const lowerNow=smoothing?under.map(r=>rig.skinPoint(rig.skin,r.a,V()).lerp(rig.skinPoint(rig.skin,r.b,V()),r.t)):null;
    const norms=smoothing?ring.map((r,i)=>{
      const around=seam[(i+1)%N].clone().sub(seam[(i+N-1)%N]);
      const up=seam[i].clone().sub(lowerNow[i]);
      const n=up.clone().cross(around).normalize(),out=V(seam[i].x,0,seam[i].z-centerZ);
      if(n.dot(out)<0)n.negate(); return n;
    }):null;
    const donorNow=smoothing?donorRing.map(p=>p.clone().sub(stockHead).applyMatrix4(headMatrix)):null;
    const donorHigh=smoothing?donorUpper.map(p=>p.clone().sub(stockHead).applyMatrix4(headMatrix)):null;
    const ca=rig.skin.geometry.attributes.color;
    const pigment=smoothing?ring.map(r=>V().fromBufferAttribute(ca,r.a).lerp(V().fromBufferAttribute(ca,r.b),r.t)):null;
    const jaw=rig.castMouth?.lower?.rotation.x||0, jawQ=new T.Quaternion().setFromAxisAngle(V(1,0,0),jaw*.86);
    for(let k=0;k<data.length;k++){
      const {geom,ptr}=data[k], influence=ringInfluence[k], pp=geom.attributes.position, nn=geom.attributes.normal;
      const p=V(), normal=V(), q=V(), delta=V(), n=V(), joinColor=geom.attributes.joinTint;
      for(const j of dynamic[k]){
        const d=ptr[j];p.copy(d.p);normal.copy(d.n);
        if(d.w>.001&&Math.abs(jaw)>.001){p.lerp(q.copy(d.p).sub(jawRest).applyQuaternion(jawQ).add(jawRest),d.w);normal.lerp(q.copy(d.n).applyQuaternion(jawQ),d.w);}
        p.set(p.x*sx,p.y*sy+dy,p.z*sz+dz);p.sub(stockHead).applyMatrix4(headMatrix);
        if(smoothing&&influence[j]){
          const {ref:[a,b,f],h,width,fade}=influence[j];
          const t=clamp(h/width),tm=t*t,tc=t*t*t;
          const h0=2*tc-3*tm+1,h1=tc-2*tm+t;
          const A=seam[a].clone().lerp(seam[b],f), B=lowerNow[a].clone().lerp(lowerNow[b],f);
          const C=donorNow[a].clone().lerp(donorNow[b],f),D=donorHigh[a].clone().lerp(donorHigh[b],f);
          const vel=A.clone().sub(B).divideScalar(.035).sub(D.sub(C).divideScalar(.043));
          if(vel.length()>1.05)vel.setLength(1.05);
          delta.copy(A).sub(C).multiplyScalar(h0).addScaledVector(vel,width*h1);
          p.addScaledVector(delta,fade);
          // At the trimmed edge use exactly the moving stock boundary.
          if(h<.008&&fade>.86)p.lerp(A.clone().addScaledVector(A.clone().sub(B),h/.035), (1-smooth(h/.008))*.985);
          if(joinColor){q.copy(pigment[a]).lerp(pigment[b],f);joinColor.setXYZ(j,q.x,q.y,q.z);}
        }
        if(!smoothing&&influence[j]){
          const {seam:w,ref:[a,b,f]}=influence[j];
          q.copy(seam[a]).lerp(seam[b],f);
          // Blend only the donor collar, matched to the stock boundary in the currently animated pose.
          // Along/above the base, retain its vertical direction and fade out the adjustment.
          const d0=ring[a].q.clone().lerp(ring[b].q,f), height=Math.max(0,evalCut(d.q));
          const outward=V(d.q.x,0,d.q.z-centerZ).normalize();
          q.addScaledVector(outward,-.002).y+=height*.93;
          p.lerp(q,w);
        }
        normal.set(normal.x/sx,normal.y/sy,normal.z/sz).normalize();
        if(smoothing&&influence[j]){
          const {ref:[a,b,f],h,width,fade}=influence[j];
          n.copy(norms[a]).lerp(norms[b],f).normalize();
          normal.lerp(n.applyMatrix3(normalsToHead).normalize(), .98*fade*(1-smooth(h/(width*.81)))).normalize();
        }
        p.applyMatrix4(toHead);pp.setXYZ(j,p.x,p.y,p.z);nn.setXYZ(j,normal.x,normal.y,normal.z);
      }
      pp.needsUpdate=true;nn.needsUpdate=true;if(joinColor&&smoothing)joinColor.needsUpdate=true;
    }
 }
 function dispose(){
   setMode(false);node.parent?.remove(node);
   for(const {geom,m} of data){geom.dispose();m.dispose();}
   for(const [m,before,key] of materialState){
     m.onBeforeCompile=before;m.customProgramCacheKey=key;
     for(const prop of ['donorCut','neckStockDetail','neckHarmony','showNeckSpots','rearWash','rawDebug','showBackPlates'])delete m.userData[prop];
     m.needsUpdate=true;
   }
 }
 return {setMode,useJoin,useColour,dorsalPlates,rearTone,tone,update,dispose,
   triangles:data.reduce((n,v)=>n+v.geom.index.count/3,0),dynamicVertices:dynamic.reduce((n,v)=>n+v.length,0),head:node};
};

const matchCrocBody=function(rig,donor){
 const T=THREE;
 const clip=x=>Math.min(1,Math.max(0,x)),smooth=x=>{x=clip(x);return x*x*(3-2*x)};
 const Y=(r,g,b)=>.2126*r+.7152*g+.0722*b;
 const median=v=>{v.sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])*.5;};
 const read=x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4);
 const donorTone=[[],[],[]];let source;
 donor.scene.traverse(o=>{if(o.isSkinnedMesh&&o.material.map&&!source)source=o;});
 const a=source.geometry.attributes, tex=source.material.map, img=tex.image, canvas=document.createElement('canvas');
 canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
 const pix=ctx.getImageData(0,0,canvas.width,canvas.height).data;
 for(let i=0;i<a.position.count;i++){
   const x=a.position.getX(i),y=a.position.getY(i),z=a.position.getZ(i);
   if(Math.abs(x)<.042||Math.abs(x)>.155||y<1.79||y>1.97||z<.12||z>.54)continue; // sides of the outer head, exclude belly and mouth interior
   const px=Math.floor(clip(a.uv.getX(i))*(canvas.width-1)),py=Math.floor(clip(tex.flipY?1-a.uv.getY(i):a.uv.getY(i))*(canvas.height-1)),j=(py*canvas.width+px)*4;
   const s=[pix[j],pix[j+1],pix[j+2]].map(v=>v/255);
   if(s[0]>s[1]*1.19||s[1]<.18||s[1]>.75||s[2]+.06>s[0])continue;
   const v=s.map(read),l=Y(...v);
   for(let k=0;k<3;k++)donorTone[k].push(v[k]/l);
 }
 const target=donorTone.map(median);if(!target.every(Number.isFinite))throw Error('head colour samples unavailable');
 // Let the vertex luminance carry the scales, mottling and muscles; only move the chroma toward the approved head.
 function grade(r,g,b,k,bias=0){
   const l=Y(r,g,b);
   return [r+(l*(target[0]+bias)-r)*k,g+(l*target[1]-g)*k,b+(l*(target[2]-bias*.46)-b)*k].map(clip);
 }
 const skins=new WeakMap(), aux=new WeakMap();let stats={samples:donorTone[0].length,target,bodyVertices:0,tailVertices:0};
 const body=rig.skin.geometry;const root=rig.root;
 function painted(original,p){
   if(skins.has(original))return skins.get(original);
   const out=original.clone();let n=0;
   for(let i=0;i<out.count;i++){
     let x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
     if(y<=1.125||y>1.86)continue; // hard protection for the roll-top pants and the graft itself
     const mask=smooth((y-1.125)/.09),under=smooth((z-.084)/.095)*(1-smooth((x-.145)/.115));
     const shoulder=smooth((x-.13)/.27)*smooth((y-1.27)/.16), neck=smooth((y-1.58)/.18)*(1-smooth((x-.155)/.16));
     const k=mask*Math.min(.89, .81-.39*under+.095*shoulder+.075*neck);
     if(k<.001)continue;
     out.setXYZ(i,...grade(original.getX(i),original.getY(i),original.getZ(i),k,.063*under));
     n++;
   }
   stats.bodyVertices=n;skins.set(original,out);return out;
 }
 const tags=[];
 root.traverse(o=>{if(o.isMesh&&(o.name==='Rourke: tail scales'||o.name==='Bare hand'))tags.push(o);});
 function apply(make){
   const a=body.attributes.color;
   if(make){const b=painted(a,body.attributes.position);body.setAttribute('color',b);}
   for(const o of tags){
     const g=o.geometry;if(!g?.attributes?.color)continue;
     let pair=aux.get(g);
     if(!pair){
       const original=g.attributes.color,out=original.clone(),tail=o.name==='Rourke: tail scales';
       for(let i=0;i<out.count;i++){
         const r=original.getX(i),g=original.getY(i),b=original.getZ(i);
         // Hand wraps and claw highlights stay neutral.
         const k=tail?.86:.76*smooth(((g-b)-.03)/.084)*(1-smooth((Y(r,g,b)-.28)/.23));
         if(k>.001)out.setXYZ(i,...grade(r,g,b,k));
       }
       if(tail)stats.tailVertices=out.count;pair={original,out};aux.set(g,pair);
     }
     g.setAttribute('color',make?pair.out:pair.original);
   }
 }
 return {apply,stats};
};

 
 const URL='./assets/characters/rourke/rourke-combat.glb?v=20261204SCUTES22214';
 // Matched on the approved rear-neck preview. This keeps the exact approved Docks appearance in the app.
 const PALETTE=Object.freeze({"tone":[0.07686274509803921,0.06274509803921569,0.03764705882352941],"headY":0.09652329411764705,"bodyY":0.06393443137254902});
 let cached=null, pending=null;
 // Reduced city graphics should carry through the Docks handoff. Keep the
 // built-in animated Rourke rather than starting the optional donor fetch
 // and per-frame skin graft on a device already using the reduced tier.
 function reducedGraphics(){
   const search=window.location?.search||'';
   if (/[?&]gfx=high(?:&|$)/.test(search)) return false;
   const memory=window.navigator?.deviceMemory;
   return /[?&]gfx=low(?:&|$)/.test(search) || (Number.isFinite(memory) && memory>0 && memory<4);
 }
 function prepare(){
   if(reducedGraphics())return Promise.resolve(null);
   if(cached)return Promise.resolve(cached);
   if(!pending&&window.THREE?.GLTFLoader){
     pending=new THREE.GLTFLoader().loadAsync(URL).then(doc=>(cached=doc)).catch(()=>null).finally(()=>{pending=null;});
   }
   return pending||Promise.resolve(null);
 }
 function attach(view,doc){
   const rig=Object.values(view?.coaches||{}).find(c=>c?.character==='rourke'||c?.root?.name==='Story character rourke');
   if(!doc||!rig||view.rourkeCombatVisual)return false;
   let look,graft,balance;
   try {
     look=graftRourkeLook(rig,doc);graft=graftRourkeHead(rig,doc);balance=matchCrocBody(rig,doc);
     look.set(true);graft.setMode(true);graft.tone();balance.apply(true);graft.useJoin(true);graft.useColour(true);
     graft.rearTone(true,false,PALETTE);graft.dorsalPlates(true);graft.update();
   } catch(error){
     graft?.dispose();look?.set(false);balance?.apply(false);console.warn('Rourke combat art fallback',error);return false;
   }
   const oldUpdate=view.update, oldDispose=view.dispose;
   let lastTick=-1,detached=false;
   function release(){
     if(detached)return;detached=true;
     view.update=oldUpdate;view.dispose=oldDispose;
     graft.dispose();look.set(false);balance.apply(false);view.rourkeCombatVisual=null;
     // three 2048 px pictures (48 MB decoded) are not kept on a phone for a bout that may never come again
     if(window.GpuOnly?.small()&&doc===cached){cached=null;doc.scene.traverse(o=>{for(const v of Object.values(o.material||{}))if(v?.isTexture){v.dispose();v.image?.close?.();}});}
   }
   view.rourkeCombatVisual={mode:'hybrid-scutes',head:graft.head,triangles:graft.triangles,verticesUpdated:graft.dynamicVertices,detach:release};
   view.update=function(...args){
     const result=oldUpdate.apply(this,args);
     if(!detached&&this.tick!==lastTick){lastTick=this.tick;
       try{graft.setMode(true);graft.update();}catch(error){release();console.warn('Rourke combat pose fallback',error);}
     }
     return result;
   };
   view.dispose=function(...args){release();return oldDispose.apply(this,args);};
   return true;
 }
 window.RourkeCombatVisual=Object.freeze({prepare,attach});
})();
