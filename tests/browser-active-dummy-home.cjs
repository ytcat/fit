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
    const orig=TrainingArena.prototype.dummy;
    window.qaDummy={built:0,first:null,disposals:{g:0,m:0,t:0},shared:0,template:0};
    TrainingArena.prototype.dummy=function(...args){qaDummy.built++;return orig.apply(this,args);};
  });
  const home=page.locator('.first-menu[open][data-menu-page=home]');
  const train=()=>home.locator('[data-entry=train]').tap({timeout:120000});
  await train();
  await page.locator('#trainingDrawer[open] [data-equipment=dummy]').tap({timeout:120000});
  await page.waitForFunction(()=>app.engine.arena?.models.dummy?.parent&&app.engine.arena.mode==='dummy',null,{timeout:120000});
  await page.evaluate(()=>{
    const arena=app.engine.arena,d=arena.models.dummy,q=qaDummy,soft=d.userData.soft;q.first=d;
    soft.geometry.addEventListener('dispose',()=>q.disposals.g++);
    soft.material.addEventListener('dispose',()=>q.disposals.m++);
    soft.material.bumpMap.addEventListener('dispose',()=>q.disposals.t++);
    arena.dark.addEventListener('dispose',()=>q.shared++);
    TrainingArena.dummySculpt.addEventListener('dispose',()=>q.template++);
  });
  const snapshot=()=>page.evaluate(()=>{const e=app.engine,q=qaDummy,a=e.arena;return {target:e.targetMode,mode:a.mode,cached:!!a.models.dummy,attached:!!q.first?.parent,built:q.built,disposals:{...q.disposals},shared:q.shared,template:q.template,species:e.coach.species,active:ringfighterGame.store.current().id,wallet:ringfighterGame.store.wallet().coins,activity:ringfighterGame.activity,menu:document.querySelector('.first-menu[open]')?.dataset.menuPage};});
  const initial=await snapshot();console.log('REAL ACTIVE DUMMY',JSON.stringify(initial));assert.equal(initial.target,'dummy');assert.equal(initial.mode,'dummy');assert.equal(initial.built,1);assert.equal(initial.species,'lion');assert.equal(initial.active,a.id);
  const backHome=async()=>{await page.locator('.gm-fab').tap({timeout:120000});await page.locator('dialog.game-player-options[open] [data-option=home]').tap({timeout:120000});await home.waitFor({timeout:120000});};
  await backHome();
  const retired=await snapshot();console.log('REAL HOME',JSON.stringify(retired));assert.equal(retired.target,'dummy');assert.equal(retired.activity,false);assert.equal(retired.wallet,initial.wallet);
  if(baseline){
    assert.equal(retired.mode,'dummy');assert(retired.cached&&retired.attached);assert.deepEqual(retired.disposals,{g:0,m:0,t:0});console.log('REPRODUCED active dummy retained after actual Home touch');
  }else{
    assert.equal(retired.mode,'none');assert(!retired.cached&&!retired.attached);assert.deepEqual(retired.disposals,{g:1,m:1,t:1});assert.equal(retired.built,1);assert.equal(retired.shared,0);assert.equal(retired.template,0);
    await home.locator('.first-menu-settings-row').tap({timeout:120000});
    const settings=page.locator('.first-menu[open][data-menu-page=settings]');
    await settings.waitFor({timeout:120000});
    await settings.locator('.first-menu-saves select').selectOption(b.id);
    await settings.locator('.first-menu-saves button').tap({timeout:120000});
    await page.waitForFunction(id=>ringfighterGame.store.current().id===id&&app.engine.coach.species==='rabbit',b.id,{timeout:120000});
    await settings.locator('.first-menu-languages button[lang=ru]').tap({timeout:120000});
    await page.waitForFunction(()=>app.lang==='ru');
    await settings.locator('.first-menu-languages button[lang=en]').tap({timeout:120000});
    await page.waitForFunction(()=>app.lang==='en');
    await settings.locator('.first-menu-square').tap({timeout:120000});
    await home.waitFor({timeout:120000});await page.waitForTimeout(750);
    const switched=await snapshot();console.log('REAL SETTINGS SPECIES SWITCH',JSON.stringify(switched));
    assert.equal(switched.active,b.id);assert.equal(switched.species,'rabbit');assert.equal(switched.target,'dummy');assert.equal(switched.mode,'none');assert(!switched.cached);assert.equal(switched.built,1);assert.equal(switched.shared,0);assert.equal(switched.template,0);assert.equal(switched.wallet,0);
    await train();
    await page.locator('#trainingDrawer[open]').waitFor({timeout:120000});
    await page.waitForFunction(()=>app.engine.arena?.mode==='dummy'&&!!app.engine.arena.models.dummy?.parent,null,{timeout:120000});
    const resumed=await snapshot();console.log('REAL TRAINING REENTRY',JSON.stringify(resumed));
    assert.equal(resumed.mode,'dummy');assert.equal(resumed.target,'dummy');assert.equal(resumed.built,2);assert.equal(resumed.species,'rabbit');assert.equal(resumed.active,b.id);assert(!resumed.attached);assert.equal(resumed.wallet,0);assert(await page.evaluate(()=>app.engine.arena.models.dummy!==qaDummy.first));
    await page.locator('#trainingDrawer[open] .ringside-dismiss').tap({timeout:120000});
    await backHome();
    assert.equal((await snapshot()).built,2);assert.equal((await snapshot()).cached,false);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('.first-menu[open]')&&app.engine.arena?.mode==='dummy'&&!!app.engine.arena.models.dummy?.parent,null,{timeout:120000});
    const escaped=await snapshot();console.log('REAL KEYBOARD RESUME',JSON.stringify(escaped));
    assert.equal(escaped.mode,'dummy');assert.equal(escaped.target,'dummy');assert.equal(escaped.species,'rabbit');assert.equal(escaped.active,b.id);assert.equal(escaped.built,3);assert.equal(escaped.wallet,0);assert.equal(escaped.shared,0);assert.equal(escaped.template,0);
    console.log('PASS parked dummy releases, profile/language change does not rebuild, active last station restored on real Training and keyboard Resume');
  }
  assert.deepEqual(errors,[]);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
