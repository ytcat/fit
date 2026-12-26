'use strict';
// Native compact Combo preview control A/B: actual app and store entry,
// localized real move chips + real trusted touch, no asset or state edits.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),mode=process.argv[3];assert(['baseline','candidate'].includes(mode));
const {CareerStore}=require(path.join(root,'career-progress.js'));
const storage=new Map(),seed=new CareerStore({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)});
seed.create('Temporary combo preview geometry QA',false,'lion');
const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  const sz=fs.statSync(file).size,range=typeof req.headers.range==='string'&&req.headers.range.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){const start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(file).pipe(res);}
 }catch{res.writeHead(404).end();}
});
const cases=[[280,568],[320,568],[375,667],[393,700],[393,852],[667,375]];
const expected={en:'▶ Preview',he:'▶ הדגמה',ru:'▶ Показать'};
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
  await page.evaluate(()=>{window.shopDemoTouches=[];document.addEventListener('pointerdown',e=>{if(e.target.closest('.store-demo-play'))shopDemoTouches.push({trusted:e.isTrusted,pointer:e.pointerType});},true);});
  const geometry=()=>page.evaluate(()=>{
   const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
   const d=document.querySelector('.game-dialog.game-store[open]:not([data-outlet])'),preview=d.querySelector('.store-preview'),products=d.querySelector('.store-products'),stage=d.querySelector('.store-demo'),play=stage.querySelector('.store-demo-play'),reset=preview.querySelector('.store-view-reset');
   const r=box(preview),b=box(play),g=box(products),a=box(reset);
   const range=e=>{const q=document.createRange();q.selectNodeContents(e);return [...q.getClientRects()].filter(x=>x.width&&x.height).map(x=>({left:x.left,right:x.right,top:x.top,bottom:x.bottom,width:x.width,height:x.height}));};
   const overlap=(x,y)=>Math.max(0,Math.min(x.right,y.right)-Math.max(x.left,y.left))*Math.max(0,Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top));
   const over=(x,y)=>Math.max(0,y.left-x.left,x.right-y.right);
   const hit=(x,y)=>!!document.elementFromPoint(x,y)?.closest('.store-demo-play');
   return {lang:app.lang,view:[innerWidth,innerHeight],preview:r,products:g,play:b,reset:a,stage:box(stage),label:play.textContent,playing:stage.dataset.playing,buttonSpill:over(b,r),buttonGlyphSpill:Math.max(0,...range(play).map(x=>over(x,r))),productOverlap:overlap(b,g),chipSpill:Math.max(0,...[...stage.querySelectorAll('.store-demo-move')].flatMap(e=>[box(e),...range(e)]).map(x=>over(x,r))),resetOverlap:overlap(b,a),hits:[hit(b.left+Math.min(2,b.width/2),(b.top+b.bottom)/2),hit((b.left+b.right)/2,(b.top+b.bottom)/2),hit(b.right-Math.min(2,b.width/2),(b.top+b.bottom)/2)],moves:stage.querySelector('.store-demo-moves').children.length};
  });
  let reproduced=0,checks=0,touches=0;
  for(const lang of ['en','he','ru'])for(const [width,height] of cases){
   await page.setViewportSize(portrait);await page.evaluate(l=>app.setLanguage(l),lang);
   await tap('.game-wallet');await page.locator('.game-dialog.game-store[open]:not([data-outlet])').waitFor({timeout:60000});
   await tap('.game-store[open] [data-category=combo].store-category');await wait(()=>document.querySelector('.game-store[open] .store-products')?.dataset.category==='combo');
   await page.setViewportSize({width,height});await settle();
   // Use the real longest translated move chip among supported Shop combos,
   // so the narrow-preview test does not only sample a short Jab/Cross label.
   const id=await page.evaluate(()=>{
    const chip=document.querySelector('.game-store[open] .store-demo-move'),font=getComputedStyle(chip).font,ctx=document.createElement('canvas').getContext('2d');ctx.font=font;
    return [...GameDomain.combos].filter(c=>c.sequence.length>=2&&c.sequence.every(m=>window.BoxingInput?.definitions?.[m])).sort((a,b)=>Math.max(...b.sequence.map(m=>ctx.measureText(ringfighterGame.moveName(m)).width))-Math.max(...a.sequence.map(m=>ctx.measureText(ringfighterGame.moveName(m)).width)))[0]?.id;
   });assert(id);
   await page.locator('.game-store[open] .store-product[data-item-id="'+id+'"]').tap({timeout:60000});
   await wait(id=>document.querySelector('.game-store[open] .store-product[aria-pressed=true]')?.dataset.itemId===id,id);await settle();
   const before=await page.evaluate(()=>ringfighterGame.store.export());
   let g=await geometry();assert.equal(g.label,expected[lang]);assert(g.moves>=2);
   const bad=g.buttonSpill>1.5&&(g.productOverlap>1||g.hits.some(x=>!x)||g.buttonGlyphSpill>1.5)||g.chipSpill>1.5;
   console.log('COMBO_PREVIEW',mode,JSON.stringify({...g,bad}));
   if(mode==='baseline'&&width<=420&&height<=700&&bad)reproduced++;
   if(mode==='candidate'&&width<=420&&height<=700){
    assert(g.buttonSpill<=1&&g.buttonGlyphSpill<=1&&g.chipSpill<=1,'preview controls paint outside cell '+JSON.stringify(g));
    assert(g.productOverlap<1&&g.resetOverlap<1&&g.hits.every(Boolean),'preview touch box overlaps or clips '+JSON.stringify(g));
    assert(g.play.top>=g.preview.top-1&&g.play.bottom<=g.preview.bottom+1&&g.play.height>=35,'preview button inaccessible');
    const n=await page.evaluate(()=>shopDemoTouches.length);await page.touchscreen.tap((g.play.left+g.play.right)/2,(g.play.top+g.play.bottom)/2);
    await wait(()=>document.querySelector('.game-store[open] .store-demo')?.dataset.playing==='true');
    assert.equal(await page.evaluate(()=>shopDemoTouches.length),n+1);assert.deepEqual(await page.evaluate(()=>shopDemoTouches.at(-1)),{trusted:true,pointer:'touch'});
    g=await geometry();assert(g.buttonSpill<=1&&g.hits.every(Boolean));await page.touchscreen.tap((g.play.left+g.play.right)/2,(g.play.top+g.play.bottom)/2);
    await wait(()=>document.querySelector('.game-store[open] .store-demo')?.dataset.playing==='false');
    assert.equal(await page.evaluate(()=>shopDemoTouches.length),n+2);assert.equal(await page.evaluate(()=>ringfighterGame.store.export()),before);touches+=2;
   }
   await page.setViewportSize(portrait);await settle();await tap('.game-dialog.game-store[open] .game-close');await wait(()=>!document.querySelector('.game-dialog[open]'));checks++;
  }
  if(mode==='baseline')assert(reproduced>0,'No actual compact combo control overflow or clipped chip: discard hypothesis');
  else assert.equal(touches,24);
  assert.deepEqual(errors,[]);console.log('COMBO_PREVIEW_RESULT',JSON.stringify({mode,checks,reproduced,touches}));
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
