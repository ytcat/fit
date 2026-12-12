// usage: node lion_qa.cjs <glb> <outprefix>   (phone 393x852, the game's Docks fight scene, renderer, camera and lights)
const M='/tmp/claude-0/s/334950749960/scratchpad/main/';
const fs=require('fs');const {chromium}=require('/opt/node22/lib/node_modules/playwright'),{serve,boot}=require(M+'qa/free-walk-city/serve.cjs');
const GLB=process.argv[2], OUT=process.argv[3]; const EXP=JSON.parse(fs.readFileSync('/home/user/fit/assets/models/lion/expressions.json'));
(async()=>{const s=await serve();const b=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{const base='http://127.0.0.1:'+s.address().port;
const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,300))});
await p.route('**/__qa/lion.glb',r=>r.fulfill({body:fs.readFileSync(GLB),contentType:'model/gltf-binary'}));
await boot(p,base,'en','Lion QA');
await p.evaluate(()=>{const g=ringfighterGame,ctx={store:g.store,startTraining:g.startTraining,startFight:g.startFight,change:async a=>{let x=await(g.store.actionAsync?.(a)??g.store.gameAction(a));if(x.ok)g.apply?.();return x.ok;}};return AdventureOldTown.storyFightStart(ctx,'docks_fight');});
await p.waitForFunction(()=>app.engine.arena?.fightView?.match,null,{timeout:120000});
const info=await p.evaluate(async([EXP,HIDE])=>{const e=app.engine,a=e.arena,f=a.fightView,m=f.match;
 function tick(n){for(let i=0;i<n;i++){e.cameraDirector?.skipIntro?.();e.animTime+=1/60;const fr=a.update(e.animTime);e.career?.onFrame?.(fr,1/60);}}
 for(let i=0;i<720&&m.phase!=='round';i+=20){tick(20);await new Promise(r=>setTimeout(r,0));}
 for(const k of Object.keys(m.fighters)){m.fighters[k].next=m.time+1e6;m.fighters[k].plan=[];m.fighters[k].action=null;}
 const bake=e.renderer.render.bind(e.renderer);let draw=false;e.renderer.render=(s,c)=>{if(draw||e.renderer.getRenderTarget())return bake(s,c);};
 const doc=await new THREE.GLTFLoader().loadAsync('/__qa/lion.glb');
 const lion=doc.scene;const R=f.coaches.rabbit.root,L=f.coaches.lion.root;
 const rp=R.getWorldPosition(new THREE.Vector3()),lp=L.getWorldPosition(new THREE.Vector3());
 L.visible=false;
 const bb=new THREE.Box3().setFromObject(lion);const h=bb.max.y-bb.min.y;
 const sc=+(1); lion.scale.setScalar(sc); lion.position.copy(lp); lion.rotation.y=Math.atan2(rp.x-lp.x,rp.z-lp.z);
 e.scene.add(lion);for(const n of (HIDE||'').split(',').filter(Boolean)){const o=lion.getObjectByName(n);if(o)o.visible=false;}
 let tris=0;const meshes=[];lion.traverse(o=>{if(o.isMesh){tris+=o.geometry.index.count/3;o.frustumCulled=false;meshes.push(o)}});
 const mixer=new THREE.AnimationMixer(lion);const clips={};doc.animations.forEach(c=>clips[c.name]=c);
 let jaw=null;lion.traverse(o=>{if(o.isBone&&o.name==='Jaw')jaw=o});
 const cam2=e.camera.clone();cam2.fov=30;cam2.updateProjectionMatrix();
 window.qaShot=(clip,t,view,expr)=>{mixer.stopAllAction();const act=mixer.clipAction(clips[clip]);act.play();mixer.setTime(t*clips[clip].duration);
  if(expr){const E=EXP[expr];for(const o of meshes){if(!o.morphTargetDictionary)continue;for(const [k,i] of Object.entries(o.morphTargetDictionary))o.morphTargetInfluences[i]=E.keys[k]||0;}
   if(jaw)jaw.rotation.x+=E.jaw_deg*Math.PI/180;}
  lion.updateMatrixWorld(true);let c=e.camera;R.visible=!(view&&view.solo);
  if(view){const fw=new THREE.Vector3(Math.sin(lion.rotation.y),0,Math.cos(lion.rotation.y));const ang={front:0,side:Math.PI/2,sideR:-Math.PI/2,back:Math.PI,q:-0.6,qr:0.6,bq:Math.PI*0.8}[view.dir];
   const d=fw.clone().applyAxisAngle(new THREE.Vector3(0,1,0),ang);const tgt=lp.clone().add(new THREE.Vector3(0,view.y,0));
   if(view.x)tgt.add(new THREE.Vector3(fw.z,0,-fw.x).multiplyScalar(view.x));
   cam2.position.copy(tgt).addScaledVector(d,view.dist);cam2.lookAt(tgt);cam2.updateMatrixWorld();c=cam2;}
  draw=true;bake(e.scene,c);draw=false;return e.renderer.domElement.toDataURL('image/jpeg',.92);};
 const hb=o=>{const b=new THREE.Box3().setFromObject(o);return +(b.max.y-b.min.y).toFixed(3)};const meas={cast:f.cast.children.map(o=>o.name+':'+hb(o)),coaches:Object.keys(f.coaches).map(k=>k+':'+hb(f.coaches[k].root)),L:hb(L),Lsc:L.scale.x,R:hb(R),fkeys:Object.keys(f).slice(0,60)};for(const k of Object.keys(f)){const v=f[k];if(v&&v.isObject3D)meas['o_'+k]=hb(v);else if(v&&v.root&&v.root.isObject3D)meas['r_'+k]=hb(v.root);}
 return {meas,sc,h,tris,clips:doc.animations.length,nodes:lion.children.map(o=>o.name+'/'+o.type)};},[EXP,process.env.HIDE||""]);
console.log(JSON.stringify(info));
const shots=JSON.parse(process.env.SHOTS||'null')||[
 ['guard','Guard_Idle',.3,null],['jab','Jab',.4,null],['cross','Cross',.4,null],['hook','Hook',.45,null],['walk','Walk',.25,null],['talk','Talk',.4,null],
 ['guard_close','Guard_Idle',.3,{dir:'q',dist:5.44,y:1.2,solo:1}],['jab_close','Jab',.4,{dir:'q',dist:5.44,y:1.2,solo:1}],['cross_close','Cross',.4,{dir:'front',dist:5.44,y:1.2,solo:1}],['hook_close','Hook',.45,{dir:'qr',dist:5.44,y:1.2,solo:1}],
 ['walk_side','Walk',.25,{dir:'side',dist:6.72,y:1.0,solo:1}],['talk_close','Talk',.4,{dir:'q',dist:5.44,y:1.1,solo:1}],['guard_back','Guard_Idle',.3,{dir:'back',dist:5.76,y:1.0,solo:1}],
 ['neck','Guard_Idle',.3,{dir:'q',dist:2.40,y:1.55,solo:1}],['armpit_cross','Cross',.4,{dir:'front',dist:2.88,y:1.3,solo:1}],['armpit_hook','Hook',.45,{dir:'side',dist:2.88,y:1.3,solo:1}],
 ['wrist','Jab',.4,{dir:'q',dist:2.24,y:1.35,solo:1}],['waist','Walk',.25,{dir:'q',dist:2.88,y:1.0,solo:1}],['ankles','Walk',.25,{dir:'side',dist:2.56,y:0.25,solo:1}],['tail','Walk',.25,{dir:'back',dist:2.56,y:0.9,solo:1}],
 ['face_neutral','Idle_Stand',.2,{dir:'front',dist:1.76,y:1.75,solo:1},'neutral'],['face_smile','Idle_Stand',.2,{dir:'q',dist:1.76,y:1.75,solo:1},'smile'],
 ['face_angryshout','Idle_Stand',.2,{dir:'front',dist:1.76,y:1.75,solo:1},'angry_shout'],['face_angry','Idle_Stand',.2,{dir:'qr',dist:1.76,y:1.75,solo:1},'angry']];
const only=process.env.ONLY?process.env.ONLY.split(','):null;
for(const [n,c,t,v,x] of shots){if(only&&!only.includes(n))continue;const img=await p.evaluate(([c,t,v,x])=>qaShot(c,t,v,x),[c,t,v,x||null]);fs.writeFileSync(OUT+n+'.jpg',Buffer.from(img.split(',')[1],'base64'));}
console.log('errors',JSON.stringify(errs.slice(0,10)));
}finally{await b.close();s.close();}})().catch(e=>{console.error(e);process.exitCode=1});
