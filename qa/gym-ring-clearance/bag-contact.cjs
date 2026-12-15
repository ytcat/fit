'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs');
// Only the disposable film is directly selected. Measured stock paw/rig and real WebGL renders use production scene assets.
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const out=process.argv[2]||'/tmp/gotr-heavy-bag-proof';
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const s=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  {
   const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));p.on('crash',()=>console.error('Chromium crashed'));
   const cold=process.argv.includes('--cold-open-paw');
   if(cold)await p.addInitScript(()=>{
    const post=Worker.prototype.postMessage,held=[];
    Worker.prototype.postMessage=function(job,...rest){
     if(job?.species==='lion'&&!job.wraps&&job.shape!=='relaxed'&&!window.bagOpenPawReleased){held.push(()=>post.call(this,job,...rest));return;}
     return post.call(this,job,...rest);
    };
    window.releaseBagOpenPaw=()=>{window.bagOpenPawReleased=true;for(const send of held.splice(0))send();};
   });
   await p.goto('http://127.0.0.1:'+s.address().port+'/?gfx=low',{waitUntil:'commit',timeout:180000});
   await p.waitForFunction(()=>window.ringfighterGame&&window.app?.engine?.renderer&&window.DreamCore?.scenes.dream_new_bag,null,{timeout:150000});
   // This film test intentionally enters the scene directly instead of using the menu.
   assert.equal(await p.evaluate(()=>app.engine.ensureTrainingBoxer()),true,'initialize the scene fixture');
   assert.equal(await p.evaluate(()=>Boolean(app.engine.coach?.anatomy)),true);
   await p.evaluate(slow=>Paws.prefetch('lion',{shapes:slow?['relaxed']:['open'],prio:0}),cold);
   await p.waitForFunction(slow=>slow?Paws.isReady('lion','relaxed',false)&&!Paws.isReady('lion','open',false):Paws.isReady('lion','open',false),cold,{timeout:30000});
   console.error('Heavy bag cutscene booted');
   await p.evaluate(()=>{
    document.querySelectorAll('dialog[open]').forEach(x=>x.close());
    if(!ringfighterGame.store.current())ringfighterGame.store.create('Disposable Heavy Bag QA');
    const r=app.engine.renderer,draw=r.render.bind(r);
    r.render=(s,c)=>{if(!DreamScenes.debug||r.getRenderTarget()||window.bagProof)return draw(s,c);};
    if(!StoryScenes.play('dream_new_bag',{timeScale:1}))throw Error('Cannot open bag scene');
   });
   await p.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug?.rigs?.pip?.anatomy,null,{timeout:150000});
   await p.evaluate(()=>{
    const d=DreamScenes.debug; window.manualBag=d.frame; d.frame=()=>{}; d.seek(0);d.ack=999;
   });
   const rows=[];
   for(const target of [1.1,2.1,5.82,6.30,6.40,6.467,6.51,6.57,6.61,6.70,6.80,7.22,7.60,7.80,8.25,8.61]){
    const sample=await p.evaluate(goal=>{
     const d=DreamScenes.debug,r=app.engine.renderer;
     for(let i=0;d.t<goal&&i<150;i++)window.manualBag(1/30);
     if(d.t<goal)throw Error('Could not reach '+goal);
     window.bagProof=true;r.render(d.scene,d.camera);window.bagProof=false;
     const B=BagBreakCore.BAG,sample=DreamCore.sample(DreamCore.scenes.dream_new_bag,d.t),bag=GymReturnCore.hanging(d.t,sample.actors.fighter);
     const pitch=Math.PI*.5*bag.lay,sn=Math.sin(pitch),co=Math.cos(pitch);
     const sdf=q=>{const dx=q.x-bag.x,dy=q.y-bag.y,dz=q.z-bag.z;const h=Math.abs(dy*co-dz*sn)-B.h,u=Math.hypot(dx,dy*sn+dz*co)-B.r;return Math.hypot(Math.max(0,h),Math.max(0,u))+Math.min(Math.max(h,u),0);};
     const hands={}, forearms={};
     for(const [actor,side] of [['fighter','L'],['fighter','R'],['pip','R']]){
      const rig=d.rigs[actor],hand=rig.joints['hand'+side],meshes=[];
      const w=hand.getWorldPosition(new THREE.Vector3()),el=rig.joints['elbow'+side].getWorldPosition(new THREE.Vector3());
      if(GymReturnCore.handTargets(d.t,actor,sample.actors).some(h=>h.side===side&&h.w>.04)){
       const at=new THREE.Vector3();let clearance=Infinity;
       for(let i=0;i<=16;i++){const f=i/16;at.copy(el).lerp(w,f);clearance=Math.min(clearance,sdf(at)-(.070-.022*f));}
       forearms[actor+side]=clearance;
      }
      hand.traverseVisible(m=>{
       if(!m.isMesh||!m.geometry?.attributes?.position)return;
       const a=m.geometry.attributes.position,q=new THREE.Vector3(),p=new THREE.Vector3();let minimum=Infinity,closest=null,inside=0;
       for(let i=0;i<a.count;i+=2){q.fromBufferAttribute(a,i);if(m.isSkinnedMesh)m.applyBoneTransform(i,q);p.copy(q).applyMatrix4(m.matrixWorld);const d=sdf(p);if(d<minimum){minimum=d;closest=p.toArray();}inside+=+(d<-.01);}
       meshes.push({part:m.name,shape:m.userData.shape,lod:m.userData.pawDetail,vertices:a.count,minimum,inside,closest});
      });
      hands[actor+side]=meshes;
     }
     return {sample:goal,t:d.t,calls:r.info.render.calls,hands,forearms,bagState:d.set.objects.oldBag.state,img:r.domElement.toDataURL('image/jpeg',.93)};
    },target);
    const {img,...row}=sample; rows.push(row);
    fs.writeFileSync(out+'/bag-'+sample.sample+'.jpg',Buffer.from(img.split(',')[1],'base64'));
    console.error(JSON.stringify({sample:row.sample,t:row.t,calls:row.calls}));
    if(target===2.1){
     assert.equal(row.hands.fighterR[0].shape,cold?'relaxed':'open','exercise the real tested carry silhouette');
     if(cold){
      await p.evaluate(()=>window.releaseBagOpenPaw());
      await p.waitForFunction(()=>Paws.isReady('lion','open',false),null,{timeout:30000});
     }
    }
   }
   fs.writeFileSync(out+'/state.json',JSON.stringify({rows,errors},null,2));await p.close();
   assert.deepEqual(errors,[]);
   assert.equal(rows.length,16);
   assert.ok(rows.every(q=>q.calls>100&&q.bagState==='new'),'same actual new bag stays visible through carry and installation');
   for(const q of rows){
    assert.ok(Object.values(q.forearms).every(v=>Number.isFinite(v)&&v>-.017),'no forearm runs through the cylinder at '+q.t+' '+JSON.stringify(q.forearms));
    assert.ok(Object.values(q.hands).every(ms=>ms.length&&ms.every(m=>Number.isFinite(m.minimum)&&m.minimum>-.029)),'no paw runs through the cylinder at '+q.t+' '+JSON.stringify(q.hands));
   }
   const pawAt=(i,side)=>rows[i].hands[side][0].minimum;
   assert.ok(pawAt(1,'fighterR')<.072,'Lion stays in contact while carrying');
   assert.ok(pawAt(13,'fighterL')<.054&&pawAt(13,'pipR')<.065,'both actors make contact at the mount');
  }
 }finally{await b.close();s.closeAllConnections();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
