'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const out=process.argv[2]||'/tmp/gotr-dock-duo';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const server=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'commit',timeout:150000});
  await p.waitForFunction(()=>window.ringfighterGame&&window.app?.engine?.renderer&&window.DreamCore?.scenes?.dream_docks_after,null,{timeout:150000});
  // This film test intentionally enters the scene directly instead of using the menu.
  assert.equal(await p.evaluate(()=>app.engine.ensureTrainingBoxer()),true,'initialize the scene fixture');
  assert.equal(await p.evaluate(()=>Boolean(app.engine.coach?.anatomy)),true);
  await p.evaluate(()=>{
   document.querySelectorAll('dialog[open]').forEach(d=>d.close());
   if(!ringfighterGame.store.current())ringfighterGame.store.create('Disposable Dock Duo QA');
   app.lang='he';DreamScenes.quality('low');
   const r=app.engine.renderer,render=r.render.bind(r);
   r.render=(s,c)=>{if(!DreamScenes.debug||r.getRenderTarget()||window.dockDuoFrame)return render(s,c);};
   if(!StoryScenes.play('dream_docks_after',{timeScale:.0001}))throw Error('Cannot enter the exact Docks win film');
  });
  await p.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug?.rigs?.hook?.castDockFit,null,{timeout:150000});
  const states=[];
  for(const t of [8.5,9.2,9.9,10.7,12.8,14.2,16.1]){
   const {canvas,...state}=await p.evaluate(t=>{
    const d=DreamScenes.debug,r=app.engine.renderer,frame=window.dockDuoPaint??=d.frame;d.frame=()=>{};
    d.seek(t);
    for(let k=0;k<19;k++)frame(1/60);
    const hood=d.scene.getObjectByName('Dockside stranger'),ro=d.rigs.hook;
    window.dockDuoFrame=true;r.render(d.scene,d.camera);window.dockDuoFrame=false;
    return {t,hood:hood?.visible,pos:hood?.position.toArray(),head:d.rigs.fighter.joints.head.rotation.y,
     rourke:{fit:!!ro.castDockFit,visible:ro.root.visible,trim:ro.castDockFit?.triangles},
     subtitle:document.querySelector('.dream-sub')?.textContent,canvas:r.domElement.toDataURL('image/jpeg',.92)};
   },t);
   fs.writeFileSync(out+'/'+t+'.jpg',Buffer.from(canvas.split(',')[1],'base64'));states.push(state);
  }
  assert.ok(states.every(q=>q.rourke.fit&&q.rourke.trim===1832));
  assert.equal(states[0].hood,false);assert.equal(states[1].hood,true);assert.equal(states[2].rourke.visible,true);
  assert.match(states.map(q=>q.subtitle).join(' '),/היית אמור לסיים את זה מהר/);
  assert.match(states.map(q=>q.subtitle).join(' '),/קול מהקהל/);assert.doesNotMatch(states.map(q=>q.subtitle).join(' '),/קאי/);
  assert.ok(Math.abs(states[3].head-states[1].head)>.18,'Lion looks toward the voice before the exit');
  assert.ok(states[4].pos[2]<states[1].pos[2]-1);assert.equal(states.at(-1).hood,false);assert.deepEqual(errors,[]);
  fs.writeFileSync(out+'/state.json',JSON.stringify(states,null,2));console.log(JSON.stringify(states));
 }finally{await b.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
