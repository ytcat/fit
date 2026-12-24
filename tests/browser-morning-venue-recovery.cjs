'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]||path.join(__dirname,'..')), baseline=process.argv[3]==='baseline', kind=process.argv[4]||'film';
assert.ok(['film','continue'].includes(kind));
const {CareerStore}=require(path.join(ROOT,'career-progress.js')), A=require(path.join(ROOT,'adventure-progress.js'));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.glb':'model/gltf-binary','.wav':'audio/wav','.mp4':'video/mp4','.webm':'video/webm'};
async function main(){
 const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
 await store.withWrite(()=>store.create('Disposable morning recovery QA'));
 const until=kind==='film'?'fair_back_gym':'morning_prep';
 for(const id of [...A.dreamSteps.slice(0,3),'clean_gym',...A.dreamSteps.slice(3,A.dreamSteps.indexOf(until))]){
  const m=A.missions.find(a=>a.id===id);const action=A.storyEvents.includes(id)?{type:'adventure',adventure:'story',step:id,outcome:id==='first_brick'?'lost':['market_robber','docks_fight'].includes(id)?'won':undefined}:{type:'adventure',adventure:'mission',missionId:id,measured:{[m.metric]:id==='clean_gym'?m.thresholds[2]:m.thresholds[0]}};
  const r=await store.actionAsync(action);assert.ok(r.ok,id+': '+r.error);if(id==='clean_gym'){const wage=await store.actionAsync({type:'job',jobId:'clean_gym',stars:3});assert.ok(wage.ok,wage.error)}
 }
 const id=store.current().id;
 let server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');const p=path.join(ROOT,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname));if(!p.startsWith(ROOT)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end('not found')};
  res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const uri='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--mute-audio']});
 const ctx=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});const p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
 try{
  await p.addInitScript(({key,record,id})=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});if(localStorage.getItem(key))return;localStorage.setItem(key,record);localStorage.setItem('gotr.adv.intro.'+id,'1');},{key:store.key,record:data.get(store.key),id});
  await p.goto(uri+'/?gfx=low',{timeout:120000});await p.waitForFunction(()=>window.FreeWalk&&window.app?.engine?.renderer&&window.AdventureOldTown&&window.StoryScenes&&window.ringfighterGame,null,{timeout:120000});
  const start=await p.evaluate(()=>({v:APP_VERSION.number,current:StoryFlow.state(ringfighterGame.store.game(),1).current.id,coins:GameDomain.wallet(ringfighterGame.store.game()).coins,done:StoryFlow.doneOf(ringfighterGame.store.game(),StoryFlow.find('morning_prep'))}));console.log('READY',kind,JSON.stringify(start));assert.equal(start.v,fs.readFileSync(path.join(ROOT,'version.js'),'utf8').match(/number:'([^']+)'/)[1]);assert.equal(start.current,until);assert.equal(start.done,false);
  await p.evaluate(async kind=>{
    const g=ringfighterGame,S=StoryScenes,e=app.engine,store=g.store;
    await e.ensureTrainingBoxer();
    const q=window.qaMorning={map:0,films:[],changes:0,start:0};
    const originalOpen=g.open.bind(g);g.open=(tab,...args)=>{if(tab==='adventure')q.map++;return originalOpen(tab,...args)};
    const originalStart=g.startTraining.bind(g);g.startTraining=(...args)=>{q.start++;return originalStart(...args)};
    const originalAction=store.actionAsync.bind(store);store.actionAsync=async a=>{
      if(a.type==='venue'){q.changes++;if(q.changes===1)return {ok:false,error:'controlled first venue transaction failure'};}
      return originalAction(a);
    };
    if(kind==='film'){
      gotrBoot.adventure(store.current().id);GameMainMenu.close?.();
      // Real saved Fair arrival, then intercept only the expensive film playback.
      FreeWalk.arrive('fair_back_gym',{x:156.52,z:-115.75,ry:0});
      S.play=(name,options)=>{q.films.push(name);q.onDone=options.onDone;return true};
      const ctx={store,startTraining:g.startTraining,change:async action=>{const r=await store.actionAsync(action);if(r.ok)g.apply();return r.ok;}};
      AdventureOldTown.playFilm(ctx,'fair_back_gym');
    }
  },kind);
  if(kind==='film'){
    await p.waitForFunction(()=>typeof qaMorning.onDone==='function',null,{timeout:120000});
    await p.evaluate(()=>qaMorning.onDone({skipped:true})); // controlled completed cinematic handoff, not playback certification
  }else{
    await p.locator('.first-menu[open] [data-entry=adventure]').tap({timeout:60000});
    await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  }
  const state=()=>p.evaluate(()=>({map:qaMorning.map,changes:qaMorning.changes,start:qaMorning.start,coins:GameDomain.wallet(ringfighterGame.store.game()).coins,current:StoryFlow.state(ringfighterGame.store.game(),1).current.id,filmDone:StoryFlow.doneOf(ringfighterGame.store.game(),StoryFlow.find('fair_back_gym')),done:StoryFlow.doneOf(ringfighterGame.store.game(),StoryFlow.find('morning_prep')),films:qaMorning.films.slice()}));
  const wantFilms=kind==='film'?['dream_morning_rematch']:[];
  if(baseline){
    await p.waitForFunction(()=>qaMorning.map===1,null,{timeout:60000});
    const out=await state();console.log('REPRODUCED FORCED MAP AFTER FAILED MORNING VENUE',JSON.stringify(out));
    assert.deepEqual(out,{map:1,changes:1,start:0,coins:start.coins,current:'morning_prep',filmDone:true,done:false,films:wantFilms});assert.deepEqual(errors,[]);return;
  }
  const retry=p.locator('dialog.sf-gym-result[open] #sfBeat .sf-beat-main').first();
  await retry.waitFor({state:'visible',timeout:120000});await p.waitForFunction(()=>!document.querySelector('dialog.sf-gym-transition[open]'),null,{timeout:60000});
  // Let the former 1.8-second forced Map timer elapse before Retry.
  await p.waitForTimeout(2200);
  const out=await state();console.log('LOCAL MORNING RETRY READY',JSON.stringify(out));
  assert.deepEqual(out,{map:0,changes:1,start:0,coins:start.coins,current:'morning_prep',filmDone:true,done:false,films:wantFilms});
  await retry.tap({timeout:60000});await p.waitForFunction(()=>!!app.engine.career.active&&app.engine.targetMode==='pads'&&AdventureOldTown.run?.id==='morning_prep'&&!AdventureOldTown.run.ended,null,{timeout:180000});
  const final={...await state(),mode:await p.evaluate(()=>app.engine.targetMode)};
  console.log('REAL MORNING DRILL AFTER RETRY',JSON.stringify(final));
  assert.deepEqual(final,{map:0,changes:2,start:1,coins:start.coins,current:'morning_prep',filmDone:true,done:false,films:wantFilms,mode:'pads'});
  assert.deepEqual(errors,[]);console.log('PASS retry at existing gym without another film, Map, wallet or progress change');
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
}
main().catch(e=>{console.error(e);process.exitCode=1});
