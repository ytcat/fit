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
  const filename=path.resolve(root,'.'+rel);
  if(filename!==root&&!filename.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  if(!fs.statSync(filename).isFile()){res.writeHead(404).end();return;}
  const sz=fs.statSync(filename).size,r=req.headers.range,range=typeof r==='string'&&r.match(/^bytes=(\d+)-(\d*)$/);
  const h={'Content-Type':mime[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){let start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end){res.writeHead(416).end();return;}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(filename,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(filename).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await store.withWrite(()=>store.create('Disposable result band QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,observations=[];
 try{
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  for(const lang of ['en','he','ru']){
   const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(({key,value,lang})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value);localStorage.setItem('shadowbox-language',lang);},{key:store.key,value:data.get(store.key),lang});
   await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
   const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
   await p.waitForFunction(version=>window.TrainingArena&&window.app?.engine?.renderer&&window.APP_VERSION?.number===version,version,{timeout:120000});
   await p.evaluate(()=>{app.engine.renderer.render=()=>{};app.engine.renderer.compile=()=>{};});
   assert.equal(await p.evaluate(()=>app.lang),lang);
   await p.locator('.first-menu[open] [data-entry=fight]').first().tap({timeout:120000});
   await p.waitForSelector('dialog.fight-dialog[open] [data-fight-preset=six]',{timeout:120000});
   await p.locator('dialog.fight-dialog[open] [data-fight-preset=six]').tap({timeout:120000});
   await p.waitForFunction(()=>{const v=app.engine.arena?.fightView;return !!v?.match&&!document.querySelector('dialog.fight-dialog[open]');},null,{timeout:240000});
   const match=await p.evaluate(()=>{
    const e=app.engine,v=e.arena.fightView,m=v.match;e.isPlaying=false;
    if(m.phase==='intro')m.advance(Math.max(.001,3.01-m.phaseTime));
    if(m.phase==='round')m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
    if(m.phase==='rest')m.advance(m.restSeconds+.01);
    if(m.phase==='round')m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
    fightUI.render(v);m.advance(Math.max(.001,10.05-m.phaseTime));fightUI.render(v);
    window.qaResultClicks=[];document.addEventListener('click',e=>{const n=e.target.closest('#fightResults .fight-result-actions button');if(n)qaResultClicks.push({index:[...n.parentNode.children].indexOf(n),trusted:e.isTrusted});},true);
    return {phase:m.phase,stoppage:m.result?.stoppage,round:m.round,cardCount:m.result?.cards.length};
   });
   assert.deepEqual(match,{phase:'ceremony',stoppage:'points',round:2,cardCount:3});
   const buttons=p.locator('#fightResults:not([hidden]) .fight-result-actions button');
   assert.equal(await buttons.count(),3);
   for(const [width,height] of [[280,568],[320,568],[393,852],[568,280],[600,320],[667,375],[780,360]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(250);
    const geometry=await p.evaluate(()=>{
     const panel=document.querySelector('#fightResults:not([hidden])'),actions=panel.querySelector('.fight-result-actions'),cards=[...panel.querySelectorAll('.fight-card')],stage=document.querySelector('#stageContainer'),r=n=>n.getBoundingClientRect(),stageRect=r(stage);
     const spill=(outer,inner)=>Math.max(0,outer.left-inner.left,inner.right-outer.right,outer.top-inner.top,inner.bottom-outer.bottom);
     const overlap=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
     const visible={left:Math.max(0,stageRect.left),right:Math.min(innerWidth,stageRect.right),top:Math.max(0,stageRect.top),bottom:Math.min(innerHeight,stageRect.bottom)};
     const bs=[...actions.querySelectorAll('button')],measure=bs.map(n=>{const box=r(n),range=document.createRange();range.selectNodeContents(n);const glyphs=[...range.getClientRects()].filter(q=>q.width&&q.height);
      const hit=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
      return {label:n.textContent,width:box.width,height:box.height,stageSpill:spill(visible,box),bandSpill:spill(r(actions),box),glyphSpill:Math.max(0,...glyphs.map(g=>spill(box,g))),cardOverlap:Math.max(0,...cards.map(c=>overlap(r(c),box))),otherOverlap:Math.max(0,...bs.filter(x=>x!==n).map(x=>overlap(r(x),box))),hit:!!hit&&n.contains(hit)};
     });
     return {stage:{w:stageRect.width,h:stageRect.height},band:{w:r(actions).width,h:r(actions).height},cards:cards.length,measure};
    });
    assert.equal(geometry.cards,3);
    const realIssue=geometry.measure.some(m=>m.stageSpill>1.5||m.glyphSpill>1.5||m.cardOverlap>4||m.otherOverlap>4||!m.hit);
    const row={lang,width,height,geometry,realIssue};observations.push(row);console.log('RESULT GEOMETRY',JSON.stringify(row));
    if(!baseline){
     assert(!realIssue,JSON.stringify(row));
     assert(geometry.measure.every(m=>m.bandSpill<=1.5&&m.height>=35),JSON.stringify(row));
     const previous=await p.evaluate(()=>qaResultClicks.length);
     for(const index of [0,1]){
      const box=await buttons.nth(index).boundingBox();assert(box);
      await p.touchscreen.tap(Math.round(box.x+box.width/2),Math.round(box.y+box.height/2));
      const dialog=p.locator('dialog.fight-dialog[open]');
      await dialog.waitFor({timeout:15000});
      await dialog.locator(index===0?'.fight-score-table':'[data-fight-preset=six]').waitFor({timeout:15000});
      const close=dialog.getByRole('button',{name:{en:'Close',he:'סגירה',ru:'Закрыть'}[lang],exact:true});
      await close.tap({timeout:15000});await dialog.waitFor({state:'hidden',timeout:15000});
     }
     assert.deepEqual(await p.evaluate(i=>qaResultClicks.slice(i),previous),[{index:0,trusted:true},{index:1,trusted:true}]);
    }
   }
   if(!baseline){
    await p.setViewportSize({width:393,height:852});await p.waitForTimeout(250);
    const home=await buttons.nth(2).boundingBox();await p.touchscreen.tap(Math.round(home.x+home.width/2),Math.round(home.y+home.height/2));
    await p.waitForSelector('.first-menu[open] [data-entry=fight]',{timeout:120000});
    assert.deepEqual(await p.evaluate(()=>qaResultClicks.at(-1)),{index:2,trusted:true});
   }
   assert.deepEqual(errors,[]);await p.close();
  }
  if(baseline)assert(observations.some(x=>x.realIssue),'Baseline must show actual clipped result, overlapping judge card/control, or obscured touch. A narrow action band alone is not a defect.');
  console.log('RESULT BAND',baseline?'BASELINE ACTUAL DEFECT':'CANDIDATE GEOMETRY + TRUSTED TOUCH',observations.length);
 }finally{if(b)await b.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
