/* Original continuous-surface lion coach. Three.js r128, metres, +Z forward.
 * Authored kinematics, not a rigid-body simulation or motion-capture dataset.
 */
(function () {
  'use strict';
  const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
  const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x));
  const smooth = x => { x=clamp(x); return clamp(x*x*x*(x*(x*6-15)+10)); };
  const lerp = (a,b,t) => a+(b-a)*t;
  // A padded boxing arm cannot fold until wrist and shoulder coincide.
  // Keep at least a 30-degree internal elbow angle (150-degree flexion).
  const foldedArmReach=(upper,lower)=>Math.sqrt(upper*upper+lower*lower-2*upper*lower*Math.cos(Math.PI/6));
  const sequences = window.BOXING_ROUTINES?.sequences || {one_two:['jab','cross'],one_two_hook:['jab','cross','hook'],
    slip_cross:['slip','cross'],uppercut_flow:['uppercut','hook','cross']};
  let seed=48271;
  const random=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};

  function texture(kind) {
    const canvas=document.createElement('canvas'); canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d'); ctx.fillStyle='#999';ctx.fillRect(0,0,256,256);
    for(let i=0;i<12000;i++) {
      const n=Math.floor(100+random()*110);ctx.strokeStyle=`rgb(${n},${n},${n})`;
      const x=random()*256,y=random()*256;
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo(x+(kind==='fur'?random()*2:1),y+(kind==='fur'?4+random()*10:1));ctx.stroke();
    }
    const t=new THREE.CanvasTexture(canvas); t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.repeat.set(kind==='fur'?4:6,kind==='fur'?4:6);return t;
  }

  // Fine-scale, repeatable fiber/pores in material normals. Unlike enlarged
  // geometric decorations this remains attached to the actual character skin
  // through animation and responds to the arena lights.
  function detailMap(kind) {
    detailMap.cache=detailMap.cache||new Map();if(detailMap.cache.has(kind))return detailMap.cache.get(kind);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
    const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(512,512);
    let state=kind==='fur'?17323:89923;
    const rnd=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
    const field=new Float32Array(512*512);
    for(let y=0;y<512;y++)for(let x=0;x<512;x++){
      const i=y*512+x,coarse=Math.sin(x*.072+y*.041)*2.8+Math.sin(x*.14-y*.095)*1.4;
      field[i]=kind==='cloth'?128+7*Math.sin(x*Math.PI/2)+5*Math.sin(y*Math.PI/2)+coarse*.25+(rnd()-.5)*5:128+coarse+(rnd()-.5)*(kind==='fur'?26:18);
    }
    if(kind==='fur')for(let i=0;i<30000;i++){
      const x=Math.floor(rnd()*512),y=Math.floor(rnd()*512),length=3+Math.floor(rnd()*11);
      for(let j=0;j<length;j++){
       const xx=(x+Math.floor(j*.20))%512,yy=(y+j)%512,idx=yy*512+xx;
       field[idx]=Math.min(246,field[idx]+23*(1-j/length));
      }
    }
    for(let i=0;i<field.length;i++){
      const value=Math.max(0,Math.min(255,field[i]));pixels.data[i*4]=pixels.data[i*4+1]=pixels.data[i*4+2]=value;pixels.data[i*4+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    const t=new THREE.CanvasTexture(canvas);t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.repeat.set(kind==='fur'?6:kind==='cloth'?8:4,kind==='fur'?6:kind==='cloth'?8:4);
    t.anisotropy=4;detailMap.cache.set(kind,t);return t;
  }
  // Data textures stay linear. Reuse maps across cached boxers and their gear.
  function roughnessMap(kind) {
    roughnessMap.cache=roughnessMap.cache||new Map();if(roughnessMap.cache.has(kind))return roughnessMap.cache.get(kind);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(128,128);
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const v=Math.round(224+12*Math.sin(x*.147+y*.049)*Math.sin(y*.196-x*.049)+(kind==='cloth'?5*Math.sin(x*Math.PI/2)*Math.sin(y*Math.PI/2):3*Math.sin(x*1.717+y*2.271))),i=(y*128+x)*4;
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);const map=new THREE.CanvasTexture(canvas);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(4,4);map.anisotropy=4;roughnessMap.cache.set(kind,map);return map;
  }
  function meshFrom(data,refine=false) {
    let armBlend=data.armBlend;
    if(refine&&data.normal) {
      // Phong subdivision projects edge midpoints onto the two endpoint tangent
      // planes. Smooth silhouettes without subdividing a faceted linear surface.
      // Plain numbers and typed arrays: the vector-object form of the same sums held a phone for most of a second.
      const src=data.position,nor=data.normal,ix=data.index,t3=ix.length,n0=src.length/3,room=n0+t3;
      const p=new Float64Array(room*3),n=new Float64Array(room*3),arm=armBlend?new Float64Array(room):null,out=new Uint32Array(t3*4);
      p.set(src);n.set(nor);if(arm)arm.set(armBlend);let used=n0,o=0;
      let bits=12;while((1<<bits)<t3*1.5)bits++;const mask=(1<<bits)-1,slot=new Int32Array(1<<bits),lo=new Int32Array(t3),hi=new Int32Array(t3); // edge -> midpoint
      const midpoint=(a,b)=>{
        const l=a<b?a:b,h=a<b?b:a;let k=(Math.imul(l,0x9E3779B1)^Math.imul(h,0x85EBCA6B))>>>(32-bits);
        for(;slot[k];k=(k+1)&mask){const e=slot[k]-n0-1;if(lo[e]===l&&hi[e]===h)return e+n0;}
        const id=used++,A=a*3,B=b*3,I=id*3;slot[k]=id+1;lo[id-n0]=l;hi[id-n0]=h;
        const ax=p[A],ay=p[A+1],az=p[A+2],bx=p[B],by=p[B+1],bz=p[B+2],nax=n[A],nay=n[A+1],naz=n[A+2],nbx=n[B],nby=n[B+1],nbz=n[B+2];
        const mx=(ax+bx)*.5,my=(ay+by)*.5,mz=(az+bz)*.5,da=-((mx-ax)*nax+(my-ay)*nay+(mz-az)*naz),db=-((mx-bx)*nbx+(my-by)*nby+(mz-bz)*nbz);
        p[I]=mx+((mx+nax*da+(mx+nbx*db))*.5-mx)*.75;p[I+1]=my+((my+nay*da+(my+nby*db))*.5-my)*.75;p[I+2]=mz+((mz+naz*da+(mz+nbz*db))*.5-mz)*.75;
        if(arm)arm[id]=(arm[a]+arm[b])*.5;
        const nx=nax+nbx,ny=nay+nby,nz=naz+nbz,s=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);n[I]=nx*s;n[I+1]=ny*s;n[I+2]=nz*s;return id;
      };
      for(let i=0;i<t3;i+=3){const a=ix[i],b=ix[i+1],c=ix[i+2],ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);out[o++]=a;out[o++]=ab;out[o++]=ca;out[o++]=ab;out[o++]=b;out[o++]=bc;out[o++]=ca;out[o++]=bc;out[o++]=c;out[o++]=ab;out[o++]=bc;out[o++]=ca;}
      if(arm)armBlend=arm.subarray(0,used);
      data={position:p.subarray(0,used*3),normal:n.subarray(0,used*3),index:new THREE.BufferAttribute(used>65536?out:Uint16Array.from(out),1)};
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(data.position,3));g.setIndex(data.index);
    if(armBlend)g.setAttribute('coachArmBlend',new THREE.Float32BufferAttribute(armBlend,1));
    if(data.normal)g.setAttribute('normal',new THREE.Float32BufferAttribute(data.normal,3));
    else g.computeVertexNormals();
    const uv=new Float32Array(data.position.length/3*2);
    for(let i=0,k=0;i<data.position.length;i+=3){uv[k++]=data.position[i]*2;uv[k++]=data.position[i+1]*2;}
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;
  }

  // Joined, smooth leather volumes. Build once per coach; no external assets or
  // engines. The small thumb is joined to the palm instead of a separate finger.
  const leatherSurface=(...a)=>{const steps=leatherSteps(...a);for(;;){const r=steps.next();if(r.done)return r.value;}};
  function* leatherSteps(volumes,lo,hi,step=.012) { // pauses between the layers of the grid (Slices.run)
    const field=typeof volumes==='function'?volumes:p=>{
      let d=10;
      for(const [c,r,power=2] of volumes){
        const length=power===2?Math.hypot((p.x-c[0])/r[0],(p.y-c[1])/r[1],(p.z-c[2])/r[2]):Math.pow(Math.pow(Math.abs((p.x-c[0])/r[0]),power)+Math.pow(Math.abs((p.y-c[1])/r[1]),power)+Math.pow(Math.abs((p.z-c[2])/r[2]),power),1/power);
        const b=(length-1)*Math.min(...r);
        const h=Math.max(.018-Math.abs(d-b),0)/.018;
        d=Math.min(d,b)-h*h*.018*.25;
      }return d;
    };
    const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
    const tetra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
    const counts=hi.map((n,i)=>Math.ceil((n-lo[i])/step)),q=V();
    const sy=counts[1]+1,sz=counts[2]+1,values=new Float64Array((counts[0]+1)*sy*sz),at=(x,y,z)=>{q.x=x;q.y=y;q.z=z;return field(q);};
    let row=0;for(let x=0;x<=counts[0];x++){for(let y=0;y<=counts[1];y++)for(let z=0;z<=counts[2];z++)values[row++]=at(lo[0]+x*step,lo[1]+y*step,lo[2]+z*step);yield;}
    const positions=[],normals=[],N=new Float64Array(3),E=new Float64Array(12),e=.0001;
    const normal=(x,y,z)=>{const nx=at(x+e,y,z)-at(x-e,y,z),ny=at(x,y+e,z)-at(x,y-e,z),nz=at(x,y,z+e)-at(x,y,z-e),s=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);N[0]=nx*s;N[1]=ny*s;N[2]=nz*s;};
    const triangle=(a,b,c)=>{ // corners of E, three numbers each
      const ax=E[a],ay=E[a+1],az=E[a+2],ux=E[b]-ax,uy=E[b+1]-ay,uz=E[b+2]-az,vx=E[c]-ax,vy=E[c+1]-ay,vz=E[c+2]-az,k=1/3;
      normal((ax+E[b]+E[c])*k,(ay+E[b+1]+E[c+1])*k,(az+E[b+2]+E[c+2])*k);
      if((uy*vz-uz*vy)*N[0]+(uz*vx-ux*vz)*N[1]+(ux*vy-uy*vx)*N[2]<0){const t=b;b=c;c=t;}
      for(let i=0;i<3;i++){const p=i===0?a:i===1?b:c;positions.push(E[p],E[p+1],E[p+2]);normal(E[p],E[p+1],E[p+2]);normals.push(N[0],N[1],N[2]);}
    };
    const ids=new Int32Array(8),inside=[0,0,0,0],outside=[0,0,0,0];
    for(let x=0;x<counts[0];x++){yield;for(let y=0;y<counts[1];y++)for(let z=0;z<counts[2];z++){
      let out=0;for(let i=0;i<8;i++){const c=corners[i];if(values[ids[i]=((x+c[0])*sy+y+c[1])*sz+z+c[2]]>=0)out++;}
      if(out===8||out===0)continue;
      const edge=(o,a,b)=>{const va=values[ids[a]],vb=values[ids[b]],t=va/(va-vb),A=corners[a],B=corners[b];for(let k=0;k<3;k++){const c=k===0?x:k===1?y:z,f=lo[k]+(c+A[k])*step,g=lo[k]+(c+B[k])*step;E[o+k]=f+(g-f)*t;}};
      for(const t of tetra){
        let n=0,m=0;for(let i=0;i<4;i++)if(values[ids[t[i]]]<0)inside[n++]=t[i];else outside[m++]=t[i];
        if(n===1){for(let i=0;i<3;i++)edge(i*3,inside[0],outside[i]);triangle(0,3,6);}
        else if(n===3){for(let i=0;i<3;i++)edge(i*3,outside[0],inside[i]);triangle(0,3,6);}
        else if(n===2){const [a,b]=inside,[c,d]=outside;edge(0,a,c);edge(3,a,d);edge(6,b,c);edge(9,b,d);triangle(0,3,6);triangle(3,9,6);}
      }
    }}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(positions.flatMap((v,i)=>i%3===2?[]:[v*3]),2));
    joinCorners(g);g.computeBoundingBox();return g;
  }
  // The extraction above writes three corners per triangle; every corner is shared by about six triangles and has the same
  // normal in all of them. Shared corners mean a sixth of the vertices to store, to skin and to upload. No visible change.
  function joinCorners(g) {
    const p=g.attributes.position.array,at=new Map(),first=[],index=[],id=v=>Math.round(v*1e6);
    for(let i=0;i<p.length;i+=9){
      const t=[0,3,6].map(k=>{const key=id(p[i+k])+','+id(p[i+k+1])+','+id(p[i+k+2]);let n=at.get(key);if(n===undefined){at.set(key,n=first.length);first.push((i+k)/3);}return n;});
      if(t[0]!==t[1]&&t[1]!==t[2]&&t[2]!==t[0])index.push(...t);
    }
    for(const name of Object.keys(g.attributes)){const a=g.attributes[name],s=a.itemSize,out=new Float32Array(first.length*s);first.forEach((v,i)=>{for(let k=0;k<s;k++)out[i*s+k]=a.array[v*s+k];});g.setAttribute(name,new THREE.BufferAttribute(out,s));}
    g.setIndex(index);return g;
  }

  // The rest skin of a species (0.12 M vertices) is worked out once per loaded model. Every further fighter of that species gets
  // its own positions, normals, colours and muscle streams, and shares the ones nothing writes to: 12 MB less per fighter, in
  // memory and on the graphics chip. What a story character changes on itself (SKIN_OWN) is copied for it.
  const REST=new WeakMap(),SKIN_SHARED=['uv','coachArmBlend','coachLinear','skinIndex','skinWeight','avatarAxilla','shoulderDelta','shoulderNormal'],
    SKIN_OWN=['avatarMuscle','avatarMuscleNormal','avatarDefinition','avatarDefinitionNormal','avatarMass'];
  const hookFit=.85; // GOTR-0032: share of a fitted hook's swing at which the glove meets the target
  class LionCoach {
    // A fighter is built in one go by `new`, or a slice at a time by Slices.run(LionCoach.grow(data,options)).
    constructor(data,options={}) {
      if(!options.later)for(const _ of this.assemble(data,options));
    }
    static *grow(data,options={}) {const coach=new LionCoach(data,{...options,later:true});yield* coach.assemble(data,options);return coach;}
    *assemble(data,options) {
      this.species=options.species||'lion';this.cast=options.cast||null;this.character=this.cast?.id||null; // GOTR-0078: story characters (adventure/story/story-cast.js) reshape and dress the same rig
      this.armHingeFrame='posterior-z';this.shoulderData=data.shoulderCorrectives?.armHingeFrame==='posterior-z'?(data.shoulderCorrectives.species?.[this.species]||null):null;this.nativeRabbit=this.species==='rabbit'&&Boolean(data.rabbitBody);
      this.root=new THREE.Group();this.root.name='Lion boxing coach';
      // GOTR-0051: the rig and its choreography have the lead side on local -x while facing +z, which is the body's
      // RIGHT. The fighter is mirrored across its own sagittal plane here, so the lead hand, shoulder and foot are
      // the anatomical left (orthodox). Root-space choreography is unchanged; see mirrorSafe() for rotations.
      this.root.scale.x=-1;
      if(data.rigVersion!==2||!data.body.armBlend)throw new Error('Lion rig/model version mismatch');
      this.bones=[];this.joints={};this.metrics={};this.gloveMeshes={};
      const joint=(name,parent,p)=>{
        const b=new THREE.Bone();b.name=name;b.position.copy(p);parent.add(b);
        this.bones.push(b);this.joints[name]=b;return b;
      };
      const hips=joint('hips',this.root,V(0,.99,0));
      const spine=joint('spine',hips,V(0,.14,0));
      const chest=joint('chest',spine,V(0,.23,0));
      const neck=joint('neck',chest,V(0,.36,0));
      joint('head',neck,V(0,.12,0));
      for(const s of [-1,1]) {
        const side=s===-1?'L':'R';
        const arm=joint('arm'+side,chest,V(s*.30,.26,0));
        const elbow=joint('elbow'+side,arm,V(s*.3538361203,0,0));
        joint('hand'+side,elbow,V(s*.3101612484,0,0));
        joint('scapula'+side,chest,V(s*.17,.17,-.06));
        const thigh=joint('thigh'+side,hips,V(s*.15,0,0));
        const knee=joint('knee'+side,thigh,V(s*.03,-.43,0));
        joint('foot'+side,knee,V(s*.01,-.44,0));
      }
      this.root.updateMatrixWorld(true);
      this.neckRest=this.joints.neck.position.clone();
      this.rest=this.bones.map(b=>b.getWorldPosition(V()));
      const endpoint={hips:V(0,1.13,0),spine:V(0,1.36,0),chest:V(0,1.69,0),
        neck:V(0,1.84,0),head:V(0,2.21,.04)};
      this.segments=this.bones.map((b,i)=>({a:this.rest[i],
        b:endpoint[b.name] || (b.children.find(c=>c.isBone)?.getWorldPosition(V())) || this.rest[i],i}));
      this.skeleton=new THREE.Skeleton(this.bones);
      this.dqReal=this.bones.map(()=>new THREE.Vector4(0,0,0,1));
      this.dqDual=this.bones.map(()=>new THREE.Vector4(0,0,0,0));
      const fur=detailMap('fur'), grain=detailMap('leather');
      const skin=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.94,
        bumpMap:fur,bumpScale:this.species==='rabbit'?.0043:.0035,skinning:true});
      const cloth=new THREE.MeshStandardMaterial({color:this.species==='rabbit'?0x134c55:0x152635,roughness:.72,roughnessMap:roughnessMap('cloth'),
        bumpMap:detailMap('cloth'),bumpScale:.00065,skinning:true,side:THREE.DoubleSide});
      yield* this.buildSkin(data,skin);yield;
      this.sculptHead();yield;
      if(this.cast?.sculptSteps)yield* this.cast.sculptSteps(this);else this.cast?.sculpt?.(this);
      yield;
      // A continuous saddle at the crotch with two separate, open leg hems.
      // The previous solid ellipsoid bridge stretched into a flap between legs.
      const field=LionCoach.shortsField||(LionCoach.shortsField=p=>{
          const hip=(Math.hypot(p.x/.260,(p.y-1.025)/.185,p.z/.194)-1)*.185;
          let d=hip;
          for(const side of [-1,1]){
            const t=clamp((1.02-p.y)/.29),x=side*(.150+(1.0-p.y)*.07),rx=lerp(.173,.155,t),rz=lerp(.185,.172,t);
            // Round the upper leg into the hip shell. A flat cap here exposed
            // a horizontal shelf beyond the waist; the rounded tip ends inside
            // the hip while the fabric below .90 retains its original profile.
            const leg=(Math.hypot((p.x-x)/rx,p.z/rz,Math.max(0,(p.y-.90)/.17))-1)*Math.min(rx,rz);
            const h=Math.max(.025-Math.abs(d-leg),0)/.025;d=Math.min(d,leg)-h*h*.025*.25;
          }
          return d;
        });
      if(!LionCoach.shortsGeometry){
        // avatar-joins: the fabric is extracted past both openings and cut exactly at the waist (1.085, under the
        // waistband) and the leg hems (.735). Capping the field there and dropping the flat caps left the cells that
        // straddle the corner: a saw-tooth hem and a jagged rim under the waistband (seen from below and at the waist).
        const HEM=.735,TOP=1.085;
        const source=(yield* leatherSteps(field,[-.34,HEM-.03,-.21],[.34,TOP+.03,.21],.014)).toNonIndexed(),p=source.attributes.position,n=source.attributes.normal,uv=source.attributes.uv,positions=[],normals=[],uvs=[];
        const at=i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),uv.getX(i),uv.getY(i)];
        // points within 0.1 mm of a cut sit on it (no slivers); a cut edge's new points lie exactly on the plane
        const snap=v=>{if(Math.abs(v[1]-HEM)<1e-4)v[1]=HEM;else if(Math.abs(v[1]-TOP)<1e-4)v[1]=TOP;return v;};
        const cut=(poly,plane,keep)=>{const out=[];for(let k=0;k<poly.length;k++){const a=poly[k],b=poly[(k+1)%poly.length],da=keep*(a[1]-plane),db=keep*(b[1]-plane);if(da>=0)out.push(a);if(da*db<0){const t=da/(da-db),v=a.map((x,j)=>x+(b[j]-x)*t);v[1]=plane;out.push(v);}}return out;};
        const area=(a,b,c)=>Math.hypot((b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
        for(let i=0;i<p.count;i+=3){
          let poly=[snap(at(i)),snap(at(i+1)),snap(at(i+2))];
          const clipped=!poly.every(v=>v[1]>=HEM&&v[1]<=TOP);if(clipped){poly=cut(cut(poly,HEM,1),TOP,-1);if(poly.length<3)continue;}
          for(let k=1;k+1<poly.length;k++){
            if(clipped&&area(poly[0],poly[k],poly[k+1])<1e-10)continue;
            for(const v of [poly[0],poly[k],poly[k+1]]){const l=Math.hypot(v[3],v[4],v[5])||1;positions.push(v[0],v[1],v[2]);normals.push(v[3]/l,v[4]/l,v[5]/l);uvs.push(v[6],v[7]);}
          }
        }
        LionCoach.shortsGeometry=new THREE.BufferGeometry();
        LionCoach.shortsGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        LionCoach.shortsGeometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
        LionCoach.shortsGeometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
        joinCorners(LionCoach.shortsGeometry);
      }
      yield;
      this.shorts=this.skinned(LionCoach.shortsGeometry.clone(),cloth,false);
      // Satin side piping on the outside front of each leg, seated 3 mm over the fabric and skinned like it. As a rigid
      // tube on the thigh bone it sank into the shorts whenever the hip moved off the thigh (a dashed, saw-toothed stripe).
      if(!LionCoach.pipingGeometry){
        const parts=[];
        for(const s of [-1,1]){
          const rows=[],dir=V(s*Math.cos(.5),0,Math.sin(.5));
          for(let y=1.05;y>=.738;y-=.012){
            const cx=s*(.150+(1.0-y)*.07);let lo=0,hi=.3;
            for(let k=0;k<24;k++){const mid=(lo+hi)/2;if(field(V(cx,y,0).addScaledVector(dir,mid))<0)lo=mid;else hi=mid;}
            rows.push([V(cx,y,0),hi]);
          }
          // a smooth run over the hip (never under the fabric): the moving mean of the depth, at least the surface
          const points=rows.map(([o,r],i)=>{let a=0,n=0;for(let k=Math.max(0,i-4);k<=Math.min(rows.length-1,i+4);k++){a+=rows[k][1];n++;}return o.clone().addScaledVector(dir,Math.max(r,a/n)+.003);});
          parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),48,.0045,8,false));
        }
        const merged=new THREE.BufferGeometry(),pos=[],nor=[],uvs=[];
        for(const g of parts){const n=g.toNonIndexed();pos.push(...n.attributes.position.array);nor.push(...n.attributes.normal.array);uvs.push(...n.attributes.uv.array);}
        merged.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));merged.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));merged.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
        LionCoach.pipingGeometry=merged;
      }
      this.shortsPiping=this.skinned(LionCoach.pipingGeometry.clone(),new THREE.MeshStandardMaterial({color:0xd8b56c,metalness:.38,roughness:.43,skinning:true}),false);this.shortsPiping.name='Satin side piping';
      this.gold=new THREE.MeshStandardMaterial({color:0xd8b56c,metalness:.38,roughness:.43});
      this.leather=new THREE.MeshStandardMaterial({color:this.species==='rabbit'?0x2758c1:0xad2529,roughness:.54,roughnessMap:roughnessMap('leather'),
        bumpMap:grain,bumpScale:.0011,metalness:0});
      this.black=new THREE.MeshStandardMaterial({color:0x131518,roughness:.64,bumpMap:grain,bumpScale:.0007,roughnessMap:roughnessMap('leather')});
      this.cream=new THREE.MeshStandardMaterial({color:0xc9b491,roughness:.9});
      const waistband=new THREE.Mesh(new THREE.CylinderGeometry(.244,.249,.061,64,1,true),this.gold);
      waistband.scale.z=.73;waistband.position.y=.098;hips.add(waistband);
      this.addLabel(hips,'SHADOW',V(0,.098,.184),.19,.043);
      // A closed mitt: rounded knuckle crown, tapered dorsum, curled finger
      // pocket and one continuous hooked thumb across the palm. No finger bars.
      const blend=(a,b,k=.010)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
      const ell=(p,c,r)=> (Math.hypot((p.x-c[0])/r[0],(p.y-c[1])/r[1],(p.z-c[2])/r[2])-1)*Math.min(...r);
      // Keep the padded striking crown on the forearm axis. Offsetting the
      // crown toward the dorsum made the visible mitt look cocked even though
      // the hand bone itself was mathematically straight.
      const profile=[[-.137,.091,.068,0],[-.103,.086,.073,0],[-.065,.070,.064,0],[-.025,.056,.052,0],[.040,.052,.047,.002]];
      const thumbPath=new THREE.CubicBezierCurve3(V(-.054,-.038,.024),V(-.102,-.073,.050),V(-.087,-.130,.074),V(-.036,-.147,.058)).getPoints(12);
      const gloveField=p=>{
        let rx,rz,cz;
        if(p.y<-.137){const q=(p.y+.137)/.067,arc=Math.sqrt(Math.max(.00001,1-q*q));rx=.091*arc;rz=.068*arc;cz=0;}
        else {
          let i=1;while(i<profile.length-1&&p.y>profile[i][0])i++;
          const a=profile[i-1],b=profile[i],t=clamp((p.y-a[0])/(b[0]-a[0]));
          const value=c=>{
            const slope=k=>{if(k===0||k===profile.length-1)return 0;const l=(profile[k][c]-profile[k-1][c])/(profile[k][0]-profile[k-1][0]),r=(profile[k+1][c]-profile[k][c])/(profile[k+1][0]-profile[k][0]);return l*r>0?2*l*r/(l+r):0;};
            const t2=t*t,t3=t2*t,h=b[0]-a[0];return (2*t3-3*t2+1)*a[c]+(t3-2*t2+t)*h*slope(i-1)+(-2*t3+3*t2)*b[c]+(t3-t2)*h*slope(i);
          };
          rx=value(1);rz=value(2);cz=value(3);
        }
        let d=(Math.hypot(p.x/rx,(p.z-cz)/rz)-1)*Math.min(rx,rz);
        d=Math.max(d,-.204-p.y,p.y-.040);
        d=blend(d,ell(p,[.007,-.139,.025],[.072,.037,.036]));
        // Recess the centre of the palm; the curled pocket remains distal.
        d=Math.max(d,-ell(p,[.019,-.070,.087],[.045,.033,.046]));
        for(let i=1;i<thumbPath.length;i++){
          const a=thumbPath[i-1],b=thumbPath[i],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
          const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy+(p.z-a.z)*dz)/(dx*dx+dy*dy+dz*dz));
          const r=lerp(.023,.018,(i-1+t)/12);
          d=blend(d,Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy,p.z-a.z-t*dz)-r,.009);
        }
        return d;
      };
      const gloveGeometry=LionCoach.gloveGeometry||(LionCoach.gloveGeometry=yield* leatherSteps(gloveField,[-.125,-.218,-.115],[.105,.05,.125],.0075));
      const colour=[];const gp=gloveGeometry.attributes.position;
      for(let i=0;i<gp.count;i++){
        const x=gp.getX(i),y=gp.getY(i),z=gp.getZ(i);
        const palm=smooth((z-.016)/.045),fold=Math.exp(-(((y+.129)/.008)**2))*smooth((z-.045)/.025)*smooth((x+.012)/.025);
        const shade=1-.48*palm-.08*fold;colour.push(shade,shade*(1-.08*palm),shade*(1-.12*palm));
      }
      gloveGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colour,3));
      const gloveMaterial=this.leather.clone();gloveMaterial.vertexColors=true;gloveMaterial.roughness=.54;
      const seamMaterial=new THREE.MeshStandardMaterial({color:0x6d171d,roughness:.65});
      const palmMaterial=new THREE.MeshStandardMaterial({color:0x381e20,roughness:.88});
      // Project every stitch onto the sculpt instead of floating seam tubes.
      const surface=(x,y,front=true)=>{
        let outside=front?.15:-.14,inside=outside;
        for(let z=outside;front?z>-.14:z<.15;z+=front?-.002:.002)if(gloveField(V(x,y,z))<=0){inside=z;break;}else outside=z;
        for(let k=0;k<12;k++){const mid=(outside+inside)/2;if(gloveField(V(x,y,mid))>0)outside=mid;else inside=mid;}
        return V(x,y,(inside+outside)/2+(front?.0007:-.0007));
      };
      for(const s of [-1,1]) {
        const side=s===-1?'L':'R',hand=this.joints['hand'+side];
        const glove=new THREE.Mesh(gloveGeometry.clone(),gloveMaterial);glove.name='Boxing glove';
        hand.add(glove);glove.castShadow=true;
        this.gloveMeshes[side]=glove;glove.userData.pressure=0;
        // A flattened oval cuff wraps the wrist; it is not a cylinder handle.
        // avatar-joins: the forearm skin is up to .061 m round at the cuff's elbow end in the punches; the old .058 x .050
        // oval let it come out through the strap front and back (a ragged fur rim on the black cuff). The elbow end now
        // opens to .066 x .062 (a cuff the forearm enters); the glove end keeps its .061 x .0525 oval round the glove.
        const cuffGeometry=new THREE.CylinderGeometry(.066,.061,.068,48,12,true),cuffP=cuffGeometry.attributes.position;
        for(let i=0,cuffN=cuffGeometry.attributes.normal;i<cuffP.count;i++){const f=lerp(.86,.94,(cuffP.getY(i)+.034)/.068);cuffP.setZ(i,cuffP.getZ(i)*f);const n=V(cuffN.getX(i),cuffN.getY(i),cuffN.getZ(i)/f).normalize();cuffN.setXYZ(i,n.x,n.y,n.z);}
        const cuff=new THREE.Mesh(cuffGeometry,this.black);cuff.name='Oval wrist strap';
        cuff.position.y=.013;hand.add(cuff);
        for(const y of [-.020,.046]){
          const top=y>0,points=[];for(let i=0;i<=64;i++){const a=i/64*Math.PI*2;points.push(V(Math.cos(a)*(top?.0675:.060),y,Math.sin(a)*(top?.0635:.052)));}
          this.curve(hand,points,this.leather,.0015).name='Cuff rolled binding';
        }
        const details=[];
        const seam=(name,xy,material=seamMaterial,r=.0010)=>{
          const part=this.curve(glove,xy.map(([x,y])=>surface(x,y)),material,r,xy.length>2?24:1);part.name=name;details.push(part);return part;
        };
        seam('Curled finger pocket seam',[[-.014,-.155],[.010,-.152],[.043,-.142],[.064,-.122],[.070,-.098]]);
        seam('Attached curved thumb seam',[[-.058,-.037],[-.083,-.064],[-.090,-.094],[-.075,-.125],[-.050,-.146]],seamMaterial,.0012);
        // Paired stitches follow the finger-pocket seam, never individual fingers.
        for(let i=0;i<14;i++){
          const t=i/13,x=lerp(-.008,.063,t),y=-.155+.030*t*t;
          seam('Pocket stitch',[[x-.001,y-.0018],[x+.001,y+.0018]],this.cream,.00045);
        }
        // One draw call for all stitches on a glove, including shadow passes.
        const stitches=details.filter(part=>part.name==='Pocket stitch'),stitchPosition=[],stitchNormal=[];
        for(const part of stitches){
          const g=part.geometry.toNonIndexed();stitchPosition.push(...g.attributes.position.array);stitchNormal.push(...g.attributes.normal.array);
          glove.remove(part);part.geometry.dispose();g.dispose();
        }
        for(let i=details.length-1;i>=0;i--)if(stitches.includes(details[i]))details.splice(i,1);
        const stitching=new THREE.BufferGeometry();stitching.setAttribute('position',new THREE.Float32BufferAttribute(stitchPosition,3));stitching.setAttribute('normal',new THREE.Float32BufferAttribute(stitchNormal,3));
        const stitchMesh=new THREE.Mesh(stitching,this.cream);stitchMesh.name='Pocket stitching';glove.add(stitchMesh);details.push(stitchMesh);
        for(const [x,y] of [[.016,-.071],[.031,-.074],[.045,-.080]]){
          const dot=new THREE.Mesh(new THREE.SphereGeometry(1,10,6),palmMaterial);dot.position.copy(surface(x,y));dot.scale.set(.0017,.0021,.0008);glove.add(dot);dot.name='Palm ventilation eyelet';
        }
        this.addLabel(hand,'SB',V(0,.013,-.0585),.041,.023).rotation.y=Math.PI;
        this.addLabel(hand,'SB',surface(0,-.096,false),.044,.026).rotation.y=Math.PI;
        // All surface details share the foam deformation and mirrored thumb frame.
        // Bake handedness into vertices and winding, so the wrist's local basis
        // remains a proper rotation on both sides (also in shadow passes).
        if(s===1)glove.traverse(part=>{
          part.position.x*=-1;if(!part.geometry)return;
          const g=part.geometry;g.scale(-1,1,1);
          if(g.index){const a=g.index.array;for(let i=0;i<a.length;i+=3){const v=a[i+1];a[i+1]=a[i+2];a[i+2]=v;}}
          else for(const attr of Object.values(g.attributes))for(let i=0;i<attr.count;i+=3)for(let k=0;k<attr.itemSize;k++){
            const a=(i+1)*attr.itemSize+k,b=(i+2)*attr.itemSize+k,v=attr.array[a];attr.array[a]=attr.array[b];attr.array[b]=v;
          }
          g.computeBoundingSphere();
        });
        glove.userData.deformParts=[glove,...details];
        for(const part of glove.userData.deformParts){part.userData.restPosition=new Float32Array(part.geometry.attributes.position.array);part.userData.restNormal=new Float32Array(part.geometry.attributes.normal.array);}
        yield;
        this.addBoot(this.joints['foot'+side]);
        yield;
      }
      if(this.cast?.face)this.cast.face(this);else if(this.species==='rabbit')this.addRabbitFace();else {this.addFace();this.addMane();}
      yield;
      this.fitFaceToSkull();
      // Adult athletic proportions: reduce skull/face size consistently with the
      // sculpted skin while retaining a broad lion mane around the neck.
      this.joints.head.children.forEach(part=>{part.position.multiplyScalar(.90);part.scale.multiplyScalar(.90);});
      const smileZ=this.cast?.mouthZ??(this.species==='rabbit'?.249:.284);
      this.celebrationSmile=this.curve(this.joints.head,[V(-.053,.039,smileZ-.013),V(-.027,.013,smileZ),V(0,.008,smileZ+.003),V(.027,.013,smileZ),V(.053,.039,smileZ-.013)],this.black,.0027);
      this.celebrationSmile.visible=false;
      const mouthZ=this.cast?.mouthZ!=null?this.cast.mouthZ+.011:this.species==='rabbit'?.255:.295;
      this.painMouth=this.curve(this.joints.head,[V(-.047,.018,mouthZ),V(-.020,.034,mouthZ+.005),V(.018,.030,mouthZ+.005),V(.043,.008,mouthZ)],this.black,.0033);
      this.painMouth.visible=false;
      this.damageMarks=[];
      for(const side of [-1,1]){
        const material=new THREE.MeshStandardMaterial({color:0x57334a,roughness:.96,transparent:true,opacity:0,depthWrite:false});
        // Place the bruise on the actual rest head surface, not a guessed
        // depth that can bury it underneath the muzzle.
        const positions=this.skin.geometry.attributes.position,inv=this.skeleton.boneInverses[this.bones.indexOf(this.joints.head)];let faceZ=-Infinity;
        for(let i=0;i<positions.count;i++){const p=V().fromBufferAttribute(positions,i).applyMatrix4(inv);if(Math.abs(p.x-side*.103)<.018&&Math.abs(p.y-.128)<.018)faceZ=Math.max(faceZ,p.z);}
        if(!Number.isFinite(faceZ))faceZ=this.species==='rabbit'?.156:.187;
        const mark=this.ellipsoid(this.joints.head,material,V(side*.103,.128,faceZ-.003),V(.039,.024,.008));mark.name='Contact-side bruising';mark.visible=false;this.damageMarks.push({side,mark});
      }
      this.facialRest=this.joints.head.children.filter(part=>part!==this.mane&&part!==this.celebrationSmile&&part!==this.painMouth&&part.position.z>.10).map(part=>({part,z:part.position.z,sy:part.scale.y,eye:part.userData.eye===true}));
      this.tail=new THREE.Group();hips.add(this.tail);
      if(this.species!=='rabbit')this.curve(this.tail,[V(0,-.02,-.16),V(.1,-.2,-.32),V(.16,-.45,-.40),V(.23,-.54,-.29)],
        new THREE.MeshStandardMaterial({color:0x9d713f,roughness:1}),.022);
      const tip=this.ellipsoid(this.tail,new THREE.MeshStandardMaterial({color:0x44301d,roughness:1}),V(.23,-.54,-.29),V(.04,.075,.04));
      tip.rotation.z=-.6;
      if(this.species==='rabbit'){this.tail.clear();this.ellipsoid(this.tail,this.cream,V(0,-.11,-.18),V(.085,.085,.08));}
      yield;
      if(this.cast?.finishSteps)yield* this.cast.finishSteps(this);else this.cast?.finish?.(this);if(!this.cast)window.StoryCast?.groom?.(this); // GOTR-0078: fur locks for the rabbit
      yield;
      window.AvatarSurface?.addFur(this);
      yield;
      const convertedMaterials=new Set();
      this.root.traverse(n=>{if(n.isMesh){
        if(n.material.color&&!convertedMaterials.has(n.material)) {
          n.material.color.convertSRGBToLinear();convertedMaterials.add(n.material);
        }
        n.castShadow=n!==this.bodyFur&&n!==this.mane;n.receiveShadow=n!==this.skin&&n!==this.bodyFur;
      }});
      window.LeanDraw?.shadows(this.root);
      this.update(0,'combo','one_two');
    }

    // CPU equivalent of the actual hybrid vertex/shadow shader, for pose QA.
    skinPoint(mesh,index,target=V()) {
      const g=mesh.geometry,ids=g.attributes.skinIndex,w=g.attributes.skinWeight;
      const p=V().fromBufferAttribute(g.attributes.position,index);window.AvatarAnatomy?.deform(p,this,index,g);window.AvatarSurface?.dent(p,this);p.applyMatrix4(mesh.bindMatrix);
      const q0=this.dqReal[ids.getX(index)],q=new THREE.Vector4(),d=new THREE.Vector4(),linear=V();
      q.set(0,0,0,0);d.set(0,0,0,0);
      for(let k=0;k<4;k++){
        const id=ids.array[index*4+k],weight=w.array[index*4+k],r=this.dqReal[id],dual=this.dqDual[id],sign=q0.dot(r)<0?-1:1;
        q.addScaledVector(r,weight*sign);d.addScaledVector(dual,weight*sign);
        const rotation=new THREE.Quaternion(r.x,r.y,r.z,r.w),translation=new THREE.Quaternion(dual.x,dual.y,dual.z,dual.w).multiply(rotation.clone().conjugate());
        linear.addScaledVector(p.clone().applyQuaternion(rotation).add(V(translation.x*2,translation.y*2,translation.z*2)),weight);
      }
      const length=q.length();q.divideScalar(length);d.divideScalar(length);d.addScaledVector(q,-q.dot(d));
      const rotation=new THREE.Quaternion(q.x,q.y,q.z,q.w),translation=new THREE.Quaternion(d.x,d.y,d.z,d.w).multiply(rotation.clone().conjugate());
      const influence=g.attributes.coachLinear.getX(index);
      target.copy(p).applyQuaternion(rotation).add(V(translation.x*2,translation.y*2,translation.z*2)).lerp(linear,influence);
      target.applyMatrix4(mesh.bindMatrixInverse);return window.AvatarSurface?.correct(target,this,index,g)||target;
    }

    *buildSkin(data,material) {
      const key=this.species+(this.nativeRabbit?'|own':'')+(this.shoulderData?'|shoulder':''),kept=REST.get(data)||REST.set(data,{}).get(data),rest=kept[key];
      if(rest){
        const g=new THREE.BufferGeometry();g.setAttribute('position',rest.position.clone());g.setIndex(rest.index);g.setAttribute('normal',rest.normal.clone());
        for(const k of SKIN_SHARED)if(rest.streams[k])g.setAttribute(k,rest.streams[k]);
        for(const k of SKIN_OWN)if(rest.streams[k])g.setAttribute(k,this.cast?rest.streams[k].clone():rest.streams[k]);
        this.definitionData=rest.definitionData;if(rest.shoulder){this.shoulderBuffers=rest.shoulder;this.shoulderUniforms={frame:{value:new THREE.Matrix4()},weight:{value:new THREE.Vector2()}};}
        this.skin=this.skinned(g,material,true);return;
      }
      const raw=meshFrom(this.nativeRabbit?data.rabbitBody:data.body,true);yield;
      const g=this.sculptBody(raw);yield;
      if(window.AvatarAnatomy?.definition?.enabled&&window.AvatarAnatomy.definition.prepare)yield* window.AvatarAnatomy.definition.prepare(g,this.species);
      const position=g.attributes.position.clone(),normal=g.attributes.normal.clone();
      this.skin=this.skinned(g,material,true);
      const streams={};for(const k of [...SKIN_SHARED,...SKIN_OWN])if(g.attributes[k])streams[k]=g.attributes[k];
      kept[this.species+(this.nativeRabbit?'|own':'')+(this.shoulderData?'|shoulder':'')]={position,normal,index:g.index,streams,definitionData:this.definitionData,shoulder:this.shoulderBuffers};
      if(this.cast)for(const k of SKIN_OWN)if(streams[k])g.setAttribute(k,streams[k].clone());
    }

    sculptBody(g) {
      // Small continuous anatomical contours in the existing rest surface, so
      // pectorals, abdomen, obliques and shoulder blades deform with the skin.
      const p=g.attributes.position;
      const bell=(v,c,r)=>Math.exp(-(((v-c)/r)**2));
      for(let i=0;i<p.count;i++) {
        let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        // GOTR-0127 #5/#7: the torso relief used to end at a hard border (|x| .30, y 1.12 / 1.70). The 7 % chest
        // widening jumped ~2 cm there, so the front and back axillary folds of the REST surface folded through
        // themselves (436 crossing triangle pairs: the crack and pin-holes along the deltoid-pectoral and back
        // armpit lines, worse with the arm raised, and the cracks in clothes painted on the skin). The relief now
        // fades out across the axilla (|x| .24-.36) and at its top and bottom: monotonic in x, no step anywhere.
        const torso=(1-smooth((Math.abs(x)-.24)/.12))*smooth((y-1.08)/.07)*(1-smooth((y-1.66)/.10));
        if(torso>0) {
          const edge=bell(x,0,.27)*torso,front=smooth((z-.04)/.09),back=smooth((-z-.04)/.08);
          const abs=(bell(x,.070,.045)+bell(x,-.070,.045))*(bell(y,1.22,.045)+bell(y,1.32,.045)+bell(y,1.41,.042));
          const pec=(bell(x,.14,.095)+bell(x,-.14,.095))*bell(y,1.54,.075);
          const blades=(bell(x,.15,.07)+bell(x,-.15,.07))*bell(y,1.53,.12);
          const serratus=bell(Math.abs(x),.225,.038)*(bell(y,1.37,.022)+bell(y,1.435,.022)+bell(y,1.495,.020));
          z+=front*(.020*abs+.032*pec+.009*serratus-.008*bell(x,0,.018)*bell(y,1.40,.25))*edge;
          z-=back*(.028*blades+.012*bell(Math.abs(x),.22,.055)*bell(y,1.42,.13)-.010*bell(x,0,.025)*bell(y,1.45,.24))*edge;
          x+=Math.sign(x)*.008*bell(Math.abs(x),.19,.06)*bell(y,1.28,.15)*torso;
          x*=1+(.070*bell(y,1.56,.14)-.035*bell(y,1.22,.12))*torso;
        }
        // Rounded quadriceps and calf bellies, tapered at the knee and ankle.
        if(y<.95&&y>.20&&Math.abs(x)>.08&&Math.abs(x)<.32) {
          const quad=.012*bell(y,.78,.13)+.006*bell(y,.68,.055)*bell(Math.abs(x),.15,.04);
          z+=quad*smooth((z+.015)/.08);
          z-=.010*bell(y,.40,.10)*smooth((-z+.005)/.06);
        }
        if(Math.abs(x)>.33&&y>1.20&&y<1.80) {
          // A hard x>.33 branch used to introduce a 10–16 mm step in
          // adjoining vertices. Raised arms turned that step into a folded
          // strip at the rear deltoid. Ease the connected contour in/out.
          const armContour=smooth((Math.abs(x)-.33)/.10)*
            smooth((y-1.20)/.10)*(1-smooth((y-1.70)/.10));
          z+=armContour*(.024*bell(y,1.60,.10)*bell(Math.abs(x),.48,.15)+.016*bell(y,1.46,.09))*smooth((z+.025)/.08);
          z-=armContour*.012*bell(y,1.43,.10)*smooth((-z+.025)/.08);
        }
        if(y>1.76){const amount=.10*smooth((y-1.76)/.10);x*=1-amount;z*=1-amount;y=1.84+(y-1.84)*(1-amount);}
        if(this.species==='rabbit'&&y>1.78){const a=smooth((y-1.78)/.10);x*=1-.13*a;z*=1-.24*a; if(!this.nativeRabbit)y-=.065*smooth((y-2.015)/.11)*smooth((Math.abs(x)-.10)/.065);}
        p.setXYZ(i,x,y,z);
      }
      p.needsUpdate=true;g.computeVertexNormals();return g;
    }

    // GOTR-0064: rounded skull, brow, cheeks and jaw (see headForm); the same field moves the face parts.
    // Runs after the skin is installed: the baked shoulder correctives and the muscle relief are validated against
    // the authored rest surface, so the head is reshaped afterwards and only vertices above the neck base move.
    sculptHead() {
      const g=this.skin.geometry,p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y<=1.75)continue;
        const d=this.headForm(x/.9,(y-1.84)/.9,z/.9);p.setXYZ(i,x+.9*d.x,y+.9*d.y,z+.9*d.z);
      }
      p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
    }

    // GOTR-0064: one smooth displacement field for the head, in head-joint coordinates before the 0.9 head scale.
    // The skin and every face part (eyes, brows, nose, whiskers, ears) are moved by the same field, so nothing
    // floats or sinks. It fades out at the neck and stays ~0 around the mouth (animated mouth parts are fixed there).
    headForm(x,y,z,out=this.headShift||(this.headShift=V())) {
      const bell=(v,c,r)=>Math.exp(-(((v-c)/r)**2)),s=x<0?-1:1,ax=Math.abs(x),front=smooth((z+.02)/.10),back=smooth((-z-.02)/.10);
      let dx=0,dy=0,dz=0;
      if(this.cast?.headForm)return this.cast.headForm(x,y,z,out);
      if(this.species==='rabbit'){
        // The skull used to taper to a narrow top between the ears: fill the crown, forehead and occiput.
        const up=smooth((y-.10)/.21);
        dx+=x*.34*up;dz+=z*.24*up;dy+=.016*up*bell(x,0,.13);
        const cheek=.028*bell(y,.070,.055)*bell(ax,.150,.055)*smooth(z/.08);dx+=s*.85*cheek;dz+=.5*cheek;
        dx+=s*.013*bell(y,0,.045)*smooth((ax-.08)/.05)*smooth((z+.05)/.08);
        dz+=.010*bell(y,-.015,.030)*bell(x,0,.06)*smooth((z-.10)/.06);
        dz+=.008*bell(y,.215,.020)*bell(ax,.080,.045)*front;
      }else{
        // Dome between the ears above the brow line (was a flat top), fuller forehead and occiput.
        // Kept low and fairly flat in front: the mane's hairline comes down over it, so the forehead stays short.
        dy+=.020*smooth((y-.235)/.11)*bell(x,0,.20);
        dz+=.014*bell(y,.30,.08)*bell(x,0,.15)*front-.030*back*bell(y,.20,.16);
        // Heavy brow over the eyes, nose bridge, cheekbones, wider whisker pads, chin and jaw.
        dz+=.014*bell(y,.222,.020)*bell(ax,.085,.050)*front+.008*bell(x,0,.030)*bell(y,.19,.05)*front;
        const cheek=.014*bell(y,.120,.045)*bell(ax,.170,.050)*front;dx+=s*.8*cheek;dz+=.4*cheek;
        dx+=s*.010*bell(y,.055,.040)*bell(ax,.10,.05)*smooth((z-.20)/.05);
        const chin=bell(y,-.020,.030)*bell(x,0,.07)*smooth((z-.12)/.06);dz+=.014*chin;dy-=.008*chin;
        dx+=s*.012*bell(y,0,.05)*smooth((ax-.09)/.05)*smooth((z+.05)/.08);
      }
      const fade=smooth((y+.09)/.05);return out.set(dx*fade,dy*fade,dz*fade);
    }
    // Move the face parts with the sculpted skull: placed parts move as a whole, drawn curves vertex by vertex.
    fitFaceToSkull() {
      for(const part of this.joints.head.children){
        if(part===this.mane||part.userData.mane)continue;
        if(part.position.lengthSq()>0||!part.geometry){part.position.add(this.headForm(part.position.x,part.position.y,part.position.z));continue;}
        const p=part.geometry.attributes.position;
        for(let i=0;i<p.count;i++){const d=this.headForm(p.getX(i),p.getY(i),p.getZ(i));p.setXYZ(i,p.getX(i)+d.x,p.getY(i)+d.y,p.getZ(i)+d.z);}
        p.needsUpdate=true;part.geometry.computeBoundingSphere();
      }
    }

    skinned(g,material,colour,bindMatrix) {
      const positions=g.attributes.position,count=positions.count,own=!g.attributes.skinWeight,ids=own&&new Uint16Array(count*4),weights=own&&new Float32Array(count*4),colors=colour?new Float32Array(count*3):null,linear=own&&new Float32Array(count);
      const tawny=new THREE.Color(this.cast?.fur||(this.species==='rabbit'?'#939ba7':'#b98143')).convertSRGBToLinear(), light=new THREE.Color(this.cast?.light||(this.species==='rabbit'?'#f0e9df':'#e1cda1')).convertSRGBToLinear();
      const B={};for(const name in this.joints)B[name]=this.bones.indexOf(this.joints[name]);
      // The influences of one vertex, in the order they are put (a second put of a bone keeps its place).
      const id=new Int32Array(12),wt=new Float64Array(12);let used=0;
      const put=(bone,w)=>{for(let k=0;k<used;k++)if(id[k]===bone){wt[k]=w;return;}id[used]=bone;wt[used++]=w;};
      const mix=(a,b,t,w)=>{put(a,(1-t)*w);put(b,t*w);};
      const p=V(),c=new THREE.Color(),blend=g.attributes.coachArmBlend,paint=this.cast?.colour?this.cast:null;
      for(let i=0;i<count;i++) {
        const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i),u=Math.abs(x);
        if(own){used=0;
        // Blend linear skinning into the axillary fold to reduce DQ bulging;
        // the shoulder cap and arm bellies retain their volume.
        if(colour)linear[i]=.30*smooth((u-.23)/.08)*(1-smooth((u-.38)/.12))*smooth((y-1.30)/.12)*(1-smooth((y-1.53)/.10));
        if(y>1.76) {
          mix(B.neck,B.head,smooth((y-1.76)/.12),1);
        } else if(!colour||(y<1.06&&u<.32)) {
          const left=x<0;
          if(y>.64){
            // Keep the groin under the pelvis and blend both legs continuously
            // across the centre seam. An x<0 switch tears the crotch in a stride.
            const medial=1-smooth(u/.13);
            const thigh=smooth((1.06-y)/.17)*(1-.90*medial*smooth((y-.68)/.14));
            const right=smooth((x+.055)/.11);
            put(B.hips,1-thigh);put(B.thighL,thigh*(1-right));put(B.thighR,thigh*right);
          }
          else if(y>.24)mix(left?B.thighL:B.thighR,left?B.kneeL:B.kneeR,smooth((.65-y)/.16),1);
          else mix(left?B.kneeL:B.kneeR,left?B.footL:B.footR,smooth((.24-y)/.13),1);
        } else {
          // Harmonic attachment follows mesh connectivity around the T-pose
          // shoulder. Opposing chest/arm surfaces across an empty armpit never
          // share weights merely because their coordinates are close.
          const arm=blend.getX(i);
          if(y<1.28)mix(B.hips,B.spine,smooth((y-1.06)/.18),1-arm);
          else if(y<1.67)mix(B.spine,B.chest,smooth((y-1.28)/.22),1-arm);
          else mix(B.chest,B.neck,smooth((y-1.67)/.12),1-arm);
          if(arm>0) {
            const along=u-.6538361203;
            mix(x<0?B.armL:B.armR,x<0?B.elbowL:B.elbowR,smooth((along+.055)/.11),arm);
          }
        }
        // Shoulder blades glide around the rib cage as the shoulder reaches.
        // Keep the medial spine fixed while the outer back follows the scapula.
        if(colour&&y>1.36&&y<1.73&&z<-.04){
          const amount=.52*Math.exp(-(((u-.18)/.095)**2))*smooth((y-1.36)/.13)*(1-smooth((y-1.64)/.09))*smooth((-z-.04)/.07);
          for(let k=0;k<used;k++)wt[k]=wt[k]*(1-amount);
          put(x<0?B.scapulaL:B.scapulaR,amount);
        }
        // the four strongest, strongest first (equal ones keep their order), adding up to 1
        let n=0;for(let k=0;k<used;k++)if(wt[k]>0){id[n]=id[k];wt[n++]=wt[k];}
        for(let k=1;k<n;k++){const a=id[k],w=wt[k];let j=k-1;for(;j>=0&&wt[j]<w;j--){id[j+1]=id[j];wt[j+1]=wt[j];}id[j+1]=a;wt[j+1]=w;}
        if(n>4)n=4;let total=0;for(let k=0;k<n;k++)total+=wt[k];total=total||1;
        for(let k=0;k<n;k++){ids[i*4+k]=id[k];weights[i*4+k]=wt[k]/total;}
        }
        if(colour) {
          const face=y>1.82 && z>.175;
          const muzzle=face && y<1.954 ? smooth((z-.18)*14) : 0;
          const bib=z>.08&&y>1.13&&y<1.70 ? .48*Math.exp(-((x/.16)**2))*smooth((y-1.13)/.12)*smooth((1.70-y)/.10) : 0;
          c.copy(tawny).lerp(light,Math.max(muzzle,bib));if(paint)paint.colour(p.set(x,y,z),c,tawny,light);
          c.multiplyScalar(1+.04*Math.sin(y*110+x*56)*Math.sin(z*143));
          c.multiplyScalar(1-.13*smooth((-z-.03)/.15));
          // Tonal separation at muscle borders now comes from the muscle-definition
          // crease term (avatar-anatomy.js), which follows every muscle, not one band.
          colors[i*3]=c.r;colors[i*3+1]=c.g;colors[i*3+2]=c.b;
        }
      }
      if(own){
        g.setAttribute('coachLinear',new THREE.BufferAttribute(linear,1));
        g.setAttribute('skinIndex',new THREE.BufferAttribute(ids,4));
        g.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
      }
      if(colour)g.setAttribute('color',new THREE.BufferAttribute(colors,3));
      const m=new THREE.SkinnedMesh(g,material);this.root.add(m);m.bind(this.skeleton,bindMatrix);
      // Dual-quaternion skinning preserves elbow/shoulder volume when a straight
      // rest arm folds into a tight guard. Linear matrix blends collapse the joint.
      const skinShader=shader=>{
        shader.uniforms.coachReal={value:this.dqReal};
        shader.uniforms.coachDual={value:this.dqDual};
        shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
          uniform vec4 coachReal[${this.bones.length}];
          uniform vec4 coachDual[${this.bones.length}];
          attribute float coachLinear;
          vec4 coachQ, coachD;
          vec4 qmul(vec4 a, vec4 b) {
            return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));
          }
          vec3 qrotate(vec4 q,vec3 p) {return p+2.0*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
          void coachBlend() {
            vec4 q0=coachReal[int(skinIndex.x)];
            coachQ=vec4(0.0);coachD=vec4(0.0);
            for(int k=0;k<4;k++) {
              int i=int(skinIndex[k]);
              float signQ=dot(q0,coachReal[i])<0.0?-1.0:1.0;
              coachQ+=coachReal[i]*(skinWeight[k]*signQ);
              coachD+=coachDual[i]*(skinWeight[k]*signQ);
            }
            float n=length(coachQ);coachQ/=n;coachD/=n;
            coachD-=coachQ*dot(coachQ,coachD);
          }`);
        // Run before both normal and position transforms, including shadow passes.
        shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>','coachBlend();');
        shader.vertexShader=shader.vertexShader.replace('#include <skinnormal_vertex>',`
          vec3 coachN=(bindMatrix*vec4(objectNormal,0.0)).xyz,coachLN=vec3(0.0);
          for(int k=0;k<4;k++)coachLN+=skinWeight[k]*qrotate(coachReal[int(skinIndex[k])],coachN);
          objectNormal=(bindMatrixInverse*vec4(mix(qrotate(coachQ,coachN),coachLN,coachLinear),0.0)).xyz;
          #ifdef USE_TANGENT
            objectTangent=(bindMatrixInverse*vec4(qrotate(coachQ,(bindMatrix*vec4(objectTangent,0.0)).xyz),0.0)).xyz;
          #endif`);
        shader.vertexShader=shader.vertexShader.replace('#include <skinning_vertex>',`
          vec3 coachP=(bindMatrix*vec4(transformed,1.0)).xyz;
          vec3 coachT=2.0*qmul(coachD,vec4(-coachQ.xyz,coachQ.w)).xyz;
          vec3 coachLP=vec3(0.0);
          for(int k=0;k<4;k++){
            int i=int(skinIndex[k]);vec4 q=coachReal[i],d=coachDual[i];
            coachLP+=skinWeight[k]*(qrotate(q,coachP)+2.0*qmul(d,vec4(-q.xyz,q.w)).xyz);
          }
          transformed=(bindMatrixInverse*vec4(mix(qrotate(coachQ,coachP)+coachT,coachLP,coachLinear),1.0)).xyz;`);
      };
      material.onBeforeCompile=skinShader;
      material.customProgramCacheKey=()=>`lion-hybrid-${this.bones.length}`;
      m.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,skinning:true});
      m.customDistanceMaterial=new THREE.MeshDistanceMaterial({skinning:true});
      for(const shadowMaterial of [m.customDepthMaterial,m.customDistanceMaterial]) {
        shadowMaterial.onBeforeCompile=skinShader;
        shadowMaterial.customProgramCacheKey=material.customProgramCacheKey;
      }
      window.AvatarSurface?.install(m,this,colour);
      // Pose changes extend beyond the rest-pose bounding sphere.
      m.frustumCulled=false;if(colour&&g.index)window.LeanDraw?.adopt(m);return m;
    }

    ellipsoid(parent,material,p,scale) {
      // a freckle does not need the 1,472 triangles of a skull: detail follows the size
      const size=Math.max(scale.x,scale.y,scale.z),[around,up]=size<.013?[10,8]:size<.032?[18,14]:[32,24];
      const m=new THREE.Mesh(new THREE.SphereGeometry(1,around,up),material);
      m.position.copy(p);m.scale.copy(scale);parent.add(m);return m;
    }
    curve(parent,points,material,r=.003,steps=24) {
      const path=new THREE.CatmullRomCurve3(points);
      const m=new THREE.Mesh(new THREE.TubeGeometry(path,steps,r,5,false),material);parent.add(m);return m;
    }
    addLabel(parent,text,p,w,h) {
      const c=document.createElement('canvas');c.width=256;c.height=64;
      const ctx=c.getContext('2d');ctx.fillStyle='#dbc186';ctx.font='bold 39px sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.translate?.(256,0);ctx.scale?.(-1,1);ctx.fillText(text,128,32); // mirrored: the fighter root is mirrored (GOTR-0074)
      const map=new THREE.CanvasTexture(c);map.encoding=THREE.sRGBEncoding;
      const label=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map,transparent:true,roughness:.7}));
      label.position.copy(p);parent.add(label);return label;
    }
    addBoot(foot) {
      if(window.BoxingFootwear)return window.BoxingFootwear.attach(foot,{species:this.species});
      const shape=new THREE.Shape();
      shape.moveTo(-.062,-.108);shape.lineTo(-.078,.055);
      shape.quadraticCurveTo(-.097,.177,-.061,.205);
      shape.quadraticCurveTo(0,.229,.061,.205);
      shape.quadraticCurveTo(.097,.177,.078,.055);shape.lineTo(.062,-.108);
      shape.quadraticCurveTo(0,-.126,-.062,-.108);
      const sole=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.018,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:3,steps:1}),this.cream);
      sole.name='Boxing boot sole';sole.rotation.x=Math.PI/2;sole.position.y=-.080;foot.add(sole);
      if(!this.bootGeometry)this.bootGeometry=leatherSurface([
        [[0,-.033,.091],[.084,.053,.123]],
        [[0,-.027,-.042],[.067,.060,.070]],
        [[0,.016,.023],[.068,.086,.078]],
        [[0,.025,-.025],[.067,.070,.065]]
      ],[-.10,-.10,-.13],[.10,.22,.23]);
      const upper=new THREE.Mesh(this.bootGeometry,this.black);upper.name='Boxing boot upper';foot.add(upper);
      const ankle=new THREE.Group();foot.add(ankle);foot.userData.bootAnkle=ankle;
      const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.094,.074,.19,40,1,true),this.black);
      shaft.name='Boxing boot ankle';shaft.position.set(0,.095,-.014);shaft.scale.z=1.05;ankle.add(shaft);
      this.curve(ankle,[V(-.094,.19,-.014),V(0,.19,.085),V(.094,.19,-.014)],this.black,.004);
      // Tongue and crossed laces follow the sloping instep and ankle shaft.
      for(let i=0;i<8;i++) {
        const y=-.007+i*.023,z=i<3?.137-i*.029:.070+(i-3)*.002;
        const parent=i<3?foot:ankle;
        this.curve(parent,[V(-.032,y,z),V(.032,y+.016,z-.006)],this.cream,.0020);
        this.curve(parent,[V(.032,y,z),V(-.032,y+.016,z-.006)],this.cream,.0020);
        for(const s of [-1,1])this.ellipsoid(parent,this.gold,V(s*.033,y,z),V(.004,.004,.002));
      }
      for(const s of [-1,1])this.curve(ankle,[V(s*.088,.17,-.014),V(s*.079,.08,.005),V(s*.074,.01,.035)],this.black,.003);
    }
    addRabbitFace() {
      const head=this.joints.head,white=new THREE.MeshStandardMaterial({color:0xe6e2dc,roughness:.9,bumpMap:this.skin.material.bumpMap,bumpScale:.004});
      const grey=new THREE.MeshStandardMaterial({color:0x939ba7,roughness:.94,bumpMap:this.skin.material.bumpMap,bumpScale:.004});
      const pink=new THREE.MeshStandardMaterial({color:0xbb8186,roughness:.85});
      const eye=new THREE.MeshPhysicalMaterial({color:0x201715,roughness:.28,clearcoat:.35});
      this.rabbitEars=[];
      for(const s of [-1,1]){
        const ear=new THREE.Group();ear.position.set(s*.085,.235,-.012);head.add(ear);this.rabbitEars.push(ear);
        this.ellipsoid(ear,grey,V(0,.20,0),V(.064,.255,.042));
        // GOTR-0064: a thick ear root that grows out of the skull instead of a thin tip stuck into it.
        this.ellipsoid(ear,grey,V(0,.045,-.004),V(.060,.085,.047));
        this.ellipsoid(ear,pink,V(0,.205,.034),V(.036,.207,.013));
        this.ellipsoid(head,eye,V(s*.079,.17,.147),V(.030,.025,.021)).userData.eye=true;
        this.ellipsoid(head,white,V(s*.064,.087,.207),V(.068,.052,.059));
        const tooth=this.ellipsoid(head,white,V(s*.014,.035,.244),V(.011,.019,.008));tooth.userData.tooth=true;tooth.visible=false;
        this.ellipsoid(head,new THREE.MeshBasicMaterial({color:0xffffff}),V(s*.079-.008,.180,.1655),V(.0055,.0055,.0025)).userData.eye=true;
        this.curve(head,[V(s*.048,.208,.143),V(s*.085,.216,.139),V(s*.114,.195,.124)],grey,.008);
        for(let i=0;i<3;i++)this.curve(head,[V(s*.057,.095-i*.017,.271),V(s*.16,.10-i*.017,.29),V(s*.23,.12-i*.025,.27)],white,.0009);
      }
      const noseShape=new THREE.Shape();noseShape.moveTo(-.025,.012);noseShape.quadraticCurveTo(0,.020,.025,.012);noseShape.quadraticCurveTo(.018,-.002,0,-.015);noseShape.quadraticCurveTo(-.018,-.002,-.025,.012);
      const nose=new THREE.Mesh(new THREE.ExtrudeGeometry(noseShape,{depth:.009,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.003,bevelThickness:.003}),pink);nose.position.set(0,.112,.261);head.add(nose);
      this.curve(head,[V(0,.103,.273),V(0,.065,.264),V(-.032,.047,.247)],this.black,.0016);
      this.curve(head,[V(0,.065,.264),V(.032,.047,.247)],this.black,.0016);
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([],3));
      this.mane=new THREE.Mesh(g,grey);this.maneRest=[];this.maneFlex=[];
    }
    addFace() {
      const head=this.joints.head;
      const wet=new THREE.MeshPhysicalMaterial({color:0x231c18,roughness:.34,clearcoat:.3,bumpMap:detailMap('leather'),bumpScale:.00045});
      const amber=new THREE.MeshPhysicalMaterial({color:0xb58b39,roughness:.28,clearcoat:.45});
      for(const s of [-1,1]) {
        // GOTR-0064: larger eyes that read at phone size (dark rim, amber iris, pupil, one clear highlight).
        this.ellipsoid(head,wet,V(s*.091,.171,.176),V(.038,.027,.0235)).userData.eye=true;
        this.ellipsoid(head,amber,V(s*.091,.171,.1965),V(.0265,.0200,.011)).userData.eye=true;
        this.ellipsoid(head,this.black,V(s*.091,.172,.2065),V(.0115,.0140,.004)).userData.eye=true;
        this.ellipsoid(head,new THREE.MeshBasicMaterial({color:0xfff5df}),V(s*.091-.009,.181,.2095),V(.005,.005,.002)).userData.eye=true;
        this.curve(head,[V(s*.046,.181,.192),V(s*.09,.203,.193),V(s*.134,.180,.172)],wet,.0050);
        this.ellipsoid(head,new THREE.MeshStandardMaterial({color:0x705037,roughness:1}),V(s*.164,.265,.025),V(.044,.050,.014));
        this.ellipsoid(head,new THREE.MeshStandardMaterial({color:0x604325,roughness:1}),V(s*.164,.265,-.044),V(.048,.053,.011));
        this.curve(head,[V(s*.054,.148,.196),V(s*.092,.143,.203),V(s*.125,.153,.183)],wet,.0025);
        // Strong brow: low at the nose, lifted outside, for a focused look.
        this.curve(head,[V(s*.038,.205,.187),V(s*.086,.220,.177),V(s*.137,.215,.149)],new THREE.MeshStandardMaterial({color:0x5d3d20,roughness:.95}),.0072);
        this.curve(head,[V(0,.051,.300),V(s*.035,.015,.287),V(s*.094,.024,.269)],wet,.003);
        for(let i=0;i<7;i++) {
          const y=.044+(i%3)*.016,x=s*(.052+Math.floor(i/3)*.017);
          this.ellipsoid(head,wet,V(x,y,.292-Math.abs(x)*.12),V(.002,.002,.002));
          if(i<4) this.curve(head,[V(x,y,.294),V(s*.16,y+.005,.31),V(s*(.23+i*.012),y+.02-i*.013,.31)],this.cream,.0007);
        }
      }
      // A broad, tapered feline nose leather, not a round human nose ball.
      const shape=new THREE.Shape();shape.moveTo(-.052,.018);shape.quadraticCurveTo(-.054,.032,-.035,.033);shape.quadraticCurveTo(0,.027,.035,.033);shape.quadraticCurveTo(.054,.032,.052,.018);shape.quadraticCurveTo(.039,-.004,.013,-.021);shape.quadraticCurveTo(0,-.029,-.013,-.021);shape.quadraticCurveTo(-.039,-.004,-.052,.018);
      const nose=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:.015,bevelEnabled:true,bevelSize:.005,bevelThickness:.005,bevelSegments:4,steps:1}),wet);
      nose.position.set(0,.101,.291);head.add(nose);
      for(const side of [-1,1])this.ellipsoid(head,this.black,V(side*.036,.104,.311),V(.011,.006,.002));
      this.curve(head,[V(0,.08,.312),V(0,.051,.301)],wet,.003);
    }
    addMane() {
      // GOTR-0064: a full rounded mane. The old one was a thin upright disc with bristles (a pointed crest in side
      // view). The coat is now a deep rounded hood around the skull and neck that reaches the shoulders, covered by
      // broad overlapping locks that lie along it: they frame the face at the rim and flow back and down behind.
      const positions=[],normals=[],colors=[],flex=[],guideIds=[],head=this.joints.head;
      const centre=V(0,.09,-.085),power=2.3;
      const hood=n=>{const rx=.345,ry=n.y>0?.355:.43,rz=n.z>0?lerp(.15,.24,smooth(-n.y*1.4))+.16*smooth((n.y-.42)/.25)*Math.exp(-((n.x/.38)**2)):.31;
        return Math.pow(Math.pow(Math.abs(n.x/rx),power)+Math.pow(Math.abs(n.y/ry),power)+Math.pow(Math.abs(n.z/rz),power),-1/power);};
      const undercoat=this.ellipsoid(head,new THREE.MeshStandardMaterial({color:0x4a2f1a,roughness:1,
        bumpMap:detailMap('fur'),bumpScale:.004}),centre,V(1,1,1));undercoat.userData.mane=true;
      const surface=undercoat.geometry.attributes.position,direction=V();
      for(let i=0;i<surface.count;i++) {
        direction.fromBufferAttribute(surface,i).normalize();direction.multiplyScalar(.93*hood(direction));
        surface.setXYZ(i,direction.x,direction.y,direction.z);
      }
      surface.needsUpdate=true;undercoat.geometry.computeVertexNormals();undercoat.geometry.computeBoundingSphere();
      const count=1500,across=V(),lift=V(),tangent=V(),flow=V(),point=V(),shade=new THREE.Color();
      for(let i=0;i<count;i++) {
        const a=i*2.399963229728653,nz=-1+2*(i+.5)/count,r=Math.sqrt(1-nz*nz);
        const normal=V(Math.cos(a)*r,Math.sin(a)*r,nz),root=normal.clone().multiplyScalar(hood(normal)).add(centre);
        const r0=random(),r1=random(),r2=random(),r3=random();
        // The face stays open up to a low hairline over the forehead, and so do the ears at its upper corners.
        if(root.z>-.01&&((root.x/.215)**2+((root.y-.105)/.215)**2<1||Math.hypot(Math.abs(root.x)-.168,root.y-.275)<.062))continue;
        const rim=smooth((root.z+.10)/.16),top=smooth((normal.y+.1)/.8),low=smooth(-normal.y*1.2);
        // Behind the face the locks flow back over the crown and down the neck; at the rim they fan out around the face.
        flow.set(normal.x*.25,-.55-.45*(1-top),-.8*top-.25);
        tangent.set(root.x,root.y-.13,0).normalize().add(V(0,-.25,-.35));flow.lerp(tangent,rim*.75);
        // A short fringe along the hairline falls forward onto the top of the forehead.
        const fringe=smooth((root.z-.02)/.06)*smooth((root.y-.27)/.05)*(1-smooth((Math.abs(root.x)-.10)/.08));
        flow.lerp(tangent.set(root.x*2.2,-.55,.75),fringe);
        tangent.copy(flow).addScaledVector(normal,-flow.dot(normal));
        if(tangent.lengthSq()<1e-6)tangent.set(0,-normal.z,normal.y);tangent.normalize();
        // A little spread in direction keeps the locks from lining up in rows.
        tangent.applyAxisAngle(normal,(r2-.5)*.7);
        const angle=.30+.25*rim+.15*r0,forward=tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(normal,Math.sin(angle));
        const length=(.125+.085*r1)*(1+.5*low)*(1-.25*rim*top)*(1-.50*fringe),width=.013+.012*r2,curl=(r3-.5)*.06;
        across.crossVectors(forward,normal).normalize();lift.copy(normal).addScaledVector(forward,-normal.dot(forward)).normalize();
        const tone=clamp(rim*.8+top*.25-low*.3+(r3-.5)*.3);
        const colour=new THREE.Color().setHSL(lerp(.068,.085,tone)+r0*.01,lerp(.46,.58,tone),lerp(.15,.35,tone));
        const sector=Math.min(5,Math.floor(((Math.atan2(normal.z,normal.x)+Math.PI)/(2*Math.PI))*6)),band=Math.min(3,Math.floor((normal.y+1)*2)),guide=band*6+sector;
        const stations=[];
        for(let j=0;j<=4;j++) {
          const t=j/4,half=width*(1-t)*(.6+1.6*t);
          point.copy(root).addScaledVector(normal,-.012).addScaledVector(forward,length*t).addScaledVector(normal,-.30*length*t*t).addScaledVector(across,curl*t*t);
          point.y-=.035*t*t*(1-.6*top);
          stations.push({t,p:[point.clone().addScaledVector(across,-half),point.clone().addScaledVector(lift,.35*half),point.clone().addScaledVector(across,half)]});
        }
        // Soft shading: each lock is a shallow ridge whose normals lean toward the coat normal.
        const ridge=[lift.clone().multiplyScalar(.6).addScaledVector(across,-.8).addScaledVector(normal,.3).normalize(),lift.clone().addScaledVector(normal,.3).normalize(),lift.clone().multiplyScalar(.6).addScaledVector(across,.8).addScaledVector(normal,.3).normalize()];
        for(let j=0;j<4;j++) {
          const p=stations[j],q=stations[j+1];
          for(const [station,k] of [[p,0],[p,1],[q,0],[p,1],[q,1],[q,0],[p,1],[p,2],[q,1],[p,2],[q,2],[q,1]]) {
            const v=station.p[k],m=ridge[k];positions.push(v.x,v.y,v.z);normals.push(m.x,m.y,m.z);flex.push(station.t);guideIds.push(guide);
            shade.copy(colour).multiplyScalar((.70+.44*station.t)*(k===1?1.06:1)).convertSRGBToLinear();colors.push(shade.r,shade.g,shade.b);
          }
        }
      }
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      // The locks swing in the vertex shader: each vertex follows its spring guide by the square of its distance along the lock.
      g.setAttribute('maneSwing',new THREE.Float32BufferAttribute(flex.flatMap((f,i)=>[f*f,guideIds[i]]),2));joinCorners(g);
      const mane=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1}));
      head.add(mane);this.mane=mane;this.maneRest=g.attributes.position.array;
      this.maneGuides=Array.from({length:24},(_,i)=>{
        const y=-.75+Math.floor(i/6)*.5,a=-Math.PI+(i%6+.5)*Math.PI/3,r=Math.sqrt(1-y*y),normal=V(Math.cos(a)*r,y,Math.sin(a)*r);
        return {rest:normal.clone().multiplyScalar(hood(normal)+.06).add(centre),position:V(),velocity:V(),offset:V(),normal};
      });
      const drift={value:this.maneGuides.map(guide=>guide.offset)};
      mane.material.onBeforeCompile=shader=>{
        shader.uniforms.maneDrift=drift;
        shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 maneSwing;uniform vec3 maneDrift[24];')
          .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=maneDrift[int(maneSwing.y+.5)]*maneSwing.x;');
      };
      mane.material.customProgramCacheKey=()=>'lion-mane-swing';
    }

    updateMane(time) {
      if(!this.maneGuides)return;
      this.root.updateMatrixWorld(true);if(this.solving)this.mane.updateMatrixWorld(true);
      const dt=this.maneTime==null?0:time-this.maneTime;
      this.maneTime=time;
      const frame=this.root.parent||this.root;
      const reset=dt<0||dt>.25||!this.maneInitialized||this.maneFrame!==frame.uuid;this.maneFrame=frame.uuid;
      const step=Math.min(.05,Math.max(0,dt)),count=Math.max(1,Math.ceil(step*120)),h=step/count;
      const toFrame=this.maneToFrame||(this.maneToFrame=new THREE.Matrix4()),toMane=this.frameToMane||(this.frameToMane=new THREE.Matrix4());
      toFrame.copy(frame.matrixWorld).invert().multiply(this.mane.matrixWorld);toMane.copy(this.mane.matrixWorld).invert().multiply(frame.matrixWorld);
      const target=this.maneTarget||(this.maneTarget=V()),force=this.maneForce||(this.maneForce=V()),displacement=this.maneDisplacement||(this.maneDisplacement=V());
      for(const [i,guide] of this.maneGuides.entries()){
        target.copy(guide.rest).applyMatrix4(toFrame);
        if(reset){guide.position.copy(target);guide.velocity.set(0,0,0);}
        else for(let k=0;k<count;k++){
          const stiffness=110+(i%6)*8,damping=19+(Math.floor(i/6))*1.2;
          guide.velocity.addScaledVector(force.copy(target).sub(guide.position),stiffness*h).multiplyScalar(Math.exp(-damping*h));
          guide.position.addScaledVector(guide.velocity,h);
          displacement.copy(guide.position).sub(target);
          if(displacement.lengthSq()>.055*.055){displacement.clampLength(0,.055);guide.position.copy(target).add(displacement);guide.velocity.multiplyScalar(.6);}
        }
        guide.offset.copy(guide.position).applyMatrix4(toMane).sub(guide.rest);
        // Broad groom collision: prevent tips folding into their rooted coat.
        const inward=guide.offset.dot(guide.normal);
        if(inward<-.018)guide.offset.addScaledVector(guide.normal,-.018-inward);
      }
      this.maneInitialized=true;
    }

    point(bone) { return this.root.worldToLocal(bone.getWorldPosition(V())); }
    parentRotation(bone) {
      // Root-space rotation from the local chain (the root may be mirrored; world quaternions would be reflected).
      const q=new THREE.Quaternion(),chain=[];for(let p=bone.parent;p&&p!==this.root;p=p.parent)chain.push(p);
      for(let i=chain.length-1;i>=0;i--)q.multiply(chain[i].quaternion);return q;
    }
    orient(bone,q) {
      bone.quaternion.copy(this.parentRotation(bone).invert().multiply(q));
      bone.updateWorldMatrix(false,true);
    }
    guideAim(side,move,target,pole,time,kind) {
      const key=side+move+kind,old=this.aimWristGuide;
      let bend=pole.clone().normalize();
      if(Number.isFinite(time)){
        if(old?.key===key&&time===old.time){
          target.copy(old.position);bend.copy(old.pole);
        }else if(old?.key===key&&time>old.time&&time-old.time<.1){
          const response=.035;
          const blend=1-Math.exp(-(time-old.time)/response);
          target.copy(old.position.clone().lerp(target,blend));
        }
      }
      // The shoulder moves during weight transfer. Recheck both IK limits
      // after smoothing so a retained wrist can neither stretch nor fold past it.
      const shoulder=this.point(this.joints['arm'+side]);
      const upper=this.joints['elbow'+side].position.length(),lower=this.joints['hand'+side].position.length();
      target.copy(shoulder.clone().add(target.clone().sub(shoulder).clampLength(foldedArmReach(upper,lower),upper+lower-.003)));
      // Filter the actual elbow plane, perpendicular to the CURRENT reach
      // axis. Interpolating unprojected world poles can cross the reach axis
      // and spin the arm even though the wrist trajectory is smooth.
      const axis=target.clone().sub(shoulder).normalize();
      bend.addScaledVector(axis,-bend.dot(axis));
      if(bend.lengthSq()<1e-8){bend.set(side==='L'?-.6:.6,-1,.1);bend.addScaledVector(axis,-bend.dot(axis));}
      bend.normalize();
      if(old?.key===key&&old.axis&&time>old.time&&time-old.time<.1){
        const previous=old.pole.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(old.axis,axis));
        const angle=Math.atan2(axis.dot(previous.clone().cross(bend)),previous.dot(bend));
        const dt=time-old.time,blend=1-Math.exp(-dt/.035);
        bend=previous.applyAxisAngle(axis,clamp(angle*blend,-dt*12,dt*12)).normalize();
      }
      if(Number.isFinite(time))this.aimWristGuide={key,time,position:target.clone(),pole:bend.clone(),axis};
      return bend;
    }
    solve(a,b,end,target,pole) {
      // Analytic two-bone IK. Clamp reach before computing a stable bend plane.
      this.root.updateMatrixWorld(true);
      const start=this.point(a), l1=b.position.length(),l2=end.position.length();
      const delta=target.clone().sub(start),d=clamp(delta.length(),a.name.startsWith('arm')?foldedArmReach(l1,l2):Math.abs(l1-l2)+.004,l1+l2-.001);
      const dir=delta.normalize(),along=(l1*l1-l2*l2+d*d)/(2*d);
      let bend=pole.clone().addScaledVector(dir,-pole.dot(dir));
      if(bend.lengthSq()<1e-8){const fallback=Math.abs(dir.y)<.90?V(0,-1,0):V(1,0,0);bend=fallback.addScaledVector(dir,-fallback.dot(dir));}
      bend.normalize();
      const mid=start.clone().addScaledVector(dir,along).addScaledVector(bend,Math.sqrt(Math.max(0,l1*l1-along*along)));
      const reachable=start.clone().addScaledVector(dir,d);
      if(a.name.startsWith('arm')){
        // Preserve a shared anatomical elbow plane. Direction-only rotations
        // left humeral roll undefined and twisted the shoulder during punches.
        const plane=dir.clone().cross(bend).normalize();
        const align=(bone,restAxis,axis)=>{
          restAxis.normalize();axis.normalize();
          // The authored arm faces +Z. Its outer elbow fold is -Z;
          // using -Y here adds a spurious quarter-turn to the entire limb.
          const restBend=V(0,0,-1).addScaledVector(restAxis,restAxis.z).normalize();
          const restNormal=restAxis.clone().cross(restBend).normalize();
          const targetBend=plane.clone().cross(axis).normalize();
          const restBasis=new THREE.Matrix4().makeBasis(restAxis,restBend,restNormal);
          const targetBasis=new THREE.Matrix4().makeBasis(axis,targetBend,plane);
          this.orient(bone,new THREE.Quaternion().setFromRotationMatrix(targetBasis.multiply(restBasis.invert())));
        };
        align(a,b.position.clone(),mid.clone().sub(start));
        align(b,end.position.clone(),reachable.clone().sub(mid));
      }else{
        this.orient(a,new THREE.Quaternion().setFromUnitVectors(b.position.clone().normalize(),mid.clone().sub(start).normalize()));
        this.orient(b,new THREE.Quaternion().setFromUnitVectors(end.position.clone().normalize(),reachable.clone().sub(mid).normalize()));
      }
      return reachable.distanceTo(target);
    }

    orientGlove(side,turn,palmTarget,roll=null) {
      // Mesh anatomy: -Y is wrist-to-knuckles; +Z is palm, with a mirrored thumb.
      // A direction-only quaternion leaves roll undefined (especially near 180°).
      // Build the entire anatomical frame: wrist stays collinear with forearm,
      // and pronation rotates about that forearm, never through the wrist joint.
      const hand=this.joints['hand'+side],elbow=this.joints['elbow'+side];
      const distal=this.point(hand).sub(this.point(elbow)).normalize();
      const project=p=>p.clone().addScaledVector(distal,-p.dot(distal)).normalize();
      const inward=V(side==='L'?1:-1,0,-.35-.50*turn);
      // Rebuild the palm reference from the CURRENT forearm on every frame.
      // Transporting a frame captured on the first animation frame produced
      // incorrect glove roll after large torso/arm rotations. The wrist axis
      // always remains exactly collinear with the elbow-to-hand direction.
      const neutral=project(inward);
      const downward=project(palmTarget);
      const fallback=project(V(0,0,1));
      const safeNeutral=neutral.lengthSq()>1e-8?neutral:fallback;
      const safeDown=downward.lengthSq()>1e-8?downward:safeNeutral;
      let angle=Math.atan2(distal.dot(safeNeutral.clone().cross(safeDown)),safeNeutral.dot(safeDown));
      // arm-fixes (opt-in, story poses): roll = { L, R } keeps the angle continuous where it crosses +-180 deg (angle*turn jumped
      // there: the glove spun over in one frame) and then eases it back to the usual branch, so the hand turns, never flips.
      if(roll){const last=roll[side];if(Number.isFinite(last)){const raw=angle;angle=last+Math.atan2(Math.sin(raw-last),Math.cos(raw-last));angle+=clamp(raw-angle,-.04,.04);}roll[side]=angle;}
      // Uppercuts finish with the knuckles over the forearm, never with a
      // sideways-flared glove. Preserve the anatomical wrist axis and roll
      // the thumb toward the torso during the upward drive.
      const palm=safeNeutral.clone().applyAxisAngle(distal,angle*clamp(turn));
      const y=distal.clone().negate(),x=y.clone().cross(palm).normalize();
      const z=x.clone().cross(y).normalize();
      this.orient(hand,new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)));
      const centre=V(0,-.140,0),face=V(0,-.204,0);
      const knuckles=this.root.worldToLocal(hand.localToWorld(centre)),strikePoint=this.root.worldToLocal(hand.localToWorld(face));
      return {distal:distal.toArray(),palm:z.toArray(),palmTarget:palmTarget.toArray(),turn,knuckles:knuckles.toArray(),strikePoint:strikePoint.toArray(),radius:.064};
    }

    // A conservative padded-glove envelope against the skull and muzzle.
    // Move the speed-bag recovery in front of the head, never through it.
    // GOTR-0027: see the call in update(). Root-space wrists; only the arms are re-solved, only inside the decay window.
    inertialize(key,palmTarget,gloves,poles,setErrors){
      const j=this.joints,I=this.inertia||(this.inertia={key:null,time:null,active:false,L:{out:null,vel:V(),x0:V(),v0:V(),t0:-1},R:{out:null,vel:V(),x0:V(),v0:V(),t0:-1}});
      const now=this.renderTime,dt=Number.isFinite(I.time)?now-I.time:NaN,again=Math.abs(dt)<=1e-4,continuous=again||dt>0&&dt<.1,w=45,errors=[null,null];
      // A second evaluation at the same instant (planning passes) reuses the state instead of reading a zero time step.
      const switched=!again&&continuous&&key!=null&&I.key!=null&&key!==I.key;if(!again){I.key=key;I.time=now;}I.active=false;
      [['L',0],['R',1]].forEach(([side,index])=>{
        const h=I[side],raw=this.point(j['hand'+side]);
        if(!continuous||!h.out||again&&h.t0<0){if(!again||!h.out){h.out=raw.clone();h.vel.set(0,0,0);h.t0=-1;}return;}
        if(switched){h.x0.copy(h.out).addScaledVector(h.vel,dt).sub(raw).clampLength(0,.35);h.v0.copy(h.vel).clampLength(0,20);h.t0=now-dt;}
        const age=now-h.t0;
        if(h.t0>=0&&age<.3){
          const e=Math.exp(-w*age),offset=h.x0.clone().add(h.v0.clone().addScaledVector(h.x0,w).multiplyScalar(age)).multiplyScalar(e);
          if(offset.lengthSq()>1e-8){I.active=true;const shoulder=this.point(j['arm'+side]),elbow=this.point(j['elbow'+side]),pole=elbow.sub(shoulder);
            const upper=j['elbow'+side].position.length(),lower=j['hand'+side].position.length(),target=raw.add(offset).sub(shoulder).clampLength(foldedArmReach(upper,lower)+.002,upper+lower-.003).add(shoulder);
            errors[index]=this.solve(j['arm'+side],j['elbow'+side],j['hand'+side],target,pole.lengthSq()>1e-8?pole:poles[index]);
            gloves[index]=this.orientGlove(side,gloves[index].turn,palmTarget);}
        }
        if(!again){const out=this.point(j['hand'+side]);h.vel.copy(out).sub(h.out).multiplyScalar(1/dt);h.out.copy(out);}
      });
      setErrors(errors);
    }
    clearOwnFace(side,glove,palmTarget,pole,reference=null) {
      const j=this.joints,hand=j['hand'+side],head=j.head;
      // GOTR-0027: the clearance a guard glove needs can switch between ~0 and ~23 cm from one tick to the next
      // (a 1 mm touch of the muzzle starts a walk to the front of the face). Without a reference the correction
      // is therefore remembered per hand and may change by at most 3.5 cm per pose (guard hands only), so the guard eases out of
      // and back into the face line instead of jumping. A time jump (seek, new drill) forgets it.
      const free=!!this.faceFree?.includes(side);
      const memory=reference&&!reference.cheek?null:(this.faceMemory||(this.faceMemory={L:V(),R:V(),time:null})),start=memory?this.point(hand):null;
      let fresh=false;if(memory){const time=this.renderTime;fresh=!(Number.isFinite(time)&&Number.isFinite(memory.time)&&time-memory.time>=0&&time-memory.time<.1);if(fresh){memory.L.set(0,0,0);memory.R.set(0,0,0);memory.fresh={L:true,R:true};}memory.time=time;fresh=!!memory.fresh?.[side];if(memory.fresh)memory.fresh[side]=false;}
      // A change from cheek to forward clearance for an explicit block is taken at once; other changes ease in.
      if(memory){const mode=reference?.cheek?'cheek':'forward';memory.mode=memory.mode||{};if(memory.mode[side]&&memory.mode[side]!==mode&&this.faceBlock)fresh=true;memory.mode[side]=mode;}
      const place=offset=>{const shoulder=this.point(j['arm'+side]),upper=j['elbow'+side].position.length(),lower=hand.position.length(),target=start.clone().add(offset);
        target.copy(shoulder.clone().add(target.clone().sub(shoulder).clampLength(foldedArmReach(upper,lower),upper+lower-.002)));
        const e=this.solve(j['arm'+side],j['elbow'+side],hand,target,pole);glove=this.orientGlove(side,glove.turn,palmTarget);return e;};
      const sign=side==='L'?-1:1;
      const samples=[[0,.015,0,.077],[0,-.07,0,.089],[0,-.145,0,.099],[0,-.195,0,.068],[sign*.075,-.10,.05,.067]];
      const shapes=(this.castHead?.on&&this.ownFaceEnvelope)||[[0,.13,.03,.17,.20,.17],[0,.065,.195,.135,.105,.125]];
      let error=0;
      for(let iteration=0;iteration<8;iteration++){
        const toHead=new THREE.Matrix4().multiplyMatrices(head.matrixWorld.clone().invert(),hand.matrixWorld);
        let forward=0,lateral=0,shape=0;
        for(const [x,y,z,r] of samples){
          const p=V(x,y,z).applyMatrix4(toHead);
          shape=0;for(const [cx,cy,cz,rx,ry,rz] of shapes){const muzzle=shape++===1;
            // A tight outer ellipsoid contains skull + padding (support-function
            // Cauchy bound); using the smallest radius over-inflated the muzzle.
            const pad=r+.006,beta=pad/Math.cbrt(rx*ry*rz);
            const extent=a=>Math.sqrt((1+beta)*a*a+(1+1/beta)*pad*pad);
            const radial=((p.x-cx)/extent(rx))**2+((p.y-cy)/extent(ry))**2;
            // Cheek mode (compact guard): stay in front of the skull but pass BESIDE the muzzle instead of in front of it.
            if(radial<1&&!(reference?.cheek&&muzzle))forward=Math.max(forward,cz+extent(rz)*Math.sqrt(1-radial)-p.z);
            if(reference?.lateral||reference?.cheek&&muzzle){const sideRadial=((p.y-cy)/extent(ry))**2+((p.z-cz)/extent(rz))**2;if(sideRadial<1)lateral=Math.max(lateral,sign*(cx+sign*(extent(rx)+(reference.cheek?.035:0))*Math.sqrt(1-sideRadial)-p.x));}
          }
        }
        const sideways=reference?.lateral||reference?.cheek&&forward<.0002,clearance=sideways?lateral:forward;
        if(clearance<.0002)break;
        const direction=V(sideways?sign:0,0,sideways?0:1).applyQuaternion(this.parentRotation(head).multiply(head.quaternion));
        const shoulder=this.point(j['arm'+side]),target=this.point(hand).addScaledVector(direction,Math.min(.15,clearance+.001));
        const upper=j['elbow'+side].position.length(),lower=hand.position.length();
        target.copy(shoulder.clone().add(target.clone().sub(shoulder).clampLength(foldedArmReach(upper,lower),upper+lower-.002)));
        error=this.solve(j['arm'+side],j['elbow'+side],hand,target,reference&&!reference.cheek?this.contactBendPole(side,target,reference):pole);
        glove=this.orientGlove(side,glove.turn,palmTarget);
      }
      if(memory){
        const wanted=this.point(hand).sub(start),previous=memory[side],change=wanted.clone().sub(previous);
        let limited=fresh||free?wanted.clone():previous.clone().add(change.clampLength(0,.035));
        // GOTR-0027 (cheekGuard): the striking glove follows its clearance through a critically damped spring (~14 ms)
        // instead of taking it in one tick: a clearance that appears or vanishes for a tick no longer pops the glove.
        const vel=memory.vel||(memory.vel={L:V(),R:V(),time:{}}),last=vel.time[side],dt=Number.isFinite(last)?this.renderTime-last:NaN;vel.time[side]=this.renderTime;
        if(free&&this.cheekGuard&&!fresh&&dt>0&&dt<.1){const w=70,e=Math.exp(-w*dt),x0=previous.clone().sub(wanted),v0=vel[side].clone(),k=v0.clone().addScaledVector(x0,w);
          limited=wanted.clone().add(x0.clone().addScaledVector(k,dt).multiplyScalar(e));vel[side].copy(v0.addScaledVector(k,-w*dt).multiplyScalar(e));}
        else if(dt>0&&dt<.1)vel[side].copy(limited).sub(previous).multiplyScalar(1/dt);else vel[side].set(0,0,0);
        if(limited.distanceToSquared(wanted)>1e-8)error=place(limited);memory[side].copy(limited);
      }
      return {glove,error};
    }

    // Resolve padding against a moving receiving surface after BOTH characters
    // have posed. This constrains the rendered fist, not just the score event.
    armBendReference(side){
      const j=this.joints,shoulder=this.point(j['arm'+side]);
      const axis=this.point(j['hand'+side]).sub(shoulder).normalize();
      const bend=this.point(j['elbow'+side]).sub(shoulder);
      bend.addScaledVector(axis,-bend.dot(axis));
      if(bend.lengthSq()<1e-8){bend.set(side==='L'?-.5:.5,-1,.1);bend.addScaledVector(axis,-bend.dot(axis));}
      return {axis,bend:bend.normalize()};
    }
    contactBendPole(side,target,reference){
      const direction=target.clone().sub(this.point(this.joints['arm'+side])).normalize();
      // Parallel transport the authored elbow plane. Projecting a fixed pole
      // onto a strongly deflected reach axis can reverse its sign by 180°.
      return reference.bend.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(reference.axis,direction));
    }
    constrainGlove(side,collide,allowance=.018,referencePole=null) {
      const index=side==='R'?1:0,j=this.joints;
      let glove=this.metrics.gloves[index],maximum=0;
      const reference=referencePole||this.armBendReference(side);
      for(let k=0;k<7;k++){
        const world=this.root.localToWorld(V(...glove.knuckles)),hit=collide(world);
        if(!(hit.penetration>allowance+.0002))break;
        maximum=Math.max(maximum,hit.penetration);
        const correction=hit.normal.clone().multiplyScalar(hit.penetration-allowance+.0005);
        const wrist=this.point(j['hand'+side]);
        const target=this.root.worldToLocal(this.root.localToWorld(wrist.clone()).add(correction));
        this.solve(j['arm'+side],j['elbow'+side],j['hand'+side],target,this.contactBendPole(side,target,reference));
        glove=this.orientGlove(side,glove.turn,V(...(glove.palmTarget||[0,-1,0])));
      }
      this.metrics.gloves[index]=glove;
      this.metrics.hands[index]=this.point(j['hand'+side]).toArray();
      if(maximum>0)this.syncSkin();
      return maximum;
    }

    constrainArm(side,collide,allowance=.012,referencePole=null){
      const j=this.joints,index=side==='R'?1:0;
      let glove=this.metrics.gloves[index],changed=false;
      const reference=referencePole||this.armBendReference(side);
      for(let iteration=0;iteration<10;iteration++){
        const elbow=j['elbow'+side].getWorldPosition(V()),wrist=j['hand'+side].getWorldPosition(V());
        const centre=this.root.localToWorld(V(...glove.knuckles));
        const samples=[{p:centre,r:.078,t:1},{p:wrist,r:.050,t:1},...[.35,.65].map(t=>({p:elbow.clone().lerp(wrist,t),r:.052,t}))];
        let worst=null;
        for(const sample of samples){const hit=collide(sample.p,sample.r);if(hit.penetration>allowance+.0003&&(!worst||hit.penetration>worst.hit.penetration))worst={sample,hit};}
        if(!worst)break;
        const {sample,hit}=worst,normal=hit.normal.clone(),correction=normal.multiplyScalar(Math.min(.16,(hit.penetration-allowance+.001)/Math.max(.55,sample.t)));
        const target=this.root.worldToLocal(wrist.add(correction));
        const localNormal=hit.normal.clone().transformDirection(new THREE.Matrix4().copy(this.root.matrixWorld).invert());
        // Bound the adjustment relative to the authored bend plane. Repeated
        // contact passes must not accumulate humeral roll into a half-turn.
        const pole=this.contactBendPole(side,target,reference).addScaledVector(localNormal,.08).normalize();
        this.solve(j['arm'+side],j['elbow'+side],j['hand'+side],target,pole);
        glove=this.orientGlove(side,glove.turn,V(...(glove.palmTarget||[0,-1,0])));changed=true;
      }
      this.metrics.gloves[index]=glove;this.metrics.hands[index]=this.point(j['hand'+side]).toArray();
      if(changed)this.syncSkin();
    }

    syncSkin(){
      this.root.updateMatrixWorld(true);this.skeleton.update();window.AvatarSurface?.update(this);
      const mat=new THREE.Matrix4(),q=new THREE.Quaternion(),tr=new THREE.Quaternion();
      for(let i=0;i<this.bones.length;i++) {
        mat.fromArray(this.skeleton.boneMatrices,i*16);q.setFromRotationMatrix(mat);
        const e=mat.elements;tr.set(e[12],e[13],e[14],0).multiply(q);
        this.dqReal[i].set(q.x,q.y,q.z,q.w);
        this.dqDual[i].set(tr.x*.5,tr.y*.5,tr.z*.5,tr.w*.5);
      }
    }

    deformGlove(side,pressure=0) {
      const mesh=this.gloveMeshes[side],amount=clamp(pressure);
      if(window.BoxingPadding?.glove(this,side,amount))return;
      if(Math.abs((mesh.userData.pressure||0)-amount)<.0001)return;
      for(const part of mesh.userData.deformParts||[mesh]){
        const rest=part.userData.restPosition,norm=part.userData.restNormal;
        const p=part.geometry.attributes.position,n=part.geometry.attributes.normal;
        for(let i=0;i<p.count;i++){
          const x=rest[i*3],y=rest[i*3+1],z=rest[i*3+2];
          const pad=smooth((-y-.065)/.075),thumb=(side==='L'?x:-x)<-.060&&z>.025?.35:1;
          const squash=amount*pad*thumb,sx=1+.10*squash,sy=1-.28*squash,sz=1+.085*squash;
          p.setXYZ(i,x*sx,y+(-.075-y)*(1-sy),z*sz);
          const nx=norm[i*3]/sx,ny=norm[i*3+1]/sy,nz=norm[i*3+2]/sz,length=Math.hypot(nx,ny,nz)||1;
          n.setXYZ(i,nx/length,ny/length,nz/length);
        }
        p.needsUpdate=n.needsUpdate=true;
      }
      mesh.userData.pressure=amount;
    }

    // Under the mirrored root a bone's decomposed world quaternion is a reflected rotation. Every joint reports
    // root rotation x its root-space chain rotation instead, which is what the pose code round-trips through.
    mirrorSafe(){
      if(this.mirrorReady)return;this.mirrorReady=true;const root=this.root,coach=this;
      for(const joint of Object.values(this.joints))joint.getWorldQuaternion=function(target){return root.getWorldQuaternion(target).multiply(coach.parentRotation(this)).multiply(this.quaternion);};
    }
    // While a pose is being solved, only the skeleton is needed: the ~230 parts it carries (laces, stitches, eyes, whiskers,
    // boots, gloves) get their matrices once, when the pose is done, instead of at every step of the solver.
    bonesOnly(work){
      if(!this.leanJoints){
        this.leanJoints=true;const coach=this,P=THREE.Object3D.prototype;
        for(const bone of this.bones){
          bone.updateMatrixWorld=function(force){
            if(!coach.solving)return P.updateMatrixWorld.call(this,force);
            if(this.matrixAutoUpdate)this.updateMatrix();
            if(this.matrixWorldNeedsUpdate||force){if(this.parent)this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix);else this.matrixWorld.copy(this.matrix);this.matrixWorldNeedsUpdate=false;force=true;}
            for(const child of this.children)if(child.isBone)child.updateMatrixWorld(force);
          };
          bone.updateWorldMatrix=function(parents,children){
            if(!coach.solving||!children)return P.updateWorldMatrix.call(this,parents,children);
            // asked for from outside the solver, parents and children: someone is about to measure the parts (dream-pose.js hands)
            if(parents){coach.solving=false;try{P.updateWorldMatrix.call(this,true,true);}finally{coach.solving=true;}return;}
            P.updateWorldMatrix.call(this,false,false);for(const child of this.children)if(child.isBone)child.updateWorldMatrix(false,true);
          };
        }
      }
      const held=this.solving;this.solving=true;
      try{return work();}finally{this.solving=held;}
    }
    wholeBody(work){
      const held=this.solving;this.solving=false;
      try{this.root.updateMatrixWorld(true);return work();}finally{this.solving=held;}
    }
    update(t,technique,combo,options={}) {
      const metrics=this.bonesOnly(()=>this.solvePose(t,technique,combo,options));
      if(options.deferVisuals)this.root.updateMatrixWorld(true);else this.syncSkin();
      return metrics;
    }
    // A world-space direction in this fighter's own (choreography) space.
    localDirection(v){this.root.updateWorldMatrix(true,false);return v.clone().transformDirection(new THREE.Matrix4().copy(this.root.matrixWorld).invert());}
    solvePose(t,technique,combo,options) {
      this.mirrorSafe();
      this.renderTime=options.simulationTime??t;
      const seq=technique==='combo'?(sequences[combo]||sequences.one_two):[technique];
      const beat=t/(technique==='combo'?1.0:1.22),authored=technique==='combo'?window.BOXING_ROUTINES?.frame(t,technique,combo):null,move=authored?.move||seq[Math.floor(beat)%seq.length];
      // Trim the dead guard tail between combination punches. Individual drills
      // keep their deliberate full reset; combinations retain continuous cadence.
      const phase=authored?.phase??(beat%1)*(technique==='combo'?.86:1);
      // Pelvis leads thorax; arm follows. No hand can travel through the back.
      const envelope=(p,delay=0)=>{
        p-=delay;
        return p<.17?0:p<.40?smooth((p-.17)/.23):p<.46?1:1-smooth((p-.46)/.36);
      };
      const straight=move==='jab'||move==='cross';
      const drive=envelope(phase,.0),twist=envelope(phase,.025);
      // Exercise cadence: hips start first, relaxed hand accelerates into reach,
      // then a quicker recoil leaves a readable reset before the next repetition.
      const handPhase=phase-.055;
      // GOTR-0024: the hand leaves the guard smoothly, reaches its cruise
      // speed early and carries it into the last centimetres of the reach,
      // stopping there (on the target, or at lockout) within ~2 frames. The
      // old eased curve had slowed to ~20% of its peak where straights land.
      const cruise=(x,e=.94)=>{x=clamp(x);const a=.45,area=a/2+(e-a)+(1-e)/2;if(x<a){const u=x/a;return a*(u*u*u-u*u*u*u/2)/area;}if(x<e)return (a/2+x-a)/area;const u=(x-e)/(1-e);return (a/2+e-a+(1-e)*(u-u*u*u+u*u*u*u/2))/area;};
      // Fight straights are stopped by the target short of lockout (reach
      // controller) and stop within 6% of the time; elsewhere (shadow, bag,
      // mitts) the arm eases to lockout over 13%, which keeps the elbow path
      // continuous (tests/shoulder-motion).
      const strike=straight?(handPhase<.16?0:handPhase<.36?cruise((handPhase-.16)/.20,options.extendStraight?.94:.87):
        handPhase<.42?1:1-smooth((handPhase-.42)/(options.straightRecovery??.27))):envelope(phase,.055);
      const soloUpper=move.includes('uppercut')&&!options.uppercutBagTarget&&!options.upperWristHeight&&!options.advance;
      const prepare=smooth((phase-(soloUpper?.02:.06))/(options.loadDuration??(soloUpper?.20:.16)));
      const riseStart=options.riseStart??(soloUpper?.12:.22),riseDuration=options.riseDuration??(soloUpper?.36:.24);
      const rise=smooth((phase-riseStart)/riseDuration),bodyRise=smooth((phase-(riseStart-.025))/(riseDuration+.025));
      // Shared compact kinetic loading: coil before extension, never pull
      // the fist far behind the shoulder. A jab loads less than a cross.
      const kineticLoad=smooth((phase-.045)/.14)*(1-smooth((phase-.23)/.14));
      const kineticPower=move==='jab'?.35:move==='cross'?.75:1;

      let recover=smooth((phase-.50)/.32);
      const j=this.joints,hips=j.hips,chest=j.chest;
      let hipYaw=0,chestYaw=0,crouch=0,shift=0,forward=0,leadPivot=0,rearPivot=0;
      let trunkPitch=0,trunkRoll=0,pelvisRoll=0,shoulderLoad=0,shoulderSide=0;
      let hookState=null;
      const guardTightness=clamp(options.guardTightness||0),guardCover=clamp(options.guardCover||0);
      // GOTR-0051: how much of the bladed orthodox guard shows. Full in the guard; an action blends out of it as it
      // starts and back into it on the way home, so each technique keeps its own geometry at the strike.
      // options.stance turns it on (1) where a station uses it; off by default (demos, sparring station, mitt coach).
      const stanceWeight=(options.stance??0)*(move==='speedbag'?0:move==='guard'||move==='step'?1:1-smooth((phase-.02)/.16)*(1-smooth((phase-.56)/.28)));
      // The rear glove keeps its place at the chin unless it punches; the forward lead glove comes back to the
      // cheek for any punch (it covers while the rear hand throws) and for an active block or brace.
      const punch=['jab','hook','uppercut','cross','rear_hook','rear_uppercut'].includes(move),block=clamp(options.guardStyle?options.brace??1:options.blockCover||0);
      // Both gloves hold the compact guard only between actions; any action uses the proven technique geometry.
      // GOTR-0032/GOTR-0027 (options.cheekGuard, the Fighter in training): the striking glove leaves from its open guard
      // and comes straight back to it, and the guard glove moves to a cover point in front of the chin that is already clear
      // of the face. The old cover put both gloves inside the muzzle and the face clearance then walked them out by 15-27 cm
      // (rate-limited per tick), which swung the guard hand, put a hitch into every punch and made the uppercut jump.
      const strikeSide=punch?(['cross','rear_hook','rear_uppercut'].includes(move)?'R':'L'):'',cheekGuard=!!options.cheekGuard&&!!strikeSide&&(options.stance??0)>0;
      const held=(options.stance??0)*(1-block),leadStance=cheekGuard&&strikeSide==='L'?held:stanceWeight*(1-block),rearStance=cheekGuard&&strikeSide==='R'?held:stanceWeight*(1-block);
      this.cheekGuard=cheekGuard?(strikeSide==='L'?'R':'L'):'';
      if(cheekGuard&&move.includes('uppercut'))recover=smooth((phase-.50)/.26); // GOTR-0032: quicker snap home
      // Stagger the neutral guard; close cover still protects the cheek.
      // GOTR-0051: lead glove forward at eye/cheek height, rear glove back at the chin (orthodox guard).
      // GOTR-0051 compact guard: in the stance both gloves sit close to the face, beside the muzzle in front of the
      // cheeks (lead a little ahead at eye/cheek height, rear at the jaw), forearms upright, elbows in front of the ribs.
      const leadBase=V(lerp(-(options.guardWidth??.185),-.15,guardTightness),lerp(options.guardHeight??1.68,1.70,guardTightness),lerp(.395,.265,guardTightness)).add(V(.055,.12,.020).multiplyScalar(guardCover)),leadGuard=cheekGuard?V(-.17,1.70,.60).lerp(V(-.25,1.71,.40),1-leadStance):leadBase.clone().lerp(V(-.17,1.70,.60),leadStance);
      const rearBase=V(lerp(options.guardWidth??.18,.15,guardTightness),lerp(options.guardHeight??1.68,1.70,guardTightness),lerp(.255,.235,guardTightness)).add(V(-.055,.12,.020).multiplyScalar(guardCover)),rearGuard=cheekGuard?V(.33,1.68,.265).lerp(V(.28,1.71,.37),1-rearStance):rearBase.clone().lerp(options.cheekGuard?V(.33,1.68,.265):V(.26,1.70,.23),rearStance);
      // How far each glove currently sits from its technique guard because of the open stance (root space):
      // the fight's reach planner removes it, so a straight is planned on the line the fist will really travel.
      this.stanceShift={L:leadGuard.clone().sub(leadBase).toArray(),R:rearGuard.clone().sub(rearBase).toArray()};
      const lead=leadGuard.clone(),rear=rearGuard.clone();
      const guardElbowZ=options.guardElbowBack!=null?-options.guardElbowBack:.1;
      let leadPole=V(-.6+.10*leadStance,-1,guardElbowZ),rearPole=V(.6-.35*rearStance,-1,guardElbowZ);
      let leadTurn=0,rearTurn=0;
      const palmTarget=V(0,-1,0);
      const lateTurn=smooth((strike-.35)/.60);
      const stepState=s=>{
        const first=s===(options.stepDirection||(options.stepAdvance<0?1:-1));
        const out=clamp((phase-(first?.08:.28))/.16);
        const back=clamp((phase-(first?.78:.58))/.16);
        // A smooth zero-velocity lift at take-off/landing avoids the old sharp
        // ankle velocity change caused by a half-sine clamped at each end.
        const travel=(options.stepAdvance?options.stepAdvance*.24:.16)*(smooth(out)-smooth(back));
        return {x:options.stepDirection?options.stepDirection*travel:0,z:options.stepDirection?0:travel,lift:.028*(Math.sin(Math.PI*out)**2+Math.sin(Math.PI*back)**2)};
      };
      const drillStep=s=>{
        if(move==='guard')return {x:0,z:0,lift:0};
        if(move==='step')return stepState(s);
        // A lead jab steps with the lead foot while the rear foot remains
        // planted as the driving support. Moving both feet forward together
        // removed the visible weight transfer and made the stance skate.
        if(move==='jab'&&s===1)return {z:0,x:0,lift:0};
        // Rear cross rotates over a planted lead leg. The rear foot pivots
        // with the hip; neither foot should translate forward during the hit.
        if(move==='cross')return {z:0,x:0,lift:0};
        const lateralMove=['hook','rear_hook','slip','roll'].includes(move);
        const firstSide=move==='slip'?(options.defenceSide||1):move==='rear_hook'?1:-1;
        const first=s===firstSide;
        const closingUpper=move.includes('uppercut')&&options.advance;
        const out=clamp((phase-(first?.04:closingUpper?.24:.20))/(closingUpper?.20:.16));
        const back=clamp((phase-(first?.72:.56))/.14);
        const transfer=smooth(out)-smooth(back);
        const direction=move==='slip'?(options.defenceSide||1):move==='hook'?-1:move==='rear_hook'?1:-1;
        const length=(move==='jab'?.085:move==='cross'?.045:move.includes('uppercut')?.17:.025)+(options.advance||0);
        return {z:length*transfer,x:lateralMove?direction*.045*transfer:0,
          lift:(options.stepLift??.018)*(Math.sin(Math.PI*out)**2+Math.sin(Math.PI*back)**2)};
      };
      switch(move) {
        case 'jab':
          hipYaw=.28*drive;chestYaw=.27*twist;forward=.100*drive;crouch=.025*drive;
          shift=-.018*drive;trunkPitch=.025*drive;pelvisRoll=.010*drive;
          rearPivot=-.12*drive;
          trunkRoll=.030*twist;
          lead.lerp(V(-.10,1.72,.65),strike);leadTurn=lateTurn;
          break;
        case 'cross':
          hipYaw=-.60*drive;chestYaw=-.44*twist;shift=-.045*drive;forward=.105*drive;crouch=.030*drive;trunkPitch=.035*drive;
          rear.lerp(V(.005,1.72,.67),strike);rearTurn=lateTurn;rearPivot=-.68*drive;
          // Keep the lead glove at the cheek as the rear shoulder drives
          // forward; chin stays protected behind the lead glove.

          pelvisRoll=-.020*drive;trunkRoll=-.040*twist;
          break;
        case 'hook': case 'rear_hook': {
          const s=move==='hook'?-1:1;
          // Coil the hips and ribs BEFORE driving the strike. The glove
          // follows the body through a forward arc; it is never first parked
          // at 90 degrees and then spun around a stationary shoulder.
          const load=smooth((phase-.06)/.16)*(1-smooth((phase-.24)/.14));
          // GOTR-0032 (cheekGuard): the trainee's hip and rib turn drives the arc faster (0.15 of the action instead of 0.24)
          // and the glove starts home right after the target instead of resting on it.
          const hookBack=cheekGuard?.50:.57;
          // GOTR-0024: drive and arc carry their speed into the target (cruise).
          const driveHook=cruise((phase-.23)/(cheekGuard?.19:.24))*(1-smooth((phase-hookBack)/(cheekGuard?.18:.22)));
          const equipment=options.target||options.knuckleTarget;
          const swing=(equipment?cruise:smooth)((phase-(equipment?.19:.17))/(equipment?options.hookSwing??.32:.40));
          const active=smooth((phase-.12)/(equipment?.32:.24))*(1-smooth((phase-hookBack)/(cheekGuard?.18:.24)));
          const rotation=driveHook-.28*load;
          crouch=.035*load+.016*driveHook;
          // GOTR-0032 (cheekGuard): the lead hook turns the hips and ribs as far as the rear hook does (it also has to undo the
          // bladed guard, which ate most of its turn).
          const turnUp=cheekGuard&&s===-1?1.15:1;
          hipYaw=-s*(.48*turnUp*driveHook-.18*load);
          chestYaw=-s*(.38*turnUp*driveHook-.22*load);
          shift=-s*(.047*driveHook-.018*load);
          forward=-.025*load+.075*driveHook;
          pelvisRoll=-s*.028*rotation;trunkRoll=-s*.050*rotation;
          trunkPitch=.035*load+.020*driveHook;
          hookState={s,swing,active,rotation:driveHook,load,release:1-smooth((phase-hookBack)/(cheekGuard?.18:.24))};
          if(s===-1){leadTurn=active;leadPole.lerp(V(-1,-.35,equipment?.30:.65),active);leadPivot=(equipment?.62:.72)*driveHook-.10*load;rearPivot=.08*driveHook;}
          else {rearTurn=active;rearPole.lerp(V(1,-.35,equipment?.30:.65),active);rearPivot=-(equipment?.62:.72)*driveHook+.10*load;leadPivot=-.08*driveHook;}

          break;
        }
        case 'uppercut': case 'rear_uppercut': {
          const s=move==='uppercut'?-1:1;
          const active=prepare*(1-recover),up=bodyRise*(1-recover);
          const loaded=prepare*(1-bodyRise)*(1-recover);
          // GOTR-0088 Sunday Punch: upperDip deepens the knee dip and the coil (1 = the normal Uppercut), upperDrive adds the
          // leg drive: hips rise past the stance as the rear heel comes up, the trunk rises and opens behind the punch.
          const dip=options.upperDip??1,driveUp=options.upperDrive??0,pitch=options.upperPitch??1,lean=options.upperLean??0;
          hipYaw=s*(soloUpper?.13:.14)*loaded*dip-s*(soloUpper?.22:.22)*up*(1+.45*driveUp);chestYaw=s*(soloUpper?.18:.20)*loaded*dip-s*(soloUpper?.24:.25)*up*(1+.40*driveUp);
          crouch=.19*loaded*dip+.035*up*(1-driveUp)-.045*driveUp*up;forward=-.095*loaded*(1+.4*(dip-1))+.11*up*(1+.35*driveUp);
          shift=s*.035*loaded*dip-s*.025*up;
          pelvisRoll=-s*.035*loaded*dip+s*.020*up;
          trunkPitch=.16*loaded*dip*pitch-.085*up*(1+.9*driveUp);
          trunkRoll=-s*.10*loaded*(1+lean)+s*.065*up;
          shoulderLoad=loaded;shoulderSide=s;
          palmTarget.set(0,0,-1);
          // Three distinct phases: settle under the target, drive upward with
          // extending legs, then recover to cheek without a second scoop.
          // Wrist trajectory is resolved once, below, after the live shoulder
          // and moving cheek positions are available.
          if(s===-1){leadTurn=up;leadPole.lerp(V(soloUpper?-.65:-.8,soloUpper?-.30:-1,soloUpper?.65:.10),active);leadPivot=.36*up;}
          else {rearTurn=up;rearPole.lerp(V(soloUpper?.65:.8,soloUpper?-.30:-1,soloUpper?.65:.10),active);rearPivot=-.36*up;}
          break;
        }
        case 'speedbag': {
          const circle=Math.sin(phase*Math.PI*2),lift=Math.cos(phase*Math.PI*2);
          lead.set(-.14,1.76+.075*lift,.58+.075*circle);rear.set(.14,1.76-.075*lift,.58-.075*circle);
          leadTurn=.35;rearTurn=.35;hipYaw=.045*circle;chestYaw=.075*circle;forward=.025;
          crouch=.012*(1-lift);rearPivot=-.06*(1-circle);break;
        }
        case 'slip': {
          const side=options.defenceSide||1;shift=side*.11*drive;crouch=.048*drive;hipYaw=-side*.12*drive;chestYaw=-side*.18*twist;
          trunkRoll=-side*.15*drive;pelvisRoll=-side*.030*drive;forward=-.022*drive;break;
        }
        case 'roll': {
          const q=smooth(clamp((phase-.12)/.72));
          const travel=Math.sin(q*Math.PI*2)*(options.defenceSide||1);
          shift=.100*travel;crouch=(options.duckDepth||.22)*Math.sin(q*Math.PI);
          hipYaw=-.12*travel;chestYaw=-.16*travel;
          trunkRoll=-.085*travel;pelvisRoll=-.025*travel;trunkPitch=.020*Math.sin(q*Math.PI);break;
        }
        case 'step': {
          const l=stepState(-1),r=stepState(1),transfer=(l.lift-r.lift)/.028;
          forward=(l.z+r.z)/2;crouch=.030*smooth(phase/.08)*(1-smooth((phase-.94)/.06));
          shift=(l.x+r.x)/2+.012*transfer;pelvisRoll=-.018*transfer;trunkRoll=.012*transfer;
          hipYaw=.035*transfer;chestYaw=-.025*transfer;break;
        }
      }
      // A longer fight punch transfers support forward and rolls the
      // striking shoulder with the existing planted-foot solver.
      const extendedDrive=clamp(options.bodyReach||0);
      if(extendedDrive){
        forward+=.072*extendedDrive;
        trunkPitch+=.080*extendedDrive;
        crouch+=.023*extendedDrive;
        const sign=['cross','rear_hook','rear_uppercut'].includes(move)?-1:1;
        hipYaw+=sign*.028*extendedDrive;chestYaw+=sign*.054*extendedDrive;
      }
      if(options.contactReturn){
        const remaining=1-options.contactReturn.blend;
        hipYaw*=remaining;chestYaw*=remaining;forward*=remaining;crouch*=remaining;
        trunkPitch*=remaining;trunkRoll*=remaining;pelvisRoll*=remaining;
      }
      // Orthodox guard is slightly bladed. Starting square made every punch
      // look like an isolated arm demonstration instead of boxing footwork.
      const settling=Math.sin(Math.PI*phase/(technique==='combo'?.86:1))**2;
      crouch+=.004*settling*(1-drive);
      if(move!=='step')crouch+=.016*smooth(phase/.04)*(1-smooth((phase-.72)/.14));
      // Close distance for bent-arm work by stepping the feet in sequence.
      // The pelvis follows the support midpoint instead of sliding the root.
      let approach=0;
      if(options.advance){
        const l=drillStep(-1),r=drillStep(1);
        const length=(move==='jab'?.085:move==='cross'?.045:move.includes('uppercut')?.17:.025)+options.advance;
        approach=(l.z+r.z)*.5*options.advance/length;
        forward+=approach;
        // Uppercuts already author a knee dip; do not add a second lunge dip.
        if(!move.includes('uppercut'))crouch+=Math.abs(l.z-r.z)*.21;
      }
      // Equipment punches commit the pelvis and back before shoulder extension.
      // Modes author body drive alongside their calibrated contact targets.
      // GOTR-0024: a blocked blow drives the struck glove back and down
      // towards the chin and rocks the shoulders, then the guard recovers.
      const guardJolt=options.hitReaction?.part==='guard'?clamp(options.hitReaction.amount||0):0;
      if(guardJolt>0){const struck=(options.hitReaction.side||1)<0?lead:rear,other=struck===lead?rear:lead;struck.add(V(0,-.018,-.065).multiplyScalar(guardJolt));other.add(V(0,-.006,-.022).multiplyScalar(guardJolt));trunkPitch-=.045*guardJolt;forward-=.022*guardJolt;chestYaw+=(options.hitReaction.side||1)*.05*guardJolt;}
      const power=options.power||1;
      hipYaw*=power;chestYaw*=power;forward*=power;
      crouch+=options.stanceDrop||0;
      trunkPitch+=(power-1)*.14*drive;
      crouch+=(options.levelChange||0)*drive;
      const through=(options.contactDrive||0)*strike;
      forward+=through;crouch+=through*.32;
      const brace=(options.brace||0)*(move==='guard'?1:drive)+(options.hitReaction?.part==='guard'?(options.hitReaction.amount||0)*.30:0),recoil=options.recoil||0;
      const braceMotion=move==='guard'&&guardCover?Math.max(0,options.hitReaction?.amount||0)*.30:brace;
      crouch+=braceMotion*.022+recoil*.38;forward-=braceMotion*.014+recoil;trunkPitch+=braceMotion*.020-recoil*.8;
      const hit=options.hitReaction||{},hurt=Math.max(0,Math.min(1,hit.amount||0));
      this.surfaceDent=hit.surfacePoint?{point:hit.surfacePoint,normal:hit.surfaceNormal,depth:(hit.part==='body'?.025:.014)*hurt}:null;
      const risingHit=hit.part==='head'?Math.max(0,hit.direction?.[1]??(hit.move?.includes('uppercut')?.8:0)):0;
      if(hit.part==='body'){crouch+=.065*hurt;trunkPitch+=.25*hurt;forward-=.055*hurt;if(hit.move?.includes('uppercut')){crouch+=.035*hurt;trunkPitch-=.16*hurt;forward-=.075*hurt;}}
      else if(hit.part==='head'){trunkPitch-=.085*hurt;forward-=.075*hurt;trunkRoll+=(hit.side||1)*.045*hurt;if(hit.move?.includes('uppercut')){trunkPitch-=.09*hurt;forward-=.03*hurt;}}
      else if((hit.part==='shoulder'||hit.part==='arm')){chestYaw+=(hit.side||1)*.13*hurt;forward-=.025*hurt;}
      const presentation=options.presentation;
      this.celebrationSmile.visible=presentation?.mode==='winner';
      if(presentation?.mode==='loser'){crouch+=.025;trunkPitch+=.08;}
      if(options.down){crouch+=.40*options.down;trunkPitch+=.20*options.down;forward-=.04*options.down;}
      if(['jab','cross','hook','rear_hook'].includes(move)) {
        forward-=(straight?.003:.020)*kineticLoad*kineticPower;
        crouch+=.015*kineticLoad*kineticPower;
      }
      // GOTR-0051: bladed orthodox stance in the guard (pelvis ~10 deg, chest ~33 deg lead side forward; the turn sits in the thorax so the cross keeps its drive).
      hipYaw+=.12+.05*stanceWeight*(1-block);chestYaw+=.08;const blade=.33*stanceWeight*(1-block);
      hips.position.set(shift,.935-crouch,forward);
      hips.rotation.set(0,hipYaw,pelvisRoll);
      // Spread the thoracic turn over the back instead of rotating a rigid chest.
      j.spine.rotation.set(.045+trunkPitch*.55,chestYaw*.30,trunkRoll*.60);
      // The blade turns the ribcage, not the belly (belt and shorts stay on the pelvis line).
      chest.rotation.set(.025+trunkPitch*.45,chestYaw*.70+blade,trunkRoll*.40);
      j.neck.position.copy(this.neckRest).add(V(0,Math.min(.045,.055*risingHit*hurt),0));
      j.neck.rotation.set(0,0,0);
      // Eyes remain on the opponent, chin tucked, rather than spinning with the chest.
      j.head.rotation.set(.07-trunkPitch*.65,-(hipYaw+chestYaw+blade)*.90,-(trunkRoll+pelvisRoll)*.65);
      if(move==='uppercut'||move==='rear_uppercut'){
        // Head travels with the loading shoulder and rising spine; do not
        // counter-rotate away the entire upper-body wind-up.
        const coil=prepare*(1-bodyRise)*(1-recover);
        const launch=bodyRise*(1-recover)*(1-(options.contactReturn?.blend||0));
        const side=move==='uppercut'?-1:1;
        j.neck.rotation.set(.06*coil-.04*launch,side*.09*coil-side*.07*launch,side*.08*coil);
        j.head.rotation.x+=.08*coil-.06*launch;
        j.head.rotation.y=-(hipYaw+chestYaw+blade)-j.neck.rotation.y;
        j.head.rotation.z+=side*.085*coil-side*.07*launch;
      }
      // Keep the chin behind the lead shoulder through jab extension.
      j.head.rotation.x+=((options.chinTuck||0)*drive+(straight?.045*strike:0));
      // GOTR-0024: the head snaps along the line of the blow: straights and
      // uppercuts lift the chin, hooks turn and tilt it away.
      if(hit.part==='head'){const hook=hit.move?.includes('hook'),upper=hit.move?.includes('uppercut');j.head.rotation.x-=(upper?.34:hook?.14:.28)*hurt;j.head.rotation.y-=(hit.side||1)*(upper?.07:hook?.34:.16)*hurt;j.neck.rotation.z+=(hit.side||1)*(hook?.13:.07)*hurt;}
      if(hit.part==='body')j.head.rotation.x+=.10*hurt;
      j.head.rotation.x+=(options.down||0)*.25;
      if(presentation){
        if(presentation.mode==='loser')j.head.rotation.x+=.40;
        else if(presentation.mode==='winner'){j.head.rotation.y+=Math.sin(t*3.8)*.18;j.head.rotation.x-=.05+.035*Math.sin(t*5);}
      }
      // Track the opponent in arena space through the uppercut's hip/neck
      // coil. Euler cancellation in the rotated torso drifted the gaze sideways.
      if(move.includes('uppercut')&&!hurt&&!presentation&&!options.down){
        const coil=prepare*(1-bodyRise)*(1-recover),side=move==='uppercut'?-1:1;
        this.orient(j.head,new THREE.Quaternion().setFromEuler(new THREE.Euler(.09+.03*coil,0,side*.03*coil)));
      }
      // Scapular elevation/protraction of the striking shoulder protects the chin.
      const leftStrike=(move==='hook'?hookState.rotation:move==='jab'?twist:move==='uppercut'?strike:0)*(options.contactReturn?.side==='L'?1-options.contactReturn.blend:1);
      const rightStrike=(move==='rear_hook'?hookState.rotation:move==='cross'?twist:move==='rear_uppercut'?strike:0)*(options.contactReturn?.side==='R'?1-options.contactReturn.blend:1);
      const reachShoulder=(straight?.095:hookState?.085:move.includes('uppercut')?.055:.045)+.039*extendedDrive;
      const shoulderCover=(move.includes('uppercut')?.005:.055)+(options.shoulderCover||0);
      j.armL.position.set(-.30+.012*leftStrike,.26+shoulderCover*leftStrike,reachShoulder*leftStrike-.012*rightStrike);
      j.armR.position.set(.30-.012*rightStrike,.26+shoulderCover*rightStrike,reachShoulder*rightStrike-.012*leftStrike);
      if((hit.part==='shoulder'||hit.part==='arm'))j[hit.side<0?'armL':'armR'].position.y-=.055*hurt;
      if(shoulderSide){
        const striking=j[shoulderSide===-1?'armL':'armR'];
        const coil=prepare*(1-bodyRise)*(1-recover);
        const launch=bodyRise*(1-recover)*(1-(options.contactReturn?.blend||0));
        striking.position.y-=.065*coil;
        striking.position.z-=.065*coil;
        striking.position.z+=.015*launch;
      }
      this.tail.rotation.y= -.16*hipYaw+Math.sin((options.simulationTime??t)*2.2)*.025;
      const footTargets=[],footPlans=[];
      for(const s of [-1,1]) {
        const side=s===-1?'L':'R',pivot=s===-1?leadPivot:rearPivot;
        // GOTR-0051: in the guard the rear heel is slightly up (weight on the ball of the rear foot).
        const lift=Math.abs(pivot)*.35+(side==='R'?(options.down||0)*.30+.09*stanceWeight*(1-block):0)+(options.upperDrive&&move.includes('uppercut')?options.upperDrive*(side==='R'?.62:.16)*bodyRise*(1-recover):0);
        const footQ=new THREE.Quaternion().setFromEuler(new THREE.Euler(lift,pivot,0,'YXZ'));
        // A rigid boot pivots at the forward sole contact. Using the mid-foot
        // here drove the long toe through the floor whenever the heel rose.
        const step=drillStep(s);let footTurn=0,ringCorrection=V();
        if(options.ringStep){
          const {phase:p,ease,delta,weight=1}=options.ringStep;
          // One foot transfers at a time. Root displacement is cancelled for
          // the supporting foot, so the canvas contact remains planted.
          const first=options.ringStep.first??(Math.abs(delta[2])>=Math.abs(delta[0])?(delta[2]>=0?-1:1):(delta[0]>=0?1:-1));
          const q=clamp((p-(s===first?0:.5))/.5),swing=smooth(q);
          footTurn=(options.ringStep.turn||0)*(swing-ease)*weight;ringCorrection.set(delta[0]*(swing-ease)*weight,0,delta[2]*(swing-ease)*weight);
          step.x+=delta[0]*(swing-ease)*weight;step.z+=delta[2]*(swing-ease)*weight;
          step.lift=Math.max(step.lift,.045*Math.sin(Math.PI*q)**2*weight);
        }
        const width=options.stanceWidth??.47,depth=options.stanceDepth??.44;
        const contact=V(s*width/2+step.x,.015,(s===-1?.24:-.20)+(s===-1?1:-1)*(depth-.44)/2+.215+step.z-(side==='R'?(options.down||0)*.40:0));
        if(footTurn){contact.sub(ringCorrection).applyAxisAngle(V(0,1,0),footTurn).add(ringCorrection);footQ.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0,1,0),footTurn));}
        // Fight support anchors participate in the existing pelvis reach
        // calculation below; correcting a planted ankle only after posing
        // can demand a leg longer than its fixed bones.
        if(options.plantedContacts?.[side]&&step.lift<1e-7)contact.fromArray(options.plantedContacts[side]);
        const ankle=contact.clone().add(V(0,.102,-.215).applyQuaternion(footQ));
        ankle.y+=step.lift;
        const kneePole=V(s*.07,0,1).applyAxisAngle(V(0,1,0),pivot*.65);
        footPlans.push({side,pivot,footQ,step,contact,ankle,kneePole});
      }
      if(extendedDrive>.001||options.stanceWidth||options.ringStep||move.includes('uppercut')||hurt>0){
        // A wider planted stance needs a little more knee flexion when a foot
        // steps ahead of the hips. Find support for both feet before solving
        // either leg; moving the pelvis after the first solve causes skating.
        this.root.updateMatrixWorld(true);let supportedY=hips.position.y;
        for(const {side,ankle} of footPlans){
          const start=this.point(j['thigh'+side]),reach=j['knee'+side].position.length()+j['foot'+side].position.length()-(options.legReachMargin??.002);
          const dx=start.x-ankle.x,dz=start.z-ankle.z,vertical=Math.sqrt(Math.max(.001,reach*reach-dx*dx-dz*dz));
          supportedY=Math.min(supportedY,hips.position.y+ankle.y+vertical-start.y);
        }
        hips.position.y=supportedY;this.root.updateMatrixWorld(true);
      }
      for(const {side,pivot,footQ,step,contact,ankle,kneePole} of footPlans){
        const err=this.solve(j['thigh'+side],j['knee'+side],j['foot'+side],ankle,kneePole);
        this.orient(j['foot'+side],footQ);
        // The sole follows the foot, while the boot collar follows the shin.
        // A rigid upright collar let the animated calf pass through the leather.
        const shin=this.point(j['knee'+side]).sub(ankle).normalize().applyQuaternion(footQ.clone().invert());
        j['foot'+side].userData.bootAnkle.quaternion.setFromUnitVectors(V(0,1,0),shin);
        footTargets.push({side,error:err,ankle:ankle.toArray(),pivot,lift:step.lift,contact:contact.toArray()});
      }
      // Guard follows the head during defensive movement; strike endpoints stay in opponent space.
      const guardShift=V(shift,(hips.position.y-.935),forward);
      lead.add(guardShift);rear.add(guardShift);
      this.root.updateMatrixWorld(true);
      const headPosition=this.point(j.head);
      if(!this.guardHead)this.guardHead=headPosition.clone();
      const headShift=headPosition.clone().sub(this.guardHead);
      // The defending hand follows the moving cheek, not just pelvis height.
      if(!['jab','hook','uppercut','speedbag'].includes(move))lead.copy(leadGuard.clone().add(headShift));
      if(!['cross','rear_hook','rear_uppercut','speedbag'].includes(move))rear.copy(rearGuard.clone().add(headShift));
      // The free glove stays at cheek level during the lead jab, not at chest height.

      if(brace&&!guardCover){const held=move==='guard';lead.add(V(held?.055:.035,held?.12:.105,held?.020:-.015).multiplyScalar(brace));rear.add(V(held?-.055:-.035,held?.12:.105,held?.020:-.015).multiplyScalar(brace));}
      if(move==='guard'&&options.guardStyle){
        const style=options.guardStyle,cover=smooth(phase/.12)*(1-smooth((phase-.80)/.20));
        if(style==='body'){lead.add(V(.09,-.40,.055).multiplyScalar(cover));rear.add(V(-.09,-.40,.055).multiplyScalar(cover));}
        else if(style==='high'&&options.playerGuard){lead.add(V(.042,.115,.035).multiplyScalar(cover));rear.add(V(-.042,.125,.040).multiplyScalar(cover));}
        else if(style==='left'){lead.add(V(-.14,.020,-.18).multiplyScalar(cover));leadPole.lerp(V(-.10,-1,.60),cover).normalize();}
        else if(style==='right'){rear.add(V(.14,.020,-.15).multiplyScalar(cover));rearPole.lerp(V(.10,-1,.60),cover).normalize();}
        else if(style==='parry')rear.add(V(-.055,.025,.075).multiplyScalar(cover));
      }
      // Uppercut endpoint is measured from the LIVE striking shoulder,
      // not a fixed world-space coordinate near the lion's own chin.
      // Keep the glove in front of the face through the rising impact phase.
      if(move==='uppercut'||move==='rear_uppercut'){
        const side=move==='uppercut'?'L':'R';
        const hand=side==='L'?lead:rear;
        const shoulder=this.point(j['arm'+side]);
        const reach=j['elbow'+side].position.length()+j['hand'+side].position.length();
        const noseHeight=this.point(j.head).y+.103;
        const target=options.uppercutBagTarget?V(...options.uppercutBagTarget):V(side==='L'?-.035:.035,noseHeight-(side==='L'?.148:.143),shoulder.z+Math.min(.40,reach*(side==='L'?.55:.58)));
        if(soloUpper){
          // Solve the endpoint for a nearly upright forearm. A long forward
          // endpoint plus a tucked elbow made the finish look bent sideways
          // from oblique cameras even though the wrist bone was straight.
          const axis=V(side==='L'?.055:-.055,.988,.14).normalize();
          const lower=j['hand'+side].position.length(),upper=j['elbow'+side].position.length();
          const dx=target.x-axis.x*lower-shoulder.x,dy=target.y-axis.y*lower-shoulder.y;
          target.z=shoulder.z+axis.z*lower+Math.sqrt(Math.max(.0036,upper*upper-dx*dx-dy*dy));
        }
        const guard=(side==='L'?leadGuard:rearGuard).clone().add(headShift);
        const load=(options.upperLoad?V(...options.upperLoad):V(side==='L'?-.23:cheekGuard?.36:.23,options.upperLoadHeight??1.18,options.uppercutBagTarget?.08:.36)).add(guardShift);
        const release=options.uppercutBagTarget?smooth((phase-.49)/.25):recover;
        // One continuous load/rise/recovery path. A second endpoint blend
        // pulled the wrist in opposite directions during guard recovery.
        hand.copy(guard).lerp(load,prepare).lerp(target,rise).lerp(guard,release);
      }
      // Straight punches use almost the full arm reach after torso rotation.
      // A fixed short wrist endpoint left the elbow folded and knuckles pointing
      // upward even at impact. Keep a small bend rather than locking the joint.
      if(move==='jab'||move==='cross') {
        const side=move==='jab'?'L':'R',hand=side==='L'?lead:rear;
        const shoulder=this.point(j['arm'+side]);
        const direction=V(side==='L'?-.08:.02,options.strikeHeight??1.74,shoulder.z+.66).sub(shoulder).normalize();
        const reach=j['elbow'+side].position.length()+j['hand'+side].position.length()-.0015;
        const target=shoulder.addScaledVector(direction,reach);
        hand.copy((side==='L'?leadGuard:rearGuard).clone().add(guardShift)).lerp(target,strike);
      }
      if(hookState) {
        const {s,swing,active,load}=hookState,side=s===-1?'L':'R',hand=s===-1?lead:rear;
        const shoulder=this.point(j['arm'+side]);
        const fitted=Boolean(options.target||options.knuckleTarget);
        // Compact pre-load in front of the chest, then a continuous forward
        // and across-body arc driven by the rotating hips and rib cage.
        // Elbow flexion evolves with the swing instead of snapping to 90°.
        const radius=lerp(.34,.47,swing);
        const direction=V(s*(.58-(fitted ? .95 : 1.1)*swing),-.10+.14*swing,.65+.40*swing).normalize();
        const height=fitted?lerp(1.61,options.strikeHeight??1.75,swing):1.675;
        const dy=clamp(height-shoulder.y,-radius*.75,radius*.75);
        const target=shoulder.clone().addScaledVector(direction,Math.sqrt(Math.max(.01,radius*radius-dy*dy)));
        target.y=shoulder.y+dy;
        // Keep the compact chamber in front of the chest while the rear
        // shoulder coils back. A smooth floor avoids a clipped wrist path.
        const front=target.z-.235;
        if(!fitted)target.z=.235+.5*(front+Math.sqrt(front*front+.0004));
        const chamber=hand.clone().add(V(s*.035,fitted?-.025:-.005,fitted?-.015:.15));
        hand.lerp(chamber,load).lerp(target,active);
        // GOTR-0032 (cheekGuard): where the authored arc ends, so the knuckle fit below can shift the whole arc onto the
        // target by a fixed offset instead of pulling the wrist in by a growing fraction (which braked the glove).
        // The arc is fitted at 3/4 of the swing: the glove meets the target while the arc still sweeps on (follow-through).
        if(cheekGuard&&options.knuckleTarget){const fit=hookFit,r1=lerp(.34,.47,fit),end=V(s*(.58-.95*fit),-.10+.14*fit,.65+.40*fit).normalize(),h1=lerp(1.61,options.strikeHeight??1.75,fit),dy1=clamp(h1-shoulder.y,-r1*.75,r1*.75);
          hookState.arcEnd=shoulder.clone().addScaledVector(end,Math.sqrt(Math.max(.01,r1*r1-dy1*dy1)));hookState.arcEnd.y=shoulder.y+dy1;}
      }
      // Target practice adapts reach to the physical target. Keep the existing
      // loading, footwork and body drive; constrain the wrist to arm length.
      if(options.target&&['jab','cross','hook','rear_hook'].includes(move)){
        const side=['cross','rear_hook','rear_uppercut'].includes(move)?'R':'L';
        const hand=side==='L'?lead:rear,shoulder=this.point(j['arm'+side]);
        const aim=V(...options.target).add(V(0,0,approach+through)),delta=aim.sub(shoulder);
        const reach=j['elbow'+side].position.length()+j['hand'+side].position.length()-(options.armReachMargin??.002);
        const endpoint=shoulder.add(delta.clampLength(0,reach));
        const amount=straight?strike:hookState?hookState.rotation:rise*(1-recover);
        hand.lerp(endpoint,amount);
      }
      if(options.knucklePlanner&&['jab','cross','hook','rear_hook'].includes(move)){
        const side=['cross','rear_hook','rear_uppercut'].includes(move)?'R':'L',plan=options.knucklePlanner(this.point(j['arm'+side]));
        options.knuckleTarget=plan.point.toArray();options.strikeDirection=plan.direction.toArray();
      }
      if(presentation){
        lead.copy(V(-.22,1.10,.18).add(guardShift));rear.copy(V(.22,1.10,.18).add(guardShift));
        const lift=presentation.raise||0,side=presentation.side||'R',hand=side==='L'?lead:rear;
        // GOTR-0098: the raised arm goes straight up from its own shoulder beside the head (elbow almost straight), not
        // across the body to a fixed point.
        const sh=this.point(j['arm'+side]),reach=(j['elbow'+side].position.length()+j['hand'+side].position.length())*.975;
        // arm-fixes: the wrist travels on an arc round the shoulder, out to the side (toward the referee who holds it) and up,
        // with the arm opening steadily; a straight line from the guard to the top passed beside the shoulder with the elbow
        // folded shut (150 deg) and the elbow swung from down through out to behind (up to 20 deg per frame). The elbow
        // points out to the side all the way, so the little bend left at the top brings the fist over the head.
        if(lift>0){
          const s=side==='L'?-1:1,u=smooth(lift),d0=hand.clone().sub(sh),n0=d0.clone().normalize(),top=V(s*.09,Math.sqrt(reach*reach-.009),.03),nT=top.clone().normalize(),nM=V(s*.78,.42,.30).normalize();
          const slerp=(a,b,k)=>{const th=Math.acos(clamp(a.dot(b),-1,1)),sn=Math.sin(th);return sn<1e-4?a.clone().lerp(b,k).normalize():a.clone().multiplyScalar(Math.sin((1-k)*th)/sn).addScaledVector(b,Math.sin(k*th)/sn);};
          const dir=slerp(slerp(n0,nM,u),slerp(nM,nT,u),u).normalize(); // a spherical Bezier: an even sweep, no fast middle
          hand.copy(sh).addScaledVector(dir,d0.length()+(top.length()-d0.length())*smooth(Math.min(1,lift*1.25)));
          // one fixed pole for the whole lift (out, down, a little back): it reads as "down" while the arm is out to the side
          // and as "out" once the arm is up, so the elbow never swings through behind the shoulder
          const pole=side==='L'?leadPole:rearPole;pole.normalize().lerp(V(s*.65,-1,-.15).normalize(),smooth(Math.min(1,lift*3))).normalize();
        }
        leadTurn=rearTurn=.35;
      }
      if(move==='speedbag'&&options.speedBagTargets){
        if(options.speedBagTargets.L)lead.copy(leadGuard.clone().add(headShift)).lerp(V(...options.speedBagTargets.L),options.speedBagWeight??1);
        if(options.speedBagTargets.R)rear.copy(rearGuard.clone().add(headShift)).lerp(V(...options.speedBagTargets.R),options.speedBagWeight??1);
      }
      // Targets beyond the moving shoulder's reach must stay on the arm's
      // reachable sphere; never stretch the elbow to follow a swinging bag.
      if(move.includes('uppercut')||(move==='speedbag'&&options.limitSpeedReach)||hurt>0)for(const [side,hand] of [['L',lead],['R',rear]]){
        const shoulder=this.point(j['arm'+side]);
        const reach=j['elbow'+side].position.length()+j['hand'+side].position.length()-.002;
        hand.copy(shoulder.clone().add(hand.clone().sub(shoulder).clampLength(foldedArmReach(j['elbow'+side].position.length(),j['hand'+side].position.length()),reach)));
      }
      if(move.includes('uppercut')){
        const side=move==='uppercut'?'L':'R',hand=side==='L'?lead:rear;
        const shoulder=this.point(j['arm'+side]);
        // Aim the bend plane below the fist and slightly ahead of it. A
        // fixed world pole flipped the forearm as the wrist crossed its axis.
        const axis=V(side==='L'?.055:-.055,.988,.14).normalize();
        const pole=hand.clone().addScaledVector(axis,-j['hand'+side].position.length()).sub(shoulder);
        pole.normalize();
        if(side==='L')leadPole.normalize().lerp(pole,rise*(1-recover)).normalize();else rearPole.normalize().lerp(pole,rise*(1-recover)).normalize();
      }
      if(move.includes('uppercut')&&Number.isFinite(options.simulationTime)){
        const side=move==='uppercut'?'L':'R',hand=side==='L'?lead:rear,pole=side==='L'?leadPole:rearPole;
        const guided=this.guideAim(side,move,hand,pole,options.simulationTime,options.uppercutBagTarget?'heavy':'target');
        pole.copy(guided);
      }
      // The compact guard is close to the shoulders: never ask for a wrist inside the folded-arm limit.
      // (GOTR-0027: the offset is taken before the wrist is moved; copying the shoulder first collapsed the wrist onto the
      // shoulder for a tick whenever this limit applied, a 0.5 m pop of the lead uppercut in rapid sequences.)
      if(leadStance>0)for(const [side,hand] of [['L',lead],['R',rear]]){this.root.updateMatrixWorld(true);const shoulder=this.point(j['arm'+side]),near=foldedArmReach(j['elbow'+side].position.length(),j['hand'+side].position.length())+.006,d=hand.distanceTo(shoulder);if(d<near&&d>1e-6){const arm=hand.clone().sub(shoulder);hand.copy(shoulder).addScaledVector(arm,near/d);}}
      // GOTR-0032 (cheekGuard): the guard and the chambered fist stay on the arm's reach while the trunk turns hard.
      if(cheekGuard)for(const [side,hand] of [['L',lead],['R',rear]]){this.root.updateMatrixWorld(true);const shoulder=this.point(j['arm'+side]),reach=j['elbow'+side].position.length()+j['hand'+side].position.length()-.003,arm=hand.clone().sub(shoulder);if(arm.length()>reach)hand.copy(shoulder).add(arm.setLength(reach));}
      let le=this.solve(j.armL,j.elbowL,j.handL,lead,leadPole);
      let re=this.solve(j.armR,j.elbowR,j.handR,rear,rearPole);
      const gloves=[this.orientGlove('L',leadTurn,palmTarget),this.orientGlove('R',rearTurn,palmTarget)];
      if(options.knuckleTarget&&['jab','cross','hook','rear_hook'].includes(move)){
        const index=['cross','rear_hook','rear_uppercut'].includes(move)?1:0,side=index?'R':'L',hand=index?rear:lead,pole=index?rearPole:leadPole;
        const amount=clamp(straight?strike:hookState?hookState.rotation:rise*(1-recover));
        const planStraight=straight&&options.planStraight;
        // Solve the complete striking pose first, then interpolate the wrist
        // from guard. Blending three feedback corrections during extension
        // made a straight punch wind its elbow around the shoulder.
        const targetHand=planStraight?V(...options.knuckleTarget).addScaledVector(V(...options.knuckleTarget).sub(this.point(j['arm'+side])).normalize(),-.204):hand;
        // The strike envelope already has zero endpoint velocity. A cube-root
        // easing here had an infinite slope at full extension and snapped IK.
        let weight=planStraight?1:amount;
        // GOTR-0032 (cheekGuard): fitted hooks move the authored arc onto the target by one offset that grows with the
        // swing, so the glove keeps the arc's speed into the mitt or bag (the fraction fit braked it to a stop on contact).
        if(hookState?.arcEnd){const wrist=this.point(j['hand'+side]),offset=V(...options.knuckleTarget).sub(hookState.arcEnd).sub(V(...gloves[index].strikePoint).sub(wrist));
          const u=clamp(hookState.swing/hookFit);targetHand.addScaledVector(offset,(1-(1-u)*(1-u))*hookState.release);weight=0;}
        let targetPole=pole;
        for(let iteration=0;iteration<3;iteration++){
          if(!planStraight||iteration)targetHand.addScaledVector(V(...options.knuckleTarget).sub(V(...gloves[index].strikePoint)),weight);
          const shoulder=this.point(j['arm'+side]),reach=j['elbow'+side].position.length()+j['hand'+side].position.length()-(hookState?Math.max(.04,options.armReachMargin??.002):(options.armReachMargin??.002));
          targetHand.copy(shoulder.clone().add(targetHand.clone().sub(shoulder).clampLength(0,reach)));
          // Fight intent reaches along the aim ray; actual contact still stops
          // the glove in the arena solver. Keep a small unlocked elbow margin.
          if(planStraight&&options.extendStraight)targetHand.copy(shoulder.clone().add(targetHand.clone().sub(shoulder).normalize().multiplyScalar(reach)));
          let preferred=pole;
          if(options.strikeDirection&&hookState){
            const axis=targetHand.clone().sub(shoulder).normalize();
            const authored=pole.clone().addScaledVector(axis,-pole.dot(axis)).normalize();
            const desired=targetHand.clone().addScaledVector(V(...options.strikeDirection),-j['hand'+side].position.length()).sub(shoulder).normalize();
            desired.addScaledVector(axis,-desired.dot(axis));
            const confidence=smooth((desired.length()-.06)/.30);
            if(desired.lengthSq()>1e-8){desired.normalize();
              // Keep a useful authored elbow plane when the normal target is
              // collinear or would put the elbow on the opposite side.
              const anatomical=smooth((authored.dot(desired)+.15)/.50);
              preferred=authored.lerp(desired,amount*.85*confidence*anatomical).normalize();
            }
          }
          targetPole=preferred;
          const error=this.solve(j['arm'+side],j['elbow'+side],j['hand'+side],targetHand,preferred);if(index)re=error;else le=error;
          gloves[index]=this.orientGlove(side,index?rearTurn:leadTurn,palmTarget);
        }
        if(hookState&&Number.isFinite(options.simulationTime)){
          targetPole=this.guideAim(side,move,targetHand,targetPole,options.simulationTime,options.knucklePlanner?'heavy':'target');
          const error=this.solve(j['arm'+side],j['elbow'+side],j['hand'+side],targetHand,targetPole);if(index)re=error;else le=error;
          gloves[index]=this.orientGlove(side,index?rearTurn:leadTurn,palmTarget);
        }
        if(planStraight){
          const ready=(index?rearGuard:leadGuard).clone().add(guardShift),shoulder=this.point(j['arm'+side]);
          // Keep the loaded fist in front of the protracting shoulder. Passing
          // behind it makes the elbow orbit a near-vertical IK axis at launch.
          // GOTR-0027 (cheekGuard): a smooth maximum; the hard one switched on mid-drive and doubled the fist's speed in a tick.
          if(cheekGuard){const d=shoulder.z+.12-ready.z;ready.z+=.5*(d+Math.sqrt(d*d+.0036));}else ready.z=Math.max(ready.z,shoulder.z+.12);
          // GOTR-0032 (cheekGuard): from the open guard the fist first gets onto the shoulder-target line and then drives
          // along it (the sideways part of the start offset closes quadratically), so it lands on a long arm instead of
          // arriving at an angle with the elbow still bent.
          // (Out only: the way home is the plain line, which keeps the returning glove beside the face.)
          if(cheekGuard&&handPhase<.42){const line=targetHand.clone().sub(shoulder).normalize(),off=ready.clone().sub(targetHand),along=line.clone().multiplyScalar(off.dot(line));
            hand.copy(targetHand).addScaledVector(along,1-amount).addScaledVector(off.sub(along),(1-amount)*(1-amount));}
          else hand.copy(ready).lerp(targetHand,amount);
          {const near=foldedArmReach(j['elbow'+side].position.length(),j['hand'+side].position.length())+.006,d=hand.distanceTo(shoulder);if(leadStance>0&&d<near){const dx=hand.x-shoulder.x,dy=hand.y-shoulder.y;hand.z=Math.max(hand.z,shoulder.z+Math.sqrt(Math.max(0,near*near-dx*dx-dy*dy)));}}
          const error=this.solve(j['arm'+side],j['elbow'+side],j['hand'+side],hand,pole);if(index)re=error;else le=error;
          gloves[index]=this.orientGlove(side,index?rearTurn:leadTurn,palmTarget);
        }
      }
      if(options.planUppercut&&options.knuckleTarget&&move.includes('uppercut')){
        // Fit only the compact rising finish; never bend or roll the wrist.
        const index=move==='rear_uppercut'?1:0,side=index?'R':'L',pole=index?rearPole:leadPole;
        const release=smooth((phase-.49)/.25),weight=smooth((rise-.75)/.25)*Math.pow(1-release,4);
        if(weight>0){
          const s=this.mittAimScratch||(this.mittAimScratch={wrist:V(),target:V(),delta:V(),glove:V(),shoulder:V(),direction:V()}),{wrist,target,delta,glove,shoulder,direction}=s;
          this.root.worldToLocal(j['hand'+side].getWorldPosition(wrist));target.fromArray(options.knuckleTarget);
          const upper=j['elbow'+side].position.length(),lower=j['hand'+side].position.length(),reach=upper+lower-.002;
          for(let iteration=0;iteration<3;iteration++){
            delta.copy(target).sub(glove.fromArray(gloves[index].strikePoint)).clampLength(0,.035);wrist.addScaledVector(delta,weight);
            this.root.worldToLocal(j['arm'+side].getWorldPosition(shoulder));direction.copy(wrist).sub(shoulder).clampLength(foldedArmReach(upper,lower),reach);wrist.copy(shoulder).add(direction);
            const error=this.solve(j['arm'+side],j['elbow'+side],j['hand'+side],wrist,pole);if(index)re=error;else le=error;
            gloves[index]=this.orientGlove(side,index?rearTurn:leadTurn,palmTarget);
          }
        }
      }
      if(options.contactReturn){
        const returned=options.contactReturn,{side,blend}=returned,index=side==='R'?1:0;
        const ready=(side==='L'?leadGuard:rearGuard).clone().add(headShift),target=V(...returned.point).lerp(ready,blend);
        const shoulder=this.point(j['arm'+side]),upper=j['elbow'+side].position.length(),lower=j['hand'+side].position.length();
        target.copy(shoulder.clone().add(target.clone().sub(shoulder).clampLength(foldedArmReach(upper,lower),upper+lower-.002)));
        const reference={axis:V(...returned.axis),bend:V(...returned.bend)};
        const direction=target.clone().sub(this.point(j['arm'+side])).normalize(),pole=this.contactBendPole(side,target,reference);
        const guardPole=V(side==='L'?-.6:.6,-1,guardElbowZ);guardPole.addScaledVector(direction,-guardPole.dot(direction)).normalize();
        let angle=Math.atan2(direction.dot(pole.clone().cross(guardPole)),pole.dot(guardPole));
        const guide=returned.guide;
        if(guide?.angle!=null){while(angle-guide.angle>Math.PI)angle-=Math.PI*2;while(angle-guide.angle< -Math.PI)angle+=Math.PI*2;}
        if(guide)guide.angle=angle;
        pole.applyAxisAngle(direction,angle*blend);
        const error=this.solve(j['arm'+side],j['elbow'+side],j['hand'+side],target,pole);if(index)re=error;else le=error;
        const palm=V(...returned.palm).lerp(V(0,-1,0),blend).normalize();
        gloves[index]=this.orientGlove(side,returned.turn*(1-blend),palm);
      }
      // The striking hand and speed-bag circles keep the immediate clearance; only a guard hand is rate-limited.
      this.faceBlock=block>=.99; // an explicit block is taken at once
      this.faceFree=move==='speedbag'?'LR':['jab','hook','uppercut'].includes(move)?'L':['cross','rear_hook','rear_uppercut'].includes(move)?'R':'';
      if(move==='speedbag'||options.keepFaceClear)for(const [index,side,pole] of [[0,'L',leadPole],[1,'R',rearPole]]){
        const safe=this.clearOwnFace(side,gloves[index],palmTarget,pole,index&&rearStance>.5&&this.cheekGuard!=='L'?{cheek:true}:null);gloves[index]=safe.glove; // GOTR-0074: only the rear glove hugs the cheek; the lead glove is out in front
        if(index)re=safe.error;else le=safe.error;
      }
      // GOTR-0027 (cheekGuard): inertialization of action switches. When the caller's action key changes (a linked punch
      // starts while the last one returns, a punch hands over to the guard), each wrist keeps the position and velocity it
      // had and the difference to the new pose decays critically damped (~0.1 s), instead of jumping to the new pose.
      if(options.cheekGuard&&options.actionKey!=null)this.inertialize(options.actionKey,palmTarget,gloves,[leadPole,rearPole],e=>{if(e[0]!=null)le=e[0];if(e[1]!=null)re=e[1];});
      else if(this.inertia)this.inertia.time=null;
      // Arena-space spring guides retain inertia under head/root acceleration; orbit adds no force.
      // Seek/teleport resets avoid integrating stale state or a whole hidden tab.
      // A caller's last word on the pose may aim with what the hands carry (the trainer's mitts): it sees every part up to date,
      // unless it says that it only reads joints (dream-pose.js).
      const overlay=options.poseOverlay&&(options.poseOverlay.jointsOnly?options.poseOverlay(this):this.wholeBody(()=>options.poseOverlay(this)));
      if(overlay?.gloves)gloves.splice(0,2,...overlay.gloves);
      if(overlay?.footTargets)footTargets.splice(0,footTargets.length,...overlay.footTargets);
      if(overlay?.handErrors){le=overlay.handErrors[0];re=overlay.handErrors[1];}
      this.motionState={left:leftStrike,right:rightStrike,strike,hurt,load:move.includes('uppercut')?prepare*(1-bodyRise)*(1-recover):(['jab','cross','hook','rear_hook'].includes(move)?kineticLoad*kineticPower:0),drive:move.includes('uppercut')?bodyRise*(1-recover):drive,...overlay?.motionState};
      // Fixed station substeps keep bones authoritative; upload cosmetic detail once.
      if(!options.deferVisuals){
      this.updateMane(options.simulationTime??t);
      const acted=window.AvatarAnatomy?.express(this,{move,strike:Math.max(strike,move.includes('uppercut')?this.motionState.load*.35:0),hurt,hit,presentation,time:options.simulationTime??t,stamina:options.stamina});
      this.painMouth.visible=!acted&&hurt>.12&&(hit.part==='head'||hit.part==='body');
      for(const {side,mark} of this.damageMarks){const amount=clamp((options.damage?.[side<0?'left':'right']||0)/6);mark.visible=amount>.025;mark.material.opacity=.60*amount;mark.scale.y=.024*(1+amount*.35);}
      if(!acted)for(const part of this.joints.head.children)if(part.userData.tooth)part.visible=hurt>.3;
      if(!acted)for(const face of this.facialRest){
        face.part.position.z=face.z;
        const blinkPhase=(options.simulationTime??t)%4.6,blink=blinkPhase>4.40?Math.sin((blinkPhase-4.40)/.20*Math.PI)**2:0;
        face.part.scale.y=face.sy*(face.eye?(1-.60*Math.min(1,hurt))*(1-.92*blink):1);
      }
      if(this.rabbitEars)this.rabbitEars.forEach((ear,i)=>{ear.rotation.x=(presentation?.mode==='loser'?.25:0)+(hit.part==='head'?.14*hurt:0)-clamp(options.earFold||0,0,.65);ear.rotation.z=(i?-.10:.10)+Math.sin(phase*Math.PI*2+i*.8)*.025*(Math.abs(hipYaw)+crouch);});
      }
      for(const side of ['L','R']){
        const amount=side==='L'?leftStrike:rightStrike,s=side==='L'?-1:1;
        j['scapula'+side].position.set(s*(.17+.020*amount),.17+.015*amount,-.06+.040*amount);
        j['scapula'+side].rotation.y=-s*.14*amount;
      }
      this.beforeCitySkin?.();
      this.metrics={move,phase,strike,gloves,footTargets,handErrors:[le,re],
        hands:[this.point(j.handL).toArray(),this.point(j.handR).toArray()],
        head:this.point(j.head).toArray(),hips:this.point(hips).toArray()};
      return this.metrics;
    }
  }
  leatherSurface.fromPacked=data=>{
    const g=new THREE.BufferGeometry();
    // surface-pack.js gives the finished arrays (used as they are, no second copy), the .json files plain lists
    const put=(k,n)=>g.setAttribute(k,data[k] instanceof Float32Array?new THREE.BufferAttribute(data[k],n):new THREE.Float32BufferAttribute(data[k],n));
    put('position',3);put('normal',3);put('uv',2);
    g.setIndex(Array.isArray(data.index)?data.index:new THREE.BufferAttribute(data.index,1));g.computeBoundingBox();return g;
  };
  window.LionCoach=LionCoach;window.CoachSurface=leatherSurface;
  window.COACH_TECHNIQUES={
    jab:['1','Jab','Keep the rear glove at the cheek. Extend forward, lift the lead shoulder, then return to guard.',
      'ג׳אב','היד האחורית מגינה על הלחי. שלחו את היד הקדמית קדימה, הרימו כתף וחזרו להגנה.',
      'Джеб','Задняя перчатка у щеки. Удар вперёд с прикрытием подбородка плечом, затем возврат в защиту.'],
    cross:['2','Cross','Turn from the rear foot through the hip and chest. Keep the lead glove up and recover your stance.',
      'קרוס','סובבו את כף הרגל האחורית, האגן והחזה. שמרו את היד הקדמית בהגנה וחזרו לעמידת המוצא.',
      'Кросс','Разворот задней стопы, таза и груди. Передняя рука в защите; вернитесь в стойку.'],
    hook:['3','Lead hook','Drive from the lead foot, turn the hip and shoulder, and sweep a compact arc with a bent arm. Keep the rear glove at the cheek.',
      'הוק קדמי','סובבו את כף הרגל הקדמית, האגן והחזה. הזרוע נעה בקשת עם מרפק כפוף והיד האחורית מגינה.',
      'Передний хук','Разворот передней стопы, таза и груди. Компактная дуга согнутой рукой; задняя перчатка в защите.'],
    rear_hook:['4','Rear hook','Drive from the rear foot through the hip and shoulder. Sweep a compact bent-arm arc while the lead glove protects the cheek.',
      'הוק אחורי','סובבו את הרגל האחורית על כרית כף הרגל. הזרוע הכפופה נעה בקשת קומפקטית עם הגוף והיד הקדמית מגינה.',
      'Задний хук','Разворот на подушечке задней стопы. Согнутая рука следует за корпусом; передняя у щеки.'],
    uppercut:['5','Lead uppercut','Load with a small knee bend. Drive up through the legs and hip with a compact bent arm, then recover guard.',
      'אפרקאט קדמי','כופפו מעט את הברכיים. עלו דרך הרגליים והאגן עם זרוע כפופה וקומפקטית וחזרו להגנה.',
      'Передний апперкот','Небольшое сгибание коленей, затем подъём ногами и тазом. Рука согнута; возврат в защиту.'],
    rear_uppercut:['6','Rear uppercut','Bend the knees, rotate the rear hip and drive a compact upward punch. Keep the lead glove high.',
      'אפרקאט אחורי','כופפו ברכיים, סובבו את האגן והכו כלפי מעלה בתנועה קצרה. היד הקדמית נשארת בהגנה.',
      'Задний апперкот','Согните колени, разверните таз и выполните короткий удар вверх. Передняя перчатка поднята.'],
    slip:['SLIP','Slip right','Move the head off the centre line with the knees and trunk. Keep the eyes forward and both gloves up.',
      'התחמקות ימינה','הסיטו את הראש מקו האמצע באמצעות הברכיים והגוף. שמרו מבט קדימה ושתי ידיים בהגנה.',
      'Уклон вправо','Уберите голову с линии удара коленями и корпусом. Смотрите вперёд, обе перчатки подняты.'],
    roll:['ROLL','Roll','Lower with both knees, pass beneath the imagined hook and rise on the other side. Keep your guard compact.',
      'התחמקות מתחת להוק','רדו באמצעות שתי הברכיים, עברו מתחת להוק מדומיין ועלו בצד השני. שמרו על הגנה צמודה.',
      'Нырок','Опуститесь за счёт коленей, пройдите под воображаемым хуком и поднимитесь с другой стороны.'],
    step:['STEP','Footwork','Lead foot first going forward; rear foot first returning. Keep stance width, stay balanced and avoid crossing feet.',
      'עבודת רגליים','קדימה: רגל קדמית תחילה. אחורה: רגל אחורית תחילה. שמרו על רוחב העמידה, שיווי משקל ורגליים שאינן מצטלבות.',
      'Работа ног','Вперёд — сначала передняя стопа. Назад — сначала задняя. Сохраняйте ширину стойки и не скрещивайте ноги.']
  };
})();
