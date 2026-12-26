'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.GOTR_PLAYWRIGHT||'playwright');
const root=path.resolve(__dirname,'../..');
const types={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',webp:'image/webp',png:'image/png',svg:'image/svg+xml',glb:'model/gltf-binary',wav:'audio/wav'};
(async()=>{
const s=http.createServer((req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost'),f=decodeURIComponent(u.pathname).replace(/^\//,'')||'index.html',prod=req.headers.host?.startsWith('127.');
  if(f.includes('..')){res.writeHead(404);res.end();return;}
  let data=fs.readFileSync(path.join(root,f));
  if(f==='version.js'&&prod)data=Buffer.from(data.toString().replace("channel:'dev'","channel:'live'"));
  res.writeHead(200,{'Content-Type':(types[f.split('.').at(-1)]||'application/octet-stream')+'; charset=utf-8'});res.end(data);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>s.listen(0,r));
const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{
 const mk=async(prod=false)=>{
  const ctx=await b.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const p=await ctx.newPage();p.setDefaultTimeout(40000);
  await p.addInitScript(()=>{localStorage.setItem('gotr.adv.nointro','1');Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await p.goto('http://'+(prod?'127.0.0.1':'localhost')+':'+s.address().port+'/?gfx=low',{waitUntil:'domcontentloaded'});
  console.log('loaded',prod);await p.waitForFunction(()=>window.ringfighterGame?.store&&app.engine.coach?.root,null,{timeout:90000});
  await p.evaluate(async()=>{const d=ringfighterGame.store;if(!d.current())await d.withWrite(()=>d.create('Original QA',false,'lion',true));for(const el of document.querySelectorAll('dialog[open]'))el.close();});
  await p.evaluate(()=>{app.setLanguage('en');ringfighterGame.open('adventure',{onReady:h=>h.select('oldtown')});});
  await p.locator('.sf-quest').waitFor({state:'attached'});console.log('Adventure sheet',prod);
  return {ctx,p,errors};
 };
 const {ctx,p,errors}=await mk();
 let panel=p.locator('.sf-dev-tools');await panel.locator('summary').tap();await panel.locator('select').selectOption('clean_gym');
 assert.ok(await panel.getByRole('button',{name:'Play selected mission'}).isDisabled());
 assert.ok(await panel.getByRole('button',{name:'Mark complete'}).isDisabled());
 assert.ok(await panel.getByText(/first Brick bout/).isVisible());
 const original=await p.evaluate(()=>JSON.stringify(ringfighterGame.store.current()));
 await panel.getByRole('button',{name:'Test on a separate save'}).tap();
 await p.waitForFunction(()=>ringfighterGame.store.current()?.qaSource);
 await p.getByRole("button",{name:/Let.s go/}).tap();
 await p.waitForFunction(()=>StoryScenes.playing==='dream_clean_gym',null,{timeout:90000});
 assert.equal(await p.evaluate(()=>JSON.stringify(ringfighterGame.store.data.profiles.find(v=>v.id===ringfighterGame.store.current().qaSource))),original);
 await p.evaluate(()=>{StoryScenes.stop();for(const d of document.querySelectorAll('dialog[open]'))d.close();});
 // Return using the real control after a new Adventure view if a scene closed the old one.
 await p.evaluate(()=>{ringfighterGame.open('adventure',{onReady:h=>h.select('oldtown')});});
 panel=p.locator('.sf-dev-tools');await panel.waitFor({state:'attached'});
 if(!(await panel.getByText('Return to original save.',{exact:true}).isVisible()))await panel.locator('summary').tap();
 await panel.getByText('Return to original save.',{exact:true}).tap();
 await p.waitForFunction(()=>!ringfighterGame.store.current()?.qaSource);
 assert.equal(await p.evaluate(()=>JSON.stringify(ringfighterGame.store.current())),original);
 await panel.locator('select').selectOption('first_brick');
 await panel.getByRole('button',{name:'Mark complete',exact:true}).tap();
 assert.ok(await panel.getByRole('button',{name:'Confirm completion',exact:true}).isVisible());
 await panel.getByRole('button',{name:'Cancel',exact:true}).tap();
 assert.equal(await p.evaluate(()=>JSON.stringify(ringfighterGame.store.current())),original);
 await panel.getByRole('button',{name:'Mark complete',exact:true}).tap();await panel.getByRole('button',{name:'Confirm completion',exact:true}).tap();
 await p.waitForFunction(()=>AdventureProgress.dreamDone(ringfighterGame.store.game(),'first_brick'));
 await panel.locator('select').selectOption('clean_gym');await panel.getByRole('button',{name:'Mark complete',exact:true}).tap();await panel.getByRole('button',{name:'Confirm completion',exact:true}).tap();
 await p.waitForFunction(()=>AdventureProgress.dreamDone(ringfighterGame.store.game(),'clean_gym'));
 assert.equal(await p.evaluate(()=>ringfighterGame.store.wallet().coins),0);
 // The old drill still stands in when the first night's mini-game cannot load: this check plays that way.
 await p.evaluate(()=>{GymGames.off=true;});
 await panel.locator('select').selectOption('night_shadow');await panel.getByRole('button',{name:'Play selected mission'}).tap();
 // The first play opens the night-training film directly. On a repeat play,
 // the real prelude instead offers the normal start control. Do not tap DEV
 // mission Skip here: this check must still start the selected actual drill.
 const entry=await p.waitForFunction(()=>{
  if(StoryScenes.playing==='dream_night_training')return 'film';
  if(document.querySelector('#sfBeat .sf-beat-main'))return 'prelude';
 },null,{timeout:90000});
 if(await entry.jsonValue()==='film')await p.locator('dialog.dream-scene[open] .dream-skip').tap();
 else await p.locator('#sfBeat').getByRole('button',{name:/Let.s go/}).tap();
 await p.waitForFunction(()=>AdventureOldTown.run?.id==='night_shadow'&&!!app.engine.career.active,null,{timeout:90000});
 await ctx.close();
 const prod=await mk(true);
 assert.equal(await prod.p.locator('.sf-dev-tools').count(),0);
 assert.equal(await prod.p.evaluate(async()=>{const s=ringfighterGame.store;return (await s.actionAsync({type:'adventure-dev-complete',id:'first_brick',confirmed:true,profile:s.current().id})).ok;}),false);
 assert.deepEqual(errors,[]);assert.deepEqual(prod.errors,[]);
 console.log('PASS actual Adventure 393×852: locked stockroom via separate save, return, cancel/confirm, minimum safe completion, eligible training, production hidden and action denied');
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
