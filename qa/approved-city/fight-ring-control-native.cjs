'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded',timeout:120000});
  const wait=(f,a)=>p.waitForFunction(f,a,{timeout:90000,polling:65});
  await p.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]',{timeout:120000});
  const welcome=p.locator('dialog.career-welcome[open]');
  if(await welcome.count()){await welcome.locator('input[name=player]').fill('Ring Control QA');await welcome.locator('button[type=submit]').tap();}
  await wait(()=>window.fighterPad&&window.app?.engine?.coach?.anatomy);
  // Fixture sets a long quick bout and disables autonomous punching only to
  // isolate the real movement and guard input. The pursuit controller is live.
  await p.evaluate(()=>{
   const e=app.engine;document.querySelectorAll('dialog[open]').forEach(d=>d.close());
   ringfighterGame.quick();const v=e.arena.fightView;v.match.roundSeconds=180;v.match.advance(3.01);
   const op=v.match.playerActor==='lion'?'rabbit':'lion';v.match.fighters[op].action=null;v.match.fighters[op].next=Infinity;
   e.cameraDirector.skipIntro?.();e.cameraDirector.setLock?.(true,true);
   e.cameraDirector.place(e.cameraDirector.follow(0,true));fighterPad.paint(true);
  });
  await wait(()=>app.engine.arena.fightView.controlTravel&&fighterPad.shown);
  const palette=await p.locator('#fighterPad .fp-btn:visible').evaluateAll(nodes=>nodes.map(n=>[n.dataset.pad,getComputedStyle(n).getPropertyValue('--fp-c').trim(),n.getBoundingClientRect().width]));
  assert.deepEqual(palette.map(x=>x[0]).sort(),['cross','hook','jab','uppercut']);
  assert.equal(new Set(palette.map(x=>x[1])).size,4);assert.ok(palette.every(x=>x[2]>=44));
  if(process.env.GOTR_FIGHT_PNG)await p.screenshot({path:process.env.GOTR_FIGHT_PNG,timeout:120000});
  await p.evaluate(()=>{const r=app.engine.renderer;r.render=()=>{};r.compile=()=>{};});
  const cdp=await p.context().newCDPSession(p);
  const pointer=async(k)=>p.locator('#fighterPad .fp-dpad').evaluate((n,k)=>{const r=n.getBoundingClientRect(),d={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[k];return{x:r.x+r.width*(.5+.30*d[0]),y:r.y+r.height*(.5+.30*d[1]),id:1};},k);
  const start=async k=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[await pointer(k)]});
  const stop=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const snapshot=()=>p.evaluate(()=>{
   const v=app.engine.arena.fightView,c=v.controlTravel,you=c.actor,op=you==='lion'?'rabbit':'lion';
   const axis=window.fightProofAxis??=v.screenAxis(1);return {you:c.positions[you].dot(axis),op:c.positions[op].dot(axis),gap:c.positions[you].distanceTo(c.positions[op]),held:v.screenWalk};
  });
  const x=await snapshot();await start('right');
  await wait(x=>{const v=app.engine.arena.fightView,c=v.controlTravel;return c.positions[c.actor].dot(fightProofAxis)>x+.47;},x.you);
  await stop();await wait(()=>{const v=app.engine.arena.fightView;return !v.screenWalk&&!v.controlTravel.steps[v.controlTravel.actor];});
  const right=await snapshot();
  await start('left');
  await wait(x=>{const v=app.engine.arena.fightView,c=v.controlTravel;return c.positions[c.actor].dot(fightProofAxis)<x-1.00;},right.you).catch(async error=>{console.error({x,right,stalled:await snapshot(),log:await p.evaluate(()=>fighterPad.log.slice(-6))});throw error;});
  await stop();await wait(()=>{const v=app.engine.arena.fightView;return !v.screenWalk&&!v.controlTravel.steps[v.controlTravel.actor];});
  const left=await snapshot();
  assert.ok(right.you-left.you>=1 && right.op-left.op>.20,JSON.stringify({x,right,left}));
  assert.ok(left.gap>1.25&&left.gap<2.6,'opponent pursues without stacking fighters');
  for(const [direction,input] of [['up','high_guard'],['down','body_guard']]){
   await start(direction);
   await wait(input=>{const m=app.engine.arena.fightView.match;return m.fighters[m.playerActor].action?.input===input;},input);
   await stop();
  }
  for(const [button,action] of [['jab','jab'],['cross','cross'],['hook','hook'],['uppercut','uppercut']]){
   await wait(()=>{const m=app.engine.arena.fightView.match;return !m.fighters[m.playerActor].action&&!m.playerQueue.length;});
   await p.locator('#fighterPad [data-pad='+button+']').tap();
   await wait(a=>{const m=app.engine.arena.fightView.match;return (m.fighters[m.playerActor].action?.input||'').endsWith(a);},action);
  }
  await p.evaluate(()=>ringfighterGame.startTraining({mode:'pads',play:true,duration:90}));
  await wait(()=>app.engine.targetMode==='pads'&&fighterPad.shown);
  for(const hand of ['jab','cross']){
   await wait(()=>!app.engine.player.current&&!app.engine.player.queue.length);
   await p.locator('#fighterPad [data-pad='+hand+']').tap();
   await wait(hand=>app.engine.player.current?.input===hand,hand);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS native touch: 4 visibly distinct punches, right/left '+(right.you-left.you).toFixed(2)+'m, rival follows '+(right.op-left.op).toFixed(2)+'m, both guards and separate mitt punches');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
