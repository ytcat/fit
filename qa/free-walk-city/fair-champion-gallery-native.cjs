'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const A=require('../../adventure-progress.js');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e);});
  page.on('console',m=>{if(m.type()==='warning'||m.type()==='error')console.error('browser: '+m.text());});
  const data=new Map(),profile=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
  await profile.withWrite(()=>profile.create('Gallery QA / נועה'));
  profile.transaction(()=>{const a=profile.game().adventure;
   a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fair_kai'));a.story.firstBrick='lost';
   a.missions.clean_gym={stars:3,plays:1,value:75};
  });
  await page.addInitScript(({key,value})=>{localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','he');},{key:profile.key,value:data.get(profile.key)});
  await page.route('**/free-walk.js?*',r=>{
   const code=fs.readFileSync('adventure/free-walk/free-walk.js','utf8')
     .replace('function frame(delta) {','function frame(delta) { if(window.galleryTest) return;');
   const end=code.lastIndexOf('})();'), probe=`window.galleryTest={
     preview(){
       const R=run,rr=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
       rr.setSize(393,852,false);rr.outputEncoding=THREE.sRGBEncoding;rr.toneMapping=THREE.ACESFilmicToneMapping;
       R.camera.aspect=393/852;R.camera.updateProjectionMatrix();
       R.rig.root.traverse(o=>{if(o.isSkinnedMesh){o.skeleton.frame=-1;o.skeleton.update();}});
       rr.render(R.town.scene,R.camera);
       const url=rr.domElement.toDataURL('image/webp',.93);
       rr.dispose();rr.forceContextLoss();return url;
     },
     anchors(){return run?.pavilionView?.anchors||[];},
     set(x,z,heading=Math.PI/2){
       if(!FreeWalk.qa.teleport(x,z)) throw Error('Blocked gallery point: '+x+','+z);
       const R=run;
       R.s.ry=R.turn=heading;
       const at=Math.max(performance.now(),R.last.guide+210);
       for(let j=0;j<12;j++)step(1/60,at+j*17,true);
       place(true);
     }
   };`;
   return r.fulfill({contentType:'text/javascript',body:code.slice(0,end)+probe+code.slice(end)});
  });
  await page.goto('http://localhost:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.FreeWalk&&window.app?.engine?.coach?.anatomy,null,{timeout:90000});
  if(process.env.GOTR_FAIR_INPUT_ONLY)await page.evaluate(()=>{
    app.engine.renderer.render=()=>{};
    const build=FreeWalkTown.build;FreeWalkTown.build=(...a)=>{const t=build(...a);t.ready=async()=>true;return t;};
  });
  await page.locator('.first-menu [data-entry=adventure]').evaluate(el=>el.click());
  await page.locator('.first-menu [data-adventure-action=continue]').evaluate(el=>el.click());
  console.log('entered Adventure from the title menu');
  await page.waitForFunction(()=>FreeWalk.qa.town||window.StoryScenes?.playing==='dream_fair_invite',null,{timeout:90000});
  if(await page.evaluate(()=>window.StoryScenes?.playing==='dream_fair_invite')) {
    await page.locator('dialog.dream-scene .dream-skip').evaluate(el=>el.click());
  }
  await page.waitForFunction(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy,null,{timeout:40000}).catch(async e=>{
    console.error('startup state',await page.evaluate(()=>({plan:FreeWalk.storyPlan(),film:window.StoryScenes?.playing,snap:FreeWalk.snapshot(),dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.className)})));
    throw e;
  });
  console.log('street ready',await page.evaluate(()=>FreeWalk.storyPlan().step));
  const q=await page.evaluate(()=>{
   const T=FreeWalk.qa.town,{x,z,frontZ}=T.map.layout.fairTentEntrance, S=T.S;
   const museum=T.scene.getObjectByName('Champion gallery: four originals');
   return {x:x*S,z:z*S,front:frontZ*S,uv:[...museum.geometry.attributes.uv.array],solid:museum.userData.fwSolid};
  });
  assert.equal(q.uv.length,48);assert.ok(q.uv.every(Number.isFinite));assert.equal(q.solid,false);
  const panel=page.locator('.fw-exhibit');
  await expectStatus();
  async function expectStatus(){assert.equal(await page.locator('.fw-goal').innerText(),'כדי להמשיך בסיפור, לך לאוהל התצוגה של קאי רו ביריד.');}
  await page.evaluate(q=>galleryTest.set(q.x,q.front+1.08),q);
  const gate=page.locator('.fw-fair-choice');
  await gate.waitFor({state:'visible'});
  assert.equal(await page.locator('dialog.free-walk').getAttribute('data-pavilion'),null);
  await gate.getByRole('button',{name:'להישאר ביריד',exact:true}).tap();
  assert.equal(await gate.isVisible(),false);
  assert.equal(await page.evaluate(()=>FreeWalk.storyPlan().step),'fair_kai');
  const arcade=await page.evaluate(()=>FreeWalk.snapshot().fairSkillEntries);
  assert.ok(arcade.length>1&&arcade.filter(e=>e.visible).length>1,'multiple attractions remain available in this story walk');
  console.log('decline stayed at fair');
  await page.evaluate(q=>{galleryTest.set(q.x,q.front+3.6);galleryTest.set(q.x,q.front+1.08);},q);
  await gate.getByRole('button',{name:'להמשיך בסיפור',exact:true}).tap();
  await page.evaluate(q=>galleryTest.set(q.x,q.z+1.0),q);
  // The injected fixture freezes the automatic town step while the choice is
  // open. Drive a nearby active step after the decode, as normal play does.
  await page.waitForFunction(q=>{
   galleryTest.set(q.x,q.z+1.0);
   return FreeWalk.qa.town.scene.getObjectByName('Champion gallery: four originals').material.map?.image?.complete;
  },q);
  assert.equal(await page.locator('.fw-exhibit-list').count(),0);
  assert.equal(await panel.isVisible(),false,'no blanket greeting');
  const anchors=await page.evaluate(()=>galleryTest.anchors());
  assert.equal(anchors.length,9,'all exhibit anchors sit on reachable actual town floor');
  for(const target of anchors){
    const {id}=target;
    await page.evaluate(e=>{const T=FreeWalk.qa.town,a=T.map.layout.fairTentEntrance;galleryTest.set((a.x+e.x)*T.S,(a.z+e.z)*T.S);},target);
    assert.equal(await panel.locator('.fw-exhibit-speaker').textContent(),'Gallery QA / נועה');
    assert.equal(await panel.getByRole('button').count(),0,'there is no visible exhibit button');
    assert.equal(await page.locator('dialog.free-walk').getAttribute('data-thought'),'fair_'+id);
    if(id==='belt')assert.equal(await panel.locator('p').innerText(),'החגורה הראשונה של קאי. ראיתי את הקרב הזה איזה עשרים פעם.');
  }
  const layout=language=>panel.evaluate((el,language)=>{
   const parent=el.closest('dialog'),lang=parent.lang;
   if(language)parent.lang=language;
   const sample={
    grid:getComputedStyle(el).direction,
    blocksInput:getComputedStyle(el).pointerEvents!=='none',
    text:['.fw-exhibit-title','.fw-exhibit-speaker','.fw-exhibit-copy p'].map(selector=>{
     const {direction,textAlign}=getComputedStyle(el.querySelector(selector));
     return {direction,textAlign};
    })};
   parent.lang=lang;return sample;
  },language);
  const hebrew=await layout(null),latinLayout=await layout('en');
  assert.equal(hebrew.grid,'ltr');
  assert.equal(hebrew.blocksInput,false);
  assert.ok(hebrew.text.every(t=>t.textAlign==='right'),JSON.stringify(hebrew));
  assert.equal(hebrew.text[1].direction,'ltr','mixed-name label has automatic direction');
  // No right-alignment rule in English or Russian.
  assert.ok(latinLayout.text.every(t=>t.textAlign!=='right'),JSON.stringify(latinLayout));
  const translations=await page.evaluate(()=>['en','he','ru'].map(l=>FreeWalkCore.text(l,'championLine')));
  assert.match(translations[0],/Kai/);assert.match(translations[2],/Ка[йя]/);
  await page.locator('.fw-zoom button').last().tap();
  await page.locator('.fw-zoom button').last().tap();
  await page.evaluate(q=>{
   galleryTest.set(q.x+.52,q.z+.23);
   const p=document.querySelector('dialog.free-walk'), h=p.querySelector('.story-host');
   const img=document.createElement('img');
   img.src=galleryTest.preview();img.id='qa-gallery-preview';img.style='position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none';h.append(img);
  },q);
  await page.locator('#qa-gallery-preview').evaluate(img=>img.decode());
  if(process.argv[2])await page.screenshot({path:process.argv[2],timeout:30000});
  await page.evaluate(q=>galleryTest.set(q.x,q.z+1),q);
  assert.equal(await panel.isVisible(),false,'retreat hides the active thought without a tap');
  assert.equal(await page.evaluate(()=>FreeWalk.storyPlan().step),'fair_kai');
  await page.evaluate(q=>galleryTest.set(q.x,q.front+1.08),q);
  await page.waitForFunction(()=>window.StoryScenes?.playing==='dream_fair_departure'||FreeWalk.storyPlan().step==='fair_back_gym',null,{timeout:120000});
  if(await page.evaluate(()=>window.StoryScenes?.playing==='dream_fair_departure')) {
    await page.locator('dialog.dream-scene .dream-skip').evaluate(el=>el.click());
  }
  await page.waitForFunction(()=>FreeWalk.snapshot()?.walk==='fair_back_gym'&&!FreeWalk.snapshot().busy,null,{timeout:120000});
  const ret=await page.evaluate(()=>{const w=FreeWalk.snapshot(),T=FreeWalk.qa.town;return {s:w.s,p:T.targets.kai_tent,to:w.destination,done:ringfighterGame.store.game().adventure.story.done};});
  assert.ok(Math.hypot(ret.s.x-ret.p.x,ret.s.z-ret.p.z)<.2,'return walk starts outside the tent');
  assert.equal(ret.to,'bruno');
  assert.equal(ret.done.filter(x=>x==='fair_kai').length,1);
  assert.equal(ret.done.includes('fair_back_gym'),false,'back to the gym not completed by the cutscene');
  assert.deepEqual(errors,[]);
  console.log('PASS Hebrew phone HUD, both story choices, all nine exhibits and one real departure handoff');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
