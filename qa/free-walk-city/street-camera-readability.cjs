'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const data=new Map(),profile=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await profile.withWrite(()=>profile.create('Disposable Camera Follow QA'));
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
  const seeded=process.env.GOTR_CAMERA_FIXTURES?JSON.parse(fs.readFileSync(process.env.GOTR_CAMERA_FIXTURES,'utf8')):JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/street-camera-readability.json'),'utf8'));
  console.log('Fixed approaches',JSON.stringify(seeded));
  const out=process.argv[3];fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'fixtures.json'),JSON.stringify(seeded,null,1));
  const pad=await page.evaluate(()=>{const r=document.querySelector('.fw-pad .fw-stick').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};});
  const cdp=await page.context().newCDPSession(page), input=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const logs=[];
  for(const entries of Object.values(seeded))for(const [i,q] of entries.entries()){
   const start=await page.evaluate(q=>streetViewProbe.seed(q),q);
   await input('touchStart',[{id:1,...pad}]);await input('touchMove',[{id:1,x:pad.x+q.h*48,y:pad.y-q.v*48}]);
   const live=await page.evaluate(()=>streetViewProbe.ticks(64,true));
   await input('touchEnd',[]);
   assert.ok(live.some(r=>r.input.some(v=>Math.abs(v)>.5)), 'native touch reaches the real runtime');
   const ds=live.map(r=>r.d), min=Math.min(...ds),drops=live.map((r,i)=>i?live[i-1].d-r.d:0),peak=Math.max(...drops);
   const stat={q,min,peak,dropAt:drops.indexOf(peak),range:Math.hypot(live.at(-1).x-q.x,live.at(-1).z-q.z),clipped:live.filter(r=>r.vol>0).length,blocked:live.filter(r=>r.blocked).length,rayPass:live.filter(r=>r.ray>.001).length,offscreen:live.filter(r=>Math.abs(r.proj[0])>1||Math.abs(r.proj[1])>1).length};
   logs.push(stat);fs.writeFileSync(path.join(out,q.name+'-'+i+'.json'),JSON.stringify({stat,start,live}));console.log('Native approach',JSON.stringify(stat));
  }
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(logs,null,1));
  if(!files){
   for(const {q,min,peak,clipped,blocked,rayPass,offscreen} of logs){
    assert.ok(min>=9.9 && peak<.4, q.name+': no dramatic boom collapse');
    assert.deepEqual([clipped,blocked,rayPass,offscreen],[0,0,0,0],q.name+': eye and posed subject remain clear');
   }
   if(process.env.GOTR_CAMERA_REFERENCE){
    const previous=JSON.parse(fs.readFileSync(process.env.GOTR_CAMERA_REFERENCE,'utf8'));
    assert.equal(logs.length,previous.length);
    for(const [i,row] of logs.entries())assert.ok(Math.abs(row.range-previous[i].range)<.002,row.q.name+': same travelled path');
   }
  }
  if(process.env.GOTR_CAMERA_DRAW==='1'){
   const groups=Object.values(seeded);
   for(const [j,lanes] of groups.entries()){
    const q=lanes[0];if(!q)continue;
    const ref=process.env.GOTR_CAMERA_REFERENCE?JSON.parse(fs.readFileSync(process.env.GOTR_CAMERA_REFERENCE,'utf8')):logs;
    const k=ref.find(t=>t.q.name===q.name)?.dropAt||31;
    await page.evaluate(q=>streetViewProbe.seed(q),q);
    await input('touchStart',[{id:1,...pad}]);await input('touchMove',[{id:1,x:pad.x+q.h*48,y:pad.y-q.v*48}]);
    await page.evaluate(n=>streetViewProbe.ticks(n,true),k+1);
    const data=await page.evaluate(()=>streetViewProbe.image());
    await input('touchEnd',[]);
    const gap=Buffer.from(data.split(',')[1],'base64');
    if(gap.length>4500)fs.writeFileSync(path.join(out,q.name+'-matched.webp'),gap);
   }
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
