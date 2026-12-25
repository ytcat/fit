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
 await store.withWrite(()=>store.create('Disposable corner ownership QA',false,'lion'));
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let b,p;
 try {
  b=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  p=await b.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});
  await p.addInitScript(({key,value})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(!localStorage.getItem(key))localStorage.setItem(key,value)},{key:store.key,value:data.get(store.key)});
  await p.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});

  const version=fs.readFileSync(path.join(root,'version.js'),'utf8').match(/number:'([^']+)'/)[1];
  await p.waitForFunction(version=>window.TrainingArena&&window.app?.engine?.renderer&&window.APP_VERSION?.number===version,version,{timeout:120000});

  assert.equal(await p.evaluate(()=>app.lang),'en');
  for(const afterRest of [false,true]){
   await p.locator('.first-menu[open] [data-entry=fight]').first().tap({timeout:120000});
   await p.waitForSelector('dialog.fight-dialog[open] [data-fight-preset=six]',{timeout:120000});
   await p.locator('dialog.fight-dialog[open] [data-fight-preset=six]').tap({timeout:120000});
   await p.waitForFunction(()=>{const v=app.engine.arena?.fightView;return !!v?.corner&&!document.querySelector('dialog.fight-dialog[open]');},null,{timeout:240000});
   // The bout was opened by real Home and preset touches. Keep the clock
   // controlled for deterministic native ownership A/B, not a natural KO.
   await p.evaluate(()=>{const e=app.engine;e.isPlaying=false;});
   if(afterRest){
    const rest=await p.evaluate(()=>{
     const e=app.engine,v=e.arena.fightView,m=v.match;
     if(m.phase==='intro')m.advance(Math.max(.001,3.01-m.phaseTime));
     if(m.phase!=='round')return{phase:m.phase};
     m.advance(Math.max(.001,m.roundSeconds-m.roundTime+.01));
     m.phaseTime=3;v.pose();fightUI.render(v);
     return{phase:m.phase,corner:v.corner.active,held:Object.values(v.corner.props).map(p=>!!p.held),cloth:Object.values(v.corner.props).map(p=>!!p.cloth)};
    });
    assert.deepEqual(rest,{phase:'rest',corner:true,held:[true,true],cloth:[true,true]});console.log('REAL REST PROPS',JSON.stringify(rest));
    // This fixture tests the deliberate running Skip followed by disposal,
    // not the separately tested paused Skip -> resume-only contract. Hold
    // automatic model ticks during the trusted tap, then restore the real
    // method for the exact next frame. Otherwise the renderer races the tap.
    await p.evaluate(()=>{
     const e=app.engine,m=e.arena.fightView.match;
     if(m.phase!=='rest'||m.round!==1||m.phaseTime!==3)throw Error('unexpected corner before Skip');
     window.qaCornerAdvance={match:m,advance:m.advance};
     m.advance=()=>{};e.isPlaying=true;e.lastRenderStamp=null;
    });
    await p.locator('.fight-skip-break:not([hidden])').tap({timeout:60000});
    const restart=await p.evaluate(()=>{
     const e=app.engine,v=e.arena.fightView,m=v.match,q=window.qaCornerAdvance;
     if(q.match!==m||!e.isPlaying||m.phase!=='rest'||m.round!==1)throw Error('different running corner before real next frame');
     const reached=m.phaseTime>=m.restSeconds;
     m.advance=q.advance;delete window.qaCornerAdvance;e.isPlaying=false;
     // Same real model tick as the engine would perform on the next frame.
     m.advance(1/60);v.pose();fightUI.render(v);
     return{reached,phase:m.phase,round:m.round,corner:v.corner.active};
    });
    assert.deepEqual(restart,{reached:true,phase:'round',round:2,corner:false});
   }
   const initial=await p.evaluate(afterRest=>{
    const e=app.engine,v=e.arena.fightView,c=v.corner,towels=Object.values(c.towelMaterials),geometries=new Set(),materials=new Set(towels);
    c.root.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);for(const m of [].concat(o.material))materials.add(m);}});
    const textures=new Set([...materials].map(m=>m.map).filter(Boolean)),ticks=new Map();
    for(const x of [...geometries,...materials,...textures]){ticks.set(x,0);x.addEventListener('dispose',()=>ticks.set(x,ticks.get(x)+1));}
    const q=window.qaCorner={c,towels,geometries,materials,textures,ticks,shared:0,view:v};
    for(const m of [e.arena.dark,e.arena.leather,e.arena.heavyLeather,e.arena.accent])m.addEventListener('dispose',()=>q.shared++);
    return{attached:!!c.root.parent,newBout:!window.qaRetiredCorner||window.qaRetiredCorner!==c,phase:v.match.phase,held:Object.values(c.props).map(p=>!!p.held),cloth:Object.values(c.props).map(p=>!!p.cloth),hasTowelMaps:textures.size,materialCount:materials.size,geometryCount:geometries.size};
   },afterRest);
   assert(initial.attached&&initial.newBout);assert.equal(initial.hasTowelMaps,2);assert.deepEqual(initial.held,[afterRest,afterRest]);assert.deepEqual(initial.cloth,[afterRest,afterRest]);console.log('REAL FIGHT RESOURCE OWNERS',JSON.stringify(initial));
   await p.evaluate(()=>{
    const e=app.engine,v=e.arena.fightView,m=v.match;
    if(m.phase==='intro')m.advance(Math.max(.001,3.01-m.phaseTime));
    m.fighters.rabbit.condition=0;m.advance(1/60);fightUI.render(v);
    window.qaRetiredCorner=v.corner;
   });
   await p.locator('#fightResults:not([hidden]) .fight-result-actions button').filter({hasText:'Main menu'}).tap({timeout:120000});
   await p.waitForSelector('.first-menu[open][data-menu-page=home]',{timeout:120000});
   const read=()=>p.evaluate(()=>{
    const q=qaCorner,read=x=>q.ticks.get(x);return{towels:q.towels.map(read),maps:q.towels.map(x=>read(x.map)),geometries:[...q.geometries].map(read),materials:[...q.materials].map(read),rootAttached:!!q.c.root.parent,liveFight:!!app.engine.arena.fightView,shared:q.shared,menu:document.querySelector('.first-menu[open]')?.dataset.menuPage};
   });
   const retired=await read();console.log('REAL RESULT → HOME',JSON.stringify({afterRest,...retired}));
   assert.equal(retired.rootAttached,false);assert.equal(retired.liveFight,false);assert.equal(retired.menu,'home');assert.equal(retired.shared,0);assert(retired.geometries.every(n=>n===1));
   if(baseline){assert.deepEqual(retired.towels,afterRest?[2,2]:[0,0]);assert.deepEqual(retired.maps,afterRest?[2,2]:[0,0]);assert(retired.materials.some(n=>n>1));}
   else {assert.deepEqual(retired.towels,[1,1]);assert.deepEqual(retired.maps,[1,1]);assert(retired.materials.every(n=>n===1));}
   // A redundant teardown request must remain harmless in both paths.
   await p.evaluate(()=>qaCorner.c.dispose());assert.deepEqual(await read(),retired);
  }
  console.log(baseline?'REPRODUCED missing and duplicate corner material disposal on actual result Home and re-entry':'PASS exactly-once corner resource disposal before and after real Skip; fresh Fight re-entry, preserved shared materials');
  assert.deepEqual(errors,[]);
 }finally{await p?.close().catch(()=>{});await b?.close().catch(()=>{});await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});

