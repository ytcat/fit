'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline', kind=process.argv[4];
const {CareerStore}=require(path.join(root,'career-progress.js'));
const mkStore=()=>{const data=new Map();return new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});};
const store=mkStore(), imported=mkStore();
const a=store.create('First Fox',false,'lion'),b=store.create('Second Rabbit',false,'rabbit');store.select(a.id);
imported.create('Imported Boxer',false,'rabbit');
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let browser,page;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await page.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,value);},{key:store.key,value:store.export()});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});

  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await page.waitForFunction(v=>APP_VERSION.number===v&&window.TrainingArena&&window.app?.engine?.renderer,version,{timeout:120000});
  await page.evaluate(()=>{
    const make=TrainingGear.ropeGrip;
    window.qaRope={built:0,prior:new WeakMap(),sharedTextures:new Set(),sharedDisposals:0,first:null};
    TrainingGear.ropeGrip=(coach,side)=>{
      const hand=coach.joints['hand'+side],vis=hand.children.filter(n=>!n.isBone).map(n=>[n,n.visible]);
      const prop=make(coach,side);qaRope.prior.set(prop,vis);if(side==='L')qaRope.built++;return prop;
    };
    qaRope.track=drill=>{
      const gs=new Set(),ms=new Set(),ts=new Set(),counts={g:0,m:0};
      for(const root of [drill.root,...drill.grips])root.traverse(n=>{if(n.isMesh){gs.add(n.geometry);for(const m of Array.isArray(n.material)?n.material:[n.material]){ms.add(m);if(m.bumpMap)ts.add(m.bumpMap);}}});
      if(ts.size!==2||gs.size<3||ms.size<3)throw Error('expected actual rope/hand-owned props and shared textures');
      for(const g of gs)g.addEventListener('dispose',()=>counts.g++);
      for(const m of ms)m.addEventListener('dispose',()=>counts.m++);
      for(const t of ts)if(!qaRope.sharedTextures.has(t)){qaRope.sharedTextures.add(t);t.addEventListener('dispose',()=>qaRope.sharedDisposals++);}
      for(const grip of drill.grips){const vis=qaRope.prior.get(grip);if(!vis?.some(([n,was])=>was)||!vis.every(([n])=>!n.visible)||grip.parent!==grip.userData.hand)throw Error('actual rope gear must hide original gloves and attach to hand');}
      return {drill,counts,expected:{g:gs.size,m:ms.size}};
    };
    qaRope.retired=q=>({attached:!!q.drill.root.parent,props:q.drill.grips.filter(g=>g.parent).length,restored:q.drill.grips.every(g=>qaRope.prior.get(g).every(([n,was])=>n.visible===was)),disposed:{...q.counts},expected:q.expected});
  });
  const home=page.locator('.first-menu[open][data-menu-page=home]');
  const train=()=>home.locator('[data-entry=train]').tap({timeout:120000});
  await train();
  await page.locator('#trainingDrawer[open] [data-equipment=rope]').tap({timeout:120000});
  await page.waitForFunction(()=>app.engine.arena?.careerDrill?.root.parent&&app.engine.arena.mode==='rope',null,{timeout:120000});
  await page.evaluate(()=>{qaRope.first=qaRope.track(app.engine.arena.careerDrill);});
  const snapshot=()=>page.evaluate(()=>{const e=app.engine,q=qaRope,a=e.arena;return {target:e.targetMode,mode:a.mode,hasDrill:!!a.careerDrill,exercise:a.careerDrill?.exercise,built:q.built,...q.retired(q.first),sharedDisposals:q.sharedDisposals,boost:e.ropeTrick??null,pending:e.pendingRopeTrick??null,species:e.coach.species,active:ringfighterGame.store.current().id,wallet:ringfighterGame.store.wallet().coins,activity:ringfighterGame.activity,menu:document.querySelector('.first-menu[open]')?.dataset.menuPage};});
  const initial=await snapshot();console.log('REAL ACTIVE ROPE',JSON.stringify(initial));assert.equal(initial.target,'rope');assert.equal(initial.mode,'rope');assert.equal(initial.built,1);assert.equal(initial.props,2);assert(initial.attached);assert(!initial.restored);assert.equal(initial.species,'lion');
  // Actual play control and Double under button; don't wait for animation to finish.
  if(!await page.evaluate(()=>app.engine.player.enabled))await page.locator('.gm-tool-auto').tap({timeout:120000});
  await page.locator('#manualControls [data-input-move="rope_boost"]').tap({timeout:120000});
  await page.waitForFunction(()=>!!app.engine.ropeTrick,null,{timeout:120000});
  const backHome=async()=>{await page.locator('.gm-fab').tap({timeout:120000});await page.locator('dialog.game-player-options[open] [data-option=home]').tap({timeout:120000});await home.waitFor({timeout:120000});};
  await backHome();const retired=await snapshot();console.log('REAL HOME FROM ROPE',JSON.stringify(retired));assert.equal(retired.target,'rope');assert.equal(retired.activity,false);assert.equal(retired.wallet,initial.wallet);
  if(baseline){
    assert.equal(retired.mode,'rope');assert(retired.hasDrill&&retired.attached);assert.equal(retired.props,2);assert(!retired.restored);assert.deepEqual(retired.disposed,{g:0,m:0});console.log('REPRODUCED actual Home retained attached rope and two hand props, originals still hidden');
  }else{
    assert.equal(retired.mode,'none');assert(!retired.hasDrill&&!retired.attached);assert.equal(retired.props,0);assert(retired.restored);assert.deepEqual(retired.disposed,retired.expected);assert.equal(retired.sharedDisposals,0);assert.equal(retired.built,1);assert.equal(retired.boost,null);assert.equal(retired.pending,null);
    await home.locator('.first-menu-settings-row').tap({timeout:120000});
    const settings=page.locator('.first-menu[open][data-menu-page=settings]');
    await settings.waitFor({timeout:120000});await settings.locator('.first-menu-saves select').selectOption(b.id);await settings.locator('.first-menu-saves button').tap({timeout:120000});
    await page.waitForFunction(id=>ringfighterGame.store.current().id===id&&app.engine.coach.species==='rabbit',b.id,{timeout:120000});
    await settings.locator('.first-menu-languages button[lang=ru]').tap({timeout:120000});await page.waitForFunction(()=>app.lang==='ru');await settings.locator('.first-menu-languages button[lang=en]').tap({timeout:120000});await page.waitForFunction(()=>app.lang==='en');
    await settings.locator('.first-menu-square').tap({timeout:120000});await home.waitFor({timeout:120000});
    const switched=await snapshot();console.log('REAL SETTINGS SPECIES SWITCH',JSON.stringify(switched));assert.equal(switched.active,b.id);assert.equal(switched.species,'rabbit');assert.equal(switched.target,'rope');assert.equal(switched.mode,'none');assert(!switched.hasDrill);assert.equal(switched.built,1);assert.equal(switched.sharedDisposals,0);
    await train();await page.locator('#trainingDrawer[open]').waitFor({timeout:120000});
    await page.waitForFunction(()=>app.engine.arena?.mode==='rope'&&!!app.engine.arena.careerDrill?.root.parent,null,{timeout:120000});
    await page.evaluate(()=>{qaRope.second=qaRope.track(app.engine.arena.careerDrill);});
    const resumed=await snapshot();console.log('REAL TRAINING REENTRY',JSON.stringify(resumed));assert.equal(resumed.mode,'rope');assert.equal(resumed.target,'rope');assert.equal(resumed.built,2);assert.equal(resumed.species,'rabbit');assert.equal(resumed.exercise,initial.exercise);assert.equal(resumed.wallet,0);assert.equal(resumed.boost,null);assert(await page.evaluate(()=>app.engine.arena.careerDrill!==qaRope.first.drill));
    await page.locator('#trainingDrawer[open] .ringside-dismiss').tap({timeout:120000});await backHome();
    const second=await page.evaluate(()=>qaRope.retired(qaRope.second));assert.equal(second.attached,false);assert.equal(second.props,0);assert(second.restored);assert.deepEqual(second.disposed,second.expected);
    await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.querySelector('.first-menu[open]')&&app.engine.arena?.mode==='rope'&&!!app.engine.arena.careerDrill?.root.parent,null,{timeout:120000});
    const escaped=await snapshot();console.log('REAL KEYBOARD RESUME',JSON.stringify(escaped));assert.equal(escaped.mode,'rope');assert.equal(escaped.target,'rope');assert.equal(escaped.species,'rabbit');assert.equal(escaped.exercise,initial.exercise);assert.equal(escaped.active,b.id);assert.equal(escaped.built,3);assert.equal(escaped.wallet,0);assert.equal(escaped.boost,null);assert.equal(escaped.sharedDisposals,0);
    assert(await page.evaluate(()=>{const d=app.engine.arena.careerDrill;return d.grips.length===2&&d.grips.every(g=>g.parent===g.userData.hand);}));
    console.log('PASS parked rope owner disposed, original gloves restored, shared textures preserved; profile switch does not allocate; actual Training and Escape recreate selected exercise');
  }
  assert.deepEqual(errors,[]);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
