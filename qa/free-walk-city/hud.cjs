/* GOTR-0136: actual touchscreen action and the existing Chapter 1 ticket gates. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve,boot}=require('./serve.cjs');
(async()=>{
 const s=await serve(), b=await chromium.launch({args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await boot(p,'http://127.0.0.1:'+s.address().port,'en','Walk Controls QA');
  const step='dream_gym_talk';
  const prepared=await p.evaluate(step=>{
   const g=ringfighterGame,ctx={store:g.store,startFight:g.startFight,startTraining:g.startTraining,change:a=>{const r=g.store.gameAction(a);if(r.ok)g.apply?.();return r.ok;}};
   for(const id of AdventureProgress.dreamSteps){if(id===step)break;if(!AdventureProgress.dreamDone(g.store.game(),id))AdventureOldTown.devSkip(ctx,id);}
   document.querySelectorAll('dialog[open]').forEach(d=>d.close());AdventureOldTown.closeBeat();
   window.__calls=[];const original=AdventureOldTown.start;
   AdventureOldTown.start=(ctx,id)=>{__calls.push(id);return original(ctx,id);};
   return FreeWalk.storyWalk();
  },step);
  assert.equal(prepared?.step,step);
  const open=async()=>{await p.evaluate(step=>FreeWalk.open({walk:step}),step);await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:150000});};
  await open();
  const hud=p.locator('.free-walk[open]');const go=hud.locator('.fw-skip'),run=hud.locator('.fw-run');
  await go.waitFor({state:'visible',timeout:15000});
  assert.equal(await hud.locator('.fw-hud,.fw-title').count(),0);
  assert.ok((await hud.locator('.fw-zoom').boundingBox()).y<(await run.boundingBox()).y);
  const out=process.argv[2];if(out) fs.mkdirSync(out,{recursive:true});
  for(const [l,expected] of [['he',['ריצה','הגעה ליעד']],['ru',['Бег','К цели']],['en',['Run','Go to destination']]]){
    await p.evaluate(l=>app.setLanguage(l),l);
    assert.deepEqual([await run.textContent(),await go.textContent()],expected);
    assert.equal(await hud.evaluate(d=>getComputedStyle(d).direction),'ltr');
    const a=await hud.locator('.fw-nav').boundingBox(),c=await go.boundingBox();
    assert.ok(a.x+a.width<c.x||a.y+a.height<c.y||c.y+c.height<a.y,'objective should not be covered by destination button');
    if(out) await p.screenshot({path:path.join(out,'hud-'+l+'.png')});
  }
  const controlled=await p.evaluate(()=>{
    const t=FreeWalk.qa.town, C=FreeWalkCore, E=t.roads.edges.filter(x=>x.len>35).sort((a,b)=>b.len-a.len)[0];
    const q=C.lanePose(t.roads,E.id,1,E.len/2);
    FreeWalk.qa.yaw=q.ry; if(!FreeWalk.qa.teleport(q.x,q.z))throw Error('QA segment is not walkable');
    return {x:q.x,z:q.z};
  });
  const distance=()=>p.evaluate(o=>{const s=FreeWalk.qa.walk(0,-.52,.64).s;return Math.hypot(s.x-o.x,s.z-o.z)},controlled);
  const a=await distance();
  await p.evaluate(o=>FreeWalk.qa.teleport(o.x,o.z),controlled);
  await run.tap();
  assert.equal(await run.getAttribute('aria-pressed'),'true');
  const c=await distance();
  assert.ok(a>.2&&c>a*1.3,JSON.stringify({ordinary:a,run:c}));
  await run.tap();assert.equal(await run.getAttribute('aria-pressed'),'false');
  // A stale/cancelled ticket must not sneak past the current chapter.
  const stale=await p.evaluate(()=>{
    const before=__calls.length;FreeWalk.tickets().clear();
    document.querySelector('.fw-skip').click();
    return {before,after:__calls.length,walking:FreeWalk.playing};
  });
  assert.deepEqual(stale,{before:0,after:0,walking:true});
  await go.waitFor({state:'hidden'});
  await p.evaluate(()=>FreeWalk.close('quiet'));
  await open();
  await go.tap({timeout:25000});
  await p.waitForFunction(step=>!FreeWalk.playing&&__calls.includes(step),step,{timeout:90000,polling:300});
  assert.deepEqual(await p.evaluate(()=>__calls),[step]);
  assert.deepEqual(errors,[]);
  if(out)fs.writeFileSync(path.join(out,'proof.json'),JSON.stringify({step,walkMotion:a,runMotion:c,stale,errors},null,2));
  console.log('PASS real touch HUD, three LTR languages, sprint and exactly-once quest shortcut',JSON.stringify({walk:a,run:c,step,stale}));
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
