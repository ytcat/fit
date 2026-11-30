'use strict';
// Localization/touch contract of the same AdventureUI used by the WebGL game.
// A lightweight renderer here isolates UI; map-live-3d.cjs covers real rendering.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-gpu','--disable-webgl']});
 try{
 for(const [lang,w,h,mission,action,title] of [
  ['en',393,852,'Next mission','Go','Bruno’s gym'],['he',375,667,'המשימה הבאה','צא','חדר הכושר של ברונו'],
  ['ru',852,393,'Следующее задание','В путь','Зал Бруно']]){
  const p=await browser.newPage({viewport:{width:w,height:h},hasTouch:true,isMobile:true}),base='http://127.0.0.1:'+server.address().port;
  await p.route('**/nav-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="./adventure/free-walk/free-walk.css"><link rel="stylesheet" href="./adventure/adventure.css"><body></body>'}));
  await p.goto(base+'/nav-fixture.html');
  for(const file of ['assets/vendor/three.min.js','adventure/free-walk/free-walk-core.js','adventure/free-walk/free-walk-nav.js','adventure/adventure-ui.js'])await p.addScriptTag({url:base+'/'+file});
  await p.evaluate(lang=>{
   THREE.WebGLRenderer=class{constructor(){this.domElement=document.createElement('canvas');this.shadowMap={};}setPixelRatio(){}setSize(){}render(_scene,camera){camera.updateMatrixWorld();}dispose(){}};
   const C=FreeWalkCore,N=FreeWalkNav,nx=64,nz=64,grid=C.grid({nx,nz,walk:new Uint8Array(nx*nz).fill(1),heights:new Float32Array(nx*nz),x0:0,z0:0,cell:1});
   const s={x:9,z:12,ry:.5},bruno={x:32,z:35,id:'bruno',step:'dream_gym_talk'},otto={x:40,z:37,id:'otto'};
   const planner=N.planner(grid,{nodes:[],edges:[]});
   window.GlorylandMap={build:()=>({bounds:{x0:0,x1:64,z0:0,z1:64},layout:{scale:1,blockY:.45},places:[],focusShadows(){},update(){},dispose(){}})};
   const view=AdventureUI.mountNavigation({store:{game:()=>({})},app:{lang},navigation:{
    player:s,scale:1,target:id=>id==='otto'?otto:null,preview:p=>planner.find(s,p),height:()=>0,
    metres:n=>C.text(lang,'metres',{n}),label:id=>C.text(lang,id),nextMission:()=>bruno,go:x=>{window.chosen=x;},close(){},story(){}
   }});
   document.body.append(view.box);window.mapReview=view;
  },lang);
  const next=p.getByRole('button',{name:mission,exact:true}),go=p.locator('.adv-live-go');
  assert.ok(await go.isHidden());await p.locator('.adv-stage .adv-canvas').waitFor();await next.tap();assert.ok(await go.isEnabled());
  const caption=await p.locator('.adv-live-caption').textContent();assert.ok(caption.startsWith(title),caption);
  const stage=p.locator('.adv-live-map .adv-stage'), first=+(await stage.getAttribute('data-route-revealed')), total=+(await stage.getAttribute('data-route-dots'));
  assert.ok(first<total&&total>=4,'progressive reveal starts at the player, not all at once');
  await p.waitForFunction(()=>{const b=document.querySelector('.adv-live-map .adv-stage').dataset;return b.routeRevealed===b.routeDots;});
  const actual=await p.evaluate(()=>({dir:getComputedStyle(document.querySelector('.adv-live-map')).direction,bad:[...document.querySelectorAll('.adv-live-actions button:not([hidden])')].some(b=>{const {width,height,left,right,top,bottom}=b.getBoundingClientRect();return width<43||height<43||left<0||right>innerWidth+.5||top<0||bottom>innerHeight+.5;})}));
  assert.deepEqual(actual,{dir:'ltr',bad:false});await go.tap();
  assert.deepEqual(await p.evaluate(()=>[chosen.step,chosen.id,chosen.points[0].x,chosen.points[0].z]),['dream_gym_talk','bruno',9,12]);
  if(lang==='en'){
   await p.waitForTimeout(1100); // existing 3D camera settles on the current route
   const b=await stage.boundingBox();assert.ok(b);
   await p.touchscreen.tap(b.x+b.width/2-19,b.y+b.height/2+25);
   await p.waitForFunction(()=>document.querySelector('.adv-live-caption').textContent.startsWith('Picked point'));
   await go.tap();
   const picked=await p.evaluate(()=>({id:chosen.id,story:chosen.story,start:chosen.points[0],requested:chosen.requested}));
   assert.equal(picked.id,null);assert.equal(picked.story,false);
   assert.deepEqual(picked.start,{x:9,z:12});assert.ok(Number.isFinite(picked.requested.x)&&Number.isFinite(picked.requested.z));
  }
  console.log('PASS touch map labels, next mission preview and Go in '+lang+' '+w+'x'+h);await p.close();
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
