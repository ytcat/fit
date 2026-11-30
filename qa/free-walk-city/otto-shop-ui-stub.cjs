'use strict';
// Browser interaction and real ledger in a tiny scene/renderer fixture. No GPU contexts permitted.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-webgl','--disable-webgl2','--disable-gpu']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const base='http://127.0.0.1:'+server.address().port,errors=[];
  p.on('pageerror',e=>errors.push(e.stack));
  const html='<meta charset="utf-8"><header><div class="club-head-tools"></div></header><nav class="club-navigation"></nav><div class="ringside-toolbar"></div><div id="stageContainer"><canvas></canvas></div>';
  await p.route('**/otto-fixture.html',r=>r.fulfill({contentType:'text/html;charset=utf-8',body:html}));
  await p.goto(base+'/otto-fixture.html');
  const add=path=>p.addScriptTag({url:base+'/'+path});
  for(const path of ['assets/vendor/three.min.js','adventure/story/gym-delivery-core.js','game-domain.js','career-progress.js','game-presentation.js','adventure/gloryland-map.js','adventure/story/story-sets.js','adventure/story/market-sets.js','adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk.js','adventure/portraits.js','main-menu.js']) await add(path);
  await p.evaluate(async()=>{
   if(document.createElement('canvas').getContext('webgl'))throw Error('GPU fixture disabled incorrectly');
   const store=new CareerProgress.CareerStore(localStorage);await store.withWrite(()=>store.create('Otto QA'));
   for(let i=0;i<4;i++)await store.awardAsync({id:'otto-ui-'+i,profileId:store.current().id,species:'lion',mode:'heavy',seconds:60,hits:30,attempts:40});
   const root=new THREE.Group(),scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(),stage=document.querySelector('#stageContainer');
   scene.add(root);
   window.app={lang:'en',engine:{career:{store,active:false},scene,camera,isPlaying:false,coach:{root,species:'lion',joints:{handL:new THREE.Group(),handR:new THREE.Group()}},
    renderer:{capabilities:{getMaxAnisotropy:()=>1},domElement:stage.firstElementChild,render(){},info:{render:{calls:0,triangles:0}}},arena:{},stage}};
   window.AdventureUI={render(){}};window.GameMainMenu.show=()=>true;
   window.FreeWalkTown={build(){const market={x:116,z:-56},otto={x:181.19849,z:-53.05869};return {S:3,scene:new THREE.Scene(),
    targets:{market,otto},places:[{id:'market',x:market.x,z:market.z,r:25,spawn:market}],grid:{allowed:()=>true,height:()=>0,top:()=>0,
     nearest:(x,z)=>({x,z}),move(s,vx,vz,dt){s.x+=vx*dt;s.z+=vz*dt;}},update(){},dispose(){},snapshot(){return {};}};}};
  });
  await add('game-shell.js');
  await p.evaluate(()=>ringfighterGame.open('adventure'));
  await p.locator('.game-wallet').click();
  assert.equal(await p.locator('.game-store h2').textContent(),'Otto Boxing Shop');
  assert.equal(await p.locator('.store-otto-caption span').textContent(),'Welcome to my shop!');
  assert.ok(await p.locator('.store-otto-welcome [data-who=otto]').count());
  assert.equal(await p.evaluate(()=>app.engine.scene.name),'Otto Boxing Shop interior');
  await p.locator('.store-otto-skip').click();
  assert.equal(await p.locator('.store-otto-welcome').count(),0);
  await p.locator('.game-store .game-close').click();
  assert.equal(await p.evaluate(()=>ringfighterGame.modalTab),'adventure');
  await p.evaluate(async()=>{await FreeWalk.open({start:'market'});});
  await p.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
  assert.equal(await p.locator('.fw-otto-door').isVisible(),false);
  const position=await p.evaluate(()=>{const {x,z}=FreeWalk.qa.town.targets.otto;FreeWalk.qa.teleport(x,z);FreeWalk.qa.walk(0,0,.25);return FreeWalk.snapshot().s;});
  assert.ok(await p.locator('.fw-otto-door').isVisible());
  await p.locator('.fw-otto-door').click();
  assert.equal(await p.evaluate(()=>FreeWalk.snapshot().shopOpen),true);
  await p.locator('.store-otto-skip').click();
  for(const [slot,id] of [['gloves','delivery-glove-oxblood'],['belt','belt_midnight']]){
   await p.locator('.store-category[data-category="'+slot+'"]').click();
   assert.equal(await p.locator('.store-product').first().getAttribute('data-item-id'),id);
   await p.locator('.store-product[data-item-id="'+id+'"]').click();
   await p.locator('.store-detail button').click();
   await p.locator('.store-detail button.store-pay').click();
   await p.waitForFunction(item=>ringfighterGame.store.game().inventory.includes(item),id);
   await p.locator('.store-detail button').click();
   await p.waitForFunction(({slot,id})=>ringfighterGame.store.game().equipment[slot]===id,{slot,id});
  }
  await p.locator('.game-store .game-close').click();
  const after=await p.evaluate(()=>{const s=ringfighterGame.store;return {pos:FreeWalk.snapshot().s,shop:FreeWalk.snapshot().shopOpen,
   balance:s.wallet().coins,equipment:s.game().equipment,stage:document.getElementById('stageContainer').closest('.free-walk')!==null};});
  assert.deepEqual(after.pos,position);assert.equal(after.shop,false);assert.ok(after.stage);assert.equal(after.balance,79);
  assert.equal(after.equipment.gloves,'delivery-glove-oxblood');assert.equal(after.equipment.belt,'belt_midnight');
  for(const lang of ['he','ru']){
   await p.evaluate(l=>{app.lang=l;FreeWalk.qa.walk(0,0,.3);},lang);
   await p.locator('.fw-otto-door').click();
   const expected=lang==='he'?'ברוכים הבאים לחנות שלי!':'Добро пожаловать в мой магазин!';
   assert.equal(await p.locator('.store-otto-caption span').textContent(),expected);
   await p.locator('.game-store .game-close').click();
  }
  assert.deepEqual(errors,[]);console.log('Otto no-WebGL browser: shortcut and doorway, room, three caption languages, actual charged and equipped items, exact street state restored.');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
