'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
const key='gotr.mystery.v2.clue-edges-qa';
(async()=>{
 const browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 let headerDefects=0,inkDefects=0,footerDefects=0;
 try{
 for(const viewport of [{width:568,height:320},{width:667,height:375},{width:852,height:393},{width:320,height:568},{width:393,height:852}])for(const locale of ['en','he','ru']){
  const context=await browser.newContext({viewport,deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://journal.test/**',async route=>{
   const pathname=new URL(route.request().url()).pathname;
   if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>'});
   const asset=path.resolve(root,'.'+pathname);
   if(!asset.startsWith(root+path.sep)||!fs.existsSync(asset)||!fs.statSync(asset).isFile())return route.fulfill({status:404,body:''});
   return route.fulfill({contentType:{'.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'}[path.extname(asset)]||'application/octet-stream',path:asset});
  });
  await page.goto('http://journal.test/');
  for(const f of ['adventure/free-walk/free-walk.css','journal-book.css'])await page.addStyleTag({content:fs.readFileSync(path.join(root,f),'utf8')});
  await page.addScriptTag({content:fs.readFileSync(path.join(root,'adventure/free-walk/city-mystery.js'),'utf8')});
  await page.evaluate(({locale,key})=>{
   localStorage.setItem(key,JSON.stringify({found:['father_letter','medal'],pins:[],deduced:[],theory:'Original note'}));
   const d=document.createElement('dialog');d.className='free-walk';d.lang=locale;
   d.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;box-sizing:border-box;background:#252d32';
   document.body.append(d);d.showModal();
   const R={d,opts:{},s:{x:100,z:200},cityMap:null};
   window.qaR=R;window.qaJournal=CityMystery.mount({R,tools:{},lang:()=>locale,pause:()=>{},complete:()=>true,profile:'clue-edges-qa'});qaJournal.tick();
  },{locale,key});
  const panel=page.locator('[data-cm-panel]');
  await page.locator('[data-cm-journal]').tap();
  assert.equal(await panel.getAttribute('data-cm-view'),'clue');assert.equal(await panel.locator('[data-cm-clue]').getAttribute('data-cm-clue'),'medal');
  // Measure the released header/title before scrolling, so an overlapping
  // title cannot be hidden by the sticky action strip in the measurement.
  const initial=await page.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect();
    const head=rect('.cm-book-heading-line'),title=rect('.cm-book-page h3');
    const r=document.createRange();r.selectNodeContents(document.querySelector('.cm-book-heading-line'));
    const ink=r.getBoundingClientRect();
    return {titleOverlap:+(head.bottom-title.top).toFixed(2),inkOverlap:+(ink.bottom-title.top).toFixed(2)};
  });
  // Scroll an actual existing clue to expose its full action strip; the
  // following user-facing input is a trusted touchscreen tap, not JS click.
  await page.locator('.cm-book-page').evaluate(e=>e.scrollTop=e.scrollHeight);
  const m=await page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect();
   const paper=rect('.cm-book-page'),head=rect('.cm-book-heading-line'),foot=rect('.cm-book-foot');
   const index=rect('.cm-book-page [data-cm-tab=index]'),next=rect('[data-cm-page-turn=next]');
   const left=Math.max(index.left,next.left),right=Math.min(index.right,next.right),top=Math.max(index.top,next.top),bottom=Math.min(index.bottom,next.bottom);
   const x=(left+right)/2,y=(top+bottom)/2;
   const hit=(px,py)=>{const e=document.elementFromPoint(px,py);const a=e?.closest('[data-cm-page-turn],[data-cm-tab],[data-cm-pin]');return a?.dataset.cmPageTurn||a?.dataset.cmTab||a?.dataset.cmPin||e?.tagName;};
   const indexX=Math.min(index.right-3,Math.max(index.left+3,(index.left+index.right)/2)),indexY=index.bottom-2;
   const nextX=next.left+next.width/2,nextY=next.top+2;
   return {headerOverlap:+(head.bottom-paper.top).toFixed(2),footerOverlap:+(paper.bottom-foot.top).toFixed(2),controlOverlapW:+(right-left).toFixed(2),controlOverlapH:+(bottom-top).toFixed(2),x,y,hit:hit(x,y),indexX,indexY,indexHit:hit(indexX,indexY),nextX,nextY,nextHit:hit(nextX,nextY)};
  });
  if(baseline){
    // The released defect proven by the first run is geometric: the printed
    // header and paging strip intrude into the scrollable paper. The actual
    // INDEX and NEXT buttons did not overlap, so do not claim that they did.
    if(m.headerOverlap>.5 && initial.titleOverlap>.5)headerDefects++;
    if(initial.inkOverlap>.5)inkDefects++;
    if(m.footerOverlap>.5)footerDefects++;
  }else{
   assert(m.headerOverlap<=-1 && initial.titleOverlap<=-1,JSON.stringify({viewport,locale,m,initial}));
   assert(m.footerOverlap<=.25,JSON.stringify({viewport,locale,m}));
   assert(m.controlOverlapW<=0||m.controlOverlapH<=0,JSON.stringify(m));
   assert.equal(m.indexHit,'index',JSON.stringify(m));assert.equal(m.nextHit,'next',JSON.stringify(m));
   await page.touchscreen.tap(m.indexX,m.indexY);assert.equal(await panel.getAttribute('data-cm-view'),'index');
   await panel.locator('[data-cm-goto=medal]').tap();
   await page.locator('.cm-book-page').evaluate(e=>e.scrollTop=e.scrollHeight);
   await page.touchscreen.tap(m.nextX,m.nextY);
   assert.equal(await panel.locator('[data-cm-clue]').getAttribute('data-cm-clue'),'father_letter');
   await page.waitForFunction(()=>document.querySelector('.cm-father-art')?.naturalWidth>0);
   assert.equal(await panel.getAttribute('data-cm-father'),'yes');
   await panel.locator('[data-cm-page-turn=prev]').tap();
   assert.equal(await panel.locator('[data-cm-clue]').getAttribute('data-cm-clue'),'medal');
  }
  await panel.locator('[data-cm-close]').tap();assert(await panel.isHidden());
  assert.deepEqual(await page.evaluate(k=>({map:qaR.cityMap,x:qaR.s.x,z:qaR.s.z,open:qaR.mysteryOpen,save:JSON.parse(localStorage.getItem(k))}),key),{map:null,x:100,z:200,open:false,save:{found:['father_letter','medal'],pins:[],deduced:[],theory:'Original note'}});
  assert.deepEqual(errors,[]);
  console.log(baseline?'BASELINE':'PASS',viewport.width+'x'+viewport.height,locale,JSON.stringify({...m,...initial}));
  await context.close();
 }
 if(baseline){assert(headerDefects>0,'Expected released header/paper collision');assert(inkDefects>0,'Expected released header ink/title overlap');assert(footerDefects>0,'Expected released scrollable paper/paging strip geometric overlap');console.log('REPRODUCED header='+headerDefects+' ink='+inkDefects+' footer='+footerDefects);}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

