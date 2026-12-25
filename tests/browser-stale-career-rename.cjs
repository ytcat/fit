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
  await page.locator('.first-menu[open] .first-menu-settings-row').tap({timeout:120000});
  await page.locator('.first-menu[data-menu-page=settings] #first-menu-profile-name').waitFor({timeout:120000});
  assert.equal(await page.locator('#first-menu-profile-name').inputValue(),'First Fox');
  if(kind==='import'){
   await page.locator('.first-menu .career-backup-group summary').tap();
   // Set actual file input as if OS picker selected a real checksummed game backup.
   await page.locator('.first-menu input[type=file]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(imported.export())});
   await page.waitForFunction(()=>ringfighterGame.store.data.profiles.length===3&&ringfighterGame.store.current().name.includes('Imported Boxer'),null,{timeout:30000});
   const result=await page.evaluate(()=>({active:ringfighterGame.store.current().name,form:document.querySelector('#first-menu-profile-name').value,options:[...document.querySelector('.first-menu-saves select').options].map(o=>({label:o.textContent,selected:o.selected})),notice:document.querySelector('.first-menu .career-error')?.textContent,open:document.querySelector('.first-menu .career-backup-group')?.open}));
   console.log('IMPORT UI',JSON.stringify(result));
   if(baseline){
    assert.equal(result.form,'First Fox');assert.equal(result.options.length,2);assert(!result.options.some(o=>o.label.includes('Imported Boxer')));
    // It now presents first profile's name field despite active imported profile.
    await page.locator('#first-menu-profile-name').fill('Edited by stale form');
    await page.locator('.first-menu-settings-profile button[type=submit]').tap();
    await page.waitForFunction(()=>ringfighterGame.store.current().name==='Edited by stale form');
    assert(await page.evaluate(()=>ringfighterGame.store.data.profiles.some(p=>p.name==='First Fox')));
    console.log('REPRODUCED stale form renamed imported career, first player untouched');
   }else{
    assert.equal(result.form,result.active);assert.equal(result.options.length,3);assert(result.options.some(o=>o.selected&&o.label.includes('Imported Boxer')));assert(result.notice?.includes('1 players imported'));assert(result.open);
    console.log('PASS actual imported career selected, name/form/selector and import notice consistent');
   }
  }else if(kind==='stale-rename'){
    await page.locator('#first-menu-profile-name').fill('Edited First Fox');
    await page.locator('.first-menu-saves select').selectOption(b.id);
    await page.evaluate(()=>new Promise(resolve=>{navigator.locks.request('ringfighter-career-v1:atomic',()=>new Promise(release=>{window.qaRelease=release;resolve();}));}));
    await page.locator('.first-menu-saves button').tap();
    // The old first player's form remains visible while the selection write waits.
    await page.locator('.first-menu-settings-profile button[type=submit]').tap();
    await page.evaluate(()=>qaRelease());
    await page.waitForFunction(id=>ringfighterGame.store.current()?.id===id,b.id,{timeout:30000});
    await page.evaluate(()=>navigator.locks.request('ringfighter-career-v1:atomic',()=>{}));
    await page.waitForTimeout(400);
    const result=await page.evaluate(()=>({active:ringfighterGame.store.current().name,form:document.querySelector('#first-menu-profile-name')?.value,profiles:ringfighterGame.store.data.profiles.map(p=>({id:p.id,name:p.name})),page:document.querySelector('.first-menu')?.dataset.menuPage}));
    console.log('STALE RENAME',JSON.stringify(result));
    assert.equal(result.page,'settings');
    if(baseline){assert.equal(result.active,'Edited First Fox');assert.equal(result.profiles.find(p=>p.id===a.id).name,'First Fox');console.log('REPRODUCED old first form renamed the second career');}
    else{assert.equal(result.active,'Second Rabbit');assert.equal(result.form,'Second Rabbit');assert.equal(result.profiles.find(p=>p.id===a.id).name,'First Fox');console.log('PASS stale form cannot rename a different selected career');
      await page.locator('#first-menu-profile-name').fill('Renamed Second Rabbit');
      await page.locator('.first-menu-settings-profile button[type=submit]').tap();
      await page.waitForFunction(()=>ringfighterGame.store.current().name==='Renamed Second Rabbit');
      assert.equal(await page.locator('#first-menu-profile-name').inputValue(),'Renamed Second Rabbit');
      assert.equal(await page.evaluate(()=>ringfighterGame.store.data.profiles.find(p=>p.name==='First Fox').name),'First Fox');
      console.log('PASS current career rename still works');}
  }else throw Error('unknown test');
  assert.deepEqual(errors,[]);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
