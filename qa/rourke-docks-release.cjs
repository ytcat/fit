'use strict';
const fs = require('node:fs'), assert = require('node:assert/strict');
const { chromium } = require('playwright'), { serve, boot } = require('./free-walk-city/serve.cjs');
const output=process.env.GOTR_ARTIFACT_DIR || '/tmp/crocship/proof';
const settle = p=>p.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug?.frame,null,{timeout:190000});
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const server=await serve(),browser=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader','--js-flags=--max-old-space-size=1800']});
 const origin='http://127.0.0.1:'+server.address().port;
 try {
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,reducedMotion:'reduce',deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[],shim=[], downloads=[];
  p.on('response',r=>{if(r.ok() && /rourke-docks\.glb/.test(r.url()))downloads.push(r.body());});p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='warning'&&/THREE|GLTF|Rourke|dream startup/.test(m.text()))shim.push(m.text().slice(0,350));});
  await boot(p,origin,'he','בדיקת התנין'); console.log('booted');
  await p.evaluate(()=>{DreamScenes.quality('low'); window.dockResult=null; const rr=app.engine.renderer,render=rr.render.bind(rr);window.doRourkeDraw=false;rr.render=(s,c)=>{if(window.doRourkeDraw || rr.getRenderTarget())return render(s,c);};  StoryScenes.play('dream_docks',{noMap:true,onDone:r=>{dockResult=r;}});});
  await settle(p);
  await p.evaluate(()=>{const r=DreamScenes.debug;r.__step=r.frame;r.frame=()=>{}; window.captureRourke=(t,view)=>{
    window.doRourkeDraw=!view; DreamScenes.seek(t);r.__step(.016);window.doRourkeDraw=false;
    const actor=r.scene.getObjectByName('CinematicRourke');
    if(!actor) return {missing:true, hook:!!r.rigs.hook, children:r.scene.children.map(x=>x.name).filter(Boolean)};
    if(view) {
      // Crop comparison camera only; subject, original stage, and pose are not replaced.
      const d=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),actor.rotation.y), v=view==='side'?[1.71,.92,1.96,41]:[.7,3.4,1.43,42];
      const off=d.clone().multiplyScalar(v[1]).add(new THREE.Vector3(d.z,0,-d.x).multiplyScalar(v[0]));
      r.camera.position.set(actor.position.x+off.x,v[2],actor.position.z+off.z);r.camera.fov=v[3];r.camera.updateProjectionMatrix();
      const aim=view==='side'?.24:0; r.camera.lookAt(actor.position.x+d.x*aim,view==='side'?1.87:1.1,actor.position.z+d.z*aim);
      const old=r.rigs.hook.root.visible;r.rigs.hook.root.visible=false;actor.visible=true;
      window.doRourkeDraw=true;app.engine.renderer.render(r.scene,r.camera);window.doRourkeDraw=false;r.rigs.hook.root.visible=old;
    }
    let skin;actor.traverse(o=>{if(o.isMesh&&o.name.startsWith('Rourke_continuous_skin'))skin=o;});const data=skin.geometry.attributes.position.array;
    return {run:r.rourke,key:skin.uuid,vertices:data.length/3};
  };});
  let last;const motion=[];
  for(const [label,t,view] of [['closed',18.6,'side'],['open',20.78,'side'],['game',20.78,null],['whole',19.8,'full'],['rest',22.05,'side']]){
   const s=await p.evaluate(([t,view])=>captureRourke(t,view),[t,view]);console.log(label,s);
   assert(!s.missing&&s.run?.mode==='sculpted',JSON.stringify({s,shim}));assert(s.vertices>=18000);
   if(last)assert.equal(last,s.key);
   last=s.key;
   await p.screenshot({path:output+'/'+label+'.png',timeout:75000});
  }
  const frames=Number(process.env.GOTR_RONE_FRAMES || 32);
  for(let i=0;i<frames;i++){
   const t=18.65+3.18*i/(frames-1);
   const s=await p.evaluate(([t,v])=>captureRourke(t,v),[t,'side']);
   motion.push(s.run.angle);
   await p.screenshot({path:output+'/frame-'+String(i).padStart(2,'0')+'.png',timeout:75000});
  }
  assert.equal(downloads.length,1);
  const packed=fs.readFileSync(require('node:path').join(__dirname,'../assets/characters/rourke/rourke-docks.glb'));
  assert.deepEqual(await downloads[0],packed,'The game loaded the exact candidate GLB');
  assert(Math.max(...motion)>.1);assert.equal(motion[0],motion.at(-1));assert.equal(errors.length,0);console.log('angle max',Math.max(...motion));
  await p.evaluate(()=>DreamScenes.debug.finish({skipped:true}));
  await p.waitForFunction(()=>window.dockResult?.skipped===true);
  await p.route('**/rourke-docks.glb*',r=>r.abort());
  await p.evaluate(()=>StoryScenes.play('dream_docks',{noMap:true,onDone:()=>{}}));
  await settle(p);
  assert.equal(await p.evaluate(()=>!!DreamScenes.debug.scene.getObjectByName('CinematicRourke')),false);
  await p.evaluate(()=>DreamScenes.debug.finish({skipped:true}));
  assert.equal(errors.length,0);console.log('fallback + clean exit passed',shim);
  await p.unroute('**/rourke-docks.glb*');
  await p.evaluate(()=> {
    const g=ringfighterGame, ctx={store:g.store,startTraining:g.startTraining,startFight:g.startFight,
      change:async a=>{const r=await (g.store.actionAsync?.(a)??g.store.gameAction(a));if(r.ok)g.apply?.();return r.ok;}};
    const started=AdventureOldTown.before(ctx,'docks_fight',{force:true,walked:true,chapterShown:true});
    if(!started)throw Error('Cannot start Docks story path');
  });
  await settle(p);
  await p.evaluate(()=>{const r=DreamScenes.debug,step=r.frame;r.frame=()=>{};r.seek(24);step(.016);window.doRourkeDraw=true;});
  await p.waitForFunction(()=>AdventureOldTown.run?.id==='docks_fight' && app.engine.arena?.fightView?.storyFight,null,{timeout:130000});
  assert.equal(await p.evaluate(()=>!!DreamScenes.debug),false);
  assert.equal(errors.length,0);
  console.log('Story Docks intro → unchanged bout passed');
 } finally {await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
