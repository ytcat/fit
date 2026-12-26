'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const filename=path.resolve(root,'.'+rel);
  if(filename!==root&&!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable RenderLook QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try{
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:data.get(store.key)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:120000}),tap=s=>p.locator(s).tap({timeout:120000});
  const home='.first-menu[open][data-menu-page=home]',drawer='#trainingDrawer[open]';
  await wait(()=>window.app?.engine?.renderer&&document.querySelector('.first-menu[open]'));
  await p.evaluate(()=>{
   const e=app.engine;e.qualityLock=3;e.qualityLevel=3;e.renderLook.handle.high(true);
   if(!e.renderLook.handle.env)throw Error('initial real high-tier environment unavailable');
   e.renderer.render=()=>{};e.renderer.compile=()=>{};
   window.__lookProbe={retired:[],touches:[],shared:null,handle:null};
   document.addEventListener('pointerdown',ev=>{const n=ev.target.closest('[data-entry=train],[data-equipment],[data-option=home]');if(n)__lookProbe.touches.push({label:n.dataset.entry||n.dataset.equipment||n.dataset.option,trusted:ev.isTrusted,pointer:ev.pointerType});},true);
  });
  const results=[];
  for(let cycle=0;cycle<3;cycle++){
   await tap(home+' [data-entry=train]');await tap(drawer+' [data-equipment=heavy]');
   await wait(()=>app.engine.targetMode==='heavy'&&app.engine.arena.mode==='heavy'&&!document.querySelector('#trainingDrawer[open]'));
   await p.evaluate(()=>{
    const e=app.engine,h=e.renderLook.handle,probe=__lookProbe;
    // Force regular high mode for this diagnostic rather than asserting the default
    // low device profile uses PMREM. Real browser creates the genuine environment.
    e.qualityLock=3;h.high(true);if(!h.isHigh||!h.env)throw Error('high-quality hall environment unavailable');
    if(probe.handle&&probe.handle!==h)throw Error('different RenderLook lifetime');probe.handle=h;
    for(let j=0;j<60;j++)h.tick();
    const target=e.arena.models.heavy,seam=target.getObjectByName('Fine stitched seams').material,geo=new Set();
    target.traverse(n=>{if(n.isMesh)geo.add(n.geometry);});
    if(!h.saved.has(seam))throw Error('actual Heavy seam not tracked by look');
    const rec={seam,geoCounts:new Map([...geo].map(g=>[g,0])),seamDisposals:0};
    for(const g of geo)g.addEventListener('dispose',()=>rec.geoCounts.set(g,rec.geoCounts.get(g)+1));
    seam.addEventListener('dispose',()=>rec.seamDisposals++);
    probe.retired.push(rec);
    if(!probe.shared){
     const shared=[e.arena.dark,e.arena.heavyLeather,e.arena.leather,e.arena.accent],map=e.arena.heavyLeather.bumpMap;
     probe.shared={counts:new Map(shared.map(m=>[m,0])),mapDisposals:0};
     for(const m of shared)m.addEventListener('dispose',()=>probe.shared.counts.set(m,probe.shared.counts.get(m)+1));
     map?.addEventListener('dispose',()=>probe.shared.mapDisposals++);
    }
   });
   await tap('.gm-fab');await tap('dialog.game-player-options[open] [data-option=home]');await p.locator(home).waitFor({timeout:120000});
   await wait(()=>app.engine.arena.mode==='none'&&!app.engine.arena.models.heavy);
   const r=await p.evaluate(()=>{
    const e=app.engine,h=__lookProbe.handle,rec=__lookProbe.retired.at(-1),shared=__lookProbe.shared;
    return {sameHandle:e.renderLook.handle===h,retiredTracked:__lookProbe.retired.filter(x=>h.saved.has(x.seam)).length,geometries:rec.geoCounts.size,geometryDisposals:[...rec.geoCounts.values()],seamDisposals:rec.seamDisposals,sharedDisposals:[...shared.counts.values()],mapDisposals:shared.mapDisposals,arena:e.arena.mode,heavy:!!e.arena.models.heavy,activity:ringfighterGame.activity,profile:ringfighterGame.store.current().id,session:e.career?.active?.id||null,wallet:ringfighterGame.store.wallet()};
   });
   assert(r.sameHandle);assert.equal(r.retiredTracked,baseline?cycle+1:0);
   assert.equal(r.geometries,19);assert(r.geometryDisposals.every(x=>x===1));assert.equal(r.seamDisposals,1);assert(r.sharedDisposals.every(x=>x===0));assert.equal(r.mapDisposals,0);assert.equal(r.arena,'none');assert.equal(r.heavy,false);assert.equal(r.activity,false);assert.equal(r.session,null);
   if(results.length){assert.equal(r.profile,results[0].profile);assert.deepEqual(r.wallet,results[0].wallet);}
   results.push(r);
  }
  const touches=await p.evaluate(()=>__lookProbe.touches);assert(touches.every(x=>x.trusted&&x.pointer==='touch'));assert.equal(touches.filter(x=>x.label==='heavy').length,3);assert.equal(touches.filter(x=>x.label==='home').length,3);
  assert.deepEqual(errors,[]);console.log('RENDER_LOOK_NATIVE_HOME',JSON.stringify({baseline,results,touches}));
 }finally{await b?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
