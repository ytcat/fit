'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--disable-gpu']});
 try{
  for(const [lang,width,height] of [['en',393,852],['he',320,568],['ru',852,393]]){
   const p=await b.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));const clock=Date.now();await p.clock.install({time:clock});await p.clock.pauseAt(clock+1000);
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
   const cdp=await p.context().newCDPSession(p);
   const bounds=await hit.boundingBox(),point={x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2,id:1};
   const native=(type,down=false)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:down?[point]:[]});
   assert.equal(await phase(),0,'meter remains idle until a real hold');
   await native('touchStart',true);await p.clock.runFor(120);assert.ok(await phase()>.10);
   await native('touchCancel');assert.equal(await phase(),0);assert.ok(await hit.isEnabled());
   for(let i=0;i<3;i++){
    await native('touchStart',true);await p.clock.runFor(635);
    const v=await phase();assert.ok(v>.69&&v<.79,'visible meter in gold: '+v);
    const expected=await p.evaluate(v=>FairBoxingGame.points(v),v);
    await native('touchEnd');assert.ok(await hit.isDisabled(),'can’t double hit during impact');
    if(i===0)assert.equal(Number(await p.locator('.fair-punch-best').textContent()),expected);
    await p.clock.runFor(900);
   }
   await cdp.detach();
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
