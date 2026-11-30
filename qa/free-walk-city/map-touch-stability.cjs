'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{CareerStore}=require('../../career-progress.js'),{serve}=require('./serve.cjs');
const baseline=process.argv.includes('--before'), out=process.argv[2];
const sha='8f41e66301ebb302bce0faffe140a1e748c0ec78', ui='adventure/adventure-ui.js';
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({isMobile:true,hasTouch:true,deviceScaleFactor:3,viewport:{width:393,height:852},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('crash',()=>errors.push('page renderer crashed'));
  const source=baseline?execFileSync('git',['show',sha+':'+ui],{cwd:path.resolve(__dirname,'../..'),encoding:'utf8'}):fs.readFileSync(path.resolve(__dirname,'../..',ui),'utf8');
  await page.route('**/'+ui+'?*',r=>r.fulfill({contentType:'text/javascript',body:source.replace(/\}\)\.catch\(\(\) => \{ (?:if\(alive\))?status[^\n]+/,"}).catch(err=>{console.error('OVERVIEW BOOT:',err.stack); if(alive)status.textContent=w.failed; });")}));
  page.on('console',m=>{if(m.type()==='error'||/^THREE.WebGLRenderer/.test(m.text()))console.log(m.type(),m.text());});
  const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await seed.withWrite(()=>seed.create('Disposable map QA'));
  assert.ok((await seed.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
  await page.addInitScript(({key,value})=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,value);
   localStorage.setItem('shadowbox-language','en');
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>undefined,configurable:true});
  },{key:seed.key,value:data.get(seed.key)});
  await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:80000});
  await page.waitForFunction(()=>!!window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:90000});
  console.log('APP READY');
  if(process.env.GOTR_NO_STREET_WARMUP==='1')await page.evaluate(streetLow=>{
   // Keep the actual live street scene and renderer resident; skip only its
   // cold compilation on a software-WebGL QA host, not the 3D overview.
   const b=FreeWalkTown.build;FreeWalkTown.build=(opts)=>{const t=b(streetLow?{...opts,quality:'low'}:opts);t.ready=async()=>true;return t;};
   app.engine.renderer.render=()=>{};
  },process.env.GOTR_STREET_LOW==='1');
  await page.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
  await page.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:100000});
  await page.evaluate(()=>{
   const real=THREE.WebGLRenderer, report=window.mapPressure={cases:[],retired:0,loss:0,restored:0};let latest;
   THREE.WebGLRenderer=function(...args){
    const r=new real(...args),draw=r.render,dispose=r.dispose,s={draws:0,shadowDraws:0,maxPixels:0,routeMeshDisposals:0,seen:new WeakSet(),frames:[]};
    r.render=function(scene,camera){
     if(!this.domElement.classList.contains('adv-canvas'))return draw.call(this,scene,camera);
     if(!s.args)s.args={aa:this.getContext().getContextAttributes().antialias,pref:args[0]?.powerPreference??null};
     const m=scene.children.find(c=>c.name.startsWith('Gloryland map'));
     const sun=m?.children.find(c=>c.isDirectionalLight);
     if(sun)s.shadowSize=sun.shadow.mapSize.x;
     if(m&&!s.geometry)s.geometry=m.children.filter(c=>c.isMesh).map(c=>[c.name,c.geometry.attributes.position.count,c.count??1]);
     const routes=scene.getObjectByName('Navigation dots');
     if(routes)for(const o of routes.children)if(!s.seen.has(o)){
      s.seen.add(o);o.addEventListener('dispose',()=>s.routeMeshDisposals++);
     }
     s.draws++;
     if(this.shadowMap.enabled&&this.shadowMap.needsUpdate)s.shadowDraws++;
     s.maxPixels=Math.max(s.maxPixels,this.domElement.width*this.domElement.height);
     s.frames.push({t:performance.now(),eye:camera.position.toArray(),calls:this.info.render.calls});
     return draw.call(this,scene,camera);
    };
    r.dispose=function(){if(this.domElement.classList.contains('adv-canvas'))report.retired++;return dispose.call(this);};
    r.domElement.addEventListener('webglcontextlost',()=>report.loss++);
    r.domElement.addEventListener('webglcontextrestored',()=>report.restored++);
    latest=r;report.cases.push(s);
    return r;
   };
   report.lose=()=>latest.forceContextLoss();
   report.restore=()=>latest.forceContextRestore();
  });
  console.log('STREET READY');
  const start=await page.evaluate(()=>FreeWalk.snapshot().s);
  const open=async()=>{
   await page.locator('.fw-exit').tap();
   console.log('MAP TAPPED',JSON.stringify(await page.evaluate(()=>({open:FreeWalk.snapshot()?.mapOpen,nodes:document.querySelectorAll('section.adv-live-map').length}))));
   try{await page.locator('.adv-live-map canvas.adv-canvas').waitFor({state:'visible',timeout:65000});}
   catch(e){console.log('MAP TIMEOUT',JSON.stringify(await page.evaluate(()=>({open:FreeWalk.snapshot()?.mapOpen,status:document.querySelector('.adv-status')?.textContent,canvas:document.querySelector('canvas.adv-canvas')?.getBoundingClientRect().toJSON(),cases:mapPressure.cases.length}))));throw e;}
   await page.waitForFunction(()=>mapPressure.cases.at(-1)?.draws>=1,null,{timeout:60000});
   assert.equal(await page.locator('.adv-live-map canvas').count(),1);
  };
  const display=async id=>{
   const locator=page.locator('.adv-live-map [data-place='+id+']');
   await locator.tap({timeout:30000});
   await page.waitForFunction(()=>+document.querySelector('.adv-stage')?.dataset.routeRevealed>2);
  };
  const cdp=await page.context().newCDPSession(page);
  const input=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const latest=()=>page.evaluate(()=>{const c=mapPressure.cases.at(-1);return {draws:c.draws,shadowDraws:c.shadowDraws,eye:c.frames.at(-1).eye};});
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  await open();console.log('MAP READY');
  if(process.argv.includes('--budget-only')){
   const r=await page.evaluate(()=>{const {args,shadowSize,maxPixels,geometry}=mapPressure.cases[0];return {args,shadowSize,maxPixels,geometry};});
   fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'budget.json'),JSON.stringify(r));
   console.log('OBSERVED real original overview budget',JSON.stringify({args:r.args,shadow:r.shadowSize,pixels:r.maxPixels,meshes:r.geometry.length}));
   return;
  }
  if(out){fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,'unselected-overview.jpg'),type:'jpeg'});}
  await display('otto');
  assert.match(await page.locator('.adv-live-caption').textContent(),/Otto Boxing Shop/);
  await page.waitForFunction(()=>{const d=document.querySelector('.adv-stage')?.dataset;return +d?.routeDots>4&&d.routeRevealed===d.routeDots;});
  await page.waitForTimeout(700);
  if(out)await page.screenshot({path:path.join(out,'otto-selected.jpg'),type:'jpeg'});
  const stage=await page.locator('.adv-live-map .adv-stage').boundingBox();
  assert.ok(stage.width>330&&stage.height>500);
  const blank=await page.evaluate(()=>{const s=document.querySelector('.adv-live-map .adv-stage'),r=s.getBoundingClientRect();
   const clean=(x,y)=>document.elementFromPoint(x,y)?.closest('.adv-stage')===s&&!document.elementFromPoint(x,y)?.closest('.adv-pin,.adv-tools');
   for(let yy=.26;yy<.82;yy+=.045)for(let xx=.28;xx<.65;xx+=.045){
    const x=Math.round(r.x+r.width*xx),y=Math.round(r.y+r.height*yy);
    if(clean(x,y)&&clean(x-37,y)&&clean(x+37,y))return{x,y};
   }return null;
  });
  assert.ok(blank);
  const mark=()=>page.evaluate(()=>{const e=document.querySelector('.adv-live-map .adv-player-spot');if(!e)throw Error('marker removed from live map');return {text:e.textContent,transform:e.style.transform};});
  const marker0=await mark(), b=await latest(), t0=Date.now();
  const f={...blank,id:1};
  await input('touchStart',[f]);
  for(let i=1;i<=34;i++){
   const phase=i/34;await input('touchMove',[{...f,x:f.x+68*phase,y:f.y+34*Math.sin(phase*Math.PI)}]);
  }
  await input('touchEnd',[]);
  const pan=await latest(), markerPan=await mark();
  assert.ok(distance(b.eye,pan.eye)>3,'native pan changes the model camera');
  assert.notEqual(marker0.transform,markerPan.transform,'player marker follows projected camera pan');
  const p1={id:1,x:blank.x-37,y:blank.y},p2={id:2,x:blank.x+37,y:blank.y};
  await input('touchStart',[p1,p2]);
  for(let i=1;i<=15;i++)await input('touchMove',[{...p1,x:p1.x-i*1.6},{...p2,x:p2.x+i*1.6}]);
  await input('touchEnd',[]);
  const zoom=await latest();
  assert.ok(distance(pan.eye,zoom.eye)>3,'native pinch changes the same model camera');
  assert.match(await page.locator('.adv-live-caption').textContent(),/Otto Boxing Shop/,'panning and pinch do not replace the selected destination');
  const dt=Date.now()-t0;
  assert.ok(zoom.draws>b.draws);console.log('PAN / PINCH',JSON.stringify({ms:dt,draws:zoom.draws-b.draws,shadows:zoom.shadowDraws-b.shadowDraws,eyeMovement:distance(b.eye,zoom.eye),markerMoved:true}));
  if(out){
   fs.mkdirSync(out,{recursive:true});
   await page.screenshot({path:path.join(out,'otto-after-native-pan.jpg'),type:'jpeg'});
  }
  await page.locator('.adv-live-next').tap();
  await page.waitForFunction(()=>+document.querySelector('.adv-stage')?.dataset.routeRevealed>2);
  assert.match(await page.locator('.adv-live-caption').textContent(),/Bruno’s gym/);
  if(!baseline){
   await page.evaluate(()=>mapPressure.lose());
   const recovery=page.locator('.adv-stage[data-graphics=lost]');
   await recovery.waitFor({state:'visible',timeout:5000});
   assert.match(await recovery.locator('.adv-status').textContent(),/could not start/);
   await page.waitForTimeout(1250); // WebGL test extension has a loss/restore cooldown.
   await page.evaluate(()=>mapPressure.restore());
   await recovery.waitFor({state:'hidden',timeout:8000});
   await page.waitForFunction(()=>mapPressure.restored>0);
   assert.match(await page.locator('.adv-live-caption').textContent(),/Bruno’s gym/);
  }
  await page.locator('.adv-live-go').tap();
  await page.waitForFunction(()=>!FreeWalk.snapshot().mapOpen&&FreeWalk.snapshot().manual?.id==='bruno');
  assert.deepEqual(await page.evaluate(()=>FreeWalk.snapshot().s),start);
  // Reopen and leave while a different destination is previewed.
  await open();await page.locator('.adv-live-back').tap();
  const s=await page.evaluate(()=>FreeWalk.snapshot());assert.deepEqual(s.s,start);assert.equal(s.manual.id,'bruno');
  assert.equal(await page.locator('.adv-live-map').count(),0);
  assert.deepEqual(errors,[]);
  const telemetry=await page.evaluate(()=>{
   const {cases,retired,loss,restored}=mapPressure;
   return {cases:cases.map(({seen,frames,...x})=>({...x,geometryHash:x.geometry&&JSON.stringify(x.geometry)})),retired,loss,restored};
  });
  const first=telemetry.cases[0];assert.equal(telemetry.retired,2);assert.ok(first.geometry.length>20);
  if(!baseline){
   assert.equal(first.args.aa,false);assert.equal(first.shadowSize,512);assert.ok(first.maxPixels<640001);
   assert.ok(first.routeMeshDisposals>=4,'replaced and closed route instance attributes released');
   assert.equal(telemetry.restored,1);
  }
  const summary={baseline,dt,gestureDraws:zoom.draws-b.draws,gestureShadows:zoom.shadowDraws-b.shadowDraws,...telemetry};
  if(out)fs.writeFileSync(path.join(out,'render-pressure.json'),JSON.stringify(summary,null,2));
  console.log('PASS native map pressure / Go / Back',JSON.stringify({dt,draws:summary.gestureDraws,shadows:summary.gestureShadows,retired:summary.retired,restored:summary.restored,first:{aa:first.args.aa,shadow:first.shadowSize,pixels:first.maxPixels,routeMeshDisposals:first.routeMeshDisposals}}));
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
