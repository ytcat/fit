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
  const original=path.resolve(root,'.'+rel),filename=original;
  if(original!==root&&!original.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable released footwork QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try{
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:data.get(store.key)});
  const tap=async s=>{console.log('TAP',s);await p.locator(s).tap({timeout:120000});};
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:180000,polling:100});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  await tap('.first-menu[open] [data-entry=fight]');
  await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
  await wait(()=>!document.querySelector('dialog.fight-dialog[open]')&&app.engine.arena?.fightView?.match&&fighterPad.shown);
  await p.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;window.qaView=v;
   if(!v.fastLab||m.playerActor!=='lion')throw Error('not the actual standalone manual bout');
   // Keep the mounted real view, real controls and solver. Stop wall-clock
   // advancement and GPU drawing so the native touch timing is deterministic.
   e.speed=0;e.renderer.render=()=>{};m.decide=()=>{};while(m.phase==='intro')m.advance(.05);
   window.qaTouch=[];for(const type of ['pointerdown','pointerup','pointercancel','click'])document.addEventListener(type,ev=>{const n=ev.target;const d=n.closest('#fighterPad .fp-dpad'),p=n.closest('#fighterPad [data-pad]'),u=n.closest('#burstControl');if(d||p||u)qaTouch.push({type,trusted:ev.isTrusted,control:d?'dpad':p?p.dataset.pad:'burst',pointerType:ev.pointerType||''});},true);
   window.qaTicks=n=>{for(let i=0;i<n;i++){m.advance(1/60);v.manualRingTravel(1/60);}};
   window.qaStart=lang=>{
    app.setLanguage(lang);m.fighters.lion.action=null;m.fighters.rabbit.action=null;m.playerQueue=[];v.cancelScreenWalk();
    v.coaches.lion.root.position.set(-.36,0,-.78);v.coaches.rabbit.root.position.set(.36,0,.78);
    v.controlTravel=null;v.manualRingTravel(0);window.qaHome=v.controlTravel.positions.lion.clone();
    window.qaThrew=m.totals.lion.thrown;window.qaHealth=[m.fighters.lion.condition,m.fighters.rabbit.condition];
    qaTouch.length=0;fighterPad.paint(true);
   };
   window.qaSnapshot=()=>({time:m.time,playing:e.isPlaying,phase:m.phase,same:e.arena.fightView===qaView,language:app.lang,attack:!!m.fighters.lion.action?.attack,burst:m.burstState('lion').status,queue:m.playerQueue.length,step:v.screenStep||0,walk:v.screenWalk||0,dist:v.controlTravel.positions.lion.distanceTo(qaHome),gap:v.controlTravel.positions.lion.distanceTo(v.controlTravel.positions.rabbit),thrown:m.totals.lion.thrown-qaThrew,health:[m.fighters.lion.condition,m.fighters.rabbit.condition],expectedHealth:qaHealth,touch:[...qaTouch]});
   window.qaDirection=()=>{
    const p=v.controlTravel.positions.lion,g=v.controlTravel.positions.rabbit.clone().sub(p);let best=null;
    for(const sign of [-1,1]){const axis=v.screenAxis(sign),a=g.dot(axis),sideSq=g.lengthSq()-a*a,room=a>0&&sideSq<1.3**2?Math.max(0,a-Math.sqrt(1.3**2-sideSq)):Infinity;
     const distance=Math.min(.31,room,v.travelCapacity(p,axis));if(!best||distance>best.distance)best={sign,distance};}
    return best;
   };
  });
  const nativeTap=async selector=>{
   const hit=await p.evaluate(s=>{const b=document.querySelector(s),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    return {x,y,hit:!!document.elementFromPoint(x,y)?.closest(s),enabled:!b.disabled&&!b.hidden};},selector);
   assert(hit.hit&&hit.enabled,`unreachable actual control ${selector}: ${JSON.stringify(hit)}`);await p.touchscreen.tap(hit.x,hit.y);
  };
  const directionTap=async()=>{
   const d=await p.evaluate(()=>qaDirection());assert(d.distance>.1,JSON.stringify(d));
   await nativeTap('#fighterPad .fp-arrow[data-dir="'+(d.sign<0?'left':'right')+'"]');return d;
  };
  for(const [kind,lang] of [['attack','en'],['burst','he']]){
   await p.evaluate(l=>qaStart(l),lang);
   if(kind==='attack')await nativeTap('#fighterPad [data-pad=jab]');
   else{await p.evaluate(()=>{const m=qaView.match;m.fighters.lion.burst.charge=1;burstControl.paint();});await nativeTap('#burstControl');await p.evaluate(()=>qaTicks(1));}
   const before=await p.evaluate(()=>qaSnapshot());assert(before.same&&before.playing&&before.phase==='round'&&before.attack);assert.equal(before.thrown,1);
   const d=await directionTap();
   const released=await p.evaluate(()=>{qaTicks(3);return qaSnapshot();});
   console.log('TRUSTED SIDE TAP DURING '+kind,JSON.stringify({d,released}));
   assert(released.attack&&released.dist<1e-8&&released.walk===0&&released.same);assert.equal(released.language,lang);
   assert(released.touch.some(x=>x.type==='pointerdown'&&x.trusted&&x.control==='dpad'&&x.pointerType==='touch'));
   assert(released.touch.some(x=>x.type==='pointerup'&&x.trusted&&x.control==='dpad'));
   assert.equal(released.step,baseline?d.sign:0);
   const after=await p.evaluate(()=>{qaTicks(300);return qaSnapshot();});
   console.log('AFTER ATTACK/BURST',JSON.stringify(after));
   assert(!after.attack&&after.same&&after.phase==='round'&&after.walk===0&&after.queue===0);
   assert.deepEqual(after.health,after.expectedHealth);assert(after.gap>=1.3-1e-8);
   assert.equal(after.thrown,kind==='attack'?1:6);assert.equal(after.dist>.1,baseline);
  }
  await p.evaluate(()=>qaStart('ru'));const d=await directionTap();
  const idle=await p.evaluate(()=>{qaTicks(60);return qaSnapshot();});console.log('TRUSTED IDLE SIDE TAP',JSON.stringify({d,idle}));
  assert(idle.same&&idle.playing&&idle.thrown===0&&idle.dist>.1&&idle.dist<=.311&&idle.walk===0&&idle.step===0);
  assert(idle.touch.some(x=>x.type==='pointerdown'&&x.trusted&&x.control==='dpad'));
  assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED actual manual Fight touch queues an unexpected step until attack/Burst ends':'PASS actual touch during attack/Burst no later movement; idle touch still one step; same bout, health, EN/HE/RU');
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
