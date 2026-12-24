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
  await p.evaluate(({step,baseline})=>{
   const F=FreeWalk,S=StoryScenes,e=app.engine,oldAvailable=F.available.bind(F),oldOpen=F.open.bind(F),oldEnsure=e.ensureTrainingBoxer.bind(e);
   window.qaRoute={avail:baseline,fail:1,film:[],open:[],arrive:[],ensure:0};
   let q=window.qaRoute;F.available=()=>q.avail&&oldAvailable();
   // For baseline we force the actual open failure regardless of available renderer.
   if(baseline)F.available=()=>true;
   e.ensureTrainingBoxer=async(...a)=>{q.ensure++;const ret=await oldEnsure(...a);q.avail=true;return ret};
   F.open=async opts=>{q.open.push(opts);if(opts.walk===step&&q.fail>0){q.fail--;return false;}return oldOpen(opts)};
   const oldArrive=F.arrive.bind(F);F.arrive=(...a)=>{q.arrive.push(a);return oldArrive(...a)};
   S.play=(name,opts)=>{q.film.push(name);return true}; // detect unwanted film launch, do not play a false arrival
  },{step,baseline});
  await p.evaluate(step=>AdventureOldTown.before({store:ringfighterGame.store},step),step);
  if(baseline){
   await p.waitForFunction(step=>qaRoute.arrive.some(x=>x[0]===step),step,{timeout:60000});
   const out=await p.evaluate(step=>({arrive:qaRoute.arrive,films:qaRoute.film,arrived:FreeWalk.storyArrived(step),coins:GameDomain.wallet(ringfighterGame.store.game()).coins}),step);
   console.log('REPRODUCED FALSE ARRIVAL',JSON.stringify(out));assert.equal(out.arrived,true);assert.equal(out.coins,start.coins);return;
  }
  const retry=p.locator('dialog.sf-fair-walk-retry[open] button').first();
  await retry.waitFor({state:'visible',timeout:120000});
  assert.deepEqual(await p.evaluate(()=>({films:qaRoute.film,arrive:qaRoute.arrive,open:qaRoute.open.length,step:FreeWalk.storyWalk()?.step})),{films:[],arrive:[],open:0,step});
  await retry.tap({timeout:60000});await p.waitForFunction(()=>qaRoute.open.length===1,null,{timeout:120000});await p.waitForFunction(()=>!document.querySelector('dialog.sf-fair-walk-retry[open] button')?.disabled,null,{timeout:120000});
  assert.equal(await p.evaluate(()=>qaRoute.arrive.length),0);
  await retry.tap({timeout:60000});await p.waitForFunction(target=>FreeWalk.qa.town&&FreeWalk.snapshot()?.destination===target&&!FreeWalk.snapshot()?.busy,target,{timeout:180000});
  await p.waitForFunction(()=>!document.querySelector('dialog.sf-fair-walk-retry[open]'),null,{timeout:60000});
  const out=await p.evaluate(step=>({films:qaRoute.film,opens:qaRoute.open,arrive:qaRoute.arrive,s:FreeWalk.snapshot().s,target:FreeWalk.snapshot().destination,walk:FreeWalk.storyWalk(),arrived:FreeWalk.storyArrived(step),coins:GameDomain.wallet(ringfighterGame.store.game()).coins,done:StoryFlow.doneOf(ringfighterGame.store.game(),StoryFlow.find(step)),ensure:qaRoute.ensure}),step);
  console.log('ROUTE RECOVERY',JSON.stringify(out));assert.deepEqual(out.films,[]);assert.equal(out.opens.length,2);assert.equal(out.opens[1].quality,'low');assert.deepEqual(out.arrive,[]);assert.equal(out.target,target);assert.equal(out.arrived,false);assert.equal(out.done,false);assert.equal(out.coins,start.coins);assert.equal(out.walk.record.phase,'walk');assert.equal(out.walk.record.open,true);assert.equal(out.ensure,1);
  assert.equal(errors.length,0,errors.join('\n'));console.log('PASS actual city after two retry touches',step);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
}
main().catch(e=>{console.error(e);process.exitCode=1});
