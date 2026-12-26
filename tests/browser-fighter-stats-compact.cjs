'use strict';
// Real Level/Fighter chip in the app header. Baseline must actually clip the
// stats or Close when the compact header ribbon owns an overflow clip.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),mode=process.argv[3];assert(['baseline','candidate'].includes(mode));
const {CareerStore}=require(path.join(root,'career-progress.js'));
const map=new Map(),seed=new CareerStore({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)});
const player=seed.create('Fighter stats geometry QA',false,'lion');
const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/mp4','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  const sz=fs.statSync(file).size,range=typeof req.headers.range==='string'&&req.headers.range.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){const start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(file).pipe(res);}
 }catch{res.writeHead(404).end();}
});
const cases=[[320,568],[393,852],[568,280],[568,320],[667,375],[780,360]];
const titles={en:'Fighter',he:'הלוחם',ru:'Боец'},closes={en:'Close',he:'סגירה',ru:'Закрыть'};
(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const portrait={width:393,height:852},context=await browser.newContext({viewport:portrait,hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});
  await page.addInitScript(({key,record})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,record);},{key:seed.key,record:seed.export()});
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:120000}),tap=sel=>page.locator(sel).tap({timeout:60000});
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  await tap('.first-menu[open] [data-entry=train]');await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};});
  if(await page.locator('#trainingDrawer[open]').count()){await tap('#trainingDrawer[open] [data-equipment="none"]');await wait(()=>app.engine.targetMode==='none'&&!document.querySelector('#trainingDrawer[open]'));}
  await page.locator('#fighterStatsChip').waitFor({timeout:60000});
  await page.evaluate(()=>{window.statsTouches=[];document.addEventListener('pointerdown',e=>{if(e.target.closest('.fs-close'))statsTouches.push({trusted:e.isTrusted,pointer:e.pointerType});},true);});
  const geometry=()=>page.evaluate(()=>{
   const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
   const p=document.querySelector('#fighterStats .fs-panel'),c=p.querySelector('.fs-close'),h=p.querySelector('.fs-title'),ribbon=p.closest('.club-head-tools');
   const hit=e=>{const r=box(e),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2,q=document.elementFromPoint(x,y);return {box:r,hit:e.contains(q),actual:q?.className||q?.tagName||null};};
   return {lang:document.documentElement.lang,view:[innerWidth,innerHeight],panel:box(p),position:getComputedStyle(p).position,scroll:p.scrollHeight-p.clientHeight,ribbon:box(ribbon),ribbonOverflow:getComputedStyle(ribbon).overflow,title:{text:h.textContent,...hit(h)},close:{text:c.textContent,...hit(c)},rows:[...p.querySelectorAll('.fs-list dt,.fs-list dd')].map(e=>({text:e.textContent,...hit(e)}))};
  });
  const candidateVisible=async selector=>{
   // paint() replaces every row on a 2.5-second cadence. Resolve a live node,
   // scroll its actual panel and measure in one synchronous browser turn;
   // an ElementHandle that outlives a paint has a zero bounding rectangle.
   const point=await page.evaluate(selector=>{
    const p=document.querySelector('#fighterStats .fs-panel:not([hidden])'),e=p?.querySelector(selector);
    if(!e?.isConnected)return {connected:false,hit:false};
    const pr=p.getBoundingClientRect(),top=pr.top+p.clientTop,bottom=top+p.clientHeight;
    let r=e.getBoundingClientRect();
    if(r.top<top||r.bottom>bottom)p.scrollTo({top:p.scrollTop+(r.top<top?r.top-top:r.bottom-bottom),behavior:'instant'});
    r=e.getBoundingClientRect();const x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
    return {x,y,width:r.width,height:r.height,connected:e.isConnected,hit:e.contains(document.elementFromPoint(x,y))};
   },selector);
   assert(point.connected&&point.width>0&&point.height>0&&point.hit,'actual live stat control/content clipped '+selector+' '+JSON.stringify(point));return point;
  };
  let reproduced=0,checks=0,touches=0;
  for(const lang of ['en','he','ru'])for(const [width,height] of cases){
   await page.setViewportSize({width,height});await page.evaluate(l=>app.setLanguage(l),lang);await settle();
   await wait(l=>document.documentElement.lang===l,lang);
   const before=await page.evaluate(()=>({save:ringfighterGame.store.export(),id:ringfighterGame.store.current().id,target:app.engine.targetMode}));
   await tap('#fighterStatsChip');await wait(()=>document.getElementById('fighterStatsChip')?.getAttribute('aria-expanded')==='true');await settle();
   const g=await geometry();assert.equal(g.title.text,titles[lang]);assert.equal(g.close.text,closes[lang]);assert.equal(g.rows.length,12);
   const cut=!g.title.hit||g.rows.some(x=>!x.hit)||!g.close.hit;
   console.log('FIGHTER_STATS',mode,JSON.stringify({...g,cut}));
   if(mode==='baseline'){
    if(width>520&&width<=800&&g.ribbonOverflow.includes('hidden')&&cut){reproduced++;}
    // Exit through the already accessible chip; never force a broken Close.
    await tap('#fighterStatsChip');
   }else{
    assert(g.panel.left>=-1&&g.panel.right<=width+1&&g.panel.top>=0&&g.panel.bottom<=height+1,'panel overflows viewport '+JSON.stringify(g));
    assert(g.title.hit,'title is initially clipped '+JSON.stringify(g));
    if(checks===0){
     // Capture the actual periodic repaint that invalidates an old handle,
     // while the real dropdown stays open and a replacement row still exists.
     await page.evaluate(()=>{window.statsBeforePaint=document.querySelector('#fighterStats .fs-list > :nth-child(2)');});
     await wait(()=>window.statsBeforePaint&&!window.statsBeforePaint.isConnected);
     const retired=await page.evaluate(()=>{const old=window.statsBeforePaint,r=old.getBoundingClientRect(),p=document.querySelector('#fighterStats .fs-panel:not([hidden])'),fresh=p?.querySelector('.fs-list > :nth-child(2)');delete window.statsBeforePaint;return {oldConnected:old.isConnected,oldWidth:r.width,oldHeight:r.height,freshConnected:!!fresh?.isConnected,expanded:document.getElementById('fighterStatsChip').getAttribute('aria-expanded')};});
     console.log('FIGHTER_STATS_REPAINT',JSON.stringify(retired));
     assert.deepEqual(retired,{oldConnected:false,oldWidth:0,oldHeight:0,freshConnected:true,expanded:'true'});
    }
    for(let i=1;i<=12;i++)await candidateVisible('.fs-list > :nth-child('+i+')');
    const point=await candidateVisible('.fs-close'),n=await page.evaluate(()=>statsTouches.length);
    await page.touchscreen.tap(point.x,point.y);
    await wait(()=>document.getElementById('fighterStatsChip')?.getAttribute('aria-expanded')==='false');
    assert.equal(await page.evaluate(()=>statsTouches.length),n+1);assert.deepEqual(await page.evaluate(()=>statsTouches.at(-1)),{trusted:true,pointer:'touch'});touches++;
   }
   await wait(()=>document.getElementById('fighterStatsChip')?.getAttribute('aria-expanded')==='false');
   assert.deepEqual(await page.evaluate(()=>({save:ringfighterGame.store.export(),id:ringfighterGame.store.current().id,target:app.engine.targetMode})),before);
   assert.equal(before.id,player.id);checks++;
  }
  assert.equal(checks,18);if(mode==='baseline')assert(reproduced>0,'No actual compact header stats clipping; reject hypothesis');else assert.equal(touches,18);
  assert.deepEqual(errors,[]);console.log('FIGHTER_STATS_RESULT',JSON.stringify({mode,checks,reproduced,touches}));
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
