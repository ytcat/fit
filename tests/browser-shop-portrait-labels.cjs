'use strict';
/* Native touch A/B for compact portrait Shop category lettering. The real
 * standalone Shop constructs its categories, preview and item details. Only
 * raster drawing is suppressed once real Training is loaded.
 * node tests/browser-shop-portrait-labels.cjs <repo-root> baseline|candidate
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
const cases=[
 {width:280,height:568,short:true,free:true},{width:320,height:568,short:true,free:true},
 {width:375,height:667,short:true,free:true},{width:393,height:700,short:true,free:true},
 {width:320,height:568,short:true,free:false},{...portrait,short:false,free:true}
];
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
  const originalChannel=await page.evaluate(()=>APP_VERSION.channel);
  assert.equal(originalChannel,'dev');
  const geometry=()=>page.evaluate(()=>{
    const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
    const d=document.querySelector('.game-dialog.game-store[open]:not([data-outlet])'),rail=d.querySelector('.store-categories'),products=d.querySelector('.store-products'),detail=d.querySelector('.store-detail'),footer=d.querySelector(':scope>.game-primary');
    const cats=[...rail.querySelectorAll('.store-category')];
    const hits=(r,id)=>[r.left+Math.min(1.5,r.width/2),r.right-Math.min(1.5,r.width/2)].map(x=>{
      const y=(r.top+r.bottom)/2;
      return document.elementFromPoint(x,y)?.closest('.store-category')?.dataset.category===id;
    });
    return {lang:app.lang,viewport:[innerWidth,innerHeight],dialog:rect(d),free:d.dataset.free,rail:rect(rail),products:rect(products),detail:rect(detail),footer:rect(footer),display:getComputedStyle(rail).display,
      gridCategory:products.dataset.category,horizontal:d.scrollWidth-d.clientWidth,
      cats:cats.map(b=>{const range=document.createRange();range.selectNodeContents(b);const box=rect(b);
        const glyphs=[...range.getClientRects()].filter(q=>q.width>0&&q.height>0).map(q=>({left:q.left,right:q.right,top:q.top,bottom:q.bottom,width:q.width,height:q.height}));
        const spill=Math.max(0,...glyphs.map(q=>Math.max(box.left-q.left,q.right-box.right,box.top-q.top,q.bottom-box.bottom)));
        return {id:b.dataset.category,text:b.textContent.trim(),selected:b.getAttribute('aria-current'),box,glyphs,spill,hits:glyphs.flatMap(q=>hits(q,b.dataset.category)),font:getComputedStyle(b).font};
      })};
  });
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const openShop=async()=>{await tap('.game-wallet');await page.locator('.game-dialog.game-store[open]:not([data-outlet])').waitFor({timeout:60000});};
  const closeShop=async()=>{await tap('.game-dialog.game-store[open] .game-close');await wait(()=>!document.querySelector('.game-dialog[open]'));};
  function validate(g,c){
    assert.deepEqual(g.cats.map(x=>x.text),expected[g.lang]);assert.deepEqual(g.cats.map(x=>x.id),ids);
    assert(g.products.width>0&&g.products.height>0,'repair must not erase product area');
    assert(area(g.rail,g.products)<1&&area(g.rail,g.detail)<1&&area(g.rail,g.footer)<1,'category rail must not cover inventory/detail/footer');
    assert(within(g.rail,g.dialog)&&within(g.footer,g.dialog),'rail/footer outside dialog');
    for(const b of g.cats){
      assert(b.glyphs.length>0&&within(b.box,g.rail),'category unreachable '+JSON.stringify(b));
      assert(b.spill<=1&&b.hits.every(Boolean),'text spills or its edges select the wrong tab '+JSON.stringify(b));
    }
    if(c.short){
      assert.equal(g.display,'grid');
      // Buttons have a deliberate global :active translateY(1px). Exact
      // rounded tops incorrectly inferred a third row during the tap. Use
      // actual three-column/two-row geometry while still enforcing every
      // glyph bound and hit above, including in the pressed state.
      const rows=[g.cats.slice(0,3).map(x=>x.box),g.cats.slice(3).map(x=>x.box)];
      for(const row of rows){
        assert(Math.max(...row.map(x=>x.top))-Math.min(...row.map(x=>x.top))<=1.1,'misaligned grid row '+JSON.stringify(row));
        assert(row.every((b,i)=>i===0||b.left>=row[i-1].right-0.01),'category columns overlap '+JSON.stringify(row));
      }
      assert(Math.max(...rows[0].map(x=>x.bottom))<Math.min(...rows[1].map(x=>x.top)), 'category rows overlap '+JSON.stringify(rows));
    }
    else {assert.equal(g.display,'flex');assert(g.cats.every((x,i)=>i===0||x.box.top>=g.cats[i-1].box.bottom-.01),'vertical category rows overlap');}
  }
  let baselineCollisions=0,checks=0,actualTaps=0;
  for(const lang of ['en','he','ru'])for(const c of cases){
    await page.setViewportSize(portrait);
    // Exercise both real release modes without purchasing; this only selects
    // the existing source's free-build or ordinary layout predicate.
    await page.evaluate(({lang,free,originalChannel})=>{
      window.APP_VERSION=Object.freeze({...APP_VERSION,channel:free?originalChannel:'release'}); app.setLanguage(lang);
    },{lang,free:c.free,originalChannel});
    await openShop();
    await page.setViewportSize({width:c.width,height:c.height});await settle();
    const before=await page.evaluate(()=>ringfighterGame.store.export());
    const g=await geometry();assert.equal(g.lang,lang);assert.equal(g.free==='true',c.free);
    assert.deepEqual(g.cats.map(x=>x.id),ids);assert.deepEqual(g.cats.map(x=>x.text),expected[lang]);assert.equal(g.gridCategory,'gloves');
    const bad=g.cats.filter(b=>b.spill>2&&b.hits.some(h=>!h));
    if(c.short)baselineCollisions+=bad.length;
    console.log('SHOP_PORTRAIT',mode,JSON.stringify({lang,view:[c.width,c.height],free:c.free,rail:g.rail,products:g.products,display:g.display,bad:bad.map(b=>({id:b.id,spill:b.spill,font:b.font,text:b.text,box:b.box,glyphs:b.glyphs,hits:b.hits}))}));
    if(mode==='candidate')validate(g,c);
    if(process.env.GOTR_CAPTURE_DIR&&lang==='ru'&&c.width===280&&c.free){fs.mkdirSync(process.env.GOTR_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.GOTR_CAPTURE_DIR,mode+'-shop-portrait-ru-280.png')});}
    if(mode==='candidate'){
      for(const id of ids){
        const pre=await geometry(),b=pre.cats.find(x=>x.id===id).box;
        const x=(b.left+b.right)/2,y=(b.top+b.bottom)/2;
        assert(await page.evaluate(({id,x,y})=>document.elementFromPoint(x,y)?.closest('.store-category')?.dataset.category===id,{id,x,y}));
        await page.touchscreen.tap(x,y);
        await wait(id=>document.querySelector('.game-dialog[open] .store-products')?.dataset.category===id,id);
        await settle();const post=await geometry();assert.equal(post.cats.find(x=>x.id===id).selected,'true');validate(post,c);actualTaps++;
      }
      assert.equal(await page.evaluate(()=>ringfighterGame.store.export()),before,'category browsing must not change save');
      await closeShop();
    }else{await page.setViewportSize(portrait);await settle();await closeShop();}
    checks++;
  }
  if(mode==='baseline')assert(baselineCollisions>0,'No meaningful localized label painted outside its actual tab and mapped to a different hit target; do not ship hypothesis.');
  else assert.equal(actualTaps,checks*6);
  assert.deepEqual(errors,[]);
  console.log('SHOP_PORTRAIT_RESULT',JSON.stringify({mode,checks,baselineCollisions,actualTaps}));
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
