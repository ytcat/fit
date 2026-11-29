'use strict';
// Full in-game renderer plus exact 2.01 review baseline, with no production writes.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {execFileSync} = require('node:child_process'), {chromium} = require('playwright'), {serve} = require('../free-walk-city/serve.cjs');
const baseRef=process.env.BRUNO_REVIEW_BASE || '3d37e1ce5a7e3ae563d2bc788ce176dc3c1829c4', targets=['dream-core','dream-pose','market-core','dream-scenes'];
const out=process.argv[2], render=(p,opts)=>out&&p.screenshot({path:path.join(out,opts+'.png'),timeout:150000});
const low = .19;
async function verify(browser,url,baseline){
 const p=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 if(baseline)for(const f of targets){
  const body=execFileSync('git',['show',`${baseRef}:adventure/story/${f}.js`],{encoding:'utf8'});
  await p.route(`**/adventure/story/${f}.js?*`,r=>r.fulfill({contentType:'text/javascript; charset=utf-8',body}));
 }
 try {
  await p.addInitScript(()=>localStorage.setItem('shadowbox-language','en'));
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:150000});
  await p.waitForFunction(()=>window.ringfighterGame&&app.engine.coach?.anatomy&&window.DreamScenes&&DreamCore.scenes.dream_apology,null,{timeout:150000});
  await p.waitForFunction(()=>document.querySelector('dialog.first-menu[open],dialog.career-welcome[open]'),null,{timeout:45000});
  await p.evaluate(()=>document.querySelector('dialog.career-welcome[open]')?.close());
  await p.waitForSelector('dialog.first-menu[open]',{timeout:45000});
  await p.evaluate(()=>{document.querySelector('dialog.first-menu[open]').close();DreamScenes.quality('low');});
  async function play(scene,outcome){
   await p.evaluate(({scene,outcome})=>{window.__brunoDone=null;StoryScenes.play(scene,{outcome,timeScale:.1,onDone:r=>__brunoDone=r});},{scene,outcome});
   await p.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug?.rigs?.bruno?.joints.head.getObjectByName('Bruno: authored head'),null,{timeout:150000});
  }
  async function at(t,key){
   await p.evaluate(t=>{window.__brunoStart=DreamScenes.debug.clock;DreamScenes.seek(t);},t);
   await p.waitForFunction(()=>DreamScenes.debug?.clock>__brunoStart,null,{timeout:150000});
   const data=await p.evaluate(()=>{
    const d=DreamScenes.debug,c=d.rigs.bruno,a=DreamCore.sample(d.scene0,d.t).actors.bruno;
    const point=n=>c.root.worldToLocal(n.getWorldPosition(new THREE.Vector3()));
    const L=point(c.joints.handL),R=point(c.joints.handR),S=point(c.joints.chest);
    const towel=c.root.getObjectByName('Bruno: towel (authored head)');
    const head=c.joints.head.getObjectByName('Bruno: authored head');
    return {t:d.t,wait:d.waiting,shot:d.shot,line:d.lineIndex,walk:a.walking,head:!!head?.visible,towel:!!towel?.visible,
      forward:[L.z-S.z,R.z-S.z],hands:[L.toArray(),R.toArray()],arms:a.arms};
   });
   if(key){
    await p.waitForFunction(()=>document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('dialog')?.classList.contains('dream-scene'),null,{timeout:15000});
    await render(p,key);
   }
   return data;
  }
  await play('dream_gym_talk');
  const opening=await at(4.405,baseline?'before-393-line':'after-393-line'),listen=await at(5.299,baseline?null:'after-393-relaxed'),reply=await at(12.42);
  assert.equal(opening.shot,1);assert.equal(opening.line,0);assert.ok(opening.head&&opening.towel,'same authored head and towel on both builds');
  if(!baseline){
   assert.ok(listen.forward.every(x=>x<low),'both arms rested after the first line: '+JSON.stringify(listen.forward));
   assert.ok(opening.forward[0]+.05<opening.forward[1],'first cue gestures on the right');
   assert.ok(reply.forward[1]+.05<reply.forward[0],'next cue gestures on the left');
  }else assert.ok(opening.forward.every(x=>x>low),'reproduced both hands held forward at original line');
  await p.evaluate(()=>StoryScenes.stop());await p.waitForFunction(()=>window.__brunoDone?.skipped,null,{timeout:30000});
  const rest=baseline?{}:(await (async()=>{
   await p.setViewportSize({width:375,height:667});
   await play('dream_after_brick','loss');
   const strides=[];
   for(const [i,t] of [.60,1.15,1.60,2.13].entries())strides[i]=await at(t,i===1?'after-375-walk':null);
   assert.ok(strides.every(s=>s.walk&&Object.keys(s.arms||{}).length===0),'no staged gestures interrupt the walk');
   assert.ok(Math.max(...strides.map(a=>a.hands[0][2]))-Math.min(...strides.map(a=>a.hands[0][2]))>.12,'visible arm swing along the walk');
   const settled=await at(3.25,'after-375-settled');assert.ok(settled.forward.every(z=>z<low),'returns to rest at stop');
   await p.evaluate(()=>StoryScenes.stop());
   await play('dream_apology');
   const apology=await at(6.20,'after-375-bag');assert.ok(apology.forward[0]+.05<apology.forward[1],'one restrained gesture after the office walk');
   await p.evaluate(()=>StoryScenes.stop());return {strides,settled,apology};
  })());
  assert.deepEqual(errors,[]);
  return {opening,listen,reply,...rest};
 } finally {await p.close();}
}
(async()=>{
 if(out)fs.mkdirSync(out,{recursive:true});
 const s=await serve(), b=await chromium.launch({args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const url='http://localhost:'+s.address().port+'/';
  const before=await verify(b,url,true),after=await verify(b,url,false);
  assert.equal(before.listen.line,after.listen.line);
  const report={before,after};
  console.log(JSON.stringify(report,null,2));
  if(out)fs.writeFileSync(path.join(out,'motion.json'),JSON.stringify(report,null,2));
 }finally{await b.close();s.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
