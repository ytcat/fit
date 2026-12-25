'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]), baseline=process.argv[3]==='baseline';
const key='gotr.mystery.v2.compact-qa', old='Previously saved note';
(async()=>{
 const browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 const defects=[];
 try{
  for(const viewport of [{width:320,height:568},{width:667,height:375},{width:852,height:393},{width:393,height:852}]) for(const locale of ['en','he','ru']){
   const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('http://journal.test/**',async route=>{
    const pathname=new URL(route.request().url()).pathname;
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>'});
    const asset=path.resolve(root,'.'+pathname);
    if(!asset.startsWith(root+path.sep)||!fs.existsSync(asset)||!fs.statSync(asset).isFile())return route.fulfill({status:404,body:''});
    const mime={'.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'}[path.extname(asset)]||'application/octet-stream';
    return route.fulfill({contentType:mime,path:asset});
   });
   await page.goto('http://journal.test/');
   for(const file of ['adventure/free-walk/free-walk.css','journal-book.css'])await page.addStyleTag({content:fs.readFileSync(path.join(root,file),'utf8')});
   await page.addScriptTag({content:fs.readFileSync(path.join(root,'adventure/free-walk/city-mystery.js'),'utf8')});
   await page.evaluate(({locale,key,old})=>{
    localStorage.setItem(key,JSON.stringify({found:['father_letter','medal'],pins:[],deduced:[],theory:old}));
    const d=document.createElement('dialog');d.className='free-walk';d.lang=locale;
    d.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;box-sizing:border-box;background:#252d32';
    document.body.append(d);d.showModal();
    const R={d,opts:{},s:{x:100,z:200},cityMap:null};
    window.qaR=R;window.qaJournal=CityMystery.mount({R,tools:{},lang:()=>locale,pause:()=>{},complete:()=>true,profile:'compact-qa'});
    qaJournal.tick();
   },{locale,key,old});
   const panel=page.locator('[data-cm-panel]');
   await page.locator('[data-cm-journal]').tap();
   assert.equal(await panel.getAttribute('data-cm-view'),'clue');
   assert.equal(await panel.locator('[data-cm-clue]').getAttribute('data-cm-clue'),'medal');
   await panel.locator('[data-cm-tab=index]').tap();
   assert.equal(await panel.getAttribute('data-cm-view'),'index');
   const measure=()=>page.evaluate(()=>{
    const panel=document.querySelector('[data-cm-panel]'),article=panel.querySelector('.cm-book-page'),tabs=panel.querySelector('.cm-book-sections'),notes=tabs.querySelector('[data-cm-tab=theory]');
    const a=article.getBoundingClientRect(),t=tabs.getBoundingClientRect(),b=notes.getBoundingClientRect();
    const x=b.left+b.width/2,y=b.bottom-3,hit=document.elementFromPoint(x,y);
    return {overlap:+(t.bottom-a.top).toFixed(2),height:+b.height.toFixed(2),x,y,hit:hit?.closest('[data-cm-tab]')?.dataset.cmTab||hit?.className||hit?.tagName,articleHeight:+a.height.toFixed(2)};
   });
   const m=await measure();
   await page.touchscreen.tap(m.x,m.y);
   const view=await panel.getAttribute('data-cm-view');
   if(baseline && view!=='theory') defects.push({viewport,locale,m,view});
   if(!baseline){assert(m.overlap<=.25,JSON.stringify({viewport,locale,m}));assert.equal(m.hit,'theory');assert.equal(view,'theory');}
   if(view!=='theory')await panel.locator('[data-cm-tab=theory]').tap();
   assert.equal(await panel.getAttribute('data-cm-view'),'theory');
   assert.equal(await panel.locator('textarea').inputValue(),old);
   const draft='Saved '+locale;await panel.locator('textarea').fill(draft);assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).theory,key),draft);
   await panel.locator('[data-cm-tab=index]').tap();assert.equal(await panel.getAttribute('data-cm-view'),'index');
   await panel.locator('[data-cm-goto=father_letter]').tap();assert.equal(await panel.locator('[data-cm-clue]').getAttribute('data-cm-clue'),'father_letter');
   await panel.locator('[data-cm-page-turn=prev]').tap();assert.equal(await panel.locator('[data-cm-clue]').getAttribute('data-cm-clue'),'medal');
   await panel.locator('[data-cm-close]').tap();assert(await panel.isHidden());assert.deepEqual(await page.evaluate(()=>({map:qaR.cityMap,x:qaR.s.x,z:qaR.s.z,open:qaR.mysteryOpen})),{map:null,x:100,z:200,open:false});
   assert.deepEqual(errors,[]);console.log(baseline?'BASELINE':'PASS',viewport.width+'x'+viewport.height,locale,JSON.stringify(m),'tap view='+view);
   await context.close();
  }
  if(baseline){assert(defects.length>0,'Expected a real overlapping tab defect');console.log('REPRODUCED',JSON.stringify(defects));}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
