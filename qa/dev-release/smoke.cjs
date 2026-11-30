'use strict';
// Run only after Pages reports success. Fresh disposable browser storage, never the owner's browser/save.
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const {chromium}=require('playwright');
const {CareerStore}=require('../../career-progress.js');
const root=path.resolve(__dirname,'../..');
(async()=>{
 let [url,version,head]=process.argv.slice(2),server=null;
 if(url==='--local-preview'){
  server=await require('../free-walk-city/serve.cjs').serve();
  url='http://127.0.0.1:'+server.address().port+'/';
 }
 assert.ok((server||/^https:\/\/[^?#]+\/$/.test(url||''))&&/^\d+\.\d+$/.test(version||'')&&/^[a-f0-9]{40}$/.test(head||''),'pass the public base URL (ending /), version and exact 40-char tested SHA');
 assert.equal(require('node:child_process').execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),head,'local tree must be the exact tested candidate');
 const files=['version.js','index.html','offline-worker.js','offline-manifest.json','adventure/free-walk/free-walk-nav.js','assets/characters/brick/brick-head.glb'];
 const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
 const marker='smoke-'+head.slice(0,10)+'-'+Date.now();
 await Promise.all(files.filter(f=>fs.existsSync(path.join(root,f))).map(async f=>{
  const response=await fetch(new URL(f+'?gav='+marker,url),{signal:AbortSignal.timeout(23000),cache:'no-store'});
  assert.ok(response.ok,f+' is available');
  assert.equal(digest(Buffer.from(await response.arrayBuffer())),digest(fs.readFileSync(path.join(root,f))),f+' differs from tested build');
 }));
 const local=new Map(),storage={getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,String(v)),removeItem:k=>local.delete(k)};
 const seed=new CareerStore(storage);await seed.withWrite(()=>seed.create('Disposable release QA'));
 assert.ok((await seed.gameAction({type:'adventure',adventure:'story',step:'dream_arrival'})).ok);
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const context=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  await context.addInitScript(({key,value})=>{if(!localStorage.getItem(key))localStorage.setItem(key,value);},{key:seed.key,value:local.get(seed.key)});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'?v='+version+'&qa='+marker+'&gfx=low',{waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForFunction(()=>window.ringfighterGame?.store.current()?.name==='Disposable release QA'&&window.GameModes&&window.FreeWalk?.available(),null,{timeout:60000});
  assert.equal(await page.evaluate(()=>APP_VERSION.number),version);
  await page.evaluate(()=>GameMainMenu.show());
  await page.locator('.first-menu [data-entry=adventure]').tap();
  await page.locator('.first-menu [data-adventure-action=continue]').tap();
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:60000});
  const before=await page.evaluate(()=>FreeWalk.snapshot().s);
  await page.locator('.fw-exit').tap();
  await page.locator('.fw-map-next').tap();
  assert.ok(+(await page.locator('.fw-map-actions button:last-child').getAttribute('data-dots'))>2,'live Next Mission route ready');
  await page.getByRole('button',{name:'Go',exact:true}).tap();
  const after=await page.evaluate(()=>FreeWalk.snapshot());
  assert.equal(after.s.x,before.x);assert.equal(after.s.z,before.z);assert.equal(after.manual.id,'bruno');
  assert.ok(await page.locator('.fw-route-help').isVisible());
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({version,head,url,files,disposableSave:true,mainFlow:'Next mission preview and Go, exact position preserved'}));
 }finally{await browser.close();if(server)await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
