'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const mkStore=()=>{const data=new Map();return new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});};
const store=mkStore();
const a=store.create('First Fox',false,'lion'),b=store.create('Second Rabbit',false,'rabbit');store.select(a.id);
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
  const input=page.locator('#first-menu-profile-name'),save=page.locator('.first-menu-settings-profile button[type=submit]'),notice=page.locator('.first-menu-settings-profile .first-menu-notice');
  const lock=()=>page.evaluate(()=>new Promise(resolve=>{navigator.locks.request('ringfighter-career-v1:atomic',()=>new Promise(release=>{window.qaRelease=release;resolve();}));}));
  const release=async()=>{await page.evaluate(()=>qaRelease());await page.evaluate(()=>navigator.locks.request('ringfighter-career-v1:atomic',()=>{}));await page.waitForTimeout(250);};
  const texts={en:{saved:'Name saved.',invalid:'Enter a name. Choose a different one if it is already used.'},he:{saved:'השם נשמר.',invalid:'יש להזין שם שאינו בשימוש.'},ru:{saved:'Имя сохранено.',invalid:'Введите имя, которое ещё не используется.'}};
  for(const lang of ['en','he','ru']){
   await page.locator('.first-menu[data-menu-page=settings] .first-menu-languages button[lang='+lang+']').tap();
   await page.waitForFunction(l=>document.querySelector('.first-menu')?.lang===l,lang);
   const original=await page.evaluate(()=>ringfighterGame.store.current().name);
   const first=lang+' submitted',draft=lang+' אבג unsaved';
   await input.fill(first);
   await lock();
   await save.tap();
   assert.equal(await page.evaluate(()=>ringfighterGame.store.current().name),original,'actual save queued behind another tab lock');
   await input.fill(draft);
   await release();
   await page.waitForFunction(first=>ringfighterGame.store.current().name===first,first);
   const result=await page.evaluate(()=>({draft:document.querySelector('#first-menu-profile-name').value,notice:document.querySelector('.first-menu-settings-profile .first-menu-notice').textContent,hidden:document.querySelector('.first-menu-settings-profile .first-menu-notice').hidden,profile:ringfighterGame.store.current().id,persisted:JSON.parse(localStorage.getItem('ringfighter-career-v1')).data.profiles.find(p=>p.id===ringfighterGame.store.current().id).name}));
   assert.equal(result.profile,a.id);assert.equal(result.persisted,first);
   assert.equal(result.draft,baseline?first:draft);assert.equal(result.notice,baseline?texts[lang].saved:'');assert.equal(result.hidden,!baseline);
   console.log('DRAFT',lang,JSON.stringify(result));
   // Saving the newly typed name still works and visibly confirms success.
   if(baseline)await input.fill(draft);
   await save.tap();await page.waitForFunction(draft=>ringfighterGame.store.current().name===draft,draft);
   await page.waitForFunction(text=>document.querySelector('.first-menu-settings-profile .first-menu-notice')?.textContent===text,texts[lang].saved);
   assert.equal(await input.inputValue(),draft);
   // Navigate away while a submitted name waits. The committed name belongs in
   // the still-open Home badge without reopening any page or renaming another profile.
   const homeName=lang+' home';
   await input.fill(homeName);await lock();await save.tap();
   await page.locator('.first-menu .first-menu-square').tap();
   await page.waitForSelector('.first-menu[data-menu-page=home]');
   assert.equal(await page.locator('.first-menu-player-name').textContent(),draft);
   await release();await page.waitForFunction(value=>ringfighterGame.store.current().name===value,homeName);
   const home=await page.evaluate(()=>({page:document.querySelector('.first-menu').dataset.menuPage,name:document.querySelector('.first-menu-player-name').textContent,title:document.querySelector('.first-menu-player-name').title,profile:ringfighterGame.store.current().id}));
   console.log('HOME',lang,JSON.stringify(home));
   assert.equal(home.page,'home');assert.equal(home.profile,a.id);assert.equal(home.name,baseline?draft:homeName);assert.equal(home.title,home.name);
   await page.locator('.first-menu-settings-row').tap();await input.waitFor();
   assert.equal(await input.inputValue(),homeName);
   // Actual duplicate-name rejection from CareerStore. Preserve a newer edit,
   // but still show the translated error for a current explicit duplicate request.
   await input.fill('Second Rabbit');await lock();await save.tap();
   await input.fill(lang+' correction');await release();
   assert.equal(await input.inputValue(),lang+' correction');
   assert.equal(await notice.textContent(),baseline?texts[lang].invalid:'');
   assert.equal(await page.evaluate(()=>ringfighterGame.store.current().name),homeName);
   await input.fill('Second Rabbit');await save.tap();
   await page.waitForFunction(text=>document.querySelector('.first-menu-settings-profile .first-menu-notice')?.textContent===text,texts[lang].invalid);
   const otherName=await page.evaluate(id=>ringfighterGame.store.data.profiles.find(p=>p.id===id).name,b.id);
   assert.equal(otherName,'Second Rabbit');assert.equal(await page.evaluate(()=>ringfighterGame.store.current().name),homeName);
  }
  assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED: actual queued Save overwrites new draft and leaves stale Home name in EN/HE/RU':'PASS: actual Settings touch Save respects newer drafts and current view in EN/HE/RU, current explicit save and duplicate error unchanged');
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
