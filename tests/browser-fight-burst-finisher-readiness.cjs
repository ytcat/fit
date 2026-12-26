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
 await store.withWrite(()=>store.create('Disposable Burst lock QA',false,'lion'));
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
  await wait(()=>!document.querySelector('dialog.fight-dialog[open]')&&app.engine.arena?.fightView?.match&&fighterPad.shown&&window.burstControl);
  await p.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;
   if(!v.fastLab||!m.standaloneFinishers||m.playerActor!=='lion'||!fighterPad.shown)throw Error('not actual standalone manual bout');
   e.speed=0;e.renderer.render=()=>{};m.decide=()=>{};while(m.phase==='intro')m.advance(.05);
   m.roundTime=0;for(const actor of ['lion','rabbit']){const f=m.fighters[actor];f.action=null;f.pendingDown=false;f.dazedUntil=0;f.stun=0;}
   m.fighters.rabbit.condition=15;m.fighters.lion.burst.charge=1;
   window.qaTouches=[];document.addEventListener('pointerdown',ev=>{const n=ev.target.closest('#burstControl,.fp-finisher,#fighterPad [data-pad]');if(n)qaTouches.push({control:n.id||n.dataset.pad||'finisher',trusted:ev.isTrusted,type:ev.pointerType});},true);
   window.qaRead=()=>{fighterPad.paint(true);burstControl.paint();const f=m.fighters.lion,button=document.querySelector('#burstControl'),r=button.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {state:m.burstState('lion').status,charge:f.burst.charge,order:!!f.burst.order,disabled:button.disabled,hidden:button.hidden,hit:document.elementFromPoint(x,y)?.closest('#burstControl')===button,x,y,challenge:!!m.finisherChallenge?.standalone,feedback:m.finisherChallengeFeedback?.status||null,round:m.round,phase:m.phase,result:m.result,time:m.time,same:e.arena.fightView===v,touches:[...qaTouches]};};
   qaRead();
  });
  const initial=await p.evaluate(()=>qaRead());console.log('INITIAL',initial);assert.equal(initial.state,'ready');assert.equal(initial.disabled,false);assert.equal(initial.hidden,false);assert.equal(initial.hit,true);
  await tap('.fp-finisher:not([hidden])');
  const entered=await p.evaluate(()=>qaRead());console.log('QTE ENTERED',entered);assert.ok(entered.challenge);assert.equal(entered.charge,1);assert.equal(entered.state,baseline?'ready':'recover');assert.equal(entered.disabled,!baseline);
  // Prove real reachability of the misleading baseline control, not only the view model.
  if(baseline){assert.equal(entered.hit,true);await tap('#burstControl');}
  else{await p.touchscreen.tap(entered.x,entered.y);}
  const locked=await p.evaluate(()=>qaRead());console.log('TOUCH WHILE QTE',locked);assert.equal(locked.order,false);assert.equal(locked.charge,1);assert.equal(locked.challenge,true);
  if(baseline)assert.ok(locked.touches.some(x=>x.control==='burstControl'&&x.trusted&&x.type==='touch'));
  await tap('#fighterPad [data-pad=hook]');
  const cancelled=await p.evaluate(()=>qaRead());console.log('AFTER WRONG QTE',cancelled);assert.equal(cancelled.challenge,false);assert.equal(cancelled.feedback,'wrong');assert.equal(cancelled.state,'ready');assert.equal(cancelled.disabled,false);assert.equal(cancelled.charge,1);assert.equal(cancelled.order,false);
  await tap('#burstControl');
  const ordered=await p.evaluate(()=>qaRead());console.log('FRESH BURST',ordered);assert.equal(ordered.order,true);assert.equal(ordered.phase,'round');assert.equal(ordered.result,null);assert.equal(ordered.round,initial.round);assert.equal(ordered.time,initial.time);assert.equal(ordered.same,true);assert.ok(ordered.touches.some(x=>x.control==='burstControl'&&x.trusted&&x.type==='touch'));
  assert.equal(errors.length,0,errors.join('; '));console.log(baseline?'REPRODUCED misleading enabled Burst during actual standalone QTE':'PASS actual standalone QTE correctly reserves Burst and restores it after cancel');
 }finally{if(b)await b.close();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
