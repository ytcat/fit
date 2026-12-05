// Record the production animation using the actual playback clock and render path.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve,boot}=require('../free-walk-city/serve.cjs');
const dest=path.resolve(process.argv[2]||'/tmp/gotr-bus-walk');
(async()=>{
 fs.mkdirSync(dest,{recursive:true});
 const s=await serve(), browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await boot(p,'http://127.0.0.1:'+s.address().port,'he','Bus walk QA');
  await p.evaluate(()=>CityAssets.load('bus'));
  await p.evaluate(()=>{DreamScenes.quality('low');StoryScenes.play('dream_opening',{noMap:true,onDone:()=>{}});});
  await p.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug?.frame,null,{timeout:150000});
  await p.evaluate(()=>{const r=DreamScenes.debug;r.manualFrame=r.frame;r.frame=()=>{};DreamScenes.seek(5.00);});
  const rows=[];
  let fps=12,last=null,peak=0;
  for(let i=0;i<150;i++){
   const row=await p.evaluate(fps=>{
     const r=DreamScenes.debug,R=app.engine.renderer,original=R.render;
     try{R.render=()=>{};r.manualFrame(1/(fps*2));}finally{R.render=original;}
     r.manualFrame(1/(fps*2));
     const a=DreamCore.sample(r.scene0,r.t).actors.fighter;
     return {t:r.t,clock:r.clock,x:a.x,y:a.y,z:a.z,cabin:!!a.cabin,walking:a.walking,ride:a.ride,
      authored:!!r.set.objects.city?.bus,visible:r.rigs.fighter.root.visible,
      img:app.engine.renderer.domElement.toDataURL('image/webp',.89).split(',')[1]};
   },fps);
   const {img,...details}=row;
   assert.equal(row.authored,true,'uses the real bus GLB');
   if(row.cabin&&row.walking&&last?.cabin)peak=Math.max(peak,Math.hypot(row.x-last.x,row.z-last.z)*fps);
   fs.writeFileSync(path.join(dest,`frame-${String(i).padStart(3,'0')}.webp`),Buffer.from(img,'base64'));
   rows.push(details);last=row;
   if(row.t>9.43)break;
  }
  assert.ok(rows[0].ride>.95&&rows[0].visible,'starts sitting on real bus seat');
  assert.ok(peak>1.1&&peak<1.28,'real clock peak metres per second: '+peak);
  assert.ok(rows.at(-1).t>9.43&&rows.at(-1).y===0&&rows.at(-1).visible,'reaches the pavement');
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(dest,'frames.json'),JSON.stringify({fps,peak,rows},null,2));
  console.log(JSON.stringify({fps,peak,count:rows.length}));
 }finally{await browser.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
