'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const p=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{localStorage.setItem('gotr.adv.nointro','1');localStorage.setItem('gotr-burst-tip','1');});
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.ringfighterGame && app.engine.coach?.anatomy && window.SuperPunchFilm,null,{timeout:85000});
  await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());if(!app.engine.career.store.current())app.engine.career.store.create('Combined review QA');const r=ringfighterGame.store.gameAction({type:'venue',venueId:'championship'});if(r.ok)ringfighterGame.apply?.();ringfighterGame.startFight({watch:false,rounds:1,roundSeconds:60,restSeconds:0,seed:5});});
  await p.evaluate(()=>{
   const e=app.engine,v=e.arena.fightView,m=v.match;e.isPlaying=true;e.speed=0;
   const tick=()=>{if(e.cameraDirector?.holdsClock)e.cameraDirector.skipIntro?.();e.animTime+=1/60;const f=e.arena.update(e.animTime,e.technique,e.currentAnim);e.career?.onFrame?.(f,1/60);e.world?.update?.(e.animTime,e.arena?.mode||'none');};
   const row=e.renderer.render;e.renderer.render=()=>{};try{for(let i=0;i<600&&(m.phase!=='round'||m.roundTime<.30);i++)tick();}finally{e.renderer.render=row;}
   if(m.phase!=='round')throw Error('not in round: '+m.phase);
   const a=m.playerActor||'lion',o=a==='lion'?'rabbit':'lion';m.finisherOwned[a]=['sunday_punch'];m.fighters[o].condition=18;m.fighters[a].burst.charge=1;m.roundTime=49;
  });
  const result=await p.waitForFunction(()=>{
   const d=document.getElementById('fighterPad'),a=d?.querySelector('.fp-finisher'),b=d?.querySelector('#burstControl');
   if(!(d?.dataset.special==='stack'&&a&&!a.hidden&&!a.disabled&&a.dataset.state==='ready'&&b?.dataset.state==='ready'&&b.querySelector('.fp-special-art svg')))return false;
   const r=a.getBoundingClientRect(),s=b.getBoundingClientRect();
   const h=(b,r,x,y)=>document.elementFromPoint(r.x+x*r.width,r.y+y*r.height)?.closest('button')===b;
   return {fin:[r.x,r.y,r.width,r.height],burst:[s.x,s.y,s.width,s.height],gold:a.querySelector('.fp-special-art text')?.getAttribute('fill'),glove:!!a.querySelector('#superGloveArt'),
    hits:[h(a,r,.5,.22),h(a,r,.5,.62),h(b,s,.5,.22),h(b,s,.5,.78)],gap:s.top-r.bottom};
  },null,{timeout:55000}).then(x=>x.jsonValue());
  assert.equal(result.gold,'#fff2cc');assert.ok(result.glove);assert.ok(result.hits.every(Boolean));
  assert.ok(Math.abs(result.fin[0]-result.burst[0])<.1&&Math.abs(result.fin[2]-result.burst[2])<.1&&result.gap>=8,JSON.stringify(result));
  if(process.env.GOTR_COMBINED_SHOT)await p.screenshot({path:process.env.GOTR_COMBINED_SHOT,timeout:60000});
  if(process.env.GOTR_CAPTURE_ONLY==='1'){console.log('PASS actual playable controls screenshot',JSON.stringify(result));return;}
  // Keep the actual input, request rules and match; suppress only expensive software drawing after capturing them.
  await p.evaluate(()=>{const e=app.engine;e.renderer.render=()=>{};e.renderer.compile=()=>{};});
  await p.touchscreen.tap(result.fin[0]+result.fin[2]/2,result.fin[1]+result.fin[3]*.23);
  await p.waitForFunction(()=>fighterPad.log?.some(x=>x.control==='finisher'&&x.ok),null,{timeout:10000});
  assert.equal(await p.evaluate(()=>fighterPad.log.filter(x=>x.control==='finisher').length),1);
  assert.deepEqual(errors,[]);
  console.log('PASS actual gold Super Punch tap, mirrored physical hit targets and one real finisher request',JSON.stringify(result));
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
