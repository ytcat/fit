'use strict';
/* Native touch A/B for actual standalone Shop after phone rotation. The live
 * Shop constructs all six categories from its own locale dictionary and
 * mounts the real preview/shelf/footer. Only renderer raster calls are
 * skipped once the real training scene is loaded; no UI or CSS is mocked.
 * node tests/browser-shop-category-rail.cjs <repo-root> baseline|candidate
 */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),mode=process.argv[3];
assert(['baseline','candidate'].includes(mode));
const {CareerStore}=require(path.join(root,'career-progress.js'));
const storage=new Map(),seed=new CareerStore({getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)});
seed.create('Temporary shop geometry QA',false,'lion');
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
const portrait={width:393,height:852};
const cases=[{width:600,height:320},{width:640,height:320},{width:667,height:375},{width:852,height:393},portrait];
const expected={
 en:['Gloves','Shorts','Boots','Waistbands','Accessories','Combos'],
 he:['כפפות','מכנסיים','נעליים','רצועות מותן','אביזרים','שילובים'],
 ru:['Перчатки','Шорты','Ботинки','Пояса шорт','Аксессуары','Серии']
};
const ids=['gloves','shorts','boots','belt','accessory','combo'];
const within=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
const area=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const context=await browser.newContext({viewport:portrait,hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message)});
  await page.addInitScript(({key,record})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,record);},{key:seed.key,record:seed.export()});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:120000});
  const tap=sel=>page.locator(sel).tap({timeout:60000});
  await tap('.first-menu[open] [data-entry=train]');
  await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};});
  if(await page.locator('#trainingDrawer[open]').count()){
    await tap('#trainingDrawer[open] [data-equipment="none"]');
    await wait(()=>app.engine.targetMode==='none'&&!document.querySelector('#trainingDrawer[open]'));
  }
  const client=await context.newCDPSession(page);
  const geometry=()=>page.evaluate(()=>{
    const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
    const d=document.querySelector('.game-dialog.game-store[open]:not([data-outlet])'),rail=d.querySelector('.store-categories'),shelf=d.querySelector('.store-shelf');
    const cats=[...rail.querySelectorAll('.store-category')],detail=d.querySelector('.store-detail'),footer=d.querySelector(':scope>.game-primary');
    const rr=rect(rail),dr=rect(d),fr=rect(footer),sr=rect(shelf);
    const found=new Set();
    // Observe the actual topmost hit target at the shelf's x-range below
    // its reserved row: unscrollable overflowing tabs must never cover it.
    for(let y=Math.ceil(sr.bottom+2);y<Math.min(dr.bottom,innerHeight)-1;y+=3)
      for(let x=Math.ceil(rr.left+3);x<rr.right-2;x+=7){
       const cat=document.elementFromPoint(x,y)?.closest('.store-category');if(cat)found.add(cat.dataset.category);
      }
    const style=getComputedStyle(rail),bar=getComputedStyle(shelf);
    return {lang:app.lang,viewport:[innerWidth,innerHeight],dialog:dr,rail:rr,shelf:sr,detail:rect(detail),footer:fr,
      overflow:style.overflowY,overflowX:style.overflowX,scrollTop:rail.scrollTop,maxScroll:rail.scrollHeight-rail.clientHeight,
      shelfDisplay:bar.display,free:d.dataset.free,hitOutside:[...found],
      gridCategory:d.querySelector('.store-products').dataset.category,
      cats:cats.map(b=>{const range=document.createRange();range.selectNodeContents(b);const r=rect(b);return {id:b.dataset.category,text:b.textContent.trim(),box:r,label:[...range.getClientRects()].map(q=>({left:q.left,right:q.right,top:q.top,bottom:q.bottom})),selected:b.getAttribute('aria-current')};})};
  });
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const openShop=async()=>{await tap('.game-wallet');await page.locator('.game-dialog.game-store[open]:not([data-outlet])').waitFor({timeout:60000});};
  const closeShop=async()=>{await tap('.game-dialog.game-store[open] .game-close');await wait(()=>!document.querySelector('.game-dialog[open]'));};
  // Genuine trusted phone touch event coordinates. Do not rely on Playwright
  // auto-scrolling an unreachable tab when checking the player-facing rail.
  const touchTab=async id=>{
    const g=await geometry(),b=g.cats.find(c=>c.id===id).box,x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
    assert(within(b,g.rail),JSON.stringify({id,g,error:'tab not reachable inside rail'}));
    assert(await page.evaluate(({id,x,y})=>document.elementFromPoint(x,y)?.closest('.store-category')?.dataset.category===id,{id,x,y}),JSON.stringify({id,g,error:'tab center masked'}));
    await page.touchscreen.tap(x,y);
    await wait(id=>document.querySelector('.game-dialog[open] .store-products')?.dataset.category===id,id);
    const post=await geometry();assert.equal(post.cats.find(c=>c.id===id).selected,'true');
  };
  const swipe=async direction=>{
    const g=await geometry(),r=g.rail,x=(r.left+r.right)/2,from=direction==='down'?r.bottom-12:r.top+12,to=direction==='down'?r.top+12:r.bottom-12;
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:from}]});
    for(let i=1;i<=9;i++){await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:from+(to-from)*i/9}]});await page.waitForTimeout(35);}
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForTimeout(350);
  };
  let provenBaseline=0,ordinaryBaseline=0,checked=0,nativeScrolling=0;
  for(const lang of ['en','he','ru'])for(const viewport of cases){
    await page.setViewportSize(portrait);
    // Real locale setter; no translations copied into the page.
    await page.evaluate(lang=>app.setLanguage(lang),lang);
    await openShop();
    await page.setViewportSize(viewport);await settle();
    const g=await geometry();assert.deepEqual(g.cats.map(c=>c.id),ids);assert.deepEqual(g.cats.map(c=>c.text),expected[lang]);assert.equal(g.lang,lang);assert.equal(g.gridCategory,'gloves');
    const landscape=viewport.width>=600&&viewport.height<=600;
    const spill=g.cats.filter(c=>c.box.bottom>g.rail.bottom+1);
    const footerCollisions=spill.filter(c=>area(c.box,g.detail)>1||area(c.box,g.footer)>1);
    console.log(mode,viewport.width+'x'+viewport.height,lang,'rail',g.rail.height,'scroll',g.maxScroll,'spill',spill.map(c=>c.id),'footer/detail overlap',footerCollisions.map(c=>c.id),'hitOutside',g.hitOutside,'overflow='+g.overflow);
    if(mode==='baseline'){
      if(landscape&&g.overflow==='visible'&&spill.length&&footerCollisions.length){
        provenBaseline++;if(viewport.width===640&&viewport.height===320)ordinaryBaseline++;
      }
    }else if(landscape){
      assert.equal(g.overflow,'auto');
      assert.equal(g.overflowX,'hidden');
      assert(within(g.rail,g.shelf),JSON.stringify(g));
      assert.equal(g.hitOutside.length,0,JSON.stringify(g));
      // Start and end of the actual category list remain reachable after
      // rotation. A real pan, not a scripted scrollTop, reaches the end.
      await touchTab('gloves');
      let after=await geometry();
      if(after.maxScroll>1){
        for(let i=0;i<4&&!within(after.cats.at(-1).box,after.rail);i++){await swipe('down');after=await geometry();}
        assert(after.scrollTop>1,JSON.stringify({after,error:'no actual touch scrolling'}));
        nativeScrolling++;
      }
      await touchTab('combo');
      after=await geometry();
      assert.equal(after.gridCategory,'combo');
      assert.equal(after.hitOutside.length,0,JSON.stringify(after));
      if(after.scrollTop>1){for(let i=0;i<4&&!within(after.cats[0].box,after.rail);i++){await swipe('up');after=await geometry();}}
      await touchTab('gloves');
      // Real native close button remains usable in compact orientation.
      await closeShop();
    }else{
      assert.equal(g.overflow,'visible');
      assert(spill.length===0,JSON.stringify(g));
      await touchTab('combo');await touchTab('gloves');
    }
    if(mode==='baseline'||!landscape){await page.setViewportSize(portrait);await settle();await closeShop();}
    checked++;
  }
  if(mode==='baseline')assert(provenBaseline>0&&ordinaryBaseline>0,'No observed landscape overflow intersecting real detail/footer at 640x320; discard the lane if baseline does not reproduce.');
  else assert(nativeScrolling>0,'No real compact touch scroll exercised.');
  assert.deepEqual(errors,[]);
  console.log(mode,'checked',checked,'baseline collisions',provenBaseline,'640x320',ordinaryBaseline,'native scrolling',nativeScrolling);
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
