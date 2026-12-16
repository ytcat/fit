'use strict';
/* Exact old/new capture through the real Adventure First Brick objective. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs'),{CareerStore}=require('../../career-progress.js');
const base=process.env.HUD_BASE||'4710b59f1e272d22223e013d9750a2cfd06126b7';
const modes=process.argv[3]==='after'?['after']:['before','after'];
const out=path.resolve(process.argv[2]||'qa/stage-hud/out-brick');
const files=['adventure/oldtown.js','modes-menu.js','stage-hud.css','fighter-pad.js','fight-presentation.js'];
fs.mkdirSync(out,{recursive:true});
function read(probe){
  if(probe){
    const e=app.engine,v=e.arena.fightView,m=v.match;
    if(probe.lang){app.setLanguage(probe.lang);AdventureOldTown.run?.ui?.refresh?.();}
    m.roundTime=probe.countdown?51:3;
    fightUI.render(v);
    if(!probe.countdown) {fighterPad.guardTip(true);GameModes.paint();}
  }
  const stage=document.getElementById('stageContainer'),S=stage.getBoundingClientRect();
  const selectors={objective:'#advGoal',text:'#advGoal .adv-goal-text',quit:'#advGoal .adv-goal-quit',guide:'.fp-guard-tip',
    band:'#storyFightHud .story-fight-guide', round:'#fightHud',clock:'#fightHud .fight-hud-clock',announcement:'.bout-announcement',pad:'#fighterPad .fp-dpad',high:'#fighterPad [data-dir=up]',low:'#fighterPad [data-dir=down]',
    left:'#fighterPad [data-dir=left]',right:'#fighterPad [data-dir=right]',jab:'#fighterPad [data-pad=jab]',
    cross:'#fighterPad [data-pad=cross]',hook:'#fighterPad [data-pad=hook]',uppercut:'#fighterPad [data-pad=uppercut]',pause:'#playBtn',lock:'#camLock',auto:'#gameModes .gm-tool-auto',station:'#gameModes .gm-tool-station',options:'#gameModes .gm-fab'};
  const data=Object.fromEntries(Object.entries(selectors).map(([id,selector])=>{
    const el=document.querySelector(selector);
    if(!el||el.hidden||!el.checkVisibility({checkVisibilityCSS:true}))return [id,null];
    const b=el.getBoundingClientRect();if(!b.width||!b.height)return [id,null];
    const hit=el.tagName==='BUTTON'?el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)):null;
    return [id,{b:[b.x-S.x,b.y-S.y,b.width,b.height].map(n=>Math.round(n*100)/100),text:el.innerText.trim(),hit}];
  }));
  const cross=(a,b)=>!!(a&&b&&a.b[0]<b.b[0]+b.b[2]-.6&&a.b[0]+a.b[2]>b.b[0]+.6&&a.b[1]<b.b[1]+b.b[3]-.6&&a.b[1]+a.b[3]>b.b[1]+.6);
  const hit=[];
  for(const label of ['objective','guide','announcement'])for(const other of ['round','auto','station','options','pad','jab','cross','hook','uppercut','pause','lock'])
    if(cross(data[label],data[other]))hit.push([label,other]);
  for(const label of ['guide','announcement'])if(cross(data[label],data.objective))hit.push([label,'objective']);
  const match=app.engine.arena.fightView.match;
  return {view:[innerWidth,innerHeight],stage:[S.width,S.height],phase:match.phase,t:match.roundTime,controls:!!app.engine.player.enabled,
    lobby:document.querySelector('#gameModes')?.parentElement?.id,lang:app.lang,dir:getComputedStyle(document.querySelector('#advGoal')).direction,
    goalLang:document.querySelector('#advGoal').lang,kind:document.querySelector('.bout-announcement').dataset.kind,data,hit};
}
(async()=>{
 const mem=new Map(),store=new CareerStore({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)});
 await store.withWrite(()=>store.create('Brick HUD QA'));
 for(const step of ['dream_arrival','dream_gym_talk'])assert.ok((await store.actionAsync({type:'adventure',adventure:'story',step})).ok);
 const s=await serve();
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||undefined,
    args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
  for(const variant of modes){
   const p=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block'}),errors=[];
   p.on('pageerror',e=>{errors.push(e.message);console.warn(variant,'page error:',e.stack||e.message);});
   p.on('console',m=>{if(m.type()==='warning'&&m.text().startsWith('adventure'))console.warn(variant,m.text());});
   if(variant==='before')for(const f of files){
     const body=execFileSync('git',['show',base+':'+f],{encoding:'utf8'});
     await p.route('**/'+f+'*',r=>r.fulfill({contentType:f.endsWith('.css')?'text/css':'text/javascript',body}));
   }
   await p.addInitScript(({key,value})=>{
      Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
      localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');localStorage.setItem('gotr.adv.nointro','1');
   },{key:store.key,value:mem.get(store.key)});
   await p.goto('http://127.0.0.1:'+s.address().port+'/?gfx=low&brickHUD=1',{waitUntil:'domcontentloaded',timeout:85000});
   await p.waitForFunction(()=>window.ringfighterGame?.store.current()&&window.app?.engine?.renderer&&window.fighterPad&&window.GameModes,null,{timeout:90000});
   // This seeded fixture invokes the story beat directly instead of entering Adventure.
   assert.ok(await p.evaluate(()=>app.engine.ensureTrainingBoxer()),'initialize the seeded fight fixture on demand');
   await p.waitForFunction(()=>!!window.app?.engine?.coach?.anatomy,null,{timeout:90000});
   const shown=await p.evaluate(()=>{
      const g=ringfighterGame,store=g.store,id=StoryFlow.state(store.game(),1).current.id;
      if(id!=='first_brick')return id;
      // Headless only: throttle the expensive WebGL surface while retaining
      // the shipped camera/HTML, real match loop, event handlers and canvas.
      const R=app.engine.renderer, render=R.render.bind(R); let framesAt=-1000;
      R.shadowMap.enabled=false;R.setPixelRatio(.72);
      R.render=(scene,camera)=>{const t=performance.now();if(t-framesAt<1100)return;framesAt=t;return render(scene,camera);};
      window.StoryScenes?.stop?.();g.close();document.querySelectorAll('dialog[open]').forEach(d=>d.close());
      const ctx={store,startFight:g.startFight,startTraining:g.startTraining,change:async a=>{const r=await store.actionAsync(a);if(r.ok)g.apply?.();return r.ok;}};
      return AdventureOldTown.before(ctx,id,{walked:true});
   });
   assert.equal(shown,true);
   await p.locator('#sfBeat .sf-beat-main').tap({timeout:30000});
   console.log(variant, 'actual First Brick objective tapped');
   await p.waitForFunction(()=>AdventureOldTown.run?.id==='first_brick'&&app.engine.arena.fightView?.match,null,{timeout:30000,polling:200}).catch(async err=>{
     console.error(variant,'start diagnostics',await p.evaluate(()=>({run:AdventureOldTown.run?.id,target:app.engine.targetMode,route:!!document.querySelector('#sfBeat'),venue:ringfighterGame.store.game().venue,playing:app.engine.isPlaying,pad:fighterPad.shown,dialogs:[...document.querySelectorAll('dialog[open]')].map(x=>x.className)})));throw err;
   });
   console.log(variant,'actual match ready');
   if (variant==='after') assert.equal(await p.locator('#advGoal .adv-goal-quit').count(),0,'First Brick has no map-exit button');
   await p.evaluate(()=>fighterPad.paint(true));
   // Skip only the optional camera intro. Headless software forfeits too much
   // of the transient tutorial if we wait for its dropped render frames.
   await p.evaluate(()=>{
     const e=app.engine,v=e.arena.fightView,m=v.match;
     e.cameraDirector?.skipIntro?.();
     for(let i=0;i<10&&m.phase==='intro';i++)m.advance(.5);
     m.roundTime=3;fightUI.render(v);fighterPad.guardTip(true);
   });
   console.log(variant,'forced display of exact guard opening state');
   await p.waitForFunction(()=>app.engine.arena.fightView.match.phase==='round'&&document.querySelector('.fp-guard-tip')?.checkVisibility({checkVisibilityCSS:true}),null,{timeout:18000,polling:200});
   const start=await p.evaluate(read,{lang:'en'});
   assert.match(start.data.guide?.text||'',variant==='before'?/Hold Guard/:/Hold ↑ to block/,JSON.stringify(start));
   assert.match(start.data.objective?.text||'',/Box one round with Brick/);
   const shot=async (name,guide=true)=>{
     if(guide)await p.evaluate(()=>{clearInterval(window.__hudTipCapture);fighterPad.guardTip(true);window.__hudTipCapture=setInterval(()=>fighterPad.guardTip(true),1100);});
     await p.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:90,timeout:25000});
     if(guide)await p.evaluate(()=>clearInterval(window.__hudTipCapture));
   };
   await shot(variant+'-en-native-393x852');
   console.log(variant,'real opening tutorial and story goal',JSON.stringify({goal:start.data.objective.b,guide:start.data.guide.b,clock:start.data.clock.text,collision:start.hit}));
   if(variant==='before'){
     assert.ok(start.hit.some(pair=>pair.join(':')==='guide:objective'),'reproduce the reported live overlap in the unmodified app');
     fs.writeFileSync(path.join(out,'before.json'),JSON.stringify(start,null,2)+'\n');
     await p.close();continue;
   }
   assert.deepEqual(start.hit,[]);
   assert.equal(await p.locator('#advGoal .adv-goal-quit').count(),0,'no immediate map exit during First Brick');
   const guard=await p.locator('#fighterPad [data-dir=up]').boundingBox(),session=await p.context().newCDPSession(p);
   assert.ok(guard&&start.data.high?.hit&&start.data.low?.hit,'both directional guards are visible and tappable');
   const logAt=await p.evaluate(()=>fighterPad.log.length);
   const x=guard.x+guard.width/2,y=guard.y+guard.height/2;
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:42}]});
   await p.waitForTimeout(220);
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   const realGuard=await p.evaluate(at=>fighterPad.log.slice(at).filter(o=>o.control==='up'&&o.id==='high_guard'&&o.ok).length,logAt);
   assert.ok(realGuard>0,'real touch Guard reaches normal pad input');
   const rows=[];
   for(const [w,h] of [[393,852],[375,667],[320,568]])for(const lang of ['en','he','ru']){
     await p.setViewportSize({width:w,height:h});
     const tip=await p.evaluate(read,{lang});
     assert.equal(tip.goalLang,lang);
     console.log(variant,lang,w,h,'guide layout',JSON.stringify({hits:tip.hit,story:tip.lobby,tip:tip.data.guide?.b,tools:tip.data.options?.b}));
     assert.deepEqual(tip.hit,[]);
     assert.ok(tip.data.clock?.text&&tip.controls&&tip.lobby==='storyFightHud');
     assert.equal(tip.dir,'ltr');
     const upper=tip.data.round.b[1]+tip.data.round.b[3];
     assert.ok(tip.data.objective.b[1]>upper+2,'goal starts below actual clock');
     assert.ok(tip.data.guide.b[1]>=tip.data.objective.b[1]+tip.data.objective.b[3]+1,'guide lives on a different row');
     assert.ok(['auto','high','low','left','right','jab','cross','hook','uppercut'].every(key=>tip.data[key]?.hit),'all controls remain hit-testable');
     assert.ok(tip.data.guide.b[0]+tip.data.guide.b[2]<tip.data.auto.b[0]-2);
     if((w===393&&lang==='he')||(w===375&&lang==='ru'))await shot(`after-${lang}-${w}x${h}-guide`);
     // Drive the real presentation at an exact last-seconds state, with no
     // change to the game clock logic. Restore immediately for the other rows.
     const end=await p.evaluate(read,{countdown:true});
     assert.deepEqual(end.hit,[]);
     assert.equal(end.kind,'countdown');assert.equal(end.data.guide,null);
     for(const k of ['objective','round','auto','band'])
       assert.deepEqual(end.data[k].b,tip.data[k].b,k+' does not move when the tutorial is replaced by the countdown');
     if(w===375&&lang==='ru')await shot('after-ru-375x667-countdown',false);
     rows.push({lang,w,h,tip,end});
   }
   await p.setViewportSize({width:393,height:852});
   const live=await p.evaluate(read,{lang:'en'});
   assert.equal(live.data.pause,null,'Pause is not a live fight control');
   assert.equal(live.data.station,null,'Station settings stay out of the bout');
   assert.equal(live.data.options,null,'The overflow menu stays out of the bout');
   // Use the real menu exit, which stops the fight engine as well as
   // removing its story HUD. Calling leave() alone leaves the view ticking.
   const profile=await p.evaluate(()=>ringfighterGame.store.current().id);
   assert.ok(await p.evaluate(()=>GameMainMenu.options()),'open the production player menu');
   await p.locator('dialog.game-player-options [data-option=home]').tap({timeout:25000});
   await p.waitForFunction(()=>!AdventureOldTown.run&&!document.querySelector('#storyFightHud')&&app.engine.targetMode!=='fight'&&!!document.querySelector('dialog.first-menu[open]'),null,{timeout:25000});
   assert.equal(await p.evaluate(()=>ringfighterGame.store.current().id),profile,'leaving does not replace the saved profile');
   const normal=await p.evaluate(()=>({tools:document.getElementById('gameModes').parentElement===document.body,
     guide:document.querySelector('.fp-guard-tip').parentElement.id,announcement:document.querySelector('.bout-announcement').parentElement.id}));
   assert.deepEqual(normal,{tools:true,guide:'stageContainer',announcement:'stageContainer'});
   assert.deepEqual(errors,[]);
   fs.writeFileSync(path.join(out,'after.json'),JSON.stringify({start,realGuard,rows,live,normal,errors},null,2)+'\n');
   console.log('PASS actual First Brick objective button, real high-guard touch, 9 mobile language/layout pairs, countdown, hidden secondary controls and HUD cleanup on leaving');
   await p.close();
  }
 }finally{await browser?.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
