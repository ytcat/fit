'use strict';
// No GPU: parse the actual bus GLB, mount the exact production cabin art, and compare the real story rig's mane sweep to the coach.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),os=require('node:os');
const {execFileSync}=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'authored-bus-qa-')),ROOT=path.join(__dirname,'..');
const THREE=global.THREE=require('../assets/vendor/three.min.js');global.window=global.self=global;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),ink=[];
const F=()=>{},ctx=()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):k==='fillText'?((v)=>ink.push(v)):/^create(Linear|Radial)Gradient$/.test(k)?()=>({addColorStop:F}):F});
global.document={createElement:()=>({getContext:ctx}),createElementNS:()=>{const l={};return {addEventListener:(k,f)=>l[k]=f,removeEventListener:F,set src(v){setTimeout(()=>l.load?.(),0);}};}};
global.ArenaSets=require('../arena-sets.js');
const read=f=>fs.readFileSync(path.join(ROOT,f));
for(const f of ['assets/vendor/GLTFLoader.js','adventure/gloryland-map.js','adventure/story/opening-bus.js','adventure/story/city-assets.js'])vm.runInThisContext(read(f).toString(),{filename:f});
const C=require('../adventure/story/dream-core.js'), CA=global.CityAssets,K=global.GlorylandMap.kit;
K.initProtos();
const make=(openingBus,lang)=>({group:new THREE.Group(),objects:{},disposables:[],opts:{openingBus,lang},K,
  box:(B,x,y,z,w,h,d,col)=>B.add(K.P.box,K.M(x,y,z,w,h,d),K.C(col))});
const geometry=part=>part.geometry.index.count/3;
const parse=async f=>{const b=read(f);return await new Promise((ok,no)=>new THREE.GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'./',ok,no));};
const near=(a,b,e,msg)=>assert.ok(Math.abs(a-b)<=e,msg||a+' vs '+b);
(async()=>{
  const source=await parse('assets/street/ch01-bus/gloryland-bus.glb');
  const defaultSet=make(false,'en'),base=CA.dress(defaultSet,{bus:source}).bus;
  assert.equal(base.cabinArt,false,'shared GLB alone does not create opening actors/panels');
  const set=make(true,'he');const wrapper=CA.dress(set,{bus:source}),city=wrapper.bus;
  const art=city.cabinArt,cam=new THREE.PerspectiveCamera(38,393/852,.1,150);
  assert.deepEqual(art.occupants.marks.map(a=>a.species),['dog','rabbit','bear','fox','otter']);
  assert.deepEqual(art.occupants.marks.map(a=>a.role),['driver','passenger','passenger','passenger','passenger']);
  assert.equal(art.occupants.group.children.length,5);
  let count=0;for(const o of art.occupants.group.children){
    assert.equal(o.children.length,2);count+=geometry(o.children[0])+geometry(o.children[1]);assert.equal(o.children[0].name,'seated posture');
    assert.equal(o.children[0].material,o.children[1].material);
  }
  assert.ok(count<6500,'tight whole-cabin budget (not one high-detail hero per seat)');
  assert.equal(art.panels.length,2);assert.ok(ink.includes(OpeningBus.LIVERY.he[0]));assert.ok(ink.includes(OpeningBus.LIVERY.he[1]));
  const f=new THREE.Group(),dv=[];
  OpeningBus.mount(f,{kind:'fallback',lang:'ru',disposables:dv});
  const f1=new THREE.Group();OpeningBus.mount(f1,{kind:'fallback',lang:'en',disposables:dv});
  for(const lan of ['ru','en'])for(const text of OpeningBus.LIVERY[lan])assert.ok(ink.includes(text));
  assert.ok(f.getObjectByName('Route 12 fallback steering wheel')&&f.getObjectByName('Opening cinematic cabin animals'));
  const local=city.model;local.updateMatrixWorld(true);
  assert.ok(art.rail?.changedVertices>=10,'adjust the existing tubular cap, not the whole handrail mesh');
  const link=m=>m.getObjectByName('Body').children.find(o=>o.isMesh&&/powder-coated handrails/.test(o.material?.name));
  const cap=(m,z)=>{
    const o=link(m),inv=m.matrixWorld.clone().invert(),p=o.geometry.attributes.position;let x=-Infinity;
    for(let i=0;i<p.count;i++){const v=V().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
      if(Math.abs(v.y-2.51)<.026&&Math.abs(v.z-z)<.026)x=Math.max(x,v.x);
    }
    return x;
  };
  base.model.updateMatrixWorld(true);
  near(cap(base.model,-.35),4.55,.004,'stock bus ceiling rail in the real model and untouched in cache');
  near(cap(local,-.80),3.73,.004,'opening-only rail ends at the final supporting pole');
  assert.notEqual(link(base.model).geometry,link(local).geometry);
  assert.ok(art.rail.aisleVertices>300,'replace the narrow rail rows and all uprights only in the opening');
  const throughDeck=(m,z)=>{
    const o=link(m),M=m.matrixWorld.clone().invert().multiply(o.matrixWorld),p=o.geometry.attributes.position;
    return Array.from({length:p.count},(_,i)=>V().fromBufferAttribute(p,i).applyMatrix4(M))
      .filter(v=>v.y<.753 && v.y>.747 && Math.abs(v.z-z)<.026);
  };
  for(const side of [-1,1]){
    assert.ok(throughDeck(base.model,side*.35).length>=45,'stock aisle has five uprights each side');
    assert.equal(throughDeck(local,side*.35).length,0,'old pole bases no longer occupy the aisle');
    assert.ok(throughDeck(local,side*.80).length>=45,'same uprights fixed to the seat line');
  }

  const pale=local.getObjectByName('Body').children.find(o=>/warm ivory/.test(o.material?.name)), inv=local.matrixWorld.clone().invert(),P=pale.geometry.attributes.position;
  for(const panel of art.panels){
    const side=panel.userData.side, center=panel.position.x, old=[];
    for(let i=0;i<P.count;i++){const p=V().fromBufferAttribute(P,i).applyMatrix4(pale.matrixWorld).applyMatrix4(inv);
      if(Math.abs(p.z-side*1.278)<.002&&Math.abs(p.x-center)<1.05&&p.y>1.10&&p.y<1.27)old.push(p);
    }
    assert.ok(old.length>400,'find the actual outdated ivory letters in the real model');
    for(const p of old){
      assert.ok(Math.abs(p.x-center)<1.1&&Math.abs(p.y-panel.position.y)<.227);
      assert.ok((panel.position.z+.012*side-p.z)*side>.01,'opaque plaque in front of the lettering, not over a window');
    }
    if(side<0)assert.ok(center-1.125>.22&&center+1.125<3.86,'curb plaque only on the panel between the solid jambs');
  }
  assert.equal(f.getObjectByName('Opening cinematic cabin animals').children.length,5);
  for(const o of [...set.disposables,...defaultSet.disposables,...dv])if(!o.dispose)throw new Error('untracked GPU object');
  // Hands meet the actual wheel in model space. The source seated rig points +Z and the mount turns him towards bus +X.
  const host=art.occupants.group.children[0],body=host.children[0],gp=body.geometry.attributes.position;
  const gripCenter=[4.50,1.42,.67],hands=[-.178,.178].map(z=>V(gripCenter[0],gripCenter[1],gripCenter[2]+z));
  host.updateMatrix();let distance=[Infinity,Infinity];
  for(let i=0;i<gp.count;i++){const p=V().fromBufferAttribute(gp,i).applyMatrix4(host.matrix);hands.forEach((h,j)=>distance[j]=Math.min(distance[j],p.distanceTo(h)));}
  assert.ok(distance.every(d=>d<.035),'both paws meet the authored wheel rim '+distance);
  // The whole set is on the real stationary coach (nose near the windshield, passengers between seats).
  const occupancy=local.getObjectByName('Body').children.find(o=>/upholstery/.test(o.material?.name));
  const cushionAt=(x,z)=>{
    const r=new THREE.Raycaster(local.localToWorld(V(x,1.3,z)),V(0,-1,0),0,.34);
    return r.intersectObject(occupancy,false)[0]?.point.y+.15;
  };
  city.wrap.position.x=C.BUS_STOP;set.group.updateMatrixWorld(true);
  const heights=art.occupants.marks.map(q=>cushionAt(q.x,q.z));
  assert.ok(heights.every(h=>h>1.07&&h<1.177),'all five positions have actual bus cushions beneath them '+heights);
  const head=host.children[1];let rotation=head.rotation.y;wrapper.frame({t:1},null);assert.notEqual(head.rotation.y,rotation);
  cam.position.set(200,5,0);wrapper.frame({t:2},cam);assert.equal(art.occupants.group.visible,false);
  cam.position.set(C.BUS_STOP-4,2,7);wrapper.frame({t:3},cam);assert.equal(art.occupants.group.visible,true);

  const cine=C.withCity(C.scenes.dream_opening),beams=[];
  local.getObjectByName('Body').traverse(o=>{if(o.isMesh&&!o.material.transparent&&!/upholstery/.test(o.material.name))beams.push(o);});
  for(const name of ['Entry_left_door','Entry_right_door','Exit_left_door','Exit_right_door'])
    local.getObjectByName(name).traverse(o=>{if(o.isMesh&&!o.material.transparent)beams.push(o);});
  const lookouts=[];
  for(let t=4.55;t<=6.20;t+=.05){
    const s=C.sample(cine,t);city.wrap.position.x=s.props.bus[0];
    cam.position.fromArray(s.camera.pos);cam.lookAt(V(...s.camera.look));cam.fov=s.camera.fov||36;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    set.group.updateMatrixWorld(true);
    const seen=art.occupants.group.children.filter(o=>{
      const p=o.getObjectByName('animal head').localToWorld(V(0,.015,.12)),ndc=p.clone().project(cam);
      const D=p.clone().sub(cam.position),len=D.length();
      const hit=new THREE.Raycaster(cam.position,D.normalize(),.1,len-.02).intersectObjects(beams,false)[0];
      if(Math.abs(ndc.x)>.96||Math.abs(ndc.y)>.96||ndc.z>1)return false;
      return !hit;
    }).map(o=>o.userData.species);
    if(seen.length)lookouts.push({t:+t.toFixed(2),seen});
  }
  assert.ok(lookouts.filter(o=>o.seen.includes('dog')).length>=9,'driver fits the 393×852 native camera and isn’t behind solid metal '+JSON.stringify(lookouts));
  assert.ok(lookouts.some(o=>o.seen.filter(k=>k!=='dog').length>=2),'multiple occupied windows fit through the actual film frame');
  city.wrap.position.x=C.BUS_STOP;set.group.updateMatrixWorld(true);

  if(process.env.GOTR_BUS_CAMERA_ONLY){console.log(JSON.stringify(lookouts));return;}
  // Sample the real physical header from below. Trim in the central doorway is not a guessed scene AABB.
  const bodyNode=local.getObjectByName('Body'),metal=[];
  bodyNode.traverse(o=>{if(o.isMesh&&/warm ivory|rubber seals|brushed aluminum/.test(o.material.name))metal.push(o);});
  const scanned=[];
  for(const x of [2.46,2.57,2.68,2.75,2.86,2.97,3.08])for(const z of [3.03,3.06,3.09,3.12,3.15,3.18,3.21,3.24,3.27,3.29]){
    const ray=new THREE.Raycaster(V(x,2.3,z),V(0,1,0),0,.61);
    const hit=ray.intersectObjects(metal,false)[0];
    if(hit)scanned.push(hit.point.y);
  }
  assert.ok(scanned.length>=8,'find the actual door header under side metal');const header=Math.min(...scanned);
  const probe=`(()=>{
    const f=rigs.fighter,m=f.mane,p=m.geometry.attributes.position,v=new THREE.Vector3();
    let high=-1,count=0,x0=100,x1=-100,oldRail=0,stagedRailGap=100;
    if(!f.root.visible)return {high,count,x0,x1,oldRail,stagedRailGap};
    for(let j=0;j<p.count;j++){v.fromBufferAttribute(p,j).applyMatrix4(m.matrixWorld);
      if(v.z>3.03&&v.z<3.29){high=Math.max(high,v.y);count++;x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);}
      const radius=.022,edge=2.36,along=2.25,cross=Math.hypot(v.y-edge,v.z-along);
      if(v.x>=2.69&&v.x<=7.5&&cross<radius)oldRail++;
      if(v.x<=7.5)stagedRailGap=Math.min(stagedRailGap,Math.hypot(Math.max(0,3.51-v.x),Math.max(0,cross-radius)));
    }
    return {high,count,x0,x1,oldRail,stagedRailGap};})()`;
  const sim=(city,purpose,disable)=>{
    const out=path.join(dir,purpose+'.json');const log=execFileSync(process.execPath,['qa/ch1-motion/sim.cjs','dream_opening','7.25','9.55',city,'0.016666666666666666',out],
      {cwd:ROOT,encoding:'utf8',env:{...process.env,PROBE:probe,PATCH:disable?'scene0={...scene0,busEntrance:false};':''}});
    const {rows}=JSON.parse(fs.readFileSync(out,'utf8'));return {rows,high:Math.max(...rows.map(r=>r.probe.high)),summary:JSON.parse(log)};
  };
  const regular=sim('1','stock',true),duck=sim('1','duck',false),fallback=sim('0','fallback',false);
  assert.ok(regular.high>header-.002,'reproduce the old mane at the metal: '+[regular.high,header]);
  assert.ok(duck.high<header-.046,'physical buffer between all swept mane points and the authored header: '+[duck.high,header]);
  const passage=duck.rows.filter(r=>r.probe.count);
  assert.ok(passage.every(r=>r.probe.x0>2.24&&r.probe.x1<3.27),'mane remains far from both physical jambs');
  const formerlyClipped=duck.rows.filter(r=>r.probe.oldRail>0);
  assert.ok(formerlyClipped.length>=8,'detect earlier grab rail intrusion with the old rail length');
  const railGap=Math.min(...duck.rows.map(r=>r.probe.stagedRailGap));
  assert.ok(railGap>.22,'also clear the earlier mounted ceiling grab rail by real geometric separation');
  assert.ok(fallback.high<2.31-.030,'physical buffer under the actual generated header: '+fallback.high);
  // Less sliding is a valid outcome. Do not allow a worse contact than stock.
  assert.ok(duck.summary.fighter.slideMax<=regular.summary.fighter.slideMax+.012, 'no increased foot sliding through the step');
  near(duck.summary.fighter.dropMax,regular.summary.fighter.dropMax,.008,'no increased drop spike');
  const testReport={actors:art.occupants.marks,triangles:count,lookouts,gripContactM:distance,seatY:heights,authoredRoofThresholdM:header,
    oldPeakM:regular.high,stagedPeakM:duck.high,clearanceM:header-duck.high,railGapM:railGap,formerlyClippedFrames:formerlyClipped.length,fallbackPeakM:fallback.high,bothModesFrames:[duck.rows.length,fallback.rows.length],
    footSlideM:duck.summary.fighter.slideMax};
  if(process.env.GOTR_BUS_REPORT)fs.writeFileSync(process.env.GOTR_BUS_REPORT,JSON.stringify(testReport,null,2)+'\n');
  console.log('PASS opening-only mounted plaques, authentic seats and wheel grips, and full real mane sweep: '+JSON.stringify(testReport));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{fs.rmSync(dir,{recursive:true,force:true});});
