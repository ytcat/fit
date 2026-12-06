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
  const artwork=await p.evaluate(async()=>{
   const keys=[...document.querySelectorAll('#fighterPad .fp-face .fp-arrow,#fighterPad .fp-strike-face .fp-btn:not([hidden])')];
   return Promise.all(keys.map(async key=>{
    const name=key.dataset.dir||key.dataset.pad,style=getComputedStyle(key,'::before').backgroundImage;
    const img=new Image();img.src=new URL('assets/controls/fight/'+name+'.webp',location.href);
    await img.decode();
    return {name,width:img.naturalWidth,height:img.naturalHeight,attached:style.includes('/assets/controls/fight/'+name+'.webp')};
   }));
  });
  assert.equal(artwork.length,8,'four directions and four punches have bitmap art');
  assert.ok(artwork.every(x=>x.attached&&x.width===168&&x.height===168),JSON.stringify(artwork));
  const legends=await p.evaluate(()=>[...document.querySelectorAll('#fighterPad .fp-face .fp-arrow,#fighterPad .fp-strike-face .fp-btn:not([hidden])')].map(k=>({
   text:k.querySelector('.fp-cap,.fp-label').textContent,icon:k.querySelector('.fp-action-icon')?.innerHTML,
   joined:getComputedStyle(k.parentElement,'::before').clipPath.startsWith('polygon')
  })));
  assert.deepEqual(legends.map(k=>k.text).sort(),['Body guard','Cross','Head guard','Hook','Jab','Left','Right','Uppercut']);
  assert.ok(legends.every(k=>k.icon&&k.joined)&&new Set(legends.map(k=>k.icon)).size===8,'each action has its own pictogram, label and shared base');
  if(process.env.GOTR_FIGHT_PNG)await p.screenshot({path:process.env.GOTR_FIGHT_PNG,timeout:120000});
  await p.evaluate(()=>{const r=app.engine.renderer;r.render=()=>{};r.compile=()=>{};});
  const cdp=await p.context().newCDPSession(p);
  const pointer=async k=>p.locator('#fighterPad .fp-arrow[data-dir='+k+']').evaluate(n=>{
   const r=n.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);
   if(hit?.closest('.fp-arrow')!==n)throw Error('Arrow is obstructed: '+n.dataset.dir+' by '+hit?.className);
   return {x,y,id:1};
  });
  const start=async k=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[await pointer(k)]});};
  const stop=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const snapshot=()=>p.evaluate(()=>{
   const v=app.engine.arena.fightView,c=v.controlTravel,you=c.actor,op=you==='lion'?'rabbit':'lion';
   const axis=window.fightProofAxis??=v.screenAxis(1);return {you:c.positions[you].dot(axis),op:c.positions[op].dot(axis),gap:c.positions[you].distanceTo(c.positions[op]),held:v.screenWalk};
  });
  const x=await snapshot();await start('right');
  // Walk far enough from the left wall for a full metre on reversal; the
  // responsive art may change the exact time a previous touch release lands.
  await wait(x=>{const v=app.engine.arena.fightView,c=v.controlTravel;return c.positions[c.actor].dot(fightProofAxis)>x+.68;},x.you).catch(async error=>{console.error({x,stalled:await snapshot(),log:await p.evaluate(()=>fighterPad.log.slice(-5))});throw error;});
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
  // A thumb keeps its own pointer capture. Pressing Jab with a second
  // thumb must not release the opposite movement key or create two punches.
  await wait(()=>{const m=app.engine.arena.fightView.match;return !m.fighters[m.playerActor].action&&!m.playerQueue.length;});
  const thumbR=await pointer('right'),keyJ=await p.locator('#fighterPad [data-pad=jab]').boundingBox();
  if(!keyJ)throw Error('No Jab tap region');
  const otherThumb={x:keyJ.x+keyJ.width/2,y:keyJ.y+keyJ.height/2,id:2};
  const count=await p.evaluate(()=>fighterPad.log.length);
  try{
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[thumbR]});
   await wait(()=>app.engine.arena.fightView.screenWalk===1);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[thumbR,otherThumb]});
   await wait(count=>fighterPad.log.slice(count).some(v=>v.control==='jab'&&v.ok&&v.source==='pad'),count);
   assert.equal(await p.evaluate(()=>app.engine.arena.fightView.screenWalk),1,'the Jab finger must not release the movement finger');
  }finally{await stop();}
  await wait(()=>!app.engine.arena.fightView.screenWalk&&!app.engine.arena.fightView.controlTravel.steps[app.engine.arena.fightView.controlTravel.actor]);
  const simultaneous=await p.evaluate(count=>fighterPad.log.slice(count).filter(v=>v.control==='jab'&&v.ok),count);
  assert.equal(simultaneous.length,1,JSON.stringify(simultaneous));
  console.log('PASS independent two-thumb walk + Jab, one punch, no walk after release');
  // A system gesture/aborted touch cancels rather than ending the pointer.
  // Verify real DOM pointercancel and then that a fresh thumb swipe works.
  await p.evaluate(()=>{
   window.fightCancelledTouches=0;
   document.addEventListener('pointercancel',()=>window.fightCancelledTouches++,{capture:true});
  });
  await start('left');
  await wait(()=>app.engine.arena.fightView.screenWalk===-1);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  await wait(()=>window.fightCancelledTouches>0&&!app.engine.arena.fightView.screenWalk&&
   !app.engine.arena.fightView.controlTravel.steps[app.engine.arena.fightView.controlTravel.actor]);
  await start('right');
  await wait(()=>app.engine.arena.fightView.screenWalk===1);
  await stop();
  await wait(()=>!app.engine.arena.fightView.screenWalk);
  console.log('PASS native cancelled movement releases, new thumb works without reopening the fight');
  for(const [width,height] of [[393,852],[320,650],[667,375]]){
   await p.setViewportSize({width,height});
   await wait(w=>innerWidth===w&&fighterPad.shown,width);
   const box=await p.locator('#fighterPad .fp-strike-face').evaluate(face=>{
    const pad=face.closest('#fighterPad'),arc=face.parentElement,ring=arc.getBoundingClientRect(),d=pad.querySelector('.fp-dpad').getBoundingClientRect();
    return {arc:{left:ring.left,right:ring.right,bottom:ring.bottom},dRight:d.right,round:getComputedStyle(arc).borderRadius,sizes:[ring.width,ring.height,d.width,d.height],
     arrows:[...pad.querySelectorAll('.fp-dpad .fp-arrow')].map(n=>{const r=n.getBoundingClientRect();return [r.width, document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')===n];}),
     buttons:[...face.querySelectorAll('button')].filter(n=>!n.hidden).map(n=>{const r=n.getBoundingClientRect(),label=n.querySelector('.fp-label');return [n.dataset.pad,getComputedStyle(n).getPropertyValue('--fp-c').trim(),r.width,
      document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')===n,label.scrollWidth<=label.clientWidth+1];})};
   });
   assert.deepEqual(box.buttons.map(x=>x[0]).sort(),['cross','hook','jab','uppercut']);
   assert.equal(new Set(box.buttons.map(x=>x[1])).size,4);
   const minKey=width===393?69:width===320?60:60;
   assert.ok(box.buttons.every(x=>x[2]>=minKey&&x[3]&&x[4])&&box.arrows.length===4&&box.arrows.every(x=>x[0]>=minKey&&x[1]),JSON.stringify({width,height,box}));
   assert.ok(box.round==='0px'&&Math.max(...box.sizes)-Math.min(...box.sizes)<.1&&box.dRight<box.arc.left&&box.arc.right<=width&&box.arc.bottom<=height,JSON.stringify({width,height,box}));
  }
  await p.setViewportSize({width:393,height:852});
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
