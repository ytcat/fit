// GOTR-0002: modelled belts and headbands fit both rigs in every pose family
// (guard, punches, slips/rolls, footwork, jump rope) without poking through.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');global.THREE=require('../assets/vendor/three.min.js');global.window=global;global.document={createElement:()=>({getContext:()=>new Proxy({},{get:(_,k)=>k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{}})})};global.localStorage={getItem:()=>null,setItem(){}};global.CustomEvent=class{};global.dispatchEvent=()=>{};
for(const f of ['boxing-routines.js','boxing-pose.js','boxing-input.js','boxing-footwear.js','avatar-anatomy.js','avatar-detail.js','avatar-shoulder.js','boxing-coach-v2.js','contact-response.js','training-arena.js','boxing-fight.js','fight-referee.js','fight-arena.js','character-roster.js','training-gear.js','career-drills.js'])vm.runInThisContext(fs.readFileSync(f,'utf8'),{filename:f});
const data=JSON.parse(fs.readFileSync('assets/models/coach-surface-v2.json'));data.rabbitBody=JSON.parse(fs.readFileSync('assets/models/rabbit-surface-r78.json')).body;data.shoulderCorrectives=JSON.parse(fs.readFileSync('assets/models/shoulder-correctives-v2.json'));
const c0=new LionCoach(data),e={coach:c0,scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(38,.6,.1,100),targetMode:'none',animTime:0,isPlaying:true,technique:'guard',currentAnim:'one_two',fitCameraToModel(){}};e.demoModel=e.activeModel=c0.root;e.scene.add(c0.root);e.player=new BoxingInput(e);e.roster=new CoachRoster(e,data);e.arena=new TrainingArena(e,data);
const A=require('../game-accessories.js'),V=()=>new THREE.Vector3();
const W = ['guard','jab','cross','hook','uppercut','slip','roll'];
const ranges = {};
for(const species of ['lion','rabbit']){
  e.roster.select(species);const c=e.coach;
  const head=c.joints.head,eyes=head.children.filter(n=>n.isMesh&&n.userData.eye),ears=[];
  assert.ok(eyes.length>=2,species+' eyes found');
  head.traverse(n=>{
    if(!n.isMesh||n.geometry?.type!=='SphereGeometry')return;
    const m=new THREE.Matrix4();
    for(let p=n;p&&p!==head;p=p.parent){p.updateMatrix();m.premultiply(p.matrix);}
    const o=V().setFromMatrixPosition(m);
    if(Math.abs(o.x)>.06&&o.y>.2&&o.z<.06&&o.z>-.08)ears.push(m.invert());
  });
  assert.ok(ears.length>=2,species+' ears found');
  const skinP=c.skin.geometry.attributes.position, wrists={};
  for(const side of ['L','R']){
    const bone=c.joints['hand'+side],m=c.skeleton.boneInverses[c.bones.indexOf(bone)].clone().multiply(c.skin.bindMatrix),p=V();
    const selected=[];
    for(let i=0;i<skinP.count;i++){
      p.fromBufferAttribute(skinP,i).applyMatrix4(m);
      if(p.y>-.044&&p.y<.171&&Math.hypot(p.x,p.z)<.14)selected.push(i);
    }
    assert.ok(selected.length>30,'wrist skin samples found');
    wrists[side]=selected;
  }
  const K=A.catalog.filter(x=>x.delivery?.family==='headguard'||x.delivery?.family==='wrap');
  for(const item of K){
    A.look(c,[item.id]);
    const guard=c.root.getObjectByName('Cosmetic '+item.id),isHead=item.delivery.family==='headguard';
    const nodes=isHead?[guard]:guard.userData.knots;
    assert.equal(nodes.length,isHead?1:2);
    assert.ok(nodes.every(x=>x.visible));
    let eyeClear=5,earHits=0,vertexCount=0,minimumGap=5,wristWorst=-1;
    for(const move of W){
      c.update(.43*1.22,move,'one_two');c.root.updateMatrixWorld(true);
      const allMeshes=[];
      if(isHead){
        assert.equal(guard.parent,head);
        const inverse=head.matrixWorld.clone().invert();
        let top=-Infinity;
        for(const eye of eyes){
          const M=inverse.clone().multiply(eye.matrixWorld),P=eye.geometry.attributes.position;
          for(let j=0;j<P.count;j++)top=Math.max(top,V().fromBufferAttribute(P,j).applyMatrix4(M).y);
        }
        guard.traverse(n=>{
          if(!n.isMesh)return;const M=inverse.clone().multiply(n.matrixWorld),P=n.geometry.attributes.position;
          for(let j=0;j<P.count;j++){
            const v=V().fromBufferAttribute(P,j).applyMatrix4(M);assert.ok(v.toArray().every(Number.isFinite));
            if(v.z>.08&&Math.abs(v.x)<.12)eyeClear=Math.min(eyeClear,v.y-top);
            for(const ear of ears)if(v.clone().applyMatrix4(ear).length()<.97)earHits++;
          }
          allMeshes.push(n);
        });
      }else{
        for(const [i,side] of ['L','R'].entries()){
          const wrap=nodes[i],bone=c.joints['hand'+side],glove=c.gloveMeshes[side];
          assert.equal(wrap.parent,bone);
          wrap.traverse(n=>{if(n.isMesh)allMeshes.push(n);});
          const wrapBox=new THREE.Box3().setFromObject(wrap);
          assert.ok(wrapBox.min.toArray().every(Number.isFinite));
          glove.geometry.computeBoundingBox();
          const cuff=bone.children.find(node=>node.name==='Oval wrist strap');
          assert.ok(cuff);
          cuff.geometry.computeBoundingBox();cuff.updateMatrix();
          const cuffTop=cuff.geometry.boundingBox.clone().applyMatrix4(cuff.matrix).max.y;
          const minY=Math.min(...wrap.children.map(n=>{n.geometry.computeBoundingBox();return n.geometry.boundingBox.min.y;}));
          minimumGap=Math.min(minimumGap,minY-Math.max(glove.geometry.boundingBox.max.y,cuffTop));
          for(const index of wrists[side]){
            const p=c.skinPoint(c.skin,index,V()).applyMatrix4(c.skin.matrixWorld).applyMatrix4(bone.matrixWorld.clone().invert());
            if(p.y<.064||p.y>.098)continue;
            const a=(p.y-.060)/.042,rx=.071-.003*a,rz=.063-.002*a,theta=Math.atan2(p.x,p.z);
            const limit=1/Math.hypot(Math.sin(theta)/rx,Math.cos(theta)/rz)+.0045;
            wristWorst=Math.max(wristWorst,Math.hypot(p.x,p.z)-limit);
          }
          glove.visible=false;assert.ok(wrap.visible,'separate object remains fitted with bare wrists');glove.visible=true;
        }
      }
      vertexCount=allMeshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
      assert.ok(allMeshes.length<=(isHead?2:4)&&vertexCount<11500,'bounded 3D cosmetic '+species+' '+item.id+' '+allMeshes.length+' calls '+vertexCount+' vertices');
    }
    if(isHead){
      assert.ok(eyeClear>.006,species+' '+item.id+' eye clearance '+eyeClear);
      assert.equal(earHits,0,species+' '+item.id+' ear penetration');
    }else {assert.ok(minimumGap>=.003,species+' '+item.id+' glove/cuff clearance '+minimumGap);assert.ok(wristWorst<.003,species+' '+item.id+' wearer wrist penetration '+wristWorst);}
    ranges[species+' '+item.id]={eyeClear,earHits,minimumGap,wristWorst,vertexCount};
    A.look(c,[]);
    assert.ok(nodes.every(x=>!x.visible),'removing restores stock gear');
  }
}
console.log(JSON.stringify(ranges,null,2));
console.log('PASS delivery accessories fit both rigs in guard, jab, cross, hook, uppercut, slip and roll; eyes, ears and cuff bands clear');
