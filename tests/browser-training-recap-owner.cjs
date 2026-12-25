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
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();if(process.env.GOTR_RECAP_OVERRIDE&&rel==='/career-interface.js'){res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});return res.end(fs.readFileSync(process.env.GOTR_RECAP_OVERRIDE))}const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r)); let browser,page;
 try{
 browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
 page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');window.ends=[];window.addEventListener('ringfighter-round',e=>{if(e.detail.phase==='end')ends.push(e.detail)});},{key:store.key,value:store.export()});
 await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
 const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
 await page.waitForFunction(v=>APP_VERSION.number===v&&window.TrainingArena&&window.app?.engine?.renderer,version,{timeout:120000});
 await page.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
 const tap=s=>page.locator(s).tap({timeout:120000});
 await tap('.first-menu[open] [data-entry=train]'); await tap('#trainingDrawer[open] [data-equipment=none]');
 await page.waitForFunction(()=>app.engine.targetMode==='none'&&app.engine.career&&!document.querySelector('#trainingDrawer[open]'),null,{timeout:120000});
 const timer='.gm-tool-timer', station='.gm-tool-station', punch='#fighterPad [data-pad=jab]';
 await tap(timer); await page.waitForFunction(()=>app.engine.career.active); const idA=await page.evaluate(()=>app.engine.career.active.id);
 await tap(punch);
 await page.waitForFunction(()=>app.engine.career.active?.attempts>0,null,{timeout:60000});
 console.log('A REAL ATTEMPT',await page.evaluate(()=>({seconds:app.engine.career.active.seconds,attempts:app.engine.career.active.attempts})));
 await page.waitForFunction(()=>app.engine.career.active?.seconds>=10,null,{timeout:120000});
 await page.evaluate(()=>new Promise(resolve=>{window.lockPromise=navigator.locks.request('ringfighter-career-v1:atomic',()=>new Promise(r=>{window.releaseLock=r;resolve()}));}));
 await tap(timer); await page.waitForFunction(()=>!app.engine.career.active,null,{timeout:15000});
 await tap(timer);await page.waitForFunction(id=>app.engine.career.active&&app.engine.career.active.id!==id,idA);
 const idB=await page.evaluate(()=>app.engine.career.active.id);
 await tap(station);await tap('#trainingDrawer[open] [data-menu-tab=moves]');
 const recap=page.locator('#trainingDrawer[open] .career-recap'); await recap.waitFor({state:'attached'});
 const status=page.locator('#trainingDrawer[open] .career-session-status');await status.waitFor();
 assert.equal(await recap.textContent(),'');
 await page.evaluate(()=>releaseLock());
 await page.waitForFunction(id=>ends.some(x=>x.sessionId===id&&x.xp>0),idA,{timeout:20000});
 const snap=await page.evaluate(({idA,idB})=>({active:app.engine.career.active?.id,hits:app.engine.career.active?.attempts,recap:document.querySelector('.career-recap').textContent,status:document.querySelector('.career-session-status').textContent,event:ends.find(x=>x.sessionId===idA),persisted:app.engine.career.store.game().processed.includes(idA),premature:app.engine.career.store.game().processed.includes(idB)}),{idA,idB});
 console.log('A DELAYED AWARD, B ACTIVE',JSON.stringify(snap)); assert.equal(snap.active,idB);assert.equal(snap.hits,0);assert(snap.persisted);assert(!snap.premature);assert(snap.event.xp>0);assert.match(snap.status,/Paused|Training/);
 if(baseline){assert.equal(snap.recap,snap.event.recap);console.log('REPRODUCED stale A XP in active B Moves & skills');}
 else {assert.equal(snap.recap,'');console.log('PASS old award persisted but no stale current recap');
 await tap('#trainingDrawer[open] .ringside-dismiss');await tap(punch);await page.waitForFunction(()=>app.engine.career.active?.attempts>0,null,{timeout:60000});await page.waitForFunction(()=>app.engine.career.active?.seconds>=10,null,{timeout:120000});await tap(timer);await page.waitForFunction(id=>ends.some(x=>x.sessionId===id&&x.xp>0),idB,{timeout:20000});await tap(station);await page.waitForFunction(()=>document.querySelector('#trainingDrawer[open] [data-menu-panel=moves]:not([hidden])'));
 const b=await page.evaluate(id=>({recap:document.querySelector('.career-recap').textContent,event:ends.find(x=>x.sessionId===id),saved:app.engine.career.store.game().processed.includes(id)}),idB); console.log('B NORMAL RESULT',JSON.stringify(b));assert(b.saved);assert(b.event.xp>0);assert.equal(b.recap,b.event.recap);}
 assert.deepEqual(errors,[]);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
