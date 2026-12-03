'use strict';
const assert=require('node:assert/strict');
const A=require('../../adventure-progress.js');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs'),{CareerStore}=require('../../career-progress.js');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  for(const failFirst of [false,true]){
   const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
   try{
    const errors=[],messages=[];p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')messages.push(m.text());});
    p.on('requestfailed',r=>messages.push(r.url().split('/').slice(-2).join('/')+' '+r.failure()?.errorText));
    async function state(){
      return p.evaluate(()=>{
        const d=window.DreamScenes?.debug,s=window.FreeWalk?.snapshot();
        return {scene:typeof window.StoryScenes?.playing==='string'?StoryScenes.playing:null,
          film:d&&{id:d.id,phase:d.phase,t:d.t,clock:d.clock,waiting:d.waiting,ack:d.ack},
          walk:s&&{step:s.walk,busy:s.busy,hasTown:!!window.FreeWalk?.qa?.town,goal:s.goal,mapOpen:s.mapOpen},
          planned:window.FreeWalk?.storyWalk?.()?.step,towns:[...(window.fairBuilds||[])],
          gpuLost:!!app.engine.renderer.getContext().isContextLost(),
          dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>[d.className,d.dataset.state||null])};
      });
    }
    const data=new Map(),profile=new CareerStore({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)});
    await profile.withWrite(()=>profile.create('Disposable fair handoff'));
    profile.transaction(()=>{const a=profile.game().adventure;a.story.done=A.dreamSteps.slice(0,A.dreamSteps.indexOf('fair_kai'));a.story.firstBrick='lost';a.missions.clean_gym={stars:3,plays:1,value:75};});
    await p.addInitScript(({key,value})=>{localStorage.setItem(key,value);localStorage.setItem('shadowbox-language','en');},{key:profile.key,value:data.get(profile.key)});
    await p.goto('http://localhost:'+server.address().port+'/?gfx=low',{waitUntil:'domcontentloaded',timeout:90000});
    await p.waitForFunction(()=>window.FreeWalkTown&&window.ringfighterGame&&window.app?.engine?.coach?.anatomy,null,{timeout:120000});
    const snapshot=()=>p.evaluate(()=>{const st=ringfighterGame.store;return {profile:st.current().id,coins:st.wallet().coins,step:FreeWalk.storyPlan().step,completed:[...st.game().adventure.story.done]};});
    const before=await snapshot();assert.equal(before.step,'fair_kai');
    await p.evaluate(failFirst=>{
      const originalBuild=FreeWalkTown.build;window.fairBuilds=[];
      FreeWalkTown.build=function(options,...rest){
        const armed=window.fairInviteSeen&&FreeWalk.storyPlan().step==='fair_kai';
        if(armed){
          fairBuilds.push(options.quality);
          if(failFirst&&fairBuilds.length===1)throw Error('GOTR test: first fair town build aborted');
        }
        return originalBuild.call(this,options,...rest);
      };
    },failFirst);
    await p.locator('.first-menu [data-entry=adventure]').tap({timeout:60000});
    await p.locator('.first-menu [data-adventure-action=continue]').tap({timeout:30000});
    await p.waitForFunction(()=>StoryScenes.playing==='dream_fair_invite'&&document.querySelector('dialog.dream-scene[open]'),null,{timeout:180000});
    await p.evaluate(()=>{window.fairInviteSeen=true;});
    console.log('Bruno evening film entered, controlled failure='+failFirst, JSON.stringify(await state()));
    // The authored film has two held lines. Tap both as a player would; never use Skip or a fake clock.
    for(const i of [0,1]){
      await p.waitForFunction(i=>{
        const v=DreamScenes.debug;
        return v?.id==='dream_fair_invite'&&v.phase==='play'&&v.waiting&&v.lineIndex===i&&v.ack<i;
      },i,{timeout:120000});
      await p.touchscreen.tap(196,398);
      await p.waitForFunction(i=>DreamScenes.debug?.ack===i||StoryScenes.playing!=='dream_fair_invite',i,{timeout:10000});
      console.log('Acknowledged Bruno subtitle by touch',i);
    }
    const retry=p.locator('dialog.sf-fair-walk-retry[open]');
    if(failFirst){
     await retry.waitFor({state:'visible',timeout:240000});
     assert.deepEqual(await snapshot(),before);
     assert.deepEqual(await p.evaluate(()=>({street:FreeWalk.playing,map:!!document.querySelector('dialog.free-walk-map[open],dialog.adventure-map[open]'),calls:fairBuilds.length})),{street:false,map:false,calls:1});
     await retry.getByRole('button',{name:'Retry',exact:true}).tap();
    }
    await p.waitForFunction(()=>FreeWalk.snapshot()?.walk==='fair_kai'&&!FreeWalk.snapshot()?.busy&&FreeWalk.qa.town&&document.querySelector('dialog.free-walk[open]'),null,{timeout:240000}).catch(async error=>{
      try{console.error('Fair handoff diagnostic',JSON.stringify(await state()),messages.slice(-40));}catch(diagnosticError){console.error('Fair handoff diagnostic failed',diagnosticError?.stack||String(diagnosticError));}
      throw error;
    });
    assert.equal(await retry.count(),0);
    assert.deepEqual(await snapshot(),before);
    assert.deepEqual(await p.evaluate(()=>fairBuilds),failFirst?['low','low']:['low']);
    assert.deepEqual(errors,[]);
    console.log(failFirst?'Fair film natural finish, first town build aborted; real Retry opened the same playable city route.':'Fair film natural finish opened the same playable city route normally.');
   }finally{await p.close();}
  }
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
