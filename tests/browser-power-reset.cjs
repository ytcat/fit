'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const original=path.resolve(root,'.'+rel),filename=rel==='/power-meter.js'&&process.env.POWER_PATH?process.env.POWER_PATH:original;
  if(original!==root&&!original.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable station power QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try{
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:store.key,value:data.get(store.key)});
  const tap=async s=>{console.log('TAP',s);await p.locator(s).tap({timeout:120000});};
  const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:180000,polling:100});
  const key=async k=>{await p.evaluate(()=>{document.activeElement?.blur();document.body.focus?.();});console.log('KEY',k);await p.keyboard.press(k);};
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  await tap('.first-menu[open] [data-entry=train]');
  await wait(()=>app.engine.trainingBoxerReady===true&&app.engine.powerMeter&&!document.querySelector('.first-menu[open]'));
  await p.evaluate(()=>{
   const e=app.engine,g=e.powerMeter,orig=g.hit;
   window.qaPowers=[];g.hit=function(h){const value=window.PowerMeter.power(h,this.modeNow());if(this.modeNow()==='heavy'&&value!=null)qaPowers.push({value,impulse:h.impulse,move:h.move});return orig.call(this,h);};
   window.qaRenderer=e.renderer.render;e.renderer.render=()=>{};
  });
  await tap('#trainingDrawer[open] [data-equipment="heavy"]');
  await wait(()=>app.engine.targetMode==='heavy'&&app.engine.arena.mode==='heavy'&&!document.querySelector('#trainingDrawer[open]'));
  if(await p.evaluate(()=>app.engine.player.enabled))await tap('.gm-tool-auto');
  // PowerMeter.paint() owns visibility on a 300 ms interval. Wait for the
  // actual station HUD before synchronously accelerating real contacts.
  await wait(()=>app.engine.powerMeter.mode==='heavy'&&!app.engine.powerMeter.gauge.hidden);
  const hit=await p.evaluate(()=>{
   const e=app.engine,g=e.powerMeter;
   // Synchronous accelerated real arena stepping: onImpact receives only
   // actual physical contacts emitted by TrainingArena.update, as app.animate does.
   for(let i=0;i<300&&qaPowers.length<3;i++){e.animTime+=.05*e.speed;const frame=e.arena.update(e.animTime,e.technique,e.currentAnim);for(const h of frame.contacts||[])e.onImpact(h);}
   return {powers:[...qaPowers],last:g.last,best:g.best,reading:g.text.textContent,hidden:g.gauge.hidden};
  });
  console.log('ACTUAL HEAVY CONTACTS',JSON.stringify(hit));assert(hit.powers.length>=2&&!hit.hidden);
  assert.equal(hit.best,Math.max(...hit.powers.map(h=>h.value)));assert.equal(hit.last,hit.powers.at(-1).value);
  assert(hit.best>0);
  await key('f');await wait(()=>!!document.querySelector('dialog.fight-dialog[open]'));
  await tap('dialog.fight-dialog[open] [data-fight-preset=six]');
  await wait(()=>!document.querySelector('dialog.fight-dialog[open]')&&app.engine.targetMode==='fight'&&app.engine.arena?.fightView?.match);
  await wait(()=>app.engine.powerMeter.gauge.hidden&&document.querySelectorAll('#fightHealth .gr-power-row').length===2);
  // Pausing before G ensures the first returned Heavy Bag frame cannot
  // generate a new hit and overwrite the stale-state observation.
  if(await p.evaluate(()=>app.engine.isPlaying))await key('Space');
  await wait(()=>!app.engine.isPlaying);
  const fight=await p.evaluate(()=>{
   const e=app.engine,m=e.arena.fightView.match,before=m.snapshot(),g=e.powerMeter;
   const cornerRows=Array.from(document.querySelectorAll('#fightHealth .gr-power-row')).map(row=>({label:row.textContent,fill:row.querySelector('.gr-power-fill').style.getPropertyValue('--p')}));
   g.paint();const after=m.snapshot();
   return {cornerRows,hidden:g.gauge.hidden,before:{totals:before.totals,health:before.health,remaining:before.remaining},after:{totals:after.totals,health:after.health,remaining:after.remaining},mode:g.mode};
  });
  console.log('ACTUAL FIGHT HUD',JSON.stringify(fight));assert.equal(fight.cornerRows.length,2);assert.deepEqual(fight.before,fight.after);
  await key('g');await wait(()=>app.engine.targetMode==='heavy'&&app.engine.arena.mode==='heavy'&&!app.engine.powerMeter.gauge.hidden);
  const result=await p.evaluate(()=>{const e=app.engine,g=e.powerMeter;return {mode:e.targetMode,last:g.last,best:g.best,reading:g.text.textContent,fill:g.gaugeBar.fill.style.getPropertyValue('--p'),markerHidden:g.gaugeBar.best.hidden,hidden:g.gauge.hidden,playing:e.isPlaying};});
  console.log('ACTUAL G RETURN TO SAME STATION',JSON.stringify(result));assert.equal(result.mode,'heavy');assert(!result.hidden);assert(!result.playing);
  if(baseline){assert(result.last!=null&&result.best>0&&!result.markerHidden);console.log('REPRODUCED prior station power reading survives Fight and G return');}
  else{assert.equal(result.last,null);assert.equal(result.best,0);assert.equal(result.reading,'Last – · Best –');assert.equal(result.fill,'0%');assert(result.markerHidden);console.log('PASS returned station starts blank; real same-station best and fight scores unchanged');}
  assert.deepEqual(errors,[]);
  if(process.env.SCREENSHOT){await p.evaluate(()=>{app.engine.renderer.render=qaRenderer;app.engine.lastRenderStamp=null;});await p.screenshot({path:process.env.SCREENSHOT});}
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
