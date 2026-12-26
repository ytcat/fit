'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
globalThis.APP_VERSION={channel:'dev'};
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const filename=path.resolve(root,'.'+rel);
  if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable buffered combo QA',false,'lion'));
 assert.equal(store.gameAction({type:'combo-buy',comboId:'first_rhythm'}).ok,true);
 assert.equal(store.gameAction({type:'combo',comboId:'first_rhythm',mode:'fight',enabled:true,species:'lion'}).ok,true);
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
   const e=app.engine,v=e.arena.fightView,m=v.match;
   if(!m.standaloneFinishers||m.playerActor!=='lion'||!fighterPad.shown)throw Error('not actual standalone manual bout');
   e.speed=0;e.renderer.render=()=>{};m.decide=()=>{};while(m.phase==='intro')m.advance(.05);
   m.roundTime=0;for(const a of ['lion','rabbit']){const f=m.fighters[a];f.action=null;f.pendingDown=false;f.stun=0;f.dazedUntil=0;f.burst.charge=0;}
   window.qaComboTaps=[];
   document.addEventListener('pointerdown',ev=>{const node=ev.target.closest('#fighterPad [data-pad],.fp-chip');if(node)qaComboTaps.push({trusted:ev.isTrusted,pointer:ev.pointerType,control:node.dataset.pad||node.dataset.inputMove});},true);
   window.qaCombo=(n=0)=>{for(let i=0;i<n;i++)m.advance(1/60);fighterPad.paint(true);return {round:m.round,roundTime:m.roundTime,phase:m.phase,time:m.time,result:m.result,same:e.arena.fightView===v,queue:m.playerQueue.map(x=>x.move),pending:m.pendingPlayerCombo?.id||null,active:m.fighters.lion.action?.move||null,punches:m.events.filter(x=>x.type==='punch'&&x.actor==='lion').map(x=>x.move),thrown:m.totals.lion.thrown,profile:ringfighterGame.store.current().id,wallet:ringfighterGame.store.wallet(),touches:[...qaComboTaps]};};
   fighterPad.paint(true);
  });
  const initial=await p.evaluate(()=>qaCombo());assert.equal(initial.phase,'round');
  // Actual visible four-button fighter pad and an equipped combo chip, not synthetic command calls.
  await tap('#fighterPad [data-pad=jab]');await tap('#fighterPad [data-pad=cross]');await tap('#fighterPad [data-pad=hook]');
  const queued=await p.evaluate(()=>qaCombo());assert.equal(queued.active,'jab');assert.equal(queued.queue.length,2);assert.equal(queued.thrown,1);
  const chip='.fp-chip[data-input-move=combo_one_two]';
  await tap(chip);
  const before=await p.evaluate(()=>qaCombo());console.log('NATIVE QUEUED COMBO',before);
  assert.equal(before.pending,'combo_one_two');assert.deepEqual(before.queue,queued.queue);
  await tap('#fighterPad [data-pad=uppercut]');
  const refused=await p.evaluate(()=>qaCombo());console.log('NATIVE REFUSED EXTRA PUNCH',refused);
  assert.deepEqual(refused.queue,before.queue);assert.equal(refused.thrown,1);
  assert.equal(refused.pending,baseline?null:'combo_one_two');assert.equal(refused.time,before.time,'simulation kept fixed only for rapid-input isolation');
  assert.deepEqual(refused.touches.map(t=>t.control),['jab','cross','hook','combo_one_two','uppercut']);
  assert.ok(refused.touches.every(t=>t.trusted&&t.pointer==='touch'));
  const after=await p.evaluate(()=>qaCombo(500));console.log('NATIVE COMBO DRAIN',after);
  const expected=['jab',...queued.queue,...(baseline?[]:['jab','cross'])];
  assert.deepEqual(after.punches,expected);assert.equal(after.thrown,baseline?3:5);
  assert.equal(after.phase,'round');assert.equal(after.round,initial.round);assert.equal(after.result,null);assert.equal(after.same,true);
  assert.equal(after.profile,initial.profile);assert.deepEqual(after.wallet,initial.wallet);
  assert.equal(errors.length,0,errors.join('; '));
  console.log(baseline?'REPRODUCED native rejected punch deletes accepted combo':'PASS native rejected punch preserves its accepted combo; original timed bout and profile unchanged');
 }finally{if(b)await b.close();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
