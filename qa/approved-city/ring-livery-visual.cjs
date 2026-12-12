'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
(async()=>{
 const server=await serve();
 let browser;
 try {
  browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
  await p.waitForSelector('dialog.career-welcome[open],dialog.first-menu[open]');
  if(await p.locator('dialog.career-welcome[open]').count()){
   await p.locator('dialog.career-welcome input[name=player]').fill('Ring paint QA');
   await p.locator('dialog.career-welcome[open] [type=submit]').tap();
  }
  await p.waitForFunction(()=>window.fighterPad&&app.engine.coach?.anatomy,null,{timeout:90000});
  await p.evaluate(()=>{
   const e=app.engine;document.querySelectorAll('dialog[open]').forEach(d=>d.close());
   ringfighterGame.quick();
   const v=e.arena.fightView;
   v.match.advance(3.01);for(const f of Object.values(v.match.fighters)){f.action=null;f.next=Infinity;}
   e.cameraDirector.skipIntro?.();e.cameraDirector.setLock?.(true,true);
   e.cameraDirector.place(e.cameraDirector.follow(0,true));fighterPad.paint(true);
  });
  await p.waitForFunction(()=>app.engine.arena.fightView?.match?.phase==='round'&&fighterPad.shown,null,{timeout:90000});
  const proof=await p.evaluate(()=>{
   const e=app.engine,r=e.renderer,v=e.arena.fightView,mark=v.ring.getObjectByName('Fight ring canvas and apron livery');
   if(!mark)throw Error('Missing live canvas/apron colors');
   const start=r.domElement.toDataURL;const size=[r.domElement.width,r.domElement.height];
   if(!start||size.some(i=>i<100))throw Error('Canvas has not painted');
   const frame=active=>{
    mark.visible=active;r.render(e.scene,e.camera);
    return {image:r.domElement.toDataURL('image/png'),calls:r.info.render.calls,triangles:r.info.render.triangles};
   };
   const before=frame(false),after=frame(true);
   return {before,after,size,version:window.APP_VERSION.number,phase:v.match.phase};
  });
  const dir=process.env.GOTR_PROOF_DIR||'/tmp/gotr-ring-livery-proof';
  fs.mkdirSync(dir,{recursive:true});
  for(const name of ['before','after']){
   const {image,...other}=proof[name];assert.ok(image.startsWith('data:image/png;base64,'));
   fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(image.split(',')[1],'base64'));proof[name]=other;
  }
  assert.ok(proof.before.calls>10&&proof.before.triangles>48,'real arena must have drawn');
  assert.equal(proof.after.calls-proof.before.calls,1,'canvas and apron marks add one real draw call');
  assert.equal(proof.after.triangles-proof.before.triangles,48);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(dir,'livery.json'),JSON.stringify(proof,null,2));
  console.log('PASS actual WebGL canvas frame, unchanged state, +1 draw/+48 triangles',JSON.stringify(proof));
 } finally {
  if(browser)await browser.close();
  server.closeAllConnections();await new Promise(r=>server.close(r));
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
