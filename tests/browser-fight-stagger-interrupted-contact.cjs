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
 await store.withWrite(()=>store.create('Disposable stagger interruption QA',false,'lion'));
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
   if(!v.fastLab||!m.longBurst||!m.standaloneFinishers||m.playerActor!=='lion')throw Error('not actual standalone manual bout');
   e.speed=0;e.renderer.render=()=>{};m.decide=()=>{};while(m.phase==='intro')m.advance(.05);
   window.qaTouch=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,ev=>{const n=ev.target.closest('#fighterPad [data-pad],#burstControl');if(n)qaTouch.push({type,trusted:ev.isTrusted,control:n.id==='burstControl'?'burst':n.dataset.pad,pointerType:ev.pointerType||''});},true);
   const other=a=>a==='lion'?'rabbit':'lion';
   window.qaStart=(lang,victim)=>{
    app.setLanguage(lang);m.roundTime=0;for(const actor of ['lion','rabbit']){const f=m.fighters[actor];m.stopBurst(actor);f.action=null;f.condition=100;f.stamina=1;f.stun=0;f.pendingDown=false;f.dazedUntil=0;f.reaction=null;f.shortClean=null;f.last=null;}
    m.playerQueue=[];m.pendingPlayerCombo=null;m.playerCombo=null;const attacker=other(victim);m.fighters[attacker].burst.charge=1;qaTouch.length=0;
    fighterPad.paint(true);burstControl.paint();if(victim==='rabbit')m.attack(victim,'uppercut','head');else if(!m.requestBurst(attacker))throw Error('rival burst refused');
   };
   window.qaStagger=(victim,parts)=>{
    const attacker=other(victim),f=m.fighters[attacker],target=m.fighters[victim],action=target.action,events=m.events.filter(e=>e.type==='burst-stagger').length;
    if(!action?.attack||!action.move.includes('uppercut')||action.duration<=BoxingFight.burst.staggerTime||!f.burst.order)throw Error('actual pending Burst and in-flight uppercut precondition absent');
    for(const part of parts){f.action=null;if(!m.burstStep(attacker))throw Error('burst action refused');const a=f.action;if(!a?.burst)throw Error('not actual burst attack');if(!m.contact({actor:attacker,action:a.id,part,speed:1}))throw Error('actual model scoring contact refused');}
    const dazed=m.events.filter(e=>e.type==='burst-stagger').length-events;
    if(dazed!==Number(parts.every(part=>part!=='glove'))||target.pendingDown||target.down||m.result||m.phase!=='round')throw Error('genuine stagger precondition absent');
    window.qaM={victim,attacker,action,deadline:target.dazedUntil,dazed};return {dazed,action:action.id,same:e.arena.fightView===v,lang:app.lang,touch:[...qaTouch]};
   };
   window.qaLate=kind=>{
    const {victim,attacker,action,deadline}=qaM,f=m.fighters[victim],op=m.fighters[attacker];
    if(kind==='late'||kind==='two-clean')m.advance(1/60);if(kind==='after-daze')while(m.time<deadline)m.advance(1/60);
    if(f.action!==action)throw Error('observed uppercut must still be in flight');
    const health=op.condition,landed=m.totals[victim].landed,priorEvents=m.events.filter(e=>e.type==='contact'&&e.action===action.id).length;
    const hit=m.contact({actor:victim,action:action.id,part:'head',speed:1});
    window.fightUI?.render(v);return {time:m.time,deadline,hit:!!hit?.legal,damage:health-op.condition,landed:m.totals[victim].landed-landed,events:m.events.filter(e=>e.type==='contact'&&e.action===action.id).length-priorEvents,recorded:!!action.recorded,same:e.arena.fightView===v,phase:m.phase};
   };
   window.qaRecover=()=>{const {victim,attacker,action,deadline}=qaM,f=m.fighters[victim];while(m.time<deadline||f.action===action)m.advance(1/60);if(f.action)throw Error('old uppercut did not expire');if(victim==='rabbit')m.attack(victim,'jab','head');fighterPad.paint(true);return {time:m.time,deadline};};
   window.qaFresh=()=>{const {victim,attacker,action}=qaM,f=m.fighters[victim],op=m.fighters[attacker];if(!f.action?.attack||f.action===action)throw Error('fresh punch absent');const health=op.condition,a=f.action,r=m.contact({actor:victim,action:a.id,part:'head',speed:1});return {hit:!!r?.legal,damage:health-op.condition,same:e.arena.fightView===v,phase:m.phase,touch:[...qaTouch]};};
  });
  const hitPoint=async selector=>{
   const hit=await p.evaluate(s=>{const b=document.querySelector(s),r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return {x,y,hit:!!document.elementFromPoint(x,y)?.closest(s),enabled:!b.disabled&&!b.hidden};},selector);
   assert(hit.hit&&hit.enabled,'unreachable control '+selector+' '+JSON.stringify(hit));return hit;
  };
  const nativeTap=async selector=>{const {x,y}=await hitPoint(selector);await p.touchscreen.tap(x,y);};
  const trusted=(touch,type,control)=>assert(touch.some(x=>x.type===type&&x.trusted&&x.control===control&&(x.pointerType==='touch'||type==='click')),JSON.stringify(touch));
  for(const [kind,lang] of [['late','en'],['after-daze','he'],['same-frame','ru'],['two-clean','en']])for(const victim of ['lion','rabbit']){
   await p.evaluate(({lang,victim})=>qaStart(lang,victim),{lang,victim});
   if(victim==='lion')await nativeTap('#fighterPad [data-pad=uppercut]');else await nativeTap('#burstControl');
   const start=await p.evaluate(({victim,kind})=>qaStagger(victim,kind==='two-clean'?['head','glove','head']:['head','body','head']),{victim,kind});assert(start.same&&start.lang===lang&&start.dazed===Number(kind!=='two-clean'));
   trusted(start.touch,victim==='lion'?'pointerdown':'click',victim==='lion'?'uppercut':'burst');
   const got=await p.evaluate(kind=>qaLate(kind),kind),reject=kind==='late'||kind==='after-daze';console.log('INTERRUPTED CONTACT '+victim+' '+kind+' '+lang,JSON.stringify(got));
   const expectHit=!reject||baseline;assert(got.same&&got.phase==='round');assert.equal(got.hit,expectHit);assert.equal(got.damage>0,expectHit);assert.equal(got.landed,Number(expectHit));assert.equal(got.events,Number(expectHit));assert.equal(got.recorded,expectHit);
   if(kind==='late')assert(got.time<got.deadline);if(kind==='after-daze')assert(got.time>=got.deadline);
   const recovered=await p.evaluate(()=>qaRecover());assert(recovered.time>=recovered.deadline);
   if(victim==='lion')await nativeTap('#fighterPad [data-pad=jab]');
   const fresh=await p.evaluate(()=>qaFresh());assert(fresh.hit&&fresh.damage>0&&fresh.same&&fresh.phase==='round');if(victim==='lion')trusted(fresh.touch,'pointerdown','jab');
  }
  assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED actual mounted Fight: stale uppercut scores after contact-earned stagger':'PASS native Fight touch and genuine contact-scored stagger: interrupted uppercut cannot score during or after daze, fair simultaneous trade, two-clean pattern and later fresh strike retained');
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
