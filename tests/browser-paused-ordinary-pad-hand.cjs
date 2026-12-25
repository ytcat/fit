'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline',control=process.argv[4]||'hook';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const original=path.resolve(root,'.'+rel),filename=rel==='/fighter-pad.js'&&process.env.PAD_PATH?process.env.PAD_PATH:original;
  if(original!==root&&!original.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable ordinary pause-hand QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try {
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:data.get(store.key)});
  const tap=async s=>{console.log('TAP',s);await p.locator(s).tap({timeout:120000});};
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:180000,polling:100});
  const pause=async()=>{await p.evaluate(()=>{document.activeElement?.blur();document.body.focus?.();});await p.keyboard.press('Space');await wait(()=>!app.engine.isPlaying);};
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  console.log('NAVIGATED');await tap('.first-menu[open] [data-entry=fight]');
  await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
  await wait(()=>!document.querySelector('dialog.fight-dialog[open]')&&app.engine.arena?.fightView?.match);
  console.log('REAL FIGHT LOADED');
  await p.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;
   while(m.phase==='intro')m.advance(.05);
   window.qaView=v;window.qaRenderer=e.renderer.render;e.renderer.render=()=>{};m.decide=()=>{};
   fighterPad.paint(true);
   window.qaTouch=[];for(const type of ['pointerdown','click'])document.addEventListener(type,ev=>{const b=ev.target.closest('#fighterPad button');if(b)qaTouch.push({type,trusted:ev.isTrusted,control:b.dataset.pad||null,t:performance.now()});},true);
  });
  assert(['hook','uppercut'].includes(control));const sel='#fighterPad [data-pad="'+control+'"]';
  const snap=()=>p.evaluate(s=>{
   const e=app.engine,m=e.arena.fightView.match,button=document.querySelector(s),a=m.fighters.lion.action;
   return {playing:e.isPlaying,hand:fighterPad.hands.last,action:a?.attack?a.input??a.move:null,thrown:m.totals.lion.thrown,queue:m.playerQueue.map(x=>x.input??x.move),health:{lion:m.fighters.lion.condition,rabbit:m.fighters.rabbit.condition},next:button.dataset.next,flash:button.dataset.flash??'',same:e.arena.fightView===qaView,log:fighterPad.log.slice(-4),touch:qaTouch.slice(-6)};
  },sel);
  await wait(()=>app.engine.arena.fightView.match.phase==='round'&&fighterPad.shown);
  await pause();
  const initial=await snap();assert(!initial.playing&&initial.same&&initial.hand===null&&initial.thrown===0);
  const center=await p.evaluate(s=>{const b=document.querySelector(s),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,hit:!!document.elementFromPoint(x,y)?.closest(s),enabled:!b.disabled&&!b.hidden};},sel);
  assert(center.hit&&center.enabled);console.log('PAUSED ORDINARY CONTROL HIT TEST',JSON.stringify({control,initial,center}));
  await p.touchscreen.tap(center.x,center.y);
  const first=await snap();console.log('TRUSTED FIRST RESUME TOUCH',JSON.stringify(first));
  assert(first.playing&&first.same);assert.equal(first.action,null);assert.equal(first.thrown,0);assert.equal(first.queue.length,0);assert.deepEqual(first.health,initial.health);
  assert(first.touch.some(x=>x.trusted&&x.type==='pointerdown'&&x.control===control));
  if(baseline){assert.equal(first.hand,'lead');assert.equal(first.next,'rear');}
  else{assert.equal(first.hand,null);assert.equal(first.next,'lead');assert.equal(first.log.length,initial.log.length);assert(!first.flash);}
  await p.touchscreen.tap(center.x,center.y);
  const second=await snap();console.log('TRUSTED SECOND ACTUAL PUNCH TOUCH',JSON.stringify(second));assert(second.same);assert.equal(second.playing,true);
  const touches=second.touch.filter(x=>x.trusted&&x.type==='pointerdown'&&x.control===control);
  assert(touches.length>=2);assert(touches.at(-1).t-touches.at(-2).t<800,'actual taps must occur within hand reset window');
  assert.equal(second.action,baseline?'rear_'+control:control);assert.equal(second.thrown,1);assert.equal(second.hand,baseline?'rear':'lead');assert.deepEqual(second.health,initial.health);
  console.log(baseline?'REPRODUCED first resume touch consumes hand and second actual punch uses wrong hand':'PASS first resume-only touch does not consume hand, second genuine attack uses lead');
  assert.deepEqual(errors,[]);
  if(process.env.SCREENSHOT){await p.evaluate(()=>{app.engine.renderer.render=qaRenderer;app.engine.lastRenderStamp=null;});await p.screenshot({path:process.env.SCREENSHOT});}
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
