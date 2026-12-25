'use strict';
/* Actual BurstUI and CameraDirector mounts, Watch-mode fixture state and
 * actual linked CSS in order. The stage dimensions, match and play callback
 * are fixture controls. Not a full 3D bout. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),mode=process.argv[3]||'candidate';
assert(['baseline','candidate'].includes(mode));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=[...html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/g)].map(m=>m[1].split('?')[0]);
assert(css.includes('./camera.css')&&css.includes('./burst.css')&&css.includes('./stage-hud.css'));
const cases=[{width:280,height:420},{width:320,height:420},{width:360,height:460},{width:320,height:568},{width:393,height:852},{width:568,height:320},{width:667,height:375},{width:852,height:393}];
(async()=>{
 const browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});let overlaps=0,casesChecked=0;
 try{
 for(const viewport of cases)for(const lang of ['en','he','ru'])for(const total of [4,6]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});
  const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<!doctype html><html lang="'+lang+'" dir="'+(lang==='he'?'rtl':'ltr')+'"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body class="game-enabled ringside-layout" data-scene="arena"><main id="stageContainer" class="relative flex-1 w-full min-h-0 overflow-hidden gr-stage"><div class="ringside-playback"><button type="button" id="playBtn" aria-label="Pause">Pause</button></div></main></body></html>');
  for(const f of css)await page.addStyleTag({content:fs.readFileSync(path.resolve(root,f),'utf8')});
  // Only stage dimensions are fixed; actual Watch styles remain.
  await page.addStyleTag({content:'html,body{margin:0;padding:0;width:100vw;height:100vh;overflow:hidden}#stageContainer{position:relative!important;display:block!important;margin:0!important;padding:0!important;min-height:0!important;height:100vh!important;width:100vw!important;max-width:none!important;max-height:none!important;border:0!important;overflow:hidden!important}'});
  await page.evaluate(({lang,total})=>{
   window.__requests=0;const m={time:0,status:'ready',burstState(){return {status:this.status,total,charge:1,step:0}},requestBurst(actor){if(actor!=='lion')return false;this.status='queued';window.__requests++;return true}};
   const e={stage:document.querySelector('#stageContainer'),targetMode:'fight',arena:{mode:'fight',fightView:{match:m}},player:{enabled:false,actor:()=> 'lion'},isPlaying:true};
   window.app={lang,engine:e,setLanguage(next){this.lang=next}};
  },{lang,total});
  await page.addScriptTag({path:path.join(root,'camera-director.js')});
  await page.evaluate(()=>{window.app.engine.director=new CameraDirector(window.app.engine);});
  await page.addScriptTag({path:path.join(root,'burst-ui.js')});
  await page.locator('#burstTip').waitFor({state:'visible'});await page.locator('#camLock').waitFor({state:'visible'});await page.locator('#playBtn').waitFor({state:'visible'});
  const g=await page.evaluate(()=>{
   const t=document.querySelector('#burstTip'),controls=['#camLock','#playBtn'].map(s=>document.querySelector(s)),r=document.createRange();r.selectNodeContents(t);
   const rect=q=>({left:q.left,top:q.top,right:q.right,bottom:q.bottom,width:q.width,height:q.height});
   const lines=Array.from(r.getClientRects()).map(rect),tools=controls.map(c=>rect(c.getBoundingClientRect())),stage=rect(document.querySelector('#stageContainer').getBoundingClientRect());
   const intersect=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
   return {lines,tools,stage,tip:rect(t.getBoundingClientRect()),text:t.textContent,overlap:Math.max(0,...lines.flatMap(l=>tools.map(c=>intersect(l,c)))),boxOverlap:Math.max(0,...tools.map(c=>intersect(rect(t.getBoundingClientRect()),c))),pointer:getComputedStyle(t).pointerEvents,hit:controls.map(c=>{const q=c.getBoundingClientRect();return c.contains(document.elementFromPoint((q.left+q.right)/2,(q.top+q.bottom)/2))})};
  });
  assert(g.text&&g.lines.length>0);assert.equal(g.pointer,'none');assert(g.hit.every(Boolean),JSON.stringify(g));
  if(g.overlap>1)overlaps++;
  if(mode==='candidate'){
   assert(g.overlap<=1&&g.boxOverlap<=1,JSON.stringify({viewport,lang,total,g}));
   for(const l of g.lines)assert(l.left>=g.stage.left-1&&l.right<=g.stage.right+1&&l.top>=g.stage.top-1&&l.bottom<=g.stage.bottom+1,JSON.stringify({viewport,lang,total,g}));
  }
  await page.locator('#burstControl').tap();
  await page.waitForFunction(()=>document.querySelector('#burstTip').hidden&&window.__requests===1);
  assert.deepEqual(errors,[]);casesChecked++;
  console.log(mode,viewport,lang,total,JSON.stringify(g));await context.close();
 }
 if(mode==='baseline')assert(overlaps>0,'No actual text overlap in baseline; discard geometry lane.');
 else assert.equal(overlaps,0);
 console.log(mode,'Watch tips',casesChecked,'actual overlaps',overlaps);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
