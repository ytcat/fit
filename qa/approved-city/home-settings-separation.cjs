'use strict';
// Exact Home markup and CSS, actual Settings and Adventure touch navigation.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js');
(async()=>{
 const server=await serve();let b;
 try{
  b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await store.withWrite(()=>store.create('Settings QA'));
  const p=await b.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await p.addInitScript(entries=>{for(const [k,v] of entries)if(localStorage.getItem(k)===null)localStorage.setItem(k,v);},[...data]);
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
  const home=p.locator('dialog.first-menu[data-menu-page=home][open]'),settings=home.locator('.first-menu-settings-row');
  for(const [width,height,l,min] of [[393,852,'en',7],[320,568,'he',1],[393,650,'ru',2],[568,320,'ru',7]]){
   await p.setViewportSize({width,height});
   await p.evaluate(l=>app.setLanguage(l),l);
   await settings.waitFor({state:'visible'});
   const info=await settings.evaluate(e=>{
    const d=e.closest('dialog'),r=e.getBoundingClientRect(),a=e.previousElementSibling.getBoundingClientRect();
    const p=getComputedStyle(e,'::before');
    return {gap:r.top-a.bottom,height:r.height,bottom:r.bottom,dialogDir:getComputedStyle(d).direction,
       count:d.querySelectorAll('.first-menu-choice').length,icon:p.backgroundImage,iconContent:p.content}
   });
   assert.equal(info.dialogDir,'ltr');assert.equal(info.count,4);assert.equal(await home.locator('[data-entry=world],[data-entry=learn]').count(),0);assert.ok(info.gap>=min&&info.gap<=8.1,JSON.stringify(info));
   assert.ok(info.height>=40&&info.bottom<=height+1,JSON.stringify(info));
   assert.match(info.icon,/data:image\/svg\+xml/);assert.notEqual(info.iconContent,'"⚙"');
   await settings.tap();
   await p.locator('dialog.first-menu[data-menu-page=settings][open] .first-menu-languages').waitFor();
   await p.locator('dialog.first-menu[data-menu-page=settings][open] .first-menu-bar button').first().tap();
   await home.locator('[data-entry=adventure]').tap();
   const adventure=p.locator('dialog.first-menu[data-menu-page=adventure][open]');
   await adventure.locator('[data-adventure-action=continue]').waitFor();
   assert.equal(await adventure.locator('.first-menu-settings-row').count(),0);
   await adventure.locator('.first-menu-adventure-back').tap();
   console.log('PASS native Settings gap, outline, and menu paths',width,height,l,info.gap);
  }
 }finally{if(b)await b.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
