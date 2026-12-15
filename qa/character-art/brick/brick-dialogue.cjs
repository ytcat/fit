'use strict';
const {strict:assert}=require('node:assert'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('../../free-walk-city/serve.cjs');
const out=process.env.OUT||'/tmp/gotr-brick-talk-evidence';
const original=process.env.GOTR_BRICK_DIALOGUE_BASE||'63160423d1f6b32d887b79408c0a4ed6c3920c53';
(async()=>{
 const server=await serve();const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
  fs.mkdirSync(out,{recursive:true});
  const rows={};
  for(const baseline of [true,false]){
   const p=await b.newPage({viewport:{width:402,height:874},isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block'});
   const key=baseline?'before':'after',errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   if(baseline)for(const f of ['adventure/story/dream-core.js','adventure/story/dream-scenes.js']){
    const body=execFileSync('git',['show',original+':'+f],{encoding:'utf8'});
    await p.route('**/'+f+'?*',r=>r.fulfill({contentType:'text/javascript; charset=UTF-8',body}));
   }
   await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low');
   await p.waitForFunction(()=>window.ringfighterGame&&window.app?.engine?.renderer&&window.DreamScenes,null,{timeout:120000});
   // This film test intentionally enters the scene directly instead of using the menu.
   assert.equal(await p.evaluate(()=>app.engine.ensureTrainingBoxer()),true,'initialize the scene fixture');
   assert.equal(await p.evaluate(()=>Boolean(app.engine.coach?.anatomy)),true);
   await p.evaluate(()=>{
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    if(!ringfighterGame.store.current())ringfighterGame.store.create('Disposable Brick Dialogue QA');
    const R=app.engine.renderer, render=R.render.bind(R);
    R.render=(S,C)=>{if(!DreamScenes.debug||R.getRenderTarget()||window.drawBrickShot)return render(S,C);};
    if(!StoryScenes.play('dream_gym_talk',{reducedMotion:true,timeScale:2}))throw Error('Could not enter the gym conversation');
   });
   await p.waitForFunction(()=>DreamScenes.debug?.phase==='play',null,{timeout:120000});
   const waitLine=i=>p.waitForFunction(i=>DreamScenes.debug?.lineIndex===i&&DreamScenes.debug?.waiting,i,{timeout:90000,polling:65});
   const click=()=>p.touchscreen.tap(175,700);
   for(let i=0;i<11;i++){await waitLine(i);if(i===10)break;await click();}
   const capture=label=>p.evaluate(label=>{
    const r=DreamScenes.debug,f=r.rigs.brick, R=app.engine.renderer,{shoulderAngles,hands}=Object.fromEntries(['shoulderAngles','hands'].map(key=>[key,['L','R'].map(side=>{
     const p=n=>f.point(f.joints[n+side]); const shoulder=p('arm'),elbow=p('elbow'),wrist=p('hand');
     if(key==='hands')return wrist.toArray();
     return THREE.MathUtils.radToDeg(shoulder.sub(elbow).angleTo(wrist.sub(elbow)));
    })]));
    window.drawBrickShot=true;R.render(r.scene,r.camera);window.drawBrickShot=false;
    return {label,t:r.t,clock:r.clock,sub:document.querySelector('.dream-sub')?.textContent,head:f.castHead.on,hands,shoulderAngles,image:R.domElement.toDataURL('image/jpeg',.85)};
   },label);
   const shots=[await capture('Bruno cue')];
   await click();
   await p.waitForFunction(()=>DreamScenes.debug?.lineIndex===11,null,{timeout:90000,polling:32});
   shots.push(await capture('Brick starts'));
   await waitLine(11);
   shots.push(await capture('At hold'));
   const clock=shots.at(-1).clock;
   await p.waitForFunction(clock=>DreamScenes.debug?.clock>=clock+.9,clock,{timeout:90000,polling:45});
   shots.push(await capture('Rest while subtitle held'));
   for(const q of shots){
    const {image,...rest}=q;
    fs.writeFileSync(out+'/'+key+'-'+q.label.replaceAll(' ','-')+'.jpg',Buffer.from(image.split(',')[1],'base64'));
    console.log(key,JSON.stringify(rest));
   }
   assert.ok(shots.every(x=>x.head));assert.match(shots.at(-1).sub,/One round\?.*won’t have time to unpack/);assert.equal(shots[2].t,shots[3].t);
   await click();
   await p.waitForFunction(()=>!DreamScenes.playing,null,{timeout:90000,polling:100});assert.deepEqual(errors,[]);
   rows[key]=shots.map(({image,...q})=>q);await p.close();
  }
  assert.ok(rows.after[3].hands.every(h=>h[1]<1.23&&h[2]<.32),'both gloves relax below chest when line is held');
  assert.ok(rows.after[3].shoulderAngles.every(n=>n<171),'both elbows remain softly bent');
  assert.ok(rows.after[2].hands[1][1]>rows.after[3].hands[1][1]+.035,'lead glove settles while subtitle is held');
  fs.writeFileSync(out+'/report.json',JSON.stringify(rows,null,2));
  console.log('PASS original One round? dialogue held while Brick settles both gloves with soft elbows');
 }finally{await b.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
