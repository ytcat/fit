'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE||process.env.CHROME||undefined,args:['--no-sandbox','--disable-gpu']});
 const css=['design-tokens.css','fight-hud.css','adventure/oldtown.css','stage-hud.css'].map(read).join('\n');
 const js=read('adventure/oldtown.js'), at=js.lastIndexOf('})();');
 const rows=[
  ['en','Land 15 clean heavy-bag hits · 4/15','+40 XP','+12 coins','Round 2'],
  ['he','הנחיתו 15 מכות נקיות על השק · 4/15','40 נקודות ניסיון','12 מטבעות','סיבוב 2'],
  ['ru','Нанесите 15 точных ударов по мешку · 4/15','+40 опыта','+12 монет','Раунд 2']
 ];
 try{
 for(const [w,h] of [[360,580],[393,650],[667,350]]) for(const [language,goal,xp,coins,round] of rows){
  const p=await browser.newPage({viewport:{width:w,height:h},hasTouch:true,isMobile:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.clock.install();
  await p.setContent(`<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0">
    <main id="stageContainer" style="position:relative;height:${h-56}px;overflow:hidden">
      <div id="fightHealth" style="position:absolute;inset:0 0 auto;height:48px"></div>
      <div class="adv-goal" id="advGoal"><span class="adv-goal-text" dir="auto"></span><button class="adv-goal-quit">×</button></div>
      <div class="bout-announcement" data-kind="countdown" style="position:absolute"><strong></strong></div>
      <div class="career-drill-cue" style="position:absolute;top:6px;height:26px;width:100px" hidden></div>
      <div id="powerGauge" class="gr-power-gauge" style="position:absolute;right:0;top:4px;height:30px" hidden></div>
      <div class="fighter-pad" style="position:absolute;bottom:0;height:70px;width:100%"></div>
    </main><div id="gameModes"><button class="gm-tool" style="position:absolute;top:60px;right:6px;width:48px;height:44px">Tool</button></div>`);
  await p.addStyleTag({content:css});
  await p.evaluate(([language,goal,round])=>{
   window.app={lang:language,engine:{stage:document.getElementById('stageContainer')}};
   document.documentElement.lang=language;document.querySelector('.adv-goal-text').textContent=goal;
   document.querySelector('.bout-announcement strong').textContent=round;
  },[language,goal,round]);
  await p.addScriptTag({content:js.slice(0,at)+'window.hudNoticeTest={toast,placeStrip};'+js.slice(at)});
  const run=async(kind)=>{
   await p.evaluate(([kind,xp,coins])=>{
    for(const sel of ['.career-drill-cue','.gr-power-gauge']) document.querySelector(sel).hidden=kind!=='training';
    for(const sel of ['#fightHealth','.bout-announcement']) document.querySelector(sel).hidden=kind==='training';
    hudNoticeTest.placeStrip(true);
    hudNoticeTest.toast(xp,'xp');hudNoticeTest.toast(xp,'xp');hudNoticeTest.toast(coins,'coin');
   },[kind,xp,coins]);
   const notice=p.locator('.adv-toast');
   await notice.waitFor({state:'visible',timeout:7000});
   assert.equal(await notice.textContent(),xp);
   assert.equal(await notice.count(),1);
   const bounds=await p.evaluate(()=>{
    const n=document.querySelector('.adv-toast'), visible=[...document.querySelectorAll('#advGoal,#fightHealth,.bout-announcement,.career-drill-cue,.gr-power-gauge,.gm-tool,.fighter-pad')].filter(o=>!o.hidden&&o.getClientRects().length);
    const b=n.getBoundingClientRect(), h=n.closest('main').getBoundingClientRect();
    return {x:b.x,y:b.y,w:b.width,h:b.height,limit:h.height*.35,
      overlays:visible.filter(o=>{const x=o.getBoundingClientRect();return b.left<x.right&&b.right>x.left&&b.top<x.bottom&&b.bottom>x.top}).map(o=>o.className||o.id),
      dir:n.dir,track:getComputedStyle(n.parentNode).direction};
   });
   assert.deepEqual(bounds.overlays,[],JSON.stringify({w,h,language,kind,bounds}));
   assert.ok(bounds.y+bounds.h<=bounds.limit&&bounds.x>=7&&bounds.x+bounds.w<=w-7);
   assert.equal(bounds.dir,'auto');assert.equal(bounds.track,'ltr');
   await p.clock.fastForward(2300);
   await p.waitForFunction(coins=>document.querySelector('.adv-toast[data-placed=true]')?.textContent===coins,coins,{timeout:5500});
   await p.clock.fastForward(2300);
   await notice.waitFor({state:'detached',timeout:3600});
  };
  await run('fight'); await run('training');
  // If controls occupy the entire upper band, a reward waits invisibly rather than moving over the ring.
  await p.evaluate(xp=>{const n=document.createElement('button');n.id='qaBlockHUD';n.style='position:absolute;inset:0 0 60%;';app.engine.stage.append(n);hudNoticeTest.toast(xp,'xp');},xp);
  await p.waitForTimeout(140);
  assert.equal(await p.locator('.adv-toast[data-placed=true]').count(),0);
  await p.locator('#qaBlockHUD').evaluate(n=>n.remove());
  await p.locator('.adv-toast').waitFor({state:'visible',timeout:1800});
  assert.deepEqual(errors,[]);
  console.log(`PASS ${w}×${h} ${language} fight + training, objective priority, sequential/coalesced rewards, blocked lane defers`);
  await p.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
