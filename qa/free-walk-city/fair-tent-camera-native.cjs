'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const data=new Map(),profile=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await profile.withWrite(()=>profile.create('Disposable Crimson Camera QA'));
  assert.ok((await profile.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await page.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:profile.key,value:data.get(profile.key)});
  const source='adventure/free-walk/free-walk.js';
  const files=process.argv[2]==='baseline';
  const code=files?require('node:child_process').execFileSync('git',['show','e922acf:'+source],{encoding:'utf8'}):fs.readFileSync(path.resolve(__dirname,'../../'+source),'utf8');
  const body=code.replace('function frame(delta) {','function frame(delta) { if(window.streetCameraManual) return;');
  const tail=body.lastIndexOf('})();');
  const measure=`window.streetViewProbe={
    seed(q){
      const R=run;window.streetCameraManual=true;R.ticket=null;
      Object.assign(R.s,{x:q.x,z:q.z,ry:q.yaw+Math.PI,dist:0,walking:false});
      Object.assign(R,{yaw:q.yaw,camYaw:q.yaw,camOffset:0,camD:undefined,camP:undefined,camVX:0,camVZ:0,touchPace:null,
        touchAim:null,moveBasis:null,manualLook:false,lookStick:null,highCamera:0,highTarget:undefined,pitchTarget:q.pitch??.6,
        zoom:q.zoom??1,zoomTarget:q.zoom??1,groundY:R.town.grid.height(q.x,q.z),turn:q.yaw+Math.PI,camCandidate:undefined,camCandidateTime:0,
        streetYawWait:0});
      R.center.set(q.x,R.groundY+1.25,q.z);place(true); return this.sample();
    },
    sample(detailed=false){
      const R=run,g=R.town.grid,c=R.camera,e=c.position,v=R.center;
      const safe=cameraRay(R.town,v.x,v.y,v.z,R.camYaw,R.camP,R.camD,false,R.camP>=1.18,!!R.moveBasis||!!R.highCamera);
      const solids=[g.top(e.x,e.z),R.town.gymCameraShell?.near(e.x,e.z,1)?R.town.gymCameraShell.top(e.x,e.z):-Infinity];
      R.camera.updateMatrixWorld();const proj=new THREE.Vector3(R.s.x,R.groundY+1.5,R.s.z).project(c);
      const top=(x,z)=>Math.max(g.top(x,z),R.town.gymCameraShell?.near(x,z,.12)?R.town.gymCameraShell.top(x,z):-Infinity);
      const blockedBetween=joint=>{
        if(!detailed)return false;
        const at=R.rig.joints[joint].getWorldPosition(new THREE.Vector3()), delta=at.clone().sub(e), len=delta.length();
        for(let t=.13;t+ .19<len;t+=.065){const k=t/len,x=e.x+delta.x*k,z=e.z+delta.z*k,y=e.y+delta.y*k;
          if(top(x,z)>y+.02)return true;
        }
        return false;
      };
      const blocked=blockedBetween('head')&&blockedBetween('chest');
      return {blocked,x:R.s.x,z:R.s.z,yaw:R.camYaw,pitch:R.camP,d:R.camD,vol:Math.max(...solids)-e.y,
        ray:R.camD-safe.free,ox:e.x,oy:e.y,oz:e.z,proj:[proj.x,proj.y],input:detailed?[...R.analog]:undefined};
    },
    ticks(n,pose=false){
      let ms=Math.max(performance.now(),this.ms||0),out=[];
      for(let i=0;i<n;i++){step(1/60,ms+=1000/60,pose);out.push(this.sample(pose));}
      this.ms=ms;return out;
    },
    image(){
      const R=run;
      this.renderer??=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
      const r=this.renderer;r.setSize(393,852,false);r.outputEncoding=THREE.sRGBEncoding;
      R.camera.aspect=393/852;R.camera.updateProjectionMatrix();R.camera.updateMatrixWorld();
      R.rig.root.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.frame=-1;o.skeleton.update();}});
      r.render(R.town.scene,R.camera);return r.domElement.toDataURL('image/webp',.90);
    }
  };`;
  await page.route('**/free-walk.js?*',r=>r.fulfill({contentType:'text/javascript',body:body.slice(0,tail)+measure+body.slice(tail)}));
  await page.route('**/free-walk-town.js?*',async route=>{
   const source=await fs.promises.readFile(path.resolve(__dirname,'../../adventure/free-walk/free-walk-town.js'),'utf8'), i=source.lastIndexOf('})();');
   const qa=`const buildForTest=window.FreeWalkTown.build;window.FreeWalkTown.build=opts=>{const t=buildForTest(opts);t.ready=async()=>true;const render=opts.renderer.render.bind(opts.renderer);opts.renderer.render=(scene,camera)=>{if(scene!==t.scene)return render(scene,camera);};return t;};`;
   await route.fulfill({contentType:'text/javascript',body:source.slice(0,i)+qa+source.slice(i)});
  });
  await page.goto('http://localhost:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:80000});
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:80000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:80000});
  try { await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:95000}); }
  catch(error){
   console.log('Boot state',await page.evaluate(()=>({open:[...document.querySelectorAll('dialog[open]')].map(x=>[x.className,x.innerText.slice(0,90)]),city:window.FreeWalk?.snapshot(),film:window.DreamScenes?.playing,profile:window.ringfighterGame?.store?.current()?.id})).catch(e=>e.message),errors);
   throw error;
  }

  const info=await page.evaluate(()=>{const t=FreeWalk.qa.town,a=t.map.layout.fairTentEntrance;return {x:a.x*t.S,z:a.z*t.S,front:a.frontZ*t.S}});
  const m='.fw-zoom button';
  await page.evaluate(q=>streetViewProbe.seed({x:q.x,z:q.front+1.25,yaw:.22,zoom:.85}),info);
  const outside=await page.evaluate(()=>streetViewProbe.sample());
  assert.ok(await page.locator('.fw-look-pad').isVisible());
  await page.evaluate(q=>{assertMath(); function assertMath(){if(!FreeWalk.qa.teleport(q.x,q.z))throw Error('walkable interior');} streetViewProbe.ticks(36,true);},info);
  await page.locator('dialog.free-walk[data-pavilion=inside]').waitFor();
  assert.equal(await page.locator('.fw-look-pad').getAttribute('aria-disabled'),'true');
  assert.ok(!(await page.locator('.fw-look-pad').isVisible()));
  const state=()=>page.evaluate(()=>streetViewProbe.sample());
  const frame=async(name)=>{const output=process.argv[3];if(output){fs.mkdirSync(output,{recursive:true});const v=await page.evaluate(()=>streetViewProbe.image());fs.writeFileSync(path.join(output,name+'.webp'),Buffer.from(v.split(',')[1],'base64'));}};
  const initial=await state();assert.ok(Math.abs(initial.d-8.8)<.01&&initial.pitch===1.12&&initial.yaw===-Math.PI/2);
  for(let j=0;j<3;j++)await page.locator(m).first().tap({timeout:30000});
  await page.evaluate(()=>streetViewProbe.ticks(50,true));
  assert.ok(await page.locator(m).first().isDisabled());
  const zoomIn=await state();assert.ok(Math.abs(zoomIn.d-6.4)<.02);
  await frame('crimson-inside-close');
  for(let j=0;j<6;j++)await page.locator(m).last().tap({timeout:30000});
  await page.evaluate(()=>streetViewProbe.ticks(65,true));
  assert.ok(await page.locator(m).last().isDisabled());
  const zoomOut=await state();assert.ok(Math.abs(zoomOut.d-11.2)<.02&&zoomOut.yaw===initial.yaw&&zoomOut.pitch===initial.pitch);
  await frame('crimson-inside-wide');
  await page.evaluate(q=>{if(!FreeWalk.qa.teleport(q.x,q.front+1.25))throw Error('walkable exterior');streetViewProbe.ticks(65,true);},info);
  assert.equal(await page.locator('dialog.free-walk').getAttribute('data-pavilion'),null);
  assert.ok(await page.locator('.fw-look-pad').isVisible());
  const restored=await state();assert.ok(Math.abs(restored.d-outside.d)<.1,JSON.stringify({outside,restored}));
  assert.ok(await page.evaluate(()=>FreeWalk.qa.town.map.group.getObjectByName('Crimson Big Top cutaway roof').visible));
  assert.deepEqual(errors,[]);
  console.log('PASS native touchscreen zoom, fixed pitch/yaw, roof returns, prior street zoom restored',JSON.stringify({initial,zoomIn,zoomOut,restored}));
 }finally{await browser.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
