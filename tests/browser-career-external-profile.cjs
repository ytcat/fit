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
  const context=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});const errors=[];
  await context.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);},{key:store.key,value:store.export()});
  const address='http://127.0.0.1:'+server.address().port+'/?gfx=low';
  const openSettings=async page=>{page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});await page.goto(address,{timeout:120000});await page.locator('.first-menu[open] .first-menu-settings-row').tap({timeout:120000});await page.locator('.first-menu[data-menu-page=settings] #first-menu-profile-name').waitFor({timeout:120000});};
  const first=await context.newPage();await openSettings(first);const second=await context.newPage();await openSettings(second);
  const rename=async (page,name)=>{await page.locator('#first-menu-profile-name').fill(name);await page.locator('.first-menu-settings-profile button[type=submit]').tap();await page.waitForFunction(n=>ringfighterGame.store.current().name===n,name);};
  const field=first.locator('#first-menu-profile-name'),selector=first.locator('.first-menu-saves select');
  await rename(second,'Updated name');await first.waitForFunction(()=>ringfighterGame.store.current().name==='Updated name');
  const initial=await field.inputValue();console.log('EXTERNAL RENAME',JSON.stringify({name:initial,store:await first.evaluate(()=>ringfighterGame.store.current().name)}));
  assert.equal(initial,baseline?'First Fox':'Updated name');
  await first.bringToFront();await first.locator('.first-menu .career-backup-group summary').tap();await second.bringToFront();
  await second.locator('.first-menu .career-backup-group summary').tap();
  const [chooser]=await Promise.all([second.waitForEvent('filechooser',{timeout:10000}),second.locator('.first-menu .career-backup button').nth(1).tap()]);await chooser.setFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(imported.export())});
  await first.waitForFunction(()=>ringfighterGame.store.data.profiles.length===2);await second.waitForFunction(()=>ringfighterGame.store.current().name.includes('Imported Boxer'));
  assert.equal(await first.locator('.first-menu .career-backup-group').evaluate(n=>n.open),true);
  console.log('EXTERNAL IMPORT',JSON.stringify({selector:await selector.count(),profiles:await first.evaluate(()=>ringfighterGame.store.data.profiles.length)}));
  if(baseline){assert.equal(await selector.count(),0);console.log('REPRODUCED: native app refreshed store but open Settings name and saved profile selector are stale');}
  else{
   assert.equal(await selector.locator('option').count(),2);const importedId=await second.evaluate(()=>ringfighterGame.store.current().id);
   await first.bringToFront();await field.fill('My unsaved name');await selector.selectOption(importedId);await second.bringToFront();await rename(second,'Updated imported');
   await first.waitForFunction(id=>ringfighterGame.store.data.profiles.find(p=>p.id===id).name==='Updated imported',importedId);
   assert.equal(await field.inputValue(),'My unsaved name');assert.equal(await selector.inputValue(),importedId);assert.equal(await selector.locator('option:checked').textContent(),'Updated imported');assert.equal(await first.evaluate(()=>ringfighterGame.store.current().id),a.id);
   await second.locator('.first-menu-saves select').selectOption(a.id);await second.locator('.first-menu-saves button').tap();await second.waitForFunction(id=>ringfighterGame.store.current().id===id,a.id);await rename(second,'Remote second edit');await first.waitForFunction(()=>ringfighterGame.store.current().name==='Remote second edit');
   assert.equal(await field.inputValue(),'My unsaved name');assert.equal(await selector.inputValue(),importedId);
   await first.bringToFront();await first.locator('.first-menu-settings-profile button[type=submit]').tap();await first.waitForFunction(()=>ringfighterGame.store.current().name==='My unsaved name');
   await first.locator('.first-menu .first-menu-square').tap();await first.waitForSelector('.first-menu[data-menu-page=home]');
   await second.bringToFront();await rename(second,'Home synchronized');await first.waitForFunction(()=>ringfighterGame.store.current().name==='Home synchronized');assert.equal(await first.locator('.first-menu-player-name').textContent(),'Home synchronized');
   console.log('PASS native updates Settings, cross-tab profile list/labels and Home; draft, unapplied selection, backup disclosure and actual player ID preserved');
  }
  assert.deepEqual(errors,[]);await context.close();
 }finally{await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
