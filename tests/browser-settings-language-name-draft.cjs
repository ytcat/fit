'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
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
  await page.locator('.first-menu[open] .first-menu-settings-row').tap({timeout:120000});
  await page.locator('.first-menu[data-menu-page=settings] #first-menu-profile-name').waitFor({timeout:120000});
  assert.equal(await page.locator('#first-menu-profile-name').inputValue(),'First Fox');
  const input=page.locator('#first-menu-profile-name');
  await input.fill('New name אבג');
  await page.locator('.first-menu-languages button[lang=he]').tap();
  await page.waitForFunction(()=>document.querySelector('.first-menu').lang==='he');
  const observed=await page.evaluate(()=>({draft:document.querySelector('#first-menu-profile-name').value,active:ringfighterGame.store.current().name,lang:app.lang,dir:document.documentElement.dir}));
  console.log('LANGUAGE CHANGE',JSON.stringify(observed));
  assert.equal(observed.active,'First Fox');assert.equal(observed.lang,'he');assert.equal(observed.dir,'ltr');
  if(baseline){
    assert.equal(observed.draft,'First Fox');
    console.log('REPRODUCED: changing language discarded the unsaved player name');
  }else{
    assert.equal(observed.draft,'New name אבג');
    await page.locator('.first-menu-languages button[lang=ru]').tap();
    await page.waitForFunction(()=>document.querySelector('.first-menu').lang==='ru');
    assert.equal(await input.inputValue(),'New name אבג');
    await page.locator('.first-menu-languages button[lang=en]').tap();
    await page.waitForFunction(()=>document.querySelector('.first-menu').lang==='en');
    assert.equal(await input.inputValue(),'New name אבג');
    assert.equal(await page.evaluate(()=>ringfighterGame.store.current().name),'First Fox');
    await page.locator('.first-menu-settings-profile button[type=submit]').tap();
    await page.waitForFunction(()=>ringfighterGame.store.current().name==='New name אבג');
    await page.locator('.first-menu .first-menu-square').tap();
    await page.waitForSelector('.first-menu[data-menu-page=home]');
    assert.equal(await page.locator('.first-menu-player-name').textContent(),'New name אבג');
    await page.locator('.first-menu-settings-row').tap();
    await page.waitForSelector('.first-menu[data-menu-page=settings] #first-menu-profile-name');
    await input.fill('Do not move this draft');
    await page.locator('.first-menu-languages button[lang=he]').tap();
    assert.equal(await input.inputValue(),'Do not move this draft');
    await page.locator('.first-menu-saves select').selectOption(b.id);
    await page.locator('.first-menu-saves button').tap();
    await page.waitForFunction(id=>ringfighterGame.store.current()?.id===id,b.id);
    await page.waitForFunction(()=>document.querySelector('#first-menu-profile-name')?.value==='Second Rabbit');
    await page.locator('.first-menu-languages button[lang=en]').tap();
    assert.equal(await input.inputValue(),'Second Rabbit');
    assert.equal(await page.evaluate(id=>ringfighterGame.store.data.profiles.find(p=>p.id===id).name,a.id),'New name אבג');
    console.log('PASS: draft survives EN/HE/RU, Save remains explicit, and changing player clears prior draft');
  }
  assert.deepEqual(errors,[]);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
