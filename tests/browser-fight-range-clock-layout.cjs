'use strict';
/* Exact production Fight UI mounts and paints actual localised HUD markup.
 * State and scene dimensions are controlled (no 3D rendering); all styles
 * are loaded from index in real order, and taps use native phone Chromium.
 * node tests/browser-fight-range-clock-layout.cjs <repo-root> baseline|candidate
 */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),mode=process.argv[3]||'candidate';
assert(['baseline','candidate'].includes(mode));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),
 css=[...html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/g)].map(m=>m[1].split('?')[0]);
assert(css.includes('./fight-hud.css')&&css.includes('./stage-hud.css'));
const cases=[
 {width:280,height:568},{width:320,height:568},{width:360,height:640},{width:393,height:852},
 {width:568,height:320},{width:600,height:340},{width:640,height:360},{width:667,height:375},
 {width:736,height:414},{width:852,height:393}
];
const words={
 en:{round:'Round',outside:'Out of range',straight:'Jab / Cross range',inside:'Close range',headWarning:'Head shot coming',bodyWarning:'Body shot coming',opening:'Opening'},
 he:{round:'סיבוב',outside:'מחוץ לטווח',straight:'טווח ג׳אב וקרוס',inside:'טווח קרוב',headWarning:'מכה לראש',bodyWarning:'מכה לגוף',opening:'חלון לתגובה'},
 ru:{round:'Раунд',outside:'Вне дистанции',straight:'Дистанция джеба и кросса',inside:'Ближняя дистанция',headWarning:'Удар в голову',bodyWarning:'Удар по корпусу',opening:'Момент для атаки'}
};
function inside(rect,box,e=1){return rect.left>=box.left-e&&rect.right<=box.right+e&&rect.top>=box.top-e&&rect.bottom<=box.bottom+e;}
function intersect(a,b){return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));}
(async()=>{
 const browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
 let observed=0,casesChecked=0,normalFailures=0;
 try{
 for(const viewport of cases)for(const lang of ['en','he','ru']){
  const context=await browser.newContext({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Game always stays LTR; the translated range element sets dir=auto.
  await page.setContent('<!doctype html><html lang="'+lang+'" dir="ltr"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body class="club-app game-enabled ringside-layout" data-scene="arena" data-training="fight"><main id="stageContainer" class="relative flex-1 w-full min-h-0 overflow-hidden gr-stage"><button type="button" id="testFloor" aria-label="Fixture ring floor"></button></main><footer hidden></footer></body></html>');
  for(const f of css)await page.addStyleTag({content:fs.readFileSync(path.resolve(root,f),'utf8')});
  // Real portrait/short-landscape stage inset (7px each side of workspace,
  // plus studio border). Preserve all the HUD's own sizes and position.
  await page.addStyleTag({content:'html,body{margin:0;padding:0;width:100vw;height:100vh;overflow:hidden}#stageContainer{position:relative!important;display:block!important;margin:0 8px!important;padding:0!important;min-height:0!important;height:calc(100vh - 78px)!important;width:calc(100vw - 16px)!important;max-width:none!important;max-height:none!important;flex:none!important;overflow:hidden!important}#testFloor{position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent;z-index:0}'});
  await page.evaluate(lang=>{
   window.touches=0;document.getElementById('testFloor').addEventListener('click',event=>{if(event.isTrusted)window.touches++;});
   const state={phase:'round',round:2,rounds:3,remaining:19,restRemaining:0,count:0,cardsShown:0,totals:{lion:{landed:37},rabbit:{landed:24}},health:{lion:78,rabbit:63},finisher:null,result:null};
   const m={snapshot:()=>state,restSeconds:15,phase:'round',result:null};
   const v={match:m,distanceMarker:{visible:true},distanceRead:{mode:'straight'},cue:'',pressureCue(){return this.cue;}};
   window.qa={state,v};window.app={lang,engine:{fightOptions:{standaloneFight:true},targetMode:'fight',arena:{fightView:v}},audio:{}};
  },lang);
  await page.addScriptTag({path:path.join(root,'fight-ui.js')});
  await page.waitForFunction(()=>!!window.fightUI);
  for(const cue of ['outside','straight','inside','headWarning','bodyWarning','opening']){
   await page.evaluate(cue=>{
    const v=qa.v;v.cue=cue.endsWith('Warning')||cue==='opening'?cue:'';
    v.distanceRead.mode=v.cue?'straight':cue;
    v.distanceMarker.visible=true;
    fightUI.render(v);
   },cue);
   const g=await page.evaluate(()=>{
    const rect=q=>({left:q.left,right:q.right,top:q.top,bottom:q.bottom,width:q.width,height:q.height});
    const hud=document.getElementById('fightHud'),stage=document.getElementById('stageContainer');
    const fields=[hud.querySelector('.fight-hud-score[data-corner=red] .fight-hud-num'),hud.querySelector('.fight-hud-phase'),hud.querySelector('.fight-hud-clock'),hud.querySelector('.fight-hud-score[data-corner=blue] .fight-hud-num'),hud.querySelector('.fight-hud-range')];
    return {stage:rect(stage.getBoundingClientRect()),hud:rect(hud.getBoundingClientRect()),wrap:getComputedStyle(hud).flexWrap,pointer:getComputedStyle(hud).pointerEvents,fields:fields.map(f=>{
     const text=document.createRange();text.selectNodeContents(f);
     return {text:f.textContent,box:rect(f.getBoundingClientRect()),lines:[...text.getClientRects()].map(rect),scroll:f.scrollWidth,client:f.clientWidth,overflow:getComputedStyle(f).overflowX};
    })};
   });
   assert.deepEqual(g.fields.map(f=>f.text),['37',words[lang].round+' 2/3','0:19','24',words[lang][cue]]);
   assert.equal(g.pointer,'none');
   const clipped=g.fields.filter(f=>f.lines.some(r=>!inside(r,g.hud))||(f.overflow==='hidden'&&(f.scroll-f.client>1||f.lines.some(r=>!inside(r,f.box)))));
   const primary=g.fields.slice(0,4),intersections=g.fields.flatMap((f,i)=>g.fields.slice(i+1).flatMap(other=>f.lines.flatMap(a=>other.lines.map(b=>intersect(a,b)))));
   const overlap=Math.max(0,...intersections);
   if(clipped.length>0||overlap>1){observed++;if(['outside','straight','inside'].includes(cue))normalFailures++;}
   if(mode==='candidate'){
    assert.equal(clipped.length,0,JSON.stringify({viewport,lang,cue,g}));
    assert(overlap<=1,JSON.stringify({viewport,lang,cue,g,overlap}));
    assert(inside(g.hud,g.stage),JSON.stringify({viewport,lang,cue,g}));
    assert(Math.max(...primary.map(f=>f.box.top))-Math.min(...primary.map(f=>f.box.top))<=4,JSON.stringify({viewport,lang,cue,g,error:'primary clock split'}));
    // Real screen touch passes through noninteractive HUD, to the fixture
    // floor behind it. The native event itself must be trusted.
    if(cue==='straight'){
     const r=g.fields[4].lines[0];await page.touchscreen.tap((r.left+r.right)/2,(r.top+r.bottom)/2);
     assert.equal(await page.evaluate(()=>window.touches),1);
    }
   }
   casesChecked++;
   console.log(mode,viewport.width+'x'+viewport.height,lang,cue,'clipped='+clipped.map(f=>f.text).join('|'),'overlap='+overlap.toFixed(2),JSON.stringify(g));
  }
  // The rest clock and Watch (no distance guide), as well as story-marked
  // views, must keep their exact pre-existing nonwrapping clock style.
  await page.evaluate(()=>{qa.v.distanceMarker.visible=false;qa.v.cue='';fightUI.hide();fightUI.render(qa.v);});
  assert.equal(await page.locator('#fightHud .fight-hud-range').count(),0);
  assert.equal(await page.locator('#fightHud').evaluate(e=>getComputedStyle(e).flexWrap),'nowrap');
  await page.evaluate(()=>{qa.state.phase='rest';qa.state.restRemaining=14;qa.v.match.phase='rest';fightUI.render(qa.v);});
  assert.equal(await page.locator('#fightHud .fight-hud-clock').textContent(),'0:14');
  assert.equal(await page.locator('#fightHud').evaluate(e=>getComputedStyle(e).flexWrap),'nowrap');
  await page.evaluate(()=>{qa.state.phase='round';qa.v.match.phase='round';qa.v.storyFight={};qa.v.distanceMarker.visible=true;qa.v.distanceRead.mode='straight';fightUI.render(qa.v);});
  assert.equal(await page.locator('#fightHud .fight-hud-range').count(),1);
  assert.equal(await page.locator('#fightHud').evaluate(e=>getComputedStyle(e).flexWrap),'nowrap');
  if(mode==='candidate')assert.equal(await page.locator('#fightHud').getAttribute('data-standalone'),'false');
  assert.deepEqual(errors,[]);await context.close();
 }
 if(mode==='baseline')assert(normalFailures>0,'No actual clipped ordinary range/round text or text collision in exact released source; discard the lane.');
 else assert.equal(observed,0);
 console.log(mode,'localized Fight range layouts',casesChecked,'clipped or overlapping',observed,'ordinary range failures',normalFailures);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
