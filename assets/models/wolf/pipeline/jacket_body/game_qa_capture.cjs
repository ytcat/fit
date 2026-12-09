const M='/tmp/claude-0/s/334950749960/scratchpad/main/', Q='/tmp/claude-0/s/334950749960/scratchpad/wq/';
const fs=require('fs');const {chromium}=require('/opt/node22/lib/node_modules/playwright'),{serve,boot}=require(M+'qa/free-walk-city/serve.cjs');
(async()=>{const s=await serve();const b=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{const base='http://127.0.0.1:'+s.address().port;
const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,300))});
await p.route('**/__qa/wolf.glb',r=>r.fulfill({body:fs.readFileSync(Q+'wolf_jacket_game.glb'),contentType:'model/gltf-binary'}));
await boot(p,base,'en','Wolf QA');
await p.evaluate(()=>{const g=ringfighterGame,ctx={store:g.store,startTraining:g.startTraining,startFight:g.startFight,change:async a=>{let x=await(g.store.actionAsync?.(a)??g.store.gameAction(a));if(x.ok)g.apply?.();return x.ok;}};return AdventureOldTown.storyFightStart(ctx,'docks_fight');});
await p.waitForFunction(()=>app.engine.arena?.fightView?.match,null,{timeout:120000});
const info=await p.evaluate(async()=>{const e=app.engine,a=e.arena,f=a.fightView,m=f.match;
 function tick(n){for(let i=0;i<n;i++){e.cameraDirector?.skipIntro?.();e.animTime+=1/60;const fr=a.update(e.animTime);e.career?.onFrame?.(fr,1/60);}}
 for(let i=0;i<720&&m.phase!=='round';i+=20){tick(20);await new Promise(r=>setTimeout(r,0));}
 m.fighters.lion.next=m.time+1e6;m.fighters.lion.plan=[];m.fighters.lion.action=null;
 const bake=e.renderer.render.bind(e.renderer);let draw=false;e.renderer.render=(s,c)=>{if(draw||e.renderer.getRenderTarget())return bake(s,c);};
 const doc=await new THREE.GLTFLoader().loadAsync('/__qa/wolf.glb');
 const wolf=doc.scene;const R=f.coaches.rabbit.root,L=f.coaches.lion.root;
 const rp=R.getWorldPosition(new THREE.Vector3()),lp=L.getWorldPosition(new THREE.Vector3());
 R.visible=false;
 const bb=new THREE.Box3().setFromObject(wolf);const h=bb.max.y-bb.min.y;
 const sc=2.0/h; wolf.scale.setScalar(sc); wolf.position.copy(rp); wolf.rotation.y=Math.atan2(lp.x-rp.x,lp.z-rp.z);
 e.scene.add(wolf);
 let tris=0;wolf.traverse(o=>{if(o.isMesh){tris+=o.geometry.index.count/3;o.frustumCulled=false;}});
 const mixer=new THREE.AnimationMixer(wolf);const clips={};doc.animations.forEach(c=>clips[c.name]=c);
 const cam2=e.camera.clone();
 window.qaShot=(clip,t,view)=>{mixer.stopAllAction();const act=mixer.clipAction(clips[clip]);act.play();mixer.setTime(t*clips[clip].duration);
  if(clip==='Talk'&&clips.F_Talk){}
  wolf.updateMatrixWorld(true);let c=e.camera;L.visible=!view;let fy=[];wolf.traverse(o=>{if(o.isBone&&/foot|toe/i.test(o.name))fy.push(o.name+':'+o.getWorldPosition(new THREE.Vector3()).y.toFixed(3))});window.lastFeet=fy;
  if(view){const f=new THREE.Vector3(Math.sin(wolf.rotation.y),0,Math.cos(wolf.rotation.y));const ang={front:0,side:Math.PI/2,back:Math.PI*0.8,q:-0.6}[view.dir];
   const d=f.clone().applyAxisAngle(new THREE.Vector3(0,1,0),ang);const tgt=rp.clone().add(new THREE.Vector3(0,view.y,0));
   cam2.position.copy(tgt).addScaledVector(d,view.dist);cam2.lookAt(tgt);cam2.updateMatrixWorld();c=cam2;}
  draw=true;bake(e.scene,c);draw=false;return e.renderer.domElement.toDataURL('image/jpeg',.9);};
 return {bbmin:bb.min.y,bones:(()=>{const n=[];wolf.traverse(o=>{if(o.isBone&&/foot|toe|ankle/i.test(o.name))n.push(o.name)});return n})(),sc,h,tris,clips:doc.animations.map(c=>c.name+':'+c.duration.toFixed(2)),morph:(()=>{let r=null;wolf.traverse(o=>{if(o.morphTargetDictionary)r=Object.keys(o.morphTargetDictionary)});return r})(),nodes:wolf.children.map(o=>o.name+'/'+o.type)};});
console.log(JSON.stringify(info));
const shots=[['guard','Guard_Idle',.3,null],['jab','Jab',.4,null],['cross','Cross',.4,null],['hook','Hook',.45,null],['walk','Walk',.25,null],['talk','Talk',.4,null],
 ['guard_close','Guard_Idle',.3,{dir:'q',dist:2.6,y:1.35}],['jab_close','Jab',.4,{dir:'q',dist:2.6,y:1.35}],['cross_close','Cross',.4,{dir:'front',dist:2.6,y:1.35}],['hook_close','Hook',.45,{dir:'q',dist:2.6,y:1.35}],
 ['walk_side','Walk',.25,{dir:'side',dist:3.2,y:1.0}],['talk_face','Talk',.4,{dir:'front',dist:1.3,y:1.65}],['guard_back','Guard_Idle',.3,{dir:'back',dist:3.0,y:1.0}],['guard_feet','Guard_Idle',.3,{dir:'side',dist:2.2,y:0.3}],['armpit','Hook',.45,{dir:'front',dist:1.8,y:1.3}]];
const only=process.env.ONLY?process.env.ONLY.split(','):null;
for(const [n,c,t,v] of shots){if(only&&!only.includes(n))continue;const img=await p.evaluate(([c,t,v])=>qaShot(c,t,v),[c,t,v]);console.log(n,await p.evaluate(()=>lastFeet.join(' ')));fs.writeFileSync(Q+'game_'+n+'.jpg',Buffer.from(img.split(',')[1],'base64'));}
console.log('errors',JSON.stringify(errs.slice(0,10)));
}finally{await b.close();s.close();}})().catch(e=>{console.error(e);process.exitCode=1});
