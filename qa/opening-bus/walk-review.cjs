// Record the production animation using the actual playback clock and render path.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve,boot}=require('../free-walk-city/serve.cjs');
const expectClip=process.env.GOTR_EXPECT_POLE_CLIP==='1';
const dest=path.resolve(process.argv[2]||'/tmp/gotr-bus-walk');
(async()=>{
 fs.mkdirSync(dest,{recursive:true});
 const s=await serve(), browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  if(expectClip){
   const ref=process.env.GOTR_POLE_BASE;if(!ref||!/^[a-f0-9]{40}$/.test(ref))throw Error('Baseline SHA required');
   for(const file of ['opening-bus.js','dream-core.js']){
    const source=require('node:child_process').execFileSync('git',['show',ref+':adventure/story/'+file]);
    await p.route('**/adventure/story/'+file+'?*',route=>route.fulfill({contentType:'application/javascript',body:source}));
   }
  }
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await boot(p,'http://127.0.0.1:'+s.address().port,'he','Bus walk QA');
  await p.evaluate(()=>CityAssets.load('bus'));
  await p.evaluate(()=>{DreamScenes.quality('low');StoryScenes.play('dream_opening',{noMap:true,onDone:()=>{}});});
  await p.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug?.frame,null,{timeout:150000});
  await p.evaluate(()=>{const r=DreamScenes.debug;r.manualFrame=r.frame;r.frame=()=>{};DreamScenes.seek(5.00);});
  const rows=[];
  let fps=12,last=null,peak=0;
  for(let i=0;i<150;i++){
   const row=await p.evaluate(({fps,poleLine})=>{
     const r=DreamScenes.debug,R=app.engine.renderer,original=R.render;
     try{R.render=()=>{};r.manualFrame(1/(fps*2));}finally{R.render=original;}
     r.manualFrame(1/(fps*2));
     const a=DreamCore.sample(r.scene0,r.t).actors.fighter;
     const poles=[],model=r.set.objects.city?.bus?.model,root=r.rigs.fighter.root,V=THREE.Vector3;
     const bodyHits=[],cameraHits=[];
     if(model&&a.cabin&&a.walking){
       for(const z of [-poleLine,poleLine])for(const x of [-3.8,-1.2,.4,2.2,3.7]){
         const w=model.localToWorld(new V(x,.75,z));
         const pole={x:w.x,z:w.z,min:w.y,max:w.y+1.87};
         if(Math.hypot(r.camera.position.x-w.x,r.camera.position.z-w.z)<.11)cameraHits.push([x,z]);
         if(Math.abs(a.x-w.x)<.95)poles.push(pole);
       }
       if(poles.length){
         const v=new V(), box=new THREE.Box3();
         root.traverseVisible(o=>{
           const g=o.geometry,pp=g?.attributes?.position;if(!pp||!o.isMesh)return;
           if(!g.boundingBox)g.computeBoundingBox();
           box.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
           // Bound a posed mesh conservatively, then check its deformed vertices.
           // Testing bind-pose vertices reads outstretched arms that aren't there.
           if(o.isSkinnedMesh)box.expandByScalar(.62);
           const nearby=poles.filter(q=>box.min.x<=q.x+.044&&box.max.x>=q.x-.044&&
             box.min.z<=q.z+.044&&box.max.z>=q.z-.044&&box.max.y>=q.min&&box.min.y<=q.max);
           if(!nearby.length)return;
           const meshHits=new Set();
           for(let i=0;i<pp.count;i++){
             v.fromBufferAttribute(pp,i);
             if(o.isSkinnedMesh)o.boneTransform(i,v);
             v.applyMatrix4(o.matrixWorld);
             for(const q of nearby)if(!meshHits.has(q)&&v.y>=q.min&&v.y<=q.max&&(v.x-q.x)**2+(v.z-q.z)**2<(poleLine===.35?.023:.043)**2){
               meshHits.add(q);bodyHits.push({mesh:o.name||o.parent?.name||o.type,pole:[q.x,q.z]});
             }
             if(meshHits.size===nearby.length)break;
           }
         });
       }
     }
     return {t:r.t,clock:r.clock,x:a.x,y:a.y,z:a.z,cabin:!!a.cabin,walking:a.walking,ride:a.ride,bodyHits,cameraHits,
      authored:!!r.set.objects.city?.bus,visible:r.rigs.fighter.root.visible,
      img:app.engine.renderer.domElement.toDataURL('image/webp',.89).split(',')[1]};
   },{fps,poleLine:expectClip ? .35 : .80});
   const {img,...details}=row;
   assert.equal(row.authored,true,'uses the real bus GLB');
   if(row.cabin&&row.walking&&last?.cabin)peak=Math.max(peak,Math.hypot(row.x-last.x,row.z-last.z)*fps);
   fs.writeFileSync(path.join(dest,`frame-${String(i).padStart(3,'0')}.webp`),Buffer.from(img,'base64'));
   rows.push(details);last=row;
   if(row.t>9.43)break;
  }
  assert.ok(rows[0].ride>.95&&rows[0].visible,'starts sitting on real bus seat');
  assert.ok(peak>1.1&&peak<1.28,'real clock peak metres per second: '+peak);
  assert.ok(rows.at(-1).t>9.43&&rows.at(-1).y===0&&rows.at(-1).visible,'reaches the pavement');
  assert.deepEqual(errors,[]);
  const hitFrames=rows.filter(v=>v.bodyHits.length||v.cameraHits.length);
  fs.writeFileSync(path.join(dest,'frames.json'),JSON.stringify({fps,peak,rows},null,2));
  if(expectClip)assert.ok(hitFrames.length,'reproduce mesh or camera collision in the old cabin');
  else assert.equal(hitFrames.length,0,JSON.stringify(hitFrames.slice(0,4)));
  console.log(JSON.stringify({fps,peak,count:rows.length,hitFrames:hitFrames.length}));
 }finally{await browser.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
