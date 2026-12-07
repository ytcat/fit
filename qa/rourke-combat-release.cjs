'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), crypto=require('node:crypto');
const {chromium}=require('playwright'),{serve,boot}=require('./free-walk-city/serve.cjs');
const cwd=process.env.GOTR_ARTIFACT_DIR;
const failGL=/THREE\.WebGLProgram|shader error/i;
(async()=>{
 const s=await serve(); let b;
 try{
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_BIN?{executablePath:process.env.GOTR_CHROMIUM_BIN}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const base='http://127.0.0.1:'+s.address().port;
  const opts={viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'};
  const p=await b.newPage(opts),errors=[],payloads=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&failGL.test(m.text()))errors.push(m.text().slice(0,400));});
  p.on('response',r=>{if(r.ok()&&r.url().includes('rourke-combat.glb'))payloads.push(r.body());});
  const start=page=>page.evaluate(()=>{
   const g=ringfighterGame,ctx={store:g.store,startTraining:g.startTraining,startFight:g.startFight,
    change:async a=>{let x=await(g.store.actionAsync?.(a)??g.store.gameAction(a));if(x.ok)g.apply?.();return x.ok;}};
   return AdventureOldTown.storyFightStart(ctx,'docks_fight');
  });
  await boot(p,base,'he','בדיקת קרב במזח');
  assert.equal(await start(p),true);
  await p.waitForFunction(()=>app.engine.arena?.fightView?.rourkeCombatVisual,null,{timeout:120000});
  const details=await p.evaluate(async()=>{
   const e=app.engine,a=e.arena,f=a.fightView,m=f.match,art=f.rourkeCombatVisual;
   const bake=e.renderer.render.bind(e.renderer);
   let draw=false;e.renderer.render=(s,c)=>{if(draw||e.renderer.getRenderTarget())return bake(s,c);};
   if(e.player)e.player.enabled=false;
   function tick(n){
    for(let i=0;i<n;i++){e.cameraDirector?.skipIntro?.();e.animTime+=1/60;const frame=a.update(e.animTime);e.career?.onFrame?.(frame,1/60);}
   }
   for(let i=0;i<720&&m.phase!=='round';i+=20){tick(20);await new Promise(r=>setTimeout(r,0));}
   if(m.phase!=='round')throw Error('round did not start');
   m.setPlayer('rabbit');m.fighters.lion.next=m.time+25;m.fighters.lion.plan=[];m.fighters.lion.action=null;
   const poseStats=[];
   for(const move of ['guard','jab','cross','hook','step']){
    if(!m.requestPlayerMove({move,duration:move==='guard'?.45:undefined,guardStyle:'high',stepAdvance:move==='step'?1:undefined,input:move,target:'head'}))throw Error('Native fight rejected '+move);
    tick(11);draw=true;bake(e.scene,e.camera);draw=false;
    const chunks=art.head.children.map(o=>[o.geometry.attributes.position.count,o.geometry.index.count]);
    poseStats.push({move,transformed:art.head.matrix.elements.every(Number.isFinite),chunks,time:m.time});
    tick(35);
   }
   window.captureRourkeShipped=()=>{draw=true;bake(e.scene,e.camera);draw=false;return e.renderer.domElement.toDataURL('image/jpeg',.93);};
   window.detachVisualForQA=()=>{
    const rig=Object.values(f.coaches).find(c=>c.root===art.head.parent);
    const head=art.head;art.detach();
    return {removed:!head.parent,restored:!f.rourkeCombatVisual,stock:rig.joints.head.children.some(o=>o.name==='Rourke: eye'&&o.visible),isNative:f.match===m};
   };
   return {moves:poseStats,visible:art.head.visible,venue:ringfighterGame.store.game().venue,updated:art.verticesUpdated,triangles:art.triangles};
  });
  assert.equal(details.venue,'docks');assert(details.visible);assert(details.updated>0&&details.updated<16000);
  assert(details.triangles>=29000&&details.moves.every(x=>x.transformed));
  const expected=fs.readFileSync(require('node:path').join(__dirname,'../assets/characters/rourke/rourke-combat.glb'));
  if(cwd){
   fs.mkdirSync(cwd,{recursive:true});
   const img=await p.evaluate(()=>captureRourkeShipped());
   fs.writeFileSync(cwd+'/live-combat.jpg',Buffer.from(img.split(',')[1],'base64'));
  }
  assert.equal(payloads.length,1);assert(crypto.createHash('sha256').update(await payloads[0]).digest('hex')===crypto.createHash('sha256').update(expected).digest('hex'));
  assert.deepEqual(await p.evaluate(()=>detachVisualForQA()),{removed:true,restored:true,stock:true,isNative:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: approved Rourke art on native Docks fight; guard, jab, cross, hook, step and clean detach',details.updated,'animated head vertices');
  const fallback=await b.newPage(opts);
  await fallback.route('**/rourke-combat.glb*',r=>r.abort());
  await boot(fallback,base,'en','Rourke fallback');
  assert.equal(await start(fallback),true);
  assert.deepEqual(await fallback.evaluate(()=>({story:AdventureOldTown.run?.id,hasStock:app.engine.arena.fightView.coaches.rabbit.root.name,patched:!!app.engine.arena.fightView.rourkeCombatVisual})),{story:'docks_fight',hasStock:'Story character rourke',patched:false});
  console.log('PASS: missing art leaves original Rourke and the playable Docks bout');
 }finally{await b?.close();s.closeAllConnections();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
