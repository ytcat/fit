'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:process.env.GOTR_QA_SHORT_ONLY?{width:568,height:320}:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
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
  if(process.env.GOTR_FIGHT_PNG){await p.screenshot({path:process.env.GOTR_FIGHT_PNG,timeout:120000});await p.locator('#fighterPad .fp-strike-face').screenshot({path:process.env.GOTR_FIGHT_PNG.replace('.png','-detail.png'),timeout:120000});}
  await p.evaluate(()=>{const r=app.engine.renderer;r.render=()=>{};r.compile=()=>{};});
  // A separate run may exercise only button layout + mitts after the
  // same build's natural Quick test already covered real fight movement.
  const layoutOnly=process.env.GOTR_QA_LAYOUT_ONLY==='1';
  let travel=null;
  console.log('native fixture ready');
  if(!layoutOnly){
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
  await wait(x=>{const v=app.engine.arena.fightView,c=v.controlTravel;return c.positions[c.actor].dot(fightProofAxis)>x+.47;},x.you).catch(async error=>{console.error({x,stalled:await snapshot(),log:await p.evaluate(()=>fighterPad.log.slice(-5))});throw error;});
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
  travel={player:right.you-left.you,rival:right.op-left.op};
  }
  for(const [width,height] of (process.env.GOTR_QA_SHORT_ONLY?[[568,320]]:[[393,852],[320,650],[360,780],[667,375],[844,390],[568,320]])){
   await p.setViewportSize({width,height});
   await wait(w=>innerWidth===w&&fighterPad.shown,width);
   for(const lang of ['en','he','ru']){
    await p.evaluate(lang=>{app.setLanguage(lang);fighterPad.paint(true);},lang);
    const box=await p.locator('#fighterPad .fp-strike-face').evaluate(face=>{
     const pad=face.closest('#fighterPad'),arc=face.parentElement,ring=arc.getBoundingClientRect(),d=pad.querySelector('.fp-dpad').getBoundingClientRect();
     const labels=[...face.querySelectorAll('button')].map(n=>n.querySelector('.fp-label').textContent);
     const buttons=[...face.querySelectorAll('button')].filter(n=>!n.hidden).map(n=>{const r=n.getBoundingClientRect(),label=n.querySelector('.fp-label');return {id:n.dataset.pad,color:getComputedStyle(n).getPropertyValue('--fp-c').trim(),w:r.width,h:r.height,x:r.left,y:r.top,right:r.right,bottom:r.bottom,
      iconKind:n.querySelector('.fp-fist-drawing')?.getAttribute('d'),trail:n.querySelector('.fp-fist-trail')?.getAttribute('d'),radius:getComputedStyle(n).borderTopLeftRadius,at:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.outerHTML?.slice(0,170),hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')===n,fits:label.scrollWidth<=label.clientWidth+1,glyph:!!n.querySelector('svg')};});
     const gap=Math.min(...buttons.flatMap((x,i)=>buttons.slice(i+1).map(y=>Math.hypot((y.x+y.w/2)-(x.x+x.w/2),(y.y+y.h/2)-(x.y+x.h/2))-(x.w+y.w)/2)));
     const b=pad.querySelector('#burstControl'),r=b.getBoundingClientRect(),bx=r.left+r.width/2,by=r.top+r.height/2;
     const burst={x:bx,y:by,w:r.width,h:r.height,stroke:getComputedStyle(b).borderRadius,location:b.parentElement.dataset.placement,stack:pad.dataset.special==='stack',shape:!!b.querySelector('.fp-special-art svg'),cap:document.elementFromPoint(bx,r.top+r.height*.80)?.closest('button')===b,
      stem:document.elementFromPoint(bx,r.top+r.height*.24)?.closest('button')===b,
      outside:document.elementFromPoint(r.left+r.width*.08,r.top+r.height*.18)?.closest('button')!==b,
      letter:b.querySelector('.burst-name').textContent,state:b.dataset.state,
      hit:document.elementFromPoint(bx,by)?.closest('button')===b,
      clearance:Math.min(...buttons.map(x=>Math.hypot(bx-x.x-x.w/2,by-x.y-x.h/2)-(x.w+r.width)/2))};
     return {burst,frame:!!pad.querySelector('.fp-frame path'), dirs:[...pad.querySelectorAll('.fp-arrow')].map(n=>{const r=n.getBoundingClientRect();return {w:r.width,h:r.height,x:r.left+r.width/2,y:r.top+r.height/2,top:r.top,clip:getComputedStyle(n).clipPath,hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')===n};}),arc:{left:ring.left,right:ring.right,bottom:ring.bottom},dRight:d.right,gap,buttons,labels,moveArrows:pad.querySelectorAll('.fp-dpad .fp-arrow svg').length};
    });
    assert.deepEqual(box.buttons.map(x=>x.id).sort(),['cross','hook','jab','uppercut']);
    const button=id=>box.buttons.find(x=>x.id===id);
    assert.deepEqual(['jab','hook','cross','uppercut'].map(id=>button(id).color),['#67e7f2','#ff6e64','#ffbc5f','#b98cff']);
    assert.ok(button('jab').y<button('hook').y&&button('uppercut').y>button('hook').y&&button('hook').x<button('jab').x&&button('cross').x>button('jab').x&&Math.abs(button('jab').x-button('uppercut').x)<1&&Math.abs(button('hook').y-button('cross').y)<1);
    assert.equal(new Set(box.buttons.map(x=>x.trail)).size,4);
    assert.ok(box.frame&&box.dirs.every(x=>x.w>=44&&x.h>=44&&x.hit&&x.clip.startsWith('polygon(')),JSON.stringify({width,height,lang,box}));
    assert.ok(box.buttons.every(x=>x.w>=51.9&&Math.abs(x.h-x.w)<.1&&x.hit&&x.fits&&x.glyph&&x.iconKind.includes('M13 11')&&x.radius==='50%'),JSON.stringify({width,height,lang,box}));
    assert.ok(Math.abs(button('jab').y-box.dirs[0].top)<.75,JSON.stringify({width,height,lang,box}));
    const b=box.burst;
    const result=JSON.stringify({width,height,lang,box});
    assert.ok(b.location==='between'&&b.hit&&b.letter==='Burst'&&b.x>box.dirs[3].x&&b.x<button('uppercut').x+button('uppercut').w/2,result);
    if(b.stack)assert.ok(b.shape&&b.cap&&b.stem&&b.outside&&b.h>=44&&Math.abs(b.h/b.w-84/116)<.02,result);
    else assert.ok(b.w>=47.9&&Math.abs(b.w-b.h)<.1&&b.stroke==='50%'&&Math.abs(b.y-box.dirs[3].y)<14&&b.clearance>=4.5,result);
    if(width===393)assert.ok(b.stack,'the reviewed portrait viewport uses the mirrored T pair');
    assert.ok(box.dRight+7<=box.arc.left&&box.arc.right<=width&&box.arc.bottom<=height&&box.gap>=6.9&&box.moveArrows===4,JSON.stringify({width,height,lang,box}));
    console.log('PASS layout',width,height,lang,'gap',box.gap.toFixed(1),JSON.stringify(box.buttons.map(({id,w,h})=>({id,w,h}))));
   }
  }
  await p.evaluate(()=>app.setLanguage('en'));
  await p.setViewportSize({width:393,height:852});
  await p.evaluate(()=>{const v=app.engine.arena.fightView,m=v.match;m.fighters[m.playerActor].burst.charge=1;window.burstControl.paint();});
  const burst=p.locator('#fighterPad .fp-burst-between #burstControl');
  await wait(()=>document.querySelector('#burstControl')?.dataset.state==='ready');
  await burst.tap();
  await wait(()=>{const m=app.engine.arena.fightView.match;return !!(m.fighters[m.playerActor].burst.order||m.fighters[m.playerActor].burst.run);});
  console.log('PASS native ready Burst tap requested the real match sequence');
  await p.evaluate(()=>ringfighterGame.startTraining({mode:'pads',play:true,duration:90}));
  await wait(()=>app.engine.targetMode==='pads'&&fighterPad.shown);
  for(const hand of ['jab','cross']){
   await wait(()=>!app.engine.player.current&&!app.engine.player.queue.length);
   await p.locator('#fighterPad [data-pad='+hand+']').tap();
   await wait(hand=>app.engine.player.current?.input===hand,hand);
  }
  assert.deepEqual(errors,[]);
  console.log(layoutOnly?'PASS native 18 layout combinations and separate mitt punches':
   'PASS native touch: 4 visibly distinct punches, right/left '+travel.player.toFixed(2)+'m, rival follows '+travel.rival.toFixed(2)+'m, both guards and separate mitt punches');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
