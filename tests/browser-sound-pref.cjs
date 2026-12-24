'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline',homeOnly=process.argv.includes('home-only');
const {CareerStore,keepOnReset,resetDevice}=require(path.join(root,'career-progress.js'));
const key='shadowbox-sound-muted',langKey='shadowbox-language',disk=new Map();
const seed=new CareerStore({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,String(v)),removeItem:k=>disk.delete(k)});
seed.create('Disposable Sound QA',false,'lion');
assert(keepOnReset.test(key));assert(keepOnReset.test(langKey));
const scratch=new Map([[key,'1'],[langKey,'he'],['qa-progress','data']]);
const resetFixture={get length(){return scratch.size},key:i=>[...scratch.keys()][i],removeItem:k=>scratch.delete(k)};
assert.deepEqual(resetDevice(resetFixture),['qa-progress']);assert.equal(scratch.get(key),'1');assert.equal(scratch.get(langKey),'he');
const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  const sz=fs.statSync(file).size,range=typeof req.headers.range==='string'&&req.headers.range.match(/^bytes=(\\d+)-(\\d*)$/),h={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){const start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(file).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message);});
  await page.addInitScript(({careerKey,record,muteKey})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
   if(!localStorage.getItem(careerKey))localStorage.setItem(careerKey,record);
   window.qaBlockSound=false;
   const real=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){if(window.qaBlockSound&&k===muteKey)throw new DOMException('QA sound-only quota failure','QuotaExceededError');return real.call(this,k,v);};
  },{careerKey:seed.key,record:seed.export(),muteKey:key});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:120000});
  const tap=sel=>page.locator(sel).tap({timeout:60000});
  const settings=async()=>{await tap('.first-menu[open] .first-menu-settings-row');await page.locator('.first-menu[open][data-menu-page=settings] .first-menu-sound').waitFor({timeout:60000});};
  const home=async()=>{await tap('.first-menu[open] .first-menu-square');await page.locator('.first-menu[open][data-menu-page=home]').waitFor({timeout:60000});};
  const reload=async()=>{await page.reload({timeout:120000});await page.locator('.first-menu[open][data-menu-page=home]').waitFor({timeout:120000});};
  const snap=()=>page.evaluate(k=>({muted:app.audio.muted,stored:localStorage.getItem(k),lang:app.lang,checked:document.querySelector('.first-menu-sound')?.getAttribute('aria-checked'),stagePressed:document.querySelector('#stageSound')?.getAttribute('aria-pressed'),ctx:app.audio.ctx?.state||null}),key);
  const check=async(muted,stored,lang)=>{const s=await snap();console.log('SOUND STATE',JSON.stringify(s));assert.equal(s.muted,muted);assert.equal(s.stored,stored);assert.equal(s.lang,lang);assert.equal(s.checked,String(!muted));};
  await settings();await check(false,null,'en');
  await tap('.first-menu-sound');await check(true,baseline?null:'1','en');
  await tap('.first-menu-languages button[lang=he]');await check(true,baseline?null:'1','he');
  await reload();await settings();await check(baseline?false:true,baseline?null:'1','he');
  if(baseline)console.log('REPRODUCED: mute lost after real reload; HE locale still persisted.');
  else console.log('PASS: actual muted engine and switch persisted after hard reload, HE locale preserved.');
  if(baseline)await tap('.first-menu-sound');
  await tap('.first-menu-sound');await check(false,baseline?null:'0','he');
  await reload();await settings();await check(false,baseline?null:'0','he');
  // Storage unavailable must not break the immediate user-visible control.
  await page.evaluate(()=>window.qaBlockSound=true);
  await tap('.first-menu-sound');await check(true,baseline?null:'0','he');
  await page.evaluate(()=>window.qaBlockSound=false);
  await tap('.first-menu-sound');await check(false,baseline?null:'0','he');
  await tap('.first-menu-sound');await check(true,baseline?null:'1','he');
  if(!homeOnly){
   // Reload before entering arena, so candidate mute is carried without unlocking audio.
   await reload();await settings();await check(baseline?false:true,baseline?null:'1','he');
   if(baseline)await tap('.first-menu-sound');
   await home();await tap('.first-menu[open] [data-entry=train]');
   await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));
   console.log('ACTUAL TRAINING READY');if(!await page.locator('#trainingDrawer[open]').count())await tap('.gm-tool-station');
   await tap('#trainingDrawer[open] [data-menu-tab=settings]');
   const stage=page.locator('#trainingDrawer[open] #stageSound');assert(await stage.isVisible());
   const beforeArena=await snap();console.log('ARENA BEFORE SOUND TAP',JSON.stringify(beforeArena));assert.equal(beforeArena.muted,true);
   await stage.tap();await wait(()=>!app.audio.muted&&app.audio.ctx?.state==='running');
   let arena=await snap();assert.equal(arena.stored,baseline?null:'0');assert.equal(arena.stagePressed,'true');
   // Actual stage control delegates legacy soundBtn when context running.
   await stage.tap();await wait(()=>app.audio.muted);
   arena=await snap();assert.equal(arena.stored,baseline?null:'1');assert.equal(arena.stagePressed,'false');
   console.log('PASS: actual arena live toggle behavior, and storage updates on candidate.');
   await reload();await settings();await check(baseline?false:true,baseline?null:'1','he');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
