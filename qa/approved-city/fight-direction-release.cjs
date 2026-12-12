'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve();
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const wait=(f,a,timeout=30000)=>p.waitForFunction(f,a,{timeout,polling:50});
  const tap=s=>p.locator(s).first().tap();
  if(process.env.GOTR_PAD_BASELINE)
   await p.route(/\/fighter-pad\.js(?:\?|$)/,route=>route.fulfill({path:process.env.GOTR_PAD_BASELINE,contentType:'text/javascript'}));
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
  await p.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]');
  if(await p.locator('dialog.career-welcome[open]').count()){
   await p.locator('dialog.career-welcome input[name=player]').fill('Direction QA');
   await tap('dialog.career-welcome[open] [type=submit]');
  }
  if(process.env.GOTR_QA_FIXTURE==='1'){
   // Use the real app and input wiring, but a long neutral bout to keep
   // opponent effects out of the release and focus-loss measurements.
   await wait(()=>window.fighterPad&&app.engine.coach?.anatomy,null,90000);
   await p.evaluate(()=>{
    const e=app.engine;document.querySelectorAll('dialog[open]').forEach(d=>d.close());
    ringfighterGame.quick();const v=e.arena.fightView;v.match.roundSeconds=180;v.match.advance(3.01);
    const op=v.match.playerActor==='lion'?'rabbit':'lion';
    v.match.fighters[op].action=null;v.match.fighters[op].next=Infinity;
    e.cameraDirector.skipIntro?.();e.cameraDirector.setLock?.(true,true);
    e.cameraDirector.place(e.cameraDirector.follow(0,true));fighterPad.paint(true);
   });
   console.log('fixture: a long neutral bout with live controls');
  } else {
   await tap('dialog.first-menu[open] [data-entry=fight]');
   await tap('dialog.fight-dialog[open] [data-fight-preset=quick]');
   await wait(()=>!!app.engine.arena.fightView?.match,null,90000);
   console.log('selected Quick through normal touch menu');
   if(await p.evaluate(()=>app.engine.cameraDirector?.mode==='intro')){
    const canvas=await p.locator('#boxerCanvas').boundingBox();
    await p.touchscreen.tap(canvas.x+canvas.width*.5,canvas.y+canvas.height*.36);
   }
  }
  await p.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
  await wait(()=>app.engine.arena.fightView?.match?.phase==='round'&&fighterPad.shown,null,90000);
  console.log('bell; real control handlers active');
  const state=()=>p.evaluate(()=>{
   const {engine:e}=app,v=e.arena.fightView,me=v.controlTravel.actor,axis=v.screenAxis(1);
   return {sign:v.screenWalk,at:v.controlTravel.positions[me].dot(axis),keys:document.activeElement?.tagName,isPlaying:e.isPlaying};
  });
  const dir=sign=>wait(sign=>app.engine.arena.fightView.screenWalk===sign,sign,2500);
  await p.keyboard.down('ArrowLeft');await dir(-1);
  await p.keyboard.down('ArrowRight');await dir(1);
  await p.keyboard.up('ArrowRight');
  const revert=await state();
  assert.equal(revert.sign,-1,'Releasing the newer direction must restore the still-held earlier direction: '+JSON.stringify(revert));
  await p.keyboard.up('ArrowLeft');await dir(0);

  await p.keyboard.down('ArrowRight');await dir(1);
  await p.keyboard.down('ArrowLeft');await dir(-1);
  await p.keyboard.up('ArrowRight');
  assert.equal((await state()).sign,-1,'Releasing the older direction must not cancel the newer one');
  await p.keyboard.up('ArrowLeft');await dir(0);

  if(process.env.GOTR_TRACE_INPUT){
   await p.evaluate(()=>{
    const v=app.engine.arena.fightView,fn=v.setScreenWalk;
    window.inputTrace=[];
    v.setScreenWalk=function(...a){inputTrace.push(['walk',...a]);return fn.apply(this,a);};
    for(const t of ['pointerdown','pointerup','click','blur'])window.addEventListener(t,ev=>inputTrace.push([t,ev.detail,ev.pointerType,ev.sourceCapabilities?.firesTouchEvents,ev.target?.className]),true);
   });
  }
  const cdp=await p.context().newCDPSession(p);
  const point=await p.locator('#fighterPad .fp-arrow[data-dir=right]').evaluate(n=>{
   const r=n.getBoundingClientRect();
   const x=r.left+r.width/2,y=r.top+r.height/2;
   if(document.elementFromPoint(x,y)?.closest('.fp-arrow')!==n)throw Error('right arrow obstructed');
   return {x,y,id:7};
  });
  await p.keyboard.down('ArrowLeft');await dir(-1);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});await dir(1);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  if(process.env.GOTR_TRACE_INPUT)console.log(JSON.stringify(await p.evaluate(()=>inputTrace)));
  assert.equal((await state()).sign,-1,'Releasing the touch direction must restore a still-held opposite keyboard direction');
  await p.keyboard.up('ArrowLeft');await dir(0);
  await p.keyboard.down('ArrowLeft');await dir(-1);
  await p.keyboard.down('ArrowRight');await dir(1);
  await p.evaluate(()=>dispatchEvent(new Event('blur')));await dir(0);
  await p.keyboard.up('ArrowRight');await p.keyboard.up('ArrowLeft');await dir(0);

  const jab=p.locator('#fighterPad [data-pad=jab]');
  await wait(()=>{const m=app.engine.arena.fightView.match;return !m.fighters[m.playerActor]?.action&&!m.playerQueue.length;});
  let before=await p.evaluate(()=>fighterPad.log.length);
  const jabPoint=await jab.evaluate(n=>{const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,id:8};});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[jabPoint]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const orders=await p.evaluate(n=>fighterPad.log.slice(n).map(({control,source})=>({control,source})),before);
  assert.deepEqual(orders,[{control:'jab',source:'pad'}],'one actual touch must order only one jab');
  await wait(()=>{const m=app.engine.arena.fightView.match;return !m.fighters[m.playerActor]?.action&&!m.playerQueue.length;});
  before=await p.evaluate(()=>fighterPad.log.length);
  await jab.focus();await p.keyboard.press('Enter');
  const keys=await p.evaluate(n=>fighterPad.log.slice(n).map(({control,source})=>({control,source})),before);
  assert.deepEqual(keys,[{control:'jab',source:'key'}],'a focused punch remains accessible through Enter');
  assert.deepEqual(errors,[]);
  console.log('PASS both key orders, mixed touch release, focus-loss cleanup, one order per touch and Enter access');
 } finally {
  if(browser)await browser.close();
  server.closeAllConnections();await new Promise(r=>server.close(r));
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
