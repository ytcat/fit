'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),{serve}=require('./serve.cjs');
(async()=>{
 const server=await serve(),browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const uri='http://127.0.0.1:'+server.address().port;
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/intertitles-fixture.html',r=>r.fulfill({contentType:'text/html; charset=UTF-8',body:'<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/adventure/adventure.css"><dialog id="underlying">Town map</dialog>'}));
  await p.goto(uri+'/intertitles-fixture.html');
  await p.addScriptTag({url:uri+'/adventure/oldtown.js'});
  await p.evaluate(()=>{
   window.app={lang:'he',engine:{coach:{anatomy:{}}}};
   let profile='test-lion';
   const story1={id:'dream_arrival',chapter:1}, story2={id:'curb_footwork',chapter:2,scene:'vix_intro'};
   const store={current:()=>({id:profile,scopedStory:true}),game:()=>({adventure:{missions:{}}})};
   const log=window.routeLog=[];
   window.AdventureProgress={blockedByGymShift:()=>false,missions:[],bossWon:()=>false,level:()=>1};
   window.StoryFlow={chapters:{1:{steps:[story1]},2:{steps:[story2]}},titles:{
    1:{en:'The Dream',he:'החלום',ru:'Мечта'},2:{en:'Junior League',he:'ליגת הנוער',ru:'Юниорская лига'}},
    find:id=>[story1,story2].find(s=>s.id===id),doneOf:()=>false,playable:()=>true,firstBrick:()=>null};
   window.StoryScenes={sceneIds:['dream_opening','vix_intro'],playing:null,play(id,opts){
    this.playing=id;
    log.push([id,opts.chapterHeading,!!document.querySelector('#advTitleCard')]);
    const movie=document.createElement('dialog');movie.className='story-scene';movie.lang=app.lang;movie.style='margin:0;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;box-sizing:border-box;background:#1a1e2e';
    document.body.append(movie);movie.showModal();
    const paint=AdventureOldTown.mountChapterHeading(movie,opts.chapterHeading);
    const start=performance.now();const frame=now=>{paint?.((now-start)/1000);if(now-start<2300)requestAnimationFrame(frame);};requestAnimationFrame(frame);
    window.fixture.closeFilm=()=>{movie.close();movie.remove();this.playing=null;};
   }};
   window.ringfighterGame={store,close:()=>document.getElementById('underlying').close()};
   window.fixture={open(){return AdventureOldTown.onOpen({store});},select(id){if(id===story1.id)AdventureOldTown.playFilm({store},id);else AdventureOldTown.before({store},id,{walked:true});},useProfile(id){profile=id}};
   document.querySelector('#underlying').showModal();
  });
  const card=p.locator('.story-scene .story-chapter-heading');
  async function assertCard(scope, label, chapter, title, direction) {
   const heading=scope.getByRole('heading',{name:label,exact:true});
   await heading.waitFor();
   const kicker=heading.locator('.adv-title-kicker'), name=heading.locator('.adv-title-name');
   assert.equal(await kicker.textContent(),chapter);
   assert.equal(await name.textContent(),title);
   assert.equal(await name.evaluate(e=>getComputedStyle(e).direction),direction);
   const layout=await heading.evaluate(e=>{
    const name=e.querySelector('.adv-title-name'), kicker=e.querySelector('.adv-title-kicker'), box=name.getBoundingClientRect();
    return {big:parseFloat(getComputedStyle(name).fontSize),small:parseFloat(getComputedStyle(kicker).fontSize),
      inset:Math.min(box.left,innerWidth-box.right),top:box.top,bottom:innerHeight-box.bottom,
      wraps:name.scrollWidth<=name.clientWidth+1};
   });
   assert.ok(layout.big>=layout.small*2&&layout.inset>=23&&layout.top>0&&layout.bottom>0&&layout.wraps,JSON.stringify(layout));
  }

  assert.equal(await p.evaluate(()=>fixture.open()),true);
  await p.evaluate(()=>fixture.select('dream_arrival'));
  await assertCard(card,'פרק ראשון: החלום','פרק ראשון','החלום','rtl');
  assert.equal(await card.getByRole('button').count(),0);
  assert.equal(await p.locator('#advTitleCard').count(),0);
  assert.deepEqual(await p.evaluate(()=>routeLog),[['dream_opening','פרק ראשון: החלום',false]]);
  if(process.argv[2]) await p.screenshot({path:process.argv[2],animations:'disabled'});
  await card.waitFor({state:'hidden',timeout:4000});
  assert.equal(await p.evaluate(()=>StoryScenes.playing),'dream_opening');
  await p.evaluate(()=>{fixture.closeFilm();app.lang='ru';fixture.select('curb_footwork');});
  await p.setViewportSize({width:320,height:568});
  await assertCard(card,'Глава 2: Юниорская лига','Глава 2','Юниорская лига','ltr');
  assert.equal((await p.evaluate(()=>routeLog)).length,2);
  await card.waitFor({state:'hidden',timeout:4000});
  assert.equal(await p.evaluate(()=>localStorage.getItem('gotr-scene-test-lion:chapter-card-2')),'1');
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(()=>{fixture.closeFilm();app.lang='en';fixture.useProfile('second-lion');fixture.select('curb_footwork');});
  await assertCard(card,'Chapter 2: Junior League','Chapter 2','Junior League','ltr');
  assert.equal(await card.locator('h2').evaluate(e=>getComputedStyle(e).animationName),'none');
  await card.waitFor({state:'hidden',timeout:4000});
  assert.equal(await p.evaluate(()=>StoryScenes.playing),'vix_intro');
  // Text-only fallback also advances on its own.
  await p.evaluate(()=>{fixture.closeFilm();AdventureOldTown.titleCard('No movie',375,()=>routeLog.push('fallback'));});
  const fill=p.locator('#advTitleCard');
  await fill.waitFor();assert.equal(await fill.getByRole('button').count(),0);
  assert.equal(await fill.getByRole('heading',{name:'No movie',exact:true}).count(),1);
  assert.equal(await fill.locator('.adv-title-kicker').count(),0);
  await fill.waitFor({state:'detached'});assert.equal(await p.evaluate(()=>routeLog.at(-1)),'fallback');
  assert.deepEqual(errors,[]);
  console.log('PASS portrait chapter title EN/HE/RU: no controls, no separate modal over films, automatic fade, fresh chapter per profile, automatic text-only fallback');
 }finally{await browser.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
