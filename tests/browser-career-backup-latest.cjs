'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const mkStore=()=>{const data=new Map();return new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});};
const store=mkStore(), imported=mkStore();
const a=store.create('First Fox',false,'lion');
imported.create('Imported Boxer',false,'rabbit');
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const context=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block',acceptDownloads:true});
  const errors=[];
  await context.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);},{key:store.key,value:store.export()});
  const address='http://127.0.0.1:'+server.address().port+'/?gfx=low';
  const openSettings=async page=>{page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});await page.goto(address,{timeout:120000});await page.locator('.first-menu[open] .first-menu-settings-row').tap({timeout:120000});await page.locator('.first-menu[data-menu-page=settings] #first-menu-profile-name').waitFor({timeout:120000});};
  // Both native mobile tabs initially share the same committed career.
  const stale=await context.newPage();await openSettings(stale);assert.equal(await stale.locator('#first-menu-profile-name').inputValue(),'First Fox');
  const other=await context.newPage();await openSettings(other);
  await other.locator('#first-menu-profile-name').fill('Renamed in second tab');
  await other.locator('.first-menu-settings-profile button[type=submit]').tap();
  await other.waitForFunction(()=>ringfighterGame.store.current().name==='Renamed in second tab');
  // Deposit one real CareerStore reward (not fabricated XP bytes) while the
  // first tab remains on Settings. No claim of full gameplay in this fixture.
  const award=await other.evaluate(id=>ringfighterGame.store.awardAsync({id:'backup-qa-rope',profileId:id,species:'lion',mode:'rope',seconds:60,jumps:100,control:'play'}),a.id);assert(award?.xp>0);
  await other.locator('.first-menu .career-backup-group summary').tap();
  const [chooser]=await Promise.all([other.waitForEvent('filechooser',{timeout:10000}),other.locator('.first-menu .career-backup button').nth(1).tap()]);
  await chooser.setFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(imported.export())});
  await other.waitForFunction(()=>ringfighterGame.store.data.profiles.length===2&&ringfighterGame.store.current().name.includes('Imported Boxer'));
  // Verify other tab's durable committed content independently. Old tab
  // remains selected on the original player; the backup is read-only.
  const before=await stale.evaluate(key=>({live:JSON.stringify(ringfighterGame.store.data),disk:localStorage.getItem(key),active:ringfighterGame.store.current().id}),store.key);
  assert.equal(JSON.parse(before.live).profiles.length,1);assert.equal(JSON.parse(before.disk).data.profiles.length,2);
  await stale.bringToFront();await stale.locator('.first-menu .career-backup-group summary').tap();
  const [download]=await Promise.all([stale.waitForEvent('download',{timeout:15000}),stale.locator('.first-menu .career-backup button').first().tap()]);
  assert.equal(download.suggestedFilename(),'ringfighter-progress.json');
  const raw=fs.readFileSync(await download.path(),'utf8'),doc=JSON.parse(raw).data;
  const exported=doc.profiles.find(p=>p.id===a.id);assert(exported);
  const after=await stale.evaluate(key=>({live:JSON.stringify(ringfighterGame.store.data),disk:localStorage.getItem(key),active:ringfighterGame.store.current().id}),store.key);
  assert.deepEqual(after,before);assert.equal(doc.active,a.id);assert.equal(await stale.locator('#first-menu-profile-name').inputValue(),'First Fox');
  const recovered=mkStore();assert.equal(recovered.import(raw),doc.profiles.length); // verifies checksum and profile data.
  console.log('NATIVE DOWNLOAD',JSON.stringify({profiles:doc.profiles.length,name:exported.name,xp:exported.boxers.lion.xp,expected:award.xp,unchangedLive:after.active===before.active}));
  if(baseline){assert.equal(doc.profiles.length,1);assert.equal(exported.name,'First Fox');assert.equal(exported.boxers.lion.xp,0);console.log('REPRODUCED: native Settings export omits newer committed profile and XP');}
  else{assert.equal(doc.profiles.length,2);assert.equal(exported.name,'Renamed in second tab');assert.equal(exported.boxers.lion.xp,award.xp);assert(doc.profiles.some(p=>p.name.includes('Imported Boxer')));assert.deepEqual(doc.profiles,JSON.parse(before.disk).data.profiles);console.log('PASS: native Settings download contains latest committed profiles and real XP, valid checksum and no active-player switch/write');}
  assert.deepEqual(errors,[]);await context.close();
 }finally{await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
