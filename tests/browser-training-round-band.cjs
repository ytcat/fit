'use strict';
/* Real page, profile, station entry, round start/stop/Again via native touch.
 * Only expensive scene rendering is suppressed. Production modes-menu.js
 * and all styles/controls remain active; locale changes use app.setLanguage.
 * node tests/browser-training-round-band.cjs <repo-root> baseline|candidate */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),mode=process.argv[3]||'candidate';
assert(['baseline','candidate'].includes(mode));
const {CareerStore}=require(path.join(root,'career-progress.js'));
const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
const player=store.create('Round layout boxer',false,'lion');store.select(player.id);
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';const filename=path.resolve(root,'.'+rel);if(!filename.startsWith(root+path.sep)||!fs.statSync(filename).isFile())return res.writeHead(404).end();const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}}catch{res.writeHead(404).end();}
});
const viewports=[{width:280,height:568},{width:320,height:568},{width:360,height:640},{width:393,height:852},{width:430,height:932},{width:852,height:480}];
const words={
 en:{name:'15-second round',shadow:'Throw punches in the air. Use the punch buttons.',mitts:'Land as many clean punches on the mitts as you can. Use the punch buttons.',hint:'Tap the timer again to stop.',again:'Again'},
 he:{name:'סיבוב של 15 שניות',shadow:'הכו באוויר. השתמשו בכפתורי האגרופים.',mitts:'הנחיתו כמה שיותר אגרופים נקיים על כפפות המאמן. השתמשו בכפתורי האגרופים.',hint:'הקישו שוב על השעון כדי לעצור.',again:'שוב'},
 ru:{name:'Раунд 15 секунд',shadow:'Наносите удары в воздух. Используйте кнопки ударов.',mitts:'Нанесите как можно больше точных ударов по лапам. Используйте кнопки ударов.',hint:'Нажмите на таймер ещё раз, чтобы остановить.',again:'Ещё раз'}
};
const inside=(r,s,tol=1.5)=>r.left>=s.left-tol&&r.right<=s.right+tol&&r.top>=s.top-tol&&r.bottom<=s.bottom+tol;
const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser,page;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({key,value})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
   localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');
   window.qaRoundEvents=[];window.addEventListener('ringfighter-round',e=>window.qaRoundEvents.push(e.detail));
   window.qaTrusted=[];document.addEventListener('click',e=>{if(e.isTrusted){const node=e.target.closest('.gm-tool,.gm-round-again,#playBtn');if(node)window.qaTrusted.push(node.classList.contains('gm-tool-timer')?'timer':node.classList.contains('gm-round-again')?'again':node.id||node.className);}},true);
  },{key:store.key,value:store.export()});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await page.waitForFunction(v=>APP_VERSION.number===v&&window.TrainingArena&&window.app?.engine?.renderer,version,{timeout:120000});
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
  const tap=s=>page.locator(s).tap({timeout:120000});
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:120000,polling:80});
  await tap('.first-menu[open][data-menu-page=home] [data-entry=train]');
  await page.locator('#trainingDrawer[open]').waitFor({timeout:120000});
  const station=async target=>{
   await page.setViewportSize({width:393,height:852});
   if(!await page.locator('#trainingDrawer[open]').count())await tap('.gm-tool-station');
   await tap('#trainingDrawer[open] [data-menu-tab=practice]');
   await tap('#trainingDrawer[open] [data-equipment="'+target+'"]');
   await wait(mode=>app.engine.targetMode===mode&&app.engine.arena?.mode===mode&&!!app.engine.coach&&!document.querySelector('#trainingDrawer[open]')&&!!document.querySelector('.gm-tool-timer:not([hidden])')?.offsetParent,target);
  };
  const snapshot=()=>page.evaluate(()=>{
   const rec=r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height});
   const box=n=>rec(n.getBoundingClientRect());
   const st=document.getElementById('stageContainer'),line=st.querySelector('.gm-round:not([hidden])');
   if(!line)return null;
   const fields=[...line.querySelectorAll('.gm-round-name,.gm-round-left,.gm-round-sub,.gm-round-hint:not([hidden])')].map(n=>{
    const range=document.createRange();range.selectNodeContents(n);
    return {text:n.textContent,rects:[...range.getClientRects()].map(rec)};
   });
   const buttons=[...document.querySelectorAll('#gameModes .gm-fab,#gameModes .gm-tool')].filter(n=>!!n.offsetParent).map(n=>{
    const r=box(n),top=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
    return {class:n.className,box:r,hit:!!top&&n.contains(top)};
   });
   const again=line.querySelector('.gm-round-again'),againBox=again.hidden?null:box(again);
   return {stage:box(st),line:box(line),phase:line.dataset.phase,fields,buttons,again:againBox&&{box:againBox,text:again.textContent,hit:again.contains(document.elementFromPoint((againBox.left+againBox.right)/2,(againBox.top+againBox.bottom)/2))},id:app.engine.career.active?.id||null,playing:app.engine.isPlaying,profile:ringfighterGame.store.current()?.id,mode:app.engine.targetMode,locale:app.lang,story:!!window.AdventureOldTown?.run,history:window.qaRoundEvents.map(x=>({id:x.sessionId,phase:x.phase,reason:x.reason})),touch:[...window.qaTrusted]};
  });
  let failures=0,cases=0,compactFailures=0;
  for(const target of ['none','pads']){
   await station(target);
   await tap('.gm-tool-timer');await wait(()=>!!app.engine.career.active&&document.querySelector('.gm-round[data-phase=run]:not([hidden])'));
   await tap('#playBtn');await wait(()=>!app.engine.isPlaying&&!!app.engine.career.active);
   const session=await snapshot();assert(session.id);assert.equal(session.mode,target);assert.equal(session.profile,player.id);assert(!session.story);assert(session.touch.includes('timer'));assert(session.history.some(e=>e.id===session.id&&e.phase==='start'));
   for(const lang of ['en','he','ru']){
    await page.evaluate(lang=>app.setLanguage(lang),lang);await wait(lang=>document.documentElement.lang===lang,lang);
    for(const viewport of viewports){
     await page.setViewportSize(viewport);
     // place()/paintRound() operate on measured rectangles from the new
     // real viewport; wait for their production 250/300 ms updates.
     await page.waitForTimeout(700);
     const g=await snapshot();
     assert(g&&g.phase==='run');assert.equal(g.id,session.id);assert.equal(g.profile,player.id);assert.equal(g.mode,target);assert.equal(g.locale,lang);assert.equal(g.playing,false);assert(!g.story);
     assert.equal(g.fields[0].text,words[lang].name);
     assert.equal(g.fields[2].text,words[lang][target==='none'?'shadow':'mitts']);
     assert.equal(g.fields[3].text,words[lang].hint);
     assert.equal(g.buttons.length,4,'same actual modes/three tools must be rendered');
     const text=g.fields.flatMap(f=>f.rects);
     const hits=text.flatMap(r=>g.buttons.filter(b=>overlap(b.box,r)>1).map(b=>b.class));
     const clipped=text.some(r=>!inside(r,g.stage));
     const fail=hits.length>0||clipped;
     if(fail){failures++;if(viewport.width<=360&&hits.length>0)compactFailures++;}
     if(mode==='candidate'){
      assert(!fail,JSON.stringify({viewport,target,lang,g,hits,clipped}));
      assert(inside(g.line,g.stage),JSON.stringify({viewport,target,lang,g,error:'round line outside stage'}));
      assert(g.buttons.every(b=>b.hit),JSON.stringify({viewport,target,lang,g,error:'tool hit-test blocked'}));
      const first=Math.min(...g.buttons.map(b=>b.box.left)),free=first-g.stage.left-16;
      if(free<150)assert(g.line.top>=Math.max(...g.buttons.map(b=>b.box.bottom))+4,JSON.stringify({viewport,target,lang,g,error:'compact second row absent'}));
      else assert(g.line.right<=first-6,JSON.stringify({viewport,target,lang,g,error:'wide side row not retained'}));
     }
     cases++;
     console.log(mode,target,lang,viewport.width+'x'+viewport.height,'intersect='+hits.join('|'),'clipped='+clipped,JSON.stringify(g));
    }
   }
   // Stop through the actual timer, check the result/Again stays on stage
   // and retains its trusted touch route back to a new real session.
   await page.setViewportSize({width:320,height:568});
   await page.waitForTimeout(500);await tap('.gm-tool-timer');
   await wait(()=>!app.engine.career.active&&!!document.querySelector('.gm-round[data-phase=end]:not([hidden]) .gm-round-again:not([hidden])'));
   const result=await snapshot();assert(result.history.some(x=>x.phase==='end'&&x.id===session.id&&x.reason==='stop'));assert.equal(result.again.text,words.ru.again);
   if(mode==='candidate'){
    assert(inside(result.again.box,result.stage)&&result.again.hit,JSON.stringify(result));
    assert(result.buttons.every(b=>overlap(result.again.box,b.box)<=1),JSON.stringify(result));
    await tap('.gm-round-again');await wait(id=>!!app.engine.career.active&&app.engine.career.active.id!==id,session.id);
    const restart=await snapshot();assert.equal(restart.mode,target);assert.equal(restart.profile,player.id);assert(restart.touch.includes('again'));assert(restart.history.some(x=>x.id===restart.id&&x.phase==='start'));
    // Close new session without relying on synthetic end/scoring or changing stations.
    await tap('.gm-tool-timer');await wait(()=>!app.engine.career.active);
   }
  }
  if(mode==='baseline')assert(compactFailures>0,'Exact released page did not actually paint text under an edge icon at compact widths; discard lane.');
  else assert.equal(failures,0);
  assert.deepEqual(errors,[]);
  console.log(mode,'native mobile cases',cases,'actual label/tool collision or clip',failures,'compact label/tool overlap',compactFailures);
 }finally{await page?.close().catch(()=>{});await browser?.close().catch(()=>{});server.closeAllConnections?.();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
