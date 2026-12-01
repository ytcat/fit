'use strict';
/* Exact CSS smoke of the dedicated grid; no WebGL/preload required. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=[...html.matchAll(/<link rel="stylesheet" href="\.\/([^"?]+)/g)].map(([,f])=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
const words={
 en:['First fight: Brick · Fight Brick. Win or lose, the story goes on.','Hold Guard to block. Punches on your gloves do no damage and charge Burst.','FINAL SECONDS'],
 he:['קרב ראשון: בריק · הילחמו בבריק. בניצחון או בהפסד, הסיפור ממשיך.','החזיקו את Guard כדי לחסום. מכה שפוגעת בכפפות לא מורידה חיים ומטעינה Burst.','שניות אחרונות'],
 ru:['Первый бой: Брик · Бой с Бриком. Победа или поражение — история продолжается.','Держите «Guard», чтобы блокировать. Удар в перчатки не отнимает здоровье и заряжает Burst.','ПОСЛЕДНИЕ СЕКУНДЫ'],
};
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-gpu','--disable-software-rasterizer']});
 try{
  const p=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  await p.setContent(`<meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0}main{position:relative;height:calc(100vh - 75px);overflow:hidden} ${css}</style>
   <main id=stageContainer>
    <div id=fightHealth class=fight-health><div class=fight-health-player data-corner=red><span class=fight-health-label>Guest</span><div class=fight-health-track></div></div><b class=fight-health-vs>VS</b><div class=fight-health-player data-corner=blue><span class=fight-health-label>Brick</span><div class=fight-health-track></div></div>
     <div id=fightHud><span class=fight-hud-phase>ROUND 1/1</span><span class=fight-hud-clock>0:57</span></div>
     <div id=storyFightHud>
      <div id=advGoal class=adv-goal><span class=adv-goal-text dir=auto></span><button class=adv-goal-quit>×</button></div>
      <div class=story-fight-guide><p class=fp-guard-tip dir=auto></p><div class=bout-announcement data-kind=countdown hidden><strong>9</strong><span dir=auto></span></div></div>
      <div id=gameModes class="gm-modes gm-row gm-story-fight-layout"><button class=gm-fab>…</button><div class=gm-edge><button class=gm-tool>⚙</button><button class=gm-tool>Auto</button></div></div>
     </div>
    </div>
    <button class=fight-paused hidden>Paused</button>
   </main><dialog class=game-player-options>Options</dialog>`);
  for(const [w,h] of [[320,568],[375,667],[393,852]])for(const [lang,phrase] of Object.entries(words)){
   await p.setViewportSize({width:w,height:h});
   const x=await p.evaluate(phrase=>{
    const select=s=>document.querySelector(s),put=(s,t)=>select(s).textContent=t;
    const tip=select('.fp-guard-tip'),ann=select('.bout-announcement'),pause=select('.fight-paused'),opt=select('.game-player-options');
    const b=s=>{const r=select(s).getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom};};
    const m=()=>['#advGoal','#fightHud','#gameModes','.story-fight-guide'].map(b);
    const visible=e=>e.checkVisibility({checkVisibilityCSS:true});
    tip.hidden=ann.hidden=pause.hidden=true;
    put('.adv-goal-text',phrase[0]);put('.fp-guard-tip',phrase[1]);put('.bout-announcement span',phrase[2]);
    tip.hidden=false;
    const a=m(),guide=b('.fp-guard-tip');
    ann.hidden=false;const c=m(),count=b('.bout-announcement'),tipDuringCount=visible(tip);
    ann.hidden=true;pause.hidden=false;const d=m(),tipDuringPause=visible(tip);
    pause.hidden=true;opt.showModal();const e=m(),tipDuringOptions=visible(tip);opt.close();
    return {a,c,d,e,guide,count,tipDuringCount,tipDuringPause,tipDuringOptions,guideAfter:visible(tip)};
   },phrase);
   assert.deepEqual(x.a,x.c,`${lang} ${w}×${h} stable from tutorial to countdown`);
   assert.deepEqual(x.a,x.d);assert.deepEqual(x.a,x.e);
   assert.ok(x.a[0].t>x.a[1].b&&x.guide.t>=x.a[0].b&&x.guide.r<x.a[2].l);
   assert.ok(x.count.t>=x.a[0].b&&x.count.r<x.a[2].l, JSON.stringify({lang,w,h,...x}));
   assert.deepEqual([x.tipDuringCount,x.tipDuringPause,x.tipDuringOptions,x.guideAfter],[false,false,false,true]);
  }
  console.log('PASS exact shipped CSS, 9 mobile cases: clock, objective, guide, tools, countdown/pause/options, no overlap or reflow');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
