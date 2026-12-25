'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'), baseline=process.argv[3]==='baseline';
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const styles=[...index.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map(m=>m[1]);
assert(styles.some(h=>h.includes('main-menu.css')));
const modes=fs.readFileSync(path.join(root,'modes-menu.js'),'utf8');
const copy=Function('return '+modes.match(/const copy = (\{[\s\S]*?\n  \});/)[1])();
const fixture='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+styles.map(x=>'<link rel="stylesheet" href="'+x+'">').join('')+'</head><body><div hidden><button id="langEN"></button><button id="langHE"></button><button id="langRU"></button></div><script>const profile={id:"fixture-player",name:"Mobile Boxer"};const calls=[];const waiters=[];window.fixtureCalls=calls;window.fixtureWaiters=waiters;const lang=new URLSearchParams(location.search).get("lang")||"en";window.ringfighterGame={store:{data:{profiles:[profile]},current:()=>profile},modalTab:false,activity:false};window.app={lang,engine:{career:{},ensureTrainingBoxer:()=>new Promise(resolve=>{calls.push("load");waiters.push(resolve)})},audio:{muted:true,releaseSceneSamples(){}}};window.CareerProgress={displayName:p=>p.name};window.GameModes={copy:'+JSON.stringify(copy)+',go:mode=>calls.push("go:"+mode)};window.APP_VERSION={number:"2.22.65"};for(const code of ["en","he","ru"])document.getElementById("lang"+code.toUpperCase()).onclick=()=>app.lang=code;</script><script src="/main-menu.js"></script><script>GameMainMenu.show();</script></body></html>';
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const srv=http.createServer((req,res)=>{
 try{
  const rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(rel==='/fixture.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});return res.end(fixture);}
  const f=path.resolve(root,'.'+rel);if(!f.startsWith(root+path.sep)||!fs.statSync(f).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
  fs.createReadStream(f).pipe(res);
 }catch{res.writeHead(404).end();}
});
function size(o){return [Math.round(o.height*100)/100,Math.round(o.width*100)/100];}
async function inspect(page,rowSelector){
 return page.evaluate(selector=>{
  const row=document.querySelector(selector),label=row.firstElementChild,notice=label.querySelector('.first-menu-scene-loading:not([hidden])');
  const rect=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height};};
  const r=rect(row),l=rect(label),n=notice?rect(notice):null,c=getComputedStyle(row),sibling=row.nextElementSibling?.getBoundingClientRect();
  const paddingTop=parseFloat(c.paddingTop),paddingBottom=parseFloat(c.paddingBottom),intrusion=Math.max(0,r.top+paddingTop-l.top,l.bottom-(r.bottom-paddingBottom)),spill=Math.max(0,r.top-l.top,l.bottom-r.bottom);
  // Check both the first and final visible lines (not only the centre of the box).
  const hit=n&&[n.top+Math.min(3,n.height/2),n.bottom-Math.min(3,n.height/2)].map(y=>{
   const x=(n.left+n.right)/2;const e=document.elementFromPoint(x,y);return !!e&&e.closest('button')===row;
  });
  return {row:r,label:l,notice:n,paddingTop,paddingBottom,intrusion,spill,hit,
    nextOverlap:sibling?Math.max(0,l.bottom-sibling.top):0,lang:document.querySelector('.first-menu').lang,
    page:document.querySelector('.first-menu').dataset.menuPage,
    noHorizontal:document.querySelector('.first-menu').scrollWidth===document.querySelector('.first-menu').clientWidth};
 },rowSelector);
}
(async()=>{
 await new Promise((r,j)=>srv.listen(0,"127.0.0.1",r).once("error",j));
 let browser;const records=[];const port=srv.address().port;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
  // A compact 280 CSS px web view as well as real small/normal phone portrait,
  // classic compact landscape, and larger mobile landscape are explicit cases.
  for(const [width,height] of [[280,568],[320,568],[393,852],[568,320],[667,375]]){
   for(const lang of ['en','he','ru']){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    try{
     await page.goto('http://127.0.0.1:'+port+'/fixture.html?lang='+lang);
     await page.locator('dialog.first-menu[open][data-menu-page=home]').waitFor();
     const rowSelector='.first-menu[data-menu-page=home] [data-entry=train]',row=page.locator(rowSelector);
     // Actual trusted touch reaches the real main-menu's delayed prepareEntry.
     const initial=await inspect(page,rowSelector);await row.tap();
     await page.locator(rowSelector+' .first-menu-scene-loading:not([hidden])').waitFor({timeout:5000});
     assert.equal(await page.evaluate(()=>fixtureCalls.length),1,'one load request, no duplicate entry');
     const loading=await inspect(page,rowSelector);
     await page.evaluate(()=>fixtureWaiters.shift()(false));
     await page.waitForFunction(()=>document.querySelector('.first-menu-entry-live')?.textContent.includes(({en:'Load failed',he:'נכשלה',ru:'Ошибка'})[app.lang]));
     // Scroll into view before checking hit ownership; still native touch.
     await row.scrollIntoViewIfNeeded();
     const failed=await inspect(page,rowSelector);
     assert.equal(failed.page,'home'); assert.equal(failed.lang,lang);
     assert.equal(await page.evaluate(()=>fixtureCalls.filter(v=>v.startsWith('go:')).length),0,'failed entry cannot start a mode');
     const record={lang,width,height,initial:size(initial.row),loading:size(loading.row),failed:size(failed.row),loadingIntrusion:loading.intrusion,failedIntrusion:failed.intrusion,spill:failed.spill,overlap:failed.nextOverlap,hit:failed.hit,noHorizontal:failed.noHorizontal};records.push(record);console.log('HOME_STATUS',JSON.stringify(record));
     if(process.env.GOTR_CAPTURE_DIR&&width===280&&lang==='ru'){fs.mkdirSync(process.env.GOTR_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.GOTR_CAPTURE_DIR,(baseline?'baseline':'fixed')+'-ru-280.png')});}
     if(!baseline){
       assert(loading.intrusion<=.75,'loading text fits the selected row '+JSON.stringify(record));
       assert(failed.intrusion<=.75,'failure text fits the selected row '+JSON.stringify(record));
       assert(failed.spill<=.01&&failed.nextOverlap<=.01,'failure text never overlaps adjacent mode '+JSON.stringify(record));
       assert(failed.hit.every(Boolean),'both first and last rendered notice lines belong to intended hit target');
       assert(failed.noHorizontal,'no horizontal scroll');
     }
     // Retry via an actual touch on that same control; error text is replaced.
     await row.tap();await page.waitForFunction(()=>fixtureCalls.length===2);
     await page.evaluate(()=>fixtureWaiters.shift()(false));
     await page.waitForFunction(()=>document.querySelector('.first-menu-entry-live')?.textContent.includes(({en:'Load failed',he:'נכשלה',ru:'Ошибка'})[app.lang]));
     // Other Home controls are still independently accessible. Return Home must
     // restore original ordinary row height exactly (no redesign).
     await page.locator('.first-menu-settings-row').tap();await page.locator('.first-menu[data-menu-page=settings]').waitFor();
     await page.locator('.first-menu-square').tap();await page.locator('.first-menu[data-menu-page=home]').waitFor();
     const reset=await inspect(page,rowSelector);assert.deepEqual(size(reset.row),size(initial.row),'ordinary row dimensions unchanged after Back');
     assert.equal(reset.notice,null);
     // The same fixed row styling is used on Adventure Continue/New Game.
     // Check the actual Continue path too on both compact widths; not merely
     // a CSS mock. The same career remains selected after a failed load.
     if(width===280||width===568){
       await page.locator('.first-menu[data-menu-page=home] [data-entry=adventure]').tap();
       await page.locator('.first-menu[data-menu-page=adventure]').waitFor();
       const as='.first-menu[data-menu-page=adventure] [data-adventure-action=continue]';
       const ahead=await inspect(page,as);
       await page.locator(as).tap();await page.waitForFunction(()=>fixtureCalls.length===3);
       await page.evaluate(()=>fixtureWaiters.shift()(false));
       await page.waitForFunction(()=>document.querySelector('.first-menu-entry-live')?.textContent.includes(({en:'Load failed',he:'נכשלה',ru:'Ошибка'})[app.lang]));
       await page.locator(as).scrollIntoViewIfNeeded();const af=await inspect(page,as);
       const ar={page:'adventure',lang,width,height,initial:size(ahead.row),failed:size(af.row),failedIntrusion:af.intrusion,spill:af.spill,overlap:af.nextOverlap,hit:af.hit,noHorizontal:af.noHorizontal};
       records.push(ar);console.log('ADVENTURE_STATUS',JSON.stringify(ar));
       assert.equal(af.page,'adventure');assert.equal(await page.evaluate(()=>fixtureCalls.filter(v=>v.startsWith('go:')).length),0);
       if(!baseline){assert(af.intrusion<=.75&&af.spill<=.01&&af.nextOverlap<=.01,'Adventure notice fits its row '+JSON.stringify(ar));assert(af.hit.every(Boolean));assert(af.noHorizontal);}
       await page.locator('.first-menu-adventure-back').tap();await page.locator('.first-menu[data-menu-page=home]').waitFor();
       const again=await inspect(page,rowSelector);assert.deepEqual(size(again.row),size(initial.row));
     }
     assert.deepEqual(errors,[]);
    }finally{await page.close();}
   }
  }
  if(baseline){
    const bad=records.filter(x=>x.failedIntrusion>1.5||x.spill>.25||x.overlap>.25);
    assert(bad.length,'BASELINE DID NOT REPRODUCE A MEANINGFUL VISIBLE ROW INTRUSION; DO NOT SHIP THIS HYPOTHESIS');
    console.log('REPRODUCED',bad.length,'localized failure notice row intrusions',JSON.stringify(bad));
  }else console.log('PASS 15 Home + 6 compact Adventure status cases, 3 languages, every contained row and genuine retry/Back');
 }finally{await browser?.close();await new Promise(r=>srv.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});

