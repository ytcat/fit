'use strict';
/* Native actual standalone Shop balance/utility-row layout, no spending. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),mode=process.argv[3];
assert(['baseline','candidate'].includes(mode));
const {CareerStore}=require(path.join(root,'career-progress.js'));
const storage=new Map(),seed=new CareerStore({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)});
const player=seed.create('Shop utility QA',false,'lion');
const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{try{
 let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
 const file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 const sz=fs.statSync(file).size,range=typeof req.headers.range==='string'&&req.headers.range.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
 if(range){const start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res);}
 else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(file).pipe(res);}
 }catch{res.writeHead(404).end();}});
const portrait={width:393,height:852};
const sizes=[[280,568],[320,568],[393,700],[568,320],[667,375],[780,360],[393,852]];
const expected={en:['Player & backup','History','⤓'],he:['שחקן וגיבוי','היסטוריה','⤓'],ru:['Игрок и резервная копия','История','⤓']};
const within=(a,b,t=1)=>a.left>=b.left-t&&a.right<=b.right+t&&a.top>=b.top-t&&a.bottom<=b.bottom+t;
const area=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const context=await browser.newContext({viewport:portrait,hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});
  await page.addInitScript(({key,record})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,record);
   window.shopUtilityTouches=[];document.addEventListener('click',event=>{const b=event.target.closest?.('.game-store[open] .store-balance>.game-button');if(b)window.shopUtilityTouches.push({trusted:event.isTrusted,label:b.textContent});},true);
  },{key:seed.key,record:seed.export()});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:120000}),tap=sel=>page.locator(sel).tap({timeout:60000}),settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await tap('.first-menu[open] [data-entry=train]');await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};});
  if(await page.locator('#trainingDrawer[open]').count()){await tap('#trainingDrawer[open] [data-equipment="none"]');await wait(()=>app.engine.targetMode==='none'&&!document.querySelector('#trainingDrawer[open]'));}
  await wait(({id,key})=>Number.isInteger(JSON.parse(localStorage.getItem(key)).data.profiles.find(p=>p.id===id)?.game.world.lastTickUTCday),{id:player.id,key:seed.key});
  const open=async()=>{await tap('.game-wallet');await page.locator('.game-dialog.game-store[open]:not([data-outlet])').waitFor({timeout:60000});await settle();};
  const close=async()=>{await tap('.game-dialog.game-store[open] .game-close');await wait(()=>!document.querySelector('.game-dialog[open]'));};
  const geom=()=>page.evaluate(()=>{
   const rect=e=>{let r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
   const d=document.querySelector('.game-dialog.game-store[open]:not([data-outlet])'),r=d.querySelector('.store-balance');
   return {lang:app.lang,view:[innerWidth,innerHeight],dialog:rect(d),row:rect(r),adjacent:[...d.querySelectorAll('.store-preview,.store-products,.store-categories,.store-detail,.game-dialog-head,:scope>.game-primary')].map(e=>({className:e.className,box:rect(e)})),wallet:r.firstElementChild.textContent,regionWidth:r.clientWidth,horizontal:r.scrollWidth-r.clientWidth,children:[...r.children].map((e,i)=>{
    const box=rect(e),range=document.createRange();range.selectNodeContents(e);
    const glyphs=[...range.getClientRects()].filter(q=>q.width>0&&q.height>0).map(q=>({left:q.left,right:q.right,top:q.top,bottom:q.bottom,width:q.width,height:q.height}));
    const point=(x,y)=>e.contains(document.elementFromPoint(x,y));
    const hit=point((box.left+box.right)/2,(box.top+box.bottom)/2);
    return {i,text:e.textContent,box,glyphs,hit,glyphHits:glyphs.flatMap(q=>[q.left+Math.min(1,q.width/2),q.right-Math.min(1,q.width/2)].map(x=>point(x,(q.top+q.bottom)/2)))};
   })};
  });
  const bad=g=>g.children.flatMap(e=>{
   const glyphOutside=e.glyphs.some(q=>!within(q,e.box)||!within(q,g.row)),boxOutside=!within(e.box,g.row)||!within(e.box,g.dialog);
   const overlap=g.adjacent.filter(a=>area(e.box,a.box)>2);
   // Count only actual painted glyph/box spill across a control boundary or a
   // real hit target lost, not intended padding or typography preference.
   return glyphOutside||boxOutside||overlap.length||!e.hit||e.glyphHits.some(x=>!x)?[{i:e.i,text:e.text,boxOutside,glyphOutside,overlap,hit:e.hit,glyphHits:e.glyphHits}]:[];
  });
  const valid=g=>{assert(g.children.length===4);assert.deepEqual(g.children.slice(1).map(e=>e.text),expected[g.lang]);assert.equal(bad(g).length,0,'unreachable or overlapping Shop balance controls '+JSON.stringify({g,bad:bad(g)}));assert(g.horizontal<=1,'row still scrolls horizontally');assert(g.children.every(e=>e.glyphs.length>0&&e.box.width>0&&e.box.height>0));assert(g.adjacent.every(a=>a.box.width>0&&a.box.height>0),'inventory and footer must remain present');};
  let checks=0,reproduced=0,touches=0;
  for(const lang of ['en','he','ru'])for(const [width,height] of sizes){
   await page.setViewportSize(portrait);await page.evaluate(lang=>app.setLanguage(lang),lang);await open();
   await page.setViewportSize({width,height});await settle();const before=await page.evaluate(()=>ringfighterGame.store.export()),g=await geom();
   assert.equal(g.lang,lang);assert.equal(g.children.length,4);assert.deepEqual(g.children.slice(1).map(e=>e.text),expected[lang]);
   const defects=bad(g);
   console.log('SHOP_UTILITY_LAYOUT',mode,JSON.stringify({lang,view:g.view,row:g.row,horizontal:g.horizontal,children:g.children,bad:defects}));
   if(mode==='baseline'){if(defects.length)reproduced++;await page.setViewportSize(portrait);await settle();await close();}
   else{
    valid(g);
    for(const [i,selector] of [[1,'.career-dialog[open] .career-fighter-picker'],[2,'.game-dialog[data-tab="history"][open]']]){
     const h=await geom();valid(h);const b=h.children[i],x=(b.box.left+b.box.right)/2,y=(b.box.top+b.box.bottom)/2,n=await page.evaluate(()=>shopUtilityTouches.length);
     await page.touchscreen.tap(x,y);await page.locator(selector).waitFor({timeout:60000});
     const t=await page.evaluate(n=>shopUtilityTouches.slice(n),n);assert.deepEqual(t,[{trusted:true,label:b.text}]);
     assert.equal(await page.evaluate(()=>ringfighterGame.store.export()),before,'read-only utility navigation must preserve complete career save');
     await page.setViewportSize(portrait);await settle();
     await tap(i===1?'.career-dialog[open] .practice-control-heading>button':'.game-dialog[data-tab="history"][open] .game-close');
     await wait(()=>!document.querySelector('.career-dialog[open],.game-dialog[open]'));touches++;
     if(i===1){await open();await page.setViewportSize({width,height});await settle();}
    }
   }
   checks++;
  }
  if(mode==='baseline')assert(reproduced>0,'No actual balance utility overflow/overlap/hit defect; reject hypothesis');
  else assert.equal(touches,checks*2);
  assert.equal(checks,21);assert.deepEqual(errors,[]);console.log('SHOP_UTILITY_RESULT',JSON.stringify({mode,checks,reproduced,touches}));
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
