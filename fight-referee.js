/* Rhinoceros referee v76. Continuous-surface geometry with articulated arms.
 * THREE r128, metres, positive Z is forward. No external models or services.
 */
(() => {
 'use strict';
 const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 // For rays straight along Z: the same geometry with only the triangles near (x,y), in their own order. The ray test itself
 // stays three's, so every hit is the one the whole surface gives; asking all triangles 150 times held the bout up.
 const trianglesUnder=geometry=>{
  const N=40,p=geometry.attributes.position,index=geometry.index,count=index?index.count:p.count,at=i=>index?index.getX(i):i;
  if(!geometry.boundingBox)geometry.computeBoundingBox();if(!geometry.boundingSphere)geometry.computeBoundingSphere();
  const {min,max}=geometry.boundingBox,w=(max.x-min.x)/N||1,h=(max.y-min.y)/N||1,cells=Array.from({length:N*N},()=>[]);
  const col=x=>clamp(Math.floor((x-min.x)/w),0,N-1),row=y=>clamp(Math.floor((y-min.y)/h),0,N-1),e=1e-6;
  for(let t=0;t+2<count;t+=3){
   const a=at(t),b=at(t+1),c=at(t+2),ax=p.getX(a),bx=p.getX(b),cx=p.getX(c),ay=p.getY(a),by=p.getY(b),cy=p.getY(c);
   const x1=col(Math.max(ax,bx,cx)+e),y0=row(Math.min(ay,by,cy)-e),y1=row(Math.max(ay,by,cy)+e);
   for(let i=col(Math.min(ax,bx,cx)-e);i<=x1;i++)for(let j=y0;j<=y1;j++)cells[j*N+i].push(a,b,c);
  }
  return (x,y)=>{const g=new THREE.BufferGeometry();g.attributes=geometry.attributes;g.boundingSphere=geometry.boundingSphere;g.setIndex(new THREE.BufferAttribute(new Uint32Array(cells[row(y)*N+col(x)]),1));return g;};
 };
 class RhinoReferee {
  constructor({canUseModel=()=>true,maxAnisotropy=1,preparedOnly=false}={}){
   this.canUseModel=canUseModel;
   this.anisotropy=Math.min(4,Math.max(1,maxAnisotropy));
   this.root=new THREE.Group();
   this.root.name='Rhinoceros referee - sculpted';
   const mat=(color,roughness=.87,extra={})=>{
    const m=new THREE.MeshStandardMaterial({color,roughness,...extra});
    m.color.convertSRGBToLinear();return m;
   };
   const make=(parent,geometry,material,point=V())=>{
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.copy(point);mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.frustumCulled=false;parent.add(mesh);return mesh;
   };
   const ell=(parent,point,scale,material)=>{
    const mesh=make(parent,new THREE.SphereGeometry(1,32,24),material,point);
    mesh.scale.copy(scale);return mesh;
   };
   const curve=(parent,points,color,radius=.004)=>{
    if(parent===this.head&&this.headFront)points=points.map(p=>V(p.x,p.y,this.headFront(p.x,p.y)+.0015));
    return make(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),Math.max(16,points.length*8),radius,6,false),color);
   };
   const sculpt=(key,volumes,lo,hi,step)=>{
    const cache=RhinoReferee.sculpts||(RhinoReferee.sculpts=new Map());
    if(!cache.has(key))cache.set(key,window.EQUIPMENT_SURFACES?.['referee-'+key]?CoachSurface.fromPacked(window.EQUIPMENT_SURFACES['referee-'+key]):CoachSurface(volumes,lo,hi,step));
    return cache.get(key).clone();
   };
   // Deterministic tileable grayscale bump map, shared between skin regions.
   const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=512;
   const ctx=texCanvas.getContext('2d');
   ctx.fillStyle='#818181';ctx.fillRect(0,0,512,512);
   let state=1841;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
   for(let i=0;i<27000;i++){
    const n=98+Math.floor(rand()*81),x=rand()*512,y=rand()*512;
    ctx.fillStyle='rgb('+n+','+n+','+n+')';ctx.fillRect(x,y,1+rand()*2,1+rand()*2);
   }
   for(let i=0;i<950;i++){
    const x=rand()*512,y=rand()*512;
    ctx.strokeStyle=rand()>.5?'rgba(42,42,42,.18)':'rgba(210,210,210,.15)';
    ctx.lineWidth=.5+rand()*.7;ctx.beginPath();ctx.moveTo(x,y);
    ctx.bezierCurveTo(x+5,y-4,x+15,y+4,x+25,y-3);ctx.stroke();
   }
   const detail=new THREE.CanvasTexture(texCanvas);
   detail.wrapS=detail.wrapT=THREE.RepeatWrapping;detail.repeat.set(3,3);detail.anisotropy=4;
   const skin=mat(0x849197,.89,{bumpMap:detail,bumpScale:.0032});
   const shadowSkin=mat(0x58666c,.93,{bumpMap:detail,bumpScale:.0024});
   const innerEar=mat(0x9f8183,.93);
   const ivory=mat(0xb6a68a,.77);
   const eyeWhite=mat(0x392e23,.38);
   const iris=mat(0x6b5135,.30);
   const pupil=mat(0x16181c,.25);
   const glint=mat(0xf7f2e9,.18);
   const jersey=mat(0xe3e2dc,.84,{bumpMap:detail,bumpScale:.00065});
   const black=mat(0x20252a,.75);
   const trim=mat(0x292d33,.87);
   const pants=mat(0x232731,.83,{bumpMap:detail,bumpScale:.0008});
   const gloves=mat(0x171b23,.55,{metalness:.04});
   const boot=mat(0x161a21,.42,{metalness:.045,bumpMap:detail,bumpScale:.0008});
   const seam=mat(0x495257,.94);
   // Sculpt head as one joined surface. The cheek, brows, nasal bridge, muzzle
   // and lower jaw blend together without visible primitive intersections.
   this.head=new THREE.Group();this.head.position.set(0,1.735,.015);this.root.add(this.head);
   const skull=sculpt('head',[
     [[0,.115,-.055],[.211,.232,.201]],
     [[0,.060,.105],[.189,.163,.213]],
     [[0,.012,.257],[.165,.128,.235],3],
     [[0,-.068,.330],[.173,.070,.158],3],
     [[0,.119,.275],[.134,.109,.158]],
     [[-.162,.047,.130],[.087,.105,.120]],
     [[.162,.047,.130],[.087,.105,.120]],
     [[0,-.100,.214],[.139,.058,.151]],
     [[-.165,.143,.126],[.064,.076,.083]],
     [[.165,.143,.126],[.064,.076,.083]]
   ],[-.28,-.15,-.26],[.28,.39,.52],.013);
   make(this.head,skull,skin).name='Connected rhino skull, jaw and muzzle';
   const surface=new THREE.Mesh(skull,skin),frontCache=new Map(),under=trianglesUnder(skull);
   this.headFront=(x,y)=>{const key=x+','+y;if(!frontCache.has(key)){surface.geometry=under(x,y);const hit=new THREE.Raycaster(V(x,y,1),V(0,0,-1)).intersectObject(surface,false)[0];frontCache.set(key,hit?.point.z||0);}return frontCache.get(key);};
   this.eyeParts=[];this.browParts=[];
   const eye=(...args)=>{const part=ell(...args);this.eyeParts.push({part,sy:part.scale.y});return part;};
   // Recessed expression, natural ears, nostrils and muscular facial folds.
   for(const side of [-1,1]){
     const ear=ell(this.head,V(side*.186,.294,-.068),V(.064,.106,.043),skin);
     ear.rotation.z=-side*.25;
     const cavity=ell(this.head,V(side*.188,.305,-.029),V(.035,.073,.012),innerEar);
     cavity.rotation.z=-side*.25;
     const eyeZ=this.headFront(side*.182,.151);
     eye(this.head,V(side*.182,.151,eyeZ-.002),V(.022,.016,.010),eyeWhite);
     eye(this.head,V(side*.183,.151,eyeZ+.008),V(.013,.013,.005),iris);
     eye(this.head,V(side*.184,.151,eyeZ+.012),V(.006,.009,.003),pupil);
     eye(this.head,V(side*.181,.156,eyeZ+.015),V(.002,.002,.002),glint);
     const brow=ell(this.head,V(side*.173,.177,this.headFront(side*.173,.177)-.009),V(.048,.018,.018),skin);
     brow.rotation.z=-side*.21;this.browParts.push({part:brow,y:brow.position.y});
     // Nostrils are inset into the broad distal muzzle.
     const nostril=ell(this.head,V(side*.148,.008,this.headFront(side*.148,.008)+.001),V(.018,.013,.004),mat(0x253034,.95));
     nostril.rotation.y=side*.6;nostril.rotation.z=side*.18;
     curve(this.head,[V(side*.196,.065,.242),V(side*.194,.005,.277),V(side*.175,-.044,.299)],seam,.0029);
     curve(this.head,[V(side*.144,-.079,.404),V(side*.083,-.111,.422),V(0,-.118,.420)],shadowSkin,.0025);
     for(let fold=0;fold<3;fold++){
       const x=side*(.052+fold*.022);
       curve(this.head,[V(x,.185+fold*.007,.266-fold*.022),V(x+side*.014,.205+fold*.007,.265-fold*.023)],seam,.0014);
     }
   }
   for(const side of [-1,1]){
    for(let i=0;i<3;i++)curve(this.head,[V(side*(.172+i*.008),.11-i*.016,.19),V(side*(.19+i*.007),.085-i*.016,.215)],shadowSkin,.0014);
    curve(this.head,[V(side*.08,-.105,.388),V(side*.03,-.114,.418),V(0,-.113,.42)],skin,.0034);
   }
   this.root.userData.artRevision=76;
   // Two tapered curved horns, aligned along the upper bridge (not stuck
   // through the middle of the nose).
   const horn=(base,height,radius,lean)=>{
     const sections=18,radial=20,pos=[],index=[];
     for(let i=0;i<=sections;i++){
       const t=i/sections;
       const r=radius*Math.pow(1-t,1.18)+.001;
       const y=base.y+height*t,z=base.z-lean*t*t;
       for(let j=0;j<=radial;j++){
         const a=j/radial*Math.PI*2;pos.push(Math.cos(a)*r,y, z+Math.sin(a)*r);
         if(i<sections&&j<radial){const k=i*(radial+1)+j;index.push(k,k+radial+1,k+1,k+1,k+radial+1,k+radial+2);}
       }
     }
     const g=new THREE.BufferGeometry();
     g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals();
     return make(this.head,g,ivory);
   };
   horn(V(0,.123,.421),.302,.066,.065);
   horn(V(0,.227,.270),.136,.042,.025);
   curve(this.head,[V(-.136,-.099,.361),V(0,-.117,.431),V(.136,-.099,.361)],shadowSkin,.0028);
   // One continuous referee jersey from collar through shoulders and waist.
   const torso=sculpt('shirt',[
     [[0,1.26,0],[.303,.342,.209]],
     [[0,1.46,0],[.320,.215,.215]],
     [[-.249,1.49,0],[.147,.128,.141]],
     [[.249,1.49,0],[.147,.128,.141]],
     [[0,1.62,0],[.147,.104,.145]],
     [[0,1.035,0],[.258,.153,.184]]
   ],[-.435,.84,-.245],[.435,1.72,.245],.018);
   make(this.root,torso,jersey).name='Continuous referee jersey and shoulders';
   // Woven white boxing-official shirt, with a shaped collar and bow tie.
   // Texture and seams are attached to the curved surface, not floating bars.
   const clothCanvas=document.createElement('canvas');clothCanvas.width=clothCanvas.height=512;
   const clothCtx=clothCanvas.getContext('2d');clothCtx.fillStyle='#e9e9e2';clothCtx.fillRect(0,0,512,512);
   for(let i=0;i<512;i+=2){
    clothCtx.fillStyle=i%4?'rgba(90,105,115,.045)':'rgba(255,255,255,.12)';
    clothCtx.fillRect(i,0,1,512);clothCtx.fillRect(0,i,512,1);
   }
   const clothTexture=new THREE.CanvasTexture(clothCanvas);clothTexture.encoding=THREE.sRGBEncoding;
   clothTexture.wrapS=clothTexture.wrapT=THREE.RepeatWrapping;clothTexture.repeat.set(3,3);clothTexture.anisotropy=4;
   jersey.map=clothTexture;jersey.needsUpdate=true;
   const front=(x,y,offset=.002)=>{
    const p=torso.attributes.position;let best=Infinity,z=.15;
    for(let i=0;i<p.count;i++)if(p.getZ(i)>0){
     const d=(p.getX(i)-x)**2+(p.getY(i)-y)**2;
     if(d<best){best=d;z=p.getZ(i);}
    }
    return V(x,y,z+offset);
   };
   const panel=(x,y,width,height,material,offset=.003)=>{
    const g=new THREE.PlaneGeometry(width,height,8,8),p=g.attributes.position;
    for(let i=0;i<p.count;i++){const v=front(x+p.getX(i),y+p.getY(i),offset);p.setXYZ(i,v.x,v.y,v.z);}
    g.computeVertexNormals();return make(this.root,g,material);
   };
   panel(-.13,1.37,.10,.105,jersey).name='Curved tailored shirt pocket';
   curve(this.root,[front(-.18,1.42),front(-.18,1.32),front(-.08,1.32),front(-.08,1.42)],seam,.0013);
   for(const y of [1.14,1.25,1.36,1.47])ell(this.root,front(0,y,.005),V(.005,.005,.003),ivory);
   curve(this.root,[front(.012,1.08),front(.012,1.30),front(.012,1.53)],jersey,.0015);
   for(const side of [-1,1]){
    const shape=new THREE.Shape();shape.moveTo(side*.025,1.64);shape.lineTo(side*.125,1.60);shape.lineTo(side*.06,1.53);shape.closePath();
    const fold=make(this.root,new THREE.ExtrudeGeometry(shape,{depth:.003,bevelEnabled:true,bevelSize:.0015,bevelThickness:.0015,bevelSegments:2,steps:1}),jersey,V(0,0,.155));fold.name='Folded shirt collar';
    const wing=ell(this.root,V(side*.037,1.575,.205),V(.035,.021,.013),black);wing.rotation.z=side*.17;
    curve(this.root,[front(side*.25,1.48),front(side*.22,1.41),front(side*.24,1.34)],jersey,.0014);
   }
   ell(this.root,V(0,1.575,.212),V(.014,.016,.016),black);
   ell(this.root,V(0,.93,0),V(.263,.055,.184),black);
   const buckle=mat(0xb29d76,.38,{metalness:.45});
   ell(this.root,V(0,.94,.197),V(.040,.027,.012),buckle);
   // Side belt, trouser details and broad grounded shoes.
   const lower=sculpt('trousers',[
     [[0,.805,0],[.248,.170,.178]],
     [[-.145,.565,0],[.116,.313,.125]],
     [[.145,.565,0],[.116,.313,.125]],
     [[-.145,.295,0],[.11,.190,.118]],
     [[.145,.295,0],[.11,.190,.118]]
   ],[-.30,.11,-.20],[.30,.98,.20],.022);
   make(this.root,lower,pants).name='Continuous trouser silhouette';
   for(const side of [-1,1]){
     if(window.BoxingFootwear){const foot=new THREE.Group();foot.position.set(side*.148,.102,.015);foot.scale.set(1.28,1,1.12);this.root.add(foot);window.BoxingFootwear.attach(foot,{referee:true});continue;}
     const shoe=ell(this.root,V(side*.148,.135,.072),V(.128,.104,.194),boot);
     ell(this.root,V(side*.148,.026,.072),V(.131,.026,.20),black).name='Grounded rubber shoe sole';
     const upper=(x,z)=>V(side*.148+x,.135+.104*Math.sqrt(Math.max(0,1-(x/.128)**2-((z-.072)/.194)**2))+.002,z);
     for(let i=0;i<5;i++){const z=.035+i*.022;curve(this.root,[upper(-.038,z),upper(.038,z+.008)],seam,.0016);}
     curve(this.root,[upper(-.085,.165),upper(0,.195),upper(.085,.165)],trim,.0016);

     curve(this.root,[V(side*.142,.40,.124),V(side*.150,.31,.124),V(side*.150,.21,.120)],trim,.0027);
     ell(this.root,V(side*.15,.143,.225),V(.092,.018,.025),trim);
   }
   // Referee equipment: dark collar, whistle and embroidered badge.
   const whistle=mat(0x33383c,.32,{metalness:.45});
   curve(this.root,[V(-.04,1.591,.165),V(0,1.49,.230),V(.038,1.59,.165)],black,.0045);
   ell(this.root,V(0,1.47,.234),V(.026,.033,.018),whistle);
   const badgeCanvas=document.createElement('canvas');badgeCanvas.width=512;badgeCanvas.height=256;
   const badgeCtx=badgeCanvas.getContext('2d');badgeCtx.fillStyle='#19222b';badgeCtx.fillRect(0,0,512,256);
   badgeCtx.strokeStyle='#c7ab70';badgeCtx.lineWidth=10;badgeCtx.strokeRect(10,10,492,236);
   // the badge in the player's language (owner rule 2026-11-23); GotrGlossary.relabel repaints it on a language change
   const badgeWords={en:'OFFICIAL',he:'שופט',ru:'СУДЬЯ'},paintBadge=lang=>{badgeCtx.fillStyle='#19222b';badgeCtx.fillRect(20,20,472,216);badgeCtx.fillStyle='#e4c98f';badgeCtx.font='bold 58px sans-serif';badgeCtx.textAlign='center';badgeCtx.direction=lang==='he'?'rtl':'ltr';badgeCtx.fillText(badgeWords[lang]||badgeWords.en,256,150);};
   let badgeLang=window.app?.lang||'en';paintBadge(badgeLang);
   const badgeMap=new THREE.CanvasTexture(badgeCanvas);this.offLanguage=window.GotrGlossary?.onLanguage?.(lang=>{if(lang===badgeLang)return;badgeLang=lang;paintBadge(lang);badgeMap.needsUpdate=true;});badgeMap.encoding=THREE.sRGBEncoding;
   const badgeMaterial=mat(0xffffff,.8,{map:badgeMap,bumpMap:detail,bumpScale:.0004});
   panel(.17,1.40,.102,.058,badgeMaterial,.005).name='Embroidered official badge';
   // One deformation surface per arm. The sleeve and bare forearm are
   // sections of the SAME mesh; no ball elbows or disconnected cylinders.
   const buildArm=()=>{
     const rings=36,radial=28,vertices=new Float32Array((rings+1)*(radial+1)*3),indices=[];
     for(let i=0;i<rings;i++)for(let j=0;j<radial;j++){
       const k=i*(radial+1)+j;indices.push(k,k+radial+1,k+1,k+1,k+radial+1,k+radial+2);
     }
     const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(vertices,3));
     g.setIndex(indices);
     const uv=[];for(let i=0;i<=rings;i++)for(let j=0;j<=radial;j++)uv.push(j/radial,i/rings*2);
     g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
     const cut=14*radial*6;g.addGroup(0,cut,0);g.addGroup(cut,indices.length-cut,1);
     const mesh=make(this.root,g,[jersey,skin]);
     const rest=new Float32Array(vertices.length);
     mesh.userData.pose=(start,mid,end)=>{
       const path=new THREE.CatmullRomCurve3([start,mid,end]);let transported=V(1,0,0);
       for(let i=0;i<=rings;i++){
         const t=i/rings,center=path.getPoint(t),tan=path.getTangent(t).normalize();
         const across=transported.clone().addScaledVector(tan,-transported.dot(tan));
         if(across.lengthSq()<.0001)across.copy(V(0,0,1)).addScaledVector(tan,-tan.z);
         across.normalize();transported=across;const forward=new THREE.Vector3().crossVectors(across,tan).normalize();
         // Broad deltoid tapers through elbow into muscular forearm.
         const radius=t<.12?.101:t<.40?.101-(t-.12)*.08:t<.65?.078-(t-.40)*.046:.066-(t-.65)*.035;
         const blend=1+.035*Math.sin(Math.PI*t)*Math.sin(2*Math.PI*t);
         for(let j=0;j<=radial;j++){
           const angle=2*Math.PI*j/radial,r=radius*blend,idx=3*(i*(radial+1)+j);
           const p=center.clone().addScaledVector(across,Math.cos(angle)*r).addScaledVector(forward,Math.sin(angle)*r);
           vertices[idx]=p.x;vertices[idx+1]=p.y;vertices[idx+2]=p.z;
         }
       }
       g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
     };
     return mesh;
   };
   this.arms={};
   // Closed, joined glove shape has an integrated thumb and finger knuckles.
   const gloveGeometry=sculpt('hands',[
     [[0,0,.008],[.070,.080,.049]],
     [[0,-.055,.028],[.070,.042,.054]],
     [[-.054,-.019,.048],[.030,.055,.030]],
     [[0,-.078,.030],[.067,.025,.042]]
   ],[-.105,-.112,-.06],[.105,.10,.11],.009);
   for(const side of [-1,1]){
     const wrist=new THREE.Group();this.root.add(wrist);
     make(wrist,gloveGeometry.clone(),gloves);
     ell(wrist,V(0,.072,0),V(.062,.025,.052),trim);
     const arm=buildArm();
     this.arms[side]={wrist,arm};
   }
   // Save refs for automated geometry/pose assertions.
   this.validation={head:skull,torso,lower,gloveGeometry};
   this.update(0);
   // A standalone fight chooses one appearance before its first render.
   // Keep the procedural fallback for an offline/failed model, never swap mid-bout.
   if(preparedOnly){
    const scene=RhinoReferee.takePreparedModel();
    if(scene)this.installModel(scene);
   }else{
    RhinoReferee.loadModel().then(buf=>{if(buf&&this.canShowModel())this.useModel(buf);});
   }
  }
  canShowModel(){return !this.model&&!this.modelOff&&this.canUseModel();}
  discardModel(scene){
   const textures=new Set();
   scene.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();
    for(const m of (Array.isArray(o.material)?o.material:[o.material])){
     for(const k of ['map','normalMap'])if(m[k])textures.add(m[k]);m.dispose();
    }
    if(o.isSkinnedMesh)o.skeleton?.dispose?.();
   });
   for(const t of textures)t.dispose();
  }
  // The rigged model (assets/characters/referee/rhino-referee.glb, made by tools/referee/): one skinned mesh on the rig of
  // tools/dock-crew/rig.py (hips, spine, head, clav/upper/fore/hand, thigh/shin/foot; L = -x). The arm IK below drives its bones
  // to the same shoulder / elbow / wrist points it reports, the head bone takes the gaze, step() swings the legs.
  useModel(buf){
   new THREE.GLTFLoader().parse(buf,'',async gltf=>{await window.GpuOnly?.model(gltf.scene);this.installModel(gltf.scene);},()=>{RhinoReferee.MODEL.failed=true;});
  }
  installModel(scene){
    if(!this.canShowModel()){this.discardModel(scene);return;}
    scene.name='Rhinoceros referee - model';
    const box=new THREE.Box3().setFromObject(scene),k=RhinoReferee.MODEL.height/(box.max.y-box.min.y);
    scene.scale.setScalar(k);scene.position.set(-(box.min.x+box.max.x)/2*k,-box.min.y*k,-(box.min.z+box.max.z)/2*k);
    scene.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
     // Preserve approved pixels/mipmaps; retain detail on the angled head/shirt
     // without raising render resolution, changing the shared renderer or adding passes.
     for(const m of (Array.isArray(o.material)?o.material:[o.material]))for(const k of ['map','normalMap']){
      if(m[k]&&m[k].anisotropy!==this.anisotropy){m[k].anisotropy=this.anisotropy;m[k].needsUpdate=true;}
     }
    });
    // The loader gives each of the 16 meshes a skeleton of its own over the same bones: one is enough to compute and to upload.
    const skeletons=[];scene.traverse(o=>{if(!o.isSkinnedMesh)return;const s=o.skeleton,same=skeletons.find(k=>k.bones.length===s.bones.length&&k.bones.every((b,i)=>b===s.bones[i]&&k.boneInverses[i].elements.every((v,e)=>Math.abs(v-s.boneInverses[i].elements[e])<1e-7)));if(same&&same!==s){o.skeleton=same;s.dispose();}else if(!same)skeletons.push(s);});
    const shapes=[...this.root.children];this.root.add(scene);this.root.updateMatrixWorld(true);
    const B={};for(const n of ['hips','spine','head','upperL','foreL','handL','upperR','foreR','handR','thighL','shinL','footL','thighR','shinR','footR'])B[n]=scene.getObjectByName(n);
    if(Object.values(B).some(b=>!b)){this.root.remove(scene);this.discardModel(scene);return;}
    for(const o of shapes){if(o===this.arms[-1].wrist||o===this.arms[1].wrist)o.children.forEach(c=>{c.visible=false;});else o.visible=false;}
    const rest=new Map();scene.traverse(o=>{if(o.isBone)rest.set(o,o.quaternion.clone());});
    const at=b=>this.root.worldToLocal(b.getWorldPosition(V()));
    const arm={};for(const [s,k2] of [[-1,'L'],[1,'R']]){const sh=at(B['upper'+k2]),el=at(B['fore'+k2]),wr=at(B['hand'+k2]);const cl=scene.getObjectByName('clav'+k2);arm[s]={k:k2,upper:sh.distanceTo(el),fore:el.distanceTo(wr),shoulder:sh,wrist:wr.clone(),clav:cl||null,clavHead:cl?at(cl):null};}
    const face={};for(const n of ['eyeL','eyeR','earL','earR']){const b=scene.getObjectByName(n);if(b)face[n]=b;} // optional face bones (blink, ear flicks)
    this.model={scene,B,rest,arm,shapes,face};this.isModel=true;this.update(this.faceTime||0,this.lastGrip||null,this.lastSide||1,this.lastContext||{});
  }
  // the bone's rotation in root space; aim a bone so its child joint lies along dir (root space), on top of its current pose
  // (walks the parents up to the root: world quaternions break under the mirrored ring group, whose world scale is -1)
  rootQ(o){const q=new THREE.Quaternion();for(let p=o;p&&p!==this.root;p=p.parent)q.premultiply(p.quaternion);return q;}
  setRootQ(o,q){o.quaternion.copy(this.rootQ(o.parent).invert().multiply(q));o.updateMatrixWorld(true);}
  aim(bone,child,dir){
   const a=this.root.worldToLocal(bone.getWorldPosition(V())),b=this.root.worldToLocal(child.getWorldPosition(V()));
   const d=new THREE.Quaternion().setFromUnitVectors(b.sub(a).normalize(),dir.clone().normalize());this.setRootQ(bone,d.multiply(this.rootQ(bone)));
  }
  // one walking step (sunday-punch.js refStep): phase 0..1 per stride, amount 0..1
  step(phase,amount){this.stepPhase=phase;this.stepAmount=amount;if(this.model)this.update(this.faceTime||0,this.lastGrip||null,this.lastSide||1,this.lastContext||{});}
  poseModel(points,held){
   const {B,rest,arm}=this.model;for(const [b,q] of rest)b.quaternion.copy(q);this.root.updateMatrixWorld(true);
   const ph=(this.stepPhase||0)*Math.PI*2,amt=this.stepAmount||0;
   if(amt)for(const [k2,off] of [['L',0],['R',Math.PI]]){const a=ph+off,sw=.32*Math.sin(a)*amt,kn=.55*Math.max(0,Math.cos(a))*amt;
    const t=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-sw);this.setRootQ(B['thigh'+k2],t.multiply(this.rootQ(B['thigh'+k2])));
    const n=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),kn);this.setRootQ(B['shin'+k2],n.multiply(this.rootQ(B['shin'+k2])));}
   // a living face: the head nods while he calls the fight (alert), tilts a little at rest; eyes blink; ears flick now and then
   // and turn forward when he is alert (owner 2026-12-12: "the face is too static")
   const t=this.faceTime||0,ex=this.expression||{},al=ex.alert||0;
   const nod=al*(.05*Math.sin(t*5.3)-.06),roll=.045*Math.sin(t*.41)+.02*Math.sin(t*1.13);
   const h=new THREE.Quaternion().setFromEuler(new THREE.Euler(this.head.rotation.x+nod,this.gaze||0,roll,'YXZ'));this.setRootQ(B.head,h.multiply(this.rootQ(B.head)));
   const F=this.model.face||{};
   for(const k of ['L','R']){
    const eye=F['eye'+k];if(eye)eye.scale.set(1,Math.max(.12,1-(ex.blink||0)-al*.15),1);
    const ear=F['ear'+k];if(!ear)continue;
    const ph=(t+(k==='L'?0:3.7))%(k==='L'?6.3:7.9),flick=ph<.32?Math.sin(ph/.32*Math.PI):0,side=k==='L'?-1:1;
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.45*flick+.35*al+.05*Math.sin(t*.9+side),0,side*(.12*al-.25*flick),'XYZ'));
    this.setRootQ(ear,q.multiply(this.rootQ(ear)));}
   for(const s of [-1,1]){const k2=arm[s].k,p=points[s];
    if(arm[s].clav&&p.lift)this.setRootQ(arm[s].clav,new THREE.Quaternion().setFromAxisAngle(V(0,0,1),p.lift).multiply(this.rootQ(arm[s].clav))); // the shoulder rises with an arm going overhead
    this.aim(B['upper'+k2],B['fore'+k2],p.elbow.clone().sub(p.shoulder));this.aim(B['fore'+k2],B['hand'+k2],p.wrist.clone().sub(p.elbow));}
  }
  update(time,grip=null,side=1,context={}){
   const dt=time-(this.faceTime??time);this.faceTime=time;
   let desired=Math.sin(time*.64)*.045;
   if(context.lookAt){const p=this.root.worldToLocal(context.lookAt.clone()).sub(this.head.position);desired=clamp(Math.atan2(p.x,p.z),-.30,.30);}
   this.gaze=this.gaze??desired;if(dt>0&&dt<.2)this.gaze+=(desired-this.gaze)*(1-Math.exp(-dt*8));else if(dt<0||dt>=.2)this.gaze=desired;
   this.head.rotation.y=this.gaze;
   const phase=time%5.2,blink=phase>5.04?Math.sin((phase-5.04)/.16*Math.PI)**2:0,alert=Math.min(1,Math.max(0,context.alert||0));
   for(const eye of this.eyeParts)eye.part.scale.y=eye.sy*Math.max(.12,1-blink-alert*.12);
   for(const brow of this.browParts)brow.part.position.y=brow.y+.003*alert;
   this.expression={blink,alert,gaze:this.gaze};
   this.head.rotation.x=Math.sin(time*.47)*.015;
   this.root.updateMatrixWorld(true);
   // arm-fixes: context.hold 0..1 (default 1) is how far the hand has gone from his side to the grip: the pickup and the
   // release of the winner's wrist are a reach, not a jump (it used to land on the wrist in one frame, 44 cm).
   const hold=clamp(context.hold??1,0,1),easeHold=hold*hold*(3-2*hold);
   this.lastGrip=grip;this.lastSide=side;this.lastContext=context;const points={};
   for(const s of [-1,1]){
     const held=grip?.isVector3?(s===side?grip:null):grip?.[s];
     const M=this.model?.arm[s],shoulder=M?M.shoulder.clone():V(s*.315,1.49,0),rest=M?shoulder.clone().add(V(s*.17,-(M.upper+M.fore)*.94,.06)):V(s*.365,1.04,.12); // the model's hang: down at his side, just clear of the belly (straight down is inside it, the bind A-pose sticks out into the fighters)
     const goal=held?rest.clone().lerp(this.root.worldToLocal(held.clone()),easeHold):rest;
     if(held&&easeHold<1)goal.x+=s*.10*Math.sin(Math.PI*easeHold); // the open hand comes round from the side, clear of the fighter's forearm
     // a real shoulder lifts when the arm goes overhead: the model's collar bone turns up (the upper arm alone left a fin of
     // armpit skin hanging below the raised arm); the IK starts from the lifted shoulder so the hand still lands on the goal
     let lift=0;if(M&&M.clav){const v0=goal.clone().sub(shoulder),e=clamp((v0.y/Math.max(v0.length(),1e-6)-.10)/.80,0,1);lift=s*.32*e*e*(3-2*e);if(lift)shoulder.sub(M.clavHead).applyAxisAngle(V(0,0,1),lift).add(M.clavHead);}
     const upper=M?M.upper:.395,fore=M?M.fore:.405,v=goal.clone().sub(shoulder),dist=clamp(v.length(),.10,M?(upper+fore)*.985:.79);
     const direction=v.normalize();
     const along=(upper*upper-fore*fore+dist*dist)/(2*dist);
     const pole=V(s*.62,-.07,-.42); // the elbow points out and back, as a real elbow does (it pointed forward: owner 2026-12-12)
     pole.addScaledVector(direction,-pole.dot(direction)).normalize();
     const bend=Math.sqrt(Math.max(0,upper*upper-along*along));
     const elbow=shoulder.clone().addScaledVector(direction,along).addScaledVector(pole,bend);
     const wrist=shoulder.clone().addScaledVector(direction,dist);
     const mesh=this.arms[s];mesh.arm.userData.pose(shoulder,elbow,wrist);mesh.points={shoulder,elbow,wrist,lift};points[s]=mesh.points; // root space (GOTR-0098 clearance test)
     mesh.wrist.position.copy(wrist);
     const palmForward=V(0,0,1);
     const frame=up=>{if(Math.abs(up.dot(palmForward))>.95)up=V(0,1,0);const right=new THREE.Vector3().crossVectors(up,palmForward).normalize(),corrected=new THREE.Vector3().crossVectors(palmForward,right).normalize();return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,corrected,palmForward));};
     const q=frame(V(0,1,0));if(held)q.slerp(frame(wrist.clone().sub(elbow).normalize()),easeHold); // the hand turns onto the forearm line as it takes the grip
     mesh.wrist.quaternion.copy(q);
   }
   if(this.model)this.poseModel(points);
   this.root.updateMatrixWorld(true);
  }
 }
 class FightAudience {
  constructor(parent){
   this.root=new THREE.Group();parent.add(this.root);this.hands=[];
   const material=new THREE.MeshStandardMaterial({color:0x57617a,roughness:.9});material.color.convertSRGBToLinear();
   const tc=typeof window!=='undefined'&&window.TownCrowd;
   if(tc)this.mats=tc.halves.map(h=>h.material());
   const head=new THREE.SphereGeometry(.09,10,8),body=new THREE.SphereGeometry(1,10,8),palm=new THREE.SphereGeometry(.035,8,6);
   // Populate all four sides of the ring, not only the back bleachers.
   // Keep spectators outside the ropes so rotation never reveals an empty arena.
   for(let i=0;i<72;i++){
    const row=Math.floor((i%18)/9),slot=i%9,side=Math.floor(i/18);
    // Both rows stand on the stock arena floor; there is no riser at these depths.
    const lateral=(slot-4)*.39,depth=2.75+row*.38,y=-.31;
    const x=side===0||side===2?lateral:(side===1?depth:-depth);
    const z=side===0?-depth:side===2?depth:lateral;
    const node=new THREE.Group();node.userData.audienceSide=side;node.position.set(x,y,z);this.root.add(node);
    const fallback=new THREE.Group();node.add(fallback);
    const h=new THREE.Mesh(head,material);h.position.set(0,1.05,0);fallback.add(h);
    const b=new THREE.Mesh(body,material);b.scale.set(.10,.19,.09);b.position.set(0,.76,0);fallback.add(b);
    const pair=[];for(const s of [-1,1]){const p=new THREE.Mesh(palm,material);p.position.set(s*.1,.92,.15);fallback.add(p);pair.push(p);}this.hands.push({pair});
    if(tc){
     // Stock arena only: keep card feet on the shared floor and reduce the camera-facing silhouettes.
     const m=tc.card({seed:((Math.imul(i+1,2654435761)>>>0)%99991)+1,yaw:Math.atan2(-x,-z),scale:.90},this.mats);
     m.visible=false;node.add(m);
     m.material.userData.onReady(()=>{m.visible=true;fallback.visible=false;});
    }
   }
  }
  update(t,applaud){for(const m of this.mats||[]){m.uniforms.time.value=t;m.uniforms.cheer.value=applaud?1:.15;}for(const [i,h] of this.hands.entries())for(const [j,p] of h.pair.entries()){const spread=applaud?.025+.055*(.5+.5*Math.sin(t*15+i)): .10;p.position.set((j?1:-1)*spread,applaud?1.08:.92,.15);}}
 }
 /* arm-fixes: one timing for the winner's hand raise (ring, gym, Super Punch endings), from the start of the ceremony (s):
  * the referee reaches for the wrist (0-0.5 s), takes it, lifts it with the fighter (0.55-2.05 s), holds it high and lets go
  * at 5.4 s (his hand back to his side by 6.2 s); the winner keeps his arm up. raise = the fighter's lift 0..1 (linear, the
  * pose eases it), hold = the referee's grip 0..1. */
 RhinoReferee.RAISE=Object.freeze({reach:.5,lift:.55,liftFor:1.5,release:5.4,releaseFor:.8});
 RhinoReferee.raiseAt=t=>{const R=RhinoReferee.RAISE;return {raise:clamp((t-R.lift)/R.liftFor,0,1),hold:t<0?0:clamp(t/R.reach,0,1)*(1-clamp((t-R.release)/R.releaseFor,0,1))};};
 // GOTR-0172 model (window.__refUrl: QA override): fetched once per page, parsed per referee. Off in node (no document) and if the file is missing.
 RhinoReferee.MODEL={ready:true,url:'assets/characters/referee/rhino-referee.glb?v=20261212REF12',height:2.2,buf:null,pending:null,failed:false}; // ready: true once the GLB ships
 RhinoReferee.loadModel=()=>{const M=RhinoReferee.MODEL;if(M.buf)return Promise.resolve(M.buf);
  if(!M.pending&&!M.failed&&(M.ready||typeof window!=='undefined'&&window.__refUrl)&&typeof document!=='undefined'&&typeof fetch==='function'&&THREE.GLTFLoader)M.pending=fetch(new URL(M.url,document.baseURI)).then(r=>{if(!r.ok)throw new Error('no referee model');return r.arrayBuffer();}).then(b=>(M.buf=b)).catch(()=>{M.failed=true;return null;});
  return M.pending||Promise.resolve(null);};
 // Prepare only when opening the Fight chooser. The parsed scene is consumed
 // by exactly one bout, so rigs are never shared by two matches.
 RhinoReferee.prepareModel=()=>{
  const M=RhinoReferee.MODEL;
  if(M.prepared)return Promise.resolve(true);
  if(!M.preparing)M.preparing=RhinoReferee.loadModel().then(buf=>{
   if(!buf)return false;
   return new Promise(resolve=>{
    new THREE.GLTFLoader().parse(buf,'',async gltf=>{await window.GpuOnly?.model(gltf.scene);M.prepared=gltf.scene;resolve(true);},()=>resolve(false));
   });
  }).catch(()=>false).finally(()=>{M.preparing=null;});
  return M.preparing;
 };
 RhinoReferee.takePreparedModel=()=>{
  const M=RhinoReferee.MODEL,scene=M.prepared;M.prepared=null;return scene;
 };
 window.RhinoReferee=RhinoReferee;window.FightAudience=FightAudience;
})();
