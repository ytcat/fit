'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict');
const {chromium}=require('playwright'), {serve}=require('../free-walk-city/serve.cjs');
const out=process.argv[2]||'/tmp/gotr-otto-review';fs.mkdirSync(out,{recursive:true});
(async()=>{
const server=await serve(), browser=await chromium.launch({executablePath:process.env.GOTR_CHROMIUM_EXECUTABLE,args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 const errors=[]; page.on('pageerror',e=>{ errors.push(e.stack); console.error(e.stack); });
 page.on('console',m=>{if(m.type()==='warning'&&!/GPU stall/.test(m.text())&&/dream|game/.test(m.text()))console.error(m.text());});
 await page.addInitScript(()=>{
   localStorage.setItem('shadowbox-language','he');
   localStorage.setItem('gotr.film.quality','low');
 });
 // Sample the real renderer at deterministic film times rather than running a long software-GPU warm-up before every film.
 if(process.env.GOTR_SAMPLE_FAST)await page.route('**/dream-scenes.js?*',r=>{
   const body=fs.readFileSync('adventure/story/dream-scenes.js','utf8').replace('run.warm = Math.round(warmUp(e.renderer, scene, camera));','run.warm = 0;');
   return r.fulfill({contentType:'text/javascript',body});
 });
 await page.goto('http://localhost:'+server.address().port+'/?gfx=low',{timeout:120000,waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.app?.engine?.coach?.anatomy && window.DreamScenes?.has('dream_mitts_intro') && window.DreamScenes?.has('dream_otto_shop'),null,{timeout:120000});
 console.log('boot');
 for(const [id,times] of Object.entries({dream_new_bag:[1.75,6.65,7.57,8.53,9.03,11.83,16.4],dream_otto_shop:[8.83,18.1,27.25],dream_mitts_intro:[1.16]})){
  const loaded=await page.evaluate(id=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());return DreamScenes.play(id,{quality:'low',owned:true,timeScale:.001,onDone:r=>{if(r.error) console.warn('dream QA',r.error);}});},id); assert.equal(loaded,true,'film launch '+id);
  await page.waitForFunction(()=>DreamScenes.debug?.phase==='play'&&DreamScenes.debug?.frame,null,{timeout:150000});
  const values=[]; console.log('ready', id);
  for(const t of times){
   await page.evaluate(t=>{DreamScenes.seek(t);DreamScenes.debug.frame(.017);},t);
   await page.screenshot({path:out+'/'+id+'-'+t+'.jpg',type:'jpeg',quality:85,timeout:30000});
   values.push(await page.evaluate(()=>({t:DreamScenes.debug?.t,sub:document.querySelector('.dream-sub')?.textContent,actors:Object.fromEntries(Object.entries(DreamScenes.debug?.rigs||{}).map(([k,r])=>[k,{visible:r.root.visible,R:r.joints.handR.getWorldPosition(new THREE.Vector3()).toArray(),L:r.joints.handL.getWorldPosition(new THREE.Vector3()).toArray()}])),tris:DreamScenes.stats()?.triangles})));
  }
  console.log(id,JSON.stringify(values)); await page.evaluate(()=>DreamScenes.stop());
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
