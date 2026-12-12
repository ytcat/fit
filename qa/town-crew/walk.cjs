'use strict';
// Town crew in the real free walk (owner 2026-12-09: "continue with rest of not main figures in all the game in the same style"):
// node qa/town-crew/walk.cjs <out dir> - enters the town from the saved Adventure, waits for people on the pavements, checks they
// are town-crew cards that walk (their walk phase advances, they move), photographs the three nearest from 4 sides and the
// player's own view, and fails on page or shader errors.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const out=process.argv[2]||'/tmp/gotr-town-crew-walk';fs.mkdirSync(out,{recursive:true});
const save=(name,url)=>fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(url.split(',')[1],'base64'));
process.env.GOTR_CIVILIAN_SOFTWARE='1';
(async()=>{
 const server=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block',deviceScaleFactor:1}),errors=[];
  p.setDefaultTimeout(90000);p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text().slice(0,300));});
  const {CareerStore}=require('../../career-progress.js'), data=new Map(), store=new CareerStore({
   getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)
  });
  await store.withWrite(()=>store.create('Disposable Town Crew QA'));
  assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await p.addInitScript(({key,value})=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,value);
   localStorage.setItem('shadowbox-language','en');
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>8,configurable:true});
  },{key:store.key,value:data.get(store.key)});
  await p.goto(base+'/?gfx=high',{waitUntil:'domcontentloaded',timeout:100000});
  const software=process.env.GOTR_CIVILIAN_SOFTWARE==='1';
  if(software){
   await p.waitForFunction(()=>window.app?.engine?.renderer&&window.FreeWalkTown,null,{timeout:90000});
   await p.evaluate(()=>{
    const R=app.engine.renderer,render=R.render.bind(R),build=FreeWalkTown.build;let last=0;
    FreeWalkTown.build=(...args)=>{
     const town=build(...args);
     town.ready=async progress=>{progress?.(1);return true;}; // QA: skip only the expensive one-pixel GPU warm-up
     return town;
    };
    R.render=(scene,camera)=>{
     if(window.__civilianReadback||R.getRenderTarget()||performance.now()-last>=175){
      last=performance.now();return render(scene,camera);
     }
    };
   });
  }
  await p.locator('.first-menu [data-entry=adventure]').tap({timeout:110000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:110000});
  console.log('native Adventure > Continue tapped');
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&FreeWalk.snapshot().town.walkers>=4,null,{timeout:220000});
  const people=()=>p.evaluate(()=>{const {scene}=FreeWalk.qa.town;return scene.children.filter(o=>o.userData.townCrew&&o.visible).map(o=>({who:o.userData.townCrew.who,pos:o.position.toArray(),ry:o.rotation.y,ph:o.userData.townCrew.card.material.uniforms.phase.value}));});
  const a=await people();await p.waitForTimeout(1500);const b2=await people();
  console.log('town crew visible',a.length,JSON.stringify(a.map(x=>x.who)));
  assert.ok(a.length>=4,'people on the pavements are town-crew cards');
  const moved=b2.filter(x=>{const y=a.find(q=>q.who===x.who);return y&&Math.hypot(x.pos[0]-y.pos[0],x.pos[2]-y.pos[2])>.05&&x.ph!==y.ph;});
  assert.ok(moved.length>=2,'they walk: position and walk phase change '+moved.length);
  await p.waitForFunction(()=>FreeWalk.qa.town.scene.children.filter(o=>o.visible&&o.userData.townCrew?.card.visible).length>=3,null,{timeout:30000});
  const activeAtlases=await p.evaluate(()=>TownCrew.activeAtlases());
  assert.ok(activeAtlases>=3&&activeAtlases<16,'visible city load is bounded: '+activeAtlases);
  const shots=await p.evaluate(()=>{
   window.__civilianReadback=true;
   const T=THREE,{scene}=FreeWalk.qa.town,R=app.engine.renderer,s=FreeWalk.snapshot(),out={};
   const W=scene.children.filter(o=>o.visible&&o.userData.townCrew).sort((a,b)=>Math.hypot(a.position.x-s.s.x,a.position.z-s.s.z)-Math.hypot(b.position.x-s.s.x,b.position.z-s.s.z)).slice(0,3);
   const C=new T.PerspectiveCamera(40,R.domElement.width/R.domElement.height,.1,300);
   for(const w of W)for(const a of [0,60,120,180]){const q=w.rotation.y+a*Math.PI/180;C.position.set(w.position.x+Math.sin(q)*4,w.position.y+1.5,w.position.z+Math.cos(q)*4);C.lookAt(w.position.x,w.position.y+.95,w.position.z);C.updateMatrixWorld(true);R.render(scene,C);out[w.userData.townCrew.who+'-'+a]=R.domElement.toDataURL('image/jpeg',.88);}
   R.render(scene,FreeWalk.qa.camera);out.player=R.domElement.toDataURL('image/jpeg',.88);
   window.__civilianReadback=false;return out;});
  for(const [k,v] of Object.entries(shots))save(k,v);
  assert.deepEqual(errors,[]);
  await p.evaluate(()=>FreeWalk.close('quiet'));
  await p.waitForFunction(()=>TownCrew.activeAtlases()===0,null,{timeout:15000});
  console.log('Active city atlases:',activeAtlases,'after true exit:',await p.evaluate(()=>TownCrew.activeAtlases()));
  console.log('PASS town crew walk',Object.keys(shots).length,'shots');
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
