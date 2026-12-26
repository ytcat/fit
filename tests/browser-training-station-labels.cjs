'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const player=store.create('Station Layout Boxer',false,'lion');store.select(player.id);
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const views=[[280,568],[320,568],[360,640],[393,852],[568,320],[667,375],[852,393]],langs=['en','he','ru'];
  let reproduced=0,checks=0,touches=0;
  for(const lang of langs){
   const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.addInitScript(({key,value,lang})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,value);localStorage.setItem('shadowbox-language',lang);},{key:store.key,value:store.export(),lang});
    await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
    const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
    await page.waitForFunction(({v,lang})=>APP_VERSION.number===v&&window.TrainingArena&&window.app?.engine?.renderer&&app.lang===lang,{v:version,lang},{timeout:120000});
    // Skip only software GPU drawing/compilation. DOM, native touches, actual
    // equipment selection, state, render loop and application CSS remain live.
    await page.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};window.__stationClicks=[];document.addEventListener('click',ev=>{const b=ev.target.closest?.('#trainingDrawer[open] #menu-practice button[data-equipment]');if(b)window.__stationClicks.push({mode:b.dataset.equipment,trusted:ev.isTrusted});},true);});
    const drawer='#trainingDrawer[open]',tap=s=>page.locator(s).tap({timeout:120000});
    const open=async()=>{await page.locator(drawer).waitFor({timeout:120000});await tap(drawer+' [data-menu-tab=practice]');};
    await tap('.first-menu[open][data-menu-page=home] [data-entry=train]');await open();
    const state=()=>page.evaluate(()=>({profile:ringfighterGame.store.current()?.id,wallet:ringfighterGame.store.wallet().coins,target:app.engine.targetMode,active:app.engine.career.active?.id||null}));
    const initial=await state();assert.equal(initial.profile,player.id);assert.equal(initial.active,null);
    for(const [w,h] of views){
     await page.setViewportSize({width:w,height:h});
     await page.waitForFunction(()=>document.querySelector('#trainingDrawer[open] #menu-practice')?.clientHeight>0,null,{timeout:120000});
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const result=await page.evaluate(()=>{
      const buttons=[...document.querySelectorAll('#trainingDrawer[open] #menu-practice button[data-equipment]')];
      const box=r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height});
      const intersection=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
      return buttons.map(b=>{
       const rect=box(b.getBoundingClientRect()),icon=box(b.querySelector('svg').getBoundingClientRect()),label=b.querySelector('span'),range=document.createRange();
       range.selectNodeContents(label);
       const glyphs=[...range.getClientRects()].map(box).filter(r=>r.width>0&&r.height>0);
       const out=Math.max(0,...glyphs.flatMap(g=>[rect.left-g.left,g.right-rect.right,rect.top-g.top,g.bottom-rect.bottom]));
       const iconOverlap=Math.max(0,...glyphs.map(g=>intersection(g,icon)));
       const neighborOverlap=Math.max(0,...glyphs.flatMap(g=>buttons.filter(other=>other!==b).map(other=>intersection(g,box(other.getBoundingClientRect())))));
       return {mode:b.dataset.equipment,label:label.textContent,rect,icon,glyphs,out,iconOverlap,neighborOverlap,bad:out>1||iconOverlap>2||neighborOverlap>2};
      });
     });
     assert.equal(result.length,7,'all existing stations must remain present');
     assert(result.every(r=>r.rect.width>1&&r.rect.height>1&&r.glyphs.length&&r.label),'actual rendered controls and localized glyphs required');
     const bad=result.filter(r=>r.bad);checks++;if(bad.length)reproduced++;
     console.log('EQUIPMENT_LAYOUT '+(baseline?'baseline':'candidate')+' '+lang+' '+w+'x'+h+' '+JSON.stringify({bad:bad.map(({mode,label,out,iconOverlap,neighborOverlap})=>({mode,label,out,iconOverlap,neighborOverlap})),all:result.map(({mode,rect,label})=>({mode,label,w:rect.width,h:rect.height}))}));
     if(!baseline){
      assert.deepEqual(bad,[],'station glyph must not protrude or overlap an icon/other control');
      if(w<=360)assert(result.every(r=>r.rect.height>=44),'compact station targets must retain 44px height');
      const before=await state(),mode=before.target==='heavy'?'none':'heavy';
      const b=page.locator(drawer+' #menu-practice [data-equipment='+mode+']');
      await b.scrollIntoViewIfNeeded();
      const point=await b.evaluate(el=>{const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,p=document.elementFromPoint(x,y);return {x,y,hit:!!p&&el.contains(p)};});
      assert(point.hit,'actual station control center must be touch-reachable');
      await page.touchscreen.tap(point.x,point.y);
      await page.waitForFunction(mode=>app.engine.targetMode===mode&&!document.querySelector('#trainingDrawer[open]'),mode,{timeout:120000});
      const after=await state();assert.equal(after.target,mode);assert.equal(after.profile,initial.profile);assert.equal(after.wallet,initial.wallet);assert.equal(after.active,null);
      const click=await page.evaluate(()=>window.__stationClicks.at(-1));assert.deepEqual(click,{mode,trusted:true});touches++;
      // Reopen the actual in-session station drawer, not a fixture.
      await tap('.gm-tool-station');await open();
     }
    }
    await tap(drawer+' .ringside-done');
    assert.deepEqual(errors,[]);
   }finally{await page.close().catch(()=>{});}
  }
  assert.equal(checks,21);
  if(baseline){assert(reproduced>0,'baseline must demonstrate actual station glyph overflow/overlap before accepting the fix');console.log('REPRODUCED native training drawer equipment glyph spill in '+reproduced+'/21 cases');}
  else{assert.equal(reproduced,0);assert.equal(touches,21);console.log('PASS 21 native station layout cases and trusted taps, unchanged profile/coins/timer');}
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections?.();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
