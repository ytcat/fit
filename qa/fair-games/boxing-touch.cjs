'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--disable-gpu']});
 try{
  for(const [lang,width,height] of [['en',393,852],['he',320,568],['ru',852,393]]){
   const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));await p.clock.install();
   await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#0b171d;min-height:100dvh;display:grid;align-items:center}</style><main id="stage"></main>');
   await p.addStyleTag({path:root+'/adventure/free-walk/fair-boxing-game.css'});
   await p.addScriptTag({path:root+'/adventure/free-walk/fair-boxing-game.js'});
   await p.evaluate(lang=>{
    window.results=[];window.exits=0;window.game=FairBoxingGame.open({parent:document.querySelector('main'),lang,onFinish:r=>results.push(r),onExit:()=>exits++});
   },lang);
   await p.clock.runFor(60);
   for(const e of await p.locator('.fair-punch-actions button').all()){const r=await e.boundingBox();assert.ok(r.height>=44&&r.x>=0&&r.x+r.width<=width+1);}
   const hit=p.locator('.fair-punch-hit');
   if(lang==='en'&&process.env.GOTR_PUNCH_STILL)await p.screenshot({path:process.env.GOTR_PUNCH_STILL});
   const phase=()=>p.locator('.fair-punch').evaluate(e=>Number(e.style.getPropertyValue('--punch-phase')));
   for(let i=0;i<3;i++){
    let found=false;
    for(let n=0;n<115;n++){const v=await phase();if(v>.705&&v<.755){found=true;break;}await p.clock.runFor(16);}
    assert.ok(found,'meter reaches gold');
    if(lang==='en'&&i===0)await hit.evaluate(button=>button.addEventListener('click',()=>{
      window.expectedDisplayedScore=FairBoxingGame.points(Number(button.closest('.fair-punch').style.getPropertyValue('--punch-phase')));
      const prior=performance.now.bind(performance);
      const descriptor=Object.getOwnPropertyDescriptor(performance,'now');
      Object.defineProperty(performance,'now',{configurable:true,value:()=>prior()+100});
      // Only the handler's clock is late; this native tap still sees the unadvanced marker.
      queueMicrotask(()=>descriptor?Object.defineProperty(performance,'now',descriptor):delete performance.now);
    },{capture:true,once:true}));
    await hit.tap();assert.ok(await hit.isDisabled(),'can’t double hit during impact');
    if(lang==='en'&&i===0)assert.equal(Number(await p.locator('.fair-punch-best').textContent()),await p.evaluate(()=>expectedDisplayedScore));
    if(lang==='en'&&i===0&&process.env.GOTR_PUNCH_IMPACT){await p.clock.runFor(130);await p.screenshot({path:process.env.GOTR_PUNCH_IMPACT});}
    await p.clock.runFor(900);
   }
   const result=await p.evaluate(()=>results);
   assert.equal(result.length,1);assert.equal(result[0].won,true);
   assert.equal(result[0].punches,3);assert.ok(result[0].score>=1050);
   await hit.tap();assert.equal(await p.locator('.fair-punch').count(),0);
   assert.equal(await p.evaluate(()=>exits),1);assert.deepEqual(errors,[]);
   console.log('PASS native arcade boxing machine',lang,width,height,result[0].score);
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
