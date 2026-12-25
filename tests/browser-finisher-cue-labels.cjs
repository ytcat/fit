'use strict';
/* Real finisher-ui.js + all index-linked released CSS, in a controlled
 * standalone fight HUD. The fight snapshot/cancel callback are fixture data;
 * the actual UI boot, localisation, highlight and button listener are used.
 * This is a native Chromium geometry/component test, not a full 3D fight.
 * Run: node tests/browser-finisher-cue-labels.cjs <repo-root> baseline|candidate
 */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.'),mode=process.argv[3]||'candidate';
assert(['baseline','candidate'].includes(mode));
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=[...html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/g)].map(m=>m[1].split('?')[0]);
assert(css.includes('./finisher-ui.css')&&css.includes('./stage-hud.css'));
const cases=[{width:280,height:568},{width:320,height:568},{width:393,height:852},{width:568,height:320},{width:667,height:375},{width:852,height:393}];
const sequences={sunday_punch:['jab','cross','cross','uppercut'],thunder_cross:['hook','jab','uppercut','cross'],cyclone_hook:['cross','jab','uppercut','hook']};
const words={en:{jab:'Jab',cross:'Cross',hook:'Hook',uppercut:'Uppercut'},he:{jab:'ג׳אב',cross:'קרוס',hook:'הוק',uppercut:'אפרקאט'},ru:{jab:'Джеб',cross:'Кросс',hook:'Хук',uppercut:'Апперкот'}};
(async()=>{
 const browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
 let reproduced=0,checked=0;
 try{
 for(const viewport of cases)for(const lang of ['en','he','ru']){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setContent('<!doctype html><html lang="'+lang+'" dir="'+(lang==='he'?'rtl':'ltr')+'"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body class="game-enabled ringside-layout" data-scene="arena"><main id="stageContainer" class="relative flex-1 w-full min-h-0 overflow-hidden gr-stage"><div id="fightHealth"><div class="fight-health-player" data-corner="red">100</div><div class="fight-health-vs">VS</div><div class="fight-health-player" data-corner="blue">100</div></div><div id="fighterPad">'+['jab','cross','hook','uppercut'].map(move=>'<button type="button" data-pad="'+move+'"><svg class="fp-fist" viewBox="0 0 36 32" aria-hidden="true"></svg></button>').join('')+'</div></main></body></html>');
  for(const f of css)await page.addStyleTag({content:fs.readFileSync(path.resolve(root,f),'utf8')});
  // Provide only fixed stage dimensions; all finisher layout rules are real.
  await page.addStyleTag({content:'html,body{margin:0;padding:0;width:100vw;height:100vh;overflow:hidden}#stageContainer{position:relative!important;display:block!important;margin:0!important;padding:0!important;min-height:0!important;height:100vh!important;width:100vw!important;max-width:none!important;max-height:none!important;border:0!important;overflow:hidden!important}#fighterPad{position:absolute;bottom:0;left:0;right:0;top:auto}'});
  await page.evaluate(lang=>{
   window.__cancelCount=0;
   const m={phase:'round',time:0,result:null,finisherChallenge:null,cancelFinisherChallenge(actor){if(actor==='lion'){window.__cancelCount++;this.finisherChallenge=null;}}};
   window.__hudMatch=m;
   window.app={lang,engine:{targetMode:'fight',arena:{mode:'fight',fightView:{match:m}},player:{enabled:true,actor:()=> 'lion'}}};
  },lang);
  await page.addScriptTag({path:path.join(root,'finisher-ui.js')});
  for(const [id,sequence] of Object.entries(sequences)){
   await page.evaluate(({id,sequence})=>{window.__hudMatch.finisherChallenge={actor:'lion',id,sequence,index:0,deadline:4.5}}, {id,sequence});
   await page.waitForFunction(({id,sequence})=>{const p=document.querySelector('.sp-challenge');return p&&!p.hidden&&Array.from(p.querySelectorAll('.sp-challenge-step')).map(e=>e.dataset.move).join(',')===sequence.join(',')&&p.querySelector('.sp-challenge-step[aria-current=step]')?.dataset.move===sequence[0]}, {id,sequence});
   const geometry=await page.evaluate(()=>{
    const panel=document.querySelector('.sp-challenge'),steps=panel.querySelector('.sp-challenge-steps'),r=steps.getBoundingClientRect();
    const labels=Array.from(steps.querySelectorAll('.sp-challenge-move')).map(el=>{
     const q=el.getBoundingClientRect(),cue=el.closest('.sp-challenge-step').getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);
     const t=range.getBoundingClientRect();
     return {move:el.closest('.sp-challenge-step').dataset.move,text:el.textContent,left:q.left,right:q.right,top:q.top,bottom:q.bottom,textLeft:t.left,textRight:t.right,scroll:el.scrollWidth,client:el.clientWidth,clip:getComputedStyle(el).overflowX,centerError:Math.abs((q.left+q.right)/2-(cue.left+cue.right)/2)};
    });
    return {labels,row:{left:r.left,right:r.right},panel:{left:panel.getBoundingClientRect().left,right:panel.getBoundingClientRect().right},highlight:document.querySelector('#fighterPad [data-sp-cue=true]')?.dataset.pad};
   });
   assert.equal(geometry.highlight,sequence[0]);assert.equal(geometry.labels.length,4);
   let clipped=0;
   for(const [i,l] of geometry.labels.entries()){
    assert.equal(l.text,words[lang][sequence[i]]);
    const actualClip=l.clip==='hidden'&&(l.scroll-l.client>1||l.textLeft<l.left-1||l.textRight>l.right+1);
    if(actualClip)clipped++;
    if(mode==='candidate'){
     assert(!actualClip,JSON.stringify({viewport,lang,id,l}));
     assert(l.textLeft>=geometry.row.left-1&&l.textRight<=geometry.row.right+1,JSON.stringify({viewport,lang,id,l,row:geometry.row}));
     assert(l.centerError<1,JSON.stringify({viewport,lang,id,l}));
     if(i)assert(geometry.labels[i-1].textRight<l.textLeft-1,JSON.stringify({viewport,lang,id,labels:geometry.labels}));
    }
   }
   reproduced+=clipped;checked+=4;
   // Real cancel listener must still own its trusted touchscreen tap.
   const cancel=page.locator('.sp-challenge-cancel');await cancel.waitFor({state:'visible'});
   await cancel.tap();
   await page.waitForFunction(()=>document.querySelector('.sp-challenge').hidden&&window.__hudMatch.finisherChallenge===null);
   assert.equal(await page.locator('#fighterPad [data-sp-cue=true]').count(),0);
   console.log(mode.toUpperCase(),viewport.width+'x'+viewport.height,lang,id,'clipped='+clipped,JSON.stringify(geometry.labels.map(l=>({move:l.move,scroll:l.scroll,client:l.client,textWidth:l.textRight-l.textLeft,clip:l.clip}))));
  }
  assert.equal(await page.evaluate(()=>window.__cancelCount),3);assert.deepEqual(errors,[]);
  await context.close();
 }
 if(mode==='baseline')assert(reproduced>0,'Expected existing finisher labels clipped by overflow:hidden; if false, discard patch.');
 else assert.equal(reproduced,0);
 console.log(mode==='baseline'?'REPRODUCED':'PASS','localized move labels',checked,'clipped',reproduced);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
