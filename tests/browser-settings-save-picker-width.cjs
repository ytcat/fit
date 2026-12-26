'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
assert(['baseline','candidate'].includes(process.argv[3]));
const {CareerStore}=require(path.join(root,'career-progress.js'));
const values=new Map(),store=new CareerStore({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)});
const longName='MAXIMILIAN ALEXANDER WORLD CHAMP';
const first=store.create(longName,false,'lion'),duplicate=store.forkAdventure(),short=store.create('Boxer',false,'rabbit');
assert.equal(first.name,longName);assert.equal(duplicate.name,longName);assert.notEqual(first.id,duplicate.id);
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())return res.writeHead(404).end();const sz=fs.statSync(file).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(file).pipe(res);}}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const context=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
  await context.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);},{key:store.key,value:store.export()});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  await page.locator('.first-menu[open] .first-menu-settings-row').tap({timeout:120000});
  const modal=page.locator('.first-menu[data-menu-page=settings]'),select=modal.locator('.first-menu-saves select'),use=modal.locator('.first-menu-saves > button');
  await select.waitFor({timeout:120000});
  const views=[[280,568],[320,568],[393,852],[568,320],[667,375]],langs=['en','he','ru'];
  let defects=0,checks=0,actions=0;
  for(const [width,height] of views){
   await page.setViewportSize({width,height});
   for(const lang of langs){
    await modal.locator('.first-menu-languages button[lang='+lang+']').tap();
    await page.waitForFunction(l=>document.querySelector('.first-menu[data-menu-page=settings]')?.lang===l,lang);
    await select.waitFor();await select.selectOption(short.id);await use.scrollIntoViewIfNeeded();
    const record=await page.evaluate(({ids,longName})=>{
     const d=document.querySelector('.first-menu[data-menu-page=settings]'),box=d.querySelector('.first-menu-saves'),label=box.querySelector('.first-menu-save-label'),s=label.querySelector('select'),b=box.querySelector('button');
     d.scrollLeft=0;
     const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
     const parent=rect(box),lr=rect(label),sr=rect(s),br=rect(b);
     const spread=r=>Math.max(0,parent.left-r.left,r.right-parent.right,-r.left,r.right-innerWidth); 
     const range=document.createRange();range.selectNodeContents(b);const ink=range.getBoundingClientRect(),glyph=Math.max(0,br.left-ink.left,ink.right-br.right);
     const y=br.top+br.height/2,x=br.left+br.width/2,hit=b.contains(document.elementFromPoint(x,y));
     const options=[...s.options].map(o=>({id:o.value,label:o.textContent}));
     const valid=ids.every(id=>options.some(o=>o.id===id))&&options.filter(o=>o.label.startsWith(longName+' · ')).length===2;
     return {lang:d.lang,viewport:[innerWidth,innerHeight],parent,label:lr,select:sr,button:br,spread:Math.max(spread(lr),spread(sr),spread(br)),glyph,hit,valid,optionCount:options.length,horizontal:d.scrollWidth-d.clientWidth,value:s.value};
    },{ids:[first.id,duplicate.id,short.id],longName});
    assert(record.valid);assert.equal(record.optionCount,3);assert.equal(record.value,short.id);
    const bad=record.spread>1.5||record.glyph>1.5||!record.hit;checks++;defects+=+bad;
    console.log('SAVE_PICKER',baseline?'baseline':'candidate',width,height,lang,JSON.stringify({...record,bad}));
    if(!baseline){
     assert.equal(bad,false,'saved-career controls and text inside card');
     assert(record.select.height>=44&&record.button.height>=44);
     // Real command through the actual button; don't substitute a direct
     // store call for the tap. Select carries the exact duplicate slot ID.
     await select.selectOption(duplicate.id);await use.tap();
     await page.waitForFunction(id=>ringfighterGame.store.current().id===id&&document.querySelector('#first-menu-profile-name')?.dataset.profileId===id,duplicate.id);
     await select.waitFor();assert.equal(await select.inputValue(),duplicate.id);actions++;
     await select.selectOption(short.id);await use.tap();
     await page.waitForFunction(id=>ringfighterGame.store.current().id===id&&document.querySelector('#first-menu-profile-name')?.dataset.profileId===id,short.id);
     await select.waitFor();assert.equal(await select.inputValue(),short.id);actions++;
    }
   }
  }
  assert.equal(checks,15);
  if(baseline){assert(defects>0,'baseline must reproduce actual geometry/touch defect; drop fix if false');}
  else{assert.equal(defects,0);assert.equal(actions,30);assert.equal(await page.evaluate(()=>ringfighterGame.store.data.profiles.length),3);await modal.locator('.first-menu-square').tap();await page.waitForSelector('.first-menu[data-menu-page=home]');assert.equal(await page.locator('.first-menu-player-name').textContent(),'Boxer');}
  assert.deepEqual(errors,[]);
  console.log('SAVE_PICKER_RESULT',JSON.stringify({baseline,checks,defects,actions}));
  await context.close();
 }finally{await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
