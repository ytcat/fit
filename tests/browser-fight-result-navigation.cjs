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
 await store.withWrite(()=>store.create('Disposable result touch QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try {
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value)},{key:store.key,value:data.get(store.key)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});

  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await p.waitForFunction(version=>window.TrainingArena&&window.app?.engine?.renderer&&window.APP_VERSION?.number===version,version,{timeout:120000});

  // Suppress only software WebGL drawing and compile after app boot; the
  // production match, native action buttons and navigation remain real.
  await p.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
  assert.equal(await p.evaluate(()=>app.lang),'en');
  console.log('FIGHT HOME READY');
  // Open the production Fight UI with actual native Home and preset touches.
  await p.locator('.first-menu[open] [data-entry=fight]').first().tap({timeout:120000});
  await p.waitForSelector('dialog.fight-dialog[open] [data-fight-preset=six]',{timeout:120000});
  await p.locator('dialog.fight-dialog[open] [data-fight-preset=six]').tap({timeout:120000});
  await p.waitForFunction(()=>{const v=app.engine.arena?.fightView;return !!v?.match&&!document.querySelector('dialog.fight-dialog[open]');},null,{timeout:240000});
  // Controlled actual match clock: run both real rounds and reach the
  // regular points result (not an authored/new result or real unseeded bout).
  console.log('FIGHT VIEW READY');
  const start=await p.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;e.isPlaying=false;
   if(m.phase==='intro')m.advance(Math.max(.001,3.01-m.phaseTime));
   if(m.phase==='round')m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
   if(m.phase==='rest')m.advance(m.restSeconds+.01);
   if(m.phase==='round')m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
   fightUI.render(v);
   const panel=document.querySelector('#fightResults'),buttons=[...panel.querySelectorAll('.fight-result-actions button')],events=[];
   for(const type of ['pointerdown','pointerup','click'])buttons[0].addEventListener(type,x=>events.push({type, trusted:x.isTrusted}));
   window.qaResult={view:v, buttons,events, initialShow:m.snapshot().cardsShown};
   return {phase:m.phase,stoppage:m.result?.stoppage,cards:m.result?.cards.length,round:m.round,buttons:buttons.map(b=>b.textContent),cardTexts:[...panel.querySelectorAll('.fight-card strong')].map(x=>x.textContent)};
  });
  assert.deepEqual(start,{phase:'scoring',stoppage:'points',cards:3,round:2,buttons:['Round-by-round details','New fight','Main menu'],cardTexts:['•• – ••','•• – ••','•• – ••']});

  const buttons=p.locator('#fightResults:not([hidden]) .fight-result-actions button');
  const details=buttons.filter({hasText:'Round-by-round details'}),newFight=buttons.filter({hasText:'New fight'}),home=buttons.filter({hasText:'Main menu'});
  const table=p.locator('dialog.fight-dialog[open] .fight-score-table');
  const presets=p.locator('dialog.fight-dialog[open] [data-fight-preset=six]');
  const close=()=>p.locator('dialog.fight-dialog[open]').getByRole('button',{name:'Close',exact:true}).tap({timeout:30000});
  // Controls are all genuinely usable before deciding to leave.
  await details.tap({timeout:30000});await table.waitFor({timeout:30000});assert.equal(await table.locator('tr').count(),3);await close();
  await newFight.tap({timeout:30000});await presets.waitFor({timeout:30000});await close();
  // On the repaired build, a failed attempt can be retried. This probes only
  // the injected navigation failure, not actual persistence: the next Home
  // attempt below uses the real Home function all the way to the main menu.
  if(!baseline){
   await p.evaluate(()=>{const original=GameMainMenu.returnToMainMenu;window.qaRejectedHome={calls:0,original};GameMainMenu.returnToMainMenu=async()=>{qaRejectedHome.calls++;throw new Error('controlled navigation failure');};});
   await home.tap({timeout:30000});await p.waitForFunction(()=>qaRejectedHome.calls===1&&[...document.querySelectorAll('#fightResults .fight-result-actions button')].every(b=>!b.disabled),null,{timeout:10000});
   await p.evaluate(()=>{GameMainMenu.returnToMainMenu=qaRejectedHome.original;});
   await details.tap({timeout:30000});await table.waitFor({timeout:30000});await close();
  }
  // Hold ONLY the asynchronous career.finish invocation in the real
  // returnToMainMenu; keep the actual navigation, match and controls intact.
  await p.evaluate(()=>{
   const c=app.engine.career,original=c.finish,boundary=window.qaHome={calls:0,passed:false,trusted:[],oldView:app.engine.arena.fightView};
   document.addEventListener('click',event=>{const b=event.target.closest('.fight-result-actions button');if(event.isTrusted&&b)boundary.trusted.push(b.textContent);},true);
   c.finish=function(...args){boundary.calls++;if(boundary.calls!==1)return original.apply(this,args);
    return new Promise(resolve=>boundary.release=resolve).then(()=>{boundary.passed=true;return original.apply(this,args);});
   };
  });
  await home.tap({timeout:30000});
  await p.waitForFunction(()=>qaHome.calls===1&&typeof qaHome.release==='function',null,{timeout:10000});
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#fightResults .fight-result-actions button')].map(b=>b.disabled)),[!baseline,!baseline,true]);
  const nativeTap=async b=>{await b.scrollIntoViewIfNeeded({timeout:30000});const r=await b.boundingBox();assert(r&&r.width>0&&r.height>0);await p.touchscreen.tap(Math.round(r.x+r.width/2),Math.round(r.y+r.height/2));};
  // A fresh card reveals while the genuine Home save is pending.
  await p.evaluate(()=>{const v=qaHome.oldView,m=v.match;m.advance(Math.max(.001,1.05-m.phaseTime));fightUI.render(v);});
  await nativeTap(details);
  if(baseline){
   await table.waitFor({timeout:10000});console.log('BASELINE competing scorecard opened while real Home save pending');await close();
   await nativeTap(newFight);await presets.waitFor({timeout:10000});console.log('BASELINE competing Fight chooser opened while real Home save pending');
   await p.locator('dialog.fight-dialog[open] [data-fight-preset=standalone90]').tap({timeout:30000});
   await p.waitForFunction(()=>app.engine.arena.fightView&&app.engine.arena.fightView!==qaHome.oldView&&!document.querySelector('dialog.fight-dialog[open]'),null,{timeout:120000});
   const replaced=await p.evaluate(()=>({rounds:app.engine.arena.fightView.match.rounds,seconds:app.engine.arena.fightView.match.roundSeconds,homeSavePassed:qaHome.passed,actions:qaHome.trusted}));
   console.log('BASELINE new actual fight started before old Home finishes',JSON.stringify(replaced));
   assert.equal(replaced.rounds,3);assert.equal(replaced.seconds,30);assert.equal(replaced.homeSavePassed,false);
   assert.deepEqual(replaced.actions,['Main menu','Round-by-round details','New fight']);
  }else{
   await p.waitForTimeout(250);assert.equal(await table.count(),0);await nativeTap(newFight);
   await p.waitForTimeout(300);assert.equal(await presets.count(),0);
   const protectedResult=await p.evaluate(()=>({same:app.engine.arena.fightView===qaHome.oldView,phase:qaHome.oldView.match.phase,actions:qaHome.trusted,disabled:[...document.querySelectorAll('#fightResults .fight-result-actions button')].map(b=>b.disabled)}));
   console.log('CANDIDATE conflicting native touches blocked',JSON.stringify(protectedResult));
   assert.deepEqual(protectedResult,{same:true,phase:'scoring',actions:['Main menu'],disabled:[true,true,true]});
  }
  // Release the actual career boundary. Baseline wrongly destroys the
  // conflicting new fight that really started; repaired build leaves once.
  await p.evaluate(()=>qaHome.release());
  await p.waitForSelector('.first-menu[open][data-menu-page=home]',{timeout:120000});
  await p.waitForFunction(()=>!app.engine.arena.fightView&&qaHome.passed,null,{timeout:30000});
  assert.equal(await p.locator('dialog.fight-dialog[open]').count(),0);
  assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED real pending Home permits both other native actions, starts a fresh 90-second fight, then destroys it':'PASS real pending Home excludes competing native scorecard/new fight actions and completes safely; rejected navigation retries');
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
