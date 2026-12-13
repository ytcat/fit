'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'), sources=['practice-layout.js','modes-menu.js','main-menu.js'];
const words={
 en:['Continue','New Game','Resume','Main Menu'],
 he:['המשך','משחק חדש','המשך','תפריט ראשי'],
 ru:['Продолжить','Новая игра','Продолжить','Главное меню']
};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox','--disable-gpu']});
 try{
 for(const [width,height] of [[375,667],[393,852],[667,375]])for(const [lang,labels] of Object.entries(words)){
  const p=await b.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.clock.install();
  await p.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1">
   <header><div>Title</div><div>Old choices</div></header>
   <div id="techniqueBar"></div><div><button id="camFront"></button><button id="camBack"></button><button id="camSide"></button></div>
   <div><button id="defaultCoach">Lion</button><button id="rabbitCoach">Rabbit</button></div>
   <div><div><span id="biomechanicsLabel"></span></div></div><div><span id="modelStatusBadge"></span></div>
   <button id="prevBtn"></button><button id="nextBtn"></button><div><div><span id="lblRound"></span></div></div><div><span id="lblLevel"></span></div>
   <div><button id="playBtn"></button></div><div><span id="orbitHint"></span></div><div><div><span id="drillTier"></span></div></div>
   <main id="stageContainer" style="height:170px"></main><footer></footer>`);
  for(const file of ['main-menu.css','modes-menu.css','adventure/free-walk/free-walk.css'])await p.addStyleTag({content:fs.readFileSync(path.join(root,file),'utf8')});
  await p.evaluate(lang=>{
   const log=window.proof=[], profiles=[{id:'original',name:'Yossi Playtest',species:'lion'}];
   const store={data:{profiles},active:'original',current(){return profiles.find(q=>q.id===this.active);}};
   const e={isPlaying:true,targetMode:'train',career:{
    async forkAdventure(){profiles.push({id:'new-slot',name:store.current().name});store.active='new-slot';log.push('fork');},
    async activateProfile(i){store.active=i;log.push('activate:'+i);},async finish(){log.push('finish');}
   }};
   window.app={lang,setLanguage:l=>{app.lang=l;},engine:e,audio:{muted:false},updatePlayBtnText(){}};
   window.ringfighterGame={store,home:o=>log.push(['entry',o,store.current().id]),close:()=>log.push('close'),activity:true};
   window.trainingControls={chooseTarget:v=>{e.targetMode=v;log.push('station:'+v);}};
   window.CareerProgress={displayName:p=>p.name};
   window.gotrBoot={adventure:v=>log.push(['autoRoute',v]),mode:()=>''};
   window.FreeWalk={playing:false,close(how){log.push('walk:'+how);this.playing=false;}};
  },lang);
  for(const file of sources)await p.addScriptTag({content:fs.readFileSync(path.join(root,file),'utf8')});
  const home=p.locator('dialog.first-menu[data-menu-page=home]');
  const adventure=p.locator('dialog.first-menu[data-menu-page=adventure]');
  const options=p.locator('dialog.game-player-options[open]');
  const tap=loc=>loc.tap({timeout:2500});
  await p.evaluate(()=>{GameModes.attach();GameMainMenu.show();window.originalScene=document.querySelector('.first-menu-scene');});
  assert.equal(await p.evaluate(()=>document.activeElement?.classList.contains('first-menu-art')),true);
  assert.equal(await home.locator('[data-entry=adventure]').evaluate(el=>el.matches(':focus-visible')),false);
  await p.keyboard.press('Tab');
  assert.equal(await home.locator('[data-entry=adventure]').evaluate(el=>el.matches(':focus-visible')),true);
  assert.notEqual(await home.locator('[data-entry=adventure]').evaluate(el=>getComputedStyle(el).outlineStyle),'none');
  const adventurePage=async()=>{
   await tap(home.locator('[data-entry=adventure]'));await p.clock.fastForward(1010);
   await adventure.waitFor();
   assert.equal(await p.evaluate(()=>document.querySelector('.first-menu-scene')===originalScene),true);
   assert.equal(await adventure.locator('form,select,input,.first-menu-settings').count(),0);
   assert.equal(await adventure.locator('.first-menu-choices button').count(),2);
   assert.deepEqual(await adventure.locator('.first-menu-choices button span:first-child').allTextContents(),labels.slice(0,2));
   assert.equal(await adventure.locator('.first-menu-adventure-back').count(),1);
   assert.equal(await adventure.locator('.first-menu-motion-start:visible').count(),0,'the optional video control must never appear on Adventure');
   const visibleButtons=await adventure.locator('button:visible').all();
   assert.equal(visibleButtons.length,3,'the two save actions and Back are the only Adventure controls');
   for(const item of visibleButtons){
    const r=await item.boundingBox(); assert.ok(r&&r.height>=43.9&&r.y>=0&&r.y+r.height<=height+1,JSON.stringify({lang,width,height,r}));
   }
  };
  await adventurePage();await tap(adventure.locator('.first-menu-adventure-back'));await home.waitFor();
  await adventurePage();
  const continueRow=adventure.locator('[data-adventure-action=continue]');
  await tap(continueRow);
  assert.equal(await continueRow.evaluate(row=>row.classList.contains('is-selected')),true);
  assert.equal(await p.evaluate(()=>proof.some(a=>a[0]==='entry')),false,'Continue must wait for its selection feedback');
  await p.clock.fastForward(1010);
  assert.deepEqual(await p.evaluate(()=>proof.find(a=>a[0]==='entry')),['entry',{resumePosition:true},'original']);
  // The upper tool and old practice-options entry now both open only the modern panel.
  await tap(p.locator('#gameModes .gm-fab')); await options.waitFor();
  assert.deepEqual(await options.locator('button span:first-child').allTextContents(),labels.slice(2));
  const styles=await options.locator('[data-option=resume]').evaluate(b=>{
    const pseudo=['::before','::after'].map(p=>[getComputedStyle(b,p).content,getComputedStyle(b,p).clipPath]);
    return {pseudo,rounded:parseFloat(getComputedStyle(b.closest('dialog')).borderRadius),buttonHeight:b.getBoundingClientRect().height};
  });
  assert.deepEqual(styles.pseudo,[['none','none'],['none','none']],'no full-dialog slash layers from the home menu');
  assert.ok(styles.rounded>=16&&styles.buttonHeight>=44);

  assert.equal(await p.evaluate(()=>app.engine.isPlaying),false);
  assert.equal(await p.locator('#gameModesList:not([hidden]),#practiceControls[open]').count(),0);
  await tap(options.locator('[data-option=resume]'));await p.waitForFunction(()=>app.engine.isPlaying);
  await tap(p.locator('#openPracticeControls'));await options.waitFor();assert.equal(await p.locator('#practiceControls[open]').count(),0);
  await tap(options.locator('[data-option=resume]'));await p.waitForFunction(()=>app.engine.isPlaying);
  await p.evaluate(()=>{
   const drawer=document.createElement('dialog');drawer.className='ringside-drawer';
   drawer.append(document.querySelector('#openPracticeControls'));document.body.append(drawer);
   drawer.addEventListener('close',()=>app.engine.isPlaying=true);drawer.showModal();app.engine.isPlaying=false;
  });
  await tap(p.locator('#openPracticeControls'));await options.waitFor();
  assert.equal(await p.locator('.ringside-drawer[open],#practiceControls[open]').count(),0);
  await tap(options.locator('[data-option=resume]'));await p.waitForFunction(()=>app.engine.isPlaying);
  // An active fight has no Options or manual Pause. A stale event must not open Options either.
  await p.evaluate(()=>{app.engine.targetMode='fight';GameModes.paint();});
  await p.locator('#gameModes .gm-fab').waitFor({state:'hidden'});
  await p.locator('#playBtn').waitFor({state:'hidden'});
  await p.evaluate(()=>document.querySelector('#gameModes .gm-fab').click());
  assert.equal(await options.count(),0,'no Options panel from a hidden fight control');
  assert.equal(await p.evaluate(()=>app.engine.isPlaying),true,'fight keeps playing');
  // The completed result button is tested in fight-ui.test.cjs. Verify its
  // real destination handler here without reopening removed mid-bout UI.
  assert.equal(await p.evaluate(()=>GameMainMenu.returnToMainMenu()),true);await home.waitFor();
  assert.equal(await p.evaluate(()=>app.engine.targetMode),'none');
  await p.evaluate(()=>{window.originalScene=document.querySelector('.first-menu-scene');});
  await adventurePage();
  const newRow=adventure.locator('[data-adventure-action=new]');
  await tap(newRow);
  assert.equal(await newRow.evaluate(row=>row.classList.contains('is-selected')),true);
  assert.equal(await p.evaluate(()=>proof.includes('fork')),false,'New Game must wait for its selection feedback');
  await p.clock.fastForward(1010);
  await p.waitForFunction(()=>proof.some(a=>a[0]==='entry'&&a[2]==='new-slot'));
  assert.deepEqual(await p.evaluate(()=>proof.filter(a=>a[0]==='entry').at(-1)),['entry',{freshAdventure:true},'new-slot']);
  assert.equal(await p.evaluate(()=>ringfighterGame.store.current().name),'Yossi Playtest');
  // Walk top-layer trigger uses the same Options, but never changes scene playback on Resume.
  await p.evaluate(()=>{
   const walk=document.createElement('dialog');walk.className='free-walk';
   const trigger=document.createElement('button');trigger.id='syntheticWalkOptions';trigger.textContent='…';
   trigger.onclick=()=>GameMainMenu.options({walk:true});walk.append(trigger);document.body.append(walk);walk.showModal();
   FreeWalk.playing=true;app.engine.isPlaying=true;
  });
  await tap(p.locator('#syntheticWalkOptions'));await options.waitFor();
  assert.equal(await p.evaluate(()=>app.engine.isPlaying),true);
  await tap(options.locator('[data-option=resume]'));assert.equal(await p.evaluate(()=>FreeWalk.playing),true);
  await tap(p.locator('#syntheticWalkOptions'));await tap(options.locator('[data-option=home]'));await home.waitFor();
  assert.ok(await p.evaluate(()=>proof.includes('walk:quiet')));
  assert.deepEqual(errors,[]);await p.close();
  console.log(`PASS ${width}×${height} ${lang}: actual touch menu entry, no legacy Options, Resume, Main Menu, fork, walk`);
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
