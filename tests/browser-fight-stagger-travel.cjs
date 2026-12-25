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
 await store.withWrite(()=>store.create('Disposable stagger travel QA',false,'lion'));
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
   // Retain the actual mounted Fight, controls, model and travel solver.
   // Stop wall-clock advancement and GPU drawing; deterministic model contacts
   // exercise the actual earned stagger, not an injected dazedUntil value.
   e.speed=0;e.renderer.render=()=>{};m.decide=()=>{};while(m.phase==='intro')m.advance(.05);
   window.qaTouch=[];for(const type of ['pointerdown','pointerup','pointercancel','click'])document.addEventListener(type,ev=>{const n=ev.target;const d=n.closest('#fighterPad .fp-dpad'),p=n.closest('#fighterPad [data-pad]');if(d||p)qaTouch.push({type,trusted:ev.isTrusted,control:d?'dpad':p.dataset.pad,pointerType:ev.pointerType||''});},true);
   window.qaTicks=n=>{for(let i=0;i<n;i++){m.advance(1/60);v.manualRingTravel(1/60);}};
   window.qaStart=(lang,wide=false)=>{
    app.setLanguage(lang);for(const actor of ['lion','rabbit']){const f=m.fighters[actor];m.stopBurst(actor);f.action=null;f.condition=100;f.stun=0;f.pendingDown=false;f.dazedUntil=0;}m.playerQueue=[];v.cancelScreenWalk();
    v.coaches.lion.root.position.set(wide?-.60:-.36,0,wide?-.90:-.78);v.coaches.rabbit.root.position.set(wide?.60:.36,0,wide?.90:.78);
    v.controlTravel=null;v.manualRingTravel(0);qaTouch.length=0;fighterPad.paint(true);
   };
   window.qaStagger=victim=>{
    const attacker=victim==='lion'?'rabbit':'lion',f=m.fighters[attacker],events=m.events.filter(e=>e.type==='burst-stagger').length;
    f.action=null;f.burst.charge=1;if(!m.requestBurst(attacker))throw Error('burst refused');
    for(let i=0;i<3;i++){
     f.action=null;if(!m.burstStep(attacker))throw Error('burst move refused');
     const a=f.action;if(!a?.attack||!a.burst)throw Error('not an actual burst punch');
     const contact=m.contact({actor:attacker,action:a.id,part:'head',speed:1});if(!contact?.legal||contact.blocked)throw Error('actual scoring contact refused');
    }
    const target=m.fighters[victim];
    if(m.events.filter(e=>e.type==='burst-stagger').length!==events+1||target.dazedUntil!==m.time+BoxingFight.burst.staggerTime||target.pendingDown||target.down||m.result||m.phase!=='round')throw Error('real three-contact stagger precondition absent');
    qaMeasure={victim,start:v.controlTravel.positions[victim].clone(),health:target.condition,deadline:target.dazedUntil,thrown:m.totals[victim].thrown,events};
    return qaSnapshot();
   };
   window.qaSnapshot=()=>({time:m.time,playing:e.isPlaying,phase:m.phase,same:e.arena.fightView===qaView,lang:app.lang,deadline:qaMeasure.deadline,
    step:v.screenStep||0,walk:v.screenWalk||0,inProgress:!!v.controlTravel.steps[qaMeasure.victim],dist:v.controlTravel.positions[qaMeasure.victim].distanceTo(qaMeasure.start),
    health:m.fighters[qaMeasure.victim].condition,expectedHealth:qaMeasure.health,thrown:m.totals[qaMeasure.victim].thrown-qaMeasure.thrown,gap:v.controlTravel.positions.lion.distanceTo(v.controlTravel.positions.rabbit),touch:[...qaTouch]});
   window.qaDirection=()=>{
    const self=v.controlTravel.positions.lion,g=v.controlTravel.positions.rabbit.clone().sub(self);let best=null;
    for(const sign of [-1,1]){const axis=v.screenAxis(sign),a=g.dot(axis),sideSq=g.lengthSq()-a*a,room=a>0&&sideSq<1.3**2?Math.max(0,a-Math.sqrt(1.3**2-sideSq)):Infinity;
     const distance=Math.min(.31,room,v.travelCapacity(self,axis));if(!best||distance>best.distance)best={sign,distance};}
    return best;
   };window.qaMeasure={};
  });
  const cdp=await p.context().newCDPSession(p);
  const hitPoint=async selector=>{
   const hit=await p.evaluate(s=>{const b=document.querySelector(s),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    return {x,y,hit:!!document.elementFromPoint(x,y)?.closest(s),enabled:!b.disabled&&!b.hidden};},selector);
   assert(hit.hit&&hit.enabled,'unreachable actual control '+selector+' '+JSON.stringify(hit));return hit;
  };
  const nativeDirection=async()=>{
   const d=await p.evaluate(()=>qaDirection());assert(d.distance>.1,JSON.stringify(d));
   const target=await hitPoint('#fighterPad .fp-arrow[data-dir="'+(d.sign<0?'left':'right')+'"]');return {d,target};
  };
  const trusted=(got,type,control)=>assert(got.touch.some(x=>x.type===type&&x.trusted&&x.control===control&&x.pointerType==='touch'),JSON.stringify(got.touch));
  const checkFrozen=(got,kind)=>{
   console.log('DAZED '+kind,JSON.stringify(got));assert(got.same&&got.playing&&got.phase==='round'&&got.time<got.deadline);
   assert.equal(got.health,got.expectedHealth);assert.equal(got.thrown,0,'player cannot throw while staggered');assert(got.gap>=1.3-1e-8);
   assert.equal(got.dist>1e-6,baseline,'baseline incorrectly travels during stagger; candidate holds current position');
   if(!baseline)assert(!got.inProgress&&got.step===0,'no dangling unfinished step or one-shot input remains');
  };
  for(const [kind,lang] of [['tap','en'],['held','he'],['midstep','ru']]){
   await p.evaluate(l=>qaStart(l),lang);
   if(kind==='midstep'){
    const {target}=await nativeDirection();await p.touchscreen.tap(target.x,target.y);
    assert(await p.evaluate(()=>{qaTicks(6);return !!qaView.controlTravel.steps.lion;}),'native idle tap began a real step before the impact');
   }
   const start=await p.evaluate(()=>qaStagger('lion'));assert(start.same&&start.phase==='round'&&start.lang===lang&&start.dist===0);
   // Existing ordinary strike already refused in the real command path.
   const jab=await hitPoint('#fighterPad [data-pad=jab]');await p.touchscreen.tap(jab.x,jab.y);
   assert.equal(await p.evaluate(()=>qaSnapshot().thrown),0);
   if(kind!=='midstep'){
    const {target}=await nativeDirection();
    if(kind==='tap')await p.touchscreen.tap(target.x,target.y);
    else await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:target.x,y:target.y,id:1}]});
   }
   const before=await p.evaluate(()=>{qaTicks(30);return qaSnapshot();});checkFrozen(before,kind);
   trusted(before,'pointerdown','dpad');trusted(before,'pointerdown','jab');
   if(kind!=='held')trusted(before,'pointerup','dpad');
   const after=await p.evaluate(()=>{qaTicks(60);return qaSnapshot();});console.log('RECOVERED '+kind,JSON.stringify(after));
   assert(after.same&&after.playing&&after.phase==='round'&&after.time>=after.deadline&&after.health===after.expectedHealth&&after.lang===lang);
   if(!baseline){if(kind==='held')assert(after.dist>.1,'held control becomes responsive after recovery');else assert(after.dist<1e-8,'released or interrupted step never resumes');}
   if(kind==='held'){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const released=await p.evaluate(()=>qaSnapshot());trusted(released,'pointerup','dpad');assert.equal(released.walk,0);
   }
  }
  await p.evaluate(()=>qaStart('en',true));
  await p.evaluate(()=>qaStagger('rabbit'));
  const rival=await p.evaluate(()=>{qaTicks(30);return qaSnapshot();});checkFrozen(rival,'rival');
  const resumedRival=await p.evaluate(()=>{qaTicks(60);return qaSnapshot();});assert(resumedRival.same&&resumedRival.phase==='round'&&resumedRival.dist>.1,'rival approaches normally after recovery');
  await p.evaluate(()=>qaStart('en'));const {target}=await nativeDirection();await p.touchscreen.tap(target.x,target.y);
  const normal=await p.evaluate(()=>{const start=qaView.controlTravel.positions.lion.clone();qaTicks(60);return qaView.controlTravel.positions.lion.distanceTo(start);});assert(normal>.1&&normal<=.311,'ordinary idle step still works');
  assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED actual mounted native Fight input and rival travel during real contact-scored Burst stagger':'PASS mounted native Fight touch, real contact-scored stagger prevents travel for both fighters; held recovery, ordinary idle step, same round health and EN/HE/RU preserved');
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
