'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const styles=[...index.matchAll(/<link\s+rel="stylesheet"\s+href="([^"]+)"/g)].map(m=>m[1]);
assert(styles.some(h=>h.includes('main-menu.css')));
const modes=fs.readFileSync(path.join(root,'modes-menu.js'),'utf8');
const copy=Function('return '+modes.match(/const copy = (\{[\s\S]*?\n  \});/)[1])();
const fixture='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+styles.map(x=>'<link rel="stylesheet" href="'+x+'">').join('')+'</head><body class="text-slate-100 flex flex-col h-full w-full justify-between overflow-hidden club-app game-enabled"><div hidden><button id="langEN"></button><button id="langHE"></button><button id="langRU"></button></div><script>const lang=new URLSearchParams(location.search).get("lang")||"en";const long=new URLSearchParams(location.search).get("long")==="1";const longName=long?"WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW":"Mobile Boxer";const profiles=[{id:"current",name:"Existing Boxer"},{id:"other",name:longName},{id:"other2",name:longName}];let selected=profiles[0];window.fixtureActivations=[];window.ringfighterGame={store:{data:{profiles},current:()=>selected},modalTab:false,activity:false};window.app={lang,engine:{career:{activateProfile:async id=>{fixtureActivations.push(id);selected=profiles.find(p=>p.id===id);}}},audio:{muted:true,releaseSceneSamples(){}}};window.CareerProgress={displayName:p=>p.name};window.GameModes={copy:'+JSON.stringify(copy)+',go:()=>{}};window.APP_VERSION={number:"2.22.66"};for(const code of ["en","he","ru"])document.getElementById("lang"+code.toUpperCase()).onclick=()=>app.lang=code;</script><script src="/main-menu.js"></script><script>GameMainMenu.show();</script></body></html>';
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
async function inspect(page){
 return page.evaluate(()=>{
  const d=document.querySelector('dialog.first-menu'),panel=d.querySelector('.first-menu-settings'),grid=d.querySelector('.first-menu-saves'),label=grid.querySelector('label'),select=grid.querySelector('select'),button=grid.querySelector('button');
  const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
  const a=rect(d),p=rect(panel),g=rect(grid),l=rect(label),s=rect(select),b=rect(button);
  const spill=Math.max(0,g.left-l.left,l.right-g.right,g.left-s.left,s.right-g.right,g.left-b.left,b.right-g.right);
  // Distinguish a minor intrinsic rounding difference from a true visible off-panel or off-viewport overflow.
  const panelSpill=Math.max(0,p.left-s.left,s.right-p.right,p.left-b.left,b.right-p.right);
  const viewportSpill=Math.max(0,a.left-s.left,s.right-a.right,a.left-b.left,b.right-a.right);
  const visibleTargets=[select,button].map(e=>{const r=e.getBoundingClientRect();const y=(r.top+r.bottom)/2;return [r.left+3,r.right-3].map(x=>{const hit=document.elementFromPoint(x,y);return !!hit&&hit.closest('select,button')===e;});});
  return {lang:d.lang,page:d.dataset.menuPage,dialog:a,panel:p,grid:g,label:l,select:s,button:b,spill,panelSpill,viewportSpill,dialogOverflow:d.scrollWidth-d.clientWidth,visibleTargets,options:[...select.options].map(o=>({id:o.value,text:o.textContent})),selected:select.value};
 });
}
(async()=>{
 await new Promise((resolve,reject)=>srv.listen(0,"127.0.0.1",resolve).once("error",reject));
 let browser;const records=[];const port=srv.address().port;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--mute-audio']});
  for(const [width,height] of [[280,568],[320,568],[393,852],[568,320],[667,375]]){
   for(const lang of ['en','he','ru']){
    for(const long of [false,true]){
     const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
     const errors=[];page.on('pageerror',e=>errors.push(e.message));
     try{
      await page.goto('http://127.0.0.1:'+port+'/fixture.html?lang='+lang+'&long='+(long?'1':'0'));
      await page.locator('.first-menu-settings-row').tap();
      await page.locator('dialog.first-menu[open][data-menu-page=settings]').waitFor();
      const pick=page.locator('.first-menu-saves select'),use=page.locator('.first-menu-saves button');
      await pick.scrollIntoViewIfNeeded();
      const report=await inspect(page);report.width=width;report.height=height;report.long=long;records.push(report);
      console.log('SETTINGS_SAVE_PICKER',JSON.stringify(report));
      assert.equal(report.page,'settings');assert.equal(report.lang,lang);assert.equal(report.options.length,3);
      assert.equal(report.selected,'current');assert(report.options[1].text.includes(long?'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW':'Mobile Boxer'));
      assert.notEqual(report.options[1].text,report.options[2].text,'duplicate career names are distinguished by real localized save suffixes');
      if(process.env.GOTR_CAPTURE_DIR&&width===280&&lang==='ru'&&long){fs.mkdirSync(process.env.GOTR_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.GOTR_CAPTURE_DIR,(baseline?'baseline':'fixed')+'-settings-save-picker-ru-280.png')});}
      if(!baseline){
       assert(report.spill<=.75&&report.panelSpill<=.75&&report.viewportSpill<=.75,'save controls must fit their own visible column '+JSON.stringify(report));
       assert(report.dialogOverflow<=1,'no horizontal dialogue scrolling '+JSON.stringify(report));
       assert(report.select.height>=44-.75&&report.button.height>=44-.75,'save controls retain 44px tap height');
       // Verify genuine selection behavior, not merely a reflowed mock select.
       await pick.selectOption('other2');
       await use.scrollIntoViewIfNeeded();
       const ready=await inspect(page);
       assert(ready.visibleTargets[1].every(Boolean),'both edges of Use save belong to the real button');
       await use.tap();
       await page.waitForFunction(()=>document.querySelector('.first-menu-saves select')?.value==='other2'&&fixtureActivations.length===1);
       assert.deepEqual(await page.evaluate(()=>fixtureActivations),['other2']);
       await page.locator('.first-menu-square').tap();
       await page.locator('dialog.first-menu[open][data-menu-page=home]').waitFor();
       assert.equal(await page.locator('.first-menu-player-name').getAttribute('title'),(long?'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW':'Mobile Boxer'));
      }
      assert.deepEqual(errors,[]);
     }finally{await page.close();}
    }
   }
  }
  if(baseline){
   const bad=records.filter(x=>x.long&&(x.panelSpill>2||x.viewportSpill>2||x.spill>8));
   assert(bad.length,'BASELINE DID NOT REPRODUCE A MEANINGFUL SAVE-PICKER OVERFLOW; DO NOT SHIP THIS HYPOTHESIS');
   console.log('REPRODUCED',bad.length,'long localized save picker intrusions',JSON.stringify(bad));
  }else console.log('PASS 30 actual Home/Settings save picker cases, complete contained controls, correct duplicate-save selection and retained Home profile identity');
 }finally{await browser?.close();await new Promise(r=>srv.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
