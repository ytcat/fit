'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),baseline=process.argv[3]==='baseline';
const {CareerStore}=require(path.join(root,'career-progress.js'));
const disk=new Map(),seed=new CareerStore({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,String(v)),removeItem:k=>disk.delete(k)});
const player=seed.create('Disposable Combo QA',false,'lion');
assert(seed.award({id:'combo-qa-session',profileId:player.id,species:'lion',mode:'heavy',seconds:60,hits:30,attempts:40}));
assert.equal(seed.gameAction({type:'combo',comboId:'first_rhythm',mode:'training',enabled:true,species:'lion'}).ok,true);
const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4','.webm':'video/webm','.glb':'model/gltf-binary','.wav':'audio/wav','.ogg':'audio/ogg','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 try{
  let rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(rel==='/')rel='/index.html';
  const file=path.resolve(root,'.'+rel);if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  const sz=fs.statSync(file).size,range=typeof req.headers.range==='string'&&req.headers.range.match(/^bytes=(\\d+)-(\\d*)$/),h={'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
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
  // Read only the actual result of the selected action, for deterministic async completion.
  // All actions still invoke original CareerStore.actionAsync and its actual navigator.locks.
  await page.evaluate(()=>{
   const store=ringfighterGame.store,orig=store.actionAsync.bind(store);window.qaLabAction=null;
   store.actionAsync=async action=>{const lab=action.type==='combo'||action.type==='combo-buy';if(lab)qaLabAction={action:{...action},pending:true};const result=await orig(action);if(lab)qaLabAction={action:{...action},pending:false,result};return result;};
  });
  const tab=()=>page.evaluate(()=>ringfighterGame.modalTab);
  const state=()=>page.evaluate(()=>{const st=ringfighterGame.store,g=st.game();return {tab:ringfighterGame.modalTab,coins:st.wallet().coins,owned:[...g.combos.owned],training:[...g.combos.training],fight:[...g.combos.fight],purchases:g.ledger.filter(q=>q.id==='purchase:combo:corner_turn'),playing:app.engine.isPlaying,notice:document.querySelector('.game-dialog[open] .game-notice')?.textContent,free:GameDomain.freeMode()};});
  const hold=()=>page.evaluate(()=>new Promise(resolve=>navigator.locks.request('ringfighter-career-v1:atomic',()=>new Promise(release=>{window.qaLabRelease=release;resolve();}))));
  const release=()=>page.evaluate(()=>qaLabRelease());
  const settled=async()=>{await wait(()=>qaLabAction&&!qaLabAction.pending);await page.waitForTimeout(250);return page.evaluate(()=>qaLabAction.result);};
  const lab=page.locator('.game-dialog[open][data-tab=lab]');
  const closeModal=async()=>{await tap('.game-dialog[open] .game-close');await wait(()=>!document.querySelector('.game-dialog[open]'));};
  const shop=async()=>{await tap('.game-wallet');await page.locator('.game-dialog[open][data-tab=club]').waitFor({timeout:60000});};
  const openLab=async()=>{
   await shop();await tap('.store-category[data-category=combo]');
   await tap('.store-product[data-item-id=first_rhythm]');
   await page.locator('.game-dialog[open][data-tab=club] .store-detail').getByRole('button',{name:'Loadouts',exact:true}).tap({timeout:60000});
   await lab.waitFor({timeout:60000});
  };
  const trainingToggle=()=>lab.locator('[data-combo="first_rhythm"] .loadout-toggle').nth(1);

  // Scenario A: actual zero-cost .57 combo acquisition; leave Lab while write lock held.
  await openLab();const before=await state();assert(before.owned.includes('first_rhythm'));assert(!before.owned.includes('corner_turn'));
  const card=lab.locator('[data-combo="corner_turn"]');
  // Paid confirmation path when run on a real non-dev release; actual .57 native is free.
  if(!before.free){await card.locator('.combo-buy').tap();assert(await card.locator('.combo-confirm').isVisible());}
  await hold();await card.locator(before.free?'.combo-buy':'.combo-confirm .combo-buy').tap();
  await wait(()=>qaLabAction?.pending&&qaLabAction.action.type==='combo-buy');
  await closeModal();assert.equal(await tab(),null);
  await shop();await page.evaluate(()=>window.qaOtherModal=document.querySelector('.game-dialog[open]'));
  assert(!(await state()).owned.includes('corner_turn'),'write is genuinely pending while Shop open');
  await release();assert((await settled()).ok);
  const acquired=await state();console.log('AFTER ABANDONED PURCHASE',JSON.stringify(acquired));
  assert(acquired.owned.includes('corner_turn'));assert.equal(acquired.purchases.length,1);assert.equal(acquired.coins,before.coins-(before.free?0:20));
  if(baseline){assert.equal(acquired.tab,'lab');console.log('REPRODUCED: delayed acquisition closed unrelated Shop and reopened abandoned Lab');}
  else {assert.equal(acquired.tab,'club');assert(await page.evaluate(()=>document.querySelector('.game-dialog[open]')===qaOtherModal));}
  await closeModal();

  // Scenario B: original Lab is retained while toggle awaits write; normal refresh must work.
  await openLab();
  await page.evaluate(()=>window.qaOriginalLab=document.querySelector('.game-dialog[open]'));
  assert.equal(await trainingToggle().getAttribute('aria-pressed'),'true');
  await hold();await trainingToggle().tap();
  await wait(()=>qaLabAction?.pending&&qaLabAction.action.type==='combo');
  assert((await state()).training.includes('first_rhythm'));
  await release();assert((await settled()).ok);
  assert.equal(await tab(),'lab');
  assert(!await page.evaluate(()=>document.querySelector('.game-dialog[open]')===qaOriginalLab),'normal successful refresh recreates same Lab view');
  assert.equal(await trainingToggle().getAttribute('aria-pressed'),'false');
  assert(!(await state()).training.includes('first_rhythm'));assert.equal((await state()).coins,acquired.coins);
  console.log('PASS retained Lab refresh and real training equip state');

  // Scenario C: abandon real toggle instead of purchase. No unexpected Lab reopening.
  await hold();await trainingToggle().tap();
  await wait(()=>qaLabAction?.pending&&qaLabAction.action.type==='combo');
  await closeModal();assert.equal(await tab(),null);
  await release();assert((await settled()).ok);
  const toggled=await state();assert(toggled.training.includes('first_rhythm'));assert.equal(toggled.coins,acquired.coins);
  if(baseline){assert.equal(toggled.tab,'lab');await closeModal();console.log('REPRODUCED: delayed toggle recreated closed Lab');}
  else assert.equal(toggled.tab,null);

  // Scenario D: a real primary-store failure while pending and user has switched modules.
  await openLab();assert.equal(await trainingToggle().getAttribute('aria-pressed'),'true');
  await hold();await trainingToggle().tap();await wait(()=>qaLabAction?.pending&&qaLabAction.action.type==='combo');
  await closeModal();await shop();await page.evaluate(()=>{window.qaOtherModal=document.querySelector('.game-dialog[open]');window.qaBlockCareer=true;});
  await release();const failed=await settled();assert.equal(failed.ok,false);
  const failure=await state();assert.equal(failure.tab,'club');assert(failure.training.includes('first_rhythm'));assert.equal(failure.coins,acquired.coins);
  if(baseline){assert(failure.notice);console.log('REPRODUCED: stale failure notice injected into unrelated Shop');}
  else {assert.equal(failure.notice,undefined);assert(await page.evaluate(()=>document.querySelector('.game-dialog[open]')===qaOtherModal));}
  await page.evaluate(()=>window.qaBlockCareer=false);
  await closeModal();

  assert.deepEqual(errors,[]);
 }finally{await browser?.close().catch(()=>{});server.closeAllConnections();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
