'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const old='Previously saved note', key='gotr.mystery.v2.note-qa';
const drafts={en:'New unsaved note about the medal',he:'הערה חדשה על המדליה',ru:'Новая заметка о медали'};
const expected={
 en:'Your notes could not be saved on this device.',
 he:'לא ניתן לשמור את ההערות במכשיר הזה.',
 ru:'Не удалось сохранить заметки на этом устройстве.'
};
(async()=>{
 const browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 try{
  for(const locale of ['en','he','ru']){
   const context=await browser.newContext({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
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
    window.qaR=R;window.qaJournal=CityMystery.mount({R,tools:{},lang:()=>locale,pause:()=>{},complete:()=>true,profile:'note-qa'});
    qaJournal.tick();
    window.qaBlockWrites=false;
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(window.qaBlockWrites&&k===key)throw new DOMException('QA journal-only quota failure','QuotaExceededError');return set.call(this,k,v);};
   },{locale,key,old});
   const journal=page.locator('[data-cm-journal]'),panel=page.locator('[data-cm-panel]'),
    tabs=()=>panel.locator('[data-cm-tab="index"]'),notes=()=>panel.locator('[data-cm-tab="theory"]'),
    field=()=>panel.locator('textarea'),warning=panel.locator('#cm-theory-save-error'),retry=panel.locator('[data-cm-theory-retry]');
   const persisted=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).theory,key);
   await journal.tap();assert.equal(await panel.getAttribute('data-cm-view'),'clue');assert.equal(await panel.locator('[data-cm-clue]').getAttribute('data-cm-clue'),'medal');
   await tabs().tap();await notes().tap();assert.equal(await field().inputValue(),old);
   await page.evaluate(()=>window.qaBlockWrites=true);
   await field().fill(drafts[locale]);assert.equal(await field().inputValue(),drafts[locale]);assert.equal(await persisted(),old);
   if(baseline){
    assert.equal(await warning.count(),0);
    await tabs().tap();await notes().tap();assert.equal(await field().inputValue(),old);
    console.log('REPRODUCED',locale,'notes looked changed but silently reverted across real touch tab navigation; storage unchanged');
   }else{
    assert(await warning.isVisible());assert((await warning.textContent()).includes(expected[locale]));assert(await retry.isVisible());assert(await retry.isEnabled());
    await tabs().tap();await notes().tap();assert.equal(await field().inputValue(),drafts[locale]);assert(await warning.isVisible());
    await retry.tap();assert(await warning.isVisible());assert.equal(await persisted(),old);
    await panel.locator('[data-cm-close]').tap();assert(await panel.isHidden());
    await journal.tap();await tabs().tap();await notes().tap();assert.equal(await field().inputValue(),drafts[locale]);assert(await warning.isVisible());
    await page.evaluate(()=>window.qaBlockWrites=false);
    await retry.tap();assert.equal(await persisted(),drafts[locale]);assert(await warning.isHidden());assert(await retry.isHidden());assert(await retry.isDisabled());
    await panel.locator('[data-cm-close]').tap();await journal.tap();await tabs().tap();await notes().tap();
    assert.equal(await field().inputValue(),drafts[locale]);assert(await warning.isHidden());
    // Normal no-error autosave still works.
    await field().fill(drafts[locale]+' 2');assert.equal(await persisted(),drafts[locale]+' 2');assert(await warning.isHidden());
    console.log('PASS',locale,'localized warning, draft survives tab and close/open, Retry fails safely then persists upon genuine storage restoration, normal autosave unchanged');
   }
   assert.deepEqual(await page.evaluate(()=>({map:qaR.cityMap,x:qaR.s.x,z:qaR.s.z,open:qaR.mysteryOpen})),{map:null,x:100,z:200,open:true});
   await panel.locator('[data-cm-close]').tap();assert(await panel.isHidden());assert.equal(await page.evaluate(()=>qaR.mysteryOpen),false);
   assert.deepEqual(errors,[]);await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
