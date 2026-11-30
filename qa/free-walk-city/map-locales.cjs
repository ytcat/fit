'use strict';
// Phone touch/localized UI contract with actual route engine and canvas; no WebGL.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{serve}=require('./serve.cjs');
(async()=>{
 const server=await serve(), browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-gpu','--disable-webgl']});
 try {
  for(const [lang,w,h,mission,action,title] of [
   ['en',393,852,'Next mission','Go','Bruno’s gym'],['he',375,667,'המשימה הבאה','צא','חדר הכושר של ברונו'],
   ['ru',852,393,'Следующее задание','В путь','Зал Бруно']]){
   const p=await browser.newPage({viewport:{width:w,height:h},hasTouch:true,isMobile:true}),base='http://127.0.0.1:'+server.address().port;
   await p.route('**/nav-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="./adventure/free-walk/free-walk.css"><body></body>'}));
   await p.goto(base+'/nav-fixture.html');
   for(const file of ['free-walk-core.js','free-walk-nav.js'])await p.addScriptTag({url:base+'/adventure/free-walk/'+file});
   await p.evaluate(lang=>{
    const C=FreeWalkCore,N=FreeWalkNav,nx=64,nz=64,grid=C.grid({nx,nz,walk:new Uint8Array(nx*nz).fill(1),heights:new Float32Array(nx*nz),x0:0,z0:0,cell:1});
    const s={x:9,z:12,ry:.5},bruno={x:32,z:35,id:'bruno',step:'dream_gym_talk'};
    const places=['market','fair','oldtown','docks'].map((id,index)=>({id,x:4+index*14,z:25,door:{x:4+index*14,z:25}}));
    const map={bounds:{x0:0,x1:64,z0:0,z1:64},layout:{land:[[0,0],[64,0],[64,64],[0,64]],blocks:[],roads:[],streets:[]}};
    const view=N.view({map,S:1,grid,places},s,{plan:N.planner(grid,{nodes:[],edges:[]}),hasActive:()=>false,lang:()=>lang,metres:n=>C.text(lang,'metres',{n}),label:id=>C.text(lang,id),nextMission:()=>bruno,go:x=>{window.chosen=x;},close(){},home(){},clear(){}});
    document.body.append(view.box);view.paint();
   },lang);
   const next=p.getByRole('button',{name:mission,exact:true}),go=p.getByRole('button',{name:action,exact:true});
   assert.ok(await go.isDisabled());await next.tap();assert.ok(await go.isEnabled());
   const caption=await p.locator('.fw-map-caption').textContent();assert.ok(caption.startsWith(title),caption);
   const first=await p.locator('.fw-map-board').getAttribute('data-revealed');
   const total=+(await p.locator('.fw-map-board').getAttribute('data-route-dots'));
   assert.ok(+first>=1&&+first<total&&total>=4,'progressive reveal starts at the player, not all at once');
   await p.waitForFunction(()=>{const b=document.querySelector('.fw-map-board').dataset;return b.revealed===b.routeDots;});
   const actual=await p.evaluate(()=>({dir:getComputedStyle(document.querySelector('.fw-city-map')).direction,bad:[...document.querySelectorAll('.fw-city-map button:not([hidden])')].some(b=>{const {width,height,left,right,top,bottom}=b.getBoundingClientRect();return width<43||height<43||left<0||right>innerWidth+.5||top<0||bottom>innerHeight+.5;})}));
   assert.deepEqual(actual,{dir:'ltr',bad:false});await go.tap();
   assert.deepEqual(await p.evaluate(()=>[chosen.step,chosen.id,chosen.points[0].x,chosen.points[0].z]),['dream_gym_talk','bruno',9,12]);
   console.log('PASS touch map labels, next mission preview and Go in '+lang+' '+w+'x'+h);await p.close();
  }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
