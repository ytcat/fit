'use strict';
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{
 const server=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const out=process.env.GOTR_NOTICE_OUT||'/tmp/release-loading-notice';fs.mkdirSync(out,{recursive:true});
  for(const [width,height,lang] of (process.env.GOTR_NOTICE_RETRY==='1'?[[393,852,'en']]:[[393,852,'en'],[320,568,'he'],[320,568,'ru'],[852,393,'ru']])){
   const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errs=[];
   p.on('pageerror',e=>errs.push(e.message));
   await p.addInitScript(l=>localStorage.setItem('shadowbox-language',l),lang);
   let release,notified,requested=0;
   const blocking=new Promise(r=>release=r),arrived=new Promise(r=>notified=r);
   await p.route('**/equipment-surfaces-r76.json*',async route=>{if(++requested>1)return route.continue();notified();await blocking;await route.fulfill({status:503,body:'Unavailable in test'});});
   await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:45000});
   const menu='dialog.first-menu[open]',welcome='dialog.career-welcome[open]';
   await p.waitForSelector(welcome+','+menu,{timeout:45000});
   if(await p.locator(welcome).count()){
    await p.locator(welcome+' input[name=player]').fill('Notice QA');
    await p.locator(welcome+' button[type=submit]').tap();
   }
   await p.locator(menu+' [data-entry=train]').tap();
   await arrived;
   const inspect=()=>p.evaluate(()=>{
    const e=document.querySelector('.first-menu-scene-loading'), menu=document.querySelector('dialog.first-menu[open]');
    const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
    const cs=n=>{const c=getComputedStyle(n);return {display:c.display,visibility:c.visibility,overflow:c.overflow,opacity:c.opacity,position:c.position}};
    const r=rect(e),hit=document.elementFromPoint(r.x+r.w/2,r.y+r.h/2);
    const row=e.closest('button'), rowRect=row?rect(row):null, arrow=row?rect(row.querySelector('.first-menu-arrow')):null;
    return {rowRect,arrow,insideRow:!!rowRect&&r.x>=rowRect.x&&r.y>=rowRect.y&&r.right<=arrow.x&&r.bottom<=rowRect.bottom,text:e.textContent,lang:app.lang,rect:r,style:cs(e),hidden:e.hidden,menu:rect(menu),nav:rect(e.parentNode),parentStyle:cs(e.parentNode),hit:hit?.className||'',hitMatches:hit===e||e.contains(hit),visible:r.w>0&&r.h>0&&r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&cs(e).display!=='none'&&cs(e).visibility==='visible',settings:rect(menu.querySelector('.first-menu-settings-row'))}
   });
   const loading=await inspect();await p.screenshot({path:path.join(out,width+'-'+lang+'-loading.png')});
   release();await p.waitForFunction(()=>!app.engine.trainingBoxerLoad,null,{timeout:18000,polling:100});
   const failed=await inspect();await p.screenshot({path:path.join(out,width+'-'+lang+'-failure.png')});
   console.log(JSON.stringify({width,height,loading,failed,requested,errs}));
   assert.equal(requested,1);assert.deepEqual(errs,[]);
   if(process.env.GOTR_NOTICE_EXPECT_VISIBLE==='1'){assert.ok(loading.visible&&failed.visible);assert.ok(loading.hitMatches&&failed.hitMatches);assert.ok(loading.insideRow&&failed.insideRow);}
   if(process.env.GOTR_NOTICE_RETRY==='1'){
    await p.locator(menu+' [data-entry=train]').tap();
    await p.waitForFunction(()=>!!app.engine.coach&&!!app.engine.arena&&!app.engine.trainingBoxerLoad&&!document.querySelector('dialog.first-menu[open]'),null,{timeout:40000,polling:80});
    assert.equal(requested,2);assert.deepEqual(errs,[]);
    console.log('Touch retry after visible failure loads Training successfully.');
   }
   await p.close();
  }
 }finally{await b.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
