'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline',station=process.argv[4]||'none';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const original=path.resolve(root,'.'+rel),filename=rel==='/modes-menu.js'&&process.env.MODES_PATH?process.env.MODES_PATH:rel==='/career-interface.js'&&process.env.CAREER_PATH?process.env.CAREER_PATH:original;
  if(original!==root&&!original.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 assert(['none','heavy'].includes(station));
 await store.withWrite(()=>store.create('Disposable shadowboxing feedback QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let browser,page;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await page.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');window.qaAwards=[];window.qaRounds=[];window.addEventListener('ringfighter-award',event=>qaAwards.push(structuredClone(event.detail)));window.addEventListener('ringfighter-round',event=>qaRounds.push(structuredClone(event.detail)));},{key:store.key,value:data.get(store.key)});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:180000,polling:100});
  const tap=async s=>{console.log('TAP',s);await page.locator(s).tap({timeout:120000});console.log('TAPPED',s);};
  await tap('.first-menu[open] [data-entry=train]');
  await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));console.log('ARENA READY');
  await tap('#trainingDrawer[open] [data-equipment="'+station+'"]');
  await wait(mode=>app.engine.targetMode===mode&&!document.querySelector('#trainingDrawer[open]'),station);
  await tap('.gm-tool-timer');await wait(()=>!!app.engine.career.active);
  const cue=await page.locator('.gm-round-sub').innerText();console.log('REAL TIMER CUE',cue);
  if(station==='none')assert(cue.includes(baseline?'Land as many clean punches':'Throw punches in the air'));
  else assert(cue.includes('Land as many clean punches'));
  if(await page.evaluate(()=>app.engine.player.enabled))await tap('.gm-tool-auto');
  const metrics=await page.evaluate(mode=>{
   const e=app.engine,c=e.career;
   if(!c.active)throw Error('Round ended before QA steps');
   const old=e.renderer.render;e.renderer.render=()=>{};
   // Synchronous accelerated real arena update + real career.onFrame only.
   // Never inject contacts, counts or award. Browser RAF cannot interleave.
   try{
    for(let n=0;n<300&&c.active&&(c.active.seconds<10.3||!(mode==='heavy'?c.active.hits:c.active.attempts));n++){
     e.animTime+=.05*e.speed;const frame=e.arena.update(e.animTime,e.technique,e.currentAnim);c.onFrame(frame,.05);
     if(c.active?.seconds>13.8)break;
    }
    return {id:c.active?.id,seconds:c.active?.seconds,attempts:c.active?.attempts,hits:c.active?.hits,mode:e.targetMode,technique:e.technique,auto:!e.player.enabled};
   }finally{e.renderer.render=old;}
  },station);
  console.log('CONTROLLED REAL ARENA',JSON.stringify(metrics));
  assert(metrics.seconds>=10&&metrics.attempts>0);
  if(station==='heavy')assert(metrics.hits>0,'positive heavy contact is required; if no genuine hit, no pass');
  await tap('.gm-tool-timer');
  await wait(id=>qaAwards.some(r=>r.data.id===id)&&qaRounds.some(r=>r.sessionId===id&&r.phase==='end'),metrics.id);
  await wait(()=>document.querySelector('.gm-round')?.dataset.phase==='end'&&!document.querySelector('.gm-round').hidden);
  const result=await page.evaluate(id=>({row:document.querySelector('.gm-round-sub').textContent,event:qaAwards.find(r=>r.data.id===id),end:qaRounds.find(r=>r.sessionId===id&&r.phase==='end'),history:ringfighterGame.store.game().history.filter(r=>r.id===id)}),metrics.id);
  console.log('REAL HUD AND CAREER RECORD',JSON.stringify(result));
  assert.equal(result.history.length,1);assert.equal(result.history[0].xp,result.event.award.xp);assert.equal(result.history[0].coins,result.event.award.coins);
  if(station==='none'){
   assert.equal(result.event.data.hits,0);
   if(baseline){assert(result.row.includes('0 clean hits'));assert(result.row.includes('0% contact accuracy'));}
   else{assert(result.row.includes(result.event.data.attempts+' punches thrown'));assert(!result.row.includes('contact accuracy'));assert.equal(result.end.attempts,result.event.data.attempts);}
  }else{
   assert(result.event.data.hits>0);assert(result.row.includes(result.event.data.hits+' clean hits'));assert(result.row.includes(result.event.award.accuracy+'% contact accuracy'));
  }
  assert.deepEqual(errors,[]);
  if(process.env.SCREENSHOT)await page.screenshot({path:process.env.SCREENSHOT});
  console.log(station==='heavy'?'PASS actual Heavy Bag contacts and accuracy retained':baseline?'REPRODUCED no-target HUD reports 0 hits and 0% accuracy despite real swings':'PASS actual no-target HUD reports real thrown punches and no contact accuracy');
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});

