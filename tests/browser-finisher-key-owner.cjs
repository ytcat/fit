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
  const original=path.resolve(root,'.'+rel),filename=rel==='/club-interface.js'&&process.env.CLUB_PATH?process.env.CLUB_PATH:original;
  if(original!==root&&!original.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable finisher keyboard QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try {
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value)},{key:store.key,value:data.get(store.key)});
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
   m.decide=()=>{};m.fighters.rabbit.condition=100;fighterPad.paint(true);
   document.activeElement?.blur();document.body.focus?.();
  });
  const snapshot=()=>p.evaluate(()=>{const e=app.engine,m=e.arena.fightView.match;return {phase:m.phase,health:m.fighters.rabbit.condition,same:e.arena.fightView===qaView,dialog:!!document.querySelector('dialog.fight-dialog[open]'),result:!!m.result,ready:m.finisherState('lion').status,challenge:m.finisherChallenge?{sequence:[...m.finisherChallenge.sequence],index:m.finisherChallenge.index}:null,events:m.events.filter(x=>x.type==='finisher-challenge').length,log:fighterPad.log.filter(x=>x.control==='finisher').map(x=>({ok:x.ok,source:x.source}))};});
  await wait(()=>app.engine.arena.fightView.match.phase==='round'&&fighterPad.shown);
  await p.keyboard.press('f');
  const healthy=await snapshot();console.log('TRUSTED F AT 100 HP',JSON.stringify(healthy));
  assert.equal(healthy.dialog,baseline);assert.equal(healthy.challenge,null);assert(healthy.same&&!healthy.result);
  if(baseline)await tap('dialog.fight-dialog[open] .practice-control-heading button');
  await wait(()=>!document.querySelector('dialog.fight-dialog[open]'));
  await p.evaluate(()=>{const m=app.engine.arena.fightView.match;m.fighters.rabbit.condition=20;fighterPad.paint(true);document.activeElement?.blur();});
  await wait(()=>app.engine.arena.fightView.match.finisherState('lion').status==='ready'&&!fighterPad.finisherButton.hidden);
  await p.keyboard.press('f');
  const ready=await snapshot();console.log('TRUSTED F AT 20 HP',JSON.stringify(ready));
  assert.equal(ready.dialog,baseline);assert(ready.same&&!ready.result);
  assert.deepEqual(ready.challenge.sequence,['jab','cross','cross','uppercut']);assert.equal(ready.challenge.index,0);assert.equal(ready.events,1);
  assert.deepEqual(ready.log,[{ok:true,source:'keyboard'}]);
  if(!baseline){await p.keyboard.press('j');const first=await snapshot();console.log('TRUSTED FIRST QTE KEY',JSON.stringify(first));assert.equal(first.challenge.index,1);assert.equal(first.dialog,false);}
  assert.deepEqual(errors,[]);
  if(process.env.SCREENSHOT){await p.evaluate(()=>{app.engine.renderer.render=qaRenderer;app.engine.lastRenderStamp=null;});await p.screenshot({path:process.env.SCREENSHOT});}
  console.log(baseline?'REPRODUCED active Fight F opens setup and blocks finisher input':'PASS active Fight F remains owned by finisher and correct next key accepted');
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});

