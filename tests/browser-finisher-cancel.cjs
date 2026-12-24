'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline',width=+(process.argv[4]||393),height=+(process.argv[5]||852);
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const original=path.resolve(root,'.'+rel),filename=rel==='/modes-menu.js'&&process.env.MODES_PATH?process.env.MODES_PATH:rel==='/finisher-ui.js'&&process.env.FINISHER_PATH?process.env.FINISHER_PATH:original;
  if(original!==root&&!original.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable finisher Cancel touch QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try {
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:data.get(store.key)});
  const tap=async s=>{console.log('TAP',s);await p.locator(s).tap({timeout:120000});};
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:180000,polling:100});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  console.log('NAVIGATED');await tap('.first-menu[open] [data-entry=fight]');
  await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
  await wait(()=>!document.querySelector('dialog.fight-dialog[open]')&&app.engine.arena?.fightView?.match);
  console.log('REAL FIGHT LOADED');
  await p.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;
   while(m.phase==='intro')m.advance(.05);
   window.qaView=v;window.qaRenderer=e.renderer.render;e.renderer.render=()=>{};
   m.decide=()=>{};m.fighters.rabbit.condition=20;fighterPad.paint(true);
   window.qaFirstShown=null;const panel=document.querySelector('.sp-challenge');
   const first=new MutationObserver(()=>{
    const c=panel.querySelector('.sp-challenge-cancel'),a=document.querySelector('.gm-tool-auto');
    if(window.qaFirstShown||panel.hidden||panel.dataset.presentation!=='challenge'||c.hidden)return;
    const r=c.getBoundingClientRect(),ar=a.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    window.qaFirstShown={cancel:r.toJSON(),auto:ar.toJSON(),hitCancel:!!hit?.closest('.sp-challenge-cancel'),hitAuto:!!hit?.closest('.gm-tool-auto')};
    first.disconnect();
   });first.observe(panel,{attributes:true,childList:true,subtree:true});
   window.qaTouch=[];for(const type of ['pointerdown','click'])document.addEventListener(type,ev=>qaTouch.push({type,trusted:ev.isTrusted,cancel:!!ev.target.closest('.sp-challenge-cancel'),auto:!!ev.target.closest('.gm-tool-auto'),tag:ev.target.tagName,cls:ev.target.className?.baseVal??ev.target.className}),true);
  });
  await wait(()=>app.engine.arena.fightView.match.finisherState('lion').status==='ready'&&!fighterPad.finisherButton.hidden);
  await tap('#fighterPad .fp-finisher');
  await wait(()=>app.engine.arena.fightView.match.finisherChallenge&&document.querySelector('.sp-challenge[data-presentation=challenge]:not([hidden]) .sp-challenge-cancel:not([hidden])'));
  // Allow the normal measured HUD placement interval (300 ms) to settle.
  // Do not call GameModes.place manually, which could mask a first-layout bug.
  await wait(()=>!!qaFirstShown);const firstShown=await p.evaluate(()=>qaFirstShown);console.log('FIRST VISIBLE CHALLENGE',JSON.stringify(firstShown));if(process.env.EXPECT_IMMEDIATE==='1')assert(firstShown.hitCancel&&!firstShown.hitAuto);
  await p.waitForTimeout(350);
  const geometry=await p.evaluate(()=>{
   const cancel=document.querySelector('.sp-challenge-cancel'),auto=document.querySelector('.gm-tool-auto'),r=cancel.getBoundingClientRect(),a=auto.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,ax=a.left+a.width/2,ay=a.top+a.height/2,hit=document.elementFromPoint(x,y),autoHit=document.elementFromPoint(ax,ay);
   return {viewport:{width:innerWidth,height:innerHeight},cancel:r.toJSON(),auto:a.toJSON(),x,y,ax,ay,hitCancel:!!hit?.closest('.sp-challenge-cancel'),hitAuto:!!hit?.closest('.gm-tool-auto'),autoReachable:!!autoHit?.closest('.gm-tool-auto'),overlap:r.left<a.right&&r.right>a.left&&r.top<a.bottom&&r.bottom>a.top,enabled:app.engine.player.enabled,challenge:!!app.engine.arena.fightView.match.finisherChallenge};
  });console.log('CANCEL GEOMETRY/HIT TEST',JSON.stringify(geometry));
  assert(geometry.challenge&&geometry.enabled);
  if(process.env.BEFORE_SCREENSHOT){await p.evaluate(()=>{app.engine.renderer.render=qaRenderer;app.engine.lastRenderStamp=null;});await p.screenshot({path:process.env.BEFORE_SCREENSHOT});await p.evaluate(()=>app.engine.renderer.render=()=>{});}
  // Coordinate touch deliberately avoids Playwright actionability's automatic
  // interception guard; actual browser target is logged from trusted events.
  await p.touchscreen.tap(geometry.x,geometry.y);
  const after=await p.evaluate(()=>{const e=app.engine,m=e.arena.fightView.match;return {same:e.arena.fightView===qaView,enabled:e.player.enabled,challenge:!!m.finisherChallenge,feedback:m.finisherChallengeFeedback?.status??null,events:m.events.filter(x=>x.type==='finisher-challenge-fail').map(x=>x.status),touch:qaTouch.slice(-4)};});
  console.log('TRUSTED CANCEL CENTER TOUCH',JSON.stringify(after));assert(after.same);
  const target=after.touch.findLast(x=>x.type==='pointerdown');assert(target?.trusted);
  if(baseline){
   assert(geometry.overlap&&geometry.hitAuto&&!geometry.hitCancel,'if center is reachable baseline does not prove interception');
   assert(target.auto&&!target.cancel,'real touch must hit Auto rather than Cancel');
   assert(!after.enabled,'Auto toggled by unintended Cancel tap');
   console.log('REPRODUCED Auto intercepts Cancel center and changes player control');
  }else{
   assert(!geometry.overlap&&geometry.hitCancel&&geometry.autoReachable);
   assert(target.cancel&&!target.auto);assert(after.enabled);assert(!after.challenge);assert.equal(after.feedback,'cancelled');
   assert(after.events.includes('cancelled'));
   console.log('PASS Cancel center is an actual legal touch, challenge cancelled; Auto unchanged and independently reachable');
  }
  assert.deepEqual(errors,[]);
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
