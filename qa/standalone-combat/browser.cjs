'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{const server=await serve();const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'}),errs=[];
 p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low&ringlab=6&finish=cyclone_hook',{waitUntil:'domcontentloaded'});
 await p.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]',{timeout:110000});
 if(await p.locator('dialog.career-welcome[open]').count()){await p.locator('dialog.career-welcome[open] input[name=player]').fill('Guest');await p.locator('dialog.career-welcome[open] button[type=submit]').tap();}
 const guiOnly=process.env.GOTR_GUI_ONLY==='1';
 if(guiOnly)await p.evaluate(()=>{const e=app.engine;e.renderer.render=()=>{};});
 await p.locator('dialog.first-menu[open] [data-entry=fight]').tap();await p.locator('dialog.fight-dialog[open] [data-fight-preset=quick]').tap({timeout:90000});
 console.log('real menu entry');
 const state=()=>p.evaluate(()=>{const e=app.engine,v=e.arena.fightView,m=v.match,y=m.playerActor,o=y==='lion'?'rabbit':'lion';return {draws:e.renderer.info.render.calls,width:v.ring.scale.x,phase:m.phase,foe:m.fighters[o].condition,locked:m.finisherState(y).status,hidden:v.referee.root.visible===false,ga:m.manualGap}});
 await p.waitForFunction(gui=>app.engine.arena.fightView?.match?.phase==='intro'&&(gui||app.engine.renderer.info.render.calls>0),guiOnly,{timeout:60000,polling:100});
 const pre=await state();console.log('natural rendered intro',pre);
 if(!guiOnly)assert.ok(pre.draws>0);assert.equal(pre.width,1.15);assert.equal(pre.foe,100);assert.equal(pre.locked,'none');assert.equal(pre.hidden,false,'the referee is visible before the opening bell');
 await p.evaluate(()=>{const e=app.engine;e.renderer.render=()=>{};e.speed=0;e.animTime=3.13;e.arena.fightView.update(3.13);});
 console.log('real bell model',await state());assert.ok(!(await state()).hidden);
 await p.evaluate(()=>{const e=app.engine,v=e.arena.fightView,m=v.match,y=m.playerActor,o=y==='lion'?'rabbit':'lion';m.finisherOwned[y]=['sunday_punch'];m.fighters[o].condition=16;m.fighters[o].next=120;m.fighters[o].action=null;v.controlTravel.positions[y].set(-.825,0,0);v.controlTravel.positions[o].set(.825,0,0);v.controlTravel.steps={};v.footPlants={};v.pose();v.distanceGuide();window.fighterPad.paint(true);});
 assert.equal((await state()).locked,'healthy');
 await p.evaluate(()=>{const m=app.engine.arena.fightView.match;m.requestPlayerMove({move:'cross',target:'body',input:'cross'});});
 // Fixed-step fixtures advance game time while preserving real input and collider.
 await p.evaluate(()=>{const e=app.engine,v=e.arena.fightView;e.animTime=Math.max(e.animTime,v.match.time+1.32);v.update(e.animTime);window.fighterPad.paint(true);});
 console.log('real swept body opening',await state());assert.equal((await state()).locked,'ready');
 const fin=p.locator('#fighterPad .fp-finisher');await fin.tap({timeout:20000});
 const sequence=await p.evaluate(()=>[...app.engine.arena.fightView.match.finisherChallenge.sequence]);
 const cue=p.locator('.sp-challenge');await cue.waitFor({state:'visible'});
 assert.equal(await cue.locator('.sp-challenge-step .sp-challenge-fist').count(),4);
 await p.locator('#fighterPad [data-pad='+ (sequence[0]==='jab'?'cross':'jab')+']').tap();
 await p.waitForSelector('.sp-challenge[data-status=wrong]');
 assert.equal(await cue.locator('.sp-challenge-step').count(),4);
 assert.equal(await cue.locator('.sp-challenge-step').first().evaluate(n=>getComputedStyle(n).getPropertyValue('--cue').trim()),'#ff978f');
 console.log('native tap incorrect sequence, all red');
 await p.evaluate(()=>{const e=app.engine,v=e.arena.fightView;e.animTime=Math.max(e.animTime,v.match.time+1);v.update(e.animTime);window.fighterPad.paint(true);});
 await fin.tap({timeout:20000});
 await p.locator('#fighterPad [data-pad='+sequence[0]+']').tap();
 await p.waitForSelector('.sp-challenge-step[data-step=passed]');
 for(const move of sequence.slice(1))await p.locator('#fighterPad [data-pad='+move+']').tap();
 await p.waitForSelector('.sp-challenge[data-status=ready]');
 console.log('native tap correct full sequence, highlighted/pulse');
 assert.deepEqual(errs,[]);
} finally {await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
