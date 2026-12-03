'use strict';
// Matched actual Chrome canvas snapshots for the Chapter One finale.
const assert=require('node:assert/strict'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const out=process.argv[2]||'/tmp/gotr-ring-clear-proof',base=process.env.GOTR_RING_BASE;
assert.match(base||'',/^[0-9a-f]{40}$/,'pass the actual exact predecessor SHA');
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const server=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const states=[];
  for(const before of [true,false]){
   const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   if(before){
    const body=execFileSync('git',['show',base+':adventure/story/dream-sets.js'],{encoding:'utf8'});
    await p.route('**/adventure/story/dream-sets.js?*',r=>r.fulfill({contentType:'text/javascript',body}));
   }
   await p.goto('http://127.0.0.1:'+server.address().port+'/?qa=finale',{waitUntil:'commit',timeout:180000});
   await p.waitForFunction(()=>window.ringfighterGame&&window.app?.engine.coach?.anatomy&&window.DreamCore?.scenes.dream_chapter_end,null,{timeout:150000});
   await p.evaluate(()=>{
     document.querySelectorAll('dialog[open]').forEach(x=>x.close());
     if(!ringfighterGame.store.current())ringfighterGame.store.create('Disposable Chapter Finale QA');
     const r=app.engine.renderer,draw=r.render.bind(r);
     r.render=(s,c)=>{if(!DreamScenes.debug||r.getRenderTarget()||window.ringProof)return draw(s,c);};
     if(!StoryScenes.play('dream_chapter_end',{timeScale:.0001}))throw Error('Cannot open exact chapter-end film');
   });
   await p.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&!!DreamScenes.debug?.set,null,{timeout:150000});
   const state=await p.evaluate(()=>{
    const d=DreamScenes.debug,mesh=d.set.group.getObjectByName('signs');
    let bounds=null,atlasCount=0,wallCount=0;
    if(mesh){
     mesh.updateWorldMatrix(true,false);const a=mesh.geometry.attributes.position,q=new THREE.Vector3(),box=new THREE.Box3();
     for(let i=0;i<a.count;i++){
      q.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld);
      if(Math.abs(q.x+4.6)<.76&&Math.abs(q.z+3.3)<.01){box.expandByPoint(q);atlasCount++;}
      else wallCount++;
     }
     if(atlasCount)bounds=[box.min.toArray(),box.max.toArray()];
    }
    return {atlasCount,wallCount,bounds,place:d.scene0.set,id:d.id,version:APP_VERSION.number};
   });
   const img=await p.evaluate(()=>new Promise(resolve=>{
    const d=DreamScenes.debug;d.seek(2.25);d.frame(.04);requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const r=app.engine.renderer;window.ringProof=true;r.render(d.scene,d.camera);window.ringProof=false;resolve(r.domElement.toDataURL('image/jpeg',.95));
    }));
   }));
   fs.writeFileSync(out+(before?'/before.jpg':'/after.jpg'),Buffer.from(img.split(',')[1],'base64'));
   states.push(state);console.log(JSON.stringify(state));assert.deepEqual(errors,[]);await p.close();
  }
  assert.ok(states[0].atlasCount>=4);
  assert.ok(states[0].bounds[0][1]<.92&&states[0].bounds[1][1]>.92);
  assert.equal(states[1].atlasCount,0);assert.equal(states[1].id,'dream_chapter_end');
  assert.equal(states[1].wallCount,states[0].wallCount,'unrelated atlas geometry is unchanged');
  fs.writeFileSync(out+'/state.json',JSON.stringify(states,null,2));
 }finally{await b.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
