'use strict';
// Native WebGL context events around real film frames on Chromium. By default
// suppress texture upload/drawing only: this tests state, input and callbacks.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve,boot}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve();let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const locale=process.argv[2]||'en',page=await browser.newPage({viewport:{width:402,height:874},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errs=[];page.on('pageerror',e=>errs.push(e.message));
  await boot(page,'http://127.0.0.1:'+server.address().port,locale,'Disposable cinematic graphics QA');
  const wait=(fn,arg=null)=>page.waitForFunction(fn,arg,{timeout:65000,polling:100});
  await page.evaluate(()=>{
   const r=app.engine.renderer,ext=r.getContext().getExtension('WEBGL_lose_context');
   if(!ext)throw Error('Native WebGL context test unavailable');
   r.render=()=>{};r.compile=()=>{};
   const q=window.filmQA={lost:0,restored:0,ended:0,frames:0,lose:()=>ext.loseContext(),restore:()=>ext.restoreContext()};
   r.domElement.addEventListener('webglcontextlost',()=>q.lost++);
   r.domElement.addEventListener('webglcontextrestored',()=>q.restored++);
   const loop=()=>{q.frames++;requestAnimationFrame(loop);};requestAnimationFrame(loop);
   if(!StoryScenes.play('dream_gym_talk',{noMap:true,onDone:()=>q.ended++}))throw Error('Bruno film did not start');
  });
  const state=()=>page.evaluate(()=>{
   const f=DreamScenes.debug,q=filmQA,n=document.querySelector('.dream-context-status');
   return {clock:f?.clock,t:f?.t,ack:f?.ack,waiting:f?.waiting,ended:q.ended,frames:q.frames,notice:!!n&&!n.hidden,noticeText:n?.textContent,skip:document.querySelector('.dream-skip')?.disabled};
  });
  await wait(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug.t>.3&&!DreamScenes.debug.waiting);
  for(const i of [1,2]){
   if(i===2)await wait(()=>DreamScenes.debug?.waiting===true);
   await page.evaluate(()=>filmQA.lose());await wait(i=>filmQA.lost===i&&app.engine.renderer.getContext().isContextLost(),i);
   const at=await state();
   assert.ok(at.noticeText.startsWith({en:'Graphics paused',he:'התצוגה נעצרה',ru:'Изображение приостановлено'}[locale]));
   assert.equal(await page.locator('.dream-context-status').isVisible(),true);
   // These are real keyboard/touch but must neither skip nor acknowledge a hidden line.
   await page.keyboard.press('Enter');await page.keyboard.press('Escape');await page.touchscreen.tap(210,790);
   await page.waitForTimeout(450);
   const during=await state();
   assert.equal(during.t,at.t);assert.equal(during.clock,at.clock);assert.equal(during.ack,at.ack);
   assert.equal(during.notice,true);assert.equal(during.skip,true);assert.equal(during.ended,0);assert.ok(during.frames>at.frames);
   await page.evaluate(()=>filmQA.restore());await wait(i=>filmQA.restored===i&&!app.engine.renderer.getContext().isContextLost(),i);
   await wait(clock=>DreamScenes.debug?.clock>clock+.1,during.clock);
   const after=await state();assert.equal(after.notice,false);assert.equal(after.skip,false);assert.equal(after.ended,0);
   if(i===2){
    assert.equal(after.t,at.t,'restoring respects held conversation');
    await page.touchscreen.tap(210,790);await wait(ack=>DreamScenes.debug?.ack>ack,after.ack);
   }
  }
  // Normal skip remains available again and delivers the original callback once.
  await page.locator('dialog.dream-scene[open] .dream-skip').tap();await wait(()=>filmQA.ended===1&&!DreamScenes.playing);
  assert.deepEqual(errs,[]);console.log('PASS '+locale+' active playback and held dialogue survive two real WebGL loss/restore cycles');
 }finally{if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
