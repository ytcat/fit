'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const {CareerStore}=require('../../career-progress.js'),A=require('../../adventure-progress.js');
const out=process.argv[2]||'/tmp/gotr-brick-postfight',mode=process.env.GOTR_BRICK_RENDER||'logic';
const cases=(process.argv[3]||'first-loss,first-forced-win,rematch-win,rematch-loss').split(',');
fs.mkdirSync(out,{recursive:true});
const log=(c,s,v)=>console.log(c,s,v===undefined?'':JSON.stringify(v));
async function seed(rematch){
 const data=new Map(),store=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
 await store.withWrite(()=>store.create('Disposable Brick Continuity QA'));
 const action=async a=>{const r=await store.actionAsync({type:'adventure',...a});assert.ok(r.ok,JSON.stringify(r));};
 for(const id of (rematch?[...A.dreamSteps.slice(0,-1)]:['dream_arrival'])){
  if(A.storyEvents.includes(id)){
   await action({adventure:'story',step:id,outcome:id==='first_brick'?'lost':'won'});
   if(id==='first_brick')await action({adventure:'gym-delivery',pairs:12,play:1});
  }else{
   const m=A.missions.find(m=>m.id===id);
   await action({adventure:'mission',missionId:id,measured:{[m.metric]:m.thresholds[2]}});
  }
 }
 return {key:store.key,value:data.get(store.key)};
}
(async()=>{
 const server=await serve(),b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--renderer-process-limit=1']});
 try{
  const base=process.env.GOTR_BRICK_URL||'http://127.0.0.1:'+server.address().port,results=[];
  for(const kase of cases){
   const filmReload=kase==='rematch-win-film-reload';
   const rematch=kase.startsWith('rematch'),won=filmReload||kase.endsWith('win'),cancel=kase.endsWith('cancel'),fallback=kase.endsWith('fallback'),reload=!filmReload&&kase.endsWith('reload'),step=rematch?'brick':'first_brick';
   const scene=rematch?'dream_chapter_end':'dream_after_brick',p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block',deviceScaleFactor:1}),errors=[];
   const lang=process.env.GOTR_BRICK_LANG||'en', cleanHud=kase==='first-hud';p.setDefaultTimeout(35000);
   const checkPanel=async(selector,buttons,image)=>{
    const panel=p.locator(selector);
    await panel.waitFor({state:'visible',timeout:90000});
    const actual=await panel.evaluate(d=>{
      const visible=e=>e&&!e.hidden&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility==='visible';
      return {modal:d.matches(':modal'),controls:[...d.querySelectorAll('.sf-beat-acts button')].map(b=>{
        const r=b.getBoundingClientRect(), hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        return visible(b)&&b.contains(hit);
      }),hud:[...document.querySelectorAll('#gameModes .gm-tool,#gameModes .gm-fab,#fighterPad,#fightKnockout,#fightResults,#manualControls,#camLock,#playBtn')].filter(visible).map(x=>x.id||x.className)};
    });
    assert.deepEqual(actual,{modal:true,controls:Array(buttons).fill(true),hud:[]});
    if(mode!=='logic')await p.screenshot({path:path.join(out,image)});
   };
   const devSkip=async id=>{
    await p.locator('[data-dev-skip-mission='+id+']:visible').tap();
    await p.getByRole('button',{name:'Confirm completion',exact:true}).tap();
   };
   p.on('pageerror',e=>{errors.push(e.message);log(kase,'pageerror',e.stack);});
   p.on('console',m=>{if(m.type()==='warning'&&/Brick street return|free walk|dream/.test(m.text()))log(kase,'warning',m.text());});
   await p.addInitScript(({kv,lang})=>{if(!localStorage.getItem(kv.key))localStorage.setItem(kv.key,kv.value);localStorage.setItem('shadowbox-language',lang);Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2,configurable:true});},{kv:await seed(rematch),lang});
   // Capture whether a visible Skip gets actual native input while the film
   // warms up. Record native input without retrying or masking a failed gate.
   if(cleanHud)await p.addInitScript(()=>{
    const trace=window.qaGymEarlyTap={input:[],longTasks:[]};
    try{
     new PerformanceObserver(entries=>{
      for(const e of entries.getEntries())trace.longTasks.push([Math.round(e.startTime),Math.round(e.duration)]);
      trace.longTasks.sort((a,b)=>b[1]-a[1]);trace.longTasks.length=Math.min(8,trace.longTasks.length);
     }).observe({type:'longtask',buffered:true});
    }catch{}
    for(const type of ['pointerdown','pointerup','touchstart','touchend','click']){
     document.addEventListener(type,e=>{
      if(e.target.closest?.('dialog.dream-scene'))trace.input.push([Math.round(performance.now()),type,e.target.className]);
     },{capture:true,passive:true});
    }
   });
   if(mode==='logic')await p.route('**/assets/vendor/three.min.js*',async q=>{
    const res=await q.fetch();await q.fulfill({response:res,body:await res.text()+`;window.THREE.WebGLRenderer=class {
     constructor(o={}){this.domElement=o.canvas||document.createElement('canvas');this.shadowMap={};this.capabilities={getMaxAnisotropy:()=>1};this.info={render:{calls:0,triangles:0,frame:0},programs:[]};this.width=this.height=this.ratio=1;this.viewport=new THREE.Vector4(0,0,1,1);}
     setPixelRatio(r){this.ratio=r||1;}getPixelRatio(){return this.ratio;}
     setSize(w,h,style=true){this.width=w;this.height=h;this.domElement.width=w*this.ratio;this.domElement.height=h*this.ratio;if(style){this.domElement.style.width=w+'px';this.domElement.style.height=h+'px';}}
     getSize(v){return v.set(this.width,this.height);}getDrawingBufferSize(v){return v.set(this.domElement.width,this.domElement.height);}
     render(){this.info.render.frame++;}compile(){}initTexture(){}dispose(){}forceContextLoss(){}
     getRenderTarget(){return this.target||null;}setRenderTarget(v){this.target=v;}
     getClearColor(o){return o.copy(this.clearColor||new THREE.Color(0));}getClearAlpha(){return this.alpha??1;}
     setClearColor(c,a=1){this.clearColor=new THREE.Color(c);this.alpha=a;}clear(){}
     getViewport(v){return v.copy(this.viewport);}setViewport(x,y,w,h){typeof x==='object'?this.viewport.copy(x):this.viewport.set(x,y,w,h);}
     setScissor(){}setScissorTest(){}getContext(){return {getExtension:()=>null};}
    };`});
   });
   await p.goto(base+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:70000});
   const wait=(fn,arg,timeout=60000)=>p.waitForFunction(fn,arg,{timeout,polling:100});
   await wait(()=>window.app?.engine?.renderer&&window.FreeWalkTown&&window.ringfighterGame?.store?.current());
   // Hosted software WebGL can spend seconds on one arena frame. Keep the
   // real renderer, simulation, native controls and all offscreen/explicit
   // evidence draws; sample only ordinary displayed frames in this CI mode.
   if(mode==='software')await p.evaluate(()=>{
    const wrap=R=>{let frame=0;const draw=R.render.bind(R);
     R.render=(s,c)=>{if(window.__brickCapture||R.getRenderTarget()||frame++%6===0)return draw(s,c);};
     return R;
    };
    const T=THREE.WebGLRenderer;
    wrap(app.engine.renderer);
    THREE.WebGLRenderer=function(...args){return wrap(new T(...args));};
   });
   if(mode==='sample')await p.evaluate(()=>{
    const wrap=R=>{const draw=R.render.bind(R);R.render=(s,c)=>{if(window.__brickCapture||R.getRenderTarget())return draw(s,c);};return R;};
    const T=THREE.WebGLRenderer;
    wrap(app.engine.renderer);
    THREE.WebGLRenderer=function(...args){return wrap(new T(...args));};
    const build=FreeWalkTown.build;
    FreeWalkTown.build=(...args)=>{const t=build(...args);t.ready=async f=>{f?.(1);return true;};return t;};
   });
   const draw=async (name,view)=>{if(mode==='logic')return;await p.evaluate(view=>{
    const e=app.engine;window.__brickCapture=true;
    if(view==='street')e.renderer.render(FreeWalk.qa.town.scene,FreeWalk.qa.camera);
    else { const f=e.fightIQDemo; f?.frame?.(performance.now(),1/60); }
    window.__brickCapture=false;
   },view);await p.screenshot({path:path.join(out,kase+'-'+name+'.png'),timeout:60000});};
   if(rematch&&process.env.GOTR_LEGACY==='1')throw Error('baseline expects first bout');
   await p.locator('.first-menu [data-entry=adventure]').tap();
   await p.locator('.first-menu [data-adventure-action=continue]').tap();
   if(rematch){
    // A completed morning session is saved inside the gym. Check that
    // Continue reaches the existing film rather than the old street route.
    await wait(()=>StoryScenes.playing==='dream_fight_night'||FreeWalk.playing);
    assert.deepEqual(await p.evaluate(()=>({film:StoryScenes.playing,street:FreeWalk.playing})),{film:'dream_fight_night',street:false});
    log(kase,'Adventure > Continue → real gym rematch film');
   }else{
    await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy);
    log(kase,'Adventure > Continue → actual town');
    await p.evaluate(()=>{const t=FreeWalk.qa.town,at=t.targets.bruno;if(!FreeWalk.qa.teleport(at.x,at.z))throw Error('real gym door is blocked');});
    await wait(()=>StoryScenes.playing==='dream_gym_talk');
    // Force time for browser paints during the actual save; a slow phone
    // must have the opaque transition rather than bare Training.
    await p.evaluate(cleanHud=>{
      const store=ringfighterGame.store,action=store.actionAsync.bind(store);
      let release;const gate=new Promise(resolve=>{release=resolve;});
      window.qaGymSaveRelease=release;
      let blocked=false;
      store.actionAsync=(a,...rest)=>{
        if(cleanHud&&a.type==='venue'&&!blocked){blocked=true;return Promise.resolve({ok:false,error:'controlled venue interruption'});}
        return a.step==='dream_gym_talk'?gate.then(()=>action(a,...rest)):action(a,...rest);
      };
    },cleanHud);
    // On hosted software WebGL the tap reaches the real button before the
    // renderer acknowledges the action. Keep a single native tap and allow
    // time for that acknowledgement without weakening the cover assertion.
    await p.locator('dialog.dream-scene .dream-skip').tap({timeout:cleanHud?90000:35000}).catch(async error=>{
     if(cleanHud){
      try{
       const state=await Promise.race([p.evaluate(()=>{
        const d=DreamScenes.debug,renderer=app.engine.renderer,button=document.querySelector('dialog.dream-scene .dream-skip'),box=button?.getBoundingClientRect();
        return {scene:d?.id,phase:d?.phase,t:d?.t,warm:d?.warm,graphicsLost:d?.graphicsLost,
          contextLost:renderer.getContext()?.isContextLost?.(),sampledAt:Math.round(performance.now()),hit:box&&document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)?.className,
          dialogs:[...document.querySelectorAll('dialog[open]')].map(x=>x.className),...window.qaGymEarlyTap};
       }),new Promise(r=>setTimeout(()=>r({rendererUnresponsive:true}),5000))]);
       log(kase,'early native Skip diagnostic',state);
      }catch(cause){log(kase,'early native Skip diagnostic unavailable',String(cause));}
     }
     throw error;
    });
   }
   if(!rematch&&process.env.GOTR_LEGACY!=='1'){
    await wait(()=>!!document.querySelector('.sf-gym-transition[open]'));
    const cover=await p.evaluate(()=>{
      const d=document.querySelector('.sf-gym-transition[open]'),r=d.getBoundingClientRect();
      return {modal:d.matches(':modal'),background:getComputedStyle(d).backgroundColor,rect:[r.x,r.y,r.width,r.height],viewport:[innerWidth,innerHeight]};
    });
    assert.ok(cover.modal&&cover.background==='rgb(20, 29, 36)'&&cover.rect[0]<=1&&cover.rect[1]<=1&&cover.rect[2]>=cover.viewport[0]-1&&cover.rect[3]>=cover.viewport[1]-1,JSON.stringify(cover));
    log(kase,'opaque loading cover during held save',cover);
   }
   if(!rematch)await p.evaluate(()=>window.qaGymSaveRelease());
   if(cleanHud){
    await checkPanel('dialog[data-gym-prompt=first_brick][open]',3,'brick-ready.png');
    await p.locator('dialog[data-gym-prompt=first_brick] .sf-beat-main').tap();
   }
   if(rematch){await wait(()=>StoryScenes.playing==='dream_fight_night');await p.locator('dialog.dream-scene .dream-skip').tap();}
   await wait(id=>AdventureOldTown.run?.id===id&&!!app.engine.arena?.fightView?.gymFight,step);
   const pre=await p.evaluate(()=>({mode:app.engine.targetMode,group:app.engine.arena.fightView.gymFight.ring,profile:ringfighterGame.store.current().id,history:ringfighterGame.store.game().history.length}));
   assert.equal(pre.group,rematch);
   await p.locator('.sf-gym-transition').waitFor({state:'detached'});
   log(kase,'native bout in gym',pre);
   if(reload&&rematch)await p.evaluate(()=>{
    const open=FreeWalk.open;FreeWalk.open=(o={})=>{
      if(!o.fromGymFight)return open(o);
      window.qaBrickStreetHandoff=true;return new Promise(()=>{});
    };
   });
   if(fallback)await p.evaluate(()=>{const open=FreeWalk.open;FreeWalk.open=(o={})=>o.fromGymFight?Promise.resolve(false):open(o);});
   if(rematch&&!reload&&!filmReload&&!fallback&&!cancel)await p.evaluate(()=>{
    const open=FreeWalk.open,attempts=window.qaBrickReturnAttempts=[];
    FreeWalk.open=(o={})=>{
     if(o.fromGymFight)attempts.push(o.quality??null);
     return open(o);
    };
   });
   await p.evaluate(w=>{const v=app.engine.arena.fightView,m=v.match,s=v.careerEntry.species;m.finish(w?s:s==='lion'?'rabbit':'lion','KO',true);},won);
   if(cancel){
    await p.evaluate(()=>GameMainMenu.options());
    await p.locator('.game-player-options [data-option=home]').tap();
    await p.waitForTimeout(2600);
    assert.ok(await p.locator('.first-menu[open]').isVisible());
    assert.deepEqual(await p.evaluate(()=>({old:AdventureOldTown.run,walk:FreeWalk.playing,film:StoryScenes.playing})),{old:null,walk:false,film:null});
    log(kase,'explicit Home stays Home after old timer');await p.close();continue;
   }
   if(!rematch||won){
    await wait(id=>StoryScenes.playing===id,scene,cleanHud?180000:60000).catch(async error=>{
      if(cleanHud){
        const state=await p.evaluate(()=>{
          const e=app.engine,m=e.arena?.fightView?.match;
          return {playing:e.isPlaying,phase:m?.phase,phaseTime:m?.phaseTime,result:m?.result?.winner??null,
            first:AdventureOldTown.run?.id,ended:AdventureOldTown.run?.ended,scene:StoryScenes.playing,
            dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.className)};
        });
        log(kase,'post-bout diagnostic',state);
      }
      throw error;
    });
    if(filmReload){
     const snapshot=()=>p.evaluate(()=>{const g=ringfighterGame.store.game();return {
      id:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,
      history:g.history.length,brick:g.adventure.bosses.brick
     };});
     const before=await snapshot();assert.equal(before.brick?.wins,1);
     await p.reload({waitUntil:'domcontentloaded',timeout:75000});
     await wait(()=>window.app?.engine?.renderer&&window.ringfighterGame?.store?.current());
     if(await p.locator('.first-menu [data-entry=adventure]').isVisible()){
      await p.locator('.first-menu [data-entry=adventure]').tap();
      await p.locator('.first-menu [data-adventure-action=continue]').tap();
     }
     await wait(id=>StoryScenes.playing===id||FreeWalk.playing,scene);
     const next=await p.evaluate(()=>({scene:StoryScenes.playing,street:FreeWalk.playing}));
     assert.deepEqual(next,{scene,street:false},'Continue after reload must restore the committed Chapter 1 finale before entering Chapter 2');
     assert.deepEqual(await snapshot(),before,'replaying the finale never duplicates the victory or reward');
     log(kase,'reloaded the active finale without rewarding again');
    }
    if(mode!=='logic'){await wait(()=>DreamScenes.debug?.phase==='play');await draw('film','film');}
    if(process.env.GOTR_BRICK_NATURAL==='1'){
     // Advance holds with the same actual pointer target; the film finishes by itself.
     const film=p.locator('dialog.dream-scene .dream-sub');
     for(let i=0;i<30 && await film.count();i++){
      if(await p.evaluate(()=>!!DreamScenes.debug?.waiting))await p.keyboard.press('Space');
      await p.waitForTimeout(700);
     }
    }else await p.locator('dialog.dream-scene .dream-skip').tap();
    log(kase,'film resolved',scene);
   }
   if(reload){
    await wait(()=>JSON.parse(sessionStorage.getItem('gotr.adventure.handoff'))?.kind==='brick');
    await p.reload({waitUntil:'domcontentloaded',timeout:75000});
   }
   if(process.env.GOTR_LEGACY==='1'){
    await wait(()=>!!document.querySelector('dialog.game-home[open] #sfBeat'));
    const old=await p.evaluate(()=>({titleMenu:!!document.querySelector('.first-menu[open]'),oldMap:ringfighterGame.modalTab,beat:document.querySelector('#sfBeat')?.textContent,street:FreeWalk.playing}));
    assert.equal(old.titleMenu,false);assert.equal(old.oldMap,'adventure');assert.equal(old.street,false);
    fs.writeFileSync(path.join(out,'legacy.json'),JSON.stringify(old,null,2));log(kase,'baseline legacy Adventure-home',old);await p.close();continue;
   }
   if(!rematch){
    await wait(()=>StoryScenes.playing==='dream_clean_gym');
    const state=await p.evaluate(()=>{
     const g=ringfighterGame.store.game();
     return {title:!!document.querySelector('.first-menu[open]'),street:FreeWalk.playing,map:ringfighterGame.modalTab,
       next:StoryFlow.nextAfter(g,'first_brick'),first:g.adventure.story.firstBrick,dones:g.adventure.story.done.filter(x=>x==='first_brick').length,
       wage:g.ledger.filter(x=>x.rule==='job-pay-v1').length,profile:ringfighterGame.store.current().id};
    });
    assert.deepEqual(state,{title:false,street:false,map:null,next:'clean_gym',first:'lost',dones:1,wage:0,profile:pre.profile});
    if(mode!=='logic')await p.screenshot({path:path.join(out,kase+'-gym-next.png')});
    assert.equal(await p.locator('.sf-gym-result').count(),0);
    await wait(()=>StoryScenes.playing==='dream_clean_gym');
    assert.equal(await p.evaluate(()=>ringfighterGame.store.game().adventure.missions.clean_gym??null),null);
    if(cleanHud){
     // The cleaning is a film with its wage. After it the old drills are checked: they still stand in when a mini-game cannot load.
     await p.evaluate(()=>{GymGames.off=true;});
     await p.locator('dialog.dream-scene .dream-skip').tap();
     await wait(()=>StoryScenes.playing==='dream_night_training');
     const wallet=await p.evaluate(()=>ringfighterGame.store.wallet().coins);
     await p.locator('dialog.dream-scene .dream-skip').tap();
     await wait(()=>AdventureOldTown.run?.id==='night_shadow'&&!!app.engine.career.active);
     await devSkip('night_shadow');
     await checkPanel('dialog[data-gym-prompt=night_bag][open]',3,'old-bag-ready.png');
     assert.equal(await p.evaluate(()=>ringfighterGame.store.wallet().coins),wallet,'DEV skips add no wage or coins');
     await p.locator('dialog[data-gym-prompt=night_bag] .sf-beat-main').tap();
     await wait(()=>AdventureOldTown.run?.id==='night_bag'&&!!app.engine.career.active&&!document.querySelector('dialog.sf-gym-clean-hud[open]'));
     const punch=p.locator('#fighterPad [data-pad=jab]');
     await punch.waitFor({state:'visible',timeout:12000}).catch(async cause=>{
      const state=await p.evaluate(()=>{
       const e=app.engine,pad=document.getElementById('fighterPad');
       return {mode:e.targetMode,enabled:e.player?.enabled,playing:e.isPlaying,
        showPad:window.fighterPad?.shown,padHidden:pad?.hidden,padDisplay:pad&&getComputedStyle(pad).display,
        manualHidden:document.getElementById('manualControls')?.hidden,demo:!!e.fightIQDemo,
        stageClass:e.stage.className,openDialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.className)};
      });
      throw Error('Training controls did not restore after entering Old Bag '+JSON.stringify(state),{cause});
     });
     const oldLog=await p.evaluate(()=>fighterPad.log.length);
     await punch.tap();
     await wait(n=>window.fighterPad.log.slice(n).some(r=>r.control==='jab'&&r.id==='jab'&&r.ok),oldLog,8000);
     if(mode!=='logic')await p.screenshot({path:path.join(out,'old-bag-practice.png')});
    }
    assert.deepEqual(errors,[]);results.push({kase,...state});log(kase,'stayed in gym; next opened the cleaning film');await p.close();continue;
   }
   if(rematch&&!won){
    const result=p.locator('dialog.sf-gym-clean-hud[data-gym-prompt=brick][open]');
    await result.waitFor({state:'visible',timeout:75000});
    const saved=()=>p.evaluate(()=>{
     const e=app.engine,r=AdventureOldTown.run,g=ringfighterGame.store.game();
     return {titleMenu:!!document.querySelector('.first-menu[open]'),street:FreeWalk.playing,map:ringfighterGame.modalTab,
      profile:ringfighterGame.store.current().id,coins:ringfighterGame.store.wallet().coins,
      post:g.adventure.bosses.brick??null,step:StoryFlow.state(g,1).current?.id,
      first:g.adventure.story.firstBrick,wage:g.ledger.filter(x=>x.rule==='job-pay-v1').length,
      sameBout:r?.view===e.arena.fightView,brickMounted:!!e.arena.castOpponent?.root?.parent,
      result:e.arena.fightView?.match?.result?.winner};
    });
    const ret=await saved();
    assert.deepEqual({titleMenu:ret.titleMenu,street:ret.street,map:ret.map,profile:ret.profile,step:ret.step,
     first:ret.first,wage:ret.wage,sameBout:ret.sameBout,brickMounted:ret.brickMounted,wins:ret.post?.wins,losses:ret.post?.losses},
     {titleMenu:false,street:false,map:null,profile:pre.profile,step:'brick',first:'lost',wage:1,sameBout:true,brickMounted:true,wins:0,losses:1});
    assert.ok(ret.result,'show the actual completed result, not an idle arena');
    assert.deepEqual(await p.evaluate(()=>window.qaBrickReturnAttempts??[]),[],'a rematch loss must not start the City renderer');
    if(mode!=='logic')await p.screenshot({path:path.join(out,kase+'-gym-verdict.png')});
    await p.evaluate(()=>{window.qaPreviousRematch=app.engine.arena.fightView;});
    await result.locator('.sf-beat-main').tap();
    const retry=p.locator('dialog.sf-gym-clean-hud[data-gym-prompt=brick][open] .sf-beat-main');
    await retry.tap();
    await wait(()=>AdventureOldTown.run?.view===app.engine.arena.fightView&&app.engine.arena.fightView!==window.qaPreviousRematch&&!!app.engine.arena.fightView?.gymFight?.ring);
    const replay=await saved();
    assert.equal(replay.profile,ret.profile);assert.equal(replay.coins,ret.coins);assert.deepEqual(replay.post,ret.post);
    assert.equal(replay.street,false);assert.equal(replay.titleMenu,false);assert.equal(replay.map,null);
    assert.ok(replay.brickMounted,'Brick remains visible on the retry');
    assert.deepEqual(errors,[]);
    results.push({kase,...ret,retry:true});log(kase,'same-profile loss and trusted retry stayed in the gym');await p.close();continue;
   }
   if(fallback){
    await wait(()=>!!document.querySelector('#sfBeat .sf-beat-main'));
    assert.ok(!(await p.locator('.first-menu[open], .game-home[open]').count()));
    await p.locator('#sfBeat .sf-beat-main').tap();
    await wait(()=>/delivery/i.test(document.querySelector('#sfBeat')?.textContent||''));
    log(kase,'renderer failure keeps the delivery reachable without Home/map');await p.close();continue;
   }
   await wait(()=>FreeWalk.qa.town&&!FreeWalk.snapshot()?.busy&&FreeWalk.snapshot()?.perf.frames>0);
   const ret=await p.evaluate(()=>{
    const st=FreeWalk.snapshot(),at=FreeWalk.qa.town.targets.bruno,g=ringfighterGame.store.game(),m=FreeWalk.storyPlan();
    return {titleMenu:!!document.querySelector('.first-menu[open]'),modal:ringfighterGame.modalTab,street:st.district,at:Math.hypot(st.s.x-at.x,st.s.z-at.z),
      next:m.step,target:m.target,goal:st.goal,ticket:st.ticket,chapter:m.chapter,first:g.adventure.story.firstBrick,dones:g.adventure.story.done.filter(x=>x==='first_brick').length,
      post:g.adventure.bosses.brick??null,wage:g.ledger.filter(x=>x.rule==='job-pay-v1').length,history:g.history.length,profile:ringfighterGame.store.current().id,render:st.perf};
   });
   log(kase,'returned to city',ret);
   if(rematch&&!reload&&!filmReload&&!fallback&&!cancel){
    const attempts=await p.evaluate(()=>window.qaBrickReturnAttempts);
    assert.deepEqual(attempts,[null],'Bruno street first attempt must run normally, without an exception being caught and forcing the low retry');
   }
   assert.equal(ret.profile,pre.profile);assert.equal(ret.titleMenu,false);assert.equal(ret.modal,null);assert.ok(ret.at<.05);assert.equal(ret.dones,1);
   assert.equal(ret.next,rematch?(won?'curb_footwork':'brick'):'clean_gym');
   assert.equal(ret.first,'lost');
   assert.equal(ret.target,rematch&&won?'market':'bruno');assert.equal(ret.chapter,rematch&&won?2:1);assert.equal(ret.wage,+rematch);
   assert.deepEqual(ret.post,rematch?{wins:+won,losses:+!won,free:ret.post.free}:null);
   if(!rematch)assert.equal(ret.ticket,'clean_gym');
   await draw('street','street');
   await p.locator('.free-walk .fw-story').tap();
   if(rematch&&won){await wait(()=>!!document.querySelector('#sfBeat .sf-beat-title'));assert.match(await p.locator('#sfBeat').textContent(),/Chapter 1 complete|פרק 1 הושלם|Глава 1 пройдена/i);}
   else if(!rematch){
    await wait(()=>!!document.querySelector('#sfBeat .sf-beat-main'));
    assert.equal(await p.locator('.game-home[open],.first-menu[open]').count(),0);
    await p.locator('#sfBeat .sf-beat-main').tap();
    await wait(()=>StoryScenes.playing==='dream_clean_gym');
    assert.equal(await p.evaluate(()=>ringfighterGame.store.game().adventure.missions.clean_gym??null),null);
   }
   else await p.locator('.sf-quest').waitFor();
   assert.deepEqual(errors,[]);results.push({kase,...ret});await p.close();
  }
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({mode,results},null,2));
 }finally{await b.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
