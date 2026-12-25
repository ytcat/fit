const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]||path.join(__dirname,'..')), step=process.argv[3]||'advanced_training';
const baseline=process.argv[4]==='baseline', target=step==='advanced_training'?'bruno':'market_stall';
const {CareerStore}=require(path.join(ROOT,'career-progress.js')), A=require(path.join(ROOT,'adventure-progress.js'));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.glb':'model/gltf-binary','.wav':'audio/wav','.mp4':'video/mp4'};
async function main(){
 const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
 await store.withWrite(()=>store.create('Disposable '+step+' recovery QA'));
 for(const id of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf(step))]){
  const m=A.missions.find(a=>a.id===id);const action=A.storyEvents.includes(id)?{type:'adventure',adventure:'story',step:id,outcome:id==='first_brick'?'lost':['market_robber','docks_fight'].includes(id)?'won':undefined}:{type:'adventure',adventure:'mission',missionId:id,measured:{[m.metric]:id==='clean_gym'?m.thresholds[2]:m.thresholds[0]}};
  const r=await store.actionAsync(action);assert.ok(r.ok,id+': '+r.error);if(id==='clean_gym'){const wage=await store.actionAsync({type:'job',jobId:'clean_gym',stars:3});assert.ok(wage.ok,wage.error)}
 }
 const id=store.current().id;
 let server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');const p=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(!p.startsWith(ROOT)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end('not found')};
  res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const uri='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const ctx=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
 try{
  await p.addInitScript(({key,record,id})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(localStorage.getItem(key))return;localStorage.setItem(key,record);localStorage.setItem('gotr.adv.intro.'+id,'1');},{key:store.key,record:data.get(store.key),id});
  await p.goto(uri+'/?gfx=low',{timeout:120000});await p.waitForFunction(()=>window.FreeWalk&&window.app?.engine?.renderer&&window.AdventureOldTown&&window.StoryScenes&&window.ringfighterGame,null,{timeout:120000});
  const start=await p.evaluate(step=>({v:APP_VERSION.number,walk:FreeWalk.storyWalk(),coins:GameDomain.wallet(ringfighterGame.store.game()).coins,done:StoryFlow.doneOf(ringfighterGame.store.game(),StoryFlow.find(step))}),step);console.log('READY',JSON.stringify(start));assert.equal(start.v,fs.readFileSync(path.join(ROOT,'version.js'),'utf8').match(/number:'([^']+)'/)[1]);assert.equal(start.walk?.step,step);assert.equal(start.done,false);
  await p.evaluate(async ()=>{
    const g=ringfighterGame, S=StoryScenes, e=app.engine, store=g.store;
    await e.ensureTrainingBoxer();
    FreeWalk.arrive('advanced_training',{x:156.52,z:-115.75,ry:0});
    const q=window.qaEntry={map:0,film:[],changes:0,start:0};
    const originalOpen=g.open.bind(g);g.open=(tab,...args)=>{if(tab==='adventure')q.map++;return originalOpen(tab,...args)};
    const originalStart=g.startTraining.bind(g);
    S.play=(name,options)=>{q.film.push(name);q.onDone=options.onDone;return true};
    const ctx={store,startTraining(...args){q.start++;return originalStart(...args)},change:async action=>{
      q.changes++;
      if(q.changes===1)return false; // controlled first venue transaction failure
      const r=await store.actionAsync(action);if(r.ok)g.apply();return r.ok;
    }};
    AdventureOldTown.before(ctx,'advanced_training',{walked:true,chapterShown:true});
  });
  await p.waitForFunction(()=>typeof qaEntry.onDone==='function',null,{timeout:120000});
  await p.evaluate(()=>qaEntry.onDone({skipped:true})); // controlled cinematic handoff; not a playback claim
  if(!baseline){const card=p.locator('#sfBeat .sf-beat-main').first();await card.waitFor({state:'visible',timeout:120000});assert.equal(await p.evaluate(()=>qaEntry.changes),0,'the goal card comes first');await card.tap();await p.waitForFunction(()=>qaEntry.changes===1,null,{timeout:60000});}
  if(baseline){
    await p.waitForFunction(()=>qaEntry.map===1,null,{timeout:60000});
    const out=await p.evaluate(()=>({map:qaEntry.map,changes:qaEntry.changes,start:qaEntry.start,coins:GameDomain.wallet(ringfighterGame.store.game()).coins,arrived:FreeWalk.storyArrived('advanced_training')}));
    console.log('REPRODUCED MAP EXIT',JSON.stringify(out));assert.equal(out.map,1);assert.equal(out.start,0);assert.equal(out.coins,start.coins);assert.equal(out.arrived,true);return;
  }
  const retry=p.locator('#sfBeat .sf-beat-main').first();await retry.waitFor({state:'visible',timeout:120000});await p.waitForFunction(()=>!document.querySelector('dialog.sf-gym-transition[open]'),null,{timeout:60000});
  const state=await p.evaluate(()=>({map:qaEntry.map,changes:qaEntry.changes,start:qaEntry.start,coins:GameDomain.wallet(ringfighterGame.store.game()).coins,arrived:FreeWalk.storyArrived('advanced_training'),films:qaEntry.film.slice()}));
  console.log('RETRY READY',JSON.stringify(state));assert.deepEqual(state,{map:0,changes:1,start:0,coins:start.coins,arrived:true,films:['dream_advanced_training']});
  await retry.tap({timeout:60000});await p.waitForFunction(()=>!!app.engine.career.active&&app.engine.targetMode==='pads'&&AdventureOldTown.run?.id==='advanced_training'&&!AdventureOldTown.run.ended,null,{timeout:180000});
  const out=await p.evaluate(()=>({map:qaEntry.map,changes:qaEntry.changes,start:qaEntry.start,films:qaEntry.film,coins:GameDomain.wallet(ringfighterGame.store.game()).coins,arrived:FreeWalk.storyArrived('advanced_training'),mode:app.engine.targetMode,done:StoryFlow.doneOf(ringfighterGame.store.game(),StoryFlow.find('advanced_training')),checkpoint:window.gotrBoot?.current?.()}));
  console.log('RETRY TRAINING',JSON.stringify(out));assert.equal(out.map,0);assert.equal(out.changes,2);assert.equal(out.start,1);assert.deepEqual(out.films,['dream_advanced_training']);assert.equal(out.coins,start.coins);assert.equal(out.arrived,true);assert.equal(out.done,false);assert.equal(out.mode,'pads');assert.deepEqual(errors,[]);console.log('PASS actual advanced drill start after retry touch');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
}
main().catch(e=>{console.error(e);process.exitCode=1});
