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
  const original=path.resolve(root,'.'+rel),filename=rel==='/boxing-input.js'&&process.env.INPUT_PATH?process.env.INPUT_PATH:original;
  if(original!==root&&!original.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable speed combo QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try{
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:data.get(store.key)});
  const tap=async s=>{console.log('TAP',s);await p.locator(s).tap({timeout:120000});};
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:180000,polling:100});
  const chip='#fighterPad .fp-chip[data-input-move="combo_speed_alternate"]',triple='#fighterPad [data-pad="uppercut"]',straight='#fighterPad [data-pad="straight"]';
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  await tap('.first-menu[open] [data-entry=train]');
  await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));
  await tap('#trainingDrawer[open] [data-equipment="speed"]');
  await wait(()=>app.engine.targetMode==='speed'&&app.engine.arena.mode==='speed'&&!document.querySelector('#trainingDrawer[open]'));
  if(!await p.evaluate(()=>app.engine.player.enabled))await tap('.gm-tool-auto');
  await wait(()=>app.engine.player.enabled&&fighterPad.shown&&!!document.querySelector('#fighterPad .fp-chip[data-input-move="combo_speed_alternate"]'));
  await p.evaluate(()=>{
   const e=app.engine;window.qaRenderer=e.renderer.render;e.renderer.render=()=>{};
   window.qaInputs=[];for(const type of ['pointerdown','click'])document.addEventListener(type,ev=>{const button=ev.target.closest('#fighterPad button');if(button)qaInputs.push({type,trusted:ev.isTrusted,move:button.dataset.inputMove||button.dataset.pad||null});},true);
  });
  const center=sel=>p.evaluate(s=>{const el=document.querySelector(s),r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,hit:!!document.elementFromPoint(x,y)?.closest(s),enabled:!el.disabled&&!el.hidden,label:el.textContent};},sel);
  const snap=()=>p.evaluate(()=>{const q=app.engine.player;return {current:q.current?{id:q.current.id,input:q.current.input,combo:q.current.combo?.id??null}:null,queue:q.queue.map(c=>c.input),sequence:q.sequence()?{...q.sequence()}:null,log:fighterPad.log.slice(-3),touch:qaInputs.slice(-6)};});
  const c=await center(chip),t=await center(triple);assert(c.hit&&c.enabled&&t.hit&&t.enabled);console.log('REAL SPEED CONTROLS',JSON.stringify({c,t}));
  // Raw trusted touchscreen coordinates eliminate locator actionability delay
  // between rapid taps; no model state injected or animation clock changed.
  await p.touchscreen.tap(c.x,c.y);
  const before=await snap();console.log('ACTUAL COMBO ACCEPTED',JSON.stringify(before));
  assert(before.sequence?.id==='combo_speed_alternate'&&before.current&&before.queue.length>0);
  assert(before.touch.some(x=>x.trusted&&x.move==='combo_speed_alternate'&&x.type==='click'));
  await p.touchscreen.tap(t.x,t.y);
  const after=await snap();console.log('ACTUAL TRIPLE REFUSED',JSON.stringify(after));
  assert(after.touch.some(x=>x.trusted&&x.move==='uppercut'&&x.type==='pointerdown'));
  assert(after.log.some(x=>x.control==='uppercut'&&/^triple_/.test(x.id)&&x.ok===false),'Triple must actually be refused during running combo');
  if(baseline){
   assert.equal(after.sequence,null);assert.equal(after.queue.length,0);console.log('REPRODUCED refused Triple silently truncates combo');
  }else{
   assert.equal(after.sequence?.id,'combo_speed_alternate');assert(after.current?.combo==='combo_speed_alternate'&&after.queue.length>0);
   // Controlled real remaining arena updates execute the accepted sequence.
   // No synthetic events/counts. Browser RAF cannot interleave this synchronous call.
   const remaining=await p.evaluate(()=>{
    const e=app.engine,q=e.player,actions=[];let last=null;
    for(let i=0;i<240&&(q.current||q.queue.length);i++){
     if(q.current?.id&&q.current.id!==last){last=q.current.id;actions.push(q.current.input);}
     e.animTime+=.01;e.arena.update(e.animTime,e.technique,e.currentAnim);
    }
    return {actions,current:q.current?.input??null,queue:q.queue.length,sequence:q.sequence()};
   });console.log('ACTUAL REMAINING COMBO',JSON.stringify(remaining));
   assert(remaining.actions.length>=2);assert.equal(remaining.current,null);assert.equal(remaining.queue,0);assert.equal(remaining.sequence,null);
   const c2=await center(chip),s=await center(straight);assert(c2.hit&&c2.enabled&&s.hit&&s.enabled);
   await p.touchscreen.tap(c2.x,c2.y);const again=await snap();assert(again.sequence?.id==='combo_speed_alternate');
   await p.touchscreen.tap(s.x,s.y);const override=await snap();console.log('ACTUAL ACCEPTED MANUAL OVERRIDE',JSON.stringify(override));
   assert(override.log.some(x=>x.control==='straight'&&/^tap_/.test(x.id)&&x.ok===true));assert.equal(override.sequence,null);
   console.log('PASS refused Triple retains real combo; accepted single still overrides');
  }
  assert.deepEqual(errors,[]);
  if(process.env.SCREENSHOT){await p.evaluate(()=>{app.engine.renderer.render=qaRenderer;app.engine.lastRenderStamp=null;});await p.screenshot({path:process.env.SCREENSHOT});}
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
