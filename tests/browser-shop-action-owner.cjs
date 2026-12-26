'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const disk=new Map(),seed=new CareerStore({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,String(v)),removeItem:k=>disk.delete(k)});
const player=seed.create('Disposable Shop QA',false,'lion');
assert(seed.award({id:'shop-qa-session',profileId:player.id,species:'lion',mode:'heavy',seconds:60,hits:30,attempts:40}));
assert(seed.award({id:'shop-qa-session3',profileId:player.id,species:'lion',mode:'heavy',seconds:60,hits:30,attempts:40}));
assert(seed.award({id:'shop-qa-session2',profileId:player.id,species:'lion',mode:'heavy',seconds:60,hits:30,attempts:40}));
const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  const sz=fs.statSync(file).size,range=typeof req.headers.range==='string'&&req.headers.range.match(/^bytes=(\d+)-(\d*)$/),h={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  if(range){const start=+range[1],end=range[2]?Math.min(sz-1,+range[2]):sz-1;if(start>end)return res.writeHead(416).end();res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+sz,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res);}
  else{res.writeHead(200,{...h,'Content-Length':sz});fs.createReadStream(file).pipe(res);}
 }catch{res.writeHead(404).end();}
});
(async()=>{
 await new Promise((resolve,reject)=>server.listen(0,'127.0.0.1',resolve).once('error',reject));
 let browser;
 try{
  browser=await chromium.launch({...(process.env.GOTR_CHROMIUM_EXECUTABLE?{executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--mute-audio']});
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGEERROR',e.message);});
  await page.addInitScript(({key,record})=>{
   Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});
   localStorage.setItem(key,record);
   window.qaBlockCareer=false;
   const original=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){if(window.qaBlockCareer&&k===key)throw new DOMException('QA career-primary quota failure','QuotaExceededError');return original.call(this,k,v);};
  },{key:seed.key,record:seed.export()});
  await page.goto('http://127.0.0.1:'+server.address().port+'/?gfx=low',{timeout:120000});
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:120000});
  const tap=async sel=>{console.log('TAP',sel);await page.locator(sel).tap({timeout:60000});console.log('TAPPED',sel);};
  await tap('.first-menu[open] [data-entry=train]');
  await wait(()=>app.engine.trainingBoxerReady===true&&!document.querySelector('.first-menu[open]'));
  console.log('REAL TRAINING ARENA READY');
  // Only lower raster cost for the already-loaded scene while testing native DOM menus.
  await page.evaluate(()=>{app.engine.renderer.render=()=>{};});
  if(await page.locator('#trainingDrawer[open]').count()){
   await tap('#trainingDrawer[open] [data-equipment="none"]');
   await wait(()=>app.engine.targetMode==='none'&&!document.querySelector('#trainingDrawer[open]'));
  }
  // Observe real user actions without replacing save, presentation, or modal logic.
  await page.evaluate(()=>{
   const store=ringfighterGame.store,orig=store.actionAsync.bind(store);window.qaShopAction=null;
   store.actionAsync=async action=>{const shop=['buy','equip'].includes(action.type);if(shop)qaShopAction={action:{...action},pending:true};const result=await orig(action);if(shop)qaShopAction={action:{...action},pending:false,result};return result;};
  });
  const state=()=>page.evaluate(()=>{
   const st=ringfighterGame.store,g=st.game(),m=GamePresentation.materials(app.engine.coach);
   return {tab:ringfighterGame.modalTab,coins:st.wallet().coins,owned:[...g.inventory],equipment:g.equipment.gloves,
    purchases:g.ledger.filter(q=>q.id.startsWith('purchase:gloves_')).map(q=>q.id),
    gloves:[...m.slots.gloves].map(mat=>mat.color.toArray()),
    playing:app.engine.isPlaying,notice:document.querySelector('.game-dialog[open] .game-notice')?.textContent,
    free:GameDomain.freeMode()};
  });
  const hold=()=>page.evaluate(()=>new Promise(resolve=>navigator.locks.request('ringfighter-career-v1:atomic',()=>new Promise(release=>{window.qaShopRelease=release;resolve();}))));
  const release=()=>page.evaluate(()=>qaShopRelease());
  const settled=async()=>{await wait(()=>qaShopAction&&!qaShopAction.pending);await page.waitForTimeout(250);return page.evaluate(()=>qaShopAction.result);};
  const closeModal=async()=>{await tap('.game-dialog[open] .game-close');await wait(()=>!document.querySelector('.game-dialog[open]'));};
  const shop=async()=>{await tap('.game-wallet');await page.locator('.game-dialog[open][data-tab=club]').waitFor({timeout:60000});};
  const history=async()=>{await shop();await page.locator('.game-dialog[open][data-tab=club]').getByRole('button',{name:'History',exact:true}).tap();await page.locator('.game-dialog[open][data-tab=history]').waitFor({timeout:60000});};
  const product=id=>'.store-product[data-item-id='+id+']';
  const purchase=async id=>{
    await tap(product(id));const preview=await state();
    const detail=page.locator('.store-detail');
    if(!preview.free){
      await detail.getByRole('button',{name:/^Buy/}).tap();
      await detail.locator('.store-confirm').waitFor({timeout:60000});
    }
    await hold();await tap('.store-detail .store-pay');
    await wait(id=>qaShopAction?.pending&&qaShopAction.action.itemId===id,id);
    return preview;
  };
  const base=await state();assert.equal(base.equipment,'gloves_default');assert(base.gloves.length>0);
  // Actual purchase while another tab's storage write lock is held, close
  // Shop, open actual History, then finish save. No stale preview or notice.
  await shop();const midnight=await purchase('gloves_midnight');
  assert.notDeepEqual(midnight.gloves,base.gloves);
  await closeModal();await history();
  await page.evaluate(()=>window.qaHistory=document.querySelector('.game-dialog[open]'));
  assert(!(await state()).owned.includes('gloves_midnight'));
  await release();assert((await settled()).ok);
  let now=await state();console.log('AFTER ABANDONED PURCHASE',JSON.stringify(now));
  assert.equal(now.tab,'history');assert(await page.evaluate(()=>document.querySelector('.game-dialog[open]')===qaHistory));
  assert(now.owned.includes('gloves_midnight'));assert.equal(now.purchases.filter(q=>q==='purchase:gloves_midnight').length,1);
  assert.equal(now.equipment,'gloves_default');assert.equal(now.coins,base.coins-(base.free?0:25));
  assert.deepEqual(now.gloves,baseline?midnight.gloves:base.gloves);assert.equal(!!now.notice,baseline);
  await closeModal();assert.deepEqual((await state()).gloves,base.gloves);

  // Saved inventory failure must not paint an abandoned preview or toast
  // onto History; the real CareerStore must roll back completely.
  const beforeFailure=await state();
  await shop();const jade=await purchase('gloves_jade');assert.notDeepEqual(jade.gloves,base.gloves);
  await closeModal();await history();
  await page.evaluate(()=>{window.qaHistory=document.querySelector('.game-dialog[open]');window.qaBlockCareer=true;});
  await release();assert.equal((await settled()).ok,false);
  now=await state();console.log('ABANDONED SAVE FAIL',JSON.stringify(now));
  assert.equal(now.tab,'history');assert(await page.evaluate(()=>document.querySelector('.game-dialog[open]')===qaHistory));
  assert.deepEqual(now.owned,beforeFailure.owned);assert.equal(now.coins,beforeFailure.coins);
  assert.deepEqual(now.purchases,beforeFailure.purchases);assert.equal(now.equipment,'gloves_default');
  assert.deepEqual(now.gloves,baseline?jade.gloves:base.gloves);assert.equal(!!now.notice,baseline);
  await page.evaluate(()=>window.qaBlockCareer=false);await closeModal();

  // A normal retained Shop purchase still refreshes its own card and
  // previews the selected (not yet equipped) item. If player selects a
  // different item during the await, the current selection owns preview.
  await shop();await purchase('gloves_jade');
  await tap(product('gloves_midnight'));
  assert.deepEqual((await state()).gloves,midnight.gloves);
  await release();assert((await settled()).ok);
  now=await state();console.log('RETAINED NEW SELECTION',JSON.stringify(now));
  assert.equal(now.tab,'club');assert(now.owned.includes('gloves_jade'));
  assert.equal(now.purchases.filter(q=>q==='purchase:gloves_jade').length,1);
  assert.equal(now.equipment,'gloves_default');
  assert.deepEqual(now.gloves,baseline?jade.gloves:midnight.gloves);
  await tap(product('gloves_jade'));
  assert.equal(await page.locator('.store-detail').getAttribute('data-state'),'owned');
  await page.locator('.store-detail').getByRole('button',{name:'Equip',exact:true}).tap();
  await wait(()=>qaShopAction&&!qaShopAction.pending&&qaShopAction.action.type==='equip');
  assert((await settled()).ok);
  now=await state();assert.equal(now.equipment,'gloves_jade');assert.deepEqual(now.gloves,jade.gloves);
  assert.equal(await page.locator('.store-detail').getAttribute('data-state'),'equipped');
  await closeModal();assert.deepEqual((await state()).gloves,jade.gloves);
  assert.equal((await state()).tab,null);assert.deepEqual(errors,[]);
  console.log(baseline?'REPRODUCED abandoned preview and status + selection races':'PASS Shop ownership, latest selection, real save failure and equip.');
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
