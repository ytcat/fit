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
   THREE.WebGLRenderer=class{constructor(){this.domElement=document.createElement('canvas');this.shadowMap={};}setPixelRatio(){}setSize(){}render(scene,camera){camera.updateMatrixWorld();window.pinFrame={scene,camera,serial:(window.pinFrame?.serial||0)+1};}dispose(){}};
   const C=FreeWalkCore,N=FreeWalkNav,nx=64,nz=64,grid=C.grid({nx,nz,walk:new Uint8Array(nx*nz).fill(1),heights:new Float32Array(nx*nz),x0:0,z0:0,cell:1});
   const s={x:9,z:12,ry:.5},bruno={x:31,z:6,id:'bruno',step:'dream_gym_talk'},otto={x:47,z:12,id:'otto'},fair={x:13,z:17,id:'fair'},market={x:42,z:3,id:'market'};
   const planner=N.planner(grid,{nodes:[],edges:[]});
   window.GlorylandMap={build:()=>({bounds:{x0:0,x1:64,z0:0,z1:64},layout:{scale:1,blockY:.45},places:[{id:'oldtown',kind:'chapter',anchor:new THREE.Vector3(31,.5,6)},...([fair,market].map(q=>({...q,kind:'place',anchor:new THREE.Vector3(q.x,.5,q.z)})))],focusShadows(){},update(){},dispose(){}})};
   window.directEvents=[];
   const view=AdventureUI.mountNavigation({store:{game:()=>({})},app:{lang},navigation:{
    player:s,scale:1,target:id=>({otto,bruno,fair,market})[id],preview:p=>planner.find(s,p),height:()=>0,
    metres:n=>C.text(lang,'metres',{n}),label:id=>C.text(lang,id)!==id?C.text(lang,id):null,nextMission:()=>bruno,go:x=>{window.chosen=x;},direct:x=>window.directEvents.push(x),close(){},story(){}
   }});
   document.body.append(view.box);window.mapReview=view;
  },lang);
  const next=p.getByRole('button',{name:mission,exact:true}),go=p.locator('.adv-live-go');
  const direct=p.getByRole('button',{name:({en:'Go directly',he:'הגעה ישירה',ru:'Сразу туда'})[lang],exact:true});
  assert.ok(await direct.isHidden());
  assert.ok(await go.isHidden());await p.locator('.adv-stage .adv-canvas').waitFor();
  assert.equal(await p.locator('.adv-live-map .adv-pin .adv-tag').count(),0,'named labels never float over the map');
  assert.equal(await p.locator('.adv-live-map .adv-pin svg').count(),4);
  assert.equal(await p.locator('.adv-map-zoom').count(),2);assert.equal(await p.locator('.adv-live-go').count(),1);
  assert.equal(await p.locator('.adv-live-map .adv-seg,.adv-live-map .adv-route-tool').count(),0);
  const shop=p.locator('.adv-live-map .adv-pin[data-place=otto]'),fair=p.locator('.adv-live-map .adv-pin[data-place=fair]');
  const shopNames=['Otto Boxing Shop','חנות האיגרוף של אוטו','Боксёрский магазин Отто'];
  const name=shopNames[['en','he','ru'].indexOf(lang)];
  assert.equal(await shop.getAttribute('aria-label'),name);
  const checkPinFrame=async()=>p.evaluate(()=>{
   const {scene,camera}=pinFrame,stage=document.querySelector('.adv-live-map .adv-stage');
   const sprites=scene.children.filter(x=>x.name.startsWith('Destination pin: '));
   return sprites.map(sprite=>{
    const id=sprite.name.split(': ')[1],b=stage.querySelector('[data-place="'+id+'"]');
    const projected=sprite.position.clone().project(camera),expected=[(projected.x+1)*stage.clientWidth/2,(1-projected.y)*stage.clientHeight/2];
    const actual=b.style.transform.match(/translate\(([-0-9.]+)px,\s*([-0-9.]+)px\)/)?.slice(1).map(Number);
    return {id,visible:sprite.visible,dom:!!actual,same:!sprite.visible||!!actual&&expected.every((x,i)=>Math.abs(x-actual[i])<.06),
      pixels:sprite.scale.x*stage.clientHeight*camera.projectionMatrix.elements[5]/2,hiddenArt:getComputedStyle(b.querySelector('.adv-pin-icon svg')).visibility==='hidden'};
   });
  });
  // Canvas and hit targets are inserted before the renderer's first RAF.
  await p.waitForFunction(()=>window.pinFrame?.serial>=1);
  const before=await checkPinFrame();
  assert.equal(before.length,4,'each action button has exactly one same-frame WebGL destination sprite');
  assert.ok(before.every(x=>x.same&&x.hiddenArt&&Math.abs(x.pixels-36)<.01),JSON.stringify(before));
  const box=await shop.boundingBox();assert.ok(box.width>=44&&box.height>=44);
  await shop.tap();assert.ok((await p.locator('.adv-live-caption').textContent()).startsWith(name));
  assert.equal(await shop.getAttribute('aria-pressed'),'true');
  assert.equal(await p.evaluate(()=>window.chosen),undefined,'selecting a pin never commits travel');
  await p.locator('.adv-map-zoom').last().press('Enter');
  await shop.tap();assert.ok(await go.isHidden(),'tapping the selected icon clears preview');
  await shop.focus();await p.keyboard.press('Enter');assert.ok(await go.isVisible());
  await p.locator('.adv-map-zoom').last().press('Enter');
  await fair.focus();await p.keyboard.press('Space');assert.equal(await fair.getAttribute('aria-pressed'),'true');assert.equal(await shop.getAttribute('aria-pressed'),'false');
  await p.evaluate(()=>{window.inputTrace=[];for(const type of ['pointerdown','pointerup','lostpointercapture','click'])document.addEventListener(type,e=>inputTrace.push([type,e.target.className?.baseVal||e.target.className,e.pointerId,e.clientX,e.clientY]),true);});
  await p.locator('.adv-map-zoom').last().press('Enter');
  const area=await fair.boundingBox();assert.ok(area.width>=44&&area.height>=44);
  const cdp=await p.context().newCDPSession(p);
  const dispatch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const at={id:1,x:Math.round(area.x+area.width/2),y:Math.round(area.y+area.height/2)};
  const beforeDrag=await p.evaluate(()=>window.pinFrame.serial);
  await dispatch('touchStart',[at]);await dispatch('touchMove',[{...at,x:at.x+32,y:at.y+14}]);await dispatch('touchEnd',[]);
  assert.equal(await fair.getAttribute('aria-pressed'),'true','dragging from a pin must not select or clear it');
  await p.waitForFunction(serial=>window.pinFrame?.serial>serial,beforeDrag);
  const after=await checkPinFrame();
  assert.ok(after.every(x=>x.same&&Math.abs(x.pixels-36)<.01),JSON.stringify(after));
  await next.tap();try{await p.waitForFunction(()=>document.querySelector('.adv-live-next')?.getAttribute('aria-pressed')==='true',null,{timeout:3000});}catch(e){console.log(await p.evaluate(()=>({trace:inputTrace,caption:document.querySelector('.adv-live-caption').textContent,next:document.querySelector('.adv-live-next').getBoundingClientRect().toJSON()})));throw e;}assert.ok(await go.isEnabled());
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
  await p.evaluate(()=>{window.chosen=null;mapReview.select(null);});
  assert.ok(await go.isHidden());
  const pre=await next.boundingBox();
  await next.tap(); // The two-button row becomes three after touch release.
  await p.waitForFunction(()=>document.querySelector('.adv-live-next')?.getAttribute('aria-pressed')==='true');
  await go.evaluate((b,at)=>b.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1,clientX:at.x+at.width/2,clientY:at.y+at.height/2})),pre);
  assert.equal(await p.evaluate(()=>window.chosen),null,'the Next touch compatibility click cannot activate newly visible Go');
  await go.focus();await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>window.chosen?.id),'bruno','real keyboard Go still commits');
  assert.ok(await direct.isVisible());
  await direct.tap();
  assert.deepEqual(await p.evaluate(()=>window.directEvents),[{id:'bruno',step:'dream_gym_talk'}],'one touch requests direct arrival exactly once');
  console.log('PASS touch map labels, next mission preview and Go in '+lang+' '+w+'x'+h);await p.close();
 }
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
