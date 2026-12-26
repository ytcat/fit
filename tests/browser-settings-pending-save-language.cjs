'use strict';
// Real Home Settings, keyboard selection in the native save picker and trusted
// touch on the language and Use save controls; no synthetic career mutation.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),mode=process.argv[3];assert(['baseline','candidate'].includes(mode));
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),seed=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const owner=seed.create('Same boxer',false,'lion'),other=seed.forkAdventure();assert.equal(other.name,owner.name);assert(seed.select(owner.id));
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const context=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'}),errors=[];
  const address='http://127.0.0.1:'+server.address().port+'/?gfx=low';
  await context.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);},{key:seed.key,value:seed.export()});
  const page=await context.newPage();page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await page.goto(address,{timeout:120000});
  await page.locator('.first-menu[open] .first-menu-settings-row').tap({timeout:120000});
  const panel=page.locator('.first-menu[data-menu-page=settings]'),picker=panel.locator('.first-menu-saves select'),name=panel.locator('#first-menu-profile-name');
  await picker.waitFor({timeout:120000});assert.equal(await picker.inputValue(),owner.id);
  // Profile names intentionally duplicate: the localized slot suffix and stable
  // ID matter. Actual keyboard input avoids directly writing select.value.
  await page.evaluate(()=>{window.savePickerEvents=[];document.addEventListener('keydown',e=>{if(e.target.matches('.first-menu-saves select'))savePickerEvents.push({key:e.key,trusted:e.isTrusted});},true);document.addEventListener('pointerdown',e=>{const b=e.target.closest('.first-menu-languages button,.first-menu-saves button');if(b)savePickerEvents.push({action:b.lang||'use',trusted:e.isTrusted,pointer:e.pointerType});},true);});
  await picker.press('Home');await picker.press('ArrowDown');assert.equal(await picker.inputValue(),other.id,'actual native select must move to second same-name save');
  await name.fill('Unsubmitted name');
  const stable=()=>page.evaluate(key=>{const doc=JSON.parse(localStorage.getItem(key)).data;return doc.profiles.map(p=>({id:p.id,name:p.name,boxers:p.boxers,species:p.species,ledger:p.game.ledger,progress:p.game.world.progress,scopedStory:!!p.scopedStory}));},seed.key);
  const before=await stable();
  const active=()=>page.evaluate(()=>ringfighterGame.store.current().id);
  const durable=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).data.active,seed.key);
  assert.equal(await active(),owner.id);assert.equal(await durable(),owner.id);
  const expected=mode==='baseline'?owner.id:other.id;
  for(const [lang,caption] of [['he','שמירה 2'],['ru','Сохранение 2']]){
   await panel.locator('.first-menu-languages button[lang='+lang+']').tap();
   await page.waitForFunction(lang=>app.lang===lang&&document.querySelector('.first-menu[data-menu-page=settings] .first-menu-languages button[lang='+lang+'][aria-pressed=true]'),lang,{timeout:60000});
   assert.equal(await name.inputValue(),'Unsubmitted name');
   assert.equal(await picker.inputValue(),expected);
   assert.match(await picker.locator('option[value="'+other.id+'"]').textContent(),new RegExp(caption));
   assert.equal(await active(),owner.id,'changing language must not activate a save');assert.equal(await durable(),owner.id);
   assert.deepEqual(await stable(),before);
  }
  console.log('LOCALIZED PENDING SAVE',JSON.stringify({mode,requested:other.id,visible:await picker.inputValue(),active:await active()}));
  await panel.locator('.first-menu-saves button').tap();
  await page.waitForFunction(id=>ringfighterGame.store.current().id===id&&document.querySelector('#first-menu-profile-name')?.dataset.profileId===id&&!document.querySelector('.first-menu-saves button:disabled'),expected,{timeout:60000});
  assert.equal(await durable(),expected);assert.deepEqual(await stable(),before);
  const events=await page.evaluate(()=>savePickerEvents);
  assert.deepEqual(events,[{key:'Home',trusted:true},{key:'ArrowDown',trusted:true},{action:'he',trusted:true,pointer:'touch'},{action:'ru',trusted:true,pointer:'touch'},{action:'use',trusted:true,pointer:'touch'}]);
  // Reload real Home to verify which exact saved slot actually persisted.
  await page.reload({timeout:120000});await page.locator('.first-menu[open]').waitFor({timeout:120000});
  assert.equal(await active(),expected);assert.equal(await durable(),expected);assert.deepEqual(await stable(),before);
  assert.deepEqual(errors,[]);console.log(mode==='baseline'?'REPRODUCED native language change causes Use save to open the wrong save ID':'PASS native pending saved-career choice survives both language switches and persists exact intended ID on reload; unsaved name and other progress untouched');
  await context.close();
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
