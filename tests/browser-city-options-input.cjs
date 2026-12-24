'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const ROOT=path.resolve(process.argv[2]||path.join(__dirname,'..')),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(ROOT,'career-progress.js'));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.glb':'model/gltf-binary','.wav':'audio/wav','.mp4':'video/mp4','.webm':'video/webm'};
async function main(){
 const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
 await store.withWrite(()=>store.create('Disposable Options QA'));
 const r=await store.actionAsync({type:'adventure',adventure:'story',step:'dream_arrival'});assert.ok(r.ok,r.error);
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
  await p.goto(uri+'/?gfx=low',{timeout:120000});await p.waitForFunction(()=>window.FreeWalk&&window.app?.engine?.renderer&&window.ringfighterGame,null,{timeout:120000});
  await p.locator('.first-menu[open] [data-entry=adventure]').tap({timeout:60000});
  await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:60000});
  await p.waitForFunction(()=>FreeWalk.playing&&FreeWalk.snapshot()?.s&&!FreeWalk.snapshot().busy&&FreeWalk.snapshot().perf.frames>0,null,{timeout:180000});
  const state=()=>p.evaluate(()=>{const f=FreeWalk.snapshot(),g=ringfighterGame.store.game();return {s:f.s,heading:f.headingTarget,zoom:f.zoom,frames:f.perf.frames,step:StoryFlow.state(g,1).current.id,coins:GameDomain.wallet(g).coins,target:f.destination,prompt:!!document.querySelector('dialog.game-player-options[open]'),map:f.mapOpen};});
  const initial=await state();console.log('REAL CONTINUE CITY',JSON.stringify(initial));assert.equal(initial.step,'dream_gym_talk');assert.equal(initial.map,false);
  await p.locator('dialog.free-walk[open] .fw-options').tap({timeout:60000});
  await p.locator('dialog.game-player-options[open]').waitFor({timeout:60000});
  const before=await state();console.log('OPTIONS START',JSON.stringify(before));
  // Actual keyboard input with the nested modal focused, not a synthetic
  // event dispatch. Zoom and movement both need to keep their street state.
  await p.keyboard.down('ArrowUp');await p.keyboard.press('Equal');
  await p.waitForFunction(n=>FreeWalk.snapshot()?.perf.frames>=n+8,before.frames,{timeout:120000});
  await p.keyboard.up('ArrowUp');
  const after=await state();console.log('OPTIONS AFTER 8 RENDER FRAMES',JSON.stringify(after));
  const move=(a,b)=>Math.hypot(a.s.x-b.s.x,a.s.z-b.s.z),zoom=(a,b)=>Math.abs(a.zoom-b.zoom);
  assert(after.prompt&&!after.map);assert.equal(after.step,before.step);assert.equal(after.coins,before.coins);assert.equal(after.target,before.target);
  if(baseline){
   assert.ok(move(before,after)>.03||zoom(before,after)>.015,'city changed behind Options');
   console.log('REPRODUCED street state changed behind Options: displacement='+move(before,after).toFixed(3)+'m zoom='+zoom(before,after).toFixed(4));
  }else{
   assert.deepEqual(after.s,before.s);assert.equal(after.heading,before.heading);assert.equal(after.zoom,before.zoom);
   // Resume is a real touch. Verify fresh arrow input again changes position.
   await p.locator('dialog.game-player-options[open] [data-option=resume]').tap({timeout:60000});
   await p.locator('dialog.game-player-options').waitFor({state:'hidden',timeout:60000});
   const resume=await state();await p.keyboard.down('ArrowUp');
   await p.waitForFunction(b=>{const f=FreeWalk.snapshot();return f?.s&&Math.hypot(f.s.x-b.x,f.s.z-b.z)>.1},resume.s,{timeout:60000});
   await p.keyboard.up('ArrowUp');const moved=await state();console.log('REAL RESUME AND WALK',JSON.stringify(moved));
   assert.equal(moved.step,before.step);assert.equal(moved.coins,before.coins);assert.equal(moved.target,before.target);
   assert.ok(!moved.prompt&&!moved.map);console.log('PASS street freezes under Options and real Resume releases movement');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))}
}
main().catch(e=>{console.error(e);process.exitCode=1});
