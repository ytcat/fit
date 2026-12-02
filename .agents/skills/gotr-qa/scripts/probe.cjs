// Standalone evidence probe, not a complete gameplay test.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const args = process.argv.slice(2);
function opt(k,d){const i=args.indexOf('--'+k);return i<0?d:args[i+1];}
const url=opt('url'), engine=opt('engine','webkit'), out=opt('out');
const width=Number(opt('width','402')), height=Number(opt('height','874'));
if(!url||!out||!['webkit','chromium'].includes(engine)||!Number.isInteger(width)||!Number.isInteger(height)||width<200||height<200) throw Error('Usage: probe.cjs --url URL --out NEW_DIRECTORY [--engine webkit|chromium --width 402 --height 874]');
if(!['http:','https:'].includes(new URL(url).protocol)) throw Error('HTTP(S) only');
fs.mkdirSync(out,{recursive:false});
const events=[], report={url,engine,width,height,touch:true,physicalDevice:false,coverage:[],status:'BLOCKED'};
const log=(type,data)=>events.push({at:new Date().toISOString(),type,data});
let browser,context,page;
async function shot(name){await page.screenshot({path:path.join(out,name+'.png'),timeout:15000});}
async function main(){
 let pw;try{pw=require('playwright')}catch{pw=require('/opt/node-tools/node_modules/playwright')}
 browser=await pw[engine].launch(engine==='chromium'?{args:['--enable-unsafe-swiftshader']}:{});
 report.browserVersion=browser.version();
 context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,recordVideo:{dir:out},locale:'en-US'});
 await context.tracing.start({screenshots:true,snapshots:true});
 page=await context.newPage();
 page.on('pageerror',e=>log('pageerror',e.message));
 page.on('console',m=>{if(['warning','error'].includes(m.type()))log('console',m.text())});
 page.on('requestfailed',r=>log('requestfailed',{url:r.url(),error:r.failure()}));
 page.on('response',r=>{if(r.status()>=400)log('http-error',{url:r.url(),status:r.status()})});
 await page.addInitScript(()=>{window.__gotrProbe={contextLost:0,frameGaps:[],frames:0};document.addEventListener('webglcontextlost',()=>window.__gotrProbe.contextLost++,true);let last=performance.now();function frame(now){const p=window.__gotrProbe;p.frames++;if(now-last>100&&p.frameGaps.length<500)p.frameGaps.push(Math.round(now-last));last=now;requestAnimationFrame(frame)}requestAnimationFrame(frame)});
 const start=Date.now();
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
 const menu=page.locator('dialog.first-menu[open]');
 const welcome=page.locator('dialog.career-welcome[open]');
 await menu.or(welcome).first().waitFor({state:'visible',timeout:120000});
 report.initialReadyMs=Date.now()-start;
 report.version=await page.evaluate(()=>window.APP_VERSION?.number||null);
 await shot('initial');
 if(await menu.isVisible()){
  const choices=menu.locator('.first-menu-choice');
  const count=await choices.count();
  report.coverage.push({test:'home six actions',status:count===6?'PASS':'FAIL',actual:count});
  const layout=await choices.evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {text:el.textContent.trim(),x:r.x,y:r.y,w:r.width,h:r.height,within:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1}}));
  report.coverage.push({test:'home action viewport bounds',status:layout.length&&layout.every(x=>x.within&&x.h>0&&x.w>0)?'PASS':'FAIL',layout});
  const adventure=menu.locator('[data-entry=adventure]');
  if(await adventure.count()===1&&await adventure.isVisible()){
   log('action','tap Adventure');await adventure.tap({timeout:10000});
   await menu.locator('[data-adventure-action=new]').waitFor({timeout:15000});
   await shot('adventure');
   const cont=await menu.locator('[data-adventure-action=continue]').isVisible();
   report.coverage.push({test:'Adventure inline choices',status:cont?'PASS':'FAIL'});
  }else report.coverage.push({test:'Adventure inline choices',status:'BLOCKED',reason:'entry not uniquely visible'});
 }else report.coverage.push({test:'home and Adventure',status:'BLOCKED',reason:'fresh profile onboarding shown; agent must complete through UI'});
 report.status=report.coverage.some(c=>c.status==='FAIL')?'FAIL':report.coverage.some(c=>c.status==='BLOCKED')?'BLOCKED':'PARTIAL';
}
(async()=>{try{await main()}catch(e){log('probe-error',String(e));report.status='BLOCKED';process.exitCode=2;if(page)try{await shot('blocked')}catch{}}
 finally{
 if(page)try{report.metrics=await page.evaluate(()=>({probe:window.__gotrProbe,viewport:{width:innerWidth,height:innerHeight},lang:document.documentElement.lang,dir:document.documentElement.dir}));}catch(e){log('metrics-error',String(e))}
 if(context){try{await context.tracing.stop({path:path.join(out,'trace.zip')})}catch(e){log('trace-error',String(e))}try{await context.close()}catch(e){log('close-error',String(e))}}
 if(browser)try{await browser.close()}catch(e){log('browser-close-error',String(e))}
 report.coverage.push({test:'story, visual review, physical iPhone',status:'NOT RUN'});
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({...report,events},null,2));
 console.log(JSON.stringify({status:report.status,out,coverage:report.coverage},null,2));
 if(report.status==='FAIL')process.exitCode=1;if(report.status==='BLOCKED')process.exitCode=2;
 }})();
