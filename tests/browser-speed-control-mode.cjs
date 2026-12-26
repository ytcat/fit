'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const player=store.create('Speed Recovery Boxer',false,'lion');store.select(player.id);
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser,page;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const scenario=process.argv[4]||'auto-play';
  assert(['auto-play','play-auto','return-auto'].includes(scenario));
  page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:store.export()});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  const wait=(fn,a)=>page.waitForFunction(fn,a,{timeout:120000});
  await wait(v=>APP_VERSION.number===v&&window.TrainingArena&&window.app?.engine?.renderer,version);
  // Freeze browser frame pacing between trusted touches. The fixed-step
  // advance below runs exactly the authored arena/contact solver and
  // career scorer; no attempts, hits, or controller state are injected.
  // This makes the equal-index boundary reproducible on CI at any FPS.
  await page.evaluate(()=>{
   const e=app.engine;e.renderer.render=()=>{};e.renderer.compile=()=>{};e.framePace=()=>0;
   window.modeTouch=[];
   document.addEventListener('pointerdown',ev=>{const b=ev.target.closest?.('.gm-tool-timer,.gm-tool-auto,#fighterPad [data-pad=straight]');if(b)modeTouch.push({which:b.classList.contains('gm-tool-timer')?'timer':b.classList.contains('gm-tool-auto')?'auto':'stroke',trusted:ev.isTrusted,pointer:ev.pointerType});},true);
   window.qaSpeedStep=n=>{
    const e=app.engine,rows=[];
    if(!e.isPlaying)throw Error('timed drill must be playing');
    for(let i=0;i<n;i++){e.animTime+=1/60;const a=e.career.active;if(!a)throw Error('timed round disappeared');const previous={attempts:a.attempts,hits:a.hits};const f=e.arena.update(e.animTime,e.technique,e.currentAnim);e.career.onFrame(f,1/60);rows.push({time:e.animTime,index:f.speedDrill.index,manual:!!f.frame.manual,rest:!!f.frame.rest,attempts:a.attempts-previous.attempts,hits:a.hits-previous.hits,contacts:f.contacts.length});}
    return rows;
   };
  });
  const tap=s=>page.locator(s).tap({timeout:120000}),drawer='#trainingDrawer[open]',home='.first-menu[open][data-menu-page=home]';
  const snap=()=>page.evaluate(()=>{const e=app.engine,a=e.career.active;return {id:a?.id||null,profile:ringfighterGame.store.current()?.id,wallet:ringfighterGame.store.wallet().coins,attempts:a?.attempts??null,hits:a?.hits??null,seconds:a?.seconds??null,serial:e.player.serial,enabled:e.player.enabled,mode:e.arena.mode,playing:e.isPlaying,anim:e.animTime,current:e.player.current?.id??null,touches:modeTouch};});
  const step=n=>page.evaluate(n=>qaSpeedStep(n),n);
  const toggle=async enabled=>{await tap('.gm-tool-auto');await wait(v=>app.engine.player.enabled===v,enabled);};
  const strike=async()=>{await wait(()=>fighterPad.shown);await tap('#fighterPad [data-pad=straight]');await wait(()=>app.engine.player.current?.id===1);};
  await tap(home+' [data-entry=train]');await page.locator(drawer).waitFor({timeout:120000});await tap(drawer+' [data-equipment=speed]');
  await wait(()=>app.engine.targetMode==='speed'&&app.engine.arena.mode==='speed'&&!document.querySelector('#trainingDrawer[open]'));
  await page.evaluate(()=>{const e=app.engine;if(e.animTime!==0)throw Error('fresh speed clock not frozen');if(e.practiceTiming!=='random')throw Error('fresh training should use variable rhythm');e.practiceSeed=1;});
  await tap('.gm-tool-timer');await wait(()=>app.engine.career.active?.mode==='speed'&&app.engine.player.enabled);
  const round=await snap();assert.equal(round.profile,player.id);assert.equal(round.attempts,0);assert.equal(round.anim,0);assert.equal(round.serial,0);
  if(scenario==='play-auto'){
   await strike();const manual=await step(33);
   assert(manual.some(x=>x.manual&&x.index===1&&x.attempts===1));const before=await snap();assert.equal(before.attempts,1);assert.equal(before.hits,1);
   await toggle(false);const after=await step(6);assert(after.every(x=>!x.manual&&!x.rest&&x.index===1));
   assert.equal(after.reduce((n,x)=>n+x.attempts,0),baseline?0:1);
   const result=await snap();assert.equal(result.attempts,baseline?1:2);assert.equal(result.id,round.id);assert.equal(result.profile,round.profile);assert.equal(result.wallet,round.wallet);
   console.log('NATIVE MANUAL→AUTO EQUAL INDEX',JSON.stringify({before,after,result}));
  }else{
   await toggle(false);const auto=await step(scenario==='return-auto'?29:33);const before=await snap();
   assert.equal(auto.at(-1).index,1);assert.equal(auto.at(-1).rest,false);assert.equal(before.attempts,2);assert.equal(before.hits,1);
   await toggle(true);await strike();const manual=await step(scenario==='return-auto'?1:30);const result=await snap();
   assert(manual.some(x=>x.manual&&x.index===1&&!x.rest));
   assert.equal(manual.reduce((n,x)=>n+x.attempts,0),baseline?0:1);assert.equal(result.attempts,baseline?2:3);assert.equal(result.id,round.id);assert.equal(result.profile,round.profile);assert.equal(result.wallet,round.wallet);
   // Whatever the contact outcome, count only real events and never invent hits.
   assert.equal(result.hits-before.hits,manual.reduce((n,x)=>n+x.contacts,0));
   console.log('NATIVE AUTO→MANUAL EQUAL INDEX',JSON.stringify({before,manual,result}));
   if(scenario==='return-auto'){
    await toggle(false);const repeat=await step(1);assert.equal(repeat[0].index,1);assert.equal(repeat[0].manual,false);assert.equal(repeat[0].attempts,0);assert.equal((await snap()).id,round.id);
    console.log('NATIVE RETURN TO SAME AUTO BEAT',JSON.stringify(repeat));
   }
  }
  const final=await snap();assert(final.touches.some(x=>x.which==='stroke'&&x.trusted&&x.pointer==='touch'));assert(final.touches.some(x=>x.which==='timer'&&x.trusted&&x.pointer==='touch'));assert(final.touches.some(x=>x.which==='auto'&&x.trusted&&x.pointer==='touch'));
  assert.deepEqual(errors,[]);console.log(baseline?'REPRODUCED actual native equal-index attempt suppression':'PASS independent clock attempts counted once with trusted native controls; same round/profile/wallet retained');
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});server.closeAllConnections?.();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
