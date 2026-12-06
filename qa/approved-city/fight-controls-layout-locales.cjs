'use strict';
// Actual fighter-pad script, styles, artwork, text and pointer handlers.
// The match is a minimal instrumented source of input events, not a WebGL
// bout. fight-ring-control-native.cjs separately covers the actual game.
const assert=require('node:assert/strict'),pw=require('playwright'),{serve}=require('../free-walk-city/serve.cjs');
const engine=process.argv[2]||'chromium';
assert.ok(['chromium','webkit'].includes(engine));
const expected={
 en:{up:'Head guard',down:'Body guard',left:'Left',right:'Right',jab:'Jab',cross:'Cross',hook:'Hook',uppercut:'Uppercut'},
 he:{up:'הגנת ראש',down:'הגנת גוף',left:'שמאלה',right:'ימינה',jab:'Jab',cross:'Cross',hook:'Hook',uppercut:'Uppercut'},
 ru:{up:'Блок головы',down:'Блок корпуса',left:'Влево',right:'Вправо',jab:'Джеб',cross:'Кросс',hook:'Hook',uppercut:'Uppercut'}
};
(async()=>{
 const s=await serve(),url='http://127.0.0.1:'+s.address().port;
 let b;
 try{
  b=await pw[engine].launch(engine==='chromium'?{args:['--no-sandbox'],executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE}:{});
  const p=await b.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route(url+'/qa-control-locale',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <style>html,body{padding:0;margin:0;background:#191e25;color:#fff}#stageContainer{position:absolute;inset:0 8px}#manualControls{position:absolute;height:0;overflow:hidden}</style>
  <link href="/fighter-pad.css" rel="stylesheet"><main id="stageContainer"><div id="manualControls" data-page="combos"></div><button id="burstControl" class="burst-control" style="background:blue;color:white">Burst</button></main>
  <script>
   window.THREE={Vector3:class{}};window.manualControls={};window.qaPadCalls=[];
   const view={match:{phase:'round',fighters:{lion:{}},playerQueue:[],time:0,playerActor:'lion'},setScreenWalk(axis){qaPadCalls.push('walk:'+axis);return true;}};
   const p={enabled:true,actor:()=> 'lion',canAct:()=>true,resumeFight:()=>false,now:()=>0,queue:[],play(id){qaPadCalls.push(id);return true;}};
   window.app={lang:'en',setLanguage(l){this.lang=l;document.documentElement.lang=l;},engine:{player:p,coach:{},targetMode:'fight',arena:{fightView:view}}};
  </script><script defer src="/fighter-pad.js"></script>`}));
  await p.goto(url+'/qa-control-locale',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.fighterPad?.shown,null,{timeout:15000});
  const observed=[];
  for(const [width,height] of [[320,650],[375,667],[393,852],[430,932],[667,375]]){
   await p.setViewportSize({width,height});
   await p.waitForFunction(w=>innerWidth===w,width);
   for(const lang of Object.keys(expected)){
    const result=await p.evaluate(async lang=>{
     app.setLanguage(lang);await document.fonts.ready;
     const pad=document.querySelector('#fighterPad');
     const nav=pad.querySelector('.fp-dpad').getBoundingClientRect();
     const strike=pad.querySelector('.fp-arc').getBoundingClientRect();
     const keys=[...pad.querySelectorAll('.fp-arrow,.fp-strike-face .fp-btn:not([hidden])')];
     const out=await Promise.all(keys.map(async k=>{
      const key=k.dataset.pad||k.dataset.dir,l=k.querySelector('.fp-label,.fp-cap'),r=k.getBoundingClientRect(),s=l.getBoundingClientRect();
      const cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;
      const touches=[[0,0],[-.16,0],[.16,0],[0,-.16],[0,.16]].map(([x,y])=>document.elementFromPoint(cx+x*r.width,cy+y*r.height)?.closest('button')===k);
      const img=new Image();img.src='/assets/controls/fight/'+key+'.webp';await img.decode();
      return {key,label:l.textContent.replace(/[\u2066-\u2069]/g,''),aria:k.getAttribute('aria-label'),font:parseFloat(getComputedStyle(l).fontSize),
       fit:s.left>=r.left-1&&s.right<=r.right+1&&s.top>=r.top-1&&s.bottom<=r.bottom+1&&l.scrollWidth<=l.clientWidth+1,
       cx,cy,full:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,
       size:r.width,icon:k.querySelector('.fp-action-icon')?.getBoundingClientRect().width||0,touches,art:img.naturalWidth};
     }));
     return {out,gap:strike.left-nav.right,symmetry:Math.abs(strike.width-nav.width),dir:pad.dir};
    },lang);
    assert.equal(result.dir,'ltr');
    assert.equal(result.out.length,8);
    const live=Object.fromEntries(result.out.map(k=>[k.key,k.label]));
    assert.deepEqual(live,expected[lang],JSON.stringify({engine,width,height,lang,live}));
    assert.ok(result.gap>=0&&result.symmetry<.1,JSON.stringify({engine,width,height,lang,result}));
    for(const key of result.out)assert.ok(key.size>=60&&key.fit&&key.full&&key.icon>=22&&key.font>=9&&key.touches.every(Boolean)&&key.aria&&key.art===168,JSON.stringify({engine,width,height,lang,key}));
    // This bounds thumb travel in CSS pixels. It is not an ergonomic
    // finding or an assertion about the owner's hand/device.
    const diam=keys=>Math.max(...keys.flatMap(a=>keys.map(b=>Math.hypot(a.cx-b.cx,a.cy-b.cy))));
    const movement=result.out.filter(k=>['up','down','left','right'].includes(k.key)),punches=result.out.filter(k=>!movement.includes(k));
    assert.ok(diam(movement)<=110&&diam(punches)<=110,JSON.stringify({width,height,lang,movement:diam(movement),punches:diam(punches)}));
    observed.push({w:width,h:height,lang,hit:result.out.length,travel:Math.round(Math.max(diam(movement),diam(punches)))});
   }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,'production HUD styles/labels, decoded art, five hit points per key, reach bounds',JSON.stringify(observed));
 }finally{await b?.close();s.closeAllConnections();await new Promise(r=>s.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
