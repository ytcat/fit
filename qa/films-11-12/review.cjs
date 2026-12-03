'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict');
const {chromium}=require('playwright'), {serve}=require('../free-walk-city/serve.cjs');
const out=process.argv[2]||'/tmp/gotr-finale-review';fs.mkdirSync(out,{recursive:true});
(async()=>{
const server=await serve(), browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--single-process']});
try{
 const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 const errors=[]; page.on('pageerror',e=>{ errors.push(e.stack); console.error(e.stack); });
 page.on('console',m=>{if(m.type()==='warning'&&!/GPU stall/.test(m.text())&&/dream|game/.test(m.text()))console.error(m.text());});
 await page.addInitScript(()=>localStorage.setItem('gotr.adv.nointro','1'));
 await page.goto('http://127.0.0.1:'+server.address().port+'/?qa=finale',{timeout:180000,waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.DreamScenes&&window.ringfighterGame?.store?.current()&&window.app?.engine?.career?.editPlayerName,null,{timeout:180000,polling:120});
 await page.evaluate(()=>app.engine.career.editPlayerName('Finale QA'));
 await page.waitForFunction(()=>app.engine.coach?.anatomy&&DreamScenes.has('dream_docks_after'),null,{timeout:180000,polling:120});
 console.log('boot');
 const focus=process.env.GOTR_FINALE_SCENE;
 for(const [id,times] of Object.entries({dream_fight_night:[1.9,6.9,9.31],dream_chapter_end:[1.76,3.7,7.9,10.4,13.98,20.18],dream_advanced_training:[1.2,2.8,4.5],dream_docks_after:[8.5,9.2,10.7,12.8,16.1]})){
  if(focus&&focus!==id)continue;
  const loaded=await page.evaluate(id=>{
    app.lang='he'; StoryScenes.stop(); DreamScenes.quality('low'); window.qaFinaleDone=null;
    return StoryScenes.play(id,{timeScale:.0001,onDone:r=>{window.qaFinaleDone=r;if(r.error) console.warn('dream QA',r.error);}});
  },id);
  assert.equal(loaded,true,'film launch '+id);
  console.log('launched',id);
  await page.waitForFunction(id=>DreamScenes.playing===id&&DreamScenes.debug.phase==='play'&&DreamScenes.debug.set,id,{timeout:180000,polling:120});
  const values=[]; console.log('ready', id);
  await page.evaluate(()=>{const d=DreamScenes.debug;window.qaFinalePaint=d.frame;d.frame=()=>{};});
  for(const t of times){
   await page.evaluate(t=>{DreamScenes.seek(t);qaFinalePaint(.04);},t);
   await page.waitForTimeout(260); // the live subtitle fades in before capture
   await page.screenshot({path:out+'/'+id+'-'+t+'.jpg',type:'jpeg',quality:85,timeout:30000});
   values.push(await page.evaluate(()=>({t:DreamScenes.debug?.t,sub:document.querySelector('.dream-sub')?.textContent,actors:Object.fromEntries(Object.entries(DreamScenes.debug?.rigs||{}).map(([k,r])=>[k,{visible:r.root.visible,R:r.joints.handR.getWorldPosition(new THREE.Vector3()).toArray(),L:r.joints.handL.getWorldPosition(new THREE.Vector3()).toArray()}])),stranger:(()=>{const r=DreamScenes.debug?.set?.group?.parent?.getObjectByName('Dockside stranger');return r?{visible:r.visible,pos:r.position.toArray()}:null})(),tris:DreamScenes.stats()?.triangles})));
  }
  const spoken=values.map(q=>q.sub).join(' ');
  if(id==='dream_fight_night'){
    assert.match(spoken,/אתה מוכן/); assert.match(spoken,/נולדתי מוכן/);
    assert.equal(values[0].actors.hazel.visible,true);
    assert.equal(values[0].actors.pip.visible,true);
  }
  if(id==='dream_docks_after'){
    assert.match(spoken,/היית אמור לסיים את זה מהר/);
    assert.match(spoken,/קול מהקהל/);
    assert.doesNotMatch(spoken,/קאי/);
    assert.equal(values[1].stranger.visible,true);
    assert.ok(values[3].stranger.pos[2]<values[1].stranger.pos[2]-1.5);
    assert.equal(values[4].stranger.visible,false);
  }
  if(id==='dream_chapter_end'){
    const shot=values[1], a=shot.actors.brick.R, b=shot.actors.fighter.R;
    assert.ok(Math.hypot(...a.map((x,i)=>x-b[i]))<.25,'the two wrists are close enough for the handshake');
    assert.match(spoken,/ויקס מחכה לך בשוק/);
    assert.match(spoken,/אתה בפינה שלי/);
  }
  console.log(id,JSON.stringify(values));
  await page.evaluate(()=>{const d=DreamScenes.debug;DreamScenes.seek(d.scene0.duration-.000001);qaFinalePaint(.05);delete window.qaFinalePaint;});
  await page.waitForFunction(()=>qaFinaleDone&&!DreamScenes.playing&&!app.engine.fightIQDemo,null,{timeout:120000,polling:120});
  assert.equal(await page.evaluate(()=>qaFinaleDone.skipped),false);

 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.closeAllConnections();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
