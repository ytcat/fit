'use strict';
// Fast CSS-only stress check, including the sibling Power helper's note in
// each state. No game/WebGL warm-up. training-mobile.cjs covers real app flow.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const css=['design-tokens.css','modes-menu.css','power-meter.css','adventure/oldtown.css','adventure/story/story.css','stage-hud.css']
  .map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n');
const labels={en:['Hit 26 called combos, finish each with power','Last punch: clean hit at 50+ power'],he:['בצעו 26 צירופים שנקראו, סיימו כל אחד בעוצמה','מכה אחרונה: פגיעה נקייה בעוצמה 50 ומעלה'],ru:['Выполните 26 названных серий, каждую закончите мощно','Последний удар: чистое попадание, сила от 50']};
(async()=>{
 const b=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-gpu','--disable-software-rasterizer']});
 try{
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  await p.setContent(`<meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:0}main{position:relative;height:calc(100vh - 52px);overflow:hidden} ${css}</style>
    <main id=stageContainer>
     <div id=powerGauge class=gr-power-gauge><span class=gr-power-label>Power</span><span class=gr-power-track></span><span class=gr-power-text>Last 100 · Best 100</span></div>
     <div id=gameModes class="gm-modes gm-training-layout"><button class=gm-fab>…</button><div class=gm-edge><button class="gm-tool gm-tool-station">☎</button><button class="gm-tool gm-tool-timer">11</button><button class="gm-tool gm-tool-auto">Auto</button></div></div>
     <div id=advGoal class=adv-goal data-layout=training>
      <span class=adv-goal-text dir=auto></span>
      <span class=adv-training-progress><bdi class=adv-training-count dir=ltr>9/26 · ☆☆☆</bdi><span class=adv-goal-bar></span></span>
      <button class=adv-goal-quit>×</button>
     </div>
     <div id=advCalls class=adv-calls><div class=adv-calls-row><span class=adv-call>Straight</span><span class=adv-call>Uppercut</span></div><div class=adv-calls-bar></div><p class=adv-bag-call-note dir=auto></p></div>
    </main>`);
  for(const [w,h] of [[320,570],[375,667],[393,852]])for(const [lang,words] of Object.entries(labels)){
   await p.setViewportSize({width:w,height:h});
   const metric=await p.evaluate(words=>{
    const stage=document.querySelector('main'),top=stage.getBoundingClientRect();
    const bounds=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x-top.x,r.y-top.y,r.width,r.height];};
    const measure=()=>Object.fromEntries(['#advGoal','.adv-goal-text','.adv-training-count','.gm-tool-auto','.gm-tool-timer','.gm-fab','#powerGauge','#advCalls','.adv-bag-call-note'].map(s=>[s,bounds(s)]));
    const q=(s,t)=>document.querySelector(s).textContent=t;
    q('.adv-goal-text',words[0]);q('.adv-bag-call-note',words[1]);
    const call=measure();
    const noteY=call['.adv-bag-call-note'][1],bar=bounds('.adv-calls-bar');
    q('.adv-training-count','10/26 · ☆☆☆');q('.gm-tool-timer','9');
    const flash=document.createElement('div');flash.className='adv-calls-flash';flash.textContent='×';
    document.querySelector('.adv-calls-row').replaceWith(flash);
    document.querySelector('.adv-calls-bar').remove();
    const miss=measure();
    document.querySelector('#advCalls').prepend(Object.assign(document.createElement('div'),{className:'adv-calls-row'}));
    document.querySelector('#advCalls').removeChild(flash);
    document.querySelector('#advCalls').insertBefore(Object.assign(document.createElement('div'),{className:'adv-calls-bar'}),document.querySelector('.adv-bag-call-note'));
    return {call,miss,noteY,bar,scope:[top.width,top.height]};
   },words);
   assert.deepEqual(metric.call,metric.miss,`${lang} ${w}×${h}: no translation/helper or score reflow`);
   assert.ok(metric.noteY>=metric.bar[1]+metric.bar[3]+2,`${lang} note clears call timer`);
   const goal=metric.call['#advGoal'],tools=metric.call['.gm-tool-auto'],gauge=metric.call['#powerGauge'],note=metric.call['.adv-bag-call-note'];
   assert.ok(gauge[0]+gauge[2]+3<tools[0]&&tools[1]+tools[3]+2<goal[1]);
   assert.ok(note[0]>=0&&note[0]+note[2]<=w&&note[1]+note[3]<metric.scope[1]);
  }
  console.log('PASS exact final HUD CSS: 9 width/height/language cases; reserved helper, controls and objective remain separate in call/flash');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
