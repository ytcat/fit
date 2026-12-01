'use strict';
// Actual Adventure and Brick bout, from a disposable checkpoint before Bruno.
// Optional software-browser draw sampling: logic, rigs and camera stay live.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('../../free-walk-city/serve.cjs');
const {CareerStore}=require('../../../career-progress.js');
(async()=>{
 const out=process.argv[2]||'/tmp/brick-body-native',target=process.env.BRICK_NATIVE_URL,sample=process.env.BRICK_DRAW_SAMPLE==='1';
 fs.mkdirSync(out,{recursive:true});
 const server=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
 try{
  const p=await b.newPage({viewport:{width:402,height:690},isMobile:true,hasTouch:true,serviceWorkers:'block',deviceScaleFactor:1}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/GLSL|WebGLProgram|Shader Error/i.test(m.text()))errors.push(m.text());});
  const data=new Map(),s=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await s.withWrite(()=>s.create('Disposable Brick fit QA'));
  assert.ok((await s.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({key,val})=>{if(!localStorage.getItem(key))localStorage.setItem(key,val);Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});},{key:s.key,val:data.get(s.key)});
  if(sample)await p.route('**/assets/vendor/three.min.js*',async q=>{
   const reply=await q.fetch(),source=await reply.text();
   await q.fulfill({response:reply,body:source+`;{
    const Original=THREE.WebGLRenderer;
    THREE.WebGLRenderer=function(...a){const r=new Original(...a),draw=r.render.bind(r);
     r.render=(s,c)=>{if(window.__brickCapture)return draw(s,c);};r.compile=()=>{};r.initTexture=()=>{};return r;};
   }`});
  });
  await p.goto((target||'http://127.0.0.1:'+server.address().port)+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:90000});
  const when=(fn,arg,t=70000)=>p.waitForFunction(fn,arg,{timeout:t,polling:100});
  await when(()=>window.app?.engine?.coach?.anatomy&&window.FreeWalkTown&&window.ringfighterGame?.store?.current());
  if(sample)await p.evaluate(()=>{const build=FreeWalkTown.build;FreeWalkTown.build=(...arg)=>{const t=build(...arg);t.ready=async f=>{f?.(1);return true;};return t;};});
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:70000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:70000});
  await when(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
  console.log('native Adventure > Continue');
  assert.ok(await p.evaluate(()=>{const a=FreeWalk.qa.town.targets.bruno;return FreeWalk.qa.teleport(a.x,a.z);}),"real Bruno gym entrance");
  await when(()=>StoryScenes.playing==='dream_gym_talk');
  await p.locator('dialog.dream-scene .dream-skip').tap({timeout:70000});
  await when(()=>AdventureOldTown.run?.id==='first_brick'&&!!app.engine.arena?.fightView?.gymFight?.set&&!!app.engine.arena.castOpponent?.castHead?.on);
  console.log('native first Brick bout ready');
  await p.evaluate(()=>{const e=app.engine;e.cameraDirector?.skipIntro?.();const v=e.arena.fightView;v.skipIntro?.();for(let i=0;i<45&&v.match.phase==='intro';i++)v.match.advance(.25);});
  await when(()=>app.engine.arena.fightView.match.phase==='round');
  const capture=async (label,yaw=null,level=.07)=>{
   const o=await p.evaluate(({yaw,level})=>{
    const e=app.engine,c=e.arena.castOpponent,v=e.arena.fightView,R=e.renderer,part=c.castHead.group.userData.face.jaw[0][0];
    const main=e.camera,a=c.joints.head.getWorldPosition(new THREE.Vector3()),v3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
    let cam=main;
    if(yaw!==null){
     cam=new THREE.PerspectiveCamera(34,402/690,.08,80);
     const f=v3(0,0,1).applyQuaternion(c.root.getWorldQuaternion(new THREE.Quaternion())).applyAxisAngle(v3(0,1,0),yaw*Math.PI/180);
     cam.position.copy(a).addScaledVector(f,2.67).add(v3(0,level,0));cam.lookAt(a.clone().add(v3(0,-.22,.0)));
    }
    // Keep the unaltered game camera as a control, then omit the player from
    // dedicated inspection angles when it would occlude the live opponent.
    const actors=[e.arena.coach,e.arena.castPlayer,e.coach].filter(a=>a?.root&&a.root!==c.root);
    const mask=actors.map(a=>[a.root,a.root.visible]);
    if(yaw!==null) for(const [root] of mask)root.visible=false;
    window.__brickCapture=true;try{R.render(e.scene,cam);}finally{window.__brickCapture=false;for(const [root,v] of mask)root.visible=v;}
    const x=c.root.position,z=v.match.fighters[v.careerEntry.species==='lion'?'rabbit':'lion'];
    return {jpg:R.domElement.toDataURL('image/jpeg',.93).split(',')[1],
      live:v.match.phase,triangles:R.info.render.triangles,calls:R.info.render.calls,original:part.userData.part,hTris:part.geometry.index.count/3,
      finish:z.action?.move||null, nape:!!c.castHead.group.userData.nape,head:a.toArray(),pos:x.toArray()};
   },{yaw,level});
   assert.ok(o.jpg.length>11000&&o.hTris===39480&&o.live==='round');
   fs.writeFileSync(path.join(out,label+'.jpg'),Buffer.from(o.jpg,'base64'));delete o.jpg;console.log(label,JSON.stringify(o));return o;
  };
  // Pause the actual simulation at guard for consistent inspection angles.
  await p.evaluate(()=>{const e=app.engine,m=e.arena.fightView.match,op=e.arena.fightView.careerEntry.species==='lion'?'rabbit':'lion';m.setPlayer(op);m.fighters[op].action=null;e.isPlaying=false;e.lastRenderStamp=null;});
  await p.waitForTimeout(450);
  const records={};
  for(const [label,angle,level] of [['guard-game',null,.07],['guard-front',8,.07],['guard-right',90,.08],['guard-left',-90,.08],['guard-back',173,.18],['guard-below',-65,-.33]]) records[label]=await capture(label,angle,level);
  // A synthetic player command to the active bout only; the actual match and
  // director own the attacking pose and collision. No QA-only avatar.
  assert.ok(await p.evaluate(()=>{
   const e=app.engine,m=e.arena.fightView.match;
   const ok=m.requestPlayerMove({...BoxingInput.definitions.cross,input:'cross',duration:.64});
   e.isPlaying=true;e.lastRenderStamp=null;return ok;
  }));
  await when(()=>{const e=app.engine,v=e.arena?.fightView,m=v?.match,o=v?.careerEntry.species==='lion'?'rabbit':'lion',a=m?.fighters[o]?.action;
   return a?.move==='cross'&&m.time-a.start>.12&&m.time-a.start<.51;});
  await p.evaluate(()=>{app.engine.isPlaying=false;app.engine.lastRenderStamp=null;});
  records.cross=await capture('cross-three-quarter',45,.05);records.crossRight=await capture('cross-right',90,.10);
  assert.equal(records.cross.finish,'cross');assert.deepEqual(errors,[]);
  const diag=await p.evaluate(()=>({revision:THREE.REVISION,id:AdventureOldTown.run.id,head:StoryCast.market.heads.brick.state(),bbox:app.engine.arena.castOpponent.skin.geometry.boundingBox.max.toArray(),profile:ringfighterGame.store.current().displayName||'fixture'}));
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({records,diag,sample,errors},null,2));
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
