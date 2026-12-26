'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
const key='gotr.mystery.v2.father-label-qa';
(async()=>{
 const browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
 let spillCases=0,arrowCases=0;
 try {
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
   window.qaR=R;window.qaJournal=CityMystery.mount({R,tools:{},lang:()=>locale,pause:()=>{},complete:()=>true,profile:'father-label-qa'});qaJournal.tick();
  },{locale,key});
  const panel=page.locator('[data-cm-panel]');
  await page.locator('[data-cm-journal]').tap();
  assert.equal(await panel.locator('[data-cm-clue]').getAttribute('data-cm-clue'),'medal');
  await panel.locator('[data-cm-page-turn=next]').tap();
  await page.waitForFunction(()=>document.querySelector('.cm-father-art')?.naturalWidth>0);
  assert.equal(await panel.getAttribute('data-cm-father'),'yes');
  const m=await page.evaluate(()=>{
   const label=document.querySelector('.cm-father-destination'),button=label.parentElement,
      photo=document.querySelector('.cm-father-art'),arrow=document.querySelector('[data-cm-page-turn=prev]');
   const l=label.getBoundingClientRect(),b=button.getBoundingClientRect(),a=arrow.getBoundingClientRect(),p=photo.getBoundingClientRect();
   const range=document.createRange();range.selectNodeContents(label);const ink=range.getBoundingClientRect();
   const overlap=(r,s)=>Math.max(0,Math.min(r.right,s.right)-Math.max(r.left,s.left))*Math.max(0,Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top));
   const n=v=>+v.toFixed(2);
   const hit=(x,y)=>document.elementFromPoint(x,y)?.closest('[data-cm-page-turn],[data-cm-continue-walk]')?.outerHTML.split('>')[0]||'none';
   const cx=b.left+b.width/2,cy=b.top+b.height/2,ax=a.left+a.width/2,ay=a.top+a.height/2;
   return {inkSpill:n(Math.max(b.left-ink.left,ink.right-b.right)),labelSpill:n(Math.max(b.left-l.left,l.right-b.right)),labelArrowOverlap:n(overlap(l,a)),inkArrowOverlap:n(overlap(ink,a)),buttonArrowOverlap:n(overlap(b,a)),arrowBookOverlap:n(overlap(a,p)),arrowViewportLeft:n(a.left),
    buttonHeight:n(b.height),buttonWidth:n(b.width),arrowWidth:n(a.width),arrowHeight:n(a.height),labelPhotoIntrusion:n(p.top+p.height*.89-l.top),
    arrowPhotoOverlap:n(overlap(a,{left:p.left+p.width*.397,right:p.left+p.width*.796,top:p.top+p.height*.66,bottom:p.top+p.height*.89})),
    cx,cy,ax,ay,continueHit:hit(cx,cy),arrowHit:hit(ax,ay),font:getComputedStyle(label).fontSize,art:photo.getAttribute('src'),words:label.textContent};
  });
  if(baseline){
   if(Math.max(m.inkSpill,m.labelSpill)>.5)spillCases++;
   if(m.labelArrowOverlap>.5||m.inkArrowOverlap>.5)arrowCases++;
  }else{
   assert(m.inkSpill<=.25&&m.labelSpill<=.25,JSON.stringify({viewport,locale,m}));
   assert(m.labelArrowOverlap<=.25&&m.inkArrowOverlap<=.25&&m.buttonArrowOverlap<=.25,JSON.stringify({viewport,locale,m}));
   assert(m.buttonHeight>=44&&m.buttonWidth>=44&&m.arrowWidth>=44&&m.arrowHeight>=44);
   if(viewport.width>viewport.height){
    assert(m.labelPhotoIntrusion<=.5&&m.arrowPhotoOverlap<=.25&&m.arrowBookOverlap<=.25&&m.arrowViewportLeft>=0,JSON.stringify({viewport,locale,m}));
    assert(parseFloat(m.font)>=11,JSON.stringify(m));
   }
   assert(m.continueHit.includes('data-cm-continue-walk'),JSON.stringify(m));
   assert(m.arrowHit.includes('data-cm-page-turn="prev"'),JSON.stringify(m));
  }
  assert(m.art.endsWith('father-letter-'+locale+'.webp?v=22238father1'));
  // Real touch: arrow reopens existing medal page, next returns to letter,
  // and continue closes without changing map, location or stored evidence.
  await page.touchscreen.tap(m.ax,m.ay);
  assert.equal(await panel.locator('[data-cm-clue]').getAttribute('data-cm-clue'),'medal');
  await panel.locator('[data-cm-page-turn=next]').tap();
  await page.waitForFunction(()=>document.querySelector('.cm-father-art')?.naturalWidth>0);
  await page.touchscreen.tap(m.cx,m.cy);assert(await panel.isHidden());
  assert.deepEqual(await page.evaluate(k=>({map:qaR.cityMap,x:qaR.s.x,z:qaR.s.z,open:qaR.mysteryOpen,save:JSON.parse(localStorage.getItem(k))}),key),{map:null,x:100,z:200,open:false,save:{found:['father_letter','medal'],pins:[],deduced:[],theory:'Original note'}});
  assert.deepEqual(errors,[]);
  console.log(baseline?'BASELINE':'PASS',viewport.width+'x'+viewport.height,locale,JSON.stringify(m));
  await context.close();
 }
 if(baseline){assert(spillCases>0,'Expected actual released label overflow');assert(arrowCases>0,'Expected released label/arrow visual overlap');console.log('REPRODUCED spill='+spillCases+' arrow='+arrowCases);}
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
