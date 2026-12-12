'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const loc=(p,s)=>p.locator(s).first();
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'}), errors=[], net=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',q=>net.push([q.url(),q.failure().errorText]));
 const state=()=>p.evaluate(()=>{
  const e=window.app?.engine,v=e?.arena?.fightView,m=v?.match,c=v?.controlTravel, you=m?.playerActor, op=you==='lion'?'rabbit':'lion';
  return {phase:m?.phase,t:m?.roundTime,elapsed:m?.time,phTime:m?.phaseTime,cam:e?.cameraDirector?.mode,isPlaying:e?.isPlaying,mode:e?.targetMode,shown:!!window.fighterPad?.shown,walk:v?.screenWalk,axis:v?.walkAxis?.toArray(),result:m?.result,trace:window.fighterPad?.log?.slice(-10),positions:c?.positions&&[c.positions[you].toArray(),c.positions[op].toArray()],action:you&&m.fighters[you]?.action?.input,opAction:you&&m.fighters[op]?.action?.input,buttons:[...document.querySelectorAll('dialog[open] button')].map(n=>n.textContent.trim()).slice(0,30)};
 });
 let report={entry:'touch production Home > Fight > Quick',checks:[],errors,net};
 const log=async k=>{const s=await state();report.checks.push({k,s});console.log(k,JSON.stringify(s));return s;};
 const root=process.env.GOTR_PROOF_DIR||'/tmp/gotr-review-proofs';fs.mkdirSync(root,{recursive:true});
 const tap=async(sel)=>loc(p,sel).tap({timeout:30000});
 const w=(f,x,t=120000)=>p.waitForFunction(f,x,{timeout:t,polling:120});
 const screenshot=async(name)=>p.screenshot({path:root+'/'+name+'.jpg',type:'jpeg',quality:85,timeout:60000});
 const cdp=await p.context().newCDPSession(p);
 const touch=async(sel)=>{
  const point=await loc(p,sel).evaluate(x=>{const r=x.getBoundingClientRect(),a=r.x+r.width/2,b=r.y+r.height/2;if(!x.contains(document.elementFromPoint(a,b)))throw Error('Control obscured by '+document.elementFromPoint(a,b)?.className);return {x:a,y:b,id:1};});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
 };
 const stop=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 try {
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
  await p.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]',{timeout:120000});
  if(await p.locator('dialog.career-welcome[open]').count()){
   await loc(p,'dialog.career-welcome[open] input[name=player]').fill('Controls Review');
   await tap('dialog.career-welcome[open] button[type=submit]');
  }
  const logicOnly=process.env.GOTR_QA_LOGIC_ONLY==='1';
  if(logicOnly){
   await w(()=>app.engine.coach?.anatomy&&window.fighterPad,null,90000);
   // Leave the actual menu, input, physics and clock untouched. This
   // branch exercises flow on a CPU-only host; art uses its own live test.
   await p.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
  }
  await tap('dialog.first-menu[open] [data-entry=fight]');
  try {await tap('dialog.fight-dialog[open] [data-fight-preset=quick]');}
  catch(error){
   // A slow software renderer can delay the driver's acknowledgement
   // after the normal touch has already committed. Do not send it twice.
   if(!await p.evaluate(()=>app.engine.targetMode==='fight'&&!!app.engine.arena.fightView?.match))throw error;
   console.log('The menu action had committed before the driver acknowledged the tap.');
  }
  await log('selected');
  if(process.env.GOTR_REAL_TAP_SKIP==='1'){
   await w(()=>app.engine.cameraDirector?.mode==='intro',null,25000);
   // Normal player affordance: RingCamera handles a real touch on the 3D canvas.
   const canvas=await p.locator('#boxerCanvas').boundingBox();
   await p.touchscreen.tap(canvas.x+canvas.width*.50,canvas.y+canvas.height*.36);
   await log('player-tapped-camera-skip');
  }
  await w(()=>app.engine.arena.fightView?.match?.phase==='round'&&fighterPad.shown);
  await log('natural-bell');
  if(!logicOnly)await screenshot('01-round-original-camera');

  const directions=[['left','right'],['right','left']];let moved=false;
  for(const [d,back] of directions){
   const b=await log('before-move-'+d);
   await touch('#fighterPad .fp-arrow[data-dir='+d+']');
   try{
    await w(({pos,d})=>{const v=app.engine.arena.fightView,c=v.controlTravel,o=c.positions[c.actor];const dv=o.clone().set(o.x-pos[0],0,o.z-pos[2]);return v.screenWalk===(d==='right'?1:-1)&&v.walkAxis&&dv.dot(v.walkAxis)>.058;},{pos:b.positions[0],d},50000);
    moved=true;await log('accepted-move-'+d);
   }finally{await stop();}

  }
  assert.ok(moved);
  for(const [d,input] of [['up','high_guard'],['down','body_guard']]){
   await touch('#fighterPad .fp-arrow[data-dir='+d+']');
   try{await w(x=>{const m=app.engine.arena.fightView.match;return m.fighters[m.playerActor]?.action?.input===x;},input,20000);await log(input);}finally{await stop();}
  }
  for(const input of ['jab','cross','hook','uppercut']){
   await w(()=>{const m=app.engine.arena.fightView.match;return !m.fighters[m.playerActor]?.action&&!m.playerQueue.length;},null,40000);
   await tap('#fighterPad [data-pad='+input+']');
   await w(x=>{const m=app.engine.arena.fightView.match;return m.fighters[m.playerActor]?.action?.input?.endsWith(x);},input,20000);await log(input);
  }
  await w(()=>!!app.engine.arena.fightView?.match?.result,null,480000);
  const result=await log('natural-result');
  assert.ok(result.result?.decision,'the timed game itself produced a terminal decision');
  await w(()=>{const n=document.querySelector('#fightResults');return n&&!n.hidden&&n.textContent.includes(fightUI.words().details);},null,60000);
  await tap('#fightResults .fight-result-actions button');
  await w(()=>!!document.querySelector('dialog.fight-dialog[open] .fight-score-table'),null,60000);
  await p.keyboard.press('Escape');
  await w(()=>!document.querySelector('dialog.fight-dialog[open]'),null,60000);
  if(!logicOnly)await screenshot('03-natural-result');
  assert.deepEqual(errors,[]);
  report.pass=true;console.log('PASS production touch entry, natural intro and opponent, both travel directions and guards, four punches, natural result');
 }catch(e){try{await log('ERROR '+e.message);await screenshot('99-failure');}catch{};throw e;}finally{fs.writeFileSync(root+'/natural.json',JSON.stringify(report,null,2));await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
