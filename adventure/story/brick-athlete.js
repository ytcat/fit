(() => {
'use strict';
const folder=new URL('./assets/characters/brick/',document.baseURI);
let pending=null;
const request=(name,read)=>fetch(new URL(name,folder)).then(r=>{
 if(!r.ok)throw new Error('Brick art unavailable');return r[read]();
});
const useGraft='yes';
async function load(){
 const [mesh,paint,head,neck]=await Promise.all([
  request('brick-athlete.glb','arrayBuffer'),request('brick-athlete-correctives.json','json'),
  request('brick-head.glb?v=20261130brick1','arrayBuffer'),useGraft==='yes'?request('brick-rear-nape.json','json'):null
 ]);
 return {mesh,paint,head,neck};
}
const active=new WeakMap();
function prepare(){
 if(!pending)pending=load().catch(()=>{pending=null;return null;});
 return pending;
}
function parse(data,loader){return new Promise((resolve,reject)=>loader.parse(data,folder.href,resolve,reject));}
function disposeArt(root){
 const mats=new Set(), textures=new Set(), geo=new Set(),bones=new Set();
 root.traverse(o=>{
  if(!o.isMesh)return;
  if(o.geometry)geo.add(o.geometry);
  if(o.skeleton)bones.add(o.skeleton);
  for(const m of (Array.isArray(o.material)?o.material:[o.material,o.customDepthMaterial])) if(m)mats.add(m);
 });
 mats.forEach(m=>{for(const v of Object.values(m)) if(v?.isTexture)textures.add(v);m.dispose();});
 textures.forEach(a=>a.dispose());geo.forEach(a=>a.dispose());bones.forEach(a=>a.dispose?.());
}
async function mount(e,v){
 const arena=e.arena,c=arena.castOpponent;
 if(!v||arena.fightView!==v||c?.root?.name!=='Story character brick')return;
 const same=()=>arena.fightView===v&&arena.castOpponent===c&&!v.brickArtDisposed;
 const payload=await prepare();if(!payload||!same())return;
 const loader=new THREE.GLTFLoader();
 const [loaded,oldHead]=await Promise.all([parse(payload.mesh,loader),parse(payload.head,new THREE.GLTFLoader())]);
 if(!same()){disposeArt(loaded.scene);disposeArt(oldHead.scene);return;}
 const correctives=payload.paint,graft=payload.neck;
 const clone=loaded.scene;clone.scale.setScalar(1.16);clone.name='Brick · original face · fitted neck · shared combat rig';clone.updateMatrixWorld(true);
 const skinned=[];let triangles=0;
 clone.traverse(m=>{if(m.isSkinnedMesh){skinned.push(m);m.frustumCulled=false;m.castShadow=true;m.receiveShadow=false;triangles+=(m.geometry.index?.count||m.geometry.attributes.position.count)/3}});
 if(!skinned.length)throw Error('The approved Brick sculpt did not load');
 const vel=()=>new THREE.Vector3(),quat=()=>new THREE.Quaternion();
 const bones=Object.fromEntries(skinned[0].skeleton.bones.map(b=>[b.name,b]));
 const points=Object.fromEntries(Object.entries(bones).map(([k,b])=>[k,b.position.clone()]));
 const base=Object.fromEntries(Object.keys(points).map(k=>[k,bones[k].quaternion.clone()]));
 // Apply rotation blending in the sculpt's own space. The stock GLTF
 // matrix blend collapses narrow elbows and shoulders in a tight boxing guard.
 const ix=skinned[0].skeleton.bones.map(b=>b.name), real=ix.map(()=>new THREE.Vector4()),dual=ix.map(()=>new THREE.Vector4());
 const transQ=quat(), tr=vel();
 const fit=THREE.MathUtils.smoothstep;
 // Normal follows the same continuous fitting field as the surface; evaluate
 // the local Jacobian, so import UV seams do not split the lighting.
 function reshape(p,n,i,field){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),eps=.0004;
   const point=field(x,y,z);
   const X=vel().fromArray(field(x+eps,y,z)).sub(vel().fromArray(field(x-eps,y,z)));
   const Y=vel().fromArray(field(x,y+eps,z)).sub(vel().fromArray(field(x,y-eps,z)));
   const Z=vel().fromArray(field(x,y,z+eps)).sub(vel().fromArray(field(x,y,z-eps)));
   const normal=vel().crossVectors(Y,Z).multiplyScalar(n.getX(i))
    .addScaledVector(vel().crossVectors(Z,X),n.getY(i))
    .addScaledVector(vel().crossVectors(X,Y),n.getZ(i)).normalize();
   if(normal.lengthSq()>.000001)n.setXYZ(i,normal.x,normal.y,normal.z);
   p.setXYZ(i,...point);
 }
 const headHost=oldHead.scene;
 headHost.name='Brick original authored face';
 headHost.position.set(0,.006,-.014);
 headHost.scale.set(.89,.83,.88);

 // Preserve the head's facial geometry and UVs. Affect only the inferior nape.
 const originalMouth=[];
 headHost.traverse(o=>{
  if(!o.isMesh)return;
  if(o.morphTargetDictionary?.jaw!==undefined)originalMouth.push(o);
  o.geometry=o.geometry.clone();
  const g=o.geometry, p=g.attributes.position, n=g.attributes.normal, local=p.clone();
  g.setAttribute('authorCoord',local);
  o.castShadow=true; o.receiveShadow=false;
  o.material=o.material.clone();
  o.material.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 authorCoord; varying vec3 vAuthor; varying vec3 vGraftRest;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvAuthor=authorCoord;vGraftRest=position;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vAuthor; varying vec3 vGraftRest;')
    .replace('#include <map_fragment>',`#include <map_fragment>
      float graftAngle=abs(atan(vGraftRest.x,.002-vGraftRest.z));
      float flank=sin(min(graftAngle,1.57));
      float cutTop=1.964-.084*pow(flank,4.);
      if(graftAngle<1.49 && vGraftRest.y<cutTop-.012 && vGraftRest.y>1.636)discard;
      float rear=1.-smoothstep(-.15,.12,vAuthor.z);
      float lower=1.-smoothstep(-.09+.156*rear,.052+.212*rear,vAuthor.y);
      float cream=(1.-smoothstep(.022,.16,abs(vAuthor.x)))*smoothstep(.035,.20,vAuthor.z);
      vec3 neckCoat=mix(vec3(.285,.139,.070),vec3(.34,.235,.155),cream*.86);
      float hair=clamp((dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))-.28)*(.28+.63*(1.-rear)),-.11,.11);
      // Use shared skin color through the rear join, not the noisy baked edge.
      diffuseColor.rgb=mix(diffuseColor.rgb,neckCoat*(1.+hair),lower*.96);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float napeRear=1.-smoothstep(-.135,.044,vAuthor.z);
      float napeLower=1.-smoothstep(.082,.256,vAuthor.y);
      // The scanned bust has overlapping and reverse-wound triangles on
      // its cut underside. Use exterior-facing normals on the nape only.
      if(!gl_FrontFacing)normal=normalize(mix(normal,-normal,clamp(napeRear*napeLower*2.,0.,1.)));
    `);
  };
  o.material.customProgramCacheKey=()=> 'brick-authored-head-flexing-nape';
  // Smooth the old neck's underside inward where it nests into the sculpted neck.
  const field=(x,y,z)=>{
   const lo=1-fit(y,-.13,.075), rear=1-fit(z,-.14,.12);
   return [x*(1-.26*lo),y-.033*lo*rear,z-.020*lo*rear];
  };
  for(let i=0;i<p.count;i++){
   if(p.getY(i)<.075)reshape(p,n,i,field);
   const x=local.getX(i),y=local.getY(i),z=local.getZ(i);
   // At the rear seam continue the outward nape normal instead of keeping
   // the old bust's downward-facing rim normal. Face and ears are untouched.
   const w=(1-fit(y,.071,.239))*(1-fit(z,-.093,-.015));
   if(w>.00001){
     const a=vel().fromBufferAttribute(n,i), b=vel().set(x*2.9,.035,-.87).normalize();
     a.lerp(b,w*.89).normalize();n.setXYZ(i,a.x,a.y,a.z);
   }
  }
  p.needsUpdate=n.needsUpdate=true;g.computeBoundingSphere();
 });
 const tailCoat=(mesh)=>{
   const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal;
   // Keep a closed top instead of a clipped ring. The sculpt's old skull is
   // folded into the new head's interior; no detached rim can cross the coat.
   const field=(x,y,z)=>{
    const back=1-fit(z,-.112,.060);
    const upper=fit(y,1.602,1.783);
    const tuck=fit(y+.052*fit(z,.025,.15),1.706,1.823);
    const center=.02;
    const radial=(1-.10*upper)*(1-.76*tuck);
    const radiusZ=1-.72*tuck;
    const referenceZ=(z+.035)*(1-.58*upper*(1-back))-.035-.034*upper*back;
    return [x*radial, y+(1-tuck)*.033*upper*back-.27*fit(y,1.815,2.036),center+(referenceZ-center)*radiusZ];
   };
   for(let i=0;i<p.count;i++)if(p.getY(i)>1.575)reshape(p,n,i,field);
   p.needsUpdate=n.needsUpdate=true;g.computeBoundingSphere();
 };
 clone.getObjectByName('Face')?.traverse(o=>{if(o.isMesh)o.visible=false;});

 // Retarget lower-body surface only; the fight world's actual positions and contact stay unchanged.
 const kneeShape=[new THREE.Vector4(),new THREE.Vector4()];
 const kneeQuat=[new THREE.Vector4(),new THREE.Vector4()];
 // Deformation-only surface refinements. Do not translate game joints or soles.
 const roundLeg = Object.fromEntries(['bindT','bindK','bindF','liveT','liveK','liveF'].map(k=>[k,[vel(),vel()]]));
 for(let i=0;i<2;i++){
  const s=i?'R':'L';
  for(const [k,n] of [['bindT','thigh'],['bindK','knee'],['bindF','foot']])roundLeg[k][i].copy(points[n+s]);
 }
 const useDual=(shader,coat=false,correct=false,shorts=false,legSurface=coat)=>{
  shader.uniforms.brickReal={value:real};shader.uniforms.brickDual={value:dual};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   uniform vec4 brickReal[${ix.length}];uniform vec4 brickDual[${ix.length}];
   vec4 bR,bD;
   vec4 bpm(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
   vec3 brot(vec4 q,vec3 p){return p+2.0*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
   void bskin(){
    vec4 ref=brickReal[int(skinIndex.x)];bR=vec4(0.0);bD=vec4(0.0);
    for(int j=0;j<4;j++){
     int i=int(skinIndex[j]);float w=skinWeight[j]*(dot(ref,brickReal[i])<0.0?-1.0:1.0);
     bR+=w*brickReal[i];bD+=w*brickDual[i];
    }
    float n=max(length(bR),1e-6);bR/=n;bD/=n;bD-=bR*dot(bR,bD);
   }`)
   .replace('#include <skinbase_vertex>','bskin();')
   .replace('#include <skinnormal_vertex>','objectNormal=brot(bR,objectNormal);')
   .replace('#include <skinning_vertex>','transformed=brot(bR,transformed)+2.0*bpm(bD,vec4(-bR.xyz,bR.w)).xyz;');
  if(legSurface||shorts){
   shader.uniforms.brickKneeShape={value:kneeShape};
   shader.uniforms.brickKneeQuat={value:kneeQuat};
   shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
     uniform vec4 brickKneeShape[2];
     uniform vec4 brickKneeQuat[2];
   `);
   if(legSurface)shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     // Only the occult upper-thigh strip needs room beneath the cuff.
     // Keep the exposed skin untouched, and avoid triangles sawtoothing
     // through the garment when its lower edge folds on a deep roll.
     float wornUnder=smoothstep(.694,.728,position.y)*(1.-smoothstep(.771,.871,position.y));
     float legInner=smoothstep(.018,.076,abs(position.x))*(1.-smoothstep(.336,.386,abs(position.x)));
     float s=sign(position.x);
     transformed.x-=.28*wornUnder*legInner*(position.x-.165*s);
     transformed.z-=.30*wornUnder*legInner*(position.z+.017);
   `);
   if(legSurface){
    for(const [k,value] of Object.entries(roundLeg))shader.uniforms[k]={value};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      uniform vec3 bindT[2],bindK[2],bindF[2],liveT[2],liveK[2],liveF[2];
    `).replace('#include <skinning_vertex>',`
     vec3 restIn=transformed;
     #include <skinning_vertex>
     int sideLeg = position.x < 0. ? 0 : 1;
     float legBand=smoothstep(.266,.454,position.y)*(1.-smoothstep(.642,.790,position.y));
     float kneeflex=brickKneeShape[sideLeg].w;
     if(legBand>0. && abs(position.x)<.398){
       float y=restIn.y;
       vec3 k0=bindK[sideLeg], k=liveK[sideLeg];
       vec3 u0=(bindT[sideLeg]-k0)/max(bindT[sideLeg].y-k0.y,.001);
       vec3 d0=(k0-bindF[sideLeg])/max(k0.y-bindF[sideLeg].y,.001);
       vec3 u=(liveT[sideLeg]-k)/max(bindT[sideLeg].y-k0.y,.001);
       vec3 d=(k-liveF[sideLeg])/max(k0.y-bindF[sideLeg].y,.001);
       float offset=y-k0.y;
       float t=smoothstep(-.211,.218,offset);
       vec3 restCenter=k0+offset*mix(d0,u0,t);
       vec3 radial=restIn-restCenter;
       // Round the anatomical section continuously through the hinge. Shortens
       // the outer kneecap and relieves the inner calf contact in deepest flex.
       float crease=exp(-offset*offset*65.);
       float turn=.42+.58*kneeflex;
       vec3 fore=brickKneeShape[sideLeg].xyz;
       vec3 axis=normalize(u+d);
       vec3 lat=normalize(cross(axis,fore));
       // The rest calf has a bulky lower lobe. Flex should stretch it along
       // the shin rather than squeeze that lobe into a pointed corner.
       float calfOff=(y-.402)/.103;
       float calfArc=exp(-calfOff*calfOff);
       float rear=smoothstep(.021,.110,-radial.z);
       radial.z*=1.-rear*calfArc*(.18+.27*kneeflex);
       radial.x*=1.-rear*calfArc*(.055+.095*kneeflex);
       vec3 poseR=brot(bR,radial);
       poseR-=fore*dot(poseR,fore)*(.18*crease*turn);
       poseR+=lat*dot(poseR,lat)*(.042*crease*kneeflex);
       vec3 rounded=k+offset*mix(d,u,t)+poseR-fore*(.036*crease*turn);
       transformed=mix(transformed,rounded,.91*legBand);
     }
   `);
   }
   if(shorts)shader.vertexShader=shader.vertexShader.replace('#include <skinning_vertex>',`
     #include <skinning_vertex>
     int hemSide = position.x < 0.0 ? 0 : 1;
     float hembend = brickKneeShape[hemSide].w;
     float hem = smoothstep(.682,.732,position.y)*(1.-smoothstep(.765,.845,position.y));
     float frontHem = smoothstep(.007,.130,position.z);
     float nearLeg=smoothstep(.043,.120,abs(position.x))*(1.-smoothstep(.295,.355,abs(position.x)));
     // Follow the thigh outward/down from the cuff so it drapes instead of
     // slicing the quadriceps or bridging the thigh with a hard corner.
     transformed+=brot(brickKneeQuat[hemSide],vec3(0.,-.027,.019))*(hembend*hem*frontHem*nearLeg);
   `);
  }
  if(correct)shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 brickPoseFix;').replace('#include <displacementmap_vertex>','transformed+=brickPoseFix;\n#include <displacementmap_vertex>');
  if(shorts)shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      // Fitted cloth stays outside the thigh during the game's deep rolls.
      float ease=(1.-smoothstep(.77,1.025,position.y))*smoothstep(.689,.730,position.y)*(1.-smoothstep(.31,.377,abs(position.x)));
      float nearCentre=1.-smoothstep(.01,.11,abs(position.x));
      transformed.x+=sign(position.x)*ease*(.021*(1.-nearCentre)+.003*nearCentre);
      transformed.z+=(position.z-.004)*.23*ease;
      float cuffMask=smoothstep(.034,.135,position.z)*(1.-smoothstep(.22,.285,abs(position.x)));
      transformed.z+=.010*ease*cuffMask;
      float front=smoothstep(.095,.18,position.z);
      float panel=smoothstep(.74,.79,position.y)*(1.-smoothstep(.86,1.01,position.y));
      transformed.z-=.043*front*panel*(.5+.5*nearCentre);
      transformed.y-=ease*(.010+.009*nearCentre);
  `);
  if(coat){
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 brickRestCoat;').replace('#include <begin_vertex>','#include <begin_vertex>\nbrickRestCoat=position;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
     varying vec3 brickRestCoat;
     float coatHash(vec3 p){p=fract(p*.3183099+vec3(.11,.19,.23));p*=19.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
     float coatNoise(vec3 p){
      vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
      return mix(mix(mix(coatHash(i),coatHash(i+vec3(1,0,0)),f.x),mix(coatHash(i+vec3(0,1,0)),coatHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(coatHash(i+vec3(0,0,1)),coatHash(i+vec3(1,0,1)),f.x),mix(coatHash(i+vec3(0,1,1)),coatHash(i+vec3(1,1,1)),f.x),f.y),f.z);
     }`).replace('#include <color_fragment>',`#include <color_fragment>
      vec3 fibre=brickRestCoat*vec3(310.,285.,118.);
      float coverage=1.-smoothstep(.28,1.1,max(length(dFdx(fibre)),length(dFdy(fibre))));
      float coats=(coatNoise(fibre)-.5)*coverage*.22+(coatNoise(brickRestCoat*vec3(85.,72.,29.))-.5)*.10;
      diffuseColor.rgb*=1.+coats;`);
  }
 };
 // Join the old hide to the same deforming neck as the torso. The face is
 // rigidly head-weighted; only the lower side/rear shares the chest/neck.
 // In a roll the two surfaces therefore flex together, not as a rigid mask.
 const originalParts=[];headHost.updateMatrixWorld(true);
 headHost.traverse(m=>{if(m.isMesh)originalParts.push(m);});
 originalMouth.length=0;
 for(const source of originalParts){
  const g=source.geometry,p=g.attributes.position,n=g.attributes.normal;
  const SI=new Uint16Array(p.count*4),SW=new Float32Array(p.count*4);
  const baked=source.matrixWorld.clone(), N=new THREE.Matrix3().getNormalMatrix(baked);
  const v0=vel(),nv=vel();
  for(let i=0;i<p.count;i++){
    v0.fromBufferAttribute(p,i).applyMatrix4(baked).add(points.head);
    nv.fromBufferAttribute(n,i).applyMatrix3(N).normalize();
    p.setXYZ(i,v0.x,v0.y,v0.z);n.setXYZ(i,nv.x,nv.y,nv.z);
    const t=1-fit(v0.z,-.10,.115), a=t*(1-fit(v0.y,1.686,1.864));
    const b=fit(v0.y,1.58,1.697);
    SI.set([ix.indexOf('chest'),ix.indexOf('neck'),ix.indexOf('head'),0],i*4);
    SW.set([a*(1-b),a*b,1-a,0],i*4);
  }
  // glTF morph targets are relative. Preserve their shape in the new units.
  for(const a of g.morphAttributes.position||[]){
    const S=headHost.scale;
    for(let i=0;i<a.count;i++)a.setXYZ(i,a.getX(i)*S.x,a.getY(i)*S.y,a.getZ(i)*S.z);
    a.needsUpdate=true;
  }
  const shade=source.material.onBeforeCompile;
  source.material.onBeforeCompile=sh=>{useDual(sh);shade(sh);};
  source.material.roughness=.84;source.material.skinning=true;
  const m=new THREE.SkinnedMesh(g,source.material);
  m.name=source.name;m.frustumCulled=false;m.castShadow=true;m.receiveShadow=false;
  m.bind(skinned[0].skeleton,skinned[0].bindMatrix);
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(SI,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(SW,4));
  m.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,skinning:true,morphTargets:true});
  m.customDepthMaterial.onBeforeCompile=sh=>useDual(sh);
  m.customDepthMaterial.customProgramCacheKey=()=> 'brick-authored-short-skinned-shadow';
  if(m.morphTargetDictionary?.jaw!==undefined)originalMouth.push(m);
  g.computeBoundingSphere();clone.add(m);
 }
 // Authoring vertices, original sampled coat and skin weights come
 // from Blender. Nothing replaces the approved head in front of the ear line.
 const graftGeo=new THREE.BufferGeometry(), graftIndices=[];
 for(let j=0;j<graft.p.length;j++)graftIndices.push(ix.indexOf('chest'),ix.indexOf('neck'),ix.indexOf('head'),0);
 graftGeo.setAttribute('position',new THREE.Float32BufferAttribute(graft.p.flat(),3));
 graftGeo.setAttribute('color',new THREE.Float32BufferAttribute(graft.c.flat(),3));
 graftGeo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(graftIndices,4));
 graftGeo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(graft.w.flatMap(x=>[...x,0]),4));
 graftGeo.setIndex(graft.i.flat());
 graftGeo.computeVertexNormals();graftGeo.computeBoundingSphere();
 const graftMat=new THREE.MeshStandardMaterial({roughness:.84,vertexColors:true,skinning:true});
 graftMat.onBeforeCompile=sh=>{
  useDual(sh);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vCoat;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCoat=position;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vCoat;\nfloat grainAt(vec3 p){p=fract(p*.3183099+vec3(.11,.19,.23));p*=19.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}')
   .replace('#include <color_fragment>',`#include <color_fragment>
    vec3 fibre=vCoat*vec3(302.,247.,132.);
    float fade=1.-smoothstep(.42,2.4,max(length(dFdx(fibre)),length(dFdy(fibre))));
    float fur=grainAt(floor(fibre))-.5;
    float grain=grainAt(floor(vCoat*vec3(93.,72.,48.)))-.5;
    diffuseColor.rgb*=1.+.09*fur*fade+.048*grain;`);
 };
 graftMat.customProgramCacheKey=()=> 'brick-sculpted-rear-neck-single';
 const sculpted=new THREE.SkinnedMesh(graftGeo,graftMat);
 sculpted.frustumCulled=false;sculpted.name='Brick Blender nape';
 sculpted.bind(skinned[0].skeleton,skinned[0].bindMatrix);
 clone.add(sculpted);
 const meshes=[], sole={L:[],R:[]};
 const keyOf=(x,y,z)=>[x,y,z].map(v=>Math.round(v*100000)).join(',');
 const axisPoints=(x,y,z)=>[x,z,-y];
 const paint=new Map((correctives?.vertices||[]).map(([p,d])=>{
   const a=axisPoints(...p);
   const side=a[0]<0?'L':'R', H=points['hand'+side], E=points['elbow'+side];
   const along=vel().fromArray(a).sub(H).dot(E.clone().sub(H).normalize());
   const cuff=1-.90*(1-fit(along,-.012,.118))*fit(along,-.085,-.035);
   return [keyOf(...a),{a,d:d.map(q=>q?axisPoints(...q):null),side,cuff}];
 }));
 for(const mesh of skinned){
  if(!mesh.skeleton.bones.every((b,i)=>b.name===ix[i]))throw Error('Preview material skin bone order differs');
  const coat=mesh.material.vertexColors&&mesh.material.name.startsWith('Fawn');
  const correct=coat&&paint.size>0;
  const shorts=mesh.material.name==='Oxblood woven satin'||mesh.material.name==='Faded brass thread'||mesh.material.name==='Black edge binding';
  if(shorts){
    const g=mesh.geometry, p=g.attributes.position, inds=g.attributes.skinIndex, ws=g.attributes.skinWeight;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      if(y<.690||y>.99||Math.abs(p.getX(i))>.365)continue;
      // Same support blend as the skin underneath at the upper thigh.
      // Hems ride the thighs all the way around; the gusset follows the pelvis.
      const central=1-fit(Math.abs(p.getX(i)),.016,.098);
      const anterior=fit(p.getZ(i),.074,.169);
      const joint=fit(y,.740,1.047);
      const t=Math.max(joint,.89*central*(1-.62*anterior));

      const side=p.getX(i)<0?'L':'R';
      inds.setXYZW(i,ix.indexOf('hips'),ix.indexOf('thigh'+side),0,0);
      ws.setXYZW(i,t,1-t,0,0);
    }
  }
  if(correct){
    const p=mesh.geometry.attributes.position,list=[],delta=new THREE.Float32BufferAttribute(new Float32Array(p.count*3),3);
    delta.setUsage(THREE.DynamicDrawUsage);mesh.geometry.setAttribute('brickPoseFix',delta);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      let k=paint.get(keyOf(x,y,z));
      if(!k)for(const ox of [-1,0,1])for(const oy of [-1,0,1])for(const oz of [-1,0,1]){
        const v=paint.get(keyOf(x+ox*.00001,y+oy*.00001,z+oz*.00001));
        if(v&&Math.hypot(x-v.a[0],y-v.a[1],z-v.a[2])<.000002)k=v;
      }
      if(k)list.push([i,k]);
    }
    if(list.length<.9*paint.size)throw Error('Corrective mesh no longer matches approved asset');
    meshes.push({delta,list});
  }
  if(!coat && !shorts && mesh.material.name==='Black oiled leather'){
    const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
    for(let i=0;i<p.count;i++){
      if(p.getY(i)<.76)continue;
      const side=p.getX(i)<0?'L':'R', H=points['hand'+side];
      const v=points['elbow'+side].clone().sub(H).normalize();
      const field=(x,y,z)=>{
        const r=vel().set(x,y,z).sub(H),along=r.dot(v);
        const t=fit(along,-.052,.046);
        const cross=r.clone().addScaledVector(v,-along);
        // Close to the forearm the padded glove tapers into its wrap.
        const cuffScale=1-.11*t;
        return H.clone().addScaledVector(v,along+.031*t).addScaledVector(cross,cuffScale).toArray();
      };
      const along=vel().fromBufferAttribute(p,i).sub(H).dot(v);
      if(along<-.06)continue;
      reshape(p,n,i,field);
      const grip=.87*fit(along,-.029,.057);
      si.setXYZW(i,ix.indexOf('hand'+side),ix.indexOf('elbow'+side),0,0);
      sw.setXYZW(i,1-grip,grip,0,0);
    }
    p.needsUpdate=n.needsUpdate=true;g.computeBoundingSphere();
  }
  if(/Black oiled leather|Black edge binding|Faded brass thread/.test(mesh.material.name)){
    const g=mesh.geometry, p=g.attributes.position, inds=g.attributes.skinIndex,ws=g.attributes.skinWeight;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i),x=p.getX(i);
      if(y<=.11||y>=.395||Math.abs(x)<.077||Math.abs(x)>.38)continue;
      const s=x<0?'L':'R', a=fit(y,.135,.382);
      inds.setXYZW(i,ix.indexOf('foot'+s),ix.indexOf('knee'+s),0,0);
      ws.setXYZW(i,1-a,a,0,0);
    }
  }
  if(mesh.material.name==='Tread rubber'){
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),side=x<0?'L':'R';
      sole[side].push(vel().fromBufferAttribute(p,i).sub(points['foot'+side]));
    }
  }
  if(coat){
    const g=mesh.geometry, p=g.attributes.position, inds=g.attributes.skinIndex,ws=g.attributes.skinWeight;
    for(let i=0;i<p.count;i++){
      const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i),side=p.getX(i)<0?'L':'R';
      if(y>.13&&y<.985&&x<.355){
        // Same blend as the flexible boot collar. The sole below 0.11 m
        // remains rigid and is still planted by the original contact solve.
        const a=fit(y,.135,.382), front=fit(z,.014,.130), back=1-fit(z,-.133,-.017);
        // Blend around the physical joint line; the front caps over the shin
        // while the rear contact fold is closer to the real knee center.
        const b=fit(y,.424-.020*front+.023*back,.698-.028*front-.015*back);
        const hip=fit(y,.732,1.037);
        const w=[a*b*(1-hip),a*(1-b)*(1-hip),(1-a)*(1-hip),hip];
        inds.setXYZW(i,ix.indexOf('thigh'+side),ix.indexOf('knee'+side),ix.indexOf('foot'+side),ix.indexOf('hips'));
        ws.setXYZW(i,...w);
      }
      if(y>1.62){
        const hm=fit(y,1.679,1.856);
        if(y>1.68||x<.255){
          const neck=fit(y,1.580,1.697);
          inds.setXYZW(i,ix.indexOf('chest'),ix.indexOf('neck'),ix.indexOf('head'),0);
          ws.setXYZW(i,(1-hm)*(1-neck),(1-hm)*neck,hm,0);
        }
      }
    }
    tailCoat(mesh);
  }
  mesh.material.onBeforeCompile=(s)=>useDual(s,coat,correct,shorts);mesh.material.customProgramCacheKey=()=>coat?'brick-live-corrected-dq':shorts?'brick-live-cloth-dq':'brick-live-dq';
  mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,skinning:true});
  mesh.customDepthMaterial.onBeforeCompile=(s)=>useDual(s,false,correct,shorts,coat);mesh.customDepthMaterial.customProgramCacheKey=()=>correct?'brick-live-corrected-depth':shorts?'brick-live-cloth-depth':'brick-live-dq-depth';
 }
 // Keep the exact level lighting and stock feet/collision volumes. Only
 // the visible mesh changes; no art resources can block the fight entrance.
 const hidden=new Map();
 const hideOriginal=()=>c.root.traverse(o=>{
  if(!o.isMesh&&!o.isLine&&!o.isPoints)return;
  let n=o;while(n&&n!==c.root){if(n===clone)return;n=n.parent;}
  if(!hidden.has(o))hidden.set(o,o.layers.mask);
  o.layers.mask=0;
 });
 c.root.add(clone);
 const sourceInverse=new THREE.Matrix4(),mat=new THREE.Matrix4(),outP=Object.fromEntries(ix.map(n=>[n,vel()])),outQ=Object.fromEntries(ix.map(n=>[n,quat()]));
 const liveP=Object.fromEntries(ix.map(n=>[n,vel()])),liveQ=Object.fromEntries(ix.map(n=>[n,quat()]));
 const sc=clone.scale.x, anchorRest=.99, support={};
 const restDir=(parent,child)=>points[child].clone().sub(points[parent]).normalize();
 const headChain=['spine','chest','neck','head'],parent={spine:'hips',chest:'spine',neck:'chest',head:'neck'};
 function sync(){
   c.root.updateWorldMatrix(true,true);
   sourceInverse.copy(c.root.matrixWorld).invert();
   for(const n of ix){
      mat.multiplyMatrices(sourceInverse,c.joints[n].matrixWorld);
      liveP[n].setFromMatrixPosition(mat);
      liveQ[n].setFromRotationMatrix(mat).normalize();
   }
   const from=(n,m)=>points[n].clone().sub(points[m]);
   outP.hips.copy(points.hips).add(liveP.hips.clone().sub(vel().set(0,anchorRest,0)).multiplyScalar(1/sc));
   outQ.hips.copy(liveQ.hips);
   // Prevent the pose transfer from collapsing a heavy character into
   // an unweighted full squat. Weight stays over the feet, upper body and
   // glove paths are anchored to the same stock fight pose.
   let stanceLift=0;
   for(const side of ['L','R']){
     const sign=side==='L'?-1:1,T='thigh'+side,K='knee'+side,F='foot'+side;
     const h=outP.hips.clone().add(from(T,'hips').applyQuaternion(outQ.hips));
     const ankle=vel().set(points[F].x+liveP[F].x/sc-sign*.19,.142+Math.max(0,liveP[F].y-.117)/sc,liveP[F].z/sc);
     const u=points[T].distanceTo(points[K]),l=points[K].distanceTo(points[F]);
     const d=Math.sqrt(u*u+l*l+2*u*l*Math.cos(1.69));
     const flat=(h.x-ankle.x)**2+(h.z-ankle.z)**2;
     const missing=Math.sqrt(Math.max(0,d*d-flat))-(h.y-ankle.y);
     const blend=fit(missing,0,.065);
     stanceLift=Math.max(stanceLift,Math.max(0,missing)*blend);
   }
   stanceLift=Math.min(.118,stanceLift);
   outP.hips.y+=stanceLift;
   for(const n of headChain){
     const p=parent[n];
     outQ[n].copy(liveQ[n]);
     const link=from(n,p);
     if(n==='neck')link.y-=.050;
     if(n==='head'){link.y-=.097;link.z+=.012;}
     outP[n].copy(outP[p]).add(link.applyQuaternion(outQ[p]));
     if(n==='spine')outP[n].y-=stanceLift;
   }
   for(const side of ['L','R']){
     const sign=side==='L'?-1:1, A='arm'+side,E='elbow'+side,H='hand'+side,T='thigh'+side,K='knee'+side,F='foot'+side;
     // Translate the live game directions into the sculpt's bone lengths.
     // Both vectors come from the shared fight solver after arm collision.
     // Keeping their included angle preserves the elbow hinge throughout.
     outP[A].copy(outP.chest).add(from(A,'chest').applyQuaternion(outQ.chest));
     for(const [n,m] of [[A,E],[E,H]]){
        const rest=restDir(n,m),axis=liveP[m].clone().sub(liveP[n]).normalize();
        const outward=vel().set(sign,-.12,.10);
        const shortest=quat().setFromUnitVectors(rest,axis);
        // The native sculpt starts with arms down; do not force the stock
        // star-pose humerus roll onto its broad shoulders. Only apply a bounded
        // twist about the exact solved arm direction; the hinge never changes.
        const stockRest=quat().setFromUnitVectors(rest,vel().set(sign,0,0));
        const stock=quat().copy(liveQ[n]).multiply(stockRest);
        const a=outward.clone().addScaledVector(rest,-outward.dot(rest)).normalize().applyQuaternion(shortest);
        const b=outward.clone().addScaledVector(rest,-outward.dot(rest)).normalize().applyQuaternion(stock);
        b.addScaledVector(axis,-b.dot(axis)).normalize();
        const angle=Math.atan2(axis.dot(a.clone().cross(b)),a.dot(b));
        const max=n===A?.43:.38;
        outQ[n].setFromAxisAngle(axis,THREE.MathUtils.clamp(angle,-max,max)).multiply(shortest);
        outP[m].copy(outP[n]).add(from(m,n).applyQuaternion(outQ[n]));
     }
     // Gloves use the game's hand rotation, with a bind-axis conversion only.
     outQ[H].copy(liveQ[H]).multiply(quat().setFromUnitVectors(vel().set(-sign*.016,-.20,.04).normalize(),vel().set(0,-1,0)));
     outP[T].copy(outP.hips).add(from(T,'hips').applyQuaternion(outQ.hips));
     outP[F].copy(points[F]);outP[F].x+=liveP[F].x/sc-sign*.19;outP[F].y=(liveP[F].y+.034)/sc;outP[F].z=liveP[F].z/sc;
     // The actual game determines ankle travel; keep a supported sole and limit
     // articulation at the shoe, rather than feeding stock shin roll to it.
     const fw=vel().set(0,0,1).applyQuaternion(liveQ[F]);
     const yaw=Math.atan2(fw.x,fw.z);
     const pitch=THREE.MathUtils.clamp(-Math.asin(THREE.MathUtils.clamp(fw.y,-1,1)),-.09,.23);
     outQ[F].setFromEuler(new THREE.Euler(pitch,yaw,0,'YXZ'));
     const v=vel();
     const height=-Math.min(...sole[side].map(p=>v.copy(p).applyQuaternion(outQ[F]).y));
     outP[F].y=height + .0015 + Math.max(0,liveP[F].y-.117)/sc;
     support[side]={rest:height,lift:outP[F].y-height};


     const u=points[K].distanceTo(points[T]),l=points[F].distanceTo(points[K]),delta=outP[F].clone().sub(outP[T]),d=delta.length();
     const dir=delta.normalize(),r=Math.max(Math.abs(u-l)+.00001,Math.min(d,u+l-.00007));
     const a=(u*u-l*l+r*r)/(2*r),b=Math.sqrt(Math.max(u*u-a*a,0));
     // Keep knees following the support plane between pelvis and feet.
     // Fixed bend direction prevents twist discontinuities on short steps.
     const pelvisForward=vel().set(sign*.10,0,1).applyQuaternion(outQ.hips);
     const soleForward=vel().set(sign*.10,0,1).applyQuaternion(outQ[F]);
     const pole=pelvisForward.lerp(soleForward,.40);
     pole.addScaledVector(dir,-pole.dot(dir)).normalize();
     // Retain the authored knee tracking through rolls rather than forcing
     // both kneecaps to the same plane. Bound deviation and exclude singular poses.
     const stock=liveP[K].clone().sub(liveP[T]);
     stock.addScaledVector(dir,-stock.dot(dir));
     const stockProjection=stock.lengthSq();
     if(stockProjection>.002){
       stock.normalize();
       const align=stock.dot(pole);
       pole.lerp(stock,.62*fit(stockProjection,.002,.016)*fit(align,.48,.90)).normalize();
     }
     if(d>r)outP[F].copy(outP[T]).addScaledVector(dir,r);
     support[side].gap=outP[F].y-height;
     outP[K].copy(outP[T]).addScaledVector(dir,a).addScaledVector(pole,b);
     const bendNormal=dir.clone().cross(pole).normalize();
     const vi=side==='L'?0:1;
     roundLeg.liveT[vi].copy(outP[T]);
     roundLeg.liveK[vi].copy(outP[K]);
     roundLeg.liveF[vi].copy(outP[F]);
     const uAxis=outP[K].clone().sub(outP[T]).normalize();
     const lAxis=outP[F].clone().sub(outP[K]).normalize();
     const flex=Math.acos(THREE.MathUtils.clamp(uAxis.dot(lAxis),-1,1));
     kneeShape[side==='L'?0:1].set(pole.x,pole.y,pole.z,fit(flex,.64,1.68));
     support[side].flex=flex;
     for(const [n,m] of [[T,K],[K,F]]){
       const rest=restDir(n,m), current=outP[m].clone().sub(outP[n]).normalize();
       const q=quat().setFromUnitVectors(rest,current);
       const outward=vel().set(sign,0,0).addScaledVector(rest,-sign*rest.x).normalize();
       const after=outward.applyQuaternion(q);
       const plane=bendNormal.clone().multiplyScalar(-sign);
       plane.addScaledVector(current,-plane.dot(current)).normalize();
       const angle=Math.atan2(current.dot(after.clone().cross(plane)),after.dot(plane));
       outQ[n].setFromAxisAngle(current,THREE.MathUtils.clamp(angle,-.35,.35)).multiply(q);
     }
     const tq=outQ[T];kneeQuat[side==='L'?0:1].set(tq.x,tq.y,tq.z,tq.w);
   }
   for(let k=0;k<ix.length;k++){
     const n=ix[k],b=bones[n],q=outQ[n];
     b.position.copy(outP[n]);b.quaternion.copy(q).multiply(base[n]);
     tr.copy(points[n]).applyQuaternion(q).negate().add(b.position);
     transQ.set(tr.x*.5,tr.y*.5,tr.z*.5,0).multiply(q);
     real[k].set(q.x,q.y,q.z,q.w);dual[k].set(transQ.x,transQ.y,transQ.z,transQ.w);
   }
   if(meshes.length){
     const select={};
     for(const side of ['L','R']){
       const a=outP['arm'+side],e=outP['elbow'+side],h=outP['hand'+side];
       const features=e.clone().sub(a).normalize().toArray().concat(h.clone().sub(e).normalize().toArray());
       const distances=correctives.poses.map((pose,i)=>[i,pose[side].reduce((sum,v,j)=>sum+(v-features[j])**2,0)]).sort((a,b)=>a[1]-b[1]).slice(0,4);
       const weights=distances.map(([i,d])=>[i,1/(.025+d)**2]);
       const sum=weights.reduce((a,b)=>a+b[1],0);
       select[side]=weights.map(([i,w])=>[i,w/sum]);
     }
     for(const {delta,list} of meshes){
       for(const [i,v] of list){
         let x=0,y=0,z=0;
         for(const [j,w] of select[v.side]){
           const d=v.d[j];
           if(d){x+=d[0]*w;y+=d[1]*w;z+=d[2]*w;}
         }
         delta.setXYZ(i,x*v.cuff,y*v.cuff,z*v.cuff);
       }
       delta.needsUpdate=true;
     }
   }
   for(const o of originalMouth){const k=o.morphTargetDictionary.jaw;o.morphTargetInfluences[k]=.04+(c.motionState?.hurt||0)*.22;}
   clone.updateMatrixWorld(true);
   hideOriginal();
 }
 // Update once after the stock controller finishes all simulation/contact
 // iterations for the frame. No gameplay/bone position is written back.
 const stockUpdate=v.update;
 let done=false;
 const restore=()=>{
   if(done)return;done=true;
   for(const [node,layers] of hidden)node.layers.mask=layers;
   v.update=stockUpdate;
   clone.parent?.remove(clone);disposeArt(clone);active.delete(v);
 };
 try{sync();}catch(error){restore();throw error;}
 active.set(v,{e,c,v,sync,clone,bones,triangles,skinned,liveP,outP,outQ,support,restore});
 v.update=function(...args){
   const result=stockUpdate.apply(this,args);
   if(!same()){restore();return result;}
   try{sync();}catch(error){restore();console.warn('Brick art fallback',error);}
   return result;
 };
}
window.BrickVisual=Object.freeze({
 prepare,
 attach(e,v){return mount(e,v).catch(error=>console.warn('Brick art fallback',error));},
 detach(v){if(v){v.brickArtDisposed=true;active.get(v)?.restore();}},
 get(v){return active.get(v)||null;}
});
})();
